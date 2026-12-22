import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { useUnsavedDraft } from '@/core/ui/unsavedDrafts';
import { FilterChip, TactileButton, type StudioIconName } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { FoodAtlasBrowser, FoodIconTile, PantrySearch } from '@/reboot/nutrition/FoodAtlasCard';
import {
  matchFoodIconForMealName,
  searchFoodAtlas,
  type FoodAtlasItem,
} from '@/reboot/nutrition/foodAtlas';
import {
  MAX_PORTION,
  MEAL_COURSES,
  MIN_PORTION,
  PORTION_STEP,
  mealCourseLabel,
  nameWithPortion,
  oncePerFood,
  savedServing,
  scaleNutrients,
  servingOf,
  type Nutrients,
} from '@/reboot/nutrition/mealLogging';
import { loadRepeatMeals, type RepeatMeal } from '@/reboot/store/repeatMeals';
import { useTextScale } from '@/reboot/nutrition/useTextScale';
import { SavedMeals } from '@/reboot/nutrition/SavedMeals';
import type { MealCourseId } from '@/reboot/progression/livingWorlds';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';

export type LogFoodView = 'entry' | 'recent' | 'pantry';

export type MealDraft = Nutrients & {
  foodName: string;
  mealType: MealCourseId;
  /** One serving under its plain name, when the entry is another portion of it. */
  savedMeal?: ReturnType<typeof savedServing>;
};

const VIEWS: readonly { id: LogFoodView; label: string; icon: StudioIconName }[] = [
  { id: 'entry', label: 'Quick entry', icon: 'create-outline' },
  { id: 'recent', label: 'Recent', icon: 'time-outline' },
  { id: 'pantry', label: 'Pantry', icon: 'grid-outline' },
];

