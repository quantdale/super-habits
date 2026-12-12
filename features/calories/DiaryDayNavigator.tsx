import { Text } from '@/core/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { Modal } from '@/core/ui/Modal';
import { addLocalDays, dateKeyToLocalDate, toDateKey } from '@/lib/time';
import type { DailySummary } from './types';

function shortWeekday(dateKey: string): string {
  return dateKeyToLocalDate(dateKey).toLocaleDateString('en-US', { weekday: 'narrow' });
}

function dayNumber(dateKey: string): number {
  return dateKeyToLocalDate(dateKey).getDate();
}

function formatNavLabel(dateKey: string): string {
  const d = dateKeyToLocalDate(dateKey);
  const today = toDateKey();
  if (dateKey === today) return 'Today';
  if (dateKey === addLocalDays(today, -1)) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/**
 * Monday-start calendar week containing `selectedDateKey`.
 */
function buildWeekStrip(selectedDateKey: string): string[] {
  const selected = dateKeyToLocalDate(selectedDateKey);
  const weekdayMonday = (selected.getDay() + 6) % 7;
  const monday = new Date(selected);
  monday.setDate(selected.getDate() - weekdayMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toDateKey(d);
  });
}

type Props = {
  visible: boolean;
  summaries: DailySummary[];
  targetDateKey: string;
  onCopy: (sourceDateKey: string) => void;
  onClose: () => void;
};

