## 1. Migration 28, Design Tokens & Shared Numeric Stepper

- [x] 1.1 Add append-only Migration 28 (`if (version < 28)`) in `core/db/client.ts` for `habits.unit`, `pomodoro_sessions.linked_habit_id`/`linked_habit_name`, `idx_workout_session_exercises_log_id`, and `idx_linked_action_events_occurred_at`; update `core/db/types.ts` and backup compatibility
- [x] 1.2 Refine `core/theme/` and `core/ui/` to the Refero-locked 70% Brilliant / 30% Duolingo tokens (white/oatmeal stages, 1px–2px borders, strict section-hue discipline, `Pressable3D` actions) while keeping all 14 existing theme IDs (no unnecessary expansion) and passing `validate:themes`
- [x] 1.3 Upgrade `core/ui/NumberStepperField.tsx` and `core/ui/stepperInput.ts` to support `allowDecimal`, `step`, `unit`, comma decimals, validation error/helper text, and full keyboard/screen-reader accessibility
- [x] 1.4 Add web-safe `alert` dialog helper alongside `core/ui/useConfirmationDialog.tsx`

## 2. Today & To Do Redesign

- [x] 2.1 Rebuild `features/overview/OverviewScreen.tsx` as actionable-checklist-first (due/overdue tasks, scheduled habits with direct check-off, scheduled workout CTA, active focus banner) + compact progress bar + single non-duplicated Streak/XP pill
- [x] 2.2 Upgrade `features/todos/TodosScreen.tsx` with clean `Today` / `Upcoming` / `Inbox` / `Completed` views, fast inline add, and section-hue visual polish

## 3. Habits & Focus Upgrades (Option A Timer Persistence Locked)

- [x] 3.1 Add optional `unit` support to `features/habits/` creation/editing, check-in rows, and concise history views
- [x] 3.2 Implement Option A Focus timer persistence & boot-time reconciliation (`RA-FOC-01`): persist active timer deadline & explicit state (`running | paused | cancelled | interrupted`), restore running countdown across reload, guarantee exactly-once completion on active expiry, and prevent false completion of paused/cancelled/interrupted/invalid sessions
- [x] 3.3 Replace tick-counting Focus timer with wall-clock deadline math + `visibilitychange`/`AppState` resync (`RA-FOC-03`), fix today-grace streak (`RA-FOC-05`), add in-flight resume guard + fixed notification ID (`RA-FOC-02`), add completion audio + wake lock (`RA-FOC-04`), and add optional Task/Habit association picker (`pomodoro_sessions.linked_habit_id`)

## 4. Workout OpenGym-Benchmarked Core & Defect Fixes

- [x] 4.1 Add 3 editable starter routine templates (`Push / Pull / Legs`, `Upper / Lower`, `Full Body`) in `features/workout/starterTemplates.ts` and wire empty-state direct CTA in `WorkoutScreen.tsx`
- [x] 4.2 Add explicit `trainingWeightUnit` (`kg`/`lb`) to `WorkoutPreferences` and display unit labels across builder, session, history, and PRs (`RA-WRK-01`); wire `parseNumericInput` in `RoutineExerciseCard.tsx` and `RoutineDetailScreen.tsx` (`RA-WRK-02` tail)
- [x] 4.3 Add data-layer set validation to `logWorkoutSession` (`RA-WRK-07`), wall-clock rest & active timers with `visibilitychange`/`AppState` resync (`RA-WRK-03`), malformed draft discard UI (`RA-WRK-05`), and replace all 5 `Alert.alert` calls with web-safe dialogs (`RA-WRK-08`)
- [x] 4.4 Implement all-time aggregate PR detection across modalities (`RA-WRK-04`), fix double-progression missed-rep handling (`RA-WRK-06`), add post-hoc workout log/set editing in `WorkoutHistoryDetail.tsx`, and add a per-exercise progress trend chart

## 5. Bounded Visual Asset Production & Integration (Amendment E)

- [x] 5.1 Run native `image-generator` pilot for both decorative flat-2D (`nutrition-bowl`, `today-ready`) and two-pose anatomical exercise diagram (`builtin_back_squat`, `builtin_push_up`) styles to lock anatomical clarity, contrast, and PIL tight-crop WebP optimization (5.2–17.5 KB)
- [ ] 5.2 Generate remaining bounded manifest (8/8 decorative illustrations generated & optimized in `public/media/illustrations/`; 2/36 core exercise diagrams generated & optimized in `public/media/exercises/`; 34/36 exercise diagrams deferred as `deferred_upstream_503` in `assets/asset-manifest.json` due to upstream `gemini-3.1-flash-image` HTTP 503 capacity outage — zero 404s, honest technique cues fallback active, scheduled for backfill before M5; 10/60 generation budget used)
- [x] 5.3 Wire `features/workout/exerciseMediaRegistry.ts` and `features/workout/ExerciseDiagramCard.tsx` with lazy WebP loading, concise technique text, zero-404 parity, and offline/unillustrated fallback for custom and pending exercises

## 6. Nutrition Rename, Redesign & Stepper Integration

- [x] 6.1 Rename user-facing `Calories` tab/header label to `Nutrition` (preserving internal `calories` key & `superhabits.calories.viewMode`), update `scripts/journey-label-parity.mjs` and E2E selectors in sync, and apply Refero-locked Berry section-hue polish
- [x] 6.2 Integrate shared `NumberStepperField` across `CaloriesEntryFields`, serving scaling, `CalorieGoalModal`, and `MacroTargetsModal`

## 7. Visual QA & Regression Validation

- [x] 7.1 Add unit/integration tests for Migration 28, Focus Option A boot recovery and false-completion prevention, wall-clock timers, progression/PRs, workout validation, post-hoc edits, asset manifest zero-404 parity, and `NumberStepperField`
- [x] 7.2 Build hermetic `dist/`, inspect live rendered screenshots at 390x844 and 1280x800 against the Refero lock, and pass `npm run qa:fast`, `npm run test:integration`, `npm run validate:themes`, `npm run brand:inventory`, `npm run openspec:validate`, targeted Playwright E2E (15/15), and `npm run web:hygiene`
