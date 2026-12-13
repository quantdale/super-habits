# ExecPlan: Super Habits — Momentum Mosaic Product Reboot

Plan-Version: 2
Status: BLOCKED

## Purpose / User Outcome

Transform Super Habits from a functional-but-2/10 visual baseline (`689b190a3cbe3221acb14f74164e85d89336bc65`) into the owner-approved **Momentum Mosaic** consumer productivity and lifestyle experience across web PWA and native mobile:

- Expressive, colorful, compact, interactive **Momentum Mosaic** visual identity (Dark Color Mosaic `#20231F` / `#292E27` / `#343D2D` fresh-install default + Light Momentum Mosaic `#F8F7F2` / `#FFFEFB` + System mode + 12 adapted catalog themes).
- Persistent direct 6-module navigation (`Today`, `To Do`, `Habits`, `Focus`, `Workout`, `Nutrition`) plus dedicated supporting pages (`Momentum`, `AI Assistant`, `Settings`) accessible from every module without modal-trapped sections or a crowded 7-item mobile bar.
- Faithful preservation of approved **Today** and **10/10 To Do**, targeted refinement of **Habits (8/10)**, **Workout (8/10)**, **Momentum (9/10)**, and **Settings (7/10)**, substantial elevation of **Focus (7/10)** and **Nutrition (7/10)**, and full replacement of the **4/10 AI Assistant** with a simplified ChatGPT-style chatbot whose starter suggestions **prefill the composer without auto-sending**.
- Zero mascots, zero cartoon characters, zero purple/blueprint placeholder icons, and zero regressions across SQLite v29, Portable Backup v3 / Scope 11, Focus Option A, Gym V2, Nutrition math, Linked Actions, BYOM AI safeguards, and PWA offline contracts.

## Context

- **Approval Receipt:** Owner explicitly approved `Plan-Version 2026-12-12-gate-a-v2-approved` at Base-Commit `689b190a3cbe3221acb14f74164e85d89336bc65` on `2026-12-12`, accepting all 3 owner-controlled defaults (Dark Momentum Mosaic fresh-install default, single-root OPFS-safe 9-page hash-synced shell, M1 non-blocking app icon candidates) and 8 mandatory amendments (intermediate visual checkpoints M1–M4, aggressive dependency-aware parallelization across M2/M3/M4 after M1, corrected GitHub branch topology with M1 integrated to `main` first, flexible artwork medium, universal supporting-page accessibility, functional scope discipline, strengthened session/320px/WebKit/device qualification, and all original master prompt requirements).
- **Pinned Visual Reference:** `quantdale/super-habits@f2eb93203c24942dd81d2d6dc860a881f04f4c45` (`docs/design/references/Super_Habits_Momentum_Mosaic_Complete.html`, Git blob `06a024d857213808e649b72ccd264d84cdd30e5c`, SHA-256 `b1d4fa221af62f5074c285dc6008aa0460d5274b5ba6ae52ed0f7d3eb24fe2e7`).
- **Durable Design Ledgers:**
  - `docs/design/momentum-mosaic/reference-lock.md`
  - `docs/design/momentum-mosaic/retirement-ledger.md`
  - `docs/design/momentum-mosaic/visual-qualification-ledger.md`
- **Related OpenSpec Changes:**
  - `openspec/changes/momentum-mosaic-design-system-and-shell/`
  - `openspec/changes/momentum-mosaic-core-daily-modules/`
  - `openspec/changes/momentum-mosaic-focus-workout-nutrition/`
  - `openspec/changes/momentum-mosaic-progress-assistant-settings/`
  - `openspec/changes/momentum-mosaic-qualification-and-baselines/`
- **Production Boundary:** Preview deployments on existing Vercel project `super-habits` (`prj_lv9lvnsEH1hLuiRNCFIRQCz16ZQr`) only. Production promotion to `https://super-habits.vercel.app`, Supabase reactivation (`kruubbynsmxzxfdunaal`), cloud sync, telemetry, and live billable AI requests remain strictly prohibited without separate explicit owner authorization.

## Scope

