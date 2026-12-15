# Platform, persistence and service boundaries

[Review index and evidence key](proposal.md). **Store** is `reboot/store/useRebootData.ts`; **Shell** is `reboot/shell/RebootAppShell.tsx`. Conditional failure sequences are not claims of observed corruption. The retained assistant, ordinary file-import screen and cloud account controls are **not** exposed by the mounted shell.

## Navigation, access and device behavior

### S01 · High · Short desktop windows cover navigation — browser

At a 1262 × 624 inner viewport on the fresh local web export, the Passport label occupied x=71–137, y=500–518. A pointer click was blocked. `elementFromPoint` at (76,505) returned the footer containing Quick Add and Worlds; at 1280 × 620 the same overlap remained. Shell:147,313–321,421–577 switches to a non-scrolling rail based on width alone. Programmatic activation still reached Passport, and the streak pill is another route; this is real pointer obstruction, not a claim that the entire page is unreachable.

A separate narrow-screen geometry probe at 375 × 720 found the Tasks heading and subtitle boxes ending at x=386 while the document scroll width remained 375 (`reboot/screens/QuestBoardScreen.tsx:165–200`). The text container exceeded the viewport; this measurement alone does not prove truncation of individual glyphs.

### S02 · High · History and rendered destinations disagree — browser + trace

`core/providers/NavigationProvider.tsx:39–80,104–130,254–276` recognizes nine destinations and legacy aliases. Shell:113–138,183–201 has a second hash vocabulary and replaces history state with `null`; :279–303 falls through to Passport for everything except six named screens. A fresh `/#settings` load displayed Today with `#settings` still in the address bar. In a separate controlled popstate probe with `#settings`, the rendered heading was “Passport & Streaks” while the URL became `#today`. Neither path opened Settings. Assistant is subject to the same unhandled branch. An ordinary Back from Habits to Passport **did** work in the sampled session; this is not a blanket history failure.

### S03 · High · Control semantics are missing from the primary shell — browser + trace

The desktop web root had zero `[role=tab]` nodes. Shell:421–495,745–785 renders pressables, icon color and text but no role or selected-state announcement. The shared `reboot/components/TactileKit.tsx` button and chip renderers likewise supply no `accessibilityRole` or `accessibilityState`. Examples of icon-only actions without an explicit accessible name include the Quick Add close control (Shell:820), routine trash (`reboot/screens/EnergyArenaScreen.tsx:1398–1404`) and Focus reset (`FocusObservatoryScreen.tsx:493–500`). Some individual actions do have labels; those do not communicate the active navigation state. This affects assistive navigation independently of failing test selectors. No screen-reader walkthrough was performed.

### S04 · Medium · Active palette fails text contrast outside the passing test matrix — measurement

In `reboot/theme.ts:82–113` the Sunlit palette pairs `inkMuted` #888397 with `railBg` #FAF7F1. Shell:317,369–370 renders 11 px text at **3.42:1**. `reboot/screens/QuestBoardScreen.tsx:146–161,303–326` uses 11.5 px white active text on coral #DF563B (**3.80:1**) or green #2B9962 (**3.60:1**); inactive green on #E4F5EC is **3.18:1**. Ratios use linearized sRGB relative luminance and `(Lmax + .05)/(Lmin + .05)`, below 4.5:1 for normal text. `scripts/validate-theme-contrast.mjs:31,56–64,133` checked `core/theme/registry.ts`, not these world palettes. Its 266 passes do not cover these pairs.

### S05 · Medium · Motion and feedback preferences have different authority in the new UI — trace

Shell:205–217 runs a transition for every switch. `reboot/soundAndBurst.tsx:233–239,289–320` loops celebration motion, initializes sound on each mount and triggers native haptics before the sound guard. The reboot tree has no reduced-motion check or subscription to the saved reward feedback controls loaded in `features/gamification/GamificationProvider.tsx:87–94`. A previously muted user can encounter new effects; the world sound toggle itself resets after remount. On native, soundscape choices in `FocusObservatoryScreen.tsx:102–109,590–630` are selectable even though the engine immediately returns off web. This does not assume sound and vibration are the same preference.

### S06 · Medium · Platform fallbacks retain controls for experiences that cannot run — trace, known in part

