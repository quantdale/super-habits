# Proposal: Momentum Mosaic Core Daily Modules (Today, To Do, Habits)

## Why

Today (approved) and To Do (10/10) are locked visual anchors from the Momentum Mosaic prototype, while Habits (8/10) requires targeted quantitative and consistency refinements. This change rebuilds all three daily modules on the M1 Momentum Mosaic foundation.

## What Changes

- **Modified Capabilities**:
  - `today-momentum-mosaic`: Reproduces the approved Momentum Mosaic Today composition (date strip, Momentum XP hero + isometric sculpture, actionable To Do list, 3-column illustrated Habits tiles, right-rail `Your Activities` cards, Level medal card, 7-day Consistency bar); removes dead `NextBestActionHero.tsx` and fixes `To-Do`/`Calories` naming drift.
  - `todo-locked-ten-of-ten`: Faithfully reproduces the 10/10 To Do design (sky-blue hero + check cube, filter pills, inline search, category-grouped list preserving `DraggableFlatList`, right-rail Daily Overview + By Category, contextual task sheet).
  - `habits-interactive-playground`: Refines Habits with illustrated geometric tiles, quantitative unit-aware check-in controls (`NumberStepperField` + `habits.unit`), 7-day consistency grid + 52-week heatmap, and right-rail Habit Details; removes duplicate `features/habits/ProgressRing.tsx`.

## Impact

- Rewrites UI components in `features/overview/`, `features/todos/`, and `features/habits/` while keeping all `.data.ts` and `.domain.ts` contracts intact.
