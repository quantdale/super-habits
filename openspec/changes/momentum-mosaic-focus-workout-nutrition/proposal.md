# Proposal: Momentum Mosaic Focus, Workout, and Nutrition Studios

## Why

Focus (7/10) and Nutrition (7/10) require substantial visual and interaction elevation, while Workout (8/10) requires targeted gym-ergonomic refinements and decomposition of its 4,300+ LOC screen monoliths.

## What Changes

- **Modified Capabilities**:
  - `focus-immersive-studio`: Atmospheric plum-charcoal Focus stage with Reanimated dimensional orbital dial, preset pills + custom duration editor, task/habit link pill, distraction-free active state, completion summary, right-rail stats/chart/history, and `ActiveSessionMiniBar` integration while preserving Option A wall-clock deadline persistence.
  - `workout-performance-studio`: Peach routine hero & selector, framed 36 accurate WebP exercise diagrams enabled on web and native, Train Fitness/Dropset compact 4-modality active set grid, docked live Rest Timer Bar, `kg`/`lb` switcher, progression/PRs, and `ActiveSessionMiniBar` integration while preserving Gym V2 draft/pending-save recovery.
  - `nutrition-interactive-studio`: Mint calorie-arc Daily Energy Hero with color-coded macro bars, past/today day switcher, `Diary`/`Form` toggle (`superhabits.calories.viewMode`), Meal Diary cards with inline `P/C/F` chips, and unit-aware contextual quantity editor with immediate `kcalFromMacros` recalculation.

## Impact

- Rebuilds UI surfaces in `features/pomodoro/`, `features/workout/`, and `features/calories/` while preserving all underlying `.data.ts` and `.domain.ts` contracts.
