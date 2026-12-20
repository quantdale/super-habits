# Exercise Quality Inspector

Run from the repository root with the existing Node dependencies (`npm ci` in a fresh checkout):

```sh
node --import tsx tools/motion-pipeline/inspector/serve.mjs
```

Open <http://127.0.0.1:4176/#burpee>. Stop with Ctrl+C. Startup snapshots the manifest, rig and eight packs, then runs the runtime decoder and 192-sample kinematics probe for each shipped clip. Restart after edits. This is a local tool, not an Expo route or a production asset. `node --import tsx tools/motion-pipeline/inspector/check.mjs` runs a finite Chromium check with its own port.

- Search by exercise, source lane, equipment or movement family. Filter by body group, historical warning, retained V1, current proxy failure or review flag. The M6 label is **historical**, not a verdict on the current rendering.
- Choose Compare for a shared normalized clock. V1 is procedural and follows the selected clip's cycle duration, not necessarily its own historical cadence. The labels indicate the actual active rig. A V1 fallback is not V2 evidence. Use front/side/rear, zoom, playback speed, phase buttons and ±1; frame numbers are one-based and a retained clip uses a synthetic 60 Hz timeline. Joint interior angles refer to V2, not to the baseline.
- Expand Local reference and choose the named video on disk. There is no upload or video-serving endpoint. A matched legacy pose bundle provides a **suggested** interval only. Disable sync, locate a real repetition, set start and length in seconds and re-enable sync. Browser seeking can lag; pause to check a pose. Never certify a talking head, setup, partial rep or mismatched reference as a full comparison.
- Under Review record the reviewer, actual angles, reference interval, defect, correction and retest. Mark this frame appends a timestamp. Flags are independent, self-reported and not authenticated. Only the owner should record acceptance. Use Export JSON **before changing builds**; notes are local to the browser origin and keyed by the bundle, GLB, manifest entry and clip bytes. They are not uploaded or automatically carried across revisions. Exports can include selected filenames and notes; keep them private.

For mesh markers, set `EVIDENCE` to a private session directory and run in Bash:

```sh
node tools/motion-pipeline/skin.mjs --substeps 2 burpee hack_squat > "$EVIDENCE/skin.json"
SH_SKIN_REPORT="$EVIDENCE/skin.json" node --import tsx tools/motion-pipeline/inspector/serve.mjs
```

Expand **V2 mesh** to jump to the lowest vertex or peak triangle crossings. The inspector rejects mismatched rig, manifest and clip hashes. Compare against rest geometry: shoe seams and adjacent flexion are not necessarily defects. See [skin](skin.md), [treadmill](treadmill.md) and [fidelity](fidelity.md) for measurement boundaries. No automatic surface verdict, force estimation or full equipment collision overlay is implied.

## Offline production and evidence

Use the existing Python 3.13 motion environment, local models and private video mapping described in [the compiler architecture](motion-compiler-architecture.md). Check paths in `compiler/__init__.py` and `exercise_specs.json` before running elsewhere. Use the motion venv Python, not the system interpreter. No private files belong in Git or `public`.

```sh
cd tools/motion-pipeline
python -B -m unittest compiler.content_cache_test compiler.fidelity_test compiler.treadmill_contact_test
python -B -m compiler.fidelity > "$EVIDENCE/fidelity.json"
python -B -m compiler.treadmill_contact > "$EVIDENCE/treadmill.json"
python -B -m compiler.batch_m6 --workers 1 --exercises barbell_curl cardio_run flat_barbell_bench
cd ../..
node --import tsx tools/motion-pipeline/inspector/ledger.mjs "$EVIDENCE/fidelity.json" > "$EVIDENCE/baseline.csv"
```

`compiler.fidelity` reproduces the **historical M6** investigation. It verifies packed ranges against legacy cached bytes and intentionally rejects changed clips. The generated [baseline ledger](quality-baseline.csv) is a dated snapshot, not the live review store. Its owner and reviewQueue columns name distinct category work queues, not completed assignments. A blank correlation means unscored. A rejected candidate's metrics are not V1 measurements. Historical reference filenames and intervals identify the inputs, not verified form.

New batches use `content-v1` under the motion cache, separate from the old poses, M6 clips, QA and sheets. Records include input and payload digests. Changes to source, model/version, specs, references, MJCF, rig, QA or settings invalidate dependent records. `--force` refreshes lower extraction layers too. The diagnostic `compiler.cli --pilot` no longer writes over public packs. Reserve `python -B -m compiler.batch_m6 --finalize` for an isolated release worktree: it compiles missing entries and requires a complete current cache before writing public files. Publication across multiple files is not atomic. Inspect changes, synchronize runtime cadence, rerun tests and independent reviews before promotion. Do not replace unresolved V1 fallbacks just to reach a count.

## Independent investigation, not certification

Three reviewers exercised both angles across wrap for the following eleven cases. They inspected sampled sequences and private references, not every instant. **Zero full visual certifications.** Evidence lives outside Git in session `20261219-pi-quality`, `review-{cardio,upper,lower}/report.md`.

| Animation               | Follow-up from sampled playback                                                        |
| ----------------------- | -------------------------------------------------------------------------------------- |
| cardio_run              | 0.11–0.51 s: verify bilateral belt slip and shoe height.                               |
| mountain_climber        | 0.12 and 0.72 s: possible floating hands and shallow knee drive.                       |
| burpee                  | 0.20–0.65 and 2.18 s: check bent knees, hand support and overhead reach.               |
| jump_rope               | 0.18 and 0.41 s: fingers appear splayed around handles.                                |
| ring_push_up            | 1.55–2.78 s: open grip and limited travel despite socket alignment.                    |
| cable_rear_delt_fly     | Check crossover and elbow flexion; reference segment shows setup.                      |
| cable_front_raise       | Verify attachment and torso clearance; reference stays lowered.                        |
| bar_muscle_up           | Retained V1 reaches support; reference lacks turnover. Check bar clearance.            |
| leg_press               | Foot contact obscured; 61.25–65.04 s reference shows repositioning.                    |
| turkish_get_up          | 1.25–1.75 s: possible unsupported transition; reference stays half-kneeling.           |
| worlds_greatest_stretch | Straight knee and raised toes; at 2.058 s elbow-to-ankle label accompanies raised arm. |

Also investigate the TRX body saw foot anchor and clamshell thigh loop: their hand-target bindings are suspect. Five transformed-station tests verify handle positions and orientation, not finger closure, cable routing or overall form. Do not transfer their results to other exercises.
