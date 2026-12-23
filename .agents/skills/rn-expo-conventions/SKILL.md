---
name: rn-expo-conventions
description: React Native and Expo conventions for SuperHabits. Use when writing UI, screens, navigation, styling, or platform-specific code.
---

# REACT NATIVE + EXPO CONVENTIONS — SuperHabits

Apply this when writing any UI, navigation, or platform-specific code.

## Routing (single-page — expo-router v55)

- Single-page experience: `app/` contains only `_layout.tsx` and `index.tsx`. There are no `app/(tabs)/`, `app/settings.tsx`, or `app/command.tsx` routes.
- Root layout (`app/_layout.tsx`): wraps the tree in `AppProviders`, `GamificationProvider`, `NavigationProvider`, and `ActiveSessionProvider`, loads Nunito fonts (`@expo-google-fonts/nunito`), and mounts global hosts (`InAppNoticeBanner`, `UpdateAvailableBanner`, `ConnectivityIndicator`, `NotificationResponseHost`, `TodoReminderHost`).
- Entry (`app/index.tsx`): mounts the V2 Living Sanctuary shell (`reboot/shell/RebootAppShell.tsx`) wrapped in `RebootThemeProvider`, `RebootFXProvider`, `RebootDataProvider`, and `RebootSessionProvider`.
- Navigation between studios: use `NavigationContext.activeDestination` / `setActiveDestination` (or `activeSection` / `setActiveSection` for core studios) from `core/providers/navigationContext.ts` — do not use expo-router's `<Link>` or `router.push()` for studio switching.
- Studio rail and dock items are defined in `reboot/shell/navItems.ts` (`STUDIO_NAV_ITEMS`).
- Settings (`features/settings/SettingsScreen.tsx`) is a full-screen **modal** rendered inside `RebootAppShell.tsx` (opened via `NavigationProvider.openSettings` or `#settings`), not a route.

## Styling conventions (two intentional layers)

- **`reboot/` screens, shell, and tactile kit (`reboot/theme.ts`):** use `useWorldTheme()` (`WORLD_PALETTES`, `DISPLAY_FONT`, `SANS_FONT`, `MONO_FONT`) with React Native inline style objects / `StyleSheet.create` and `reboot/components/TactileKit.tsx`.
- **`features/settings/` and `core/ui/`:** use NativeWind v4 (`className` with Tailwind v3 utilities, `global.css`, `tailwind.config.js`) together with Pop design tokens (`useAppTheme()` from `core/providers/themeContext.ts` and `core/theme/designTokens.ts`).

## React Native specifics

- List rendering: prefer `@shopify/flash-list` (FlashList v2 — `estimatedItemSize` is not required in TypeScript props) over `FlatList` for large virtualized lists.
- Animations & motion: use `react-native-reanimated` (or platform-safe `Animated` with `useNativeDriver: Platform.OS !== 'web'` in `reboot/`) and always honor reduced motion (`useRebootFX().reduceMotion` / accessibility preferences).
- SVG: use `react-native-svg` components (never raw HTML `<svg>`).
- Safe area: use `<Screen>` from `core/ui/Screen.tsx` in Settings/core UI; `RebootAppShell` handles shell padding on desktop and mobile.
- Keyboard avoiding: use `KeyboardAvoidingView` where input forms need it.

## Platform detection

- `Platform.OS === 'web' | 'ios' | 'android'`
- Service worker registration only on web (`core/pwa/registerServiceWorker.ts`)
- Local notifications only on `ios` / `android` (not web)

## State management

- Local UI state: `useState`
- Shared studio data & live sessions: `RebootDataProvider` (`reboot/store/useRebootData.ts`) and `RebootSessionProvider` (`reboot/store/useRebootSession.ts`)
- Persistent state: SQLite via `features/*/*.data.ts`
- Global navigation: `NavigationContext` (`core/providers/NavigationProvider.tsx`)
- `zustand` and `@tanstack/react-query` are NOT installed — do not add them without discussion.
- Refresh pattern: reload authoritative SQLite state after mutations (`useRebootData().refreshAll()` or targeted reload); `useActiveForegroundRefresh` / `useForegroundRefresh` (`lib/useForegroundRefresh.ts`) handle foreground/visibility refreshes.

