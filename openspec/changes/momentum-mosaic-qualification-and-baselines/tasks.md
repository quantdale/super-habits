# Tasks: Momentum Mosaic Legacy Cleanup, Strengthened Qualification, and Visual Baselines

## 1. Legacy Cleanup & Doc Reconciliation

- [ ] 1.1 Relocate `FocusStartResult`, delete `features/command/` (9 files) and 16 dead legacy-command tests, and reconcile `AGENTS.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `tests/agentDocConsistency.test.ts`, and `retirement-ledger.md`.

## 2. Strengthened Qualification, Visual Baselines & Preview Package

- [ ] 2.1 Implement and run strengthened E2E/unit qualification (active Focus/Workout cross-module nav, reload/interruption restore, simultaneous sessions, Back/Forward & deep-link OPFS safety, 320px–1440px matrix, prefill-only Assistant starters, theme/backup preservation, WebKit check).
- [ ] 2.2 Refresh Linux visual baselines strictly from reviewed CI artifacts, obtain green PR CI + exact-head Codex clean review, merge to `main`, and verify post-merge `main` CI green.
- [ ] 2.3 Deploy isolated preview on existing Vercel project `super-habits` (without promoting production), mark ExecPlan COMPLETED, update `docs/HANDOFF.md`, and deliver the Owner Review Package.
