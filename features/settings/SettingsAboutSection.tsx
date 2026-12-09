import { useState } from 'react';
import { Platform, View } from 'react-native';
import Constants from 'expo-constants';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { Text } from '@/core/ui/Text';
import { SettingsGroup, SettingsRow, SettingsSectionHeading } from './SettingsSharedUi';

/**
 * Settings → About & Diagnostics.
 * Reports app version, local-only privacy posture (explicitly no telemetry),
 * privacy link, and a copyable local diagnostics summary.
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
        eyebrow="About & Diagnostics"
        title="App info and privacy"
        accentColor={tokens.textMuted}
      />
      <SettingsGroup>
        <SettingsRow
          first
          label="Version"
          value={`Super Habits ${appVersion}`}
          statusLabel="Local-first"
          statusTone="accent"
          accentColor={tokens.textMuted}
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
            className="mt-3 rounded-xl border p-3"
            style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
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
