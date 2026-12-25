import React, { useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { HabitTile } from '@/reboot/components/habits/HabitTile';
import { STUDIO_LAYOUT, STUDIO_TYPE, mixHex, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { HabitMatrixStrip } from '@/reboot/components/TactileKit';
import { rowNativeId } from '@/reboot/components/rowFocus';
import { wholeWords } from '@/reboot/components/wholeWords';
import type { HabitMetricSummary } from '@/reboot/components/habits/habitVisuals';

const webPointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;

const RING_RADIUS = 20.5;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** A ring that closes with each check-in and fills once the day's target is met. */
function CheckInButton({
  count,
  target,
  accessibilityLabel,
  onPress,
}: {
  count: number;
  target: number;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  const [pressed, setPressed] = useState(false);
  const done = count >= target;
  const progress = Math.max(0, Math.min(1, count / target));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: done }}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      onPress={onPress}
      style={[
        {
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          transform: pressed && !reduceMotion ? [{ scale: 0.92 }] : [],
        },
        webPointer,
      ]}
    >
      <Svg width={44} height={44} viewBox="0 0 44 44">
        {done ? (
          <Circle cx={22} cy={22} r={22} fill={palette.cta} />
        ) : (
          <>
            <Circle
              cx={22}
              cy={22}
              r={RING_RADIUS}
              fill="none"
              strokeWidth={2}
              stroke={mixHex(palette.ink, palette.bg, progress > 0 ? 0.2 : 0.48)}
            />
            {progress > 0 ? (
              <Circle
                cx={22}
                cy={22}
                r={RING_RADIUS}
                fill="none"
                stroke={palette.ink}
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray={`${RING_LENGTH} ${RING_LENGTH}`}
                strokeDashoffset={RING_LENGTH * (1 - progress)}
                transform="rotate(-90 22 22)"
              />
            ) : null}
          </>
        )}
      </Svg>
      {done || target > 1 ? (
        <View style={{ position: 'absolute' }} pointerEvents="none">
          <Ionicons
            name={done ? 'checkmark' : 'add'}
            size={21}
            color={done ? palette.onCta : palette.ink}
          />
        </View>
      ) : null}
    </Pressable>
  );
}

/** Undo and check-in for one habit: the same controls and names on Today and Habits. */
export function HabitActions({
  name,
  count,
  target,
  onCheckIn,
  onUndo,
}: {
  name: string;
  count: number;
  target: number;
  onCheckIn: () => void;
  onUndo: () => void;
}) {
  const { palette } = useWorldTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 0,
        // At large text this wraps below the name, still on the right.
        marginLeft: 'auto',
      }}
    >
      {count > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Undo check-in for ${name}`}
          onPress={onUndo}
          style={[
            {
              width: STUDIO_LAYOUT.target,
              height: STUDIO_LAYOUT.target,
              borderRadius: STUDIO_LAYOUT.target / 2,
              alignItems: 'center',
              justifyContent: 'center',
            },
            webPointer,
          ]}
        >
          <Ionicons name="arrow-undo-outline" size={19} color={palette.inkSoft} />
        </Pressable>
      ) : null}
      <CheckInButton
        count={count}
        target={target}
        accessibilityLabel={
          count >= target
            ? `Completed: ${name}`
            : target > 1
              ? `+1 (${count}/${target}) ${name}`
              : `Check in: ${name}`
        }
        onPress={onCheckIn}
      />
    </View>
  );
}

/** One habit: identity, today's count and streak on the left; check-in and undo on the right. */
export function HabitRow({
  metric,
  showHistory,
  onOpen,
  onCheckIn,
  onUndo,
}: {
  metric: HabitMetricSummary;
  showHistory: boolean;
  onOpen: () => void;
  onCheckIn: () => void;
  onUndo: () => void;
}) {
  const { palette } = useWorldTheme();
  const { fontScale } = useWindowDimensions();
  const nameSize = { text: metric.habit.name, fontSize: STUDIO_TYPE.name.fontSize, fontScale };
  const { habit, todayCount, todayTarget, isRestDay, done, streak } = metric;
  const color = habit.color || palette.green;
  const unitLabel = habit.unit?.trim() || 'today';
  const facts = [
    isRestDay ? 'Rest day' : `${todayCount} of ${todayTarget} ${unitLabel}`,
    habit.category === 'anytime' ? null : metric.categoryLabel.toLowerCase(),
    metric.scheduleLabel === 'Every day' ? null : metric.scheduleLabel,
  ]
    .filter(Boolean)
    .join(', ');
  const quiet = { ...STUDIO_TYPE.label, fontWeight: '500', color: palette.inkSoft } as const;

  return (
    <View
      nativeID={rowNativeId(habit.id)}
      style={{ borderBottomWidth: 1, borderBottomColor: palette.border }}
    >
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 8,
          minHeight: 68,
          paddingVertical: 8,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${habit.name} details. ${
            isRestDay ? 'Scheduled rest day' : `${todayCount} of ${todayTarget} ${unitLabel}`
          }, ${streak} day streak`}
          onPress={onOpen}
          style={[
            wholeWords({ ...nameSize, beside: 60 }),
            {
              minHeight: 50,
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignContent: 'center',
              alignItems: 'center',
              columnGap: 14,
              borderRadius: 14,
            },
            webPointer,
          ]}
        >
          <HabitTile icon={habit.icon} color={color} resting={isRestDay} />
          <View style={[wholeWords(nameSize), { gap: 1 }]}>
            <Text
              style={[
                STUDIO_TYPE.name,
                { color: done || isRestDay ? palette.inkSoft : palette.ink },
              ]}
            >
              {habit.name}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                flexWrap: 'wrap',
                columnGap: 8,
              }}
            >
              <Text style={[quiet, { flexShrink: 1 }]}>{facts}</Text>
              {streak > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <Ionicons name="flame" size={13} color={palette.coral} />
                  <Text style={quiet}>{streak}d</Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>

        {isRestDay ? null : (
          <HabitActions
            name={habit.name}
            count={todayCount}
            target={todayTarget}
            onCheckIn={onCheckIn}
            onUndo={onUndo}
          />
        )}
      </View>

      {showHistory ? (
        <View style={{ gap: 8, width: '100%', maxWidth: 420, paddingBottom: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={quiet}>Last 21 days</Text>
            <Text style={quiet}>{metric.hits21} of 21 days hit</Text>
          </View>
          <HabitMatrixStrip ratios={metric.ratios21} color={color} columns={7} />
        </View>
      ) : null}
    </View>
  );
}
