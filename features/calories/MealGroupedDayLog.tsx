import { MaterialIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { radius, spacing } from '@/core/theme/designTokens';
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
      style={[
        styles.actionBtn,
        {
          borderColor: tokens.border,
          backgroundColor,
        },
      ]}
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
      <View style={styles.entryRow}>
        <View style={styles.entryMain}>
          <Text
            variant="bodyMd"
            style={[styles.foodName, { color: tokens.text }]}
            numberOfLines={2}
          >
            {entry.food_name}
          </Text>
          <View style={styles.macroLine}>
            <Text variant="caption" tone="muted" style={styles.tabular}>
              P {entry.protein} / C {entry.carbs} / F {entry.fats} g
              {entry.fiber > 0 ? ` · Fi ${entry.fiber}g` : ''}
            </Text>
          </View>
        </View>

        <View style={styles.entryRight}>
          <View
            style={[
              styles.kcalBadge,
              {
                backgroundColor: sectionAccents.calories.tint,
              },
            ]}
          >
            <Text variant="label" style={[styles.tabular, { color: sectionAccents.calories.text }]}>
              {formatKcal(entry.calories)} kcal
            </Text>
          </View>

          <View style={styles.actionsCluster}>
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
      <View style={styles.groupHeaderRow}>
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityLabel={`${section.label} meals`}
          accessibilityState={{ expanded: !collapsed }}
          // RN Web does not map accessibilityState.expanded for role=button, so
          // the disclosure state is forwarded explicitly (screen readers need it).
          aria-expanded={!collapsed}
          style={styles.groupToggleArea}
        >
          <View style={[styles.mealIconBox, { backgroundColor: sectionAccents.calories.tint }]}>
            <MaterialIcons
              name={MEAL_ICONS[section.mealType]}
              size={20}
              color={sectionAccents.calories.text}
            />
          </View>
          <View style={styles.groupTitleBlock}>
            <Text variant="titleMd">{section.label}</Text>
            <Text variant="caption" tone="muted">
              {formatMealCount(section.entries.length)}
            </Text>
          </View>
          <Text variant="label" style={[styles.groupKcal, { color: tokens.textMuted }]}>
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
            style={[
              styles.mealAddBtn,
              {
                backgroundColor: tokens.surfaceSunken,
                borderColor: tokens.border,
              },
            ]}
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
      <View style={styles.sectionHeader}>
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

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 2,
    paddingHorizontal: 2,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.md,
  },
  groupToggleArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
  },
  mealIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  groupKcal: {
    fontVariant: ['tabular-nums'],
  },
  mealAddBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  entryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 3,
  },
  entryMain: {
    flex: 1,
    minWidth: 150,
    gap: 2,
  },
  foodName: {
    fontWeight: '600',
  },
  macroLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  entryRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  kcalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  actionsCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
