# Super Habits design constitution

Use this for changes to the [mounted product](../PROJECT_STRUCTURE_MAP.md#1-live-v2-living-sanctuary-mount-map). OpenSpec owns required behavior. These rules guide design and review, not the retired screens or a separate route tree.

## Lead with the work

- Name the current job and show its action first, in both visual and reading order. Cut repeated navigation, slogans, labels and summaries before reducing text or control size. A verb promises an outcome: visiting Focus is not starting a timer.
- Put identifying text, state and an action together. Let names and custom units wrap. If a preview must shorten them, keep similar names distinguishable and make the full value accessible. Show how much remains and offer one direct path to all items. Filters, history and management can open on demand.
- Count from the authoritative records before limiting a preview. Label scope and period. A scheduled habit meeting its effective target counts once; open future tasks are not due today. Never present XP, a streak or a weighted activity score as checklist completion.
- Use the low-poly world to explain something real: a habit's growing monument, a task's plant, an earned collection or a theme choice. Keep the compact state beside the work and make richer scenes discoverable. Preserve progression, species, festivals, collections and Mosaic. Each studio opens on **one** coloured block that holds its art and its main number, and the work starts right below it. The block earns its place only while the row budgets below still hold.

## Budget the usable viewport

- At **390 × 844**, normal text, before scrolling, show at least one whole actionable habit and one whole actionable task together on Today when both are due. Show at least two whole rows in each populated default list. A whole row includes identifying text, current state and operable action. Focus must fit the clock, attribution and applicable Start, Pause, Resume and Finish controls, including overtime.
- Measure inside the real scroll viewport after safe areas, dock, keyboard and chrome. The dock floats over the page. The shell measures it and pads the page and the keyboard scroll by that height, so a studio never adds its own bottom spacer. Allow content to scroll or reflow when space or font size changes; never clip the final action.
- Keep six labeled mobile tabs, direct Passport and Settings access, and one shell Quick Add with Cmd/Ctrl+K. At **980px** switch to the scrollable rail. Use complementary columns when they fit, not a stretched phone or duplicated controls. The shell draws each studio's title, which scrolls with the page. A live workout takes the whole window on phones and hides the header and dock until it is finished, paused or left. A destination change or reselect starts at the top. A sheet closes back to its opener without resetting the underlying studio.

## Reuse the shared language

- Start with `STUDIO_LAYOUT`, `STUDIO_TYPE` and `useWorldTheme()` in `reboot/theme.ts`. Use one heading, short section labels, readable body text and small gaps within related groups. Prefer one surface with separated rows to nested card grids. Keep it quiet: paper background, ink for actions, flat fills, and no outlines, coloured lips, drop shadows on cards, italics or capitals for labels. Colour belongs to the art, the one block (`blockColors`) and small icon tiles (`iconWell`), and it never marks a section. Use the existing `TactileKit` controls and `pickOnFillInk` for solid fills. Settings uses the Pop tokens in `core/theme/themes/`, whose Paper and Midnight defaults match the studios; distinguish **Themes** for studios from Settings appearance and never overwrite either preference from the other.
- Provide at least **44 × 44** logical pixels per independent target, not overlapping hit areas. Check normal text at **4.5:1** or better, large text and essential non-text marks at **3:1** or better. Include visible keyboard focus, accessible names matching labels and a selected/checked state beyond color alone. Keep actions usable with enlarged text and screen readers: `useTightText()` says when text and art no longer fit side by side, so stack them.
- Give dialogs a name and a reachable exit. Use `V2ModalDialog` with `scroll` for a sheet without its own scroll owner. Test focus entry, Tab/Shift+Tab containment, Escape, Back and focus restoration. Do not open another capture over a dialog. A prompt or celebration that must appear over one goes through `V2ModalDialog` or `core/ui/Modal`, which put the newest on top.
- Use `useRebootFX().reduceMotion` for motion and shared feedback preferences for sound and haptics. Reduced motion must keep the outcome visible without translation, loops, confetti or delayed actions. A success signal follows a confirmed change, not an attempt. Loading and read errors are not empty states. Preserve input on failure; make retry safe.

## Celebrate in proportion

- Feedback scales with the outcome: a quiet confirmation for one check-in, a brief non-blocking message for a finished group, and at most one full-screen moment when everything due is done. Never block someone who still has work open. `useDayFinish` holds this rule for every studio that can finish an item: once a day, remembered across reloads. Tasks says in a message that the day is done, because people often clear several there in a row. A Focus session may confirm once when the person ends it, because they have just chosen to stop.
- Show the thing that was earned, such as the finished monument or plant. Leave a calm completed state behind after the message goes.
- Rewards follow real, committed progress. Do not add a currency, timer, loss warning or prompt to pull people back.

## Know the usual regressions

| Regression                   | Acceptable                                                  | Not acceptable                                                             |
| ---------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| Work pushed down             | One block with art and the main number, then rows           | A second hero, slogan or stat strip above it                               |
| Hidden controls              | A labeled disclosure, or a link to the full list            | An action removed, or a preview that hides how much is left                |
| Links that nearly arrive     | "Edit goals" lands on the goals                             | "Edit goals" opens the top of Settings                                     |
| Labels that promise too much | "Start 35m Focus" starts 35 minutes                         | A fixed length, or only a visit to Focus                                   |
| Colour carrying meaning      | Today outlined and labeled; red for errors                  | A red bar because it is today, or green for both "low priority" and "done" |
| Conflicting numbers          | One count with its scope and period                         | Two totals that disagree, or a percentage that does not match its fraction |
| Lost dialog controls         | Title, exit and main action stay put while the body scrolls | The whole card scrolls away, or a dialog stacks on a dialog                |
| Drift between studios        | One icon, name and control for one thing everywhere         | A habit drawn as water in one studio and a cup in another                  |
| Stale values                 | Every open studio updates when the write commits            | An update only after a dialog closes or the app reloads                    |

## Review with evidence

1. Compare before and after with the same disposable data, clock and font conditions. Cover empty, one-sided, partial, complete and busy states with long similar names. Check failures, reversal and the last row, not only the first screenshot.
2. Check 360, 390 and 430px phones, tablet, both sides of the rail breakpoint, a short desktop, 1366 × 768, 1440 × 900 and a wider desktop. Check light and dark, keyboard and touch, enlarged text and reduced motion. Verify actual bounds and hit tests; a visible center does not prove the whole control fits.
3. Run the [affected gates](../testing/autonomous-qa.md) and relevant behavior tests against a hermetic build. Record fixture, viewport, evidence, gaps and unavailable native checks. Review visual differences before proposing any baseline change. Never hide a regression by weakening the assertion.
