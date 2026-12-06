# Agent B findings — Backup, portable export/import, settings

Repo `D:\Documents\tryPython\superhabits`, main @ `6b85786b`. Read-only static audit; nothing was run.

## Coverage

- Read fully:
  - `core/portable/*`: `portable.types.ts`, `portableExport.ts`, `portableFormat.ts`, `portableImport.ts`, `portableFileIo.ts`, `portableExportHistory.ts`.
  - `core/backup/*`: `backup.types.ts`, `backupSettings.ts`, `backupValidators.ts`, `backupBackfill.ts`, `backupCheckpoint.ts`, `backupRewards.ts`, `rewardRestoreSignal.ts`, `backupProjection.ts`, `generations/generationFormat.ts`, `generations/requestBudget.ts`.
  - `features/settings/*`: `SettingsPortableSection.tsx`, `SettingsLocalOnlyBackupSection.tsx`, `settingsLocalOnly.ts`, `settingsRemoteUnavailable.ts`, `settingsRestorePreview.ts`, `settingsShared.ts`.
  - `features/shared/*`: `activityTypes.ts`, `associations.ts`, `githubHeatmap.domain.ts`.
  - Outside scope, read to trace the paths: `lib/cloudAccount.ts`, `lib/supabase.ts`, `lib/id.ts`, `lib/importOrigin.ts`; `core/auth/account.data.ts` (`inspectLocalAccountDataState`); `core/sync/syncedMutation.ts` (settings enqueue and owner resolution); `core/sync/syncPersistence.ts` (outbox save/remove); `core/sync/sync.engine.ts` (`hydrate`, `prepare`, removal); `core/providers/ThemeProvider.tsx` (setMode/setTheme); `core/db/sqliteWriter.ts` (transaction scope); `e2e/portable-backup.spec.ts`.
- Skimmed (how):
  - `features/settings/SettingsScreen.tsx`: section order, the cloud/local-only branch, the restore-preview call, the outbox poll.
  - `SettingsNotificationsSection.tsx`: lines 1–240.
  - `core/backup/backupRestore.ts`: function outline, `isDeviceEmptyForRestore`, settings-version handling.
  - `generations/capture.ts`, `conflict.ts`, `generationProtocol.ts`, `legacyProvenance.ts`, `legacySnapshot.ts`, `backupConflictResolution.ts`: function outline only.
  - `core/sync/restore.coordinator.ts` lines 340–678 (interplay only); `core/providers/AppProviders.tsx` lines 280–620.
  - `features/gamification/gamification.domain.ts` (award source keys) and `gamification.data.ts` (reconcile).
  - `features/overview/FirstRunOnboardingCard.tsx`.
  - Test names and assertions in `tests/integration/portable*.test.ts` and `e2e/local-only-mode.spec.ts`.
  - Docs: `docs/testing/known-gaps.md`, `docs/HANDOFF.md`, `docs/audit/*.md` (grep for "portable"; file list reviewed), `docs/release/privacy-policy.md` §8.
- Not read (why):
  - `features/settings/SettingsBackupSection.tsx`, `SettingsDeveloper*`, `SettingsCommand*`, `SettingsPomodoro*`, `SettingsCalories*`, `SettingsAppearance*`, `SettingsSharedUi*` in full. They are cloud-only (not rendered in T1) or simple form sections; time went to the T1 recovery path.
  - The bodies of `generations/capture.ts` and `backupRestore.ts`. They are T3 surfaces; effort was kept proportional.
  - `features/shared/GitHubHeatmap.tsx` (presentational).

## Findings

### B-01 — Any settings change makes portable import permanently unavailable on an otherwise empty device

- Category: correctness / data-integrity (recovery)
- Severity: **High** · Target: T1, T2 (latent T3: it changes nothing while cloud is flushing)
- Verification: STATIC-CONFIRMED · Confidence: high
- Location:
  - `core/sync/syncedMutation.ts:221-239` (`enqueueBackupSettingsRecord`), `:261-288` (`persistSettingsOutboxInTransaction`), `:315-345` (`runRecoverableSettingsMutation`)
  - `core/providers/ThemeProvider.tsx:107-139`
  - `core/auth/account.data.ts:355-377`
  - `core/backup/backupRestore.ts:508-517`
  - `features/settings/SettingsPortableSection.tsx:60,306-307`
