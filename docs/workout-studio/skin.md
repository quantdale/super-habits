# Inspect skinned mesh crossings offline

From the repository root, use the project's Node dependencies and **animation IDs** from `public/studio3d/manifest.json`:

```sh
node tools/motion-pipeline/skin.mjs bodyweight_squat bear_plank_hold hack_squat
node tools/motion-pipeline/skin.mjs --substeps 2 burpee barbell_curl
node --test tools/motion-pipeline/skin.test.mjs
```

For a detached worktree without dependencies, set `NODE_PATH` to the main checkout's `node_modules` first. No server, Blender, video or asset rebuild is needed. The CLI emits JSON on stdout. Missing IDs and retained V1 entries fail rather than silently substituting a pose. A successful exit means the scan ran, **not** that the motion passed review.

## Reproduce a finding

1. Match `glbSha256`, `manifestSha256` and the individual packed byte range's `clipSha256` before comparing results. `--substeps N` samples `frameCount × N` evenly spaced poses in `[0, 1)`, including interpolation from the last frame back to the first when `N > 1`.
2. Compare `crossings` with `restCrossings`. Keys are sorted pairs of dominant skinning bones, used only as labels. `samples` counts affected poses; `peak.count` counts intersecting triangle pairs at the first maximum. Scrub to `peak.cycle` (multiply by 100 for percent). `peak.faces` identifies one witness pair by mesh and zero-based triangle index; `pointM` is a point on their intersection in world metres, not a depth.
3. Check `lowest` separately. `clearanceMm` is the minimum signed vertex height over the whole cycle relative to the mat or treadmill plane, otherwise the floor at zero. It does **not** measure contact with a bench, box, machine or handheld equipment.

The probe uses the shipped GLB, runtime clip decoder, mixer, corrective morphs and hand grips. It refits a tree of triangle bounds to the deformed vertices at each sample. It tests all skinned parts, including clothes and shoes, without a bone allowlist. It skips pairs sharing a vertex index, coplanar or touching surfaces, and cuts within a 1 µm tolerance. Fully enclosed surfaces and events between samples can be missed. Counts depend on tessellation; inspect the moving mesh from several angles before judging a fold or a grip. This is not a substitute for equipment checks, source comparison or full-cycle visual review.

## Baseline and control at `777c9528`

The 24,792-triangle GLB already has 11 crossing pairs per forefoot in the shoe soles (`base_5`) at rest. All five clips above therefore warrant looking beyond `samplesWithCrossings`. Examples for review:

- `burpee` at two substeps: `calf_r:thigh_r` in 86/192 poses, peaking at 61 pairs at cycle 0.421875.
- `barbell_curl` at two substeps: `hand_l:index_03_l` and its right-side counterpart in 192/192 poses, each peaking at 62 pairs at cycle 0. This is finger/palm geometry, not a measurement against the bar.
- `hack_squat` at one substep: `calf_r:thigh_r` in 96/96 poses, peaking at 61 pairs at cycle 0.1875. Its 315 mm minimum floor clearance says nothing about footplate contact.

The Node tests check separation, touching, a known crossing and refitting. After scanning the squat and plank, the control moves the left hand into the head on the last sampled plank pose, in memory only. The `hand_l:head` count went **0 → 251 → 0**; restoring the bone reproduced the entire previous inspection. The test requires detection and reversal, not a fixed defect count.
