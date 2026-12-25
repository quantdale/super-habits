import React from 'react';
import { Text, View } from 'react-native';
import {
  STUDIO_RADIUS,
  STUDIO_TYPE,
  bigNumber,
  iconWell,
  mixHex,
  useWorldTheme,
} from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { HabitTile } from '@/reboot/components/habits/HabitTile';
import {
  HabitMatrixStrip,
  ProgressBar,
  SectionHeading,
  SegmentBar,
  TactileButton,
} from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { type HabitMetricSummary } from '@/reboot/components/habits/habitVisuals';

/** More steps than this are drawn as one bar. */
const MAX_SEGMENTS = 16;

/** One habit's check-in, streak, 21-day history, monument share, edit and removal. */
export function HabitDetailDialog({
  metric,
  monumentNote,
  onCheckIn,
  onUndo,
  onEdit,
  onRemove,
  onClose,
}: {
  metric: HabitMetricSummary | null;
  monumentNote: string;
  onCheckIn: () => void;
  onUndo: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  const color = metric?.habit.color || palette.green;
  const well = iconWell(color, palette);
  const soft = mixHex(palette.ink, well.bg, 0.72);

  return (
    <V2ModalDialog
      visible={metric !== null}
      animationType={reduceMotion ? 'none' : 'fade'}
      title={metric?.habit.name ?? 'Habit Details'}
      onClose={onClose}
      header={
        <V2DialogHeader
          title={metric?.habit.name ?? 'Habit Details'}
          subtitle={metric ? `${metric.categoryLabel}, ${metric.scheduleLabel}` : undefined}
          closeLabel="Close habit details"
          onClose={onClose}
          leading={
            metric ? (
              <HabitTile icon={metric.habit.icon} color={color} resting={metric.isRestDay} />
            ) : null
          }
        />
      }
      footer={
        <View style={{ gap: 8 }}>
          {metric && !metric.isRestDay ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {metric.todayCount > 0 ? (
                <TactileButton
                  icon="arrow-undo-outline"
                  accessibilityLabel="Undo check-in"
                  tone="surface"
                  size="lg"
                  onPress={onUndo}
                />
              ) : null}
              <TactileButton
                style={{ flex: 1 }}
                size="lg"
                label={
                  metric.done ? 'Completed' : metric.todayTarget > 1 ? 'Check in +1' : 'Check in'
                }
                icon={metric.done ? 'checkmark' : undefined}
                onPress={onCheckIn}
              />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <TactileButton label="Remove" tone="ghost" size="sm" onPress={onRemove} />
            <TactileButton label="Edit" tone="ghost" size="sm" onPress={onEdit} />
          </View>
        </View>
      }
    >
      {metric ? (
        <>
          <View
            style={{
              borderRadius: STUDIO_RADIUS.block,
              backgroundColor: well.bg,
              padding: 20,
              gap: 18,
            }}
          >
            {metric.isRestDay ? (
              <Text style={[STUDIO_TYPE.section, { color: palette.ink }]}>
                Resting today. Your streak is safe.
              </Text>
            ) : (
              <>
                <View
                  accessible
                  accessibilityLabel={`${metric.todayCount} of ${metric.todayTarget} ${metric.habit.unit?.trim() || 'today'}`}
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'baseline',
                    columnGap: 8,
                  }}
                >
                  <Text style={[bigNumber(72), { color: palette.ink }]}>{metric.todayCount}</Text>
                  <Text style={[STUDIO_TYPE.section, { color: soft }]}>
                    of {metric.todayTarget} {metric.habit.unit?.trim() || 'today'}
                  </Text>
                </View>
                {metric.todayTarget <= MAX_SEGMENTS ? (
                  <SegmentBar
                    total={metric.todayTarget}
                    filled={metric.todayCount}
                    color={well.fg}
                    height={14}
                  />
                ) : (
                  <ProgressBar
                    ratio={metric.progressRatio}
                    color={well.fg}
                    trackColor={mixHex(well.fg, well.bg, 0.16)}
                    height={14}
                  />
                )}
              </>
            )}
            <Text style={[STUDIO_TYPE.label, { color: soft }]}>{monumentNote}</Text>
          </View>

          <View>
            <SectionHeading
              title="Last 21 days"
              detail={`${metric.hits21} hit, ${Math.round((metric.hits21 / 21) * 100)}%`}
            />
            <HabitMatrixStrip ratios={metric.ratios21} color={color} columns={7} />
          </View>
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Text style={[STUDIO_TYPE.name, { color: palette.ink }]}>Current streak</Text>
            <Text style={[STUDIO_TYPE.name, { color: palette.ink }]}>
              {metric.streak} {metric.streak === 1 ? 'day' : 'days'}
            </Text>
          </View>
        </>
      ) : null}
    </V2ModalDialog>
  );
}