- Evidence (the trace):
  1. Changing a setting writes an outbox row. Callers:
     - `ThemeProvider.setMode`/`setTheme` call `void enqueueBackupSettingsRecord()`.
     - Pomodoro presets: `pomodoro.data` `writePomodoroPresetsState`.
     - Reminder prefs: `SettingsNotificationsSection`.
     - These also go through `runRecoverableSettingsMutation`: calorie goal and macro targets (`calories.data.ts:97,870`), pomodoro defaults (`pomodoro.data.ts:184`), workout prefs (`workout.data.ts:2419,3227`).
  2. `persistSettingsOutboxInTransaction` always ends in `upsertSyncOutboxRecord(transactionDb, prepared, …)`. In local-only builds `getSupabaseSessionUserId()` returns `null` (`lib/supabase.ts:276-279`), so the row is written with `ownerUserId` omitted, i.e. unowned.
  3. The row is never removed:
     - Outbox rows are deleted only by `persistRemoval` after a successful `adapter.push` (`sync.engine.ts:382-402`), or by `saveOutbox` (not used while `upsertOutbox` exists).
     - With no client, `SupabaseSyncAdapter.push` throws "Supabase is not configured; keeping the outbox intact" (`core/sync/supabase.adapter.ts:443-452`), so the rows are kept.
     - The only flush callers are the AppProviders loop, which since #321 returns early on `!supabase` (`AppProviders.tsx:490`), and `backupCheckpoint.ts:232,380`, which are owner-gated and would throw anyway.
     - No other `DELETE FROM sync_outbox` exists.
     - The known-gaps line 292 ("a flush with `supabase` null … would drop the records") describes the historical pre-fix behaviour, which is now superseded.
  4. `inspectLocalAccountDataState` counts `SELECT COUNT(*) FROM sync_outbox`, and `isDeviceEmptyForRestore` requires `pendingOutboxCount === 0 && unownedOutboxCount === 0`.
  5. `SettingsPortableSection` disables Import and shows "This device contains local data, so portable import is paused here."
- Repro (static): fresh profile → Settings → Appearance → tap **Dark** → Portable data shows "Import is available only on an empty device", although every user table holds 0 rows. Appearance is the first Settings section, above Portable data. Changing a timer, calorie goal or reminder default does the same.
- No test covers this:
  - The e2e test "applies imported theme" changes the theme on the source device, then calls `clearDatabase` before the import.
  - `e2e/local-only-mode.spec.ts` never attempts an import.
  - The integration tests import onto a pristine database.
- Current behaviour: one cosmetic or preference change permanently blocks the only recovery path in T1. The only way out is browser "clear site data" or reinstalling the app, which is not documented (see B-02).
- Expected behaviour: a device with no user rows and only a stale synthetic settings intent can still import a backup, and the imported settings replace the local ones.
- Root cause: the emptiness predicate was built for cloud restore, where the outbox drains. In local-only mode the synthetic `user_backup_settings` record is a permanent, owner-less row that the predicate treats as unsynced user data.
- Consequence: any T1 user who adjusted a preference before needing to restore (for example, they lost their data, opened the fresh install, picked a theme, then imported) cannot restore. Native (T2) behaves the same way.
- Proposed resolution (the predicate is shared by portable import, Restore V2 `backupRestore.ts:572,904` and the coordinator `restore.coordinator.ts:407,623`, so the change must say which side moves):
  - **Preferred: portable-only.** Add `isDeviceEmptyForPortableImport(local)`, which ignores outbox rows whose `entity = 'user_backup_settings'` (settings are fully replaced by the import). This needs a per-entity outbox count from `inspectLocalAccountDataState`. Use it in `preparePortableImport` (`portableImport.ts:182`), the in-transaction re-check (`:323`) and `SettingsPortableSection:60`. In `confirmPortableImport`, delete that outbox row inside the transaction.
    - This is safe: the import already sets `backupDirty='1'`, and backfill recaptures settings once an owner exists.
  - Alternative: skip writing the settings outbox row when `!isSupabaseConfigured()`. This is weaker. It does not fix devices that already hold the row, and T3 relies on the dirty marker plus backfill anyway.
  - Leave the cloud Restore V2 predicate unchanged unless agent A agrees.
- Acceptance criteria:
  - On a fresh local-only profile, changing the theme mode, theme slot, pomodoro defaults, calorie goal or reminder prefs leaves Import enabled.
  - Importing then applies the file's settings and leaves zero `user_backup_settings` rows in the outbox when there is no owner.
  - A device with any entity row, active or tombstoned, stays blocked (D10 unchanged).
- Required tests:
  - Integration: `enqueueBackupSettingsRecord()` on an empty DB, then `preparePortableImport` returns `ready` and `confirmPortableImport` returns `restored`. Also assert the outbox contents afterwards.
  - E2E (local-only build): click Dark, then import an exported file, and it succeeds.
  - Regression: a tombstoned todo still blocks the import.
