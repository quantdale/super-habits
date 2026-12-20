"""Run from tools/motion-pipeline: python -B -m unittest compiler.treadmill_contact_test."""

import unittest

import numpy as np

from . import SHANIM_ACTIVE_BONES, load_rest_spec
from .shanim_encoder import ShanimClipData
from .treadmill_contact import _sample_foot, diagnose_foot, shipped_report


class TreadmillContactTest(unittest.TestCase):
    def setUp(self):
        # 16 samples, -1 cm per interval, eight planted samples straddling zero.
        self.stance = np.arange(12, 20) % 16
        self.heel = np.zeros((16, 3))
        self.heel[:, 1] = 0.1
        self.heel[self.stance, 1] = 0
        self.heel[self.stance, 2] = -np.arange(8) * 0.01

    def measure(self):
        # Two rigid contact points suffice for a translating synthetic shoe.
        shoe = self.heel[:, None, :] + np.array([[0, 0, 0], [0, 0, 0.2]])
        result, = diagnose_foot(self.heel, shoe, 0, 0.16)
        return result

    def test_planted_wrap_counts_seven_intervals_and_excludes_swing(self):
        result = self.measure()
        self.assertTrue(result["wraps"])
        self.assertEqual(result["samples"], 8)
        self.assertEqual(result["expectedZCm"], -7)
        self.assertEqual(result["signedPeakSlipCm"], 0)
        self.assertEqual(result["slidingPathCm"], 0)
        self.assertEqual(result["findings"], [])
        self.heel = np.roll(self.heel, 7, axis=0)
        self.assertFalse(self.measure()["wraps"])
        self.assertEqual(self.measure()["findings"], [])

    def test_reverse_motion_of_equal_magnitude_is_not_planted(self):
        self.heel[:, 2] *= -1
        result = self.measure()
        self.assertEqual(result["signedEndSlipCm"], 14)
        self.assertEqual(result["slidingPathCm"], 14)
        self.assertIn("belt_slip", result["findings"])

    def test_seam_slide_is_not_cancelled_by_recovery(self):
        self.heel[0, 2] -= 0.03
        result = self.measure()
        self.assertEqual(result["signedEndSlipCm"], 0)
        self.assertEqual(result["signedPeakSlipCm"], -3)
        self.assertEqual(result["peakSlipSample"], 0)
        self.assertEqual(result["slidingPathCm"], 6)
        self.assertIn("belt_slip", result["findings"])

    def test_lateral_slide_with_correct_belt_speed(self):
        self.heel[15, 0] += 0.04
        result = self.measure()
        self.assertEqual(result["signedPeakSlipCm"], 0)
        self.assertEqual(result["maxContactDriftCm"], 4)
        self.assertEqual(result["slidingPathCm"], 8)
        self.assertIn("contact_drift", result["findings"])

    def test_support_switch_does_not_count_shoe_length_as_sliding(self):
        shoe = self.heel[:, None, :] + np.array([[0, 0, 0], [0, 0, 0.2]])
        shoe[self.stance[:4], 1, 1] += 0.01
        shoe[self.stance[4:], 0, 1] += 0.01
        result, = diagnose_foot(self.heel, shoe, 0, 0.16)
        self.assertEqual(result["slidingPathCm"], 0)
        # Only the supporting point moves, independently of the heel socket.
        shoe[1, 1, 2] += 0.02
        result, = diagnose_foot(self.heel, shoe, 0, 0.16)
        self.assertEqual(result["signedPeakSlipCm"], 0)
        self.assertEqual(result["slidingPathCm"], 4)

    def test_lowest_stance_can_still_float_or_penetrate(self):
        self.heel[:, 1] += 0.04
        self.assertEqual(self.measure()["minGapCm"], 4)
        self.assertIn("gap", self.measure()["findings"])
        self.heel[:, 1] -= 0.07
        self.assertEqual(self.measure()["maxGapCm"], -3)
        self.assertIn("penetration", self.measure()["findings"])

    def test_second_short_stance_is_not_discarded_or_joined_across_swing(self):
        self.heel[7:9, 1] = 0
        reports = diagnose_foot(self.heel, self.heel[:, None, :], 0, 0.16)
        self.assertEqual([r["samples"] for r in reports], [2, 8])
        self.assertIn("short_stance", reports[0]["findings"])
        self.assertEqual(reports[1]["findings"], [])

    def test_missing_swing_is_not_a_zero_slip_pass(self):
        self.heel[:, 1] = 0
        with self.assertRaisesRegex(ValueError, "No distinct stance"):
            self.measure()

    def test_missing_geometry_or_belt_travel_is_not_a_pass(self):
        for travel in (0, -0.16, np.nan, np.inf):
            with self.assertRaisesRegex(ValueError, "positive belt travel"):
                diagnose_foot(self.heel, self.heel[:, None, :], 0, travel)
        with self.assertRaisesRegex(ValueError, "matching heel"):
            diagnose_foot(self.heel[:-1], self.heel[:, None, :], 0, 0.16)
        self.heel[4, 0] = np.nan
        with self.assertRaisesRegex(ValueError, "Non-finite"):
            self.measure()

    def test_incline_undoes_runtime_lift_and_pitch_at_keys_and_wrap_midpoint(self):
        rest = load_rest_spec()
        clip = ShanimClipData(
            anim_id="test", duration_sec=1, contraction01=np.zeros(2),
            pelvis_pos=np.array([[0, 1, 0.2], [0, 1, -0.2]]),
            bone_quats_xyzw=np.tile([0, 0, 0, 1], (2, len(SHANIM_ACTIVE_BONES), 1)),
        )
        flat = _sample_foot(clip, rest, "l", False)
        incline = _sample_foot(clip, rest, "l", True)
        for world, local in zip(flat, incline, strict=True):
            y, z = world[..., 1] - 0.105, world[..., 2]
            np.testing.assert_allclose(local[..., 1], y * np.cos(0.13) - z * np.sin(0.13))
            np.testing.assert_allclose(local[..., 2], y * np.sin(0.13) + z * np.cos(0.13))
            np.testing.assert_allclose(local[3], (local[0] + local[2]) / 2)

    def test_shipped_stride_pairs_include_both_feet_and_cross_zero(self):
        report = shipped_report()
        self.assertEqual(set(report), {"cardio_run", "incline_treadmill_walk"})
        for clip in report.values():
            self.assertRegex(clip["clipSha256"], r"^[0-9a-f]{64}$")
            self.assertEqual(clip["samplesPerCycle"], 192)
            for side in ("foot_l", "foot_r"):
                stance, = clip[side]
                self.assertEqual(stance["wraps"], side == "foot_r")
                self.assertEqual(stance["samples"], (stance["endSample"] - stance["startSample"]) % 192 + 1)
                for key in ("minGapSample", "maxGapSample", "peakSlipSample"):
                    self.assertLess((stance[key] - stance["startSample"]) % 192, stance["samples"])
                self.assertLess(stance["expectedZCm"], 0)
                self.assertLess(stance["heelDeltaZCm"], 0)
                self.assertGreaterEqual(stance["maxContactDriftCm"], abs(stance["signedEndSlipCm"]))


if __name__ == "__main__":
    unittest.main()
