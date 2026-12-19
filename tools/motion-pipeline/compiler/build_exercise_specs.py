"""
Generates `tools/motion-pipeline/exercise_specs.json` covering all 256 exercises
from authoritative TypeScript sources (`catalog/*.ts`, `animations/*.ts`,
`referenceTempoData.ts`) and `exercise_video_map.json`.
"""

from __future__ import annotations

import json
import pathlib
import re
from typing import Any

from . import EXERCISE_SPECS_PATH, REPO_ROOT, VIDEO_MAP_PATH
from .family_templates import (
    LANE3_HYBRID_ANIMS,
    MOCAP_LANE2_SOURCES,
    build_equipment_bindings_for_exercise,
    infer_cadence_bounds,
    infer_cycle_unit,
    infer_declarative_compiler_config,
    infer_hand_grips,
    infer_movement_family,
)

# Canonical equipment station mapping from animations/*.ts eq.* tokens
EQ_TOKEN_TO_STATION: dict[str, str] = {
    "floorMat": "floorMat",
    "flatBench": "flatBench",
    "benchRack": "benchRack",
    "inclineBench": "inclineBench",
    "declineBench": "declineBench",
    "preacherBench": "preacherBench",
    "plyoBox": "plyoBox",
    "studioWall": "studioWall",
    "calfBlock": "calfBlock",
    "romanChair": "romanChair",
    "captainsChair": "captainsChair",
    "barbell": "barbell",
    "ezBar": "ezBar",
    "trapBar": "trapBar",
    "pullupRig": "pullupRig",
    "landmine": "landmine",
    "dumbbellL": "dumbbellL",
    "dumbbellR": "dumbbellR",
    "kettlebell": "kettlebell",
    "kettlebellR": "kettlebellR",
    "weightPlate": "weightPlate",
    "medicineBall": "medicineBall",
    "dipBars": "dipBars",
    "gymRings": "gymRings",
    "nordicAnchor": "nordicAnchor",
    "abWheel": "abWheel",
    "swissBall": "swissBall",
    "foamRoller": "foamRoller",
    "prowlerSled": "prowlerSled",
    "smithRack": "smithRack",
    "legPress": "legPress",
    "hackSquat": "hackSquat",
    "pecDeck": "pecDeck",
    "legExtMachine": "legExtMachine",
    "legCurlStation": "legCurlStation",
    "seatedMachine": "seatedMachine",
    "hipMachine": "hipMachine",
    "seatedCalf": "seatedCalf",
    "treadmill": "treadmill",
    "bike": "bike",
    "assaultBike": "assaultBike",
    "rower": "rower",
    "skiErg": "skiErg",
    "battleRopes": "battleRopes",
    "jumpRopeLine": "jumpRope",
    "jumpRopeHandleL": "jumpRope",
    "jumpRopeHandleR": "jumpRope",
    "cableTower": "cableTower",
    "cableCrossover": "cableCrossover",
    "resistanceBand": "resistanceBand",
}


def _parse_catalog_entries() -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    catalog_dir = REPO_ROOT / "reboot" / "workout" / "catalog"
    # Match each object block `{ id: '...', ... }` in catalog files
    for p in sorted(catalog_dir.glob("*.ts")):
        txt = p.read_text(encoding="utf-8")
        # Split on `\n  {` entries
        blocks = re.split(r"\n\s*\{\s*\n\s*id:", txt)
        for blk in blocks[1:]:
            blk = "id:" + blk
            def _str(key: str, default: str = "") -> str:
                m = re.search(rf"{key}:\s*'([^']*)'", blk)
                return m.group(1) if m else default

            def _bool(key: str) -> bool:
                return bool(re.search(rf"{key}:\s*true\b", blk))

            eid = _str("id")
            anim_id = _str("animId")
            if not eid or not anim_id:
                continue
            entries.append({
                "id": eid,
                "animId": anim_id,
                "name": _str("name"),
                "bodyPart": _str("bodyPart"),
                "equipment": _str("equipment"),
                "movementPattern": _str("movementPattern"),
                "tempo": _str("tempo"),
                "isHold": _bool("isHold"),
                "unilateral": _bool("unilateral"),
            })
    assert len(entries) == 256, f"Expected 256 catalog entries, got {len(entries)}"
    return entries


def _parse_reference_durations() -> dict[str, float]:
    txt = (REPO_ROOT / "reboot" / "workout" / "studio3d" / "referenceTempoData.ts").read_text(encoding="utf-8")
    out: dict[str, float] = {}
    for m in re.finditer(r"^\s+([a-z0-9_]+):\s*([0-9.]+),", txt, re.M):
        out[m.group(1)] = float(m.group(2))
    assert len(out) == 256, f"Expected 256 durations in referenceTempoData.ts, got {len(out)}"
    return out