- Effort: S–M · Related: D10 (known-gaps, still accurate for entity rows), #308, #321, B-02

### B-02 — Import works only on an empty device, and there is no guidance or in-app route to get one

- Category: ux / reliability (recovery)
- Severity: **Medium** · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `features/settings/SettingsPortableSection.tsx:247-248,306-307`; `SettingsLocalOnlyBackupSection.tsx` ("Import restores it on an empty device only"); `features/overview/FirstRunOnboardingCard.tsx` (creates habits and todos on first run)
- Evidence:
  - The D10 contract treats tombstones as data, and B-01 adds outbox rows to that. As a result, any first interaction makes the device permanently non-empty, including a starter habit from the onboarding card. Deleting the item afterwards does not help.
  - The blocked copy says only that import "is paused here". Nothing tells the user how to reach an empty device (browser "clear site data" / reinstall), and nothing warns that this destroys local data.
  - Onboarding does not suggest "Have a backup? Import it first."
- Current behaviour: a returning user who starts using a fresh install before importing has no in-app way forward.
- Expected behaviour: the user at least understands the contract and the manual way out.
- Root cause: the contract is deliberate (D10, and replace-import is NOT APPROVED in HANDOFF). The UX around it was never built.
- Consequence: recovery fails, or the user loses whatever they entered on the new install when clearing site data, with no guidance.
- Proposed resolution:
  - Low-risk, no owner decision needed:
    - Blocked-state copy that explains the contract and the manual steps (web: clear site data for this site; native: reinstall), warning that local data is erased.
    - An "Already have a backup? Import it before adding anything" link on the first-run onboarding card, going to Settings → Portable data.
  - **Owner decisions (not recommended as a given):** an explicit "Erase all local data" action, or the proposed replace-with-backup import (HANDOFF: NOT APPROVED).
- Acceptance criteria:
  - The blocked state names the way out and its consequence.
  - Onboarding offers the import path before the first write.
- Required tests:
  - E2E: assert the blocked copy text.
  - E2E: the onboarding link opens Portable data.
- Effort: S (copy) · Related: D10, HANDOFF "NOT APPROVED", B-01

### B-03 — Export never checks that its own file can be imported

- Category: data-integrity / testing
- Severity: **Medium** · Target: T1, T2
- Verification: INFERENCE (no current mismatch found) · Confidence: medium
- Location: `core/portable/portableExport.ts:127-145` (`exportPortableBackup`); validator `core/portable/portableFormat.ts` (`validatePortableBackupFile`)
- Evidence:
  - The export captures rows, builds the envelope, runs `JSON.stringify(file, null, 2)` and applies the size gate. It never runs `validatePortableBackupFile` on the result.
  - The validator is strict: unknown columns, string caps, ID regex, enum sets, reward constants, and graph checks.
  - Writer/validator drift has shipped several times before:
    - REPOSITORY_REMEDIATION A06 ("valid backups could not be restored": a 1,000-character fallback against 4,000-character reflections).
    - WORKOUT_TEXT_RECOVERY_2026-11-16.
    - Tests added after the fact: `habitPortableIdentityLimits`, `portableSavedMealCaseFold`, `workoutPortableTextLimits`.
  - Spot checks found no live mismatch today. `createId`'s alphabet matches `ID_PATTERN`, `builtin_*` catalog ids are handled at `backupValidators.ts:1131`, and the writer caps are at or below the validator caps.
- Current behaviour: a drifted writer produces a file that downloads as "Backup exported", but the problem is found only at restore time, when the original data may be gone.
- Expected behaviour: an export that its own app version would reject is not reported as a success.
- Root cause: writing and validating are separate code paths with no round-trip check at the point of export.
- Consequence: silent loss of backups for the only T1 recovery path.
- Proposed resolution:
  - After building `file`, run `validatePortableBackupFile(JSON.parse(json))`, or validate the in-memory object.
  - On failure, return a new `invalid_export` status with the diagnostics, and do not record the export date (B-06).
  - Cost: about one extra validation pass (see B-12).
- Acceptance criteria: an export whose rows fail the validator returns an error and records no export date.
- Required tests:
  - Integration: seed a row that passes the writer but fails a deliberately tightened validator stub. The export is refused.
  - The existing round-trip tests stay green.
- Effort: S · Related: A06, B-06, B-12

### B-04 — Reward-ledger validation depends on live game constants

