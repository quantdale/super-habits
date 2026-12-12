import React, { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Text } from '@/core/ui/Text';
import { HabitObjectArt } from '@/core/ui/artwork/HabitObjectArt';
import { useAppTheme } from '@/core/providers/themeContext';
import { useReducedMotion } from '@/core/theme/motion';
import { useKeyboardFocusRing } from '@/core/ui/useKeyboardFocusRing';
import { fonts, radius, spacing } from '@/core/theme/designTokens';
import type { HabitCheckInRowModel } from './habitCheckIn.domain';
import type { Habit } from './types';
import { useHabitCheckboxKeyboard } from './useHabitCheckboxKeyboard';
import {
  formatHabitIncrementLabel,
  formatHabitProgressRatio,
  resolveHabitObjectKind,
  resolveHabitTilePalette,
} from './habitTile.visual';

type Props = {
  habit: Habit;
  row: HabitCheckInRowModel;
  index: number;
  busy?: boolean;
  onIncrement: () => void;
  onDecrement: () => void;
  onOpen: () => void;
};

const SPRING_PRESS = { damping: 14, stiffness: 360, mass: 0.7 };
const SPRING_BOUNCE = { damping: 12, stiffness: 300, mass: 0.65 };

function blockStatusLabel(row: HabitCheckInRowModel): string {
  switch (row.blockReason) {
    case 'paused':
      return 'Paused';
    case 'archived':
      return 'Archived';
    case 'before_creation':
      return 'Not started';
    case 'masked':
      return 'Inactive';
    case 'unscheduled':
      return 'Rest day';
    default:
      return 'Unavailable';
  }
}