## Notifications (`lib/notifications.ts`)

- Built on `expo-notifications` (`lib/expoNotifications.ts` wrapper)
- Request permissions before scheduling
- Native-only (`ios` / `android`; guard against web)
- Used for habit reminders, todo reminders, workout reminders, and Focus timer completion alerts

## AppProviders (`core/providers/AppProviders.tsx`)

Bootstrap runs in this order on mount:

1. `GestureHandlerRootView` wraps the app tree (plus `ThemeProvider`, `PomodoroCommandBridgeProvider`, `InAppNoticeProvider`, `DayRolloverProvider`, `AppBootstrapStateContext`).
2. Service worker registration (web only).
3. Cross-tab DB writer ownership claim (`acquirePageDbOwnership` on web).
4. `initializeDatabase()` (bounded with `withLocalDbTimeout`; sets `document.documentElement.dataset.dbReady = 'true'` on web).
5. `syncEngine.hydrate()` (local durable outbox hydration before any revision allocation or remote work).
6. Post-hydrate local recovery stages: legacy Pomodoro session metadata promotion (`migrateLegacySessionMeta`), boot-time Focus active-timer reconciliation (`reconcilePomodoroActiveTimerAtBoot`), and pending linked-action recovery + history pruning.
7. `accountCoordinator.bootstrap()` and `accountCoordinator.refresh()` (bounded with `withRemoteTimeout`).
8. `getRestorePreview()`, `runBackupMaintenance({ skipFlush: true })`, and `applyPendingThemeApplication()`.

**Cloud / remote gate (`lib/cloudAccount.ts` & `lib/supabase.ts`):**

- `isRemoteEnabled()` **defaults to `false`** (local-only build) unless **`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED=1`** (or `true`/`yes`/`on`) is set at build time.
- When `isRemoteEnabled()` is `false`, `lib/supabase.ts` constructs NO Supabase client (`supabase === null`), and `AppProviders` does not start the remote flush loop.
- When `isRemoteEnabled()` is `true` and `supabase` is configured, a separate effect registers `syncEngine.flush()` on a 30s interval (respecting backoff), on web `visibilitychange` (`hidden`), and on NetInfo reconnect.

Do NOT call `*.data.ts` functions before `AppProviders` initializes.

## TypeScript

- Strict mode enabled (`tsconfig.json`)
- Path alias: `@/` maps to repository root
- All DB entity types live in `core/db/types.ts`
- No `any` types — use `unknown` and narrow, or define explicit types

## Metro / build config

- `metro.config.js`: `.wasm` asset support + COOP (`same-origin`) / COEP (`require-corp`) headers aligned with `app.json` for `crossOriginIsolated` on web
- `vercel.json`: static web PWA deploy (`npm run build:web` → `dist/`), COOP/COEP headers, SPA rewrite to `/index.html`
- `babel.config.js`: `babel-preset-expo` + `nativewind/babel` + `react-native-reanimated/plugin` (**reanimated plugin must stay last**)

## Known unmounted legacy code

- Non-Settings `features/*/*Screen.tsx` files (`OverviewScreen`, `TodosScreen`, `HabitsScreen`, `PomodoroScreen`, `WorkoutScreen`, `RoutineDetailScreen`, `WorkoutSessionScreen`, `CaloriesScreen`, `AchievementsScreen`) are unmounted legacy screens superseded by `reboot/screens/*`.
- `lib/cloudAccount.ts` / `lib/supabase.ts`: shipped builds are local-only (`EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` unset → `isRemoteEnabled() === false`); cloud backup/account code stays intact behind that opt-in build flag.

## MCP tools (development workflow)

| Server     | Package                  | Key tools                                                                             | Used for                        |
| ---------- | ------------------------ | ------------------------------------------------------------------------------------- | ------------------------------- |
| playwright | `@playwright/mcp@latest` | browser_navigate, browser_evaluate, browser_take_screenshot, browser_console_messages | Web inspection, pre-PR checks   |
| lighthouse | `lighthouse-mcp`         | Lighthouse audit tools                                                                | Performance, PWA, accessibility |
| fetch      | mcp-server-fetch (uvx)   | fetch                                                                                 | HTTP header verification        |

Use **/pre-pr** for browser-based checks. Use **/audit-performance** for Lighthouse scores.