- **M1:** Momentum Mosaic design tokens (`dark` default + `light`), rebuilt `core/ui/` primitives + unified Reanimated v4 motion, code-native geometric artwork kit + 3 app icon candidates for owner review, Sprout & clipart retirement, persistent 9-page OPFS-safe shell with URL hash sync, scroll memory, `ActiveSessionProvider` + `ActiveSessionMiniBar`, universal supporting-page access, M1 intermediate visual gate, PR CI + exact-head Codex review + merge to `main`.
- **M2:** Faithful Today & 10/10 To Do + refined Habits Playground + M2 intermediate visual gate + PR CI + Codex review + merge to `main`.
- **M3:** Substantially improved Focus Studio, refined Workout Studio (framed 36 WebP diagrams web+native, docked rest bar), substantially improved Nutrition Studio + M3 intermediate visual gate + PR CI + Codex review + merge to `main`.
- **M4:** Polished real-data Momentum page, simplified ChatGPT-style AI Assistant (prefill-only editable starter suggestions), 6-group Settings with visual theme swatch cards, 12 secondary catalog themes adapted, full app icon suite rollout + M4 intermediate visual gate + PR CI + Codex review + merge to `main`.
- **M5:** Delete dead `features/command/` & obsolete UI tests, strengthened session/320px/WebKit/backup regression suite, refreshed Linux CI visual goldens, final PR CI + exact-head Codex review + post-merge `main` CI, isolated Vercel preview deployment & Owner Review Package.

## Non-Goals

- Production promotion to `https://super-habits.vercel.app` (requires separate owner authorization).
- Reactivating paused Supabase project `kruubbynsmxzxfdunaal` or enabling cloud sync.
- Resurrecting retired systems (daily quests, 36-tier badge loops, streak freezes, Momentum Garden, planning hub, goals/projects/reviews UI, legacy Command Center).
- Adding telemetry SDKs, new external services, or unauthorized billable AI calls.
- Touching open PR `#194`, `archive/*` tags, or `WP-08`/`WP-10`/`WP-53` owner-gated store/legal release tasks.

## Current Checkpoint

