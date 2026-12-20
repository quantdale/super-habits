"""
Deterministic, Resumable 256-Exercise M6a Compiler, QA Gate & Sheet Batch Runner.

Caches per-exercise compiled `.shanim` + QA metadata strictly outside Git under
`C:\\Users\\palac\\.cache\\superhabits-motion\\content-v1\\m6_cache\\`, supports category-level
resumption, and enforces the Quality-First Rule: only exercises that pass all
hardened `qa_gate.py` checks (`0 BLOCKERs`) are promoted to `MIGRATED_V2` / `HYBRID_V2`;
any remaining failure stays `RETAINED_V1` with its exact `fallbackReason`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import time
from concurrent.futures import ProcessPoolExecutor, as_completed

os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("MKL_NUM_THREADS", "2")
from pathlib import Path
from typing import Any

from . import (
    ASSETS_EVAL_DIR,
    BLENDER_EXE,
    COLLISION_PAIRS_PATH,
    COMPILER_DIR,
    EQUIP_MJCF_DIR,
    EXERCISE_SPECS_PATH,
    GLB_PATH,
    MJCF_DIR,
    REPO_ROOT,
    REST_JSON_PATH,
    qa_gate,
)
from .content_cache import (
    CONTENT_ROOT,
    atomic_write,
    digest,
    file_digest,
    read_object,
    read_record,
    versions,
    write_record,
)
from .motion_compiler import compile_exercise
from .qa_gate import evaluate_shanim_qa, write_qa_reports
from .render_sheets import render_contact_sheet_and_gif
from .shanim_encoder import build_packs_and_manifest
from .video_extractor import bundle_key, pose_environment, read_pose_bundle

M6_CACHE_DIR = CONTENT_ROOT / "m6_cache"
M6_SHEETS_DIR = CONTENT_ROOT / "m6_sheets"
M6_QA_DIR = CONTENT_ROOT / "qa" / "m6"

ALL_CATEGORIES = ["chest", "back", "shoulders", "arms", "legs", "core", "cardio", "mobility"]

# Rhythmic timing-anomaly exercises + cross-category / cross-equipment representatives
REPRESENTATIVE_SHEET_ANIMS = [
    # Rhythmic / timing-anomaly cardio & conditioning
    "cardio_run",
    "incline_treadmill_walk",
    "cardio_bike",
    "assault_air_bike",
    "jump_rope",
    "jumping_jack",
    "mountain_climber",
    "cardio_row",
    "bicycle_crunch",
    "skater_hop",
    "jump_squat",
    "high_knees",
    "battle_rope_waves",
    "flutter_kicks",
    "turkish_get_up",
    "barbell_thruster",
    "box_jump",
    # Representative equipment & 8-category coverage
    "flat_barbell_bench",
    "incline_dumbbell_press",
    "decline_barbell_bench_press",
    "pec_deck_fly",
    "dips",
    "lat_pulldown",
    "cable_row",
    "pull_up",
    "barbell_row",
    "t_bar_row",
    "ring_row",
    "dumbbell_shoulder_press",
    "seated_dumbbell_shoulder_press",
    "lateral_raise",
    "face_pull",
    "barbell_curl",
    "ez_bar_curl",
    "triceps_pushdown",
    "romanian_deadlift",
    "goblet_squat",
    "leg_press",
    "hack_squat",
    "leg_extension",
    "trap_bar_deadlift",
    "hip_abduction_machine",
    "calf_raise",
    "ab_wheel_rollout",
    "swiss_ball_pike",
    "band_pull_apart",
    "banded_clamshell",
    "landmine_rotation",
    "crunch",
    "plank",
    "pallof_press",
    "russian_twist",
    "foam_roller_thoracic_ext",
    "worlds_greatest_stretch",
    "kettlebell_swing",
    "sled_push",
]


def _compiler_key(keyframe_count: int, n_eval: int) -> str:
    # Include new local solver/QA modules automatically, not just the CLI entry point.
    sources = {
        p.name: file_digest(p) for p in COMPILER_DIR.glob("*.py")
        if not p.name.startswith("test_") and not p.name.endswith("_test.py")
    }
    return digest({
        "source": sources,
        "loader": file_digest(COMPILER_DIR.parent / "spike" / "bvh_glb_loader.py"),
        "versions": versions("mujoco", "mink", "qpsolvers", "daqp", "numpy", "scipy"),
        "threads": [os.getenv("OMP_NUM_THREADS"), os.getenv("MKL_NUM_THREADS")],
        "keyframes": keyframe_count,
        "samples": n_eval,
        "rig": file_digest(MJCF_DIR / "forma_v2.xml"),
        "rest": file_digest(REST_JSON_PATH),
        "skin": file_digest(GLB_PATH),
        "collisionPairs": file_digest(COLLISION_PAIRS_PATH),
    })


def _exercise_key(spec: dict[str, Any], compiler: str, pose_key: str) -> str:
    mocap = spec.get("mocapSource")
    return digest({
        "compiler": compiler,
        "pose": pose_key,  # includes the complete spec and all reference video bytes
        "mocap": file_digest(ASSETS_EVAL_DIR / mocap["file"]) if mocap else None,
        "equipment": {sid: file_digest(EQUIP_MJCF_DIR / f"{sid}.xml") for sid in spec.get("equipmentStations", [])},
    })


def _read_cached_exercise(
    spec: dict[str, Any], key: str, pose_key: str,
) -> tuple[dict[str, Any], bytes, dict[str, Any] | None] | None:
    aid = spec["animId"]
    meta = read_record(M6_CACHE_DIR / f"{aid}.json", key)
    if meta is None or meta.get("animId") != aid:
        return None
    try:
        blob = (M6_CACHE_DIR / f"{aid}.shanim").read_bytes()
    except OSError:
        return None
    if not blob or hashlib.sha256(blob).hexdigest() != meta.get("blobSha256"):
        return None
    bundle = None
    if meta["sourceLane"] == "lane1_video":
        bundle = read_pose_bundle(spec, pose_key)
        if bundle is None or digest(bundle) != meta.get("bundleSha256"):
            return None
    return meta, blob, bundle


def _save_cached_exercise(
    spec: dict[str, Any], res: dict[str, Any], qa: dict[str, Any], key: str, pose_key: str,
) -> dict[str, Any]:
    aid = spec["animId"]
    bundle = None
    if res["sourceLane"] == "lane1_video":
        bundle = read_pose_bundle(spec, pose_key)
        if bundle is None:
            raise RuntimeError(f"Missing or stale QA reference bundle for {aid}")
    meta = {
        "animId": aid,
        "packId": res["packId"],
        "status": res["status"],
        "sourceLane": res["sourceLane"],
        "videoFile": res["videoFile"],
        "fallbackReason": res["fallbackReason"],
        "durationSec": res["durationSec"],
        "cycleUnit": res["cycleUnit"],
        "surfaceSpec": res["surfaceSpec"],
        "beltTravelPerCycle": res["beltTravelPerCycle"],
        "equipmentBindings": res["equipmentBindings"],
        "qa": qa,
        "blobSha256": hashlib.sha256(res["blob"]).hexdigest(),
        "bundleSha256": digest(bundle) if bundle is not None else None,
    }
    atomic_write(M6_CACHE_DIR / f"{aid}.shanim", res["blob"])
    write_record(M6_CACHE_DIR / f"{aid}.json", key, meta)
    return meta


def _compile_one_worker(
    spec: dict[str, Any], keyframe_count: int, n_eval: int, key: str, pose_key: str, force: bool,
) -> dict[str, Any]:
    aid = spec["animId"]
    meta_path = M6_CACHE_DIR / f"{aid}.json"
    t0 = time.time()
    try:
        res = compile_exercise(spec, keyframe_count=keyframe_count, n_eval=n_eval, force_extract=force)
        qa = evaluate_shanim_qa(
            res["blob"],
            spec,
            ref_2d=res.get("ref_2d"),
            evidence_sheet_path=str(M6_SHEETS_DIR / f"{aid}_sheet.png"),
            n_samples=n_eval,
        )
        meta = _save_cached_exercise(spec, res, qa, key, pose_key)
        meta["_elapsedSec"] = round(time.time() - t0, 1)
        return meta
    except Exception as exc:
        err_meta = {
            "animId": aid,
            "packId": spec["packId"],
            "status": "RETAINED_V1",
            "sourceLane": "retained_v1",
            "videoFile": spec.get("selectedVideoFile") or (spec.get("videoFiles") or [None])[0],
            "fallbackReason": f"compiler_exception: {exc}",
            "durationSec": spec["baselineDurationSec"],
            "cycleUnit": spec["cycleUnit"],
            "surfaceSpec": spec["surfaceSpec"],
            "beltTravelPerCycle": spec.get("beltTravelPerCycle", 0.0),
            "equipmentBindings": [],
            "qa": {
                "animId": aid,
                "passed": False,
                "samplesEvaluated": 0,
                "durationSec": spec["baselineDurationSec"],
                "metrics": {},
                "diagnostics": [{
                    "animId": aid,
                    "bodyPartOrEquipment": "compiler",
                    "cycle01": 0.0,
                    "phaseLabel": "Compile",
                    "severity": "BLOCKER",
                    "metric": str(exc),
                    "evidenceSheetPath": None,
                }],
            },
            "_elapsedSec": round(time.time() - t0, 1),
        }
        # No cache stamp: a failed retry must not inherit an earlier passing blob.
        atomic_write(meta_path, json.dumps(err_meta, indent=2).encode("utf-8"))
        return err_meta


def compile_and_qa_batch(
    anim_ids: list[str],
    specs_all: dict[str, Any],
    force: bool = False,
    retry_failed: bool = False,
    keyframe_count: int = 96,
    n_eval: int = 96,
    workers: int = 4,
) -> list[dict[str, Any]]:
    # Refresh the QA module's in-process skin too when running successive batches.
    qa_gate._GLB_SKIN_CACHE = None
    compiler = _compiler_key(keyframe_count, n_eval)
    environment = pose_environment()
    results_map: dict[str, dict[str, Any]] = {}
    todo: dict[str, tuple[str, str]] = {}

    for aid in anim_ids:
        spec = specs_all[aid]
        pose_key = bundle_key(spec, environment)
        key = _exercise_key(spec, compiler, pose_key)
        cached = None if force else _read_cached_exercise(spec, key, pose_key)
        if cached is not None and (cached[0]["qa"]["passed"] or not retry_failed):
            results_map[aid] = cached[0]
            continue
        todo[aid] = (key, pose_key)

    def _log_meta(idx: int, total: int, meta: dict[str, Any]) -> None:
        aid = meta["animId"]
        qa = meta["qa"]
        m = qa.get("metrics", {})
        el = meta.get("_elapsedSec", 0.0)
        if not m:
            print(f"[{idx}/{total} {aid}] ERROR in {el}s: {meta.get('fallbackReason')}", flush=True)
            return
        tag = "PASS" if qa["passed"] else "FAIL"
        print(
            f"[{idx}/{total} {aid}] {tag} in {el}s | "
            f"lane={meta['sourceLane']} dur={qa['durationSec']}s "
            f"self={m['maxForbiddenPenCm']} env={m['maxEnvPenCm']} "
            f"fgap={m['minFootGapCm']} grip={m['maxGripErrorCm']} "
            f"roll={m['maxTorsoRollDeg']} wrap={m['loopClosurePosCm']}/{m['loopClosureDeg']}",
            flush=True,
        )
        for d in qa["diagnostics"]:
            print(f"    -> {d['severity']} [{d['bodyPartOrEquipment']}@{d['cycle01']}] {d['metric']}", flush=True)

    if todo:
        if workers <= 1 or len(todo) == 1:
            for idx, aid in enumerate(todo, 1):
                meta = _compile_one_worker(specs_all[aid], keyframe_count, n_eval, *todo[aid], force)
                results_map[aid] = meta
                _log_meta(idx, len(todo), meta)
        else:
            max_w = min(workers, len(todo), max(1, (os.cpu_count() or 4)))
            with ProcessPoolExecutor(max_workers=max_w) as ex:
                futs = {
                    ex.submit(_compile_one_worker, specs_all[aid], keyframe_count, n_eval, *todo[aid], force): aid
                    for aid in todo
                }
                for done_n, fut in enumerate(as_completed(futs), 1):
                    meta = fut.result()
                    results_map[meta["animId"]] = meta
                    _log_meta(done_n, len(todo), meta)

    return [results_map[aid] for aid in anim_ids]


def finalize_all_256(
    specs_all: dict[str, Any], render_sheets_flag: bool = False, *, keyframe_count: int = 96, n_eval: int = 96,
) -> dict[str, Any]:
    out_dir = REPO_ROOT / "public" / "studio3d"
    compiled_entries: list[dict[str, Any]] = []
    retained_entries: list[dict[str, Any]] = []
    qa_results: list[dict[str, Any]] = []
    warn_anims: list[str] = []

    if not specs_all or specs_all != read_object(EXERCISE_SPECS_PATH)["exercises"]:
        raise ValueError("Finalization requires the full current exercise specifications")
    # Validate all entries before the first publication write. Consume only the
    # verified byte snapshots, not a second read of potentially replaced files.
    compiler = _compiler_key(keyframe_count, n_eval)
    environment = pose_environment()
    bundles: dict[str, dict[str, Any]] = {}
    for aid, spec in sorted(specs_all.items()):
        pose_key = bundle_key(spec, environment)
        key = _exercise_key(spec, compiler, pose_key)
        cached = _read_cached_exercise(spec, key, pose_key)
        if not cached:
            raise RuntimeError(f"Missing, corrupt or stale M6 cache for {aid}; recompile before finalizing")
        meta, blob, bundle = cached
        if render_sheets_flag and bundle is not None:
            bundles[aid] = bundle
        qa = meta["qa"]
        qa_results.append(qa)

        if qa.get("passed"):
            compiled_entries.append({
                "animId": aid,
                "packId": meta["packId"],
                "status": meta["status"],
                "sourceLane": meta["sourceLane"],
                "videoFile": meta["videoFile"],
                "fallbackReason": meta["fallbackReason"],
                "durationSec": meta["durationSec"],
                "cycleUnit": meta["cycleUnit"],
                "surfaceSpec": meta["surfaceSpec"],
                "beltTravelPerCycle": meta["beltTravelPerCycle"],
                "equipmentBindings": meta["equipmentBindings"],
                "blob": blob,
            })
            if any(d["severity"] == "WARN" for d in qa.get("diagnostics", [])):
                warn_anims.append(aid)
        else:
            blockers = [f"{d['bodyPartOrEquipment']}:{d['metric']}" for d in qa.get("diagnostics", []) if d["severity"] == "BLOCKER"]
            reason = meta.get("fallbackReason") or ("; ".join(blockers) if blockers else "QA blocker")
            retained_entries.append({
                "animId": aid,
                "durationSec": spec["baselineDurationSec"],
                "cycleUnit": spec["cycleUnit"],
                "surfaceSpec": spec["surfaceSpec"],
                "beltTravelPerCycle": spec.get("beltTravelPerCycle", 0.0),
                "videoFile": meta.get("videoFile") or spec.get("selectedVideoFile"),
                "fallbackReason": f"Quality-First retain V1: {reason}",
            })

    manifest_path = build_packs_and_manifest(
        compiled_entries,
        out_root=out_dir,
        retained_v1_entries=retained_entries,
    )
    qa_json, qa_md = write_qa_reports(qa_results, M6_QA_DIR)

    # Write all_256_cadence_updates.json for M6b
    manifest_obj = read_object(manifest_path)
    qa_by_id = {r["animId"]: r for r in qa_results}
    cadence_map: dict[str, Any] = {}
    for aid in sorted(specs_all.keys()):
        ex_m = manifest_obj["exercises"][aid]
        qr = qa_by_id.get(aid, {})
        cadence_map[aid] = {
            "durationSec": ex_m["durationSec"],
            "cycleUnit": ex_m["cycleUnit"],
            "beltTravelPerCycle": ex_m["beltTravelPerCycle"],
            "status": ex_m["status"],
            "sourceLane": ex_m["sourceLane"],
            "videoFile": ex_m["videoFile"],
            "fallbackReason": ex_m.get("fallbackReason"),
            "qaPassed": bool(qr.get("passed", False)),
            "metrics": qr.get("metrics", {}),
        }
    cad_path = REPO_ROOT / "tools" / "motion-pipeline" / "all_256_cadence_updates.json"
    cad_path.write_text(json.dumps({"exercises": cadence_map}, indent=2) + "\n", encoding="utf-8")

    sheets_rendered: dict[str, str] = {}
    if render_sheets_flag:
        target_sheets = sorted(set(REPRESENTATIVE_SHEET_ANIMS + warn_anims))
        M6_SHEETS_DIR.mkdir(parents=True, exist_ok=True)
        entries = {entry["animId"]: entry for entry in compiled_entries}
        blender = file_digest(BLENDER_EXE)
        for aid in target_sheets:
            if aid not in entries:
                continue
            entry = entries[aid]
            spec = specs_all[aid]
            bundle = bundles.get(aid, {})
            cycle_frames = bundle.get("cycleFrames")
            video_path = bundle.get("selectedVideoPath") or spec.get("selectedVideoFile")
            sheet_p = M6_SHEETS_DIR / f"{aid}_sheet.png"
            gif_p = M6_SHEETS_DIR / f"{aid}_preview.gif"
            record = M6_SHEETS_DIR / f"{aid}_sheet.json"
            sheet_key = digest([compiler, environment, blender, versions("pillow"), spec, cycle_frames,
                                file_digest(Path(video_path)) if video_path else None,
                                hashlib.sha256(entry["blob"]).hexdigest()])
            if (sheet_p.exists() and gif_p.exists() and read_record(record, sheet_key) ==
                    {"sheet": file_digest(sheet_p), "gif": file_digest(gif_p)}):
                sheets_rendered[aid] = str(sheet_p)
                continue
            out = render_contact_sheet_and_gif(
                entry["blob"],
                spec,
                out_dir=M6_SHEETS_DIR,
                cycle_frames=cycle_frames,
                video_path=video_path,
            )
            write_record(record, sheet_key, {"sheet": file_digest(sheet_p), "gif": file_digest(gif_p)})
            sheets_rendered[aid] = str(out["sheetPath"])
            print(f"[sheet] Rendered {out['sheetPath']}", flush=True)

    return {
        "manifestPath": str(manifest_path),
        "cadencePath": str(cad_path),
        "qaJsonPath": str(qa_json),
        "qaMdPath": str(qa_md),
        "migratedCount": sum(1 for e in compiled_entries if e["status"] == "MIGRATED_V2"),
        "hybridCount": sum(1 for e in compiled_entries if e["status"] == "HYBRID_V2"),
        "retainedCount": len(retained_entries),
        "warnCount": len(warn_anims),
        "sheetsCount": len(sheets_rendered),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="M6a 256-Exercise Resumable Batch Runner")
    parser.add_argument("--categories", nargs="+", default=ALL_CATEGORIES)
    parser.add_argument("--exercises", nargs="+", default=[])
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--retry-failed", action="store_true")
    parser.add_argument("--finalize", action="store_true")
    parser.add_argument("--render-sheets", action="store_true")
    args = parser.parse_args()

    specs_all = read_object(EXERCISE_SPECS_PATH)["exercises"]

    if args.exercises:
        res = compile_and_qa_batch(args.exercises, specs_all, force=args.force, retry_failed=args.retry_failed, workers=args.workers)
        n_pass = sum(1 for r in res if r["qa"]["passed"])
        print(f"=== Exercises DONE: {n_pass}/{len(args.exercises)} PASS ===", flush=True)
    else:
        for cat in args.categories:
            cat_ids = sorted(aid for aid, sp in specs_all.items() if sp["packId"] == cat)
            print(f"=== Category {cat} ({len(cat_ids)} exercises) ===", flush=True)
            res = compile_and_qa_batch(cat_ids, specs_all, force=args.force, retry_failed=args.retry_failed, workers=args.workers)
            n_pass = sum(1 for r in res if r["qa"]["passed"])
            print(f"=== Category {cat} DONE: {n_pass}/{len(cat_ids)} PASS ===", flush=True)

    if args.finalize:
        summary = finalize_all_256(specs_all, render_sheets_flag=args.render_sheets)
        print(json.dumps(summary, indent=2), flush=True)


if __name__ == "__main__":
    main()