`reboot/workout/studio3d/Exercise3DCanvas.tsx:112–130,336–362` and `reboot/components/monument3d/Monument3DCanvas.tsx:101–119,410` explicitly fall back on native or WebGL failure. `reboot/workout/ExerciseDemoStage.tsx:57–65,162–210,289–306` still offers speed, play/pause and angles; in fallback there is no animation or phase callback to respond. `reboot/nutrition/FoodAtlasCard.tsx:44` independently permits pantry art only on web. `docs/HANDOFF.md:36–38` acknowledges the media limitation; the additional gap is the interaction surface that still promises it. Native behavior was traced, not device-tested.

### S07 · Medium · Local preference failures can affect the entire root — conditional

`reboot/theme.ts:322–332` reads `window.localStorage` during provider initialization and writes it directly. Store:175–205 does the same for water, including side effects inside state updaters. Denied web storage can throw at access or a quota failure at write. These operations are outside the guarded SQLite boot path. Native hydration reads AsyncStorage but water writes suppress failures, while world selection has no native persistence branch at all. The effect ranges from a reverted preference after restart to a render failure before any studio opens. There is no claim that every private window denies storage.

### S08 · Medium · Recovery of underlying settings does not imply recovery of the visible workspace — trace, known scope decision

`core/backup/backupSettings.ts:544–564,653–716,736–760` captures the older theme slots, timer, nutrition and workout preferences. `reboot/theme.ts:303–353`, `reboot/progression/speciesPrefs.ts:11–12` and Store:175–205 use separate world, species, structure and date-keyed water storage. `FocusObservatoryScreen.tsx:64–69` starts at 25 minutes; `EnergyArenaScreen.tsx:182–190` starts rest at 60 seconds independently of restored settings. A successful snapshot restore therefore need not reproduce visible defaults or hydration. Device-local scope for species, structure and water was deliberate (`.agent/execplans/v2-consolidation-stabilization.md:75`); this is a continuity/disclosure gap, not a claim that excluded bytes failed checksum verification.

## PWA, performance and capacity

### S09 · High · Worker activation bypasses the advertised update decision — browser

`public/sw.js:9–14` describes a waiting worker, but install at :139–141 calls `skipWaiting()` immediately after precaching. Activation at :149–161 removes older shell caches and claims clients. `core/pwa/registerServiceWorker.ts:78–96` announces `waiting` and gates applied events on a user request. `core/ui/UpdateAvailableBanner.tsx:83–153` depends on that handshake. On an already controlled local page, changing served worker bytes through the existing `scripts/serve-e2e.js:106–148` variant facility and requesting an update produced **one controller change, no waiting worker and no Apply control**, with no user activation. Open JS can continue under a different worker/cache generation. This was a worker-byte test, not a two-build deployment or proof of data loss.

### S10 · Medium · Offline art and cache revisions do not cover the same files — browser + trace

`public/sw.js:43–49,119–136` warms explicit shell/index URLs and selected JS/CSS dependencies, not the pantry or all studio images. After opening Today and Workout on an isolated, controlled export the active cache contained 48 requests, **zero** `/media/foods/` URLs and only two JPGs. A first offline visit to another studio cannot depend on its illustrations being present. Separately, `reboot/nutrition/foodAtlas.ts:66` uses stable `/media/foods/<id>.webp` URLs; `scripts/pwa-shell-revision.mjs:62–95` hashes `assets` and selected roots, not `media`. A food-image-only replacement at the same URL can leave a previously cached image stale under the cache-first path (`public/sw.js:209–232`). The app shell itself can still work offline.

### S11 · Medium · A small mutation pays for the entire workspace — trace

Store:210–263 runs nine reads, including 90 days of completions, all tasks, two overlapping meal windows, and one additional `listExercises` per routine. A habit increment (:455–466) or a meal save (:662–684) invokes this same work. For 100 routines that is 109 top-level data calls per refresh before any helper-internal queries. Starter loops in `HabitGardenScreen.tsx:318–334` and `EnergyArenaScreen.tsx:1225–1231` repeat the refresh per item. Provider value replacement at Store:939–1048 also invalidates consumers unrelated to the mutation. This is measured as work amplification, not a latency benchmark.

### S12 · Medium · Rendering and sorting scale with retained history — trace

`features/todos/todos.data.ts:188–194` returns the full live table. `QuestBoardScreen.tsx:47–65,412` and `reboot/progression/livingWorlds.ts:1191–1215` partition all rows and sort completed history even to build today's monument. The Done filter maps every matching row. The same single Shell scroll view (:690–705) contains full habit and routine maps (`HabitGardenScreen.tsx:589–598`, `EnergyArenaScreen.tsx:1324`). Cost grows with historical work regardless of visible rows. This matters particularly after a large restore; no dropped-frame threshold was measured.

