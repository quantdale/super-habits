import { useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { DARK_THEME_IDS, LIGHT_THEME_IDS, THEME_REGISTRY } from '@/core/theme';
import { Modal } from '@/core/ui/Modal';
import { OptionRow } from '@/core/ui/OptionRow';
import { PillChip } from '@/core/ui/PillChip';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { Text } from '@/core/ui/Text';
import { ThemePreviewCard } from '@/core/ui/ThemePreviewCard';
import { useTightText } from '@/core/ui/useTextScale';
import { radius, size, spacing } from '@/core/theme/designTokens';
import { useWorldTheme } from '@/reboot/theme';
import { SettingsGroup, SettingsSectionHeading } from './SettingsSharedUi';

const MODES = [
  { mode: 'studio', label: 'Studio' },
  { mode: 'system', label: 'System' },
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
] as const;

export function SettingsAppearanceSection() {
  const { mode, resolvedTheme, theme, slots, tokens, setMode, setTheme } = useAppTheme();
  const { palette } = useWorldTheme();
  const tight = useTightText();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const groups = [
    { title: 'Day theme', ids: LIGHT_THEME_IDS, saved: slots.lightThemeId },
    { title: 'Night theme', ids: DARK_THEME_IDS, saved: slots.darkThemeId },
  ];

  return (
    <ScreenSection>
      <SettingsSectionHeading
        eyebrow="Appearance"
        title="Theme and display"
        accentColor={tokens.textMuted}
      />
      <SettingsGroup>
        <View
          className="items-center justify-between gap-2"
          style={tight ? { alignItems: 'flex-start' } : { flexDirection: 'row' }}
        >
          <Text variant="bodyMd" className="font-bold" style={tight ? null : { flex: 1 }}>
            Current appearance
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${details ? 'Hide' : 'Show'} details for Current appearance`}
            accessibilityState={{ expanded: details }}
            aria-expanded={details}
            onPress={() => setDetails((open) => !open)}
            className="flex-row items-center justify-center gap-1"
            style={{ minHeight: size.webTouchTargetMin }}
          >
            <Text variant="label" tone="muted">
              Details
            </Text>
            <MaterialIcons
              name={details ? 'expand-less' : 'expand-more'}
              size={18}
              color={tokens.textMuted}
            />
          </Pressable>
        </View>
        <View className="-mr-2 flex-row flex-wrap">
          {MODES.map((option) => (
            <PillChip
              key={option.mode}
              label={option.label}
              active={mode === option.mode}
              color={tokens.text}
              onPress={() => setMode(option.mode)}
            />
          ))}
        </View>
        <Text variant="label" tone="muted" accessibilityLiveRegion="polite">
          {mode === 'studio'
            ? `Settings matches ${palette.name} (${resolvedTheme}).`
            : mode === 'system'
              ? `Settings follows your device (${resolvedTheme} now).`
              : `Settings stays ${resolvedTheme}, whatever your studio looks like.`}
        </Text>
        {details ? (
          <View className="mt-2" style={{ gap: spacing.xs }}>
            <Text variant="bodyMd">
              Studio and System switch between your day and night Settings themes. Light and Dark
              keep one. None of these change your studio.
            </Text>
            {groups.map(({ title, saved }) => (
              <Text key={title} variant="label" tone="muted">
                {title}: {THEME_REGISTRY[saved].name}
              </Text>
            ))}
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Settings theme: ${theme.name}. Open theme picker`}
          onPress={() => setPickerOpen(true)}
          className="my-3 items-center gap-3 py-3"
          style={{
            flexDirection: tight ? 'column' : 'row',
            alignItems: tight ? 'flex-start' : 'center',
            borderColor: tokens.border,
            borderTopWidth: 1,
            borderBottomWidth: 1,
          }}
        >
          <ThemePreviewCard theme={theme} selected />
          <View className="min-w-0" style={tight ? null : { flex: 1 }}>
            <Text variant="bodyMd" className="font-bold">
              Settings theme
            </Text>
            <Text variant="label" tone="muted">
              {theme.name}
            </Text>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={tokens.textMuted} />
        </Pressable>
        <View className="flex-row items-center gap-3">
          <View
            aria-hidden
            className="flex-row items-center justify-center gap-1"
            style={{
              width: 64,
              height: 40,
              borderRadius: radius.sm,
              backgroundColor: palette.bg,
              borderColor: tokens.border,
              borderWidth: 1,
            }}
          >
            {palette.swatch.slice(1).map((backgroundColor) => (
              <View
                key={backgroundColor}
                style={{ backgroundColor, width: 12, height: 16, borderRadius: radius.xs }}
              />
            ))}
          </View>
          <View className="min-w-0 flex-1">
            <Text variant="bodyMd" className="font-bold">
              Studios · {palette.name}
            </Text>
            <Text variant="label" tone="muted">
              Studios have their own look. Change it in Themes.
            </Text>
          </View>
        </View>
      </SettingsGroup>

      <Modal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Choose theme"
        scroll
        modalLayout="drawer"
      >
        <View style={{ gap: spacing.lg }}>
          <Text variant="bodyMd">
            {mode === 'system'
              ? 'System uses the day or night theme that matches your device.'
              : 'Only Settings changes. Your studio keeps its own look.'}
          </Text>
          {groups.map(({ title, ids, saved }) => (
            <View key={title} accessibilityRole="radiogroup" accessibilityLabel={title}>
              <Text variant="bodyMd" className="font-bold">
                {title}
              </Text>
              <View className="mt-2" style={{ gap: spacing.sm }}>
                {ids.map((id) => {
                  const choice = THEME_REGISTRY[id];
                  const selected = mode === 'system' ? saved === id : theme.id === id;
                  return (
                    <OptionRow
                      key={id}
                      label={choice.name}
                      selected={selected}
                      onPress={() => {
                        setTheme(id);
                        setPickerOpen(false);
                      }}
                      accentColor={tokens.accent}
                      accessibilityLabel={`${choice.name}, ${choice.appearance} theme`}
                    >
                      <ThemePreviewCard theme={choice} selected={selected} />
                    </OptionRow>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      </Modal>
    </ScreenSection>
  );
}
