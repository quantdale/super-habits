# Treadmill contact on shipped clips

**Both stride pairs need review.** At `777c9528` the heel moves more than 1 cm relative to the belt in all four candidate stances. On the incline, the shoe boxes extend about 7 cm below the deck. These are proxy measurements, not a visual verdict, a mesh intersection test or a repair.

## Reproduce

From the repository root, with Python 3.10+, NumPy and SciPy available:

```sh
cd tools/motion-pipeline
python -B -m unittest -v compiler.treadmill_contact_test
python -B -m compiler.treadmill_contact
```

The second command prints JSON. Exit zero means the measurement ran, **not** that the clips passed. Check `findings` for every window on both feet. No compilation, video, pose cache, MuJoCo or asset writes are needed. The diagnostic reads the byte ranges in `public/studio3d/manifest.json` from `packs/cardio.shanim` and the rig and proxy definitions in `tools/motion-pipeline/mannequin_v2_rest.json`. `clipSha256` identifies the exact clip bytes, not the full pack or rig.

## Baseline at `777c9528`

- `cardio_run` (catalog `treadmill_run`): offset 104128, length 12992, 0.750 s, 1.45 m per cycle. SHA-256 `2ec720e496a999caf5fa82c0eb94f1ec52774ff294ef63597d5c07292e5fc7cd`.
- `incline_treadmill_walk`: offset 129920, length 12992, 1.050 s, 0.95 m per cycle. SHA-256 `5e84e80f68b4eb2ea4ac1048b5c5f5820ea53f1300565da46df70c2947395122`.

Distances are in cm. Samples are zero-based and inclusive; `165–2` includes `191 → 0`. To inspect a sample, scrub to `sample / 192` of the cycle.

| Clip / foot | Samples | End slip | Peak slip @ sample | Max XZ drift | Sliding path |   Min to max gap |
| ----------- | ------- | -------: | -----------------: | -----------: | -----------: | ---------------: |
| Run L       | 63–97   |   -6.159 |        -6.159 @ 97 |        6.347 |       16.731 |   0.352 to 2.072 |
| Run R       | 165–2   |   -4.127 |         -4.127 @ 2 |        4.369 |       17.724 |   0.537 to 2.231 |
| Incline L   | 80–125  |   -1.160 |        -1.599 @ 96 |        2.192 |       13.130 | -7.078 to -5.325 |
| Incline R   | 180–33  |   -0.535 |        +1.353 @ 10 |        3.217 |       11.046 | -7.270 to -5.545 |

The historical `qa_gate.py` belt check takes only the longest non-wrapping left-heel window and compares absolute endpoint displacement with expected travel. It cannot rule out reversed motion, mid-stance slip that cancels by lift-off, or right-foot errors. For example, the incline right heel ends within 0.535 cm of target but is 1.353 cm ahead at sample 10. The earlier `0.00 cm` claim in [the acceptance report](final-acceptance-report.md) does not establish bilateral contact.

## How to interpret the numbers

1. Decode each clip and evaluate pelvis → thigh → calf → foot at all 96 keys and 96 midpoints, including the last-to-first midpoint. Interpolate pelvis positions linearly and local rotations by shortest-arc SLERP, as in `clipLoader.ts`. Transform the heel socket and eight oriented shoe-box corners into deck coordinates. The local deck top is `y = 0.111 m` (`equipment.ts`); undo the `incline_walk` group lift of `0.105 m` and X rotation of `-0.13 rad` from `equipmentInteraction.ts` before comparing heights.
2. Gap is the lowest shoe corner minus deck height. Each contiguous interval within 1.8 cm of that foot's cycle minimum is a candidate stance, even if the whole foot floats or sinks. Merge across zero, not across swing. Fewer than seven samples gives `short_stance`; missing distinct swing raises an error. This height rule can include roll-on or lift-off. Inspect the reported extrema, especially incline samples 118 (L) and 28 (R), in a full side-view cycle.
3. `Exercise3DCanvas.tsx` overrides equipment stripe positions using normalized cycle time and manifest `beltTravelPerCycle`. Compare against continuous belt travel along deck **−Z**, not the wrapped position of an individual stripe. After `k` intervals of `N` samples per cycle, signed slip is `heelZ[k] − heelZ[0] + k × travel / N`. Negative means farther backward than expected. `belt_slip` flags absolute peak ≥ 1 cm, `contact_drift` flags peak belt-relative XZ displacement ≥ 2 cm. The signs are preserved, and thresholds apply before rounding.
4. `slidingPathCm` sums belt-relative XZ distances for the corner with lowest mean height over each interval. The same corner is tracked at both ends of that interval so a change of support alone does not count as a shoe-length slide. Heel rotation can produce heel drift without equivalent sole sliding. `gap` flags a maximum above 1.5 cm and `penetration` a minimum below −1.2 cm. These are diagnostic flags, not new production gates.

The plane excludes stripes, rails and housings. The model does not test stripe phase continuity, load transfer, deformed sole geometry or video fidelity. Recheck the transform and belt assumptions if the runtime changes. After a repair, compare clip identities, rerun the commands and inspect both full cycles against the references before judging acceptance.