def _parse_animation_eq_usage() -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    anims_dir = REPO_ROOT / "reboot" / "workout" / "studio3d" / "animations"
    for p in sorted(anims_dir.glob("*Anims.ts")):
        txt = p.read_text(encoding="utf-8")
        matches = list(re.finditer(r"^\s{2}([a-z0-9_]+):\s*\(\{", txt, re.M))
        for i, m in enumerate(matches):
            aid = m.group(1)
            body = txt[m.start():(matches[i + 1].start() if i + 1 < len(matches) else len(txt))]
            eqs = sorted(set(re.findall(r"eq\.([a-zA-Z0-9_]+)", body) + re.findall(r"eq\.use\('([^']+)'\)", body)))
            modes = re.findall(
                r"setFlatBenchElevated\((true)\)|setInclineBenchAngle\('([^']+)'\)|setMode\('([^']+)'\)|positionSeatedMachineArms\([^,]+,[^,]+,[^,]+,\s*'([^']+)'",
                body,
            )
            hand_p = re.findall(r"handPosture([LR]):\s*'([^']+)'", body)
            out[aid] = {
                "eqs": [e for e in eqs if e != "use"],
                "modes": [next(x for x in m_t if x) for m_t in modes if any(m_t)],
                "handP": hand_p,
            }
    assert len(out) == 256, f"Expected 256 animation evaluators, got {len(out)}"
    return out


def build_all_exercise_specs() -> dict[str, Any]:
    catalog = _parse_catalog_entries()
    durations = _parse_reference_durations()
    eq_usage = _parse_animation_eq_usage()
    vmap = json.loads(VIDEO_MAP_PATH.read_text(encoding="utf-8"))
    vmap_by_anim = {r["animId"]: r for r in vmap}

    exercises_out: dict[str, Any] = {}
    for entry in catalog:
        aid = entry["animId"]
        usage = eq_usage[aid]
        raw_eqs = usage["eqs"]

        stations: list[str] = []
        for tok in raw_eqs:
            st = EQ_TOKEN_TO_STATION.get(tok)
            if st and st not in stations:
                stations.append(st)

        cycle_unit = infer_cycle_unit(aid, entry["movementPattern"], entry["isHold"], entry["unilateral"])
        cadence_bounds = infer_cadence_bounds(aid, cycle_unit)
        family = infer_movement_family(aid, entry["movementPattern"], entry["equipment"], stations)
        grip_l, grip_r = infer_hand_grips(aid, entry["equipment"], stations, usage["handP"])
        bindings, surface_spec, belt_travel = build_equipment_bindings_for_exercise(
            aid, raw_eqs, usage["modes"], stations
        )
        decl_cfg = infer_declarative_compiler_config(
            aid, family, cycle_unit, stations, surface_spec, raw_eqs
        )

        mocap_src = MOCAP_LANE2_SOURCES.get(aid)
        if mocap_src is not None:
            primary_lane = "lane2_mocap"
        elif aid in LANE3_HYBRID_ANIMS:
            primary_lane = "lane3_hybrid"
        else:
            primary_lane = "lane1_video"

        vrec = vmap_by_anim.get(aid, {})
        vfiles = list(vrec.get("videoFiles", []))
        vnames = list(vrec.get("videoNames", []))

        exercises_out[aid] = {
            "id": entry["id"],
            "animId": aid,
            "name": entry["name"],
            "bodyPart": entry["bodyPart"],
            "packId": entry["bodyPart"],
            "equipment": entry["equipment"],
            "movementPattern": entry["movementPattern"],
            "movementFamily": family,
            "cycleUnit": cycle_unit,
            "cadenceBoundsSec": cadence_bounds,
            "baselineDurationSec": durations[aid],
            "isHold": entry["isHold"],
            "unilateral": entry["unilateral"],
            "surfaceSpec": surface_spec,
            "beltTravelPerCycle": belt_travel,
            "equipmentStations": stations,
            "equipmentBindings": bindings,
            "handGripL": grip_l,
            "handGripR": grip_r,
            "stanceContactSchedule": decl_cfg["stanceContactSchedule"],
            "bilateralSymmetryMode": decl_cfg["bilateralSymmetryMode"],
            "romSpec": decl_cfg["romSpec"],
            "equipmentAnchorSpec": decl_cfg["equipmentAnchorSpec"],
            "primaryLane": primary_lane,
            "mocapSource": mocap_src,
            "videoNum": vrec.get("videoNum"),
            "videoFiles": vfiles,
            "videoNames": vnames,
            "selectedVideoFile": vfiles[0] if len(vfiles) == 1 else None,
        }

    payload = {
        "version": 1,
        "count": len(exercises_out),
        "exercises": exercises_out,
    }
    EXERCISE_SPECS_PATH.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return payload


if __name__ == "__main__":
    spec = build_all_exercise_specs()
    lanes: dict[str, int] = {}
    units: dict[str, int] = {}
    for e in spec["exercises"].values():
        lanes[e["primaryLane"]] = lanes.get(e["primaryLane"], 0) + 1
        units[e["cycleUnit"]] = units.get(e["cycleUnit"], 0) + 1
    print(f"Generated {EXERCISE_SPECS_PATH} ({spec['count']} exercises)")
    print("Lanes:", lanes)
    print("CycleUnits:", units)