const MACRO_FIELDS = [
  { key: 'protein', label: 'Protein', a11y: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs', a11y: 'Carbs (g)' },
  { key: 'fats', label: 'Fat', a11y: 'Fat (g)' },
] as const;

type FieldKey = 'calories' | (typeof MACRO_FIELDS)[number]['key'];

const EMPTY_FIELDS: Record<FieldKey, string> = { calories: '', protein: '', carbs: '', fats: '' };

/** The food a draft started from. Without one there is nothing to portion. */
type Picked = { perServing: Nutrients; portion: number; serving?: string };

/** Blank and zero both store zero, but only a real amount is shown as typed. */
function fieldsFrom(nutrients: Nutrients): Record<FieldKey, string> {
  const text = (n: number) => (n ? String(n) : '');
  return {
    calories: text(nutrients.calories),
    protein: text(nutrients.protein),
    carbs: text(nutrients.carbs),
    fats: text(nutrients.fats),
  };
}

function parseMacro(raw: string, label: string): number | string {
  const value = Number(raw.trim() || '0');
  if (!Number.isFinite(value) || value < 0 || value > 2000) {
    return `${label} must be between 0 and 2,000 g.`;
  }
  return Math.round(value);
}

const PORTION_ID = 'log-food-portion';
const BODY_ID = 'log-food-body';

/** The pinned controls work from anywhere in a long list, so their result starts at its top. */
function showBodyTop() {
  if (Platform.OS !== 'web') return;
  requestAnimationFrame(() => document.getElementById(BODY_ID)?.scrollIntoView());
}

/**
 * The one place to log food: type it, repeat a recent or saved meal, or pick
 * from the pantry. Mount it to open the dialog, so every visit starts clean.
 */
export function LogFoodSheet({
  initialCourse,
  initialView,
  todayKey,
  logMeal,
  onLogged,
  onBusyChange,
  onClose,
}: {
  initialCourse: MealCourseId;
  initialView: LogFoodView;
  todayKey: string;
  logMeal: (meal: MealDraft) => Promise<void>;
  onLogged: (meal: MealDraft, source: 'entry' | 'pantry') => void;
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound, showError } = useRebootFX();
  const { width, height } = useWindowDimensions();
  const { textScale, onLineLayout } = useTextScale(STUDIO_TYPE.label.lineHeight);
  const tight = width / textScale < 265;
  const [view, setView] = useState(initialView);
  const [mealType, setMealType] = useState(initialCourse);
  const [foodName, setFoodName] = useState('');
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const [pantryQuery, setPantryQuery] = useState('');
  const [pantryLogged, setPantryLogged] = useState<string | null>(null);
  const [pantryFailure, setPantryFailure] = useState<{
    foods: string[];
    reason: string;
    /** Remounts the alert, so the same failure is announced again after another try. */
    attempt: number;
  }>();
  const [repeatMeals, setRepeatMeals] = useState<RepeatMeal[]>([]);
  const [savingMeal, setSavingMeal] = useState(false);
  const savingMealRef = useRef(false);
  const pantryQueueRef = useRef<Promise<void>>(Promise.resolve());
  const openRef = useRef(true);

  useEffect(() => {
    openRef.current = true;
    return () => {
      openRef.current = false;
    };
  }, []);

  const mealDraftSnapshot = JSON.stringify([foodName, fields, mealType]);
  const hasUnsavedMealDraft =
    !savingMeal && [foodName, ...Object.values(fields)].some((value) => value.trim() !== '');
  useUnsavedDraft(hasUnsavedMealDraft, mealDraftSnapshot);

  // Shortcuts only: the Recent view reports its own loading and read errors.
  useEffect(() => {
    let cancelled = false;
    void loadRepeatMeals(todayKey, '').then(
      (groups) => {
        if (!cancelled) setRepeatMeals(groups.flatMap((group) => group.meals));
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [todayKey]);

  const matchedFood = useMemo(() => matchFoodIconForMealName(foodName), [foodName]);
  const query = foodName.trim().toLowerCase();
  const suggestedMeals = picked
    ? []
    : // One shortcut a food; the Recent view lists every amount.
      oncePerFood(
        repeatMeals.filter(
          (meal) => meal.calories > 0 && meal.food_name.toLowerCase().includes(query),
        ),
      ).slice(0, query ? 2 : 4);
  const suggestedFoods = useMemo(
    () => (picked || !query ? [] : searchFoodAtlas({ query }).slice(0, 4)),
    [picked, query],
  );

  const showView = (next: LogFoodView) => {
    setView(next);
    setLogError(null);
    setPantryLogged(null);
    setPantryFailure(undefined);
    showBodyTop();
  };

  const searchPantry = (next: string) => {
    setPantryQuery(next);
    showBodyTop();
  };

  const fill = (name: string, perServing: Nutrients, portion: number, serving?: string) => {
    playSound('tick');
    setFoodName(name);
    setPicked({ perServing, portion, serving });
    setFields(fieldsFrom(scaleNutrients(perServing, portion)));
    showView('entry');
    // The chosen row is gone, so continue at the portion instead of the top of the dialog.
    if (Platform.OS === 'web') {
      requestAnimationFrame(() => document.getElementById(PORTION_ID)?.focus());
    }
  };

  const chooseMeal = (meal: RepeatMeal) => {
    const read = servingOf(meal, repeatMeals);
    fill(read.name, read.perServing, read.portion);
  };

  const chooseFood = (item: FoodAtlasItem) =>
    fill(item.name, { ...item, fiber: 0 }, 1, item.serving);

  const changePortion = (step: number) => {
    if (!picked) return;
    const portion = Math.min(MAX_PORTION, Math.max(MIN_PORTION, picked.portion + step));
    setPicked({ ...picked, portion });
    setFields(fieldsFrom(scaleNutrients(picked.perServing, portion)));
    setLogError(null);
  };

  const changeField = (key: FieldKey, text: string) => {
    setFields((prev) => ({ ...prev, [key]: text }));
    setLogError(null);
    const value = Number(text.trim() || '0');
    if (picked && Number.isFinite(value)) {
      // A corrected amount becomes the new serving, so portions keep scaling from it.
      setPicked({
        ...picked,
        perServing: { ...picked.perServing, [key]: value / picked.portion },
      });
    }
  };

  const submitEntry = async () => {
    if (!foodName.trim() || savingMealRef.current) return;
    setLogError(null);
    const calories = Number(fields.calories.trim());
    if (
      !fields.calories.trim() ||
      !Number.isFinite(calories) ||
      calories <= 0 ||
      calories > 10000
    ) {
      setLogError('Enter a valid calorie amount between 1 and 10,000 kcal.');
      return;
    }
    const macros = { protein: 0, carbs: 0, fats: 0 };
    for (const field of MACRO_FIELDS) {
      const parsed = parseMacro(fields[field.key], field.label);
      if (typeof parsed === 'string') {
        setLogError(parsed);
        return;
      }
      macros[field.key] = parsed;
    }
    const meal: MealDraft = {
      foodName: nameWithPortion(foodName, picked?.portion ?? 1),
      calories: Math.round(calories),
      ...macros,
      fiber: picked ? scaleNutrients(picked.perServing, picked.portion).fiber : 0,
      mealType,
      ...(picked && picked.portion !== 1
        ? { savedMeal: savedServing(foodName, picked.perServing) }
        : null),
    };

    savingMealRef.current = true;
    setSavingMeal(true);
    onBusyChange(true);
    let saved = false;
    try {
      await logMeal(meal);
      saved = true;
    } catch (err) {
      setLogError(getSaveFailureMessage(err, 'Could not save meal.'));
    } finally {
      savingMealRef.current = false;
      setSavingMeal(false);
      onBusyChange(false);
    }
    if (saved) {
      onLogged(meal, 'entry');
      onClose();
    }
  };

  // Queued, not dropped: a second food may be tapped while the first is saving.
  const logPantryFood = (item: FoodAtlasItem) => {
    const meal: MealDraft = {
      foodName: item.name,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fats: item.fats,
      fiber: 0,
      mealType,
    };
    pantryQueueRef.current = pantryQueueRef.current.then(async () => {
      try {
        await logMeal(meal);
        setPantryLogged(
          `Logged ${item.name} to ${mealCourseLabel(mealType)} · ${item.calories} kcal`,
        );
        // Another food's failure stays until that food is saved or the view changes.
        setPantryFailure((prev) => {
          const foods = prev?.foods.filter((name) => name !== item.name);
          return prev && foods?.length ? { ...prev, foods } : undefined;
        });
        onLogged(meal, 'pantry');
      } catch (err) {
        const reason = getSaveFailureMessage(err, 'Could not save meal.');
        // A save can outlive the dialog. Only then is the toast in view.
        if (!openRef.current) showError(`Couldn’t log ${item.name}`, reason);
        setPantryLogged(null);
        setPantryFailure((prev) => ({
          foods: [...(prev?.foods.filter((name) => name !== item.name) ?? []), item.name],
          reason,
          attempt: (prev?.attempt ?? 0) + 1,
        }));
      }
    });
  };

  const label = { ...STUDIO_TYPE.label, color: palette.inkSoft };
  const input = {
    ...STUDIO_TYPE.body,
    minHeight: 46,
    minWidth: 0,
    fontWeight: '700' as const,
    color: palette.ink,
    backgroundColor: palette.surfaceSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  };
  const shortcut = (key: string, name: string, kcal: number, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={`Use ${name}, ${kcal} kcal`}
      onPress={onPress}
      style={[
        {
          minHeight: 44,
          maxWidth: '100%',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 7,
          paddingLeft: 6,
          paddingRight: 12,
          paddingVertical: 5,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: palette.borderStrong,
        },
        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
      ]}
    >
      <FoodIconTile foodId={matchFoodIconForMealName(name)?.id} name={name} size={30} radius={10} />
      <Text style={{ ...STUDIO_TYPE.label, flexShrink: 1, color: palette.ink }}>
        {name} <Text style={{ color: palette.inkSoft }}>{kcal.toLocaleString()} kcal</Text>
      </Text>
    </Pressable>
  );

  const controls = (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {MEAL_COURSES.map((course) => (
          <FilterChip
            key={course.id}
            label={course.label}
            active={mealType === course.id}
            accent={palette[course.tone]}
            disabled={savingMeal}
            onPress={() => setMealType(course.id)}
          />
        ))}
      </View>
      {view === 'pantry' ? (
        <PantrySearch query={pantryQuery} tight={tight} onChange={searchPantry} />
      ) : null}
    </>
  );
  // A short window keeps its room for the food itself: only the title, tabs and messages stay put.
  const pinControls = height / textScale >= 600;
  const alertText = (text: string, key?: number) => (
    <Text
      key={key}
      accessibilityRole="alert"
      style={{ ...STUDIO_TYPE.label, color: palette.coral }}
    >
      {text}
    </Text>
  );

  return (
    <V2ModalDialog
      visible
      title="Log food"
      align="top"
      backdropStyle={{ padding: 10 }}
      focusFirstInput={initialView === 'entry'}
      onClose={onClose}
      maxWidth={560}
      header={
        <View>
          <View style={{ gap: 10 }}>
            <V2DialogHeader
              title="Log food"
              closeLabel="Close Log food"
              closeDisabled={savingMeal}
              onClose={onClose}
            />
            <View style={{ gap: 10, paddingRight: 8 }}>
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  padding: 3,
                  borderRadius: 14,
                  backgroundColor: palette.surfaceSubtle,
                }}
              >
                {VIEWS.map((item) => {
                  const active = view === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={item.label}
                      aria-selected={active}
                      {...(Platform.OS === 'web' ? ({ 'aria-pressed': active } as object) : {})}
                      disabled={savingMeal}
                      onPress={() => {
                        playSound('tick');
                        showView(item.id);
                      }}
                      style={[
                        {
                          flex: 1,
                          minWidth: 50 * textScale,
                          minHeight: 44,
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingHorizontal: 4,
                          borderRadius: 11,
                          borderWidth: 1,
                          borderColor: active ? palette.borderStrong : 'transparent',
                          backgroundColor: active ? palette.surfaceRaised : 'transparent',
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Text
                        // One word, so its height is one line at the current text size.
                        onLayout={item.id === 'pantry' ? onLineLayout : undefined}
                        style={{
                          ...STUDIO_TYPE.label,
                          textAlign: 'center',
                          color: active ? palette.ink : palette.inkSoft,
                        }}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {pinControls ? controls : null}
            </View>
          </View>
          {/* A long message scrolls before it can push the food out of a small window. */}
          <ScrollView style={{ flexGrow: 0, maxHeight: height * 0.35, paddingRight: 8 }}>
            <View accessibilityLiveRegion="polite">
              {pantryLogged ? (
                <Text style={{ ...STUDIO_TYPE.label, marginTop: 8, color: palette.ink }}>
                  {pantryLogged}
                </Text>
              ) : null}
            </View>
            {pantryFailure ? (
              <View style={{ marginTop: 8 }}>
                {alertText(
                  `Couldn’t log ${pantryFailure.foods.join(', ')}. ${pantryFailure.reason}`,
                  pantryFailure.attempt,
                )}
              </View>
            ) : null}
            {!pinControls && logError ? (
              <View style={{ marginTop: 8 }}>{alertText(logError)}</View>
            ) : null}
          </ScrollView>
        </View>
      }
      footer={
        view === 'entry' ? (
          <View style={{ gap: 10 }}>
            {pinControls && logError ? alertText(logError) : null}

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'flex-end',
                gap: 10,
              }}
            >
              <TactileButton
                label="Cancel"
                tone="surface"
                disabled={savingMeal}
                onPress={onClose}
              />
              <TactileButton
                label={savingMeal ? 'Saving...' : 'Log food'}
                icon="checkmark"
                tone="amber"
                disabled={!foodName.trim() || savingMeal}
                onPress={() => void submitEntry()}
              />
            </View>
          </View>
        ) : null
      }
    >
      <View nativeID={BODY_ID} style={{ gap: 12 }}>
        {pinControls ? null : controls}
        {view === 'recent' ? (
          <SavedMeals todayKey={todayKey} tight={tight} onChoose={chooseMeal} />
        ) : null}

        {view === 'pantry' ? (
          <>
            <FoodAtlasBrowser
              course={mealType}
              textScale={textScale}
              tight={tight}
              query={pantryQuery}
              onQueryChange={searchPantry}
              onQuickPlate={logPantryFood}
              onCustomizeDish={chooseFood}
            />
          </>
        ) : null}

        {view === 'entry' ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <FoodIconTile
                foodId={matchedFood?.id}
                name={foodName || 'Meal preview'}
                size={46}
                radius={12}
              />
              <TextInput
                accessibilityLabel="Meal name"
                value={foodName}
                editable={!savingMeal}
                onChangeText={(text) => {
                  setFoodName(text);
                  // A cleared name starts a new food, so nothing of the picked one may leak in.
                  if (picked && !text.trim()) {
                    setPicked(null);
                    setFields(EMPTY_FIELDS);
                  }
                }}
                onSubmitEditing={() => void submitEntry()}
                placeholder="Meal name"
                placeholderTextColor={palette.inkSoft}
                style={{ ...input, flex: 1 }}
              />
            </View>

            {suggestedMeals.length || suggestedFoods.length ? (
              <View style={{ gap: 6 }}>
                <Text style={label}>{query ? 'Matches' : 'Log again'}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {suggestedMeals.map((meal) =>
                    shortcut(meal.id, meal.food_name, meal.calories, () => chooseMeal(meal)),
                  )}
                  {suggestedFoods.map((item) =>
                    shortcut(item.id, item.name, item.calories, () => chooseFood(item)),
                  )}
                </View>
              </View>
            ) : null}

            {picked ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View
                  nativeID={PORTION_ID}
                  {...(Platform.OS === 'web' ? { tabIndex: -1 as const } : null)}
                  accessibilityLiveRegion="polite"
                  style={{ flex: 1 }}
                >
                  <Text style={label}>Portion</Text>
                  <Text style={{ ...STUDIO_TYPE.body, fontWeight: '800', color: palette.ink }}>
                    {picked.portion} {picked.portion === 1 ? 'serving' : 'servings'}
                  </Text>
                  {picked.serving ? <Text style={label}>{picked.serving} per serving</Text> : null}
                </View>
                <TactileButton
                  icon="remove"
                  accessibilityLabel="Decrease portion"
                  tone="surface"
                  size="sm"
                  disabled={savingMeal || picked.portion <= MIN_PORTION}
                  onPress={() => changePortion(-PORTION_STEP)}
                />
                <TactileButton
                  icon="add"
                  accessibilityLabel="Increase portion"
                  tone="surface"
                  size="sm"
                  disabled={savingMeal || picked.portion >= MAX_PORTION}
                  onPress={() => changePortion(PORTION_STEP)}
                />
              </View>
            ) : null}

            <View style={{ gap: 4 }}>
              <Text style={label}>Calories (kcal)</Text>
              <TextInput
                accessibilityLabel="Calories (kcal)"
                value={fields.calories}
                editable={!savingMeal}
                onChangeText={(text) => changeField('calories', text)}
                onSubmitEditing={() => void submitEntry()}
                keyboardType="numeric"
                placeholder="e.g. 450"
                placeholderTextColor={palette.inkSoft}
                style={input}
              />
            </View>

            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {MACRO_FIELDS.map((field) => (
                  <View key={field.key} style={{ flex: 1, minWidth: 76 * textScale, gap: 4 }}>
                    <Text style={label}>{field.a11y}</Text>
                    <TextInput
                      accessibilityLabel={field.a11y}
                      value={fields[field.key]}
                      editable={!savingMeal}
                      onChangeText={(text) => changeField(field.key, text)}
                      onSubmitEditing={() => void submitEntry()}
                      keyboardType="numeric"
                      placeholder="Optional"
                      placeholderTextColor={palette.inkSoft}
                      style={{ ...input, width: '100%', paddingHorizontal: width < 360 ? 8 : 12 }}
                    />
                  </View>
                ))}
              </View>
              {picked && picked.perServing.fiber > 0 ? (
                <Text style={label}>
                  Includes {scaleNutrients(picked.perServing, picked.portion).fiber}g fiber
                </Text>
              ) : null}
            </View>
          </>
        ) : null}
      </View>
    </V2ModalDialog>
  );
}