- Category: maintainability / data-integrity
- Severity: **Medium** · Target: T1, T2 (latent: it breaks on the next balance change)
- Verification: STATIC-CONFIRMED (coupling) · Confidence: high
- Location: `core/backup/backupValidators.ts:950-1005` (`isRewardEvent`, `isActionXp`, `REWARD_QUEST_IDS`, `REWARD_BADGE_FAMILIES`)
- Evidence:
  - What must match current values:
    - The XP of each event must equal `Math.round(XP_AWARDS[kind] * multiplier)` for the current `STREAK_MULTIPLIER_STEPS`.
    - Milestone XP must equal the current `streakMilestoneXp(day)`.
    - Quest ids must be in the current `DAILY_QUEST_POOL`, and badge families in the current `BADGE_FAMILY_DEFINITIONS`.
  - These constants are unchanged since `67651ea8` (2026-09-12), so nothing is broken today.
  - The validator already carries one legacy carve-out: the todo bare-id key from #143.
- Current behaviour: retuning XP, removing a quest or renaming a badge family makes every earlier backup fail as a whole ("did not pass validation"), feature rows included.
- Expected behaviour: historical ledgers stay importable after balance changes.
- Root cause: the validator checks values against the live game design instead of a frozen, per-scope schema.
- Consequence: a routine gamification tweak would silently invalidate every T1 user's backups.
- Proposed resolution, either:
  - Freeze the constant tables per `backupScopeVersion` in `backup.types.ts`, the same way column sets are frozen, and validate against the frozen table of the file's scope.
  - Or validate the shape only (integer XP between 0 and a bound, a non-empty source key, a known kind) and let the import keep unknown quest ids as inert rows.
  - Add a lint or test guard that fails when a reward constant changes without a scope bump.
- Acceptance criteria: changing `XP_AWARDS` in a test does not break the import of a fixture exported under the old values.
- Required tests: a unit test with a frozen scope-10 fixture plus a mutated constant; the import still validates.
- Effort: M · Related: #143 legacy-key carve-out

### B-05 — Rejected imports are hard to act on: diagnostics are discarded and some hand edits crash the validator

- Category: ux / reliability
- Severity: Low · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `core/portable/portableImport.ts:254-260`; `features/settings/SettingsPortableSection.tsx:124-140`; `core/backup/backupValidators.ts:755-795`
- Evidence:
  - (a) A rejection returns `diagnostics: validation.errors`, but the UI shows only "This file did not pass validation and was not imported." No entity, row or field is shown, and nothing is logged.
  - (b) For a `linked_action_rules` row, `LINKED_ACTION_SOURCE_ENTITY_TYPES_BY_FEATURE[row.source_feature]?.includes(...)` runs even after `enumRule('source_feature')` has failed. With `source_feature: "constructor"`, `"toString"` or `"__proto__"`, the lookup returns an inherited non-array, so `.includes` is not a function and a TypeError is thrown. `target_feature` behaves the same way.
    - The `catch` in `runImportPreparation` shows the raw engine message (for example "….includes is not a function").
    - The checksum is unkeyed (`lib/checksum.ts` SHA-256, no secret), so a hand editor can recompute it. The validators are the only gate against edited files.
    - The failure is safe: nothing is written.
- Current behaviour: no way to self-diagnose, and occasionally an engine error string.
- Expected behaviour: a short, readable reason (first error plus count), and full details in a "Show details" disclosure.
- Root cause: a plain-object lookup with untrusted keys, and no UI for diagnostics.
- Consequence: support burden; users cannot tell a truncated file from a version or drift problem.
- Proposed resolution:
  - Use `Object.hasOwn(map, key) ? map[key] : undefined` in the entity-type rules, or skip dependent rules when the enum rule failed.
  - Render up to N diagnostics under a disclosure in `SettingsPortableSection`.
- Acceptance criteria: `source_feature: "constructor"` yields a normal "is invalid" error, and the UI shows the first diagnostic.
- Required tests: a unit test on `validateBackupRow` with prototype-named enum values (no throw); e2e that a corrupt file shows its detail.
- Effort: S · Related: —

### B-06 — The backup-age hint counts unconfirmed exports, and never-exported users are never prompted

- Category: ux / reliability
- Severity: **Medium** · Target: T1, T2
- Verification: STATIC-CONFIRMED (logic); delivery semantics are NEEDS-RUNTIME · Confidence: medium
- Location: `features/settings/SettingsPortableSection.tsx:79,98-107`; `core/portable/portableExportHistory.ts:13-66`; `core/portable/portableFileIo.ts:41,50-67`
- Evidence:
  - `recordPortableExport(nowIso())` runs as soon as `savePortableFileOnWeb`/`savePortableFileNative` returns.
    - Web: the anchor click returns at once whether the download is saved, blocked or cancelled.
    - Native: `Sharing.shareAsync` resolves when the sheet is dismissed, including when nothing was shared.
  - "Backup exported" is then shown and the 14-day clock restarts.
  - `describeLastPortableExport(null)` produces no hint at all, and nothing outside Settings reads it. A user who has never exported is never reminded, although under T1 this is their only backup.
