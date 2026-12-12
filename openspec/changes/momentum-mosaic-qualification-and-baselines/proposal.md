# Proposal: Momentum Mosaic Legacy Cleanup, Strengthened Qualification, and Visual Baselines

## Why

After M1–M4 land the complete Momentum Mosaic product experience, dead legacy code (`features/command/`, 3,371 LOC) and obsolete UI-only tests must be retired cleanly, strengthened session/320px/WebKit/backup regressions must be verified, Linux CI visual baselines must be refreshed from reviewed CI artifacts, and an isolated Vercel preview review package must be delivered for owner judgment.

## What Changes

- **Modified Capabilities**:
  - `legacy-command-retirement`: Removes dead `features/command/` (9 files, 3,371 LOC) and 16 legacy-command tests after relocating `FocusStartResult`, updating `retirement-ledger.md` and doc-consistency guards.
  - `strengthened-session-and-device-qualification`: Adds/runs explicit E2E and unit verification for active Focus/Workout cross-module navigation, reload/interruption restoration, simultaneous session behavior, Back/Forward + deep-link OPFS safety, 320px narrow mobile + safe areas + virtual keyboard, prefill-only Assistant starters, saved theme/backup preservation, and WebKit checks.
  - `momentum-mosaic-visual-baselines`: Refreshes Linux CI visual goldens strictly from reviewed CI artifacts and delivers an isolated preview deployment on existing Vercel project `super-habits` (without promoting production).

## Impact

- Deletes dead `features/command/` and obsolete tests; updates `e2e/` qualification specs, `e2e/__screenshots__/`, `docs/HANDOFF.md`, and `.agent/execplans/momentum-mosaic-reboot-roadmap.md`.
