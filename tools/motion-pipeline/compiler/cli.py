"""
CLI entrypoint for the SuperHabits Offline Motion Compiler & QA Gate.

Examples:
  # Smoke check (2 diverse pilot clips into outside-repo scratch cache):
  python -m compiler.cli --smoke

  # Compile specific exercises into a custom output directory:
  python -m compiler.cli --exercises cardio_run mountain_climber flat_barbell_bench --out-dir C:\\Users\\palac\\.cache\\superhabits-motion\\pilot
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path
from typing import Any

from . import (
    EXERCISE_SPECS_PATH,
    QA_CACHE_DIR,
    REPO_ROOT,
    SHEETS_CACHE_DIR,
    SMOKE_OUT_DIR,
)
from .content_cache import read_object
from .motion_compiler import compile_exercise
from .qa_gate import evaluate_shanim_qa, write_qa_reports
from .render_sheets import render_contact_sheet_and_gif
from .shanim_encoder import build_packs_and_manifest
from .video_extractor import bundle_key, pose_environment, read_pose_bundle

PILOT_EXERCISES = [
    "cardio_run",
    "mountain_climber",
    "burpee",
    "worlds_greatest_stretch",
    "flat_barbell_bench",
    "romanian_deadlift",
    "goblet_squat",
    "kettlebell_swing",
    "lateral_raise",
    "turkish_get_up",
    "lat_pulldown",
    "cable_row",
    "leg_press",
    "pec_deck_fly",
]


def run_pipeline(
    anim_ids: list[str],
    out_dir: Path,
    render_sheets: bool = True,
    keyframe_count: int = 48,
    n_eval: int = 96,
    sheets_dir: Path | None = None,
    qa_dir: Path | None = None,
    include_retained_v1: bool = False,
) -> dict[str, Any]:
    if out_dir.resolve().is_relative_to((REPO_ROOT / "public").resolve()):
        raise ValueError("Use batch_m6 --finalize for public packs, not diagnostic candidates")
    specs_all = read_object(EXERCISE_SPECS_PATH)["exercises"]

    compiled_entries: list[dict[str, Any]] = []
    qa_results: list[dict[str, Any]] = []
    render_outputs: dict[str, dict[str, str]] = {}

    for aid in anim_ids:
        t0 = time.time()
        spec = specs_all[aid]
        print(f"[{aid}] Compiling via {spec['primaryLane']}...", flush=True)
        res = compile_exercise(spec, keyframe_count=keyframe_count, n_eval=n_eval)

        sheet_path_str: str | None = None
        if render_sheets:
            cycle_frames = None
            video_path = spec.get("selectedVideoFile")
            if res["sourceLane"] == "lane1_video":
                bundle = read_pose_bundle(spec, bundle_key(spec, pose_environment()))
                if bundle is None:
                    raise RuntimeError(f"Missing or stale reference bundle for {aid}")
                cycle_frames = bundle["cycleFrames"]
                video_path = bundle["selectedVideoPath"]

            sheets = render_contact_sheet_and_gif(
                res["blob"],
                spec,
                out_dir=sheets_dir or (out_dir / "sheets"),
                cycle_frames=cycle_frames,
                video_path=video_path,
            )
            sheet_path_str = str(sheets["sheetPath"])
            render_outputs[aid] = {k: str(v) for k, v in sheets.items()}

        qa = evaluate_shanim_qa(
            res["blob"],
            spec,
            ref_2d=res.get("ref_2d"),
            evidence_sheet_path=sheet_path_str,
            n_samples=n_eval,
        )
        qa_results.append(qa)
        compiled_entries.append(res)

        m = qa["metrics"]
        print(
            f"[{aid}] {'PASS' if qa['passed'] else 'FAIL'} in {time.time() - t0:.1f}s | "
            f"bytes={len(res['blob'])} dur={qa['durationSec']}s "
            f"selfPen={m['maxForbiddenPenCm']}cm envPen={m['maxEnvPenCm']}cm "
            f"skinMinY={m['minSkinVertY_m']}m drift={m['maxContactDriftCm']}cm "
            f"wrap={m['loopClosurePosCm']}cm/{m['loopClosureDeg']}deg",
            flush=True,
        )
        if qa["diagnostics"]:
            for d in qa["diagnostics"]:
                print(f"    -> {d['severity']} [{d['bodyPartOrEquipment']}@{d['cycle01']}] {d['metric']}", flush=True)

    retained_entries: list[dict[str, Any]] | None = None
    if include_retained_v1:
        compiled_set = set(anim_ids)
        retained_entries = []
        for aid, sp in sorted(specs_all.items()):
            if aid in compiled_set:
                continue
            retained_entries.append({
                "animId": aid,
                "durationSec": sp["baselineDurationSec"],
                "cycleUnit": sp["cycleUnit"],
                "surfaceSpec": sp["surfaceSpec"],
                "beltTravelPerCycle": sp.get("beltTravelPerCycle", 0.0),
                "videoFile": sp.get("selectedVideoFile"),
                "fallbackReason": "Retained V1 pending M6 full migration",
            })

    manifest_path = build_packs_and_manifest(
        compiled_entries,
        out_root=out_dir,
        retained_v1_entries=retained_entries,
    )
    qa_json, qa_md = write_qa_reports(qa_results, qa_dir or (out_dir / "qa"))
    return {
        "manifestPath": str(manifest_path),
        "qaJsonPath": str(qa_json),
        "qaMdPath": str(qa_md),
        "renderOutputs": render_outputs,
        "allPassed": all(r["passed"] for r in qa_results),
        "qaResults": qa_results,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="SuperHabits Offline Motion Compiler & QA Gate")
    parser.add_argument("--smoke", action="store_true", help="Run 2-exercise smoke test into scratch cache")
    parser.add_argument("--pilot", action="store_true", help="Run the 14-exercise pilot outside production")
    parser.add_argument("--exercises", nargs="+", default=[], help="animIds to compile")
    parser.add_argument("--out-dir", type=Path, default=SMOKE_OUT_DIR, help="Output directory (outside repo)")
    parser.add_argument("--sheets-dir", type=Path, default=None, help="Override contact sheet output directory")
    parser.add_argument("--qa-dir", type=Path, default=None, help="Override QA report output directory")
    parser.add_argument("--include-retained", action="store_true", help="Include remaining exercises as RETAINED_V1 in manifest.json")
    parser.add_argument("--no-render", action="store_true", help="Skip Blender contact sheet rendering")
    parser.add_argument("--keyframes", type=int, default=48)
    args = parser.parse_args()

    if args.pilot:
        targets = PILOT_EXERCISES
        out_dir = args.out_dir / "pilot"
        sheets_dir = args.sheets_dir or (SHEETS_CACHE_DIR.parent / "pilot_sheets")
        qa_dir = args.qa_dir or (QA_CACHE_DIR / "pilot")
        include_retained = True
    else:
        targets = ["cardio_run", "flat_barbell_bench"] if args.smoke else args.exercises
        out_dir = args.out_dir
        sheets_dir = args.sheets_dir
        qa_dir = args.qa_dir
        include_retained = args.include_retained

    if not targets:
        parser.error("Specify --smoke, --pilot, or --exercises <animId ...>")

    summary = run_pipeline(
        targets,
        out_dir=out_dir,
        render_sheets=not args.no_render,
        keyframe_count=args.keyframes,
        sheets_dir=sheets_dir,
        qa_dir=qa_dir,
        include_retained_v1=include_retained,
    )
    if args.pilot:
        manifest_obj = read_object(Path(summary["manifestPath"]))
        qa_by_id = {r["animId"]: r for r in summary["qaResults"]}
        cadence_updates = {}
        for aid in PILOT_EXERCISES:
            ex_m = manifest_obj["exercises"][aid]
            qr = qa_by_id[aid]
            cadence_updates[aid] = {
                "durationSec": ex_m["durationSec"],
                "cycleUnit": ex_m["cycleUnit"],
                "beltTravelPerCycle": ex_m["beltTravelPerCycle"],
                "status": ex_m["status"],
                "sourceLane": ex_m["sourceLane"],
                "videoFile": ex_m["videoFile"],
                "qaPassed": qr["passed"],
                "metrics": qr["metrics"],
            }
        cad_path = out_dir / "pilot_cadence_updates.json"
        cad_path.write_text(json.dumps({"pilotExercises": cadence_updates}, indent=2) + "\n", encoding="utf-8")
        print(f"[pilot] Wrote {cad_path}")
    print(json.dumps({k: v for k, v in summary.items() if k != "qaResults"}, indent=2))
    if not summary["allPassed"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
