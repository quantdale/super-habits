# Tasks: Momentum Mosaic Legacy Cleanup, Strengthened Qualification, and Visual Baselines

## 1. Legacy Cleanup & Doc Reconciliation

- [x] 1.1 Relocate `FocusStartResult`, delete `features/command/` (9 files) and 15 dead legacy-command tests (+ dead Command Center subtest in `habitPortableIdentityLimits.test.ts`), and reconcile `AGENTS.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `tests/agentDocConsistency.test.ts`, and `retirement-ledger.md`.

## 2. Strengthened Qualification, Visual Baselines & Preview Package

- [x] 2.1 Implement and run strengthened E2E/unit qualification (`e2e/m5-momentum-mosaic-qualification.spec.ts` 4/4 PASS + `a11y.spec.ts` 13/13 PASS + `portable-backup.spec.ts` 11/11 PASS: active Focus/Workout cross-module nav, reload/interruption restore, simultaneous sessions, Back/Forward & deep-link OPFS safety, 320px–1440px Dark/Light + reduced-motion matrix, prefill-only Assistant starters, theme/backup preservation; WebKit binary unavailable on Windows host & physical iPhone Safari / Android device testing honestly disclosed).
- [ ] 2.2 Refresh Linux visual baselines strictly from reviewed CI artifacts (M1–M4 complete: 26/26 passing), obtain green PR CI + exact-head Codex clean review (blocked on external GitHub Codex review usage limit for M4 PR `#338` and stacked M5 PR), merge to `main`, and verify post-merge `main` CI green.
- [ ] 2.3 Deploy isolated preview on existing Vercel project `super-habits` (without promoting production), mark ExecPlan COMPLETED after Codex unblock + merge, update `docs/HANDOFF.md`, and deliver the Owner Review Package.
