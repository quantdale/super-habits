"""Cache-free controls: python -B -m unittest compiler.fidelity_test"""

import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

from . import SHANIM_ACTIVE_BONES, load_rest_spec
from .fidelity import (
    align_curves,
    clip_landmarks,
    compare_joints,
    disposition,
    frame_times,
    joint_angles,
    phase_correlations,
    read_clip,
    reference_window,
)
from .shanim_encoder import ShanimClipData, decode_shanim_clip, encode_shanim_clip


def hinge(degrees: np.ndarray) -> np.ndarray:
    """Only the left elbow moves; the other joints are straight."""
    points = np.zeros((len(degrees), 12, 3))
    points[:, :, 1] = np.repeat([0, 1, 2, -1, -2, -3], 2)
    points[:, 4, 0] = np.sin(np.radians(degrees))
    points[:, 4, 1] = 1 - np.cos(np.radians(degrees))
    return points


class FidelityTests(unittest.TestCase):
    def test_packed_quaternion_rotates_only_the_expected_forearm(self):
        rotations = np.tile([0.0, 0.0, 0.0, 1.0], (2, len(SHANIM_ACTIVE_BONES), 1))
        rotations[1, SHANIM_ACTIVE_BONES.index("lowerarm_l")] = [0, 0, 1, 1]
        clip = ShanimClipData("test", 2, np.zeros((2, 3)), rotations, np.zeros(2))
        motion = clip_landmarks(decode_shanim_clip(encode_shanim_clip(clip)), load_rest_spec()["gltfNodes"])
        np.testing.assert_allclose(joint_angles(motion, np.array([0, 2, 4])), [180, 90], atol=0.2)
        np.testing.assert_allclose(joint_angles(motion, np.array([1, 3, 5])), [180, 180], atol=0.2)

    def test_one_global_lag_does_not_hide_an_out_of_phase_limb(self):
        phase = np.arange(32) / 32
        angle = np.sin(2 * np.pi * phase)
        matching = phase_correlations(angle, phase, np.roll(angle, 8))
        opposite = phase_correlations(angle, phase, np.roll(angle, -8))
        curves = {"a": matching, "b": matching, "c": opposite}
        joints = {key: {"flags": []} for key in curves}
        self.assertEqual(align_curves(curves, joints), 0.25)
        self.assertEqual(joints["a"]["alignedR"], 1)
        self.assertEqual(joints["c"]["bestR"], 1)
        self.assertEqual(joints["c"]["alignedR"], -1)
        self.assertEqual(joints["c"]["flags"], ["timing"])

    def test_good_correlation_cannot_clear_range_and_offset(self):
        phase = np.linspace(0, 1, 33)
        wave = np.cos(2 * np.pi * phase)
        result = compare_joints(hinge(90 + 40 * wave), np.ones((33, 12)), phase, hinge(120 + 10 * wave[:-1]))
        elbow = result["joints"]["elbow_l"]
        self.assertEqual(elbow["alignedR"], 1)
        self.assertEqual(elbow["flags"], ["short", "offset"])
        self.assertEqual(disposition(dict(result, clipSource="shipped")), "review_range_or_offset")
        self.assertEqual(disposition(dict(result, clipSource="rejected_candidate")), "rejected_candidate")

    def test_low_motion_and_missing_phase_have_no_correlation_score(self):
        phase = np.linspace(0, 1, 33)
        motion = hinge(90 + 40 * np.cos(2 * np.pi * phase))
        visibility = np.ones((33, 12))
        visibility[10:18, 4] = 0
        result = compare_joints(motion, visibility, phase, motion[:-1])
        self.assertIsNone(result["commonLag"])
        self.assertEqual(result["joints"]["elbow_l"]["flags"], ["insufficient"])
        self.assertEqual(result["joints"]["elbow_r"]["flags"], ["low_motion"])
        self.assertNotIn("alignedR", result["joints"]["elbow_l"])
        motion[0, 0] = np.nan
        with self.assertRaisesRegex(ValueError, "non-finite"):
            compare_joints(motion, visibility, phase, motion[:-1])

    def test_pose_identity_missing_rtm_and_actual_frame_span(self):
        path = r"C:\exercise\reference.mp4"
        entry = {"videoFile": "reference.mp4", "durationSec": 2}
        spec = {"videoFiles": [path], "cadenceBoundsSec": [1, 3]}
        bundle = {
            "animId": "test",
            "selectedVideoPath": path,
            "selectedVideoFile": "reference.mp4",
            "durationSec": 2,
            "activeWindowSec": [1, 4],
            "cycleFrames": [
                {"frame": i, "t": i / 10, "vis": [1] * 33, "w3d": [[1, 2, 3]] * 33} for i in (10, 20, 40)
            ],
            "rtmData": {"frames": [{"frame": 10, "k2d": None}, {"frame": 20, "k2d": [[1, 2]]}]},
        }
        _, _, phase, window = reference_window("test", entry, spec, bundle)
        np.testing.assert_allclose(phase, [0, 1 / 3, 1])
        self.assertEqual(window["rtmMissing"], 2)
        self.assertTrue(window["spanMismatch"])
        with self.assertRaisesRegex(ValueError, "identity"):
            reference_window("wrong", entry, spec, bundle)
        with self.assertRaisesRegex(ValueError, "chronology"):
            frame_times(bundle["cycleFrames"][::-1], [1, 4])
        bundle["cycleFrames"][1]["t"] += 0.1
        with self.assertRaisesRegex(ValueError, "timestamps"):
            frame_times(bundle["cycleFrames"], [1, 4])

    def test_wrong_packed_bytes_and_relabelled_rejection_are_errors(self):
        qa = {"animId": "test", "durationSec": 2, "passed": True, "diagnostics": []}
        spec = {"animId": "test", "packId": "arms", "cycleUnit": "rep", "equipmentBindings": []}
        meta = dict(spec, qa=qa, sourceLane="lane1_video", status="MIGRATED_V2", videoFile="a", durationSec=2)
        entry = dict(meta, byteOffset=1, byteLength=2)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            m6 = root / "m6_cache"
            m6.mkdir()
            (m6 / "test.json").write_text(json.dumps(meta), encoding="utf-8")
            (m6 / "test.shanim").write_bytes(b"ab")
            self.assertEqual(read_clip("test", entry, spec, qa, {"arms": b"Xab"}, root)[0], b"ab")
            with self.assertRaisesRegex(ValueError, "byte range"):
                read_clip("test", entry, spec, qa, {"arms": b"Xba"}, root)
            entry = dict(
                entry, status="RETAINED_V1", sourceLane="retained_v1", byteOffset=0, byteLength=0, packId=None
            )
            with self.assertRaisesRegex(ValueError, "rejected"):
                read_clip("test", entry, spec, qa, {}, root)
            qa.update(passed=False, diagnostics=[{"severity": "BLOCKER"}])
            (m6 / "test.json").write_text(json.dumps(meta), encoding="utf-8")
            self.assertEqual(read_clip("test", entry, spec, qa, {}, root)[0], b"ab")
