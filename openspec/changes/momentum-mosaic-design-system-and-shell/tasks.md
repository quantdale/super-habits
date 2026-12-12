# Tasks: Momentum Mosaic Design System and Persistent 9-Page Shell

## 1. Design System & Contrast

- [x] 1.1 Implement Momentum Mosaic Dark (`#20231F`/`#292E27`/`#343D2D`) and Light (`#F8F7F2`/`#FFFEFB`) tokens, 6 module color families, and dark fresh-install default in `core/theme/` and `ThemeProvider.tsx`.
- [x] 1.2 Verify `npm run validate:themes` passes 100% across all 14 themes with zero contrast failures.

## 2. Core UI Primitives, Motion & Geometric Artwork

- [x] 2.1 Rebuild `core/ui/` primitives and responsive `WorkspacePage`/`TwoColumnGrid`/`HeroPanel` layouts using unified `react-native-reanimated` v4 motion honoring `useReducedMotion()`.
- [x] 2.2 Build `core/ui/artwork/` geometric SVG kit, generate 3 Momentum Mosaic app icon candidates for owner selection, and delete `Sprout.tsx`, `sproutPoses.ts`, `decorativeMedia.*`, and 8 unused clipart WebPs.

## 3. Persistent 9-Page Shell & M1 Verification

- [x] 3.1 Implement 9-page `NavigationProvider` v2 with URL hash sync, scroll preservation, re-tap scroll-to-top, and `ActiveSessionProvider` + `ActiveSessionMiniBar`.
- [x] 3.2 Rewrite `app/index.tsx` and `core/shell/AppShell.tsx` preserving `NAV_ITEMS` parity (`journey-label-parity`), clean 6-tab mobile bar, 3-tier sidebar, and universal supporting-page header access.
- [ ] 3.3 Execute M1 intermediate visual gate (`320/390/1440px`, dark/light), green PR CI, exact-head Codex review, and merge to `main`.
