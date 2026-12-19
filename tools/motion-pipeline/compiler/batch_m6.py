"""
Deterministic, Resumable 256-Exercise M6a Compiler, QA Gate & Sheet Batch Runner.

Caches per-exercise compiled `.shanim` + QA metadata strictly outside Git under
`C:\\Users\\palac\\.cache\\superhabits-motion\\m6_cache\\`, supports category-level
resumption, and enforces the Quality-First Rule: only exercises that pass all
hardened `qa_gate.py` checks (`0 BLOCKERs`) are promoted to `MIGRATED_V2` / `HYBRID_V2`;
any remaining failure stays `RETAINED_V1` with its exact `fallbackReason`.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ProcessPoolExecutor, as_completed
import json
import os
import time

os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("MKL_NUM_THREADS", "2")
from pathlib import Path
from typing import Any

from . import (
    CACHE_ROOT,
    EXERCISE_SPECS_PATH,
    POSE_CACHE_DIR,
    QA_CACHE_DIR,
    REPO_ROOT,
    ensure_cache_dirs,
)
from .motion_compiler import compile_exercise
from .qa_gate import evaluate_shanim_qa, write_qa_reports
from .render_sheets import render_contact_sheet_and_gif
from .shanim_encoder import build_packs_and_manifest

M6_CACHE_DIR = CACHE_ROOT / "m6_cache"
M6_SHEETS_DIR = CACHE_ROOT / "m6_sheets"
M6_QA_DIR = QA_CACHE_DIR / "m6"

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


def _save_cached_exercise(aid: str, res: dict[str, Any], qa: dict[str, Any]) -> None:
    M6_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    blob_path = M6_CACHE_DIR / f"{aid}.shanim"
    meta_path = M6_CACHE_DIR / f"{aid}.json"
    blob_path.write_bytes(res["blob"])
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
    }
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")


def _compile_one_worker(args_t: tuple[str, dict[str, Any], int, int]) -> dict[str, Any]:
    aid, spec, keyframe_count, n_eval = args_t
    ensure_cache_dirs()
    meta_path = M6_CACHE_DIR / f"{aid}.json"
    t0 = time.time()
    try:
        res = compile_exercise(spec, keyframe_count=keyframe_count, n_eval=n_eval)
        qa = evaluate_shanim_qa(
            res["blob"],
            spec,
            ref_2d=res.get("ref_2d"),
            evidence_sheet_path=str(M6_SHEETS_DIR / f"{aid}_sheet.png"),
            n_samples=n_eval,
        )
        _save_cached_exercise(aid, res, qa)
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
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
        meta_path.write_text(json.dumps(err_meta, indent=2) + "\n", encoding="utf-8")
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
    M6_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    results_map: dict[str, dict[str, Any]] = {}
    todo: list[str] = []

    for aid in anim_ids:
        meta_path = M6_CACHE_DIR / f"{aid}.json"
        blob_path = M6_CACHE_DIR / f"{aid}.shanim"
        if meta_path.exists() and blob_path.exists() and not force:
            cached = json.loads(meta_path.read_text(encoding="utf-8"))
            if cached["qa"]["passed"] or not retry_failed:
                results_map[aid] = cached
                continue
        todo.append(aid)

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
                meta = _compile_one_worker((aid, specs_all[aid], keyframe_count, n_eval))
                results_map[aid] = meta
                _log_meta(idx, len(todo), meta)
        else:
            max_w = min(workers, len(todo), max(1, (os.cpu_count() or 4)))
            with ProcessPoolExecutor(max_workers=max_w) as ex:
                futs = {
                    ex.submit(_compile_one_worker, (aid, specs_all[aid], keyframe_count, n_eval)): aid
                    for aid in todo
                }
                done_n = 0
                for fut in as_completed(futs):
                    done_n += 1
                    meta = fut.result()
                    results_map[meta["animId"]] = meta
                    _log_meta(done_n, len(todo), meta)

    return [results_map[aid] for aid in anim_ids]


def finalize_all_256(specs_all: dict[str, Any], render_sheets_flag: bool = False) -> dict[str, Any]:
    out_dir = REPO_ROOT / "public" / "studio3d"
    compiled_entries: list[dict[str, Any]] = []
    retained_entries: list[dict[str, Any]] = []
    qa_results: list[dict[str, Any]] = []
    warn_anims: list[str] = []

    for aid in sorted(specs_all.keys()):
        spec = specs_all[aid]
        meta_path = M6_CACHE_DIR / f"{aid}.json"
        blob_path = M6_CACHE_DIR / f"{aid}.shanim"
        if not meta_path.exists():
            retained_entries.append({
                "animId": aid,
                "durationSec": spec["baselineDurationSec"],
                "cycleUnit": spec["cycleUnit"],
                "surfaceSpec": spec["surfaceSpec"],
                "beltTravelPerCycle": spec.get("beltTravelPerCycle", 0.0),
                "videoFile": spec.get("selectedVideoFile") or (spec.get("videoFiles") or [None])[0],
                "fallbackReason": "Not compiled in M6 cache",
            })
            continue

        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        qa = meta["qa"]
        qa_results.append(qa)

        if qa.get("passed") and blob_path.exists():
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
                "blob": blob_path.read_bytes(),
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
    manifest_obj = json.loads(Path(manifest_path).read_text(encoding="utf-8"))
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
        for aid in target_sheets:
            if aid not in specs_all:
                continue
            blob_path = M6_CACHE_DIR / f"{aid}.shanim"
            meta_path = M6_CACHE_DIR / f"{aid}.json"
            if not blob_path.exists() or not meta_path.exists():
                continue
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            if not meta["qa"].get("passed"):
                continue
            spec = specs_all[aid]
            bundle_path = POSE_CACHE_DIR / f"{aid}_bundle.json"
            cycle_frames = None
            video_path = meta.get("videoFile") or spec.get("selectedVideoFile")
            if bundle_path.exists() and meta["sourceLane"] == "lane1_video":
                b = json.loads(bundle_path.read_text(encoding="utf-8"))
                cycle_frames = b.get("cycleFrames")
                video_path = b.get("selectedVideoPath")
            sheet_p = M6_SHEETS_DIR / f"{aid}_sheet.png"
            if sheet_p.exists():
                sheets_rendered[aid] = str(sheet_p)
                continue
            out = render_contact_sheet_and_gif(
                blob_path.read_bytes(),
                spec,
                out_dir=M6_SHEETS_DIR,
                cycle_frames=cycle_frames,
                video_path=video_path,
            )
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

    ensure_cache_dirs()
    specs_all = json.loads(EXERCISE_SPECS_PATH.read_text(encoding="utf-8"))["exercises"]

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
