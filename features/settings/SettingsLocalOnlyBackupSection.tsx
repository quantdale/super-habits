import { View } from 'react-native';
import { Text } from '@/core/ui/Text';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { SettingsGroup, SettingsRow, SettingsSectionHeading } from './SettingsSharedUi';
import { LOCAL_ONLY_BACKUP_HINT, LOCAL_ONLY_STATUS_LABEL } from './settingsLocalOnly';

const BACKUP_ACCENT = '#0f766e';

/**
 * Backup section for local-only builds (the shipped default, see
 * `lib/cloudAccount.ts`).
 *
 * There is no cloud account to protect, recover, or sign in to, and no remote
 * backup to restore, so this section shows only what works on this build: the
 * portable file backup (Export/Import in Portable data, rendered right below).
 * The cloud surfaces stay in `SettingsBackupSection.tsx` and come back when
 * `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED` is set at build time.
 */
export function SettingsLocalOnlyBackupSection() {
  return (
    <ScreenSection>
      <SettingsSectionHeading
        eyebrow="Backup / Sync / Restore"
        title="Backup"
        accentColor={BACKUP_ACCENT}
      />
      <SettingsGroup accentColor={BACKUP_ACCENT}>
        <View testID="settings-local-only-backup">
          <Text variant="bodyMd" className="font-bold">
            {LOCAL_ONLY_STATUS_LABEL}
          </Text>
          <Text variant="caption" tone="muted">
            {LOCAL_ONLY_BACKUP_HINT}
          </Text>
        </View>

        <View className="mt-4">
          <SettingsRow
            first
            label="Cloud backup"
            value="Off in this version. No account is created and no data is uploaded."
            statusLabel="Off"
            accentColor={BACKUP_ACCENT}
          />
          <SettingsRow
            label="File backup"
            value="Export a portable file below. Import restores it on an empty device only."
            statusLabel="Available"
            statusTone="accent"
            accentColor={BACKUP_ACCENT}
            last
          />
        </View>
      </SettingsGroup>
    </ScreenSection>
  );
}