function HabitTileCardInner({
  habit,
  row,
  index,
  busy = false,
  onIncrement,
  onDecrement,
  onOpen,
}: Props) {
  const { tokens } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const palette = resolveHabitTilePalette(habit, index);
  const objectKind = resolveHabitObjectKind(habit);

  const complete = row.state === 'complete';
  const inactive = !row.actionable;
  const disabled = inactive || busy;
  const progressFraction = row.target > 0 ? Math.min(1, Math.max(0, row.count / row.target)) : 0;

  const tileScale = useSharedValue(1);
  const animatedTileStyle = useAnimatedStyle(() => ({
    transform: [{ scale: tileScale.value }],
  }));

  const triggerSpring = useCallback(
    (celebrate: boolean) => {
      if (reducedMotion) return;
      if (celebrate) {
        tileScale.value = withSequence(
          withSpring(0.96, SPRING_PRESS),
          withSpring(1.025, SPRING_BOUNCE),
          withSpring(1, SPRING_PRESS),
        );
      } else {
        tileScale.value = withSequence(withSpring(0.97, SPRING_PRESS), withSpring(1, SPRING_PRESS));
      }
    },
    [reducedMotion, tileScale],
  );

  const handlePrimaryAction = useCallback(() => {
    if (disabled) return;
    if (row.quantitative) {
      const willComplete = row.count + 1 >= row.target;
      triggerSpring(willComplete);
      onIncrement();
    } else if (complete) {
      triggerSpring(false);
      onDecrement();
    } else {
      triggerSpring(true);
      onIncrement();
    }
  }, [
    complete,
    disabled,
    onDecrement,
    onIncrement,
    row.count,
    row.quantitative,
    row.target,
    triggerSpring,
  ]);

  const handleDecrementAction = useCallback(() => {
    if (disabled || row.count <= 0) return;
    triggerSpring(false);
    onDecrement();
  }, [disabled, onDecrement, row.count, triggerSpring]);

  const binaryActionRef = useHabitCheckboxKeyboard(
    !row.quantitative,
    disabled,
    handlePrimaryAction,
  );
  const actionFocus = useKeyboardFocusRing(palette.ink);
  const decrementFocus = useKeyboardFocusRing(palette.ink);
  const detailFocus = useKeyboardFocusRing(inactive ? tokens.accent : palette.ink);

  const cardBg = inactive ? tokens.surfaceElevated : palette.tile;
  const cardBorder = inactive ? tokens.border : 'transparent';
  const inkColor = inactive ? tokens.text : palette.ink;
  const mutedInkColor = inactive ? tokens.textMuted : palette.ink;
  const trackColor = inactive ? tokens.surfaceSunken : palette.onTileTrack;
  const fillColor = inactive ? tokens.textSubtle : palette.onTileFill;

  const progressText = formatHabitProgressRatio(row.count, row.target, habit.unit);
  const incrementLabel = formatHabitIncrementLabel(habit.unit);
  const completeButtonBg = inactive ? tokens.surfaceSunken : palette.ink;
  const completeButtonInk = inactive ? tokens.textMuted : '#F7FAF2';
  const pendingButtonBg = inactive ? tokens.surfaceSunken : 'rgba(255, 255, 255, 0.56)';
  const pendingButtonInk = inactive ? tokens.textMuted : palette.ink;

  return (
    <Animated.View
      style={[
        animatedTileStyle,
        styles.tile,
        {
          backgroundColor: cardBg,
          borderColor: cardBorder,
          borderWidth: inactive ? 1 : 0,
          opacity: inactive ? 0.82 : 1,
        },
      ]}
    >
      {/* Top row: Geometric object illustration + overflow detail trigger */}
      <View style={styles.topRow}>
        <Pressable
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={`Inspect ${row.name}`}
          style={styles.artSlot}
        >
          <HabitObjectArt kind={objectKind} size={40} />
        </Pressable>

        <View style={styles.topRightCluster}>
          {row.currentStreak > 0 && !inactive ? (
            <View
              style={[styles.streakBadge, { backgroundColor: 'rgba(255, 255, 255, 0.42)' }]}
              accessibilityLabel={`Current streak: ${row.currentStreak} scheduled occurrences`}
            >
              <MaterialIcons name="local-fire-department" size={13} color={palette.ink} />
              <Text style={[styles.streakText, { color: palette.ink }]}>{row.currentStreak}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={onOpen}
            accessibilityRole="button"
            accessibilityLabel={row.detailsLabel}
            onFocus={detailFocus.onFocus}
            onBlur={detailFocus.onBlur}
            hitSlop={6}
            style={[styles.moreButton, detailFocus.focusRingStyle]}
          >
            <MaterialIcons name="more-horiz" size={20} color={inkColor} />
          </Pressable>
        </View>
      </View>

      {/* Title & quantitative progress */}
      <Pressable
        onPress={onOpen}
        style={styles.bodyBlock}
        accessibilityRole="button"
        accessibilityLabel={row.detailsLabel}
      >
        <Text numberOfLines={2} style={[styles.title, { color: inkColor }]}>
          {row.name}
        </Text>
        <View style={styles.progressMetaRow}>
          <Text
            numberOfLines={1}
            style={[styles.progressRatio, { color: mutedInkColor, opacity: inactive ? 1 : 0.78 }]}
          >
            {inactive ? blockStatusLabel(row) : progressText}
          </Text>
        </View>
      </Pressable>

      {/* Progress bar */}
      <View
        accessibilityRole="progressbar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={progressFraction}
        accessibilityValue={{ min: 0, max: 1, now: progressFraction }}
        style={[styles.progressTrack, { backgroundColor: trackColor }]}
      >
        <View
          style={[
            styles.progressFill,
            {
              backgroundColor: fillColor,
              width: `${Math.round(progressFraction * 1000) / 10}%`,
            },
          ]}
        />
      </View>

      {/* Bottom tactile action bar */}
      {row.quantitative ? (
        <View style={styles.stepperRow}>
          <Pressable
            onPress={handleDecrementAction}
            disabled={disabled || row.count <= 0}
            accessibilityRole="button"
            accessibilityLabel={row.decrementLabel}
            accessibilityState={{ disabled: disabled || row.count <= 0, busy }}
            onFocus={decrementFocus.onFocus}
            onBlur={decrementFocus.onBlur}
            style={({ pressed }) => [
              styles.decrementButton,
              {
                backgroundColor: pendingButtonBg,
                opacity: disabled || row.count <= 0 ? 0.38 : pressed ? 0.8 : 1,
              },
              decrementFocus.focusRingStyle,
            ]}
          >
            <MaterialIcons name="remove" size={18} color={pendingButtonInk} />
          </Pressable>

          <Pressable
            onPress={handlePrimaryAction}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={row.actionLabel}
            aria-busy={busy}
            accessibilityState={{ disabled, busy }}
            onFocus={actionFocus.onFocus}
            onBlur={actionFocus.onBlur}
            style={({ pressed }) => [
              styles.primaryActionButton,
              {
                backgroundColor: complete ? completeButtonBg : pendingButtonBg,
                opacity: disabled ? 0.5 : pressed ? 0.86 : 1,
              },
              actionFocus.focusRingStyle,
            ]}
          >
            <MaterialIcons
              name={complete ? 'check' : 'add'}
              size={16}
              color={complete ? completeButtonInk : pendingButtonInk}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.actionLabel,
                { color: complete ? completeButtonInk : pendingButtonInk },
              ]}
            >
              {complete ? 'Done' : incrementLabel}
            </Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          ref={binaryActionRef}
          onPress={handlePrimaryAction}
          disabled={disabled}
          accessibilityRole="checkbox"
          accessibilityLabel={row.actionLabel}
          aria-checked={complete}
          aria-busy={busy}
          accessibilityState={{ disabled, busy, checked: complete }}
          onFocus={actionFocus.onFocus}
          onBlur={actionFocus.onBlur}
          style={({ pressed }) => [
            styles.primaryActionButton,
            styles.fullWidthAction,
            {
              backgroundColor: complete ? completeButtonBg : pendingButtonBg,
              opacity: disabled ? 0.5 : pressed ? 0.86 : 1,
            },
            actionFocus.focusRingStyle,
          ]}
        >
          <MaterialIcons
            name={complete ? 'check' : 'add'}
            size={16}
            color={complete ? completeButtonInk : pendingButtonInk}
          />
          <Text
            numberOfLines={1}
            style={[styles.actionLabel, { color: complete ? completeButtonInk : pendingButtonInk }]}
          >
            {inactive ? blockStatusLabel(row) : complete ? 'Done' : incrementLabel}
          </Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

export const HabitTileCard = React.memo(HabitTileCardInner);

const styles = StyleSheet.create({
  tile: {
    borderRadius: 18,
    padding: 14,
    gap: 10,
    justifyContent: 'space-between',
    minHeight: 178,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  artSlot: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  streakText: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: fonts.bold,
    fontVariant: ['tabular-nums'],
  },
  moreButton: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyBlock: {
    gap: 3,
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: fonts.bold,
    letterSpacing: -0.15,
  },
  progressMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressRatio: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: fonts.semibold,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 5,
    borderRadius: radius.full,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  decrementButton: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionButton: {
    flex: 1,
    height: 38,
    borderRadius: 11,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  fullWidthAction: {
    flex: 0,
    width: '100%',
  },
  actionLabel: {
    fontSize: 13,
    lineHeight: 16,
    fontFamily: fonts.bold,
  },
});
