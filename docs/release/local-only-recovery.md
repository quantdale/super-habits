# Local-only web: backup, recovery, and release operations

## Restore a backup

1. On the original device, go to **Settings → Portable data → Export data**. Keep the downloaded JSON somewhere private. It is not encrypted and may contain deleted records. Keep the original installation until you've verified the file on the destination.
2. On the destination, open the app in a fresh, persistent browser profile, or on another device. A private window is not a durable destination. SuperHabits keeps separate data in each browser profile and on each origin.
3. In **Settings → Portable data**, choose **Import data**, select the JSON, review the preview, then choose **Import**. Check that the restored items and preferences are present. Changing a preference on an otherwise empty local-only device does not prevent import.

If you need to reuse a profile with existing SuperHabits data, export that profile separately first and verify both backups in separate fresh profiles. Only then use the browser's per-site settings to clear **this app origin's** site data (including storage, not just cached files), reopen SuperHabits and import. **Clearing site data permanently removes local records, history, and preferences for this origin in that profile**, including unsaved work; a file restores only its included data. When in doubt, use another profile and keep the original data. Files are not merged with or applied over existing records.

If an older build says a newer version saved the database, open a newer build on the **same origin and browser profile**. Do not clear storage. On web, **Download raw database file** saves a private, unencrypted SQLite snapshot for recovery. It is not a Portable Backup JSON file and cannot be imported from Settings; use a compatible build to export a portable file.

## Production hold and verification

A push to `main` is source integration, not release authorization. `vercel.json` holds Git-triggered production builds. Verify `quality`, `e2e`, and all four `e2e-feature` checks for the exact commit and complete the [T1 qualification](../audit/2026-12-06-production-readiness/08-qualification-strategy.md) before an independently authorized production promotion. Branch protection and promotion enforcement are account-side work; the repository hold is not proof either exists. Do not enable the paused cloud backend or use real credentials in test exports.

For incidents, record the source and deployed SHAs, browser and OS, reproduction steps, symptom and affected scope. Do not request an unredacted portable backup, OPFS database or auth token. Keep exports private. Before any rollback, compare the stored schema expected by the two builds. **Never roll back across a migration.** Forward-fix on the newer schema instead. For a same-schema regression, rehearse a previous-build promotion and PWA update in an isolated preview before requesting production approval.

No telemetry SDK is introduced in local-only builds. Treat the lack of live crash telemetry as a qualification limitation until the release decision records acceptance. The support contact and published privacy text remain separate release requirements.