### S13 · Medium · Initial bundle and paused rendering carry ongoing 3D costs — measurement + trace

The credential-free Expo export produced a **5,014,528-byte** entry script (1,245,401 bytes with local Node gzip). Both `WebGLRenderer` and the exercise catalog string `Treadmill Run` were present in that entry, not separate studio bundles. See Shell imports and `reboot/workout/ExerciseDemoStage.tsx:7–9`. In `Exercise3DCanvas.tsx:246–293`, Pause stops advancing time but not RAF scheduling, pose evaluation, muscle updates or rendering even when the camera is still. Offscreen and hidden-document gates do exist (:299–319). The evidence establishes delivered bytes and repeated work, not how much of the bundle belongs to Three.js or a measured battery drain.

### S14 · Medium · Startup remains exposed to unbounded local work after database open — conditional

`core/providers/AppProviders.tsx:165–181` bounds `initializeDatabase()` and publishes `data-db-ready`. It then waits for hydration, metadata promotion, timer reconciliation, linked-action recovery and pruning (:209–261) before opening the `authBootstrapReady` gate (:287–289,678–680). The catches handle rejection, not a promise that never settles. A hung later local operation leaves the shell unavailable despite the ready marker and the earlier timeout. The seven-day replay cutoff limits age, not event count or elapsed time.

### S15 · Medium · Local-only mode retains and hydrates cloud intent history — trace

`core/sync/syncedMutation.ts:138–185` durably records recoverable writes, `syncPersistence.ts:208–216` coalesces by identity, and `AppProviders.tsx:209–217` hydrates even without a configured client. `core/auth/account.data.ts:365–373` explicitly notes that local-only builds never drain the outbox. `syncPersistence.ts:81–90` reads the whole table and `sync.engine.ts:186–214` rebuilds the in-memory queue. Each distinct meal, session or nested set can contribute another retained row, including delete intents. Repeated edits to one ID do **not** all accumulate. This is an offline capacity and boot cost, not a claim that the device transmits these rows.

### S16 · Medium · Portable export has a size ceiling but not a corresponding peak-memory bound — trace

`core/portable/portableExport.ts:67–95,144–183` reads all rows, constructs a canonicalized file, pretty-prints it, scans the serialized payload and allocates UTF-8 bytes before checking `PORTABLE_V1_MAX_BYTES` (100 MiB, `portable.types.ts:40`). `portableFormat.ts:145–195,214–255` also constructs checksum inputs and sorted arrays. A device can have several large representations live before learning the file is too big. A dataset above the limit produces no portable file; P01 makes that especially serious for emergency export. This is a resource-risk finding, not a reproduced out-of-memory crash.

### S25 · High · A failed snooze can consume its only delivery attempt — conditional, native

`features/habits/habitReminderActions.ts:185–218` and `core/notifications/todoReminderActions.ts:250–282` commit a claim before attempting native scheduling. `features/habits/notificationActions.data.ts:39–68,87–93` persists it separately. If scheduling rejects, both actions return `failed` rather than rejecting. `app/_layout.tsx:254–266` ignores that result, so `core/notifications/notificationResponseQueue.ts:11–14` also records successful dispatch. On a repeat delivery with no pending replacement the durable claim can produce `duplicate`, even though no snooze was scheduled. For tasks, cancellation of the base reminder can already have succeeded. The successful replay cases in `tests/integration/todoReminderSnooze.test.ts:105–159,289` do not establish recovery after this failure.

## Backup correctness, account state and retained automation

### S17 · High · A validated conversation bundle can restore fewer records than it contains — trace, optional import

`core/portable/portableFormat.ts:530–585` adds conversation IDs to a membership set without rejecting repeats, and checks no message-ID uniqueness. Two different messages with one ID and a valid parent can pass this structural check and have a consistent payload checksum. `core/db/client.ts:1115–1133` makes IDs primary keys. `core/portable/portableImport.ts:414–435` uses `INSERT OR IGNORE`, never checks affected rows, and :537–541 reports restored counts for snapshot entities, not messages. One duplicate is silently dropped. This concerns a self-consistent duplicate-bearing bundle, not a claim that ordinary SQLite export creates duplicate primary keys.

### S18 · High · Conversation-only destinations are considered empty for file import — trace, optional import