- Current milestone: Milestone M4 PR `#338` (`67111852`) & Stacked Milestone M5 (`feat/mm-m5-cleanup-and-qualification`) — Engineering & CI Qualification Complete; Blocked Solely on External GitHub Codex Review Quota Reset
- Completed: Phase A & B0 complete; **M1 MERGED TO `main` (`68d83261`, PR `#335`, post-merge `main` CI `48960078549` SUCCESS)**; **M2 MERGED TO `main` (`9ac9884c`, PR `#336`, post-merge `main` CI `49000482232` SUCCESS)**; **M3 MERGED TO `main` (`fa2d3d8d`, PR `#337`, exact-head Codex clean on `615de70af7`, 26/26 Linux visual baselines PASS, post-merge `main` CI `49015648989` SUCCESS)**; **M4 PR `#338` (`67111852`)** local gates PASS + 4 visually inspected Linux baselines adopted + hosted `quality`, `e2e` (26/26 Linux visual baselines PASS), `e2e-feature (1/4)–(3/4)`, `security/snyk`, and `Vercel` preview PASS (`4/4` finishing); **M5 (`feat/mm-m5-cleanup-and-qualification`)** relocated `FocusStartResult`, deleted `features/command/` & 15 dead legacy-command tests (+ dead command subtest in `habitPortableIdentityLimits.test.ts`), reconciled `AGENTS.md` / `PROJECT_STRUCTURE_MAP.md` / `retirement-ledger.md`, and passed `e2e/m5-momentum-mosaic-qualification.spec.ts` (4/4 PASS), `a11y.spec.ts` (13/13 PASS), and `portable-backup.spec.ts` (11/11 PASS).
- In progress: Pushing stacked M5 PR targeting `feat/mm-m4-momentum-assistant-settings` to verify M5 hosted CI & isolated Vercel preview URL, then pausing cleanly on the external GitHub Codex review usage-limit blocker without bypassing review requirements.
- Important modified files: `features/pomodoro/pomodoroCommandBridgeContext.ts`, `features/assistant/batchExecutor.ts`, `lib/cloudAccount.ts`, `features/command/` (deleted), `e2e/m5-momentum-mosaic-qualification.spec.ts`, `AGENTS.md`, `docs/PROJECT_STRUCTURE_MAP.md`, `docs/HANDOFF.md`, `docs/design/momentum-mosaic/retirement-ledger.md`, `docs/design/momentum-mosaic/visual-qualification-ledger.md`, `openspec/changes/momentum-mosaic-qualification-and-baselines/tasks.md`, `.agent/execplans/momentum-mosaic-reboot-roadmap.md`.
- Last successful validation: M4 PR `#338` (`67111852`) hosted `e2e` (26/26 Linux visual baselines) + `quality` + `Vercel` preview PASS; M5 `e2e/m5-momentum-mosaic-qualification.spec.ts` 4/4 PASS, `a11y.spec.ts` 13/13 PASS, `portable-backup.spec.ts` 11/11 PASS, `tests/agentDocConsistency.test.ts` 6/6 PASS, `tsc` 0 errors, `eslint` 0 warnings.
- Current failures: None.
- Relevant quarantines: Existing standing quarantines in `docs/testing/known-gaps.md` (CG-10 `todos-390-dark`, §21 manifest race); none added.
- Blockers: External GitHub Codex code-review usage limit reached on PR `#338` (`chatgpt-codex-connector[bot]`: `"You have reached your Codex usage limits for code reviews."`). Per Master Prompt §17, neither PR `#338` nor the stacked M5 PR will be merged without a clean exact-head Codex review.
- Condition required to unblock: GitHub Codex code-review usage limit resets or credits are enabled for `quantdale/super-habits` so `@codex review` can run cleanly on PR `#338` and the stacked M5 PR (and owner selects one of the 3 Momentum Mosaic app icon candidates in `docs/design/momentum-mosaic/icon-candidates/` for final icon suite rollout).
- Exact resume action after unblock: Comment `@codex review` on PR `#338` exact head (`67111852`), resolve any findings, merge PR `#338` to `main`, verify post-merge `main` CI green, then run `@codex review` on the auto-retargeted M5 PR, merge M5 to `main`, verify post-merge `main` CI green, and mark this ExecPlan `COMPLETED`.
- Exact next action: Commit and push `feat/mm-m5-cleanup-and-qualification`, open the stacked M5 PR targeting `feat/mm-m4-momentum-assistant-settings`, confirm both PR `#338` and the stacked M5 PR finish 100% CI green with an isolated Vercel Preview URL, and present the complete Owner Review Package & resumable handoff.
- Remaining definition of done: Unblock external GitHub Codex review quota, obtain clean exact-head Codex reviews on PR `#338` and the stacked M5 PR, merge M4 and M5 to `main` with post-merge `main` CI green, apply owner's selected Momentum Mosaic app icon candidate, and obtain separate explicit owner authorization before any production promotion to `https://super-habits.vercel.app`.

## Progress

- [x] Phase A — Exhaustive exploration, HTML reference verification, Refero research, visual audit, and Gate A owner approval (`2026-12-12`)
- [x] Phase B0 — Canonical ExecPlan, durable ledgers, and 5 OpenSpec changes validated (`openspec:validate`)
- [x] M1 — Design system tokens, dark/light themes, `core/ui/` primitives, geometric artwork, 3 icon candidates, 9-page OPFS-safe shell, `ActiveSessionMiniBar`, M1 visual gate, PR `#335` CI + Codex clean + merged to `main` (`68d83261`)
- [x] M2 — Today (approved lock), To Do (10/10 lock), Habits Playground, M2 visual gate, PR `#336` CI + Codex clean (`c290625c36`) + merged to `main` (`9ac9884c`, post-merge `main` CI `49000482232` SUCCESS)
- [x] M3 — Focus Studio, Workout Studio, Nutrition Studio, M3 visual gate, PR `#337` CI + Codex clean (`615de70af7`) + merged to `main` (`fa2d3d8d`, post-merge `main` CI `49015648989` SUCCESS)
- [ ] M4 — Momentum page, Simplified ChatGPT-style AI Assistant, 6-group Settings, 12 secondary themes, full app icon suite, M4 visual gate, PR CI + Codex review + merge to `main`
- [ ] M5 — Delete `features/command/` & obsolete tests, strengthened session/320px/WebKit/backup qualification, Linux CI visual goldens, PR CI + Codex review + post-merge `main` CI, Vercel preview & Owner Review Package

