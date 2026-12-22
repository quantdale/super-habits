import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CalorieEntry } from '@/core/db/types';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { LivingCulinaryTable, LowPolyBentoDish } from '@/reboot/components/LivingCulinaryTable';
import { TactileButton, TactileCard, WaterVesselWidget } from '@/reboot/components/TactileKit';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { FoodIconTile } from '@/reboot/nutrition/FoodAtlasCard';
import { matchFoodIconForMealName } from '@/reboot/nutrition/foodAtlas';
import { LogFoodSheet, type LogFoodView, type MealDraft } from '@/reboot/nutrition/LogFoodSheet';
import { MEAL_COURSES, macroSummary, suggestedCourse } from '@/reboot/nutrition/mealLogging';
import { computeCulinaryTableState, type MealCourseId } from '@/reboot/progression/livingWorlds';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { STUDIO_LAYOUT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';

const MEALS_HEADING_ID = 'nutrition-meals-heading';
/** Space under the bars in the 7-day chart: padding, the day label and its gap. */
const CHART_PADDING = 8;
const CHART_GAP = 4;
const BAR_BASE = CHART_PADDING + STUDIO_TYPE.label.lineHeight + CHART_GAP;
const pointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;

/** Removing a meal also removes the button that opened the dialog, so give focus a home. */
function focusMealsHeading() {
  if (Platform.OS !== 'web') return;
  // After the dialog's own restore, which finds nothing to go back to.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => document.getElementById(MEALS_HEADING_ID)?.focus()),
  );
}

