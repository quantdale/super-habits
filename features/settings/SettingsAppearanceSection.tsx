import { useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import type { ResolvedTheme, ThemeMode } from '@/core/providers/themeContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { DARK_THEME_IDS, LIGHT_THEME_IDS, THEME_REGISTRY, type ThemeId } from '@/core/theme';
import { Modal } from '@/core/ui/Modal';
import { OptionRow } from '@/core/ui/OptionRow';
import { PillChip } from '@/core/ui/PillChip';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { Text } from '@/core/ui/Text';
import { ThemePreviewCard } from '@/core/ui/ThemePreviewCard';
import { radius, size, spacing } from '@/core/theme/designTokens';
import { SettingsGroup, SettingsRow, SettingsSectionHeading } from './SettingsSharedUi';

const THEME_OPTIONS: {
  mode: ThemeMode;
  label: string;
  description: string;
}[] = [
  {
    mode: 'system',
    label: 'System',
    description: 'Follow your device appearance setting automatically.',
  },
  {
    mode: 'light',
    label: 'Light',
    description: 'Always use the light theme, even when the device is in dark mode.',
  },
  {
    mode: 'dark',
    label: 'Dark',
    description: 'Always use the dark theme, even when the device is in light mode.',
  },
];

function getAppearanceSummary(mode: ThemeMode, resolvedTheme: ResolvedTheme) {
  if (mode === 'system') {
    return {
      summary: `Following your device setting. ${resolvedTheme[0].toUpperCase() + resolvedTheme.slice(1)} mode is active right now.`,
      detail: 'System mode updates automatically when your device appearance changes.',
    };
  }

  return {
    summary: `Using ${mode} mode across the app.`,
    detail: `super-habits will stay in ${mode} mode until you change it here.`,
  };
}

type SettingsAppearanceSectionProps = {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  themeId: ThemeId;
  onSelectMode: (mode: ThemeMode) => void;
  onSelectTheme: (themeId: ThemeId) => void;
};

/**
 * Settings → Appearance: Light/Dark/System mode toggle + compact Theme row
 * opening a Theme Picker modal preserving all 14 existing theme IDs.
 */
export function SettingsAppearanceSection({
  mode,
  resolvedTheme,
  themeId,
  onSelectMode,
  onSelectTheme,
}: SettingsAppearanceSectionProps) {
  const { tokens } = useAppTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const appearanceCopy = getAppearanceSummary(mode, resolvedTheme);
  const themeModeDescription = THEME_OPTIONS.find((option) => option.mode === mode)?.description;
  const activeTheme = THEME_REGISTRY[themeId];

  const handleChooseTheme = (id: ThemeId) => {
    onSelectTheme(id);
    setPickerOpen(false);
  };

  return (
    <ScreenSection>
      <SettingsSectionHeading
        eyebrow="Appearance"
        title="Theme and display"
        accentColor={tokens.textMuted}
      />

      <SettingsGroup>
        <View
          style={{
            paddingBottom: spacing.md,
            borderBottomWidth: 1,
            borderBottomColor: tokens.border,
          }}
        >
          <Text variant="bodyMd" className="font-bold">
            Theme mode
          </Text>
          <View className="mt-2 flex-row flex-wrap">
            {THEME_OPTIONS.map((option) => (
              <PillChip
                key={option.mode}
                label={option.label}
                active={mode === option.mode}
                color={tokens.textMuted}
                onPress={() => onSelectMode(option.mode)}
              />
            ))}
          </View>
        </View>

        <SettingsRow
          label="Current appearance"
          value={`${appearanceCopy.summary} Active theme: ${activeTheme?.name ?? themeId}.`}
          explanation={themeModeDescription}
          statusLabel={mode}
          statusTone="accent"
          accentColor={tokens.textMuted}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Theme: ${activeTheme?.name ?? themeId}. Open theme picker`}
          onPress={() => setPickerOpen(true)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.md,
            paddingTop: spacing.md,
            minHeight: size.touchTargetMin,
            borderRadius: radius.md,
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyMd" className="font-bold">
              Theme
            </Text>
            <Text variant="caption" tone="muted">
              {activeTheme?.name ?? themeId} · {LIGHT_THEME_IDS.length + DARK_THEME_IDS.length}{' '}
              themes available
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            {activeTheme ? <ThemePreviewCard theme={activeTheme} selected /> : null}
            <MaterialIcons name="chevron-right" size={20} color={tokens.textMuted} />
          </View>
        </Pressable>
      </SettingsGroup>

      <Modal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Choose theme"
        scroll
        modalLayout="drawer"
      >
        <View style={{ gap: spacing.lg }}>
          <View>
            <Text variant="bodyMd" className="font-bold">
              Day theme
            </Text>
            <View className="mt-2" style={{ gap: spacing.sm }}>
              {LIGHT_THEME_IDS.map((id) => {
                const theme = THEME_REGISTRY[id];
                return (
                  <OptionRow
                    key={id}
                    label={theme.name}
                    selected={themeId === id}
                    onPress={() => handleChooseTheme(id)}
                    accentColor={tokens.accent}
                    accessibilityLabel={`${theme.name}, ${theme.appearance} theme`}
                  >
                    <ThemePreviewCard theme={theme} selected={themeId === id} />
                  </OptionRow>
                );
              })}
            </View>
          </View>

          <View>
            <Text variant="bodyMd" className="font-bold">
              Night theme
            </Text>
            <View className="mt-2" style={{ gap: spacing.sm }}>
              {DARK_THEME_IDS.map((id) => {
                const theme = THEME_REGISTRY[id];
                return (
                  <OptionRow
                    key={id}
                    label={theme.name}
                    selected={themeId === id}
                    onPress={() => handleChooseTheme(id)}
                    accentColor={tokens.accent}
                    accessibilityLabel={`${theme.name}, ${theme.appearance} theme`}
                  >
                    <ThemePreviewCard theme={theme} selected={themeId === id} />
                  </OptionRow>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </ScreenSection>
  );
}
