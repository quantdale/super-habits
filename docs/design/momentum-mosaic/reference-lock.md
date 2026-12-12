# Momentum Mosaic — Visual Reference Lock & Refero Decision Ledger

**Plan Version:** `Plan-Version 2026-12-12-gate-a-v2-approved`
**Base Commit:** `689b190a3cbe3221acb14f74164e85d89336bc65`

## 1. Pinned HTML Reference Verification

| Field            | Verified Value                                                      |
| :--------------- | :------------------------------------------------------------------ |
| Repository       | `quantdale/super-habits`                                            |
| Branch           | `design/momentum-mosaic-reference`                                  |
| Immutable Commit | `f2eb93203c24942dd81d2d6dc860a881f04f4c45`                          |
| Path             | `docs/design/references/Super_Habits_Momentum_Mosaic_Complete.html` |
| Git Blob SHA     | `06a024d857213808e649b72ccd264d84cdd30e5c`                          |
| SHA-256          | `b1d4fa221af62f5074c285dc6008aa0460d5274b5ba6ae52ed0f7d3eb24fe2e7`  |
| Size             | `122,763 bytes`                                                     |

## 2. Locked Palette & Module Color Families

- **Dark Color Mosaic (Fresh-Install Default):** Canvas `#20231F`, Surface `#292E27`, Emphasized `#343D2D`, Nav `#252A24`, Soft `#303B2C`, Hairline `#40483D`, Ink `#F4F3E8`, Muted `#A8B0A1`, Subtle `#959E8D`.
- **Light Momentum Mosaic:** Canvas `#F8F7F2`, Surface `#FFFEFB`, Emphasized Hero `#E9CE8A`, Nav `#F2F1E9`, Soft `#F1F3E6`, Hairline `#E5E5DC`, Ink `#252923`, Muted `#5C6255` (AA-safe >=4.5:1 refinement over prototype `#777C70`), Subtle `#616759`.
- **Module Color Families:**
  - Today: `#FFE096` (on-tile ink `#302B22`)
  - To Do: `#C6DBFF` (on-tile ink `#1E2E4A`)
  - Habits: `#D1ED9A` (on-tile ink `#24331C`)
  - Focus: `#DED0FA` (on-tile ink `#2A223D`; dark stage `#2E2842`, light stage `#EFE9FC`)
  - Workout: `#FFC9AF` (on-tile ink `#463028`)
  - Nutrition: `#BCE9DB` (on-tile ink `#1D3831`)

## 3. Refero MCP Reference Decision Ledger

| Source App (Refero ID)                    | Screen ID              | Pattern                                                                                       | Adapt                                                                                | Do Not Copy                               | Target Module |
| :---------------------------------------- | :--------------------- | :-------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- | :---------------------------------------- | :------------ |
| Checker (`#210`)                          | `eedcd3dc`             | 2-col habit tiles with visual consistency matrix + unit count pill                            | Compact consistency indicators + unit-aware check-in button                          | White flat background, emoji icons        | Habits        |
| Atoms. (`#99`)                            | `c60deb64`, `10d787f1` | Circular quantitative progress ring + tactile check-in on dark backdrop                       | Smooth ring/segment progress + tactile check-in pop                                  | Single-habit carousel hiding other habits | Habits        |
| (Not Boring) Habits (`#177`)              | `821de76f`             | High-contrast dark list rows with crisp checkmarks                                            | Secondary right-rail Habit Details list & sheet                                      | Monochrome pure black                     | Habits        |
| FocusPomo (`#181`)                        | `877dd413`, `0ee34bed` | Oversized tabular-nums countdown + direct duration selector pill + Start CTA                  | Tabular countdown hierarchy, one-tap presets + custom duration                       | Cartoon tomato characters                 | Focus         |
| Endel (`#12`)                             | `102194a4`             | Atmospheric dark-stage kinetic geometric centerpiece + calm controls                          | Deep plum-charcoal Focus stage (`#2E2842`) with animated orbital dial                | Audio player chrome & paywalls            | Focus         |
| Train Fitness (`#211`)                    | `6c5ad841`, `78bb82f0` | Exercise card with top-left diagram, compact `Set/Prev/Weight/Reps/✓` grid, top live rest bar | Compact active set table, framed exercise diagram, live rest bar                     | Social feed, floating AI Suggest FAB      | Workout       |
| Dropset (`#203`)                          | `6c707f6d`             | Pill-styled numeric weight/reps inputs + anchored bottom rest strip                           | Fast thumb-friendly set inputs + docked rest timer controls                          | Pure black without warm accents           | Workout       |
| FoodNoms (`#48`)                          | `0ddf0a97`, `471d8ef8` | Vivid macro progress bars + grouped meal cards with inline `kcal/P/C/F` chips & per-meal `+`  | Mint calorie arc + color-coded macro bars + Meal Diary inline `P/C/F` chips          | Red-heavy warning palette & paywalls      | Nutrition     |
| ChatGPT (Web)                             | Refero Web Search      | Centered empty prompt, single rounded multiline composer, collapsible history sidebar         | Dedicated full-height chat page, collapsible sidebar, prefill-only starter pills     | Account upsells, Sora/GPTs chrome         | AI Assistant  |
| RAD Weather (`#306`) & Superlist (`#108`) | `811c2923`, `44c4ea31` | Match-system toggle + 2-column 4-swatch visual theme cards + grouped settings                 | Visual theme swatch cards (Mosaic Dark/Light + 12 adapted themes) + 6-group Settings | Dropdown-only theme picker                | Settings      |
