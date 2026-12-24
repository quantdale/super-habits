import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CalorieEntry } from '@/core/db/types';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { useTextScale } from '@/core/ui/useTextScale';
import {
  LowPolyBentoDish,
  MacroVessels,
  NutritionHero,
} from '@/reboot/components/LivingCulinaryTable';
import { TactileButton, WaterVesselWidget } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { FoodIconTile } from '@/reboot/nutrition/FoodAtlasCard';
import { matchFoodIconForMealName } from '@/reboot/nutrition/foodAtlas';
import { LogFoodSheet, type LogFoodView, type MealDraft } from '@/reboot/nutrition/LogFoodSheet';
import { MEAL_COURSES, macroSummary, suggestedCourse } from '@/reboot/nutrition/mealLogging';
import { computeCulinaryTableState, type MealCourseId } from '@/reboot/progression/livingWorlds';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData } from '@/reboot/store/useRebootData';
import { STUDIO_LAYOUT, STUDIO_TYPE, mixHex, useWorldTheme } from '@/reboot/theme';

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
  const { playSound, triggerBurst } = useRebootFX();
  const { width } = useWindowDimensions();
  // The rail takes its share before the content can hold two columns.
  const contentWidth =
    width >= STUDIO_LAYOUT.railBreakpoint
      ? width - STUDIO_LAYOUT.railWidth - STUDIO_LAYOUT.wideGutter * 2
      : width - STUDIO_LAYOUT.gutter * 2;
  const isWide = contentWidth >= 740;
  const textScale = useTextScale();
  // With enlarged text on a phone, words need the room that pictures take.
  const tight = contentWidth / textScale < 205;

  const [logSheet, setLogSheet] = useState<{ course: MealCourseId; view: LogFoodView } | null>(
    null,
  );
  const savingMealRef = useRef(false);
  const [trendChoice, setTrendChoice] = useState<boolean | null>(null);
  const showTrend = trendChoice ?? isWide;
  const [confirmDeleteMeal, setConfirmDeleteMeal] = useState<CalorieEntry | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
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
        subtitle: `${meal.foodName}, ${meal.calories.toLocaleString()} kcal`,
        color: palette.amber,
      });
    }
  };

  const removeMeal = async () => {
    const target = confirmDeleteMeal;
    if (!target || removingRef.current) return;
    removingRef.current = true;
    setRemoving(true);
    setRemoveError(null);
    try {
      await data.removeMeal(target.id);
      removedRef.current = true;
      setConfirmDeleteMeal(null);
    } catch (err) {
      // Shown in the dialog, which would cover a toast.
      setRemoveError(getSaveFailureMessage(err, 'Try again.'));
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

  const hero = (
    <NutritionHero
      table={table}
      isWide={isWide}
      onEditGoals={() => openSettings('nutrition')}
      onLogFood={() => openLog()}
    />
  );
  const macros = <MacroVessels table={table} textScale={textScale} mealPulseKey={mealPulseKey} />;

  const meals = (
    <View>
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
        <View style={{ flexDirection: 'row', marginRight: -16 }}>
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
          <View key={id} style={{ borderBottomWidth: 1, borderColor: palette.border }}>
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
                  minHeight: 64,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  paddingVertical: 8,
                },
                pointer,
              ]}
            >
              {tight ? null : (
                <LowPolyBentoDish course={course} pulseKey={coursePulseMap[id] ?? 0} />
              )}
              <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
                <Text
                  style={{
                    ...STUDIO_TYPE.name,
                    flexGrow: 1,
                    color: palette.ink,
                  }}
                >
                  {name}
                </Text>
                {course.count ? (
                  <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>
                    {course.totalCalories.toLocaleString()} kcal
                  </Text>
                ) : null}
              </View>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: palette.surfaceSubtle,
                }}
              >
                <Ionicons name="add" size={20} color={palette.ink} />
              </View>
            </Pressable>

            {course.entries.map((entry) => (
              <View
                key={entry.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: tight ? 0 : 14,
                  paddingLeft: tight ? 0 : 4,
                  paddingBottom: 10,
                }}
              >
                {tight ? null : (
                  <FoodIconTile
                    foodId={matchFoodIconForMealName(entry.food_name)?.id}
                    name={entry.food_name}
                    size={40}
                    radius={13}
                  />
                )}
                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: 10,
                  }}
                >
                  {/* Wide enough for a long word; the calories move below when both do not fit. */}
                  <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 110 * textScale }}>
                    <Text style={{ ...STUDIO_TYPE.body, lineHeight: 21, color: palette.ink }}>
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
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${entry.food_name}`}
                  onPress={() => {
                    playSound('tap');
                    setRemoveError(null);
                    setConfirmDeleteMeal(entry);
                  }}
                  style={[
                    {
                      width: 44,
                      minHeight: 44,
                      marginRight: -2,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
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
    </View>
  );

  const maxBarCal = Math.max(
    table.calorieGoal,
    ...data.caloriesLast7Days.map((day) => day.calories),
    1,
  );
  const chartWidth = (isWide ? (contentWidth - STUDIO_LAYOUT.gap) / 2.45 : contentWidth) - 4;
  // Seven columns stop fitting their labels, so each day gets a line instead.
  const daysInRows = chartWidth / 7 - 6 < 30 * textScale;
  const percent = (calories: number) => `${Math.round((calories / maxBarCal) * 100)}%` as const;
  const barHeight = (calories: number) => Math.max(4, Math.round((calories / maxBarCal) * 92));
  const dayLabel = (day: (typeof data.caloriesLast7Days)[number]) =>
    `${day.dateKey === data.todayKey ? 'Today' : day.label}, ${day.calories.toLocaleString()} kcal`;
  // Today is the full color and has the darker label; color never judges the amount.
  const barColor = (day: (typeof data.caloriesLast7Days)[number]) =>
    day.calories <= 0
      ? palette.surfaceSubtle
      : day.dateKey === data.todayKey
        ? palette.ink
        : mixHex(palette.amber, palette.bg, 0.42);
  const goalLine = {
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: palette.inkSoft,
  } as const;
  const trend = (
    <View>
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
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 8,
          }}
        >
          <Text style={{ ...STUDIO_TYPE.section, flexGrow: 1, color: palette.ink }}>
            Last 7 days
          </Text>
          {showTrend ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' }}>
              <View aria-hidden style={{ ...goalLine, width: 16 }} />
              <Text style={{ ...label, flexShrink: 1 }}>
                Goal {table.calorieGoal.toLocaleString()} kcal/day
              </Text>
            </View>
          ) : null}
        </View>
        <Ionicons
          name={showTrend ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={palette.inkSoft}
        />
      </Pressable>

      {showTrend && daysInRows ? (
        <View style={{ gap: CHART_GAP, paddingVertical: CHART_PADDING }}>
          {data.caloriesLast7Days.map((day) => {
            const isToday = day.dateKey === data.todayKey;
            const ink = isToday ? palette.ink : palette.inkSoft;
            return (
              <View
                key={day.dateKey}
                accessible
                accessibilityLabel={dayLabel(day)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <Text style={{ ...label, width: 34 * textScale, color: ink }}>{day.label}</Text>
                <View style={{ flex: 1, height: 16, justifyContent: 'center' }}>
                  <View
                    style={{
                      width: percent(day.calories),
                      minWidth: 4,
                      height: 14,
                      borderRadius: 7,
                      backgroundColor: barColor(day),
                    }}
                  />
                  <View
                    aria-hidden
                    style={{
                      position: 'absolute',
                      left: percent(table.calorieGoal),
                      height: '100%',
                      borderLeftWidth: 1.5,
                      borderStyle: 'dashed',
                      borderColor: palette.inkSoft,
                    }}
                  />
                </View>
                <Text style={{ ...label, width: 44 * textScale, textAlign: 'right', color: ink }}>
                  {day.calories > 0 ? day.calories.toLocaleString() : '–'}
                </Text>
              </View>
            );
          })}
        </View>
      ) : showTrend ? (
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
                accessibilityLabel={dayLabel(day)}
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
                    backgroundColor: palette.bg,
                  }}
                >
                  {day.calories > 0 ? day.calories.toLocaleString() : '–'}
                </Text>
                <View
                  style={{
                    width: '100%',
                    maxWidth: 34,
                    height: barHeight(day.calories),
                    borderRadius: 10,
                    backgroundColor: barColor(day),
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
    </View>
  );

  return (
    <View style={{ gap: STUDIO_LAYOUT.gap }}>
      {isWide ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 28 }}>
          <View style={{ flex: 1.45, gap: 24 }}>
            {hero}
            {meals}
          </View>
          <View style={{ flex: 1, gap: STUDIO_LAYOUT.gap }}>
            {macros}
            {water}
            {trend}
          </View>
        </View>
      ) : (
        <>
          {hero}
          {macros}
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
        maxWidth={440}
        onClose={() => {
          if (!removingRef.current) setConfirmDeleteMeal(null);
        }}
        header={
          <V2DialogHeader
            title="Remove this meal?"
            closeLabel="Close remove meal"
            closeDisabled={removing}
            onClose={() => setConfirmDeleteMeal(null)}
          />
        }
        footer={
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
              label="Remove meal"
              tone="danger"
              disabled={removing}
              onPress={() => void removeMeal()}
            />
          </View>
        }
      >
        <View style={{ gap: 12 }}>
          <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>
            “{confirmDeleteMeal?.food_name}” (
            {Math.round(confirmDeleteMeal?.calories ?? 0).toLocaleString()} kcal) will be removed
            from today’s meals.
          </Text>
          {removeError ? (
            <Text accessibilityRole="alert" style={{ ...STUDIO_TYPE.label, color: palette.alert }}>
              Could not remove meal. {removeError}
            </Text>
          ) : null}
        </View>
      </V2ModalDialog>
    </View>
  );
}
