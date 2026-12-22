import React from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MONO_FONT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { HabitProgressMedallion } from '@/reboot/components/habits/HabitProgressMedallion';
import {
  HabitMatrixStrip,
  KickerLabel,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { type HabitMetricSummary } from '@/reboot/components/habits/habitVisuals';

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
  const { width } = useWindowDimensions();
  const compact = width < 480;

  return (
    <V2ModalDialog
      visible={metric !== null}
      animationType={reduceMotion ? 'none' : 'fade'}
      title={metric?.habit.name ?? 'Habit Details'}
      scroll
      backdropStyle={{ padding: compact ? 6 : 20 }}
      onClose={onClose}
    >
      {metric ? (
        <TactileCard
          variant="hero"
          style={{ width: '100%', maxWidth: 480, padding: compact ? 16 : 24, gap: 18 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <HabitProgressMedallion
              icon={metric.habit.icon}
              color={metric.habit.color || palette.green}
              ratio={metric.progressRatio}
              done={metric.done}
              isRestDay={metric.isRestDay}
              size={64}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text
                accessibilityRole="header"
                style={[STUDIO_TYPE.section, { fontSize: 20, color: palette.ink }]}
              >
                {metric.habit.name}
              </Text>
              <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>
                {metric.categoryLabel} · {metric.scheduleLabel}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close habit details"
              onPress={onClose}
              style={[
                {
                  width: 44,
                  height: 44,
                  alignSelf: 'flex-start',
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons name="close" size={24} color={palette.inkSoft} />
            </Pressable>
          </View>

          {metric.isRestDay ? (
            <Text style={[STUDIO_TYPE.body, { color: palette.inkSoft }]}>
              Resting today. Your streak is safe.
            </Text>
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {metric.todayCount > 0 ? (
                <TactileButton
                  icon="arrow-undo"
                  accessibilityLabel="Undo check-in"
                  tone="surface"
                  onPress={onUndo}
                />
              ) : null}
              <View style={{ flex: 1 }}>
                <TactileButton
                  fullWidth
                  label={
                    metric.done ? 'Completed' : metric.todayTarget > 1 ? 'Check in +1' : 'Check In'
                  }
                  icon={metric.done ? 'checkmark-circle' : 'add-circle'}
                  tone="green"
                  onPress={onCheckIn}
                />
              </View>
            </View>
          )}

          <View
            style={{
              flexDirection: 'row',
              paddingVertical: 12,
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: palette.border,
            }}
          >
            {(
              [
                ['TODAY', `${metric.todayCount}/${metric.todayTarget}`, palette.ink],
                ['STREAK', `${metric.streak}d`, palette.coral],
                ['21-DAY', `${metric.hits21}/21`, palette.ink],
              ] as const
            ).map(([name, value, color]) => (
              <View key={name} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 20, color }}>
                  {value}
                </Text>
                <KickerLabel color={palette.inkSoft}>{name}</KickerLabel>
              </View>
            ))}
          </View>

          <View style={{ gap: 8 }}>
            <View
              style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <KickerLabel color={palette.inkSoft}>LAST 21 DAYS</KickerLabel>
              <Text style={[STUDIO_TYPE.label, { fontSize: 12, color: palette.inkSoft }]}>
                {Math.round((metric.hits21 / 21) * 100)}% consistency
              </Text>
            </View>
            <HabitMatrixStrip
              ratios={metric.ratios21}
              color={metric.habit.color || palette.green}
              columns={7}
            />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="business-outline" size={16} color={palette.inkSoft} />
            <Text style={[STUDIO_TYPE.label, { flex: 1, color: palette.inkSoft }]}>
              {monumentNote}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
            <TactileButton label="Remove" icon="trash" tone="ghost" onPress={onRemove} />
            <TactileButton label="Edit" icon="pencil" tone="surface" onPress={onEdit} />
          </View>
        </TactileCard>
      ) : null}
    </V2ModalDialog>
  );
}
