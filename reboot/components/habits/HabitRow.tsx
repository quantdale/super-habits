import React, { useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HabitProgressMedallion } from '@/reboot/components/habits/HabitProgressMedallion';
import {
  DISPLAY_FONT,
  MONO_FONT,
  STUDIO_LAYOUT,
  STUDIO_TYPE,
  pickOnFillInk,
  useWorldTheme,
} from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { HabitMatrixStrip } from '@/reboot/components/TactileKit';
import { rowNativeId } from '@/reboot/components/rowFocus';
import { wholeWords } from '@/reboot/components/wholeWords';
import {
  resolveAccessibleAccentText,
  type HabitMetricSummary,
} from '@/reboot/components/habits/habitVisuals';

const webPointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;

/** Outlined while due, filled with the habit colour when done. */
function CheckInButton({
  done,
  target,
  color,
  accessibilityLabel,
  onPress,
}: {
  done: boolean;
  target: number;
  color: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  const [pressed, setPressed] = useState(false);
  const lip = pressed && !reduceMotion ? 2 : 4;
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
          minWidth: done ? 48 : target > 1 ? 60 : 84,
          minHeight: 48,
          paddingHorizontal: 10,
          marginTop: 4 - lip,
          borderRadius: 15,
          borderWidth: 2,
          borderBottomWidth: lip,
          borderColor: color,
          borderBottomColor: done ? 'rgba(0,0,0,0.3)' : color,
          backgroundColor: done ? color : `${color}1F`,
          alignItems: 'center',
          justifyContent: 'center',
        },
        webPointer,
      ]}
    >
      {done ? (
        <Ionicons name="checkmark" size={22} color={pickOnFillInk(color)} />
      ) : (
        <Text
          style={{
            fontFamily: DISPLAY_FONT,
            fontWeight: '800',
            fontSize: target > 1 ? 17 : 14,
            color: palette.ink,
          }}
        >
          {target > 1 ? '+1' : 'Check in'}
        </Text>
      )}
    </Pressable>
  );
}

/** Undo and check-in for one habit: the same controls and names on Today and Habits. */
export function HabitActions({
  name,
  count,
  target,
  color,
  stacked,
  onCheckIn,
  onUndo,
}: {
  name: string;
  count: number;
  target: number;
  color: string;
  stacked?: boolean;
  onCheckIn: () => void;
  onUndo: () => void;
}) {
  const { palette } = useWorldTheme();
  const done = count >= target;
  return (
    <View
      style={{
        flexDirection: stacked ? 'column-reverse' : 'row',
        alignItems: stacked ? 'flex-end' : 'center',
        gap: stacked ? 6 : 2,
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
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
            },
            webPointer,
          ]}
        >
          <Ionicons name="arrow-undo" size={18} color={palette.inkSoft} />
        </Pressable>
      ) : null}
      <CheckInButton
        done={done}
        target={target}
        color={color}
        accessibilityLabel={
          done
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
  first,
  compact,
  showHistory,
  onOpen,
  onCheckIn,
  onUndo,
}: {
  metric: HabitMetricSummary;
  first: boolean;
  compact: boolean;
  showHistory: boolean;
  onOpen: () => void;
  onCheckIn: () => void;
  onUndo: () => void;
}) {
  const { palette } = useWorldTheme();
  const { fontScale } = useWindowDimensions();
  const nameSize = { text: metric.habit.name, fontSize: 16, fontScale };
  const { habit, todayCount, todayTarget, isRestDay, done, streak } = metric;
  const color = habit.color || palette.green;
  const unitLabel = habit.unit?.trim() || 'today';
  const rhythm = [
    habit.category === 'anytime' ? null : metric.categoryLabel,
    metric.scheduleLabel === 'Every day' ? null : metric.scheduleLabel,
  ]
    .filter(Boolean)
    .join(' · ');
  const canUndo = !isRestDay && todayCount > 0;
  // Long names need the width more than the row needs to stay short.
  const stackActions = compact && canUndo && habit.name.length > 30;

  return (
    <View
      nativeID={rowNativeId(habit.id)}
      style={{
        borderTopWidth: first ? 0 : 1,
        borderTopColor: palette.border,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 11,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${habit.name} details. ${
            isRestDay ? 'Scheduled rest day' : `${todayCount} of ${todayTarget} ${unitLabel}`
          }, ${streak} day streak`}
          onPress={onOpen}
          style={[
            wholeWords({ ...nameSize, beside: 62 }),
            {
              minHeight: 50,
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignContent: 'center',
              alignItems: 'center',
              columnGap: 12,
              borderRadius: 14,
            },
            webPointer,
          ]}
        >
          <HabitProgressMedallion
            icon={habit.icon}
            color={color}
            ratio={metric.progressRatio}
            done={done}
            isRestDay={isRestDay}
            size={compact ? 44 : 50}
          />
          <View style={[wholeWords(nameSize), { gap: 3 }]}>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: 16,
                lineHeight: 20,
                color: done || isRestDay ? palette.inkSoft : palette.ink,
              }}
            >
              {habit.name}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                flexWrap: 'wrap',
                columnGap: 9,
                rowGap: 1,
              }}
            >
              <Text
                style={[
                  STUDIO_TYPE.label,
                  {
                    flexShrink: 1,
                    color:
                      done && !isRestDay
                        ? resolveAccessibleAccentText(color, palette.surface, palette.inkSoft)
                        : palette.inkSoft,
                  },
                ]}
              >
                {isRestDay ? 'Scheduled rest day' : `${todayCount}/${todayTarget} ${unitLabel}`}
              </Text>
              {streak > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Ionicons name="flame" size={13} color={palette.coral} />
                  <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>{streak}d</Text>
                </View>
              ) : null}
              {rhythm ? (
                <Text style={[STUDIO_TYPE.label, { fontWeight: '500', color: palette.inkSoft }]}>
                  {rhythm}
                </Text>
              ) : null}
            </View>
          </View>
        </Pressable>

        {isRestDay ? null : (
          <HabitActions
            name={habit.name}
            count={todayCount}
            target={todayTarget}
            color={color}
            stacked={stackActions}
            onCheckIn={onCheckIn}
            onUndo={onUndo}
          />
        )}
      </View>

      {showHistory ? (
        <View style={{ gap: 6, width: '100%', maxWidth: 420, paddingBottom: 15 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={[STUDIO_TYPE.label, { fontSize: 11, color: palette.inkSoft }]}>
              LAST 21 DAYS
            </Text>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '700',
                fontSize: 11,
                color: palette.inkSoft,
              }}
            >
              {metric.hits21}/21 days hit
            </Text>
          </View>
          <HabitMatrixStrip ratios={metric.ratios21} color={color} columns={7} />
        </View>
      ) : null}
    </View>
  );
}
