## Context

`RebootAppShell` switches studios; the session provider outlives their views. Today currently passes the first open task to a shortcut that only navigates. The shell and Focus both own the link, so an effect can reapply an old selection. Presets reset elapsed state. The V2 clock supports overtime, but legacy Pomodoro boot reconciliation treats expiry as completion.

## Goals / Non-Goals

Make the first action obvious and preserve the work behind it. Use only the mounted V2 shell, stores, Settings and reachable assistant configuration. No Workout-specific redesign, new destinations, feature expansion, retired screens, asset deletion, animation research, cloud enablement or schema changes.

## Decisions

1. **Budget the usable viewport, not the screenshot.** Document one design constitution and link it from agent startup and review workflows. Use existing shared tokens and components for hierarchy, readable typography, spacing, targets, focus and feedback. Deduct shell, dock and safe areas before sizing previews or the timer. Reduce decoration and repeated copy before shrinking controls. At wide sizes use the rail and complementary panes; reflow at narrow widths and large text.
2. **Keep the worlds in context.** Use compact progress beside the work, with richer monuments, plants and collections available on demand. Use the store's local date and authoritative scheduling, target and completion facts before filtering or slicing. Label different time windows and scopes instead of making a weighted activity score look like a checklist. Keep costly detail off the primary path.
3. **Preserve existing boundaries.** Use destination state, hash history and the mounted Quick Add, not retired routes or Command Center. Coordinate world and Pop Settings hierarchy, contrast and transitions without overwriting one theme preference with the other. Preserve all four world palettes and the fourteen Settings themes. Keep the existing optional assistant configuration, not a revived chat host or implicit network path.
4. **Give Focus one owner.** Treat visit, generic start and task entry as distinct events, not persistent launch props. Let the session provider own the current selection and clock. Select by stable identity from all open tasks. Explicit changes apply to the whole current session; preserve the title snapshot for history. Do not infer idle from zero elapsed seconds or paused from a stopped ticker alone.
5. **Separate recovery from completion.** Keep recoverable V2 state local through existing data-layer boundaries, distinguish it from legacy deadline intents and reconcile before accepting competing launches. Restore elapsed time from active intervals, not ticks. Preserve the manual block's local-day anchoring and the live session's original start day. Use stable completion identity across retries and distinguish a failed write from a failed refresh after commit. Keep canonical durable writes and reward paths; no backup of live timers.

## Risks / Trade-offs

- **Legacy expectations** → For mounted V2 only, manual Finish supersedes older automatic-expiry and reload-discard scenarios. Preserve separate legacy reconciliation, prior history and unrelated simulation assertions. Do not edit other changes or generalize legacy UI requirements to the current shell.
- **Compact but unusable controls** → Compare identical fixtures with screenshots, bounds and actual hit tests. Check reading order, keyboard, reduced motion and large text independently of pixel baselines.
- **False confidence after retries** → Verify durable rows, attribution, outbox and reward effects as well as rendered state. Preserve failure evidence and distinguish unavailable platforms from passes.
