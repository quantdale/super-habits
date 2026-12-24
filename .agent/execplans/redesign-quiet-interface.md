# ExecPlan: Quiet interface redesign

Plan-Version: 2
Status: ACTIVE

## Purpose / User Outcome

SuperHabits should look like a professionally made, store-ready app instead of
an assembled one, while its buildings, plants and landscapes stay central to
motivation. Every feature keeps working and no stored data changes.

## Context

- The owner supplied a finance-app video as the reference for taste, required
  Refero research, reviewed an HTML preview of Today, Habits, Tasks and Workout,
  then approved building everything, including the screens without a preview.
- Live UI is in `reboot/`; Settings uses NativeWind and the Pop tokens.
- Another agent works in the main checkout on `reboot/workout/catalog/*`,
  `exerciseTypes.ts`, `studio3d/animations/*`, `biomechanicsSolver.ts`,
  `exerciseFits.ts` and `repTiming.ts`. This branch does not change those files.

## Scope

- Shared tokens and controls, shell, header, dock and rail.
- Today, Habits, Tasks, Focus, Workout, Nutrition, Passport and Settings.
- Dialogs, messages, celebrations, the loading and crash screens.
- Phone, tablet and desktop layouts in all four worlds.

## Non-Goals

- No data, schema, sync or backup change.
- No new mannequin; the owner paused that work.
- No live 3D on iOS or Android; they keep the flat drawings.
- No merge to `main`, because that deploys to production.

## Current Checkpoint

- Current milestone: finished on the branch, waiting for the owner's review.
- Completed: every area in Scope, documents and web verification.
- In progress: nothing.
- Important modified files: `reboot/theme.ts`, `reboot/components/TactileKit.tsx`, `reboot/shell/RebootAppShell.tsx`, `reboot/screens/*`, `reboot/workout/*.tsx`, `core/theme/themes/*`, `features/settings/*`.
- Last successful validation: see the Validation Ledger, 2026-12-25.
- Current failures: none known.
- Relevant quarantines: none.
- Blockers: none.
- Exact next action: the owner reviews the branch, then says whether to merge it into `main`.
- Remaining definition of done: owner approval; a look at the app on a real Android or iOS device.

## Progress

- 2026-12-25: shared look, shell and the six studios, commit `23a13159`.
- 2026-12-25: Settings, messages and milestones, commit `28acf75b`.
- 2026-12-25: detail dialogs, wide layouts and enlarged text, commit `54b3d235`.
- 2026-12-25: documents and final checks.

## Surprises & Discoveries

- `ExerciseLibrary.tsx` clashed with `exerciseLibrary.ts` on case-insensitive
  disks, so the page is `LibraryPage.tsx`.
- At 150% zoom, side-by-side text and art overlapped on four cards. They now
  stack when `useTightText()` is true.
- `LivingHabitConservatory.tsx` and `LivingTaskMonument.tsx` were already
  unmounted before this work and are left in place.

## Decision Log

- One coloured block per studio carries the art and the main number; rows sit on
  paper. This replaces the rule against a scene in the first viewport, and the
  row budgets stay.
- The dock floats and the shell measures its height for page padding.
- A live workout uses the whole window on phones.
- Settings default themes take the studio colours, so both parts look alike.

## Validation Ledger

- 2026-12-25: `npm test` PASS, 83 tests; `npm run test:smoke` PASS, 6 tests.
- 2026-12-25: `typecheck`, `lint:nocache`, `validate:themes`, `brand:inventory`,
  `openspec:validate`, `supabase:schema:validate`, `exercises:check` PASS.
- 2026-12-25: `build:web` and `web:hygiene` PASS.
- 2026-12-25: headless Chrome measured overflow, clipped text, 44 px targets and
  text contrast in seven studios at 360, 390, 768, 979, 980 and 1366 px in the
  day world, 390 and 1440 px at night, and 390 px in the other two worlds. Only
  the 11 px dock labels at 360 px were reported.
- 2026-12-25: keyboard stops on Today, Habits and Workout are named, ringed and
  uncovered; Ctrl+K and Escape work.
- 2026-12-25: a full demo day was completed through to its celebration.
- Not checked: contrast of text over pictures by measurement, screen readers, and
  Android or iOS on a device.

## Changed Files / Areas

- `reboot/` theme, kit, shell, screens, workout pages and dialogs.
- `core/theme/themes/`, `core/ui/`, `features/settings/`,
  `features/assistant/SettingsAssistantSection.tsx`.
- `app/_layout.tsx`, `app/+html.tsx`, `public/manifest.json`.
- `docs/ui-ux/design-constitution.md`, `docs/HANDOFF.md`,
  `docs/PROJECT_STRUCTURE_MAP.md`, `tests/unit/workout-model.test.ts`.

## Recovery / Resume Instructions

1. Work in the `redesign/quiet-interface` worktree, never in the main checkout.
2. Read the design constitution, then run `npm test` and `npm run typecheck`.
3. Before merging, bring in `main` and rerun the gates in the ledger.

## Outcomes & Retrospective

The app now uses one quiet visual language around its existing art. Measuring
every studio with one script found less than looking at pictures did: overlaps
between text and art were only visible by eye.
