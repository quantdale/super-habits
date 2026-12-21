import React, { useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  DISPLAY_FONT,
  MONO_FONT,
  SANS_FONT,
  SERIF_FONT,
  pickOnFillInk,
  useWorldTheme,
} from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { useUnsavedDraft } from '@/core/ui/unsavedDrafts';
import type { CalorieEntry } from '@/core/db/types';
import {
  FilterChip,
  KickerLabel,
  TactileButton,
  TactileCard,
  WaterVesselWidget,
} from '@/reboot/components/TactileKit';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { LivingCulinaryTable } from '@/reboot/components/LivingCulinaryTable';
import { computeCulinaryTableState, type MealCourseId } from '@/reboot/progression/livingWorlds';
import {
  matchFoodIconForMealName,
  searchFoodAtlas,
  type FoodAtlasItem,
} from '@/reboot/nutrition/foodAtlas';
import { FoodAtlasBrowser, FoodIconTile } from '@/reboot/nutrition/FoodAtlasCard';

const MEAL_SECTIONS: {
  id: MealCourseId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}[] = [
  { id: 'breakfast', label: 'Breakfast', icon: 'sunny', color: '#E49B23' },
  { id: 'lunch', label: 'Lunch', icon: 'restaurant', color: '#2B9962' },
  { id: 'dinner', label: 'Dinner', icon: 'moon', color: '#6F52D9' },
  { id: 'snack', label: 'Snacks & Drinks', icon: 'cafe', color: '#D9467C' },
];