- Current behaviour: the hint can show a fresh backup that does not exist, and a never-exported user sees no hint.
- Expected behaviour: "never exported" is shown as a state of its own, and the copy does not claim delivery.
- Root cause: #314 recorded the timestamp at the "file handed to the OS" boundary, and treated null as "nothing to show".
- Consequence: false confidence in a backup that does not exist.
- What is sound:
  - The 14-day threshold uses local calendar days (`portableExportHistory.ts:57-66`).
  - The UTC `…Z` filename is a recorded decision (HANDOFF; openspec `2026-09-14-add-portable-data-export-import-v1/design.md:46`). Not a defect.
- Proposed resolution:
  - Show "No backup exported yet" in Portable data when the value is null.
  - Change the copy to "Backup file created; save it somewhere safe".
  - Optionally add a low-key Overview reminder when there is no export or it is stale. Whether to show anything outside Settings is the owner's product call.
- Acceptance criteria: a never-exported profile shows the "never" state, and the success copy does not claim the file was saved.
- Required tests: a unit test of `describeLastPortableExport(null)` → never-state; e2e on a fresh profile.
- Effort: S · Related: #314

### B-07 — Exports include the full content of deleted items, and the privacy draft does not say so

- Category: privacy
- Severity: **Medium** · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `core/portable/portableExport.ts` (`SELECT * FROM ${entity}` with no `deleted_at` filter); `docs/release/privacy-policy.md` §8
- Evidence:
  - Soft-deleted rows keep their title, notes and food names, and they are exported and re-imported as tombstones.
  - The privacy draft discloses remote-backup retention, but not that deleted items stay in local storage and in any backup file the user shares.
- Current behaviour: a user who deletes a sensitive note and then shares a backup still shares the note.
- Expected behaviour: either disclose this, or remove content from tombstones.
- Root cause: tombstones are needed for D10 and the graph checks (tombstoned parents are allowed), so whole rows are kept.
- Consequence: unexpected disclosure; a GDPR erasure question for T2 store review.
- Proposed resolution:
  - **Owner decision.** Either (a) disclose it in privacy §8 and in the export copy, or (b) blank the free-text columns of tombstones at export (and optionally on delete), keeping ids and FK columns.
  - (b) needs validator and scope changes.
- Acceptance criteria: the privacy text names the behaviour, or the exported tombstones contain no free text.
- Required tests: for (b), an integration test that a deleted todo's `title`/`notes` are blank in the export and the import still validates.
- Effort: S (a) / M (b) · Related: D10

### B-08 — The local-only import preview shows cloud wording and checks that cannot fail

- Category: ux / maintainability
- Severity: Low · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `core/portable/portableImport.ts:130,142,158,221-222`; `features/settings/SettingsPortableSection.tsx:353-356`; `core/portable/portable.types.ts` (`PortableOwnerVerdict.no_owner_required`)
- Evidence:
  - In a build with no account, the preview tells T1 users:
    - "may be uploaded to that account's cloud backup"
    - "The first account that signs in on this device may claim it"
    - "Signing in with any other account is blocked"
  - `settingsIncluded: true` and `integrityVerified: true` are hard-coded, so "Not included" and "Integrity: Failed" can never render.
  - The `no_owner_required` verdict is never produced.
  - "Integrity: Verified" refers to an unkeyed checksum and can be misread as authenticity.
- Current/Expected: account wording and checks that cannot fail are shown in a build with no accounts / the preview should describe only what applies.
- Root cause: the preview copy was written for cloud builds and was not branched in #308.
- Consequence: confusion, and a misleading sense of authenticity. No data risk.
- Proposed resolution:
  - Branch the owner messages on `isCloudAccountEnabled()`.
  - Drop the dead fields and verdict, or derive them.
  - Rename the line to "File check: passed".
- Acceptance criteria: a local-only build shows no account or cloud wording in the preview.
- Required tests: e2e (local-only) asserting no account or cloud text in the preview.
- Effort: S · Related: #308

### B-09 — An imported anonymous-owner fingerprint permanently blocks a cloud account from claiming the dataset