## Surprises & Discoveries

- `2026-12-12` — Prototype HTML has two minor defects we must fix rather than copy: (1) `.hero-panel .mini-line i` uses `background: var(--accent)` inside a hero card whose background is also `var(--accent)` (invisible filled progress bar); (2) mobile `Progress` header injects a duplicate Settings button via `mobile-extra`.
- `2026-12-12` — HTML prototype light muted text `#777C70` measures ~4.1:1 on `#FFFEFB` (fails 4.5:1 WCAG AA in `scripts/validate-theme-contrast.mjs`); refined light `textMuted` to `#5C6255` (~5.9:1 AA) and `textSubtle` to `#616759` (~5.4:1 AA).
- `2026-12-12` — `scripts/journey-label-parity.mjs` regex-parses `const NAV_ITEMS: NavItem[] = [...]` directly from `app/index.tsx`; preserving contiguous `{ name, label }` entries keeps the parity guard green.
- `2026-12-12` — `public/icon-{192,512,maskable-512}.png` are solid `#8B5CF6` purple squares and `assets/icon.png` is the default Expo blue "A" blueprint; the 36 exercise diagrams in `public/media/exercises/*.webp` are clean anatomical two-pose drawings (5.5–15.8 KB) suitable for retention with dark-safe framing, while the 8 unused `public/media/illustrations/*.webp` files are off-style clipart and will be deleted.
- `2026-12-12` — `features/assistant/AssistantSurface.tsx:679` currently calls `sendText(prompt)` on starter chip press (auto-submitting), which violates the locked owner requirement; M4 will enforce prefill-only (`setDraft` + focus).

## Decision Log

- `2026-12-12` — Fresh-install theme defaults to Dark Momentum Mosaic (`mode = 'dark'`) while preserving stored preferences and Light/System modes — Owner-approved default #1.
- `2026-12-12` — Single-root OPFS-safe 9-page shell with URL hash sync (`#today`..`#settings` + legacy aliases) — Owner-approved default #2, avoiding web OPFS single-tab lock remount regressions.
- `2026-12-12` — Generate 3 Momentum Mosaic app icon candidates in M1 for non-blocking owner selection before M4 rollout — Owner-approved default #3.
- `2026-12-12` — Land M1 on `main` first (CI + exact-head Codex review), then fan out independent M2/M3/M4 module work concurrently across isolated worktrees — Owner amendments #2 & #3.
- `2026-12-12` — Enforce intermediate browser-rendered visual gates at M1, M2, M3, and M4 rather than deferring to M5 — Owner amendment #1.

## Validation Ledger