`core/auth/account.types.ts:4–30` includes reward tables but neither assistant table. `account.data.ts:341–396` derives counts from this list. `core/backup/backupRestore.ts:514–555` and `core/portable/portableImport.ts:328–345` use those counts for emptiness. Assistant history writes in `features/assistant/assistantHistory.data.ts:25–36,78–100` add no sync intent. A destination with only that history and no blocking outbox can qualify. Importing a file with conversations therefore combines histories; an overlapping conversation ID can retain an existing title while accepting new messages. This conflicts with the no-merge disclosure in `features/settings/SettingsPortableSection.tsx:289`. Local-only AI history is deliberately excluded from cloud backup; that does not resolve the portable overlap.

### S19 · High · The UI can report untouched data after a committed restore — conditional, cloud

`core/providers/AppProviders.tsx:571–589` awaits restore **and then** a new preview in one try block; any exception yields “Restore failed. Your local data was left unchanged.” The transaction can already be committed when the preview read rejects. `core/backup/backupRestore.ts:1051–1071` also awaits settings reconciliation after commit; `backupSettings.ts:833–835` reads the database and pending state before its catch. Likewise portable import awaits post-commit work and reads the owner outside the backfill catch (`portableImport.ts:508–535`). Rejection at these boundaries does not undo committed rows. A second attempt can find the destination unexpectedly nonempty.

### S20 · High · A double read failure can break sync revision ordering — conditional, outbox

`core/sync/sync.engine.ts:186–206` recovers the maximum durable revision after a failed hydrate, but if that secondary read fails too, the fallback is zero. `AppProviders.tsx:214–217` logs the exception and sets hydrated anyway. New revisions increment the in-memory floor (`sync.engine.ts:290–292`). For a pending row at revision 100 and a recovered floor of zero, the next same-key write at revision 1 cannot replace it (`syncPersistence.ts:208–216`, conditional upsert). The helper does not check whether the upsert changed a row; exact revision removal at :138–142 cannot clear 100 using 1. This requires failures of **both** reads followed by recovered write access. A failed hydrate with successful floor recovery is a distinct, protected case.

### S21 · Medium · Failed native sharing can leave a complete export in cache — trace

`core/portable/portableFileIo.ts:53–70` writes the JSON before checking whether sharing is available. The unavailable branch throws; rejection from `shareAsync` also exits before the later deletion attempt. A failed handoff can therefore leave a readable backup in the application cache until external cleanup. Conversely `features/settings/SettingsPortableSection.tsx:138–148` records export freshness after a share/download request, without verifying that a separate recoverable copy exists. This is a retention and assurance gap, not evidence of third-party access.

### S22 · Medium · Linked effects can remain unresolved without a visible management path — trace, known policy

`core/linked-actions/linkedActions.recovery.ts:19–53,81–97,151–185` deliberately limits replay to seven days. The query in `linkedActions.data.ts:586–616` excludes older events. A crash after a source commit followed by an eight-day absence can leave an effect unapplied even when its rule is still active. `AppProviders.tsx:246–261` logs failed attempts; the current Shell has no linked-action history or rule editor. Existing rules can still run (e.g. `features/habits/habits.data.ts:265–313`). The issue is visibility and control over retained automation, not an assertion that old events necessarily ought to replay.

### S23 · Medium · Bounded assistant context still reads unbounded history — trace, retained BYOM path

`features/assistant/assistantRuntime.ts:336–370,431–451` trims prior messages only after `assistantHistory.data.ts:52–57` has selected the full ordered conversation including `cards_json`. `AssistantSurface.tsx:128,156,299` also reloads history. `aiTransport.ts:15–20,210–219` has time, turn and context limits but buffers the full provider response via `response.text()` before interpreting it. Long chats and large responses can require far more local memory than the 12-message/8,192-byte historical context suggests. This is not a claim that every stored message is sent to the provider.

### S24 · Medium · Existing assistant data outlives the management surface — trace, upgrades

`features/assistant/aiProfiles.ts:14–26,119–127,182–195` supports remembered browser keys and explicit clearing. Conversations are retained in schema 29; delete and clear-all operations remain in `assistantHistory.data.ts:142–156`. Neither the settings nor assistant screen is rendered from Shell:279–303. An upgraded browser can retain its remembered profile and history while losing the in-app means to inspect, remove or selectively export them. No real profile, credentials or local user database were inspected; this does not assert an active provider connection.