- Category: correctness (latent)
- Severity: Low · Target: T3
- Verification: INFERENCE · Confidence: medium
- Location: `lib/importOrigin.ts`; `core/auth/account.domain.ts` (claim gate); `core/portable/portableExport.ts` (re-exports carry `readImportOriginFingerprint`)
- Evidence:
  - Files exported before #308 by an anonymous, unprotected account carry that account's owner fingerprint.
  - After import, the origin blocks any other account from binding (AUD-SH01, deliberate).
  - The fingerprint survives every later re-export.
  - With the Supabase project paused, the anonymous source account can never be recovered.
- Current/Expected: the dataset is blocked from binding forever / there is a deliberate, documented answer for anonymous sources that cannot be recovered.
- Root cause: the AUD-SH01 protection assumes the source account can be recovered.
- Consequence: at T3, these users can never enable cloud backup for their dataset.
- Proposed resolution:
  - **Owner decision** at T3: provide an explicit "release import origin" path for anonymous, unrecoverable sources, or leave it as designed.
  - Record the decision in HANDOFF.
- Acceptance criteria: the decision is documented. If built, a test shows the release only works with explicit confirmation.
- Required tests: integration test of the claim gate with an anonymous-origin fingerprint.
- Effort: M · Related: AUD-SH01, C03 (REPOSITORY_REMEDIATION)

### B-10 — File I/O edge cases on web and native

- Category: reliability
- Severity: Low · Target: T1, T2
- Verification: STATIC-CONFIRMED (a, b); NEEDS-RUNTIME (c, d) · Confidence: medium
- Location: `core/portable/portableFileIo.ts:50-67,83-95,165-169`; `SettingsPortableSection.tsx:158-169`
- Evidence:
  - (a) `readPickedPortableFileWeb` awaits `file.text()` with no try. `handlePickWeb` calls it outside `runImportPreparation`'s try and sets no busy state. A read failure (file removed or revoked) becomes an unhandled rejection and leaves no error on screen.
  - (b) `savePortableFileNative`: if `shareAsync` throws or sharing is unavailable, the cleanup is skipped (it is not in a `finally`), so a full plaintext copy of the user's data stays in the cache directory. The file is also deleted immediately after `shareAsync` resolves, which may race targets that copy it asynchronously.
  - (c) The native picker filters on `type: 'application/json'`. Some Android providers (Drive, Downloads) report `application/octet-stream` or `text/plain` for `.json`, which would hide the user's backup.
  - (d) The web export uses a Blob plus an anchor `download`. An installed iOS standalone PWA may open the JSON in a view instead of saving it.
- Current/Expected: a silent failure, a leftover plaintext cache copy, or a hidden file / a visible error, no residue, and the file can be picked.
- Root cause: error handling and cleanup sit outside `try`/`finally`; the MIME filter is strict.
- Consequence: occasional failed backups or restores; a plaintext data copy left in the app cache (T2).
- Proposed resolution:
  - Wrap the web read in try/catch and set the validating state before reading.
  - Move the native cleanup into `finally`.
  - Accept `['application/json','text/plain','application/octet-stream','*/*']` and rely on validation.
  - Test the iOS PWA flow and, if needed, offer the Web Share API (`navigator.share({files})`).
- Acceptance criteria: there is no unhandled rejection on a failed read, no cache residue after a share error, and a Drive-hosted `.json` can be picked.
- Required tests: a unit test with a mocked `File.text()` rejection; a native test for cleanup after a share failure.
- Effort: S · Related: —

### B-11 — Some device preferences are not in the backup, while the preview says "Settings: included"

- Category: correctness (completeness)
- Severity: Low · Target: T1, T2
- Verification: STATIC-CONFIRMED · Confidence: high
- Location: `core/backup/backupSettings.ts` (recoverable settings V5); AsyncStorage keys elsewhere
- Evidence:
  - Exported: calorie goal, macro targets, pomodoro settings and presets, theme mode and slots, workout rest seconds, notification preferences, workout preferences.
  - Not exported:
    - `superhabits.motionPreference` (an accessibility setting)
    - `superhabits.rewardFeedback` (haptics/sound)
    - the Overview card layout and the calories view mode
    - quick-capture and command recents/modes
    - onboarding and planning-hub dismissals
  - Every user table and column is covered (checked against migrations 1–27).
- Current/Expected: these preferences are lost on restore while the preview says "Settings: included" / they are restored, or the copy is accurate.
- Root cause: recoverable settings V5 allowlists only the SQLite-backed preferences plus theme and notifications.
- Consequence: after a restore, a user who needs reduced motion gets animations back until they reset the preference.
- Proposed resolution: add motion and reward feedback (and optionally the card layout) to the recoverable settings as V6 with a frozen historical V5. Or change the preview copy to "Core settings included".
- Acceptance criteria: the motion preference survives export → import, or the copy is accurate.
- Required tests: extend the e2e test "applies imported theme" with the motion preference.
- Effort: M (V6) / S (copy) · Related: B-08