export function FlavorKitchenScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { openSettings } = useAppNavigation();
  const { playSound, triggerBurst, showError } = useRebootFX();
  const { width } = useWindowDimensions();
  // The rail takes its share before the content can hold two columns.
  const contentWidth =
    width >= STUDIO_LAYOUT.railBreakpoint
      ? width - STUDIO_LAYOUT.railWidth - STUDIO_LAYOUT.wideGutter * 2
      : width - STUDIO_LAYOUT.gutter * 2;
  const isWide = contentWidth >= 740;

  const [logSheet, setLogSheet] = useState<{ course: MealCourseId; view: LogFoodView } | null>(
    null,
  );
  const savingMealRef = useRef(false);
  const [trendChoice, setTrendChoice] = useState<boolean | null>(null);
  const showTrend = trendChoice ?? isWide;
  const [confirmDeleteMeal, setConfirmDeleteMeal] = useState<CalorieEntry | null>(null);
  const [removing, setRemoving] = useState(false);
  const removingRef = useRef(false);
  const removedRef = useRef(false);
  const [mealPulseKey, setMealPulseKey] = useState(0);
  const [coursePulseMap, setCoursePulseMap] = useState<Partial<Record<MealCourseId, number>>>({});

  const table = useMemo(
    () => computeCulinaryTableState(data.calorieEntries, data.calorieGoal, data.waterCups, 8),
    [data.calorieEntries, data.calorieGoal, data.waterCups],
  );

  const openLog = (
    view: LogFoodView = 'entry',
    course: MealCourseId = suggestedCourse(new Date().getHours()),
  ) => setLogSheet({ course, view });

  const closeLog = () => {
    if (!savingMealRef.current) setLogSheet(null);
  };

  const handleLogged = (meal: MealDraft, source: 'entry' | 'pantry') => {
    setMealPulseKey((k) => k + 1);
    setCoursePulseMap((prev) => ({ ...prev, [meal.mealType]: (prev[meal.mealType] ?? 0) + 1 }));
    playSound('combo');
    // The pantry stays open and confirms in place, where the toast would be covered.
    if (source === 'entry') {
      triggerBurst({
        title: 'Food logged',
        subtitle: `${meal.foodName} · ${meal.calories.toLocaleString()} kcal`,
        color: palette.amber,
      });
    }
  };

  const removeMeal = async () => {
    const target = confirmDeleteMeal;
    if (!target || removingRef.current) return;
    removingRef.current = true;
    setRemoving(true);
    try {
      await data.removeMeal(target.id);
      removedRef.current = true;
      setConfirmDeleteMeal(null);
    } catch (err) {
      showError('Could not remove meal', getSaveFailureMessage(err, 'Failed to remove meal.'));
    } finally {
      removingRef.current = false;
      setRemoving(false);
    }
  };

  useEffect(() => {
    if (confirmDeleteMeal || !removedRef.current) return;
    removedRef.current = false;
    focusMealsHeading();
  }, [confirmDeleteMeal]);

  const label = { ...STUDIO_TYPE.label, color: palette.inkSoft };
  const water = (
    <WaterVesselWidget
      cups={data.waterCups}
      goalCups={8}
      onAddCup={data.addWaterCup}
      onRemoveCup={data.removeWaterCup}
    />
  );

  const meals = (
    <TactileCard style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <Text
          nativeID={MEALS_HEADING_ID}
          accessibilityRole="header"
          {...(Platform.OS === 'web' ? { tabIndex: -1, 'aria-level': 2 } : null)}
          style={{ ...STUDIO_TYPE.section, color: palette.ink }}
        >
          Today’s meals
        </Text>
        <View style={{ flexDirection: 'row', marginRight: -10 }}>
          <TactileButton
            label="Recent"
            icon={isWide ? 'time-outline' : undefined}
            accessibilityLabel="Log a recent or saved meal"
            tone="ghost"
            size="sm"
            onPress={() => openLog('recent')}
          />
          <TactileButton
            label="Pantry"
            icon={isWide ? 'grid-outline' : undefined}
            accessibilityLabel="Browse the food pantry"
            tone="ghost"
            size="sm"
            onPress={() => openLog('pantry')}
          />
        </View>
      </View>

      {MEAL_COURSES.map(({ id, label: name }) => {
        const course = table.courses[id];
        return (
          <View key={id} style={{ borderTopWidth: 1, borderColor: palette.border }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Log ${name}, ${course.count} ${
                course.count === 1 ? 'entry' : 'entries'
              }, ${course.totalCalories.toLocaleString()} kcal`}
              onPress={() => {
                playSound('tap');
                openLog('entry', id);
              }}
              style={[
                {
                  minHeight: 52,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 4,
                },
                pointer,
              ]}
            >
              <LowPolyBentoDish course={course} pulseKey={coursePulseMap[id] ?? 0} />
              <Text style={{ ...STUDIO_TYPE.body, flex: 1, fontWeight: '800', color: palette.ink }}>
                {name}
              </Text>
              {course.count ? (
                <Text style={{ ...STUDIO_TYPE.body, fontWeight: '800', color: palette.ink }}>
                  {course.totalCalories.toLocaleString()} kcal
                </Text>
              ) : null}
              <View style={{ width: 44, alignItems: 'center' }}>
                <Ionicons name="add-circle" size={24} color={palette.amber} />
              </View>
            </Pressable>

            {course.entries.map((entry) => (
              <View
                key={entry.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingLeft: 10,
                  paddingBottom: 6,
                }}
              >
                <FoodIconTile
                  foodId={matchFoodIconForMealName(entry.food_name)?.id}
                  name={entry.food_name}
                  size={40}
                  radius={11}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...STUDIO_TYPE.body, fontWeight: '700', color: palette.ink }}>
                    {entry.food_name}
                  </Text>
                  <Text style={label}>{macroSummary(entry)}</Text>
                </View>
                {/* A meal with one food already shows its calories on the line above. */}
                {course.count > 1 ? (
                  <Text style={{ ...label, color: palette.ink }}>
                    {Math.round(entry.calories).toLocaleString()} kcal
                  </Text>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${entry.food_name}`}
                  onPress={() => {
                    playSound('tap');
                    setConfirmDeleteMeal(entry);
                  }}
                  style={[
                    { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
                    pointer,
                  ]}
                >
                  <Ionicons name="trash-outline" size={17} color={palette.inkSoft} />
                </Pressable>
              </View>
            ))}
          </View>
        );
      })}
    </TactileCard>
  );

  const maxBarCal = Math.max(
    table.calorieGoal,
    ...data.caloriesLast7Days.map((day) => day.calories),
    1,
  );
  const barHeight = (calories: number) => Math.max(4, Math.round((calories / maxBarCal) * 92));
  const goalLine = {
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: palette.inkSoft,
  } as const;
  const trend = (
    <TactileCard style={{ paddingHorizontal: 14, paddingVertical: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Last 7 days"
        aria-expanded={showTrend}
        onPress={() => {
          playSound('tick');
          setTrendChoice(!showTrend);
        }}
        style={[
          {
            minHeight: 48,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          },
          pointer,
        ]}
      >
        <Text style={{ ...STUDIO_TYPE.section, flex: 1, color: palette.ink }}>Last 7 days</Text>
        {showTrend ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View aria-hidden style={{ ...goalLine, width: 16 }} />
            <Text style={label}>Goal {table.calorieGoal.toLocaleString()} kcal/day</Text>
          </View>
        ) : null}
        <Ionicons
          name={showTrend ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={palette.inkSoft}
        />
      </Pressable>

      {showTrend ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            height: 150,
            gap: 6,
            paddingTop: 6,
            paddingBottom: CHART_PADDING,
          }}
        >
          {/* Drawn first, so bars and amounts sit on top of it. */}
          <View
            aria-hidden
            style={{
              ...goalLine,
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: BAR_BASE + barHeight(table.calorieGoal),
            }}
          />
          {data.caloriesLast7Days.map((day) => {
            const isToday = day.dateKey === data.todayKey;
            return (
              <View
                key={day.dateKey}
                accessible
                accessibilityLabel={`${isToday ? 'Today' : day.label}, ${day.calories.toLocaleString()} kcal`}
                style={{
                  flex: 1,
                  height: '100%',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: CHART_GAP,
                }}
              >
                <Text
                  style={{
                    ...label,
                    fontSize: 12,
                    lineHeight: 16,
                    backgroundColor: palette.surface,
                  }}
                >
                  {day.calories > 0 ? day.calories.toLocaleString() : '–'}
                </Text>
                <View
                  style={{
                    width: '100%',
                    maxWidth: 34,
                    height: barHeight(day.calories),
                    borderRadius: 8,
                    backgroundColor: day.calories > 0 ? palette.amber : palette.surfaceSubtle,
                    // Today is marked by its outline and label; color never judges the amount.
                    borderWidth: isToday && barHeight(day.calories) > 8 ? 2.5 : 0,
                    borderColor: palette.ink,
                  }}
                />
                <Text style={{ ...label, color: isToday ? palette.ink : palette.inkSoft }}>
                  {day.label}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </TactileCard>
  );

  return (
    <View style={{ gap: STUDIO_LAYOUT.gap }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <Text accessibilityRole="header" style={{ ...STUDIO_TYPE.title, color: palette.ink }}>
          Nutrition
        </Text>
        <TactileButton label="Log food" icon="add" tone="amber" onPress={() => openLog()} />
      </View>

      <LivingCulinaryTable
        table={table}
        isWide={isWide}
        mealPulseKey={mealPulseKey}
        onEditGoals={() => openSettings('nutrition')}
      />

      {isWide ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: STUDIO_LAYOUT.gap }}>
          <View style={{ flex: 1.45 }}>{meals}</View>
          <View style={{ flex: 1, gap: STUDIO_LAYOUT.gap }}>
            {water}
            {trend}
          </View>
        </View>
      ) : (
        <>
          {water}
          {meals}
          {trend}
        </>
      )}

      {logSheet ? (
        <LogFoodSheet
          initialCourse={logSheet.course}
          initialView={logSheet.view}
          todayKey={data.todayKey}
          logMeal={data.logMeal}
          onLogged={handleLogged}
          onBusyChange={(busy) => {
            savingMealRef.current = busy;
          }}
          onClose={closeLog}
        />
      ) : null}

      <V2ModalDialog
        visible={confirmDeleteMeal !== null}
        title="Remove Meal"
        scroll
        onClose={() => {
          if (!removingRef.current) setConfirmDeleteMeal(null);
        }}
      >
        <TactileCard variant="hero" style={{ width: '100%', maxWidth: 420, padding: 20, gap: 12 }}>
          <Text
            accessibilityRole="header"
            style={{ ...STUDIO_TYPE.title, fontSize: 22, lineHeight: 28, color: palette.ink }}
          >
            Remove this meal?
          </Text>
          <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>
            “{confirmDeleteMeal?.food_name}” (
            {Math.round(confirmDeleteMeal?.calories ?? 0).toLocaleString()} kcal) will be removed
            from today’s meals.
          </Text>
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10 }}
          >
            <TactileButton
              label="Cancel"
              tone="surface"
              disabled={removing}
              onPress={() => setConfirmDeleteMeal(null)}
            />
            <TactileButton
              label="Remove Meal"
              icon="trash"
              tone="coral"
              disabled={removing}
              onPress={() => void removeMeal()}
            />
          </View>
        </TactileCard>
      </V2ModalDialog>
    </View>
  );
}
