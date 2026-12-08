## 1. Migration 28, Design Tokens & Shared Numeric Stepper

- [ ] 1.1 Add append-only Migration 28 (`if (version < 28)`) in `core/db/client.ts` for `habits.unit`, `pomodoro_sessions.linked_habit_id`/`linked_habit_name`, `idx_workout_session_exercises_log_id`, and `idx_linked_action_events_occurred_at`; update `core/db/types.ts` and backup compatibility
- [ ] 1.2 Refine `core/theme/` and `core/ui/` to the Refero-locked 70% Brilliant / 30% Duolingo tokens (white/oatmeal stages, 1px–2px borders, strict section-hue discipline, `Pressable3D` actions) while keeping all 14 existing theme IDs (no unnecessary expansion) and passing `validate:themes`
- [ ] 1.3 Upgrade `core/ui/NumberStepperField.tsx` and `core/ui/stepperInput.ts` to support `allowDecimal`, `step`, `unit`, comma decimals, validation error/helper text, and full keyboard/screen-reader accessibility
- [ ] 1.4 Add web-safe `alert` dialog helper alongside `core/ui/useConfirmationDialog.tsx`

## 2. Today & To Do Redesign

- [ ] 2.1 Rebuild `features/overview/OverviewScreen.tsx` as actionable-checklist-first (due/overdue tasks, scheduled habits with direct check-off, scheduled workout CTA, active focus banner) + compact progress bar + single non-duplicated Streak/XP pill
- [ ] 2.2 Upgrade `features/todos/TodosScreen.tsx` with clean `Today` / `Upcoming` / `Inbox` / `Completed` views, fast inline add, and section-hue visual polish

## 3. Habits & Focus Upgrades (Option A Timer Persistence Locked)

- [ ] 3.1 Add optional `unit` support to `features/habits/` creation/editing, check-in rows, and concise history views
- [ ] 3.2 Implement Option A Focus timer persistence & boot-time reconciliation (`RA-FOC-01`): persist active timer deadline & explicit state (`running | paused | cancelled | interrupted`), restore running countdown across reload, guarantee exactly-once completion on active expiry, and prevent false completion of paused/cancelled/interrupted/invalid sessions
- [ ] 3.3 Replace tick-counting Focus timer with wall-clock deadline math + `visibilitychange`/`AppState` resync (`RA-FOC-03`), fix today-grace streak (`RA-FOC-05`), add in-flight resume guard + fixed notification ID (`RA-FOC-02`), add completion audio + wake lock (`RA-FOC-04`), and add optional Task/Habit association picker (`pomodoro_sessions.linked_habit_id`)

## 4. Workout OpenGym-Benchmarked Core & Defect Fixes

- [ ] 4.1 Add 3 editable starter routine templates (`Push / Pull / Legs`, `Upper / Lower`, `Full Body`) in `features/workout/starterTemplates.ts` and wire empty-state direct CTA in `WorkoutScreen.tsx`
- [ ] 4.2 Add explicit `trainingWeightUnit` (`kg`/`lb`) to `WorkoutPreferences` and display unit labels across builder, session, history, and PRs (`RA-WRK-01`); wire `parseNumericInput` in `RoutineExerciseCard.tsx` and `RoutineDetailScreen.tsx` (`RA-WRK-02` tail)
- [ ] 4.3 Add data-layer set validation to `logWorkoutSession` (`RA-WRK-07`), wall-clock rest & active timers with `visibilitychange`/`AppState` resync (`RA-WRK-03`), malformed draft discard UI (`RA-WRK-05`), and replace all 5 `Alert.alert` calls with web-safe dialogs (`RA-WRK-08`)
- [ ] 4.4 Implement all-time aggregate PR detection across modalities (`RA-WRK-04`), fix double-progression missed-rep handling (`RA-WRK-06`), add post-hoc workout log/set editing in `WorkoutHistoryDetail.tsx`, and add a per-exercise progress trend chart

## 5. Bounded Visual Asset Production & Integration (Amendment E)

- [ ] 5.1 Reuse suitable Dec 8 pilot artifacts (healthy meal bowl, streak flame) via tight crop & WebP optimization, and run a small native `image-generator` pilot for the two-pose exercise diagram style to lock anatomical clarity and contrast
- [ ] 5.2 Generate remaining bounded manifest (36 core instructional two-pose exercise diagrams + 8 decorative illustrations, hard cap 60 generations), optimize to WebP targeting 40 KB/asset (documenting any justified >40 KB quality/accuracy exceptions), and record full provenance in `assets/asset-manifest.json`
- [ ] 5.3 Wire `features/workout/exerciseMediaRegistry.ts` with lazy loading, concise technique text, and offline fallback for custom/unillustrated exercises

## 6. Nutrition Rename, Redesign & Stepper Integration

- [ ] 6.1 Rename user-facing `Calories` tab/header label to `Nutrition` (preserving internal `calories` key & `superhabits.calories.viewMode`), update `scripts/journey-label-parity.mjs` and E2E selectors in sync, and apply Refero-locked Berry section-hue polish
- [ ] 6.2 Integrate shared `NumberStepperField` across `CaloriesEntryFields`, serving scaling, `CalorieGoalModal`, and `MacroTargetsModal`

## 7. Visual QA & Regression Validation

- [ ] 7.1 Add unit/integration tests for Migration 28, Focus Option A boot recovery and false-completion prevention, wall-clock timers, progression/PRs, workout validation, post-hoc edits, and `NumberStepperField`
- [ ] 7.2 Build hermetic `dist/`, inspect live rendered screenshots at 390x844 and 1280x800 (light & dark) against the Refero lock, fix visual drift, and run `npm run qa:fast`, `npm run test:integration`, and targeted Playwright E2E