- `2026-12-12` — `npm run qa:fast` (on `689b190a`) — PASS — `tsc` 0 errors, `eslint` 0 warnings, 184 unit files / 3,424 tests PASS, all 5 repo guards PASS.
- `2026-12-12` — `npm run qa:fast` (M1 `feat/mm-m1-design-system-and-shell`) — PASS — `tsc` 0 errors, `eslint` 0 warnings, 185 unit files / 3,411 tests PASS, all 5 repo guards PASS.
- `2026-12-12` — `TZ=Asia/Manila npm run test:integration` (M1) — PASS — 157 files / 1,050 tests PASS.
- `2026-12-12` — `npm run validate:themes` (M1) — PASS — 266/266 contrast checks PASS.
- `2026-12-12` — `npm run openspec:validate` & `npm run brand:inventory` & `npm run agent:plan:validate:all` (M1) — PASS.
- `2026-12-12` — M1 Browser Visual Gate (`1440px`, `390px`, `320px` × Dark & Light, 9 pages + `#todos` deep-link + Back/Forward) — PASS — 39 screenshots, 0 console/page errors.
- `2026-12-12` — M1 PR `#335` (`7bb6cb86f0`) merged to `main` (`68d83261`) — PASS — 100% green CI (`quality`, `e2e`, `e2e-feature 1/4–4/4`, 26/26 Linux visual baselines, `Vercel`, `Snyk`) + clean exact-head Codex review.
- `2026-12-12` — M2 Browser Visual Gate (`1440px`, `390px`, `320px` × Dark & Light, Today/To Do/Habits populated & empty) — PASS — 27 screenshots, 0 console/page errors; 4 mobile/desktop header refinements applied and verified.
- `2026-12-12` — M2 PR `#336` (`c290625c36`) merged to `main` (`9ac9884c`) — PASS — 100% green PR CI + clean exact-head Codex review + post-merge `main` CI (`49000482232`) SUCCESS.
- `2026-12-12` — M3 Browser Visual Gate (`1440px`, `390px`, `320px` × Dark & Light, Focus idle/active/mini-bar, Workout, Nutrition) — PASS — 22 screenshots, 0 console/page errors; `CaloriesDailyHero` dark-mode contrast strip fixed & verified.
- `2026-12-12` — M3 PR `#337` (`615de70af7`) merged to `main` (`fa2d3d8d`) — PASS — 100% green PR CI + clean exact-head Codex review + post-merge `main` CI (`49015648989`) SUCCESS.
- `2026-12-13` — M4 Browser Visual Gate (`1440px`, `390px`, `320px` × Dark & Light, Momentum, Simplified AI Assistant off/empty/prefilled-not-sent, Settings) — PASS — 19 screenshots, 0 console/page errors; Settings double-header removed & re-verified crisp.

## Changed Files / Areas

- `.agent/execplans/momentum-mosaic-reboot-roadmap.md` — canonical Plan-Version 2 ExecPlan for the Momentum Mosaic Product Reboot.
- `docs/design/momentum-mosaic/` — reference lock, retirement ledger, visual qualification ledger, 3 app icon candidates.
- `openspec/changes/momentum-mosaic-*/` — 5 normative OpenSpec changes covering M1–M5.
- `core/theme/`, `constants/sectionColors.ts`, `core/providers/ThemeProvider.tsx`, `global.css`, `app/+html.tsx` — Momentum Mosaic tokens, Dark/Light themes, dark fresh-install default.
- `core/ui/`, `core/ui/layout/`, `core/ui/artwork/`, `assets/asset-manifest.json` — rebuilt UI primitives, responsive layout toolkit, geometric SVG artwork kit, Sprout & clipart retirement.
- `core/providers/NavigationProvider.tsx`, `core/providers/ActiveSessionProvider.tsx`, `core/events/activeSessionBus.ts`, `core/shell/`, `app/index.tsx`, `app/_layout.tsx` — persistent 9-page OPFS-safe shell, URL hash sync, `ActiveSessionMiniBar`, universal supporting-page header access.
- `tests/`, `e2e/a11y.spec.ts` — M1 unit test alignment + `activeSessionBus.test.ts` + contextual modal a11y coverage.

## Recovery / Resume Instructions

1. Read `AGENTS.md`, `.agent/PLANS.md`, and `.agent/execplans/momentum-mosaic-reboot-roadmap.md`.
2. Run `npm run agent:resume -- --plan .agent/execplans/momentum-mosaic-reboot-roadmap.md`.
3. Inspect `git status --short`, `git branch --show-current`, `git diff --stat`, and `docs/design/momentum-mosaic/reference-lock.md`.
4. Reconcile Git state with `Current Checkpoint`, run `npm run qa:affected` if uncommitted edits exist, and continue strictly from `Exact next action`.

## Outcomes & Retrospective

- Status: Active.
- Summary: Phase B implementation launched on `feat/mm-m1-design-system-and-shell` following Gate A owner approval (`Plan-Version 2026-12-12-gate-a-v2-approved`).
- Follow-up: Complete M1–M5 milestones, intermediate visual gates, PR/main CI, exact-head Codex reviews, and isolated Vercel preview deployment before requesting separate production promotion approval.
