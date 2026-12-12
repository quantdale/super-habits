import { MaterialIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Card } from '@/core/ui/Card';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { Text } from '@/core/ui/Text';
import { ValidationError } from '@/core/ui/ValidationError';
import { formatDayContextLabel, formatKcal } from './caloriesFormat';
import type { CalorieEntry, MealType } from './types';

export type MealGroup = {
  mealType: MealType;
  label: string;
  entries: CalorieEntry[];
  totalCalories: number;
};

/** Material glyph per meal group: emoji-free, icon-led section headers. */
const MEAL_ICONS: Record<MealType, keyof typeof MaterialIcons.glyphMap> = {
  breakfast: 'free-breakfast',
  lunch: 'lunch-dining',
  dinner: 'dinner-dining',
  snack: 'cookie',
};

function EntryActionButton({
  icon,
  accessibilityLabel,
  iconColor,
  backgroundColor,
  onPress,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  accessibilityLabel: string;
  iconColor: string;
  backgroundColor: string;
  onPress: () => void;
}) {
  const { tokens } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      className="h-[44px] w-[44px] items-center justify-center rounded-2xl border active:opacity-85"
      style={{
        borderColor: tokens.border,
        backgroundColor,
      }}
    >
      <MaterialIcons name={icon} size={17} color={iconColor} />
    </Pressable>
  );
}

function formatMealCount(count: number) {
  return count === 1 ? '1 item' : `${count} items`;
}

const CalorieEntryRow = memo(
  function CalorieEntryRow({
    entry,
    onEdit,
    onDelete,
  }: {
    entry: CalorieEntry;
    onEdit: (entry: CalorieEntry) => void;
    onDelete: (entry: CalorieEntry) => void;
  }) {
    const { tokens, sectionAccents } = useAppTheme();

    return (
      <View className="flex-row flex-wrap items-center justify-between gap-2 px-3 py-[11px]">
        <View className="min-w-[150px] flex-1 gap-0.5">
          <Text
            variant="bodyMd"
            className="font-semibold"
            style={{ color: tokens.text }}
            numberOfLines={2}
          >
            {entry.food_name}
          </Text>
          <View className="flex-row items-center">
            <Text variant="caption" tone="muted" className="tabular-nums">
              P {entry.protein} / C {entry.carbs} / F {entry.fats} g
              {entry.fiber > 0 ? ` · Fi ${entry.fiber}g` : ''}
            </Text>
          </View>
        </View>

        <View className="shrink-0 flex-row items-center gap-2">
          <View
            className="rounded-full px-[10px] py-[5px]"
            style={{ backgroundColor: sectionAccents.calories.tint }}
          >
            <Text
              variant="label"
              className="tabular-nums"
              style={{ color: sectionAccents.calories.text }}
            >
              {formatKcal(entry.calories)} kcal
            </Text>
          </View>

          <View className="flex-row items-center gap-1.5">
            <EntryActionButton
              icon="edit"
              accessibilityLabel={`Edit ${entry.food_name}`}
              iconColor={sectionAccents.calories.text}
              backgroundColor={tokens.surface}
              onPress={() => onEdit(entry)}
            />
            <EntryActionButton
              icon="delete-outline"
              accessibilityLabel={`Delete ${entry.food_name}`}
              iconColor={tokens.dangerText}
              backgroundColor={tokens.dangerBackground}
              onPress={() => onDelete(entry)}
            />
          </View>
        </View>
      </View>
    );
  },
  (prev, next) =>
    prev.entry.id === next.entry.id &&
    prev.entry.food_name === next.entry.food_name &&
    prev.entry.calories === next.entry.calories &&
    prev.entry.protein === next.entry.protein &&
    prev.entry.carbs === next.entry.carbs &&
    prev.entry.fats === next.entry.fats &&
    prev.entry.fiber === next.entry.fiber &&
    prev.onEdit === next.onEdit &&
    prev.onDelete === next.onDelete,
);

