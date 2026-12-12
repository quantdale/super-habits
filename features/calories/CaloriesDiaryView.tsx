import { useState } from 'react';
import { View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { Button } from '@/core/ui/Button';
import { Text } from '@/core/ui/Text';
import { CopyDayModal, DiaryDayNavigator } from './DiaryDayNavigator';
import { MealGroupedDayLog } from './MealGroupedDayLog';
import type { MealGroup } from './MealGroupedDayLog';
import type { CalorieEntry, DailySummary, MealType } from './types';

type Props = {
  accentColor: string;
  groups: MealGroup[];
  collapsedMeals: Partial<Record<MealType, boolean>>;
  /** Diary day selection owned by CaloriesScreen; entries follow it. */
  selectedDateKey: string;
  /** Daily summaries (ASC by dateKey) feeding the navigator's logged dots. */
  summaries: DailySummary[];
  /** Last copy-day outcome, surfaced as inline status text. */
  copyStatus: string | null;
  /** Write failure surfaced beside the day log (never a silent failed delete). */
  error?: string | null;
  onManualAdd: (query: string, mealType?: MealType) => void;
  onToggleGroup: (mealType: MealType) => void;
  onSelectDate: (dateKey: string) => void;
  onCopyFromDay: (sourceDateKey: string) => void;
  onEditEntry: (entry: CalorieEntry) => void;
  onDeleteEntry: (entry: CalorieEntry) => void;
};

/**
 * Diary mode (Momentum Mosaic Nutrition Studio):
 * Day navigator + compact meal-grouped diary cards in the primary column,
 * while Quick log and Daily macro breakdown anchor the secondary rail.
 */
export function CaloriesDiaryView({
  accentColor,
  groups,
  collapsedMeals,
  selectedDateKey,
  summaries,
  copyStatus,
  error,
  onManualAdd,
  onToggleGroup,
  onSelectDate,
  onCopyFromDay,
  onEditEntry,
  onDeleteEntry,
}: Props) {
  const { tokens } = useAppTheme();
  const [copyModalVisible, setCopyModalVisible] = useState(false);

  return (
    <>
      <ScreenSection accessibilityLabel="Daily log">
        <View className="mb-4">
          <DiaryDayNavigator
            selectedDateKey={selectedDateKey}
            summaries={summaries}
            onSelectDate={onSelectDate}
            onCopyDay={() => setCopyModalVisible(true)}
          />
          {copyStatus ? (
            <Text
              className="mt-2 px-1 text-xs"
              style={{ color: tokens.textMuted }}
              accessibilityLabel="Copy day status"
            >
              {copyStatus}
            </Text>
          ) : null}
        </View>
        <MealGroupedDayLog
          groups={groups}
          collapsedMeals={collapsedMeals}
          accentColor={accentColor}
          dateKey={selectedDateKey}
          error={error}
          onAddToMeal={(meal) => onManualAdd('', meal)}
          emptyAction={
            <Button
              label="Add entry"
              icon="add"
              color={accentColor}
              onPress={() => onManualAdd('')}
            />
          }
          onToggleGroup={onToggleGroup}
          onEditEntry={onEditEntry}
          onDeleteEntry={onDeleteEntry}
        />
      </ScreenSection>

      <CopyDayModal
        visible={copyModalVisible}
        summaries={summaries}
        targetDateKey={selectedDateKey}
        onCopy={onCopyFromDay}
        onClose={() => setCopyModalVisible(false)}
      />
    </>
  );
}
