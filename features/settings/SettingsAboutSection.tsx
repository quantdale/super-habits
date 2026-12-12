import { useState } from 'react';
import { Platform, View } from 'react-native';
import Constants from 'expo-constants';
import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
import { Button } from '@/core/ui/Button';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { Text } from '@/core/ui/Text';
import { SettingsGroup, SettingsRow, SettingsSectionHeading } from './SettingsSharedUi';

function MomentumMosaicMark() {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      aria-hidden
      style={{
        width: 36,
        height: 36,
        gap: 3,
      }}
    >
      <View style={{ flex: 1, flexDirection: 'row', gap: 3 }}>
        <View
          style={{
            flex: 1,
            borderTopLeftRadius: 12,
            borderTopRightRadius: 4,
            borderBottomLeftRadius: 4,
            borderBottomRightRadius: 4,
            backgroundColor: MODULE_TILES.today.tile,
          }}
        />
        <View
          style={{
            flex: 1,
            borderTopLeftRadius: 4,
            borderTopRightRadius: 12,
            borderBottomLeftRadius: 4,
            borderBottomRightRadius: 4,
            backgroundColor: MODULE_TILES.habits.tile,
          }}
        />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 3 }}>
        <View
          style={{
            flex: 1,
            borderTopLeftRadius: 4,
            borderTopRightRadius: 4,
            borderBottomLeftRadius: 12,
            borderBottomRightRadius: 4,
            backgroundColor: MODULE_TILES.focus.tile,
          }}
        />
        <View
          style={{
            flex: 1,
            borderTopLeftRadius: 4,
            borderTopRightRadius: 4,
            borderBottomLeftRadius: 4,
            borderBottomRightRadius: 12,
            backgroundColor: MODULE_TILES.workout.tile,
          }}
        />
      </View>
    </View>
  );
}

/**
 * Settings → Privacy & App Info.
 * Reports app identity, version, local-only privacy posture (no telemetry),
 * privacy policy link, and a copyable local diagnostics summary.
 */
export function SettingsAboutSection() {
  const { tokens } = useAppTheme();
  const [copied, setCopied] = useState(false);
  const [showNativePrivacy, setShowNativePrivacy] = useState(false);
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const handleCopyDiagnostics = async () => {
    const summary = [
      `Super Habits v${appVersion}`,
      `Platform: ${Platform.OS}`,
      'Storage: Local-only SQLite (on-device)',
      'Telemetry: Disabled (no analytics or crash telemetry)',
    ].join('\n');
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(summary);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      // Clipboard may be unavailable in restricted contexts; fail quietly.
    }
  };

  const handleOpenPrivacy = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open('/privacy.html', '_blank', 'noopener,noreferrer');
      return;
    }
    setShowNativePrivacy((prev) => !prev);
  };

  return (
    <ScreenSection className="mb-0">
      <SettingsSectionHeading
        eyebrow="Privacy & App Info"
        title="App info and privacy"
        accentColor={MODULE_TILES.today.tile}
      />
      <SettingsGroup>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingBottom: spacing.md,
            borderBottomWidth: 1,
            borderBottomColor: tokens.border,
          }}
        >
          <MomentumMosaicMark />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyMd" className="font-bold">
              Super Habits
            </Text>
            <Text variant="caption" tone="muted">
              Momentum Mosaic · Offline-first workspace
            </Text>
          </View>
        </View>

        <SettingsRow
          label="Version"
          value={`Super Habits ${appVersion}`}
          statusLabel="Local-first"
          statusTone="accent"
          accentColor={tokens.primary}
        />
        <SettingsRow
          label="Privacy & telemetry"
          value="All data stays on this device. No analytics, tracking, or telemetry is collected."
          statusLabel="No telemetry"
          statusTone="neutral"
          accentColor={tokens.textMuted}
          last
        />
        <View className="mt-3 flex-row flex-wrap gap-2">
          <Button
            label={showNativePrivacy ? 'Hide privacy summary' : 'Privacy policy'}
            variant="secondary"
            size="sm"
            onPress={handleOpenPrivacy}
          />
          {Platform.OS === 'web' ? (
            <Button
              label={copied ? 'Diagnostics copied' : 'Copy diagnostics'}
              variant="ghost"
              size="sm"
              onPress={() => void handleCopyDiagnostics()}
            />
          ) : null}
        </View>
        {showNativePrivacy ? (
          <View
            style={{
              marginTop: spacing.md,
              borderRadius: radius.md,
              borderWidth: 1,
              padding: spacing.md,
              borderColor: tokens.border,
              backgroundColor: tokens.surfaceElevated,
            }}
          >
            <Text variant="caption" className="font-bold" style={{ color: tokens.text }}>
              Local-First Privacy Summary
            </Text>
            <Text variant="caption" tone="muted" className="mt-1">
              Super Habits stores your tasks, habits, focus sessions, workouts, and nutrition logs
              exclusively on this device in local SQLite. No analytics, tracking, or telemetry is
              collected. Portable backups are user-initiated and unencrypted JSON files.
            </Text>
          </View>
        ) : null}
        {copied ? (
          <Text variant="caption" tone="muted" className="mt-2">
            Diagnostics summary copied to clipboard.
          </Text>
        ) : null}
      </SettingsGroup>
    </ScreenSection>
  );
}
