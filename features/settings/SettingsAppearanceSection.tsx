import { useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { MODULE_TILES } from '@/constants/sectionColors';
import type { ResolvedTheme, ThemeMode } from '@/core/providers/themeContext';
import { useAppTheme } from '@/core/providers/themeContext';
import {
  DARK_THEME_IDS,
  LIGHT_THEME_IDS,
  THEME_REGISTRY,
  type ThemeDefinition,
  type ThemeId,
} from '@/core/theme';
import { Modal } from '@/core/ui/Modal';
import { OptionRow } from '@/core/ui/OptionRow';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { Text } from '@/core/ui/Text';
import { ThemePreviewCard } from '@/core/ui/ThemePreviewCard';
import { useKeyboardFocusRing } from '@/core/ui/useKeyboardFocusRing';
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

function pairThemeIds(ids: readonly ThemeId[]): [ThemeId, ThemeId | null][] {
  const rows: [ThemeId, ThemeId | null][] = [];
  for (let i = 0; i < ids.length; i += 2) {
    rows.push([ids[i], ids[i + 1] ?? null]);
  }
  return rows;
}

function ThemeSwatchCard({
  theme,
  selected,
  onPress,
}: {
  theme: ThemeDefinition;
  selected: boolean;
  onPress: () => void;
}) {
  const { tokens: activeTokens } = useAppTheme();
  const ring = useKeyboardFocusRing(activeTokens.primary);
  const t = theme.tokens;

  const mosaicChips = [
    theme.sectionOverrides?.todos?.fill ?? MODULE_TILES.todos.tile,
    theme.sectionOverrides?.habits?.fill ?? MODULE_TILES.habits.tile,
    theme.sectionOverrides?.focus?.fill ?? MODULE_TILES.focus.tile,
    theme.sectionOverrides?.workout?.fill ?? MODULE_TILES.workout.tile,
    theme.sectionOverrides?.calories?.fill ?? MODULE_TILES.nutrition.tile,
  ];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Select ${theme.name}, ${theme.appearance} theme`}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onFocus={ring.onFocus}
      onBlur={ring.onBlur}
      onPress={onPress}
      style={[
        {
          flex: 1,
          minWidth: 0,
          minHeight: size.touchTargetMin,
          borderRadius: radius.md,
          borderWidth: selected ? 2 : 1,
          borderColor: selected ? activeTokens.primary : activeTokens.border,
          backgroundColor: t.background,
          overflow: 'hidden',
          padding: spacing.sm,
          gap: spacing.xs + 2,
        },
        ring.focusRingStyle,
      ]}
    >
      {/* Mini canvas + surface + accent preview */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        aria-hidden
        style={{
          borderRadius: radius.sm,
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: t.border,
          padding: spacing.xs + 2,
          gap: spacing.xs + 1,
        }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 9,
                height: 9,
                borderRadius: radius.full,
                backgroundColor: t.primary,
              }}
            />
            <View
              style={{
                width: 9,
                height: 9,
                borderRadius: radius.full,
                backgroundColor: t.accent,
              }}
            />
          </View>
          <View
            style={{
              height: 12,
              minWidth: 24,
              paddingHorizontal: 5,
              borderRadius: radius.full,
              backgroundColor: t.button,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {selected ? (
              <MaterialIcons name="check" size={9} color={t.buttonText} />
            ) : (
              <View
                style={{
                  width: 10,
                  height: 2.5,
                  borderRadius: radius.full,
                  backgroundColor: t.buttonText,
                }}
              />
            )}
          </View>
        </View>

        {/* Momentum Mosaic module preview chips */}
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {mosaicChips.map((chipColor, index) => (
            <View
              key={`${theme.id}-chip-${index}`}
              style={{
                flex: 1,
                height: 5,
                borderRadius: radius.full,
                backgroundColor: chipColor,
              }}
            />
          ))}
        </View>
      </View>

      {/* Theme name painted in previewed theme ink on previewed canvas (WCAG AAA) */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 4,
        }}
      >
        <Text
          variant="caption"
          numberOfLines={1}
          className="font-bold"
          style={{ color: t.text, flex: 1 }}
        >
          {theme.name}
        </Text>
        {selected ? (
          <View
            style={{
              width: 16,
              height: 16,
              borderRadius: radius.full,
              backgroundColor: t.button,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="check" size={11} color={t.buttonText} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

type SettingsAppearanceSectionProps = {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  themeId: ThemeId;
  onSelectMode: (mode: ThemeMode) => void;
  onSelectTheme: (themeId: ThemeId) => void;
};

/**
 * Settings → Appearance & Themes:
 * System/Light/Dark segmented mode selector + inline 2-column visual theme
 * swatch cards for all 14 themes + accessible list picker modal.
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
  const lightPairs = pairThemeIds(LIGHT_THEME_IDS);
  const darkPairs = pairThemeIds(DARK_THEME_IDS);

  const handleChooseTheme = (id: ThemeId) => {
    onSelectTheme(id);
    setPickerOpen(false);
  };

  return (
    <ScreenSection>
      <SettingsSectionHeading
        eyebrow="Appearance"
        title="Theme and display"
        accentColor={MODULE_TILES.habits.tile}
      />

      <SettingsGroup>
        {/* Segmented mode selector */}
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
          <View
            style={{
              marginTop: spacing.sm,
              flexDirection: 'row',
              gap: 4,
              padding: 4,
              borderRadius: radius.md,
              backgroundColor: tokens.surfaceSunken,
              borderWidth: 1,
              borderColor: tokens.border,
            }}
          >
            {THEME_OPTIONS.map((option) => {
              const active = mode === option.mode;
              return (
                <Pressable
                  key={option.mode}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: active }}
                  aria-pressed={active}
                  onPress={() => onSelectMode(option.mode)}
                  style={{
                    flex: 1,
                    minHeight: size.touchTargetMin,
                    borderRadius: radius.sm + 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: spacing.sm,
                    backgroundColor: active ? tokens.button : 'transparent',
                  }}
                >
                  <Text
                    variant="bodyMd"
                    className="font-bold"
                    style={{ color: active ? tokens.buttonText : tokens.text }}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <SettingsRow
          label="Current appearance"
          value={`${appearanceCopy.summary} Active theme: ${activeTheme?.name ?? themeId}.`}
          explanation={themeModeDescription}
          statusLabel={mode}
          statusTone="accent"
          accentColor={tokens.primary}
        />

        {/* Compact picker trigger (preserves modal list picker & E2E selector) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Theme: ${activeTheme?.name ?? themeId}. Open theme picker`}
          onPress={() => setPickerOpen(true)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.md,
            paddingVertical: spacing.md,
            borderBottomWidth: 1,
            borderBottomColor: tokens.border,
            minHeight: size.touchTargetMin,
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyMd" className="font-bold">
              Theme palette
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

        {/* Inline 2-column visual theme swatch cards */}
        <View style={{ paddingTop: spacing.md, gap: spacing.md }}>
          <View style={{ gap: spacing.sm }}>
            <Text variant="label" tone="muted">
              LIGHT PALETTES ({LIGHT_THEME_IDS.length})
            </Text>
            {lightPairs.map(([leftId, rightId]) => (
              <View key={`light-row-${leftId}`} style={{ flexDirection: 'row', gap: spacing.sm }}>
                <ThemeSwatchCard
                  theme={THEME_REGISTRY[leftId]}
                  selected={themeId === leftId}
                  onPress={() => onSelectTheme(leftId)}
                />
                {rightId ? (
                  <ThemeSwatchCard
                    theme={THEME_REGISTRY[rightId]}
                    selected={themeId === rightId}
                    onPress={() => onSelectTheme(rightId)}
                  />
                ) : (
                  <View style={{ flex: 1 }} />
                )}
              </View>
            ))}
          </View>

          <View style={{ gap: spacing.sm }}>
            <Text variant="label" tone="muted">
              DARK PALETTES ({DARK_THEME_IDS.length})
            </Text>
            {darkPairs.map(([leftId, rightId]) => (
              <View key={`dark-row-${leftId}`} style={{ flexDirection: 'row', gap: spacing.sm }}>
                <ThemeSwatchCard
                  theme={THEME_REGISTRY[leftId]}
                  selected={themeId === leftId}
                  onPress={() => onSelectTheme(leftId)}
                />
                {rightId ? (
                  <ThemeSwatchCard
                    theme={THEME_REGISTRY[rightId]}
                    selected={themeId === rightId}
                    onPress={() => onSelectTheme(rightId)}
                  />
                ) : (
                  <View style={{ flex: 1 }} />
                )}
              </View>
            ))}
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