export function FlavorKitchenScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst, showError } = useRebootFX();
  const { width } = useWindowDimensions();
  const isWide = width >= 880;

  const [logOpen, setLogOpen] = useState(false);
  const [kitchenTab, setKitchenTab] = useState<'table' | 'pantry'>('table');
  const [showTrend, setShowTrend] = useState(false);
  const [foodName, setFoodName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fats, setFats] = useState('');
  const [mealType, setMealType] = useState<MealCourseId>('lunch');
  const [logError, setLogError] = useState<string | null>(null);
  const [savingMeal, setSavingMeal] = useState(false);
  const savingMealRef = useRef(false);
  const plateQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [confirmDeleteMeal, setConfirmDeleteMeal] = useState<CalorieEntry | null>(null);
  const [mealPulseKey, setMealPulseKey] = useState(0);
  const [coursePulseMap, setCoursePulseMap] = useState<Partial<Record<MealCourseId, number>>>({});

  const mealDraftSnapshot = JSON.stringify([foodName, calories, protein, carbs, fats, mealType]);
  const hasUnsavedMealDraft =
    logOpen &&
    !savingMeal &&
    [foodName, calories, protein, carbs, fats].some((value) => value.trim() !== '');
  useUnsavedDraft(hasUnsavedMealDraft, mealDraftSnapshot);

  const table = useMemo(
    () => computeCulinaryTableState(data.calorieEntries, data.calorieGoal, data.waterCups, 8),
    [data.calorieEntries, data.calorieGoal, data.waterCups],
  );

  const groupedMeals = useMemo(() => {
    return {
      breakfast: table.courses.breakfast.entries,
      lunch: table.courses.lunch.entries,
      dinner: table.courses.dinner.entries,
      snack: table.courses.snack.entries,
    };
  }, [table]);

  const pulseMeal = (courseId: MealCourseId) => {
    setMealPulseKey((k) => k + 1);
    setCoursePulseMap((prev) => ({ ...prev, [courseId]: (prev[courseId] ?? 0) + 1 }));
  };

  // Reset fields cleanly for a fresh meal so previous dish macros never leak (P24).
  const openCourseModal = (courseId: MealCourseId) => {
    setFoodName('');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFats('');
    setLogError(null);
    setMealType(courseId);
    setLogOpen(true);
  };

  const openCustomizeDish = (item: FoodAtlasItem) => {
    setFoodName(item.name);
    setCalories(String(item.calories));
    setProtein(String(item.protein));
    setCarbs(String(item.carbs));
    setFats(String(item.fats));
    setLogError(null);
    setMealType(item.defaultCourse);
    setLogOpen(true);
  };

  const quickPlateAtlasItem = (item: FoodAtlasItem): Promise<void> => {
    const task = async () => {
      try {
        await data.logMeal({
          foodName: item.name,
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fats: item.fats,
          fiber: 0,
          mealType: item.defaultCourse,
        });
        pulseMeal(item.defaultCourse);
        playSound('combo');
        triggerBurst({
          title: `Plated ${item.name}`,
          subtitle: `+${item.calories} kcal • vessels rising`,
          color: item.accent,
          celebratePip: true,
        });
      } catch (err) {
        showError('Meal not saved', getSaveFailureMessage(err, 'Could not plate meal.'));
      }
    };
    const next = plateQueueRef.current.then(task, task);
    plateQueueRef.current = next;
    return next;
  };

  const modalMatchedFood = useMemo(() => matchFoodIconForMealName(foodName), [foodName]);
  const modalSuggestions = useMemo(() => {
    if (!foodName.trim()) return [];
    return searchFoodAtlas({ query: foodName }).slice(0, 4);
  }, [foodName]);

  const parseMacroField = (
    raw: string,
    label: string,
  ): { ok: true; value: number } | { ok: false; error: string } => {
    const trimmed = raw.trim();
    if (!trimmed) return { ok: true, value: 0 };
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0 || num > 2000) {
      return { ok: false, error: `${label} must be between 0 and 2,000 g.` };
    }
    return { ok: true, value: Math.round(num) };
  };

  const handleCustomLog = async () => {
    const cleanName = foodName.trim();
    if (!cleanName || savingMealRef.current) return;
    setLogError(null);

    const parsedCal = Number(calories.trim());
    if (!calories.trim() || !Number.isFinite(parsedCal) || parsedCal <= 0 || parsedCal > 10000) {
      setLogError('Enter a valid calorie amount between 1 and 10,000 kcal.');
      return;
    }
    const pRes = parseMacroField(protein, 'Protein');
    if (!pRes.ok) {
      setLogError(pRes.error);
      return;
    }
    const cRes = parseMacroField(carbs, 'Carbs');
    if (!cRes.ok) {
      setLogError(cRes.error);
      return;
    }
    const fRes = parseMacroField(fats, 'Fats');
    if (!fRes.ok) {
      setLogError(fRes.error);
      return;
    }

    const persistedKcal = Math.round(parsedCal);
    savingMealRef.current = true;
    setSavingMeal(true);
    try {
      await data.logMeal({
        foodName: cleanName,
        calories: persistedKcal,
        protein: pRes.value,
        carbs: cRes.value,
        fats: fRes.value,
        fiber: 0,
        mealType,
      });
      pulseMeal(mealType);
      playSound('celebrate');
      triggerBurst({
        title: 'Dish plated onto your bento!',
        subtitle: `${cleanName} (${persistedKcal} kcal)`,
        color: palette.amber,
      });
      setFoodName('');
      setCalories('');
      setProtein('');
      setCarbs('');
      setFats('');
      setLogError(null);
      setLogOpen(false);
    } catch (err) {
      const msg = getSaveFailureMessage(err, 'Could not save meal.');
      setLogError(msg);
      showError('Meal not saved', msg);
    } finally {
      savingMealRef.current = false;
      setSavingMeal(false);
    }
  };

  const goalCal = table.calorieGoal;
  const maxBarCal = Math.max(goalCal, ...data.caloriesLast7Days.map((d) => d.calories), 1);

  return (
    <View style={{ gap: 22 }}>
      {/* COMPACT PAGE HEADER */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <View style={{ flexShrink: 1, maxWidth: '100%' }}>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 30,
              letterSpacing: -0.8,
              color: palette.ink,
            }}
          >
            Nutrition Table
          </Text>
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 14,
              color: palette.inkSoft,
              marginTop: 2,
            }}
          >
            Plate meals onto stoneware and watch your vessels rise together.
          </Text>
        </View>
        <TactileButton
          label="Plate Meal"
          icon="add"
          tone="amber"
          size="md"
          onPress={() => openCourseModal(mealType)}
        />
      </View>

      {/* INTERACTIVE LOW-POLY BENTO PLATTER + THREE TACTILE MACRO VESSELS */}
      <LivingCulinaryTable
        table={table}
        onSelectCourse={openCourseModal}
        mealPulseKey={mealPulseKey}
        coursePulseMap={coursePulseMap}
      />

      {/* CLEAN WORKSPACE SWITCHER: TODAY'S LOG | GLOBAL PANTRY (90) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            {
              id: 'table',
              label: `Today’s Log (${data.calorieEntries.length})`,
              icon: 'restaurant-outline',
            },
            { id: 'pantry', label: 'Global Pantry (90)', icon: 'grid-outline' },
          ] as const
        ).map((tab) => {
          const active = kitchenTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => {
                playSound('tick');
                setKitchenTab(tab.id);
              }}
              style={[
                {
                  minHeight: 44,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 14,
                  backgroundColor: active ? palette.amber : palette.surfaceRaised,
                  borderWidth: 1.5,
                  borderColor: active ? palette.amberDeep : palette.borderStrong,
                  borderBottomWidth: active ? 4 : 3,
                  borderBottomColor: active ? palette.amberDeep : palette.lipNeutral,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons
                name={tab.icon}
                size={15}
                color={active ? pickOnFillInk(palette.amber) : palette.inkSoft}
              />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 13,
                  color: active ? pickOnFillInk(palette.amber) : palette.ink,
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {kitchenTab === 'pantry' ? (
        <FoodAtlasBrowser
          onQuickPlate={(item) => void quickPlateAtlasItem(item)}
          onCustomizeDish={openCustomizeDish}
        />
      ) : (
        /* MAIN TWO-COLUMN SERENE DAILY LOG + HYDRATION VESSEL */
        <View
          style={{ flexDirection: isWide ? 'row' : 'column', gap: 20, alignItems: 'flex-start' }}
        >
          {/* LEFT: TODAY'S MEAL DIARY + ONE-TAP PANTRY INVITE */}
          <View
            style={{ flex: isWide ? 1.45 : undefined, width: isWide ? undefined : '100%', gap: 16 }}
          >
            <TactileCard variant="raised" style={{ padding: 20, gap: 16 }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <View>
                  <KickerLabel color={palette.isDark ? palette.amber : palette.amberDeep}>
                    TODAY’S DIARY
                  </KickerLabel>
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontWeight: '800',
                      fontSize: 20,
                      color: palette.ink,
                      marginTop: 2,
                    }}
                  >
                    Plated Meals ({data.calorieEntries.length})
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    playSound('pop');
                    setKitchenTab('pantry');
                  }}
                  style={[
                    {
                      minHeight: 44,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 99,
                      backgroundColor: palette.coralSoft,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Ionicons name="sparkles" size={13} color={palette.coral} />
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '800',
                      fontSize: 12,
                      color: palette.coral,
                    }}
                  >
                    Browse 90 Foods
                  </Text>
                </Pressable>
              </View>

              {data.calorieEntries.length === 0 ? (
                <View style={{ paddingVertical: 14, gap: 12, alignItems: 'flex-start' }}>
                  <Text
                    style={{
                      fontFamily: SERIF_FONT,
                      fontStyle: 'italic',
                      fontSize: 15,
                      color: palette.inkMuted,
                    }}
                  >
                    Tap any stoneware dish above or explore the 90-dish Global Pantry to plate your
                    first meal.
                  </Text>
                  <TactileButton
                    label="Open Global Pantry (90)"
                    icon="grid-outline"
                    tone="amber"
                    size="md"
                    onPress={() => {
                      playSound('pop');
                      setKitchenTab('pantry');
                    }}
                  />
                </View>
              ) : (
                MEAL_SECTIONS.map((sec) => {
                  const items = groupedMeals[sec.id];
                  if (items.length === 0) return null;
                  const secTotal = items.reduce((a, b) => a + b.calories, 0);
                  return (
                    <View key={sec.id} style={{ gap: 8 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                          <Ionicons name={sec.icon} size={15} color={sec.color} />
                          <Text
                            style={{
                              fontFamily: DISPLAY_FONT,
                              fontWeight: '800',
                              fontSize: 15,
                              color: palette.ink,
                            }}
                          >
                            {sec.label}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '800',
                            fontSize: 12,
                            color:
                              sec.id === 'breakfast'
                                ? palette.isDark
                                  ? palette.amber
                                  : palette.amberDeep
                                : sec.color,
                          }}
                        >
                          {Math.round(secTotal)} kcal
                        </Text>
                      </View>
                      {items.map((entry) => {
                        const matched = matchFoodIconForMealName(entry.food_name);
                        return (
                          <View
                            key={entry.id}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 12,
                              padding: 11,
                              borderRadius: 16,
                              backgroundColor: palette.surfaceSubtle,
                            }}
                          >
                            <FoodIconTile
                              foodId={matched?.id ?? null}
                              name={entry.food_name}
                              size={44}
                              radius={12}
                            />
                            <View style={{ flex: 1 }}>
                              <Text
                                style={{
                                  fontFamily: SANS_FONT,
                                  fontWeight: '700',
                                  fontSize: 14,
                                  color: palette.ink,
                                }}
                              >
                                {entry.food_name}
                              </Text>
                              <Text
                                style={{
                                  fontFamily: MONO_FONT,
                                  fontWeight: '700',
                                  fontSize: 11,
                                  color: palette.inkMuted,
                                  marginTop: 2,
                                }}
                              >
                                P {Math.round(entry.protein)}g • C {Math.round(entry.carbs)}g • F{' '}
                                {Math.round(entry.fats)}g
                              </Text>
                            </View>
                            <Text
                              style={{
                                fontFamily: MONO_FONT,
                                fontWeight: '800',
                                fontSize: 14,
                                color: palette.ink,
                              }}
                            >
                              {Math.round(entry.calories)}
                            </Text>
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => {
                                playSound('tap');
                                setConfirmDeleteMeal(entry);
                              }}
                              accessibilityLabel={`Remove ${entry.food_name}`}
                              style={[
                                {
                                  minWidth: 44,
                                  minHeight: 44,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  borderRadius: 12,
                                  flexShrink: 0,
                                },
                                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                              ]}
                            >
                              <Ionicons name="trash-outline" size={16} color={palette.inkMuted} />
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>
                  );
                })
              )}
            </TactileCard>
          </View>

          {/* RIGHT: BELOVED HYDRATION CARAFE + COLLAPSIBLE 7-DAY TREND */}
          <View
            style={{ flex: isWide ? 1 : undefined, width: isWide ? undefined : '100%', gap: 16 }}
          >
            <WaterVesselWidget
              cups={data.waterCups}
              goalCups={8}
              onAddCup={data.addWaterCup}
              onRemoveCup={data.removeWaterCup}
            />

            {/* COLLAPSIBLE 7-DAY CALORIE RHYTHM BAR CHART */}
            <TactileCard variant="raised" style={{ padding: 18, gap: 14 }}>
              <Pressable
                onPress={() => {
                  playSound('tick');
                  setShowTrend((v) => !v);
                }}
                style={[
                  {
                    minHeight: 44,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <View>
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontWeight: '800',
                      fontSize: 16,
                      color: palette.ink,
                    }}
                  >
                    7-Day Energy Trend
                  </Text>
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '700',
                      fontSize: 11,
                      color: palette.inkMuted,
                    }}
                  >
                    Goal {goalCal} kcal/day
                  </Text>
                </View>
                <Ionicons
                  name={showTrend ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={palette.inkMuted}
                />
              </Pressable>

              {showTrend ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    height: 126,
                    gap: 8,
                    paddingTop: 10,
                  }}
                >
                  {data.caloriesLast7Days.map((day) => {
                    const hPct =
                      day.calories > 0
                        ? Math.max(12, Math.round((day.calories / maxBarCal) * 100))
                        : 6;
                    const isToday = day.dateKey === data.todayKey;
                    return (
                      <View
                        key={day.dateKey}
                        style={{
                          flex: 1,
                          alignItems: 'center',
                          gap: 6,
                          height: '100%',
                          justifyContent: 'flex-end',
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '700',
                            fontSize: 10,
                            color: palette.inkMuted,
                          }}
                        >
                          {day.calories > 0 ? day.calories : ''}
                        </Text>
                        <View
                          style={{
                            width: '100%',
                            maxWidth: 32,
                            height: `${hPct}%`,
                            borderRadius: 10,
                            backgroundColor: isToday
                              ? palette.coral
                              : day.calories > 0
                                ? palette.amber
                                : palette.surfaceSubtle,
                          }}
                        />
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: isToday ? '800' : '600',
                            fontSize: 11,
                            color: isToday ? palette.ink : palette.inkMuted,
                          }}
                        >
                          {day.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </TactileCard>
          </View>
        </View>
      )}

      {/* LOG CUSTOM MEAL MODAL */}
      <V2ModalDialog
        visible={logOpen}
        transparent
        animationType="fade"
        title="Plate a Dish"
        backdropStyle={styles.modalBackdrop}
        onClose={() => setLogOpen(false)}
      >
        <TactileCard variant="hero" style={{ width: '100%', maxWidth: 460, padding: 26, gap: 16 }}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <View>
              <KickerLabel color={palette.isDark ? palette.amber : palette.amberDeep}>
                PLATE A DISH
              </KickerLabel>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 24,
                  color: palette.ink,
                }}
              >
                Log a Meal
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Log Meal"
              onPress={() => setLogOpen(false)}
              style={[
                {
                  minWidth: 44,
                  minHeight: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 99,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons name="close" size={24} color={palette.inkSoft} />
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {MEAL_SECTIONS.map((m) => (
              <FilterChip
                key={m.id}
                label={m.label}
                active={mealType === m.id}
                accent={m.color}
                onPress={() => setMealType(m.id)}
              />
            ))}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <FoodIconTile
              foodId={modalMatchedFood?.id ?? null}
              name={foodName || 'Meal preview'}
              size={52}
              radius={14}
            />
            <TextInput
              accessibilityLabel="Meal name"
              value={foodName}
              onChangeText={setFoodName}
              placeholder="Meal name (e.g. Chicken Adobo, Ramen, Poke Bowl)"
              placeholderTextColor={palette.inkMuted}
              style={{
                flex: 1,
                minHeight: 44,
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 15,
                color: palette.ink,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: 14,
                padding: 13,
              }}
            />
          </View>

          {modalSuggestions.length > 0 &&
          modalSuggestions[0].name.toLowerCase() !== foodName.trim().toLowerCase() ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {modalSuggestions.map((sug) => (
                <Pressable
                  key={sug.id}
                  onPress={() => {
                    playSound('tick');
                    setFoodName(sug.name);
                    setCalories(String(sug.calories));
                    setProtein(String(sug.protein));
                    setCarbs(String(sug.carbs));
                    setFats(String(sug.fats));
                    setMealType(sug.defaultCourse);
                  }}
                  style={[
                    {
                      minHeight: 44,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingRight: 10,
                      paddingLeft: 6,
                      paddingVertical: 6,
                      borderRadius: 99,
                      backgroundColor: palette.surfaceSubtle,
                      borderWidth: 1,
                      borderColor: palette.borderStrong,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <FoodIconTile foodId={sug.id} name={sug.name} size={22} radius={99} />
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '700',
                      fontSize: 11,
                      color: palette.ink,
                    }}
                  >
                    {sug.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[
              {
                label: 'KCAL',
                a11y: 'Calories (kcal)',
                val: calories,
                set: setCalories,
                placeholder: '450',
              },
              {
                label: 'PRO (g)',
                a11y: 'Protein (g)',
                val: protein,
                set: setProtein,
                placeholder: '0',
              },
              {
                label: 'CARB (g)',
                a11y: 'Carbs (g)',
                val: carbs,
                set: setCarbs,
                placeholder: '0',
              },
              {
                label: 'FAT (g)',
                a11y: 'Fat (g)',
                val: fats,
                set: setFats,
                placeholder: '0',
              },
            ].map((f) => (
              <View key={f.label} style={{ flex: 1, gap: 4 }}>
                <KickerLabel>{f.label}</KickerLabel>
                <TextInput
                  accessibilityLabel={f.a11y}
                  value={f.val}
                  onChangeText={(txt) => {
                    f.set(txt);
                    if (logError) setLogError(null);
                  }}
                  placeholder={f.placeholder}
                  placeholderTextColor={palette.inkMuted}
                  keyboardType="numeric"
                  style={{
                    minHeight: 44,
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 15,
                    color: palette.ink,
                    backgroundColor: palette.surfaceSubtle,
                    borderRadius: 12,
                    padding: 10,
                    textAlign: 'center',
                  }}
                />
              </View>
            ))}
          </View>

          {logError ? (
            <Text
              accessibilityRole="alert"
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 12,
                color: palette.coral,
              }}
            >
              {logError}
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <TactileButton
              label="Cancel"
              tone="surface"
              size="md"
              disabled={savingMeal}
              onPress={() => setLogOpen(false)}
            />
            <TactileButton
              label={savingMeal ? 'Saving...' : 'Plate Meal'}
              icon="checkmark"
              tone="amber"
              size="md"
              disabled={!foodName.trim() || savingMeal}
              onPress={() => void handleCustomLog()}
            />
          </View>
        </TactileCard>
      </V2ModalDialog>

      {/* CONFIRM DELETE MEAL MODAL (P09) */}
      <V2ModalDialog
        visible={confirmDeleteMeal !== null}
        transparent
        animationType="fade"
        title="Remove Meal"
        backdropStyle={styles.modalBackdrop}
        onClose={() => setConfirmDeleteMeal(null)}
      >
        <TactileCard variant="hero" style={{ width: '100%', maxWidth: 420, padding: 24, gap: 14 }}>
          <KickerLabel color={palette.coral}>REMOVE MEAL</KickerLabel>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 22,
              color: palette.ink,
            }}
          >
            Remove this meal?
          </Text>
          <Text style={{ fontFamily: SANS_FONT, fontSize: 14, color: palette.inkSoft }}>
            “{confirmDeleteMeal?.food_name}” ({Math.round(confirmDeleteMeal?.calories ?? 0)} kcal)
            will be removed from today’s diary.
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <TactileButton
              label="Cancel"
              tone="surface"
              size="md"
              onPress={() => setConfirmDeleteMeal(null)}
            />
            <TactileButton
              label="Remove Meal"
              icon="trash"
              tone="coral"
              size="md"
              onPress={async () => {
                const target = confirmDeleteMeal;
                if (!target) return;
                try {
                  await data.removeMeal(target.id);
                  setConfirmDeleteMeal(null);
                } catch (err) {
                  showError(
                    'Could not remove meal',
                    getSaveFailureMessage(err, 'Failed to remove meal.'),
                  );
                }
              }}
            />
          </View>
        </TactileCard>
      </V2ModalDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 13, 21, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
});