function MealGroupCard({
  section,
  collapsed,
  onToggle,
  onAddToMeal,
  onEdit,
  onDelete,
}: {
  section: MealGroup;
  collapsed: boolean;
  onToggle: () => void;
  onAddToMeal?: (mealType: MealType) => void;
  onEdit: (entry: CalorieEntry) => void;
  onDelete: (entry: CalorieEntry) => void;
}) {
  const { tokens, sectionAccents } = useAppTheme();

  return (
    <Card className="mb-3" innerClassName="p-0">
      <View className="flex-row items-center pr-3">
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityLabel={`${section.label} meals`}
          accessibilityState={{ expanded: !collapsed }}
          // RN Web does not map accessibilityState.expanded for role=button, so
          // the disclosure state is forwarded explicitly (screen readers need it).
          aria-expanded={!collapsed}
          className="min-w-0 flex-1 flex-row items-center gap-3 px-3 py-3 active:opacity-85"
        >
          <View
            className="h-[38px] w-[38px] items-center justify-center rounded-2xl"
            style={{ backgroundColor: sectionAccents.calories.tint }}
          >
            <MaterialIcons
              name={MEAL_ICONS[section.mealType]}
              size={20}
              color={sectionAccents.calories.text}
            />
          </View>
          <View className="min-w-0 flex-1">
            <Text variant="titleMd">{section.label}</Text>
            <Text variant="caption" tone="muted">
              {formatMealCount(section.entries.length)}
            </Text>
          </View>
          <Text variant="label" className="tabular-nums" style={{ color: tokens.textMuted }}>
            {formatKcal(section.totalCalories)} kcal
          </Text>
          <MaterialIcons
            name={collapsed ? 'expand-more' : 'expand-less'}
            size={20}
            color={tokens.iconMuted}
          />
        </Pressable>

        {onAddToMeal ? (
          <Pressable
            onPress={() => onAddToMeal(section.mealType)}
            accessibilityRole="button"
            accessibilityLabel={`Add food to ${section.label}`}
            hitSlop={4}
            className="ml-1 h-[44px] w-[44px] items-center justify-center rounded-xl border active:opacity-85"
            style={{
              backgroundColor: tokens.surfaceSunken,
              borderColor: tokens.border,
            }}
          >
            <MaterialIcons name="add" size={18} color={tokens.text} />
          </Pressable>
        ) : null}
      </View>

      {!collapsed ? (
        <View style={{ borderTopWidth: 1, borderTopColor: tokens.border }}>
          {section.entries.map((entry, index) => (
            <View
              key={entry.id}
              style={index > 0 ? { borderTopWidth: 1, borderTopColor: tokens.border } : undefined}
            >
              <CalorieEntryRow entry={entry} onEdit={onEdit} onDelete={onDelete} />
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

type Props = {
  groups: MealGroup[];
  collapsedMeals: Partial<Record<MealType, boolean>>;
  accentColor: string;
  /** Optional date key shown in the "Food diary" section header. */
  dateKey?: string;
  /** Write failure surfaced beside the log (never a silent failed delete). */
  error?: string | null;
  /** Optional single action for the empty state (diary mode offers manual add). */
  emptyAction?: ReactNode;
  /** Optional per-meal quick-add handler (+ button on each meal card). */
  onAddToMeal?: (mealType: MealType) => void;
  onToggleGroup: (mealType: MealType) => void;
  onEditEntry: (entry: CalorieEntry) => void;
  onDeleteEntry: (entry: CalorieEntry) => void;
};

/**
 * Compact Meal Diary Cards (Momentum Mosaic Nutrition Studio):
 * Shared anatomy for both Form and Diary modes with a "Food diary" header,
 * compact meal group cards, inline P/C/F + kcal badges, and direct edit/delete.
 */
export function MealGroupedDayLog({
  groups,
  collapsedMeals,
  accentColor,
  dateKey,
  error,
  emptyAction,
  onAddToMeal,
  onToggleGroup,
  onEditEntry,
  onDeleteEntry,
}: Props) {
  return (
    <>
      <View className="mb-[10px] flex-row items-baseline justify-between px-0.5">
        <Text variant="titleMd">Food diary</Text>
        {dateKey ? (
          <Text variant="caption" tone="muted">
            {formatDayContextLabel(dateKey)}
          </Text>
        ) : null}
      </View>
      <ValidationError message={error ?? null} />
      {groups.length === 0 ? (
        <EmptyStateCard
          accentColor={accentColor}
          className="mb-0"
          title="No meals logged on this day"
          description="Log food above, or copy a previous day to start this one."
        >
          {emptyAction}
        </EmptyStateCard>
      ) : (
        groups.map((section) => (
          <MealGroupCard
            key={section.mealType}
            section={section}
            collapsed={collapsedMeals[section.mealType] ?? false}
            onToggle={() => onToggleGroup(section.mealType)}
            onAddToMeal={onAddToMeal}
            onEdit={onEditEntry}
            onDelete={onDeleteEntry}
          />
        ))
      )}
    </>
  );
}
