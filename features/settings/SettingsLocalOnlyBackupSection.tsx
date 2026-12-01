import { View } from 'react-native';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { SettingsGroup, SettingsRow, SettingsSectionHeading } from './SettingsSharedUi';
import type { OutboxSummary } from './settingsShared';
import { LOCAL_ONLY_BACKUP_HINT, LOCAL_ONLY_STATUS_LABEL } from './settingsLocalOnly';

const BACKUP_ACCENT = '#0f766e';

/**
 * Local-only backup surface.
 *
 * Production ships local-only (`lib/cloudAccount.ts`): the Supabase project is
 * paused, so there is no account to protect, recover, or sign in to, and no
 * remote backup to restore. Presenting those controls would promise a service
 * that does not answer (the pre-fix production state) and would leave the user
 * with no visible backup path at all.
 *
 * This section therefore shows ONLY what actually works on this build: the
 * portable file backup (Export/Import in Portable data, rendered immediately
 * below this section) plus honest local-backup status. No cloud action, no
 * account card, no network call. The cloud surfaces are not deleted — they
 * remain in `SettingsBackupSection.tsx` behind the flag and return unchanged
 * when `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` is set.
 */
export function SettingsLocalOnlyBackupSection({
  outboxSummary,
}: {
  outboxSummary: OutboxSummary;
}) {
  const { tokens } = useAppTheme();
  const hasPendingWork =
    outboxSummary.statusLabel === 'Pending' || outboxSummary.statusLabel === 'Failing';

  return (
    <ScreenSection>
      <SettingsSectionHeading
        eyebrow="Backup / Sync / Restore"
        title="Backup"
        accentColor={BACKUP_ACCENT}
      />
      <SettingsGroup accentColor={BACKUP_ACCENT}>
        <Text variant="bodyMd" className="font-bold">
          {LOCAL_ONLY_STATUS_LABEL}
        </Text>
        <Text variant="caption" tone="muted">
          {LOCAL_ONLY_BACKUP_HINT}
        </Text>

        <View className="mt-4">
          <SettingsRow
            first
            label="Data on this device"
            value="Your data stays on this device until you export it."
            statusLabel="Local"
            statusTone="accent"
            accentColor={BACKUP_ACCENT}
          />
          <SettingsRow
            label="File backup"
            value="Export a portable file below, or import one on an empty device."
            statusLabel="Available"
            statusTone="accent"
            accentColor={BACKUP_ACCENT}
          />
          <SettingsRow
            label="Import rule"
            value="Import replaces an empty device only. It never merges into existing local data."
            accentColor={BACKUP_ACCENT}
          />
          {hasPendingWork ? (
            <SettingsRow
              label="Pending changes"
              value={`${outboxSummary.description} They stay on this device; there is no cloud upload to wait for.`}
              statusLabel="On device"
              statusTone="neutral"
              accentColor={BACKUP_ACCENT}
            />
          ) : null}
          <SettingsRow
            label="Cloud account"
            value="Cloud backup is off in this build: no account is created and no request leaves this device."
            statusLabel="Off"
            statusTone="neutral"
            accentColor={BACKUP_ACCENT}
            last
          />
        </View>

        <View
          className="mt-4 rounded-2xl border px-4 py-3"
          style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
        >
          <Text variant="bodyMd" className="font-bold">
            Export data below
          </Text>
          <Text variant="caption" tone="muted" className="mt-1">
            Portable data creates a text file you control. Replace it regularly — there is no cloud
            copy of this device. The file is not encrypted, so store it somewhere you trust.
          </Text>
        </View>
      </SettingsGroup>
    </ScreenSection>
  );
}