### B-12 — Large files cost a lot of memory and block the main thread; the 100 MiB bound is not realistic on phones

- Category: performance
- Severity: Low · Target: T1, T2
- Verification: NEEDS-RUNTIME · Confidence: medium
- Location: `portableExport.ts:127` (pretty-printed `JSON.stringify(file, null, 2)`); `portableImport.ts:293-302` (deep clone and a second full validation in confirm); `lib/checksum.ts:43-73` (`utf8Bytes` builds a `number[]` of every byte for the pure-TS SHA-256)
- Evidence:
  - Export holds the row objects, the canonical payload text, a `number[]` byte array (8+ bytes per byte of input in V8), the pretty JSON and the Blob at the same time.
  - Import holds the text, the parsed graph, a clone, and two validations, each with the canonical text and the byte array.
  - All of it runs on the main thread.
  - Integration tests prove more than 10k rows / 1 MB within 30–60 s bounds, but nothing near 100 MiB.
- Current/Expected: the documented bound is not proven / the bound reflects what was tested on target devices.
- Root cause: a pure-TS byte array plus several whole-payload copies.
- Consequence: realistic datasets (a few MB) are fine. Near the advertised bound, a mobile browser or Hermes would likely run out of memory or freeze the UI.
- Proposed resolution:
  - Hash with incremental UTF-8 into a `Uint8Array` instead of `number[]`.
  - Drop pretty-printing, or keep it and lower the documented bound.
  - Reuse the first validation's result in confirm when the text hash is unchanged.
  - Measure on a mid-range Android and set `PORTABLE_V1_MAX_BYTES` to a tested value.
- Runtime check: export and import a 50 MB synthetic dataset on a mid-range Android Chrome and in Hermes; record peak memory and the longest blocking task.
- Effort: M · Related: B-03

### B-13 — Large modules and a stale comment

- Category: maintainability
- Severity: Info · Target: T1
- Verification: STATIC-CONFIRMED · Confidence: high
- Evidence:
  - Line counts: `backupValidators.ts` 1318, `backupRestore.ts` 1317, `backup.types.ts` 1175, `backupSettings.ts` 880, `SettingsBackupSection.tsx` 793, `SettingsNotificationsSection.tsx` 719.
  - Validators are shared by portable and cloud V2 (one `RULES_BY_ENTITY` table, not duplicated, which is good).
  - Two UTF-8 byte counters exist with different return types: `lib/checksum.ts:43` returns `number[]` and `generations/requestBudget.ts:11` returns `number`.
  - The `portableFormat.ts` comment mentions a "16-entity planning scope" for format 1, which is historical drift.
- Root cause / Consequence: accumulated scope versions and audit fixes; slower review and a higher drift risk (see B-03).
- Proposed resolution: split `backupValidators.ts` per domain when it is next touched; keep a single UTF-8 helper.
- Acceptance criteria / tests: no behaviour change; the existing portable and backup suites stay green.
- Effort: S–M · Related: B-12

## Checked and found sound

