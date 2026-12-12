# Proposal: Momentum Mosaic Design System and Persistent 9-Page Shell

## Why

The prior Brilliant/Duolingo visual pass delivered functional correctness but was rated 2/10 visually by the owner (sterile white wireframe, cartoon Sprout mascot, narrow single-column desktop stretch, cramped 7-item mobile pill bar, and modal-trapped supporting pages). This change establishes the approved Momentum Mosaic design system, no-mascot geometric artwork kit, and persistent 9-page OPFS-safe navigation shell.

## What Changes

- **New Capabilities**:
  - `momentum-mosaic-design-system`: Dark Color Mosaic (`#20231F`/`#292E27`/`#343D2D`, fresh-install default) and Light Momentum Mosaic (`#F8F7F2`/`#FFFEFB`) semantic tokens, 6 module color families, AA contrast validation, unified Reanimated v4 motion, and code-native geometric artwork kit (`core/ui/artwork/`).
  - `momentum-mosaic-persistent-shell`: Persistent 9-page OPFS-safe shell (6 core modules + dedicated Momentum, AI Assistant, Settings pages), 6-tab mobile bottom bar, 3-tier adaptive desktop sidebar, URL hash sync with browser Back/Forward, per-page scroll restoration + re-tap scroll-to-top, universal supporting-page discoverability, and canonical `ActiveSessionMiniBar` for Focus and Workout.
- **Modified Capabilities**:
  - **BREAKING** Supersedes Brilliant/Duolingo v2 visual chrome, Sprout mascot (`Sprout.tsx`), 8 unused clipart WebPs, 7-item mobile FAB pill bar, and modal/drawer wrappers for Settings, Momentum, and AI Assistant.

## Impact

- Rebuilds `core/theme/`, `constants/sectionColors.ts`, `core/ui/`, `core/providers/NavigationProvider.tsx`, `core/providers/ActiveSessionProvider.tsx`, `core/shell/`, and `app/index.tsx`.
- Preserves SQLite v29, Portable Backup v3 / Scope 11, all 14 `ThemeId`s, `journey-label-parity`, and OPFS single-tab DB lock safety.
