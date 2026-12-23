# Exercise quality and inspector

Plan-Version: 2
Status: COMPLETED

## Purpose / User Outcome

Make form problems reproducible against production motion and private references, repair them without losing V1, and obtain genuine independent cycle reviews for every exercise before owner acceptance.

## Context

Fetched main 777c9528. See mannequin-v2-motion-compiler.md and docs/workout-studio/final-acceptance-report.md: 253 clips in eight packs; prior Gate 2 inspected 18 comparison sheets and probed nine web exercises. Neither establishes complete visual review. Local reference directory has 259 entries. Preserve existing venv and caches.

## Scope

Offline compiler, motion evidence, Workout renderer, inspector, tests and docs. Each pack is a work queue with a separate reviewer; record clip identity, source interval, angles, findings and retest. Reject partial cycles and sheets as certification.

## Non-Goals

No user data, other studios, raw videos in Git, or main promotion before owner approval.

## Current Checkpoint

- Current milestone: Diagnostic and runtime checkpoint, not catalog acceptance.
- Completed: Four audits; integrated quality-runtime, mesh, contact, fidelity and locally completed cache work. 256 baseline rows. 181 warnings triaged, none cleared. See docs/workout-studio/quality-inspector.md.
- In progress: Three independent reviewers sampled eleven exercises; 245 untouched visually and zero full certifications. Evidence in external session 20261219-pi-quality.
- Important modified files: tools/motion-pipeline/inspector/, compiler/, skin*.mjs, public/studio3d/manifest.json, reboot/workout/, e2e/workout-studio3d.spec.ts, tests/workoutMotionQaGate.test.ts, docs/workout-studio/.
- Last successful validation: Inspector with eight mesh scans, 21 Python tests, 2 skin tests, qa:fast and both studio Playwright tests. Shipped pack bytes unchanged.
- Current failures: Treadmill bilateral slip, incline deck intrusion, mesh crossings requiring inspection, sampled form and reference issues, legacy workout E2E selector drift. No native, broad E2E, PWA or deployment certification.
- Relevant quarantines: bar_muscle_up (bar/abdomen), kettlebell_halo (forearm/head), leg_press (sled/footplate and compression).
- Blockers: Workers hit provider quota again; no additional independent review until available. Default editor Python cannot resolve motion venv; explicit pyright --pythonpath passed.
- Exact next action: None. Superseded by lowpoly-workout-mannequin.md.
- Remaining definition of done: None. Superseded; the reviewed assets were removed.

## Progress

- [x] Isolate baseline and audit prior claims.
- [x] Add initial cache, QA and inspection tools with negative controls.
- [x] Retired, not done: Refine rig, equipment, movement families and retained candidates; rerun gates on shipped bytes.
- [x] Retired, not done: Independent full-cycle multi-angle reviews by pack, repair and re-review.
- [x] Retired, not done: Runtime, mobile, PWA, preview and owner gates.

## Surprises & Discoveries

Missing RTM matches on 4,288/11,311 frames; aggregate Y correlation treats missing points as zeros. 180 packed correlation warnings plus rejected Halo; hack squat has fold-only warning. Blender CLI 4.5.3 imported GLB (12,802 FormaBody vertices after import, 8 correctives); MCP CLI lacks BLENDER_PATH. Legacy ledger contains truncated paths and differing catalog and animation IDs. Join on animId; never infer reference validity from lane names.

## Decision Log

Keep inspector outside production; only explicit local file selection for videos. Separate historical automation, current observations, independent review and personal acceptance.

## Validation Ledger

2026-12-19: git fetch origin main and git rev-parse HEAD origin/main matched 777c9528.

2026-12-20: Five transformed-grip tests red on baseline (48 cm crossover error), green after fix. Concurrent manifest test timed out at 5 s; serial Vitest 28/28, then qa:fast 3574/3574. Hermetic build sha-52ae18adbc07ed87; 8081 contention, rerouted to 18176 and 2/2 studio tests passed. Fresh local barbell_curl video compile 44.2 s retained r=0.672 warning; flat_barbell_bench and cardio_run cold then verified warm cache hits. Motion venv Python tests 21/21. Mesh injected hand/head crossing 0→251→0. Inspector check passed with SH_SKIN_REPORT. Isolated leg_press 96 keys/192 samples passed (66.7° sweep, 0.205 m travel, 0.905 cm compression, 0.32 cm grip), but plate pitch −0.20 vs runtime −0.78 and center offset differ; not shippable.

2026-12-24: Closed as superseded. `npm test` and `npm run typecheck` pass on the replacement figure; the retired clips were never certified.

## Changed Files / Areas

See Current Checkpoint. Remote archive tag archive/workout/leg-press-candidate-20261220 preserves experimental motion_compiler.py, build_mjcf.py and legPress.xml. Campaign worktrees were removed after integration and archival.

## Recovery / Resume Instructions

Read AGENTS.md, .agent/PLANS.md and this plan. Run npm run agent:resume -- --plan .agent/execplans/exercise-quality.md, inspect git worktree list, status, diff and npm run qa:affected. Resume at Exact next action. Preserve caches and isolated candidate work.

## Outcomes & Retrospective

Superseded 2026-12-24 by lowpoly-workout-mannequin.md. The owner chose a simpler low-poly figure with hand-written motion, so the skinned clips, compiler and inspector this plan was improving were removed. Visual acceptance was never reached.
