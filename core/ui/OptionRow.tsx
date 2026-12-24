import type { ReactNode } from 'react';
import { useCallback } from 'react';
import { View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@/core/ui/Text';
import { Pressable3D } from '@/core/ui/Pressable3D';
import { useSpaceActivation } from '@/core/ui/useSpaceActivation';
import { useAppTheme } from '@/core/providers/themeContext';
import { inkOnFill, readableAccent, tintOver } from '@/core/theme/contrast';
import { radius, spacing } from '@/core/theme/designTokens';

type OptionRowProps = {
  label: string;
  /** Secondary line under the title (e.g. a preset's details). */
  description?: string;
  selected: boolean;
  onPress: () => void;
  /** Hue of the chosen row; `primary` without it. */
  accentColor?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  testID?: string;
  /** Optional trailing content (e.g. a live preview slot). */
  children?: ReactNode;
};

/**
 * One full-width choice in a list. The chosen row has a tinted face, a solid outline and a check.
 *
 * Accessibility: a `radio` in a picker group with
 * `accessibilityState.selected` (plus `aria-checked` — this react-native-web
 * version does not map `accessibilityState` to the DOM). The check badge is
 * decorative; the accessible name is the label.
 */
export function OptionRow({
  label,
  description,
  selected,
  onPress,
  accentColor,
  accessibilityLabel,
  disabled = false,
  testID,
  children,
}: OptionRowProps) {
  const { tokens, resolvedTheme } = useAppTheme();
  const accent = accentColor ?? tokens.primary;
  // §5.1 tint: hue mixed 14% into white (light) / 18% into the dark face.
  const tintBase = resolvedTheme === 'dark' ? '#1A1F2B' : '#FFFFFF';
  const selectedFace = tintOver(tintBase, accent, resolvedTheme === 'dark' ? 0.18 : 0.14);
  const selectedInk = readableAccent(accent, selectedFace);
  const activate = useCallback(() => {
    if (!disabled) onPress();
  }, [disabled, onPress]);
  // CG-13 (`docs/testing/known-gaps.md`): a `radio` gets RN-Web's Enter and
  // pointer paths but not its Space. `Pressable3D` hands out no ref, so the hook
  // is attached to the label block already rendered inside the row and resolves
  // the row's own `role="radio"` press target as its nearest role-bearing
  // ancestor: no wrapper, no new box, so the rendered tree is unchanged.
  const spaceRef = useSpaceActivation({ role: 'radio', onActivate: activate, disabled });

  return (
    <Pressable3D
      lip={0}
      faceColor={selected ? selectedFace : tokens.surfaceElevated}
      lipColor="transparent"
      radius={radius.md}
      disabled={disabled}
      onPress={activate}
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      aria-checked={selected}
      faceStyle={{
        borderWidth: 2,
        borderColor: selected ? accent : 'transparent',
        opacity: disabled ? 0.6 : 1,
      }}
      contentStyle={{
        minHeight: 56,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
      }}
    >
      <View ref={spaceRef} style={{ flex: 1, minWidth: 0 }}>
        <Text
          variant="bodyMd"
          style={{ color: selected ? selectedInk : tokens.text, fontWeight: '700' }}
        >
          {label}
        </Text>
        {description ? (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </View>
      {children}
      {selected ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{
            width: 24,
            height: 24,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: accent,
          }}
        >
          <MaterialIcons name="check" size={16} color={inkOnFill(accent, '#FFFFFF', '#10131A')} />
        </View>
      ) : null}
    </Pressable3D>
  );
}