- **Table and column completeness:** all 22 `BACKUP_ENTITIES` plus 4 reward tables cover every user table and column in migrations 1–27. The excluded tables are operational only: `linked_action_events`, `linked_action_executions`, `processed_notification_actions`, `sync_outbox`, `app_meta`. Recurrence series and rule history are included.
- **Unknown and prototype keys:** every row rejects unknown columns (`backupValidators.ts:937-941`), so `__proto__` or `constructor` used as a column is refused. A theme slot key `__proto__` is harmless.
- **Version handling:** a newer `formatVersion` is rejected with "requires a newer app"; formats 1/2/3 and historical scopes 4–9 resolve to frozen column sets.
- **Integrity order:** per-entity checksums, then the settings checksum, then the payload checksum, then the dependency graph (dangling parents, duplicates, active-unique keys, `top_todo_ids`).
- **Import atomicity:** confirm re-validates a detached clone, then checks emptiness and owner again inside one `withSQLiteTransaction`. All `applyRemote*` calls and the reward rows go through the scoped transaction handle (lifecycle calls are refused, `sqliteWriter.ts:77-86`). Theme and notifications apply after commit through a durable pending marker. Covered by `portableImportCorruption.test.ts` ("rejects every corrupted input and leaves the database unchanged") and by "blocks a second confirm".
- **Cancel and failed validation:** neither writes anything. A rejected second pick disarms the first file (e2e).
- **Size gates:** web `File.size` is checked before reading; native size is checked before `text()`; export refuses files over 100 MiB.
- **Local-only gating (#308/#305/#321):** with the flag off, `lib/supabase.ts:28,42` builds no client. `setRemoteMode` has no callers (repo-wide grep finds only its definition at `lib/supabase.ts:11`), so the null client is the only gate. Every auth/PostgREST helper returns early on `!supabase`. `SettingsBackupSection` (all account actions) is not rendered. `getRestorePreview` does only local scans and `startupPromptEligible` needs `remoteAvailable`. The flush loop is skipped. Backfill and checkpoint wait for an owner. `e2e/local-only-mode.spec.ts` asserts zero Supabase requests.
- **Boot does not dirty the device:** e2e imports right after `clearDatabase` and a fresh boot.
- **Date-key cutover:** `app_meta.date_key_cutover` has no readers (`core/db/client.ts:189` writes it only), so a fresh device's own cutover stamp cannot misinterpret imported rows.
- **Reward constants:** unchanged since `67651ea8`, and the validator accepts the pre-#143 bare-id todo key. Writer XP (`max(1, round(base*mult))`) agrees with `isActionXp` for all base values ≥1.
- **IDs:** the `createId` alphabet `[0-9a-z]` matches `ID_PATTERN`; built-in catalog ids are handled separately.
- **Writer limits vs validator limits:** spot-checked (todo title 200 vs 500, notes 500 vs 10k, habit name 100 vs 300, food 100, kcal ≤9999) — writer ≤ validator.
- **#314:** stale after 14 local days, counted in calendar days. The UTC filename is a decided convention.
- **No payload logging:** errors log messages and diagnostics, not row content.
- **`features/shared`:** `resolveProjectGoalAssociation` runs inside the caller's transaction and is consistent with its stated rules. The heatmap delegates to the single `computeStreakRun`.
- **In-scope recent PRs:**
  - #297: settings-read errors abort the export ("refuses to export a default in place of an unreadable stored calorie goal" test), and saved-meal NOCASE collisions are rejected (`portableSavedMealCaseFold`). Sound.
  - #305/#308/#321: see local-only gating above. Sound.
  - #314: see B-06; the logic is sound, the semantics are incomplete.
  - #285: auth/restore owner binding; skimmed only (agent A's scope).
- **Privacy:** the export is unencrypted plaintext JSON. The only identity data it carries is a one-way owner fingerprint (SHA-256 with a domain prefix); it contains no tokens, emails or session data (the integration test asserts no `sync_outbox` or auth state).
- **Generations (T3, proportional):** `parseGenerationManifest` pins owner, snapshot and sequence to the head, checks the manifest checksum and the scope entity set exactly, and requires one settings row. `decodeGenerationContents` checks chunk identity, contiguous ordinals, byte bound, row count, canonical checksum and duplicate ids before it accepts any row.

## Doc/code drift noticed

- `CLAUDE.md` says the stored schema version is 25 and the next migration is `< 26`. `AGENTS.md:156` and the code say 27 and `< 28`.
- `AGENTS.md:85` describes "Restore v1 imports a limited entity set". That is accurate for the legacy cloud path only; portable import covers the full scope 10. It reads as if it applied generally.
- `SettingsPortableSection.tsx:248`: "Import replaces an empty device only" — the wording "replaces" is confusing next to the not-approved replace mode. Suggest "restores onto".
- The `portableFormat.ts` "16-entity planning scope" comment (B-13).
- `docs/release/privacy-policy.md` §8 omits tombstone retention (B-07).

## Open questions / needs runtime verification

1. Web transaction isolation: on OPFS `withTransactionAsync`, can a raw write from another code path (reward reconcile, a reminder action) interleave with a long portable import? The writer FIFO in `core/db/sqliteWriter.ts` suggests not, but this belongs to the DB layer and agent A — please confirm.
2. B-06: what do `anchor.click()` downloads and `Sharing.shareAsync` report on cancellation on Chrome Android, Safari iOS and an installed iOS PWA?
3. B-10(c): which MIME type do Android Drive and Downloads report for `.json` in `expo-document-picker`?
4. B-10(d): does the Blob download save a file in an installed iOS standalone PWA?
5. B-12: peak memory and blocking time for 25/50/100 MB portable files on a mid-range Android (web and Hermes).
6. B-01: run one e2e on the `dist/` local-only build to confirm (Dark → import blocked). The whole chain from write to never-removed has been traced statically, but it has not been observed at runtime.