/** Pick a previous logged day to duplicate into the diary's selected day. */
export function CopyDayModal({ visible, summaries, targetDateKey, onCopy, onClose }: Props) {
  const { tokens, sectionAccents } = useAppTheme();

  const candidates = useMemo(() => {
    const today = toDateKey();
    return summaries
      .filter((s) => s.totalCalories > 0 && s.dateKey < targetDateKey && s.dateKey <= today)
      .slice(-14)
      .reverse();
  }, [summaries, targetDateKey]);

  return (
    <Modal title="Copy a previous day" visible={visible} onClose={onClose} scroll>
      <Text className="mb-3 text-xs" style={{ color: tokens.textMuted }}>
        Copies every entry from the chosen day into {formatNavLabel(targetDateKey).toLowerCase()} as
        new entries.
      </Text>
      {candidates.length === 0 ? (
        <EmptyStateCard
          accentColor={sectionAccents.calories.fill}
          title="No earlier logged days"
          description="Log food on a previous day first, then copy it here."
        />
      ) : (
        <View className="gap-2 pb-2">
          {candidates.map((summary) => (
            <Pressable
              key={summary.dateKey}
              onPress={() => {
                onCopy(summary.dateKey);
                onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel={`Copy ${formatNavLabel(summary.dateKey)} into ${formatNavLabel(targetDateKey)}`}
              className="flex-row items-center justify-between rounded-2xl px-4 py-3"
              style={{ backgroundColor: sectionAccents.calories.tint }}
            >
              <Text className="text-sm font-medium" style={{ color: tokens.text }}>
                {formatNavLabel(summary.dateKey)}
              </Text>
              <View className="flex-row items-center gap-2">
                <Text className="text-xs" style={{ color: tokens.textMuted }}>
                  {Math.round(summary.totalCalories)} kcal
                </Text>
                <MaterialIcons name="content-copy" size={16} color={tokens.textMuted} />
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </Modal>
  );
}

export function CopyDayButton({ onPress }: { onPress: () => void }) {
  return <Button label="Copy a previous day" variant="ghost" size="sm" onPress={onPress} />;
}

type NavigatorProps = {
  selectedDateKey: string;
  summaries: DailySummary[];
  onSelectDate: (dateKey: string) => void;
  onCopyDay: () => void;
};

/**
 * Momentum Mosaic day navigator: prev/next buttons, Monday-start week strip
 * with mint active highlight and logged-day dots, plus copy-day shortcut.
 */
export function DiaryDayNavigator({
  selectedDateKey,
  summaries,
  onSelectDate,
  onCopyDay,
}: NavigatorProps) {
  const { tokens, sectionAccents } = useAppTheme();
  const colorText = sectionAccents.calories.text;
  const today = toDateKey();

  const weekStrip = useMemo(() => buildWeekStrip(selectedDateKey), [selectedDateKey]);
  const loggedDays = useMemo(() => {
    const set = new Set<string>();
    for (const s of summaries) {
      if (s.totalCalories > 0) set.add(s.dateKey);
    }
    return set;
  }, [summaries]);

  const selectedSummary = summaries.find((s) => s.dateKey === selectedDateKey);

  return (
    <Card className="mb-0">
      <View className="mb-3 flex-row items-center justify-between gap-2">
        <Pressable
          onPress={() => onSelectDate(addLocalDays(selectedDateKey, -1))}
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          className="h-11 w-11 items-center justify-center rounded-2xl border active:opacity-85"
          style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceSunken }}
        >
          <MaterialIcons name="chevron-left" size={20} color={tokens.text} />
        </Pressable>

        <View className="min-w-0 flex-1 items-center gap-0.5">
          <View className="flex-row items-center gap-1.5">
            <Text variant="titleMd">{formatNavLabel(selectedDateKey)}</Text>
            <Pressable
              onPress={() => onSelectDate(today)}
              disabled={selectedDateKey === today}
              accessibilityRole="button"
              accessibilityLabel="Jump to today"
              accessibilityState={{ disabled: selectedDateKey === today }}
              className="rounded-full px-[9px] py-[3px] active:opacity-85"
              style={{
                backgroundColor: sectionAccents.calories.tint,
                opacity: selectedDateKey === today ? 0.45 : 1,
              }}
            >
              <Text variant="caption" className="font-bold" style={{ color: colorText }}>
                Today
              </Text>
            </Pressable>
          </View>
          <Text variant="caption" tone="muted" numberOfLines={1} className="tabular-nums">
            {selectedSummary
              ? `${Math.round(selectedSummary.totalCalories)} kcal · P ${Math.round(selectedSummary.totalProtein)}g · C ${Math.round(selectedSummary.totalCarbs)}g · F ${Math.round(selectedSummary.totalFats)}g`
              : 'No entries logged on this day.'}
          </Text>
        </View>

        <Pressable
          onPress={() => onSelectDate(addLocalDays(selectedDateKey, 1))}
          accessibilityRole="button"
          accessibilityLabel="Next day"
          disabled={selectedDateKey >= today}
          className="h-11 w-11 items-center justify-center rounded-2xl border active:opacity-85"
          style={{
            borderColor: tokens.border,
            backgroundColor: tokens.surfaceSunken,
            opacity: selectedDateKey >= today ? 0.38 : 1,
          }}
        >
          <MaterialIcons name="chevron-right" size={20} color={tokens.text} />
        </Pressable>
      </View>

      <View className="mb-2 flex-row justify-between gap-1">
        {weekStrip.map((dateKey) => {
          const isSelected = dateKey === selectedDateKey;
          const isFuture = dateKey > today;
          const logged = loggedDays.has(dateKey);
          return (
            <Pressable
              key={dateKey}
              onPress={() => !isFuture && onSelectDate(dateKey)}
              accessibilityRole="button"
              accessibilityLabel={`Select ${formatNavLabel(dateKey)}`}
              accessibilityState={{ selected: isSelected }}
              disabled={isFuture}
              className="min-w-[36px] flex-1 items-center gap-[3px] rounded-2xl py-[7px] active:opacity-85"
              style={{
                backgroundColor: isSelected ? MODULE_TILES.nutrition.tile : 'transparent',
                opacity: isFuture ? 0.4 : 1,
              }}
            >
              <Text
                variant="caption"
                className="font-bold uppercase"
                style={{
                  color: isSelected ? MODULE_TILES.nutrition.ink : tokens.textMuted,
                  fontSize: 10,
                }}
              >
                {shortWeekday(dateKey)}
              </Text>
              <Text
                variant="bodyMd"
                className="font-bold tabular-nums"
                style={{
                  color: isSelected ? MODULE_TILES.nutrition.ink : tokens.text,
                }}
              >
                {dayNumber(dateKey)}
              </Text>
              <View
                className="h-[5px] w-[5px] rounded-full"
                style={{
                  backgroundColor: logged
                    ? isSelected
                      ? MODULE_TILES.nutrition.onTileFill
                      : colorText
                    : 'transparent',
                }}
              />
            </Pressable>
          );
        })}
      </View>

      <View className="items-start">
        <CopyDayButton onPress={onCopyDay} />
      </View>
    </Card>
  );
}
