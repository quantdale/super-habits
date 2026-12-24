import { Text } from '@/core/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';
import { Children, useState, type ReactNode } from 'react';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
import { useKeyboardFocusRing } from '@/core/ui/useKeyboardFocusRing';
import { useTextScale, useTightText } from '@/core/ui/useTextScale';
import type { SettingsStatusTone } from './settingsShared';

/**
 * One setting: its name, the value it has now, and its own control. Longer prose waits behind the
 * info button, because some of it explains permissions or what happens to data.
 */
type SettingsRowProps = {
  label: string;
  /** Current value/state data. Renders as a visible second line. */
  value?: string;
  /** Supporting prose, revealed behind the row's detail disclosure. */
  explanation?: string;
  /** The row's own switch, at the trailing edge. */
  control?: ReactNode;
  statusLabel?: string;
  statusTone?: SettingsStatusTone;
  /** First row of a group: no top inset. */
  first?: boolean;
  /** Last row of a group: no hairline divider. */
  last?: boolean;
};

/** Label of the per-row disclosure. Stable so tests can address it. */
function detailLabel(label: string, expanded: boolean): string {
  return expanded ? `Hide details for ${label}` : `Show details for ${label}`;
}

export function SettingsStatusPill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: SettingsStatusTone;
}) {
  const { tokens } = useAppTheme();
  const [backgroundColor, color] = {
    neutral: [tokens.surfaceElevated, tokens.text],
    accent: [tokens.successBackground, tokens.successText],
    warning: [tokens.warningBackground, tokens.warningText],
    danger: [tokens.dangerBackground, tokens.dangerText],
  }[tone];

  return (
    <View
      className="rounded-full"
      style={{
        backgroundColor,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs + 1,
      }}
    >
      <Text variant="caption" className="font-bold" style={{ color }}>
        {label}
      </Text>
    </View>
  );
}

export function SettingsRow({
  label,
  value,
  explanation,
  control,
  statusLabel,
  statusTone = 'neutral',
  first = false,
  last = false,
}: SettingsRowProps) {
  const { tokens } = useAppTheme();
  const [showExplanation, setShowExplanation] = useState(false);
  const tight = useTightText();
  const ring = useKeyboardFocusRing(tokens.textMuted);
  const status = statusLabel ? (
    <View className="shrink-0" style={tight ? { alignSelf: 'flex-start', marginTop: 4 } : null}>
      <SettingsStatusPill label={statusLabel} tone={statusTone} />
    </View>
  ) : null;

  return (
    <View
      style={{
        paddingTop: first ? 0 : spacing.md,
        paddingBottom: last ? 0 : spacing.md,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: tokens.border,
      }}
    >
      <View
        className="flex-row items-center gap-3"
        style={{ minHeight: explanation ? 44 : undefined }}
      >
        <View className="min-w-0 flex-1">
          <Text variant="bodyMd" className="font-bold">
            {label}
          </Text>
          {value ? (
            <Text variant="caption" tone="muted" className="mt-0.5">
              {value}
            </Text>
          ) : null}
          {tight ? status : null}
        </View>
        {tight ? null : status}
        {explanation ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={detailLabel(label, showExplanation)}
            accessibilityState={{ expanded: showExplanation }}
            aria-expanded={showExplanation}
            onFocus={ring.onFocus}
            onBlur={ring.onBlur}
            // The disclosure is an interactive control, so it carries the 44pt
            // touch contract even though its icon is small (W14-01).
            style={[
              {
                minHeight: 44,
                width: 44,
                marginRight: control ? 0 : -12,
                alignItems: 'center',
                justifyContent: 'center',
              },
              ring.focusRingStyle,
            ]}
            onPress={() => setShowExplanation((open) => !open)}
          >
            <MaterialIcons
              name={showExplanation ? 'expand-less' : 'info-outline'}
              size={20}
              color={tokens.textMuted}
            />
          </Pressable>
        ) : null}
        {control}
      </View>
      {explanation && showExplanation ? (
        <Text variant="caption" tone="muted" className="mt-1">
          {explanation}
        </Text>
      ) : null}
    </View>
  );
}

/** Name of a group of settings. The index uses the same words, so a jump lands on them. */
export function SettingsSectionHeading({ title }: { title: string }) {
  return (
    <Text
      accessibilityRole="header"
      {...(Platform.OS === 'web' ? { 'aria-level': 2 } : null)}
      variant="titleMd"
      style={{ marginBottom: spacing.md }}
    >
      {title}
    </Text>
  );
}

/** Rows that belong together, on one plain sheet with hairlines between them. */
export function SettingsGroup({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { tokens } = useAppTheme();
  return (
    <View
      className={className}
      style={{
        borderRadius: radius.xl,
        backgroundColor: tokens.surface,
        paddingHorizontal: spacing.lg + spacing.xs,
        paddingVertical: spacing.lg,
      }}
    >
      {children}
    </View>
  );
}

/** Number fields: one column on phones, two when the card has room. */
export function SettingsFields({ children }: { children: React.ReactNode }) {
  const wide = useWindowDimensions().width / useTextScale() >= 680;

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginTop: spacing.lg,
        marginHorizontal: -spacing.sm,
      }}
    >
      {Children.map(children, (field) => (
        <View style={{ width: wide ? '50%' : '100%', paddingHorizontal: spacing.sm }}>{field}</View>
      ))}
    </View>
  );
}
