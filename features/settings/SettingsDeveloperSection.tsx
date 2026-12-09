import { Text } from '@/core/ui/Text';
import { View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { SettingsGroup, SettingsRow, SettingsSectionHeading } from './SettingsSharedUi';
import { ScreenSection } from '@/core/ui/ScreenSection';

const INTERNAL_ACCENT = '#7c2d12';

/** Development-only diagnostics panel. Hidden completely in production builds. */
export function SettingsDeveloperSection() {
  const { tokens } = useAppTheme();

  return (
    <ScreenSection className="mb-0">
      <SettingsSectionHeading
        eyebrow="Developer / Internal"
        title="Development diagnostics"
        accentColor={INTERNAL_ACCENT}
      />
      <SettingsGroup accentColor={INTERNAL_ACCENT}>
        <View
          className="rounded-2xl border px-4 py-3"
          style={{
            borderColor: tokens.dangerBorder,
            backgroundColor: tokens.dangerBackground,
          }}
        >
          <Text variant="label" style={{ color: tokens.dangerText }}>
            Development build only — hidden in production builds.
          </Text>
        </View>

        <View className="mt-4">
          <SettingsRow
            first
            label="Linked Actions editor"
            value="Create or edit a habit or task to manage linked rules."
            explanation="Applied rules surface through the in-app notice banner."
            statusLabel="Active"
            last
          />
        </View>
      </SettingsGroup>
    </ScreenSection>
  );
}
