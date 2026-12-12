import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { MODULE_TILES, SECTION_COLORS } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { useDayRolloverGeneration } from '@/core/providers/dayRolloverContext';
import { useGamification } from '@/features/gamification/gamificationContext';
import { useConfirmationDialog } from '@/core/ui/useConfirmationDialog';
import { Button } from '@/core/ui/Button';
import { Modal } from '@/core/ui/Modal';
import { TwoColumnGrid } from '@/core/ui/layout/TwoColumnGrid';
import { SupportingHeaderActions } from '@/core/shell/SupportingHeaderActions';
import { WorkspacePage } from '@/core/ui/layout/WorkspacePage';
import { SegmentedControl } from '@/core/ui/SegmentedControl';
import { Text } from '@/core/ui/Text';
import { TextField } from '@/core/ui/TextField';
import { useUnsavedDraft } from '@/core/ui/unsavedDrafts';
import { createSubmitGuard } from '@/lib/submitGuard';
import { createPreferencePrecedenceGuard } from '@/lib/preferencePrecedence';
import { parseNumericInput } from '@/lib/numericInput';
import {
  DEFAULT_GOAL,
  addCalorieEntry,
  copyCalorieEntriesFromDay,
  deleteCalorieEntry,
  getCalorieGoal,
  getCalorieSummaryByRange,
  listCalorieEntries,
  listCalorieEntriesInRange,
  listRecentSavedMeals,
  searchSavedMeals,
  setCalorieGoal,
  updateCalorieEntry,
} from '@/features/calories/calories.data';
import {
  buildCalorieHeatmapDays,
  buildDailyTrend,
  buildFrequentFoods,
  calculateGoalProgress,
  caloriesTotal,
  kcalFromMacros,
  buildTargetProgress,
  resolveCalorieSurfaceDay,
  calorieEditSaveError,
  resolveEntryKcal,
  prefillDraftFromMeal,
} from '@/features/calories/calories.domain';
import type {
  CalorieGoal,
  DailySummary,
  CalorieEntry,
  MealType,
  SavedMeal,
} from '@/features/calories/types';
import type {
  FrequentFood,
  MacroTargets,
  EntryKcalSource,
} from '@/features/calories/calories.domain';
import { isValidDateKey, toDateKey } from '@/lib/time';
import { useActiveForegroundRefresh } from '@/lib/useForegroundRefresh';
import { useSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import { useGuardedAsyncRefresh } from '@/lib/useGuardedAsyncRefresh';
import {
  validateCalorieComputedKcal,
  validateCalorieEntry,
  validateConsumedDateKey,
} from '@/lib/validation';
import { CalorieGoalModal } from './CalorieGoalModal';
import { CalorieQuickLogCard, DiaryQuickAddSearch } from './CalorieQuickLogCard';
import { loadMacroTargets, saveMacroTargets } from './caloriesTargets';
import { MacroTargetsModal } from './MacroTargetsModal';
import { CaloriesDailyHero } from './CaloriesDailyHero';
import { caloriesHeroVisual } from './caloriesHero.visual';
import { CaloriesDiaryView } from './CaloriesDiaryView';
import { CaloriesEntryFields } from './CaloriesEntryFields';
import { CaloriesFormView } from './CaloriesFormView';
import { CaloriesHistorySection } from './CaloriesHistorySection';
import { CaloriesMacroSummary } from './CaloriesMacroSummary';
import {
  getPortionUnitConfig,
  scaleNutritionByQuantity,
  type BaseNutritionSnapshot,
  type PortionUnit,
} from './portionScaler';
import { SavedMealSearchModal } from './SavedMealSearchModal';
import { formatDayContextLabel, formatKcal } from './caloriesFormat';
import type { MealGroup } from './MealGroupedDayLog';

const COLOR = SECTION_COLORS.calories;
const CALORIES_VIEW_MODE_STORAGE_KEY = 'superhabits.calories.viewMode';
/** Food name for kcal-only quick-add entries written through the normal create path. */
const QUICK_ADD_FOOD_NAME = 'Quick add';
const EDIT_MACRO_INPUT = { allowDecimal: true };

type CaloriesViewMode = 'form' | 'diary';

/** Narrow prefill shape shared by saved-meal and frequent-food chip taps. */
type MealPrefillSource = Pick<
  SavedMeal,
  'food_name' | 'calories' | 'protein' | 'carbs' | 'fats' | 'fiber' | 'meal_type'
>;

const MEAL_OPTIONS: readonly { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
];

const VIEW_MODE_OPTIONS: readonly { value: CaloriesViewMode; label: string }[] = [
  { value: 'form', label: 'Form' },
  { value: 'diary', label: 'Diary' },
];

function ViewModeSwitch({
  value,
  onChange,
  accentColor,
}: {
  value: CaloriesViewMode;
  onChange: (nextValue: CaloriesViewMode) => void;
  /** Section accent for the selected segment (§6 SegmentedControl). */
  accentColor: string;
}) {
  return (
    <SegmentedControl
      options={VIEW_MODE_OPTIONS.map((option) => ({
        value: option.value,
        label: option.label,
        accessibilityLabel: `${option.label} view`,
      }))}
      value={value}
      onChange={onChange}
      accentColor={accentColor}
      accessibilityLabel="Calories view"
    />
  );
}

/**
 * Momentum Mosaic Nutrition Studio:
 * Mint HeroPanel with animated calorie ring + inline macro bars, ergonomic
 * portion/unit quantity scaling, compact Meal Diary cards, and right-rail
 * Quick log + Daily macro breakdown inside a responsive TwoColumnGrid.
 *
 * Persistence semantics are unchanged: the same data-layer write paths,
 * sync/backup intents, saved-meal maintenance rules, goal/target persistence,
 * unsaved-draft guard, and day-correction contract.
 */
export function CaloriesScreen({ isActive }: { isActive: boolean }) {
  const { tokens, sectionAccents, resolvedTheme } = useAppTheme();
  const { claimAction, recordAction } = useGamification();
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const dayGeneration = useDayRolloverGeneration();
  const { begin: beginRefresh } = useGuardedAsyncRefresh();
  const [food, setFood] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fats, setFats] = useState('');
  const [fiber, setFiber] = useState('');
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [portionUnit, setPortionUnit] = useState<PortionUnit>('serving');
  const [quantity, setQuantity] = useState('1');
  const [baseNutrition, setBaseNutrition] = useState<BaseNutritionSnapshot | null>(null);
  const [calorieError, setCalorieError] = useState<string | null>(null);
  const [entries, setEntries] = useState<CalorieEntry[]>([]);
  const [goal, setGoal] = useState<CalorieGoal>(DEFAULT_GOAL);
  const [summary364, setSummary364] = useState<DailySummary[]>([]);
  const [goalSheetVisible, setGoalSheetVisible] = useState(false);
  const [recentMeals, setRecentMeals] = useState<SavedMeal[]>([]);
  const [allSavedMeals, setAllSavedMeals] = useState<SavedMeal[]>([]);
  const [frequentFoods, setFrequentFoods] = useState<FrequentFood[]>([]);
  const [searchSheetVisible, setSearchSheetVisible] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [kcalSource, setKcalSource] = useState<EntryKcalSource | null>(null);
  const [entryDateKey, setEntryDateKey] = useState<string>(() => toDateKey());
  const [showEntryDatePicker, setShowEntryDatePicker] = useState(false);
  const [entryModalVisible, setEntryModalVisible] = useState(false);
  const [isSavingEntry, setIsSavingEntry] = useState(false);
  const [editBaseline, setEditBaseline] = useState<string | null>(null);
  const entrySubmitGuard = useRef(createSubmitGuard());
  const [viewMode, setViewMode] = useState<CaloriesViewMode>('form');
  const viewPreferenceGuard = useMemo(() => createPreferencePrecedenceGuard(), []);
  const [collapsedMeals, setCollapsedMeals] = useState<Partial<Record<MealType, boolean>>>({});
  const [macroTargets, setMacroTargets] = useState<MacroTargets | null>(null);
  const [macroSaveNote, setMacroSaveNote] = useState<string | null>(null);
  const [targetsSheetVisible, setTargetsSheetVisible] = useState(false);
  const [selectedDateKey, setSelectedDateKey] = useState(() => toDateKey());
  const [followsToday, setFollowsToday] = useState(true);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  // `dayGeneration` is an INTENTIONAL extra dep: it re-anchors "today" at local
  // midnight (and on the rollover provider's foreground check) even when the
  // selection identity is unchanged, so the surface cannot keep a stale day.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const todayKey = useMemo(() => toDateKey(), [dayGeneration]);
  const surfaceDateKey = useMemo(
    () => resolveCalorieSurfaceDay(selectedDateKey, todayKey),
    [selectedDateKey, todayKey],
  );

  const refresh = useCallback(async () => {
    const isCurrent = beginRefresh();
    const startYear = new Date();
    startYear.setDate(startYear.getDate() - 364);
    const startWindow = new Date();
    startWindow.setDate(startWindow.getDate() - 29);

    const entriesPromise = listCalorieEntries(surfaceDateKey);
    const savedMealsPromise = Promise.all([listRecentSavedMeals(5), searchSavedMeals('')]);
    const summaryPromise = getCalorieSummaryByRange(toDateKey(startYear), toDateKey(new Date()));
    const goalPromise = getCalorieGoal();
    const frequentEntriesPromise = listCalorieEntriesInRange(
      toDateKey(startWindow),
      toDateKey(new Date()),
    );

    const [recent, all] = await savedMealsPromise;
    if (!isCurrent()) return;
    setRecentMeals(recent);
    setAllSavedMeals(all);

    const [nextEntries, rangeYear, savedGoal, windowEntries] = await Promise.all([
      entriesPromise,
      summaryPromise,
      goalPromise,
      frequentEntriesPromise,
    ]);
    if (!isCurrent()) return;

    setEntries(nextEntries);
    setSummary364(rangeYear);
    setGoal(savedGoal);
    setFrequentFoods(buildFrequentFoods(windowEntries));
  }, [beginRefresh, surfaceDateKey]);

  const refreshAfterMutation = useRef(refresh);
  useLayoutEffect(() => {
    refreshAfterMutation.current = refresh;
  }, [refresh]);

  useActiveForegroundRefresh(isActive, refresh, dayGeneration);
  useSectionRefresh('calories', refresh, isActive);

  useEffect(() => {
    if (followsToday) {
      queueMicrotask(() => setSelectedDateKey(todayKey));
      return;
    }
    if (selectedDateKey > todayKey) {
      queueMicrotask(() => {
        setSelectedDateKey(todayKey);
        setFollowsToday(true);
      });
    }
  }, [followsToday, selectedDateKey, todayKey]);

  useEffect(() => {
    let active = true;

    AsyncStorage.getItem(CALORIES_VIEW_MODE_STORAGE_KEY)
      .then((storedValue) => {
        if (!active || !viewPreferenceGuard.shouldApplyPersisted()) return;
        if (storedValue === 'form' || storedValue === 'diary') {
          viewPreferenceGuard.markChoiceMade();
          setViewMode(storedValue);
        }
      })
      .catch(() => undefined);

    loadMacroTargets()
      .then((stored) => {
        if (active && stored) setMacroTargets(stored);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [viewPreferenceGuard]);

  const todayTotals = useMemo(
    () => ({
      protein: entries.reduce((sum, entry) => sum + entry.protein, 0),
      carbs: entries.reduce((sum, entry) => sum + entry.carbs, 0),
      fats: entries.reduce((sum, entry) => sum + entry.fats, 0),
      fiber: entries.reduce((sum, entry) => sum + entry.fiber, 0),
    }),
    [entries],
  );
  const consumedKcal = useMemo(() => caloriesTotal(entries), [entries]);
  const goalProgress = useMemo(
    () => calculateGoalProgress(consumedKcal, goal.calories),
    [consumedKcal, goal.calories],
  );
  const effectiveTargets: MacroTargets = macroTargets ?? goal;
  const macroTargetBars = useMemo(
    () =>
      (
        [
          {
            key: 'protein',
            label: 'Protein',
            actual: todayTotals.protein,
            target: effectiveTargets.protein,
          },
          {
            key: 'carbs',
            label: 'Carbs',
            actual: todayTotals.carbs,
            target: effectiveTargets.carbs,
          },
          { key: 'fats', label: 'Fats', actual: todayTotals.fats, target: effectiveTargets.fats },
        ] as const
      )
        .filter(({ target }) => target > 0)
        .map(({ key, label, actual, target }) => ({
          key,
          label,
          actual,
          target,
          progress: buildTargetProgress(actual, target),
        })),
    [todayTotals, effectiveTargets],
  );
  const macroSummaryRows = useMemo(
    () =>
      macroTargetBars.map(({ key, label, actual, target, progress }) => ({
        key,
        label,
        actual,
        target,
        percent: progress.percent,
        remaining: progress.remaining,
        over: progress.over,
      })),
    [macroTargetBars],
  );
  const groupedEntries = useMemo<MealGroup[]>(
    () =>
      MEAL_OPTIONS.map((option) => {
        const mealEntries = entries.filter((entry) => entry.meal_type === option.value);
        return {
          mealType: option.value,
          label: option.label,
          entries: mealEntries,
          totalCalories: caloriesTotal(mealEntries),
        };
      }).filter((section) => section.entries.length > 0),
    [entries],
  );
  const daysLogged = useMemo(
    () => summary364.reduce((count, day) => (day.totalCalories > 0 ? count + 1 : count), 0),
    [summary364],
  );
  const averageKcal = useMemo(() => {
    if (daysLogged === 0) return 0;
    const total = summary364.reduce((sum, day) => sum + day.totalCalories, 0);
    return Math.round(total / daysLogged);
  }, [summary364, daysLogged]);
  const dailyTrend = useMemo(
    () => (historyOpen ? buildDailyTrend(summary364) : null),
    [historyOpen, summary364],
  );
  const calorieHeatmapDays = useMemo(
    () => (historyOpen ? buildCalorieHeatmapDays(summary364, goal.calories, 365) : null),
    [historyOpen, summary364, goal.calories],
  );
  const macroInputOptions = editingEntryId ? EDIT_MACRO_INPUT : undefined;
  const draftMacros = useMemo(
    () => ({
      protein: parseNumericInput(protein, macroInputOptions) ?? 0,
      carbs: parseNumericInput(carbs, macroInputOptions) ?? 0,
      fats: parseNumericInput(fats, macroInputOptions) ?? 0,
      fiber: parseNumericInput(fiber, macroInputOptions) ?? 0,
    }),
    [protein, carbs, fats, fiber, macroInputOptions],
  );
  const effectiveKcal = useMemo(() => {
    if (kcalSource) return resolveEntryKcal(kcalSource, draftMacros);
    const { protein, carbs, fats, fiber } = draftMacros;
    return kcalFromMacros(protein, carbs, fats, fiber);
  }, [kcalSource, draftMacros]);
  const entryDateError = useMemo(
    () => (editingEntryId ? validateConsumedDateKey(entryDateKey) : null),
    [editingEntryId, entryDateKey],
  );
  const entryDateMax = new Date();
  entryDateMax.setHours(23, 59, 59, 999);

  const resetCalorieForm = useCallback(() => {
    setFood('');
    setProtein('');
    setCarbs('');
    setFats('');
    setFiber('');
    setMealType('breakfast');
    setPortionUnit('serving');
    setQuantity('1');
    setBaseNutrition(null);
    setEntryDateKey(surfaceDateKey);
    setShowEntryDatePicker(false);
    setEditingEntryId(null);
    setKcalSource(null);
    setCalorieError(null);
    setEditBaseline(null);
  }, [surfaceDateKey]);

  const entryDraftSnapshot = JSON.stringify([
    food,
    protein,
    carbs,
    fats,
    fiber,
    mealType,
    entryDateKey,
    effectiveKcal,
  ]);
  const hasUnsavedEntryDraft =
    !isSavingEntry &&
    (editingEntryId
      ? entryModalVisible && editBaseline !== null && entryDraftSnapshot !== editBaseline
      : [food, protein, carbs, fats, fiber].some((value) => value.trim() !== ''));
  useUnsavedDraft(hasUnsavedEntryDraft, entryDraftSnapshot);

  const setAndPersistViewMode = useCallback(
    (nextMode: CaloriesViewMode) => {
      viewPreferenceGuard.markChoiceMade();
      setViewMode(nextMode);
      setCopyStatus(null);
      void AsyncStorage.setItem(CALORIES_VIEW_MODE_STORAGE_KEY, nextMode).catch(() => undefined);
    },
    [viewPreferenceGuard],
  );

  /** Re-anchor base nutrition whenever the user manually edits a macro field. */
  const syncBaseFromManualMacros = useCallback(
    (nextProtein: string, nextCarbs: string, nextFats: string, nextFiber: string) => {
      const unitCfg = getPortionUnitConfig(portionUnit);
      const parsedQty =
        parseNumericInput(quantity, { allowDecimal: unitCfg.allowDecimal }) ??
        unitCfg.defaultQuantity;
      const safeQty = parsedQty > 0 ? parsedQty : unitCfg.defaultQuantity;
      const p = parseNumericInput(nextProtein, macroInputOptions) ?? 0;
      const c = parseNumericInput(nextCarbs, macroInputOptions) ?? 0;
      const f = parseNumericInput(nextFats, macroInputOptions) ?? 0;
      const fi = parseNumericInput(nextFiber, macroInputOptions) ?? 0;
      if (p > 0 || c > 0 || f > 0 || fi > 0) {
        setBaseNutrition({
          baseQuantity: safeQty,
          protein: p,
          carbs: c,
          fats: f,
          fiber: fi,
          calories: null,
        });
      } else {
        setBaseNutrition(null);
      }
    },
    [portionUnit, quantity, macroInputOptions],
  );

  const handleQuantityChange = useCallback(
    (nextQtyText: string) => {
      setCalorieError(null);
      setQuantity(nextQtyText);
      const unitCfg = getPortionUnitConfig(portionUnit);
      const parsedQty = parseNumericInput(nextQtyText, { allowDecimal: unitCfg.allowDecimal });
      if (!baseNutrition || parsedQty === null || parsedQty <= 0) return;

      const allowFractional = editingEntryId !== null;
      const scaled = scaleNutritionByQuantity(baseNutrition, parsedQty, allowFractional);
      setProtein(scaled.protein);
      setCarbs(scaled.carbs);
      setFats(scaled.fats);
      setFiber(scaled.fiber);
      if (scaled.calories !== null) {
        setKcalSource({
          calories: scaled.calories,
          protein: parseNumericInput(scaled.protein, macroInputOptions) ?? 0,
          carbs: parseNumericInput(scaled.carbs, macroInputOptions) ?? 0,
          fats: parseNumericInput(scaled.fats, macroInputOptions) ?? 0,
          fiber: parseNumericInput(scaled.fiber, macroInputOptions) ?? 0,
        });
      }
    },
    [portionUnit, baseNutrition, editingEntryId, macroInputOptions],
  );

  const handlePortionUnitChange = useCallback(
    (nextUnit: PortionUnit) => {
      if (nextUnit === portionUnit) return;
      const nextCfg = getPortionUnitConfig(nextUnit);
      setPortionUnit(nextUnit);
      setQuantity(String(nextCfg.defaultQuantity));
      const { protein: p, carbs: c, fats: f, fiber: fi } = draftMacros;
      if (p > 0 || c > 0 || f > 0 || fi > 0 || effectiveKcal > 0) {
        setBaseNutrition({
          baseQuantity: nextCfg.defaultQuantity,
          protein: p,
          carbs: c,
          fats: f,
          fiber: fi,
          calories: kcalSource ? effectiveKcal : null,
        });
      }
    },
    [draftMacros, effectiveKcal, kcalSource, portionUnit],
  );

  /** Shared prefill for saved-meal and frequent-food chips; identical tap path. */
  const applyMealToDraft = useCallback((meal: MealPrefillSource) => {
    setCalorieError(null);
    setEditingEntryId(null);
    const draft = prefillDraftFromMeal({
      food_name: meal.food_name,
      calories: meal.calories,
      protein: meal.protein,
      carbs: meal.carbs,
      fats: meal.fats,
      fiber: meal.fiber ?? 0,
    });
    setKcalSource(draft.kcalSource);
    setFood(draft.food);
    setProtein(draft.protein);
    setCarbs(draft.carbs);
    setFats(draft.fats);
    setFiber(draft.fiber);
    setMealType(meal.meal_type as MealType);
    setPortionUnit('serving');
    setQuantity('1');
    setBaseNutrition({
      baseQuantity: 1,
      protein: draft.kcalSource.protein,
      carbs: draft.kcalSource.carbs,
      fats: draft.kcalSource.fats,
      fiber: draft.kcalSource.fiber,
      calories: draft.kcalSource.calories,
    });
  }, []);

  const handleSelectSavedMeal = useCallback(
    (meal: SavedMeal) => {
      applyMealToDraft(meal);
      if (viewMode === 'diary') {
        setEntryModalVisible(true);
      }
    },
    [applyMealToDraft, viewMode],
  );

  const handleSelectFrequentFood = useCallback(
    (food_: FrequentFood) => {
      applyMealToDraft(food_.latestEntry);
      if (viewMode === 'diary') {
        setEntryModalVisible(true);
      }
    },
    [applyMealToDraft, viewMode],
  );

  const openEntryEditModal = (entry: CalorieEntry) => {
    setFood(entry.food_name);
    setProtein(String(entry.protein));
    setCarbs(String(entry.carbs));
    setFats(String(entry.fats));
    setFiber(String(entry.fiber ?? 0));
    setMealType(entry.meal_type);
    setPortionUnit('serving');
    setQuantity('1');
    setBaseNutrition({
      baseQuantity: 1,
      protein: entry.protein,
      carbs: entry.carbs,
      fats: entry.fats,
      fiber: entry.fiber ?? 0,
      calories: entry.calories,
    });
    setEntryDateKey(entry.consumed_on);
    setShowEntryDatePicker(false);
    setEditingEntryId(entry.id);
    setKcalSource({
      calories: entry.calories,
      protein: entry.protein,
      carbs: entry.carbs,
      fats: entry.fats,
      fiber: entry.fiber ?? 0,
    });
    setCalorieError(validateConsumedDateKey(entry.consumed_on));
    setEditBaseline(
      JSON.stringify([
        entry.food_name,
        String(entry.protein),
        String(entry.carbs),
        String(entry.fats),
        String(entry.fiber ?? 0),
        entry.meal_type,
        entry.consumed_on,
        entry.calories,
      ]),
    );
    setEntryModalVisible(true);
  };

  const openManualAddModal = (query = '', targetMeal?: MealType) => {
    const prefilledFood = query.trim();
    resetCalorieForm();
    if (prefilledFood) {
      setFood(prefilledFood);
    }
    if (targetMeal) {
      setMealType(targetMeal);
    }
    setEntryModalVisible(true);
  };

  const handleDeleteEntry = useCallback(
    async (entry: CalorieEntry) => {
      const confirmed = await confirm({
        title: 'Delete entry',
        message: `Delete "${entry.food_name}" (${entry.calories} kcal)? This cannot be undone.`,
        confirmLabel: 'Delete entry',
        confirmVariant: 'danger',
      });
      if (!confirmed) return;
      setDeleteError(null);
      try {
        await deleteCalorieEntry(entry.id);
      } catch {
        setDeleteError('Could not delete entry. Please try again.');
        return;
      }
      if (editingEntryId === entry.id) {
        setEntryModalVisible(false);
        resetCalorieForm();
      }
      await refreshAfterMutation.current();
    },
    [confirm, editingEntryId, resetCalorieForm],
  );

  const toggleMealGroup = useCallback((meal: MealType) => {
    setCollapsedMeals((current) => ({
      ...current,
      [meal]: !(current[meal] ?? false),
    }));
  }, []);

  const handleSelectDiaryDate = useCallback((dateKey: string) => {
    setCopyStatus(null);
    setFollowsToday(dateKey === toDateKey());
    setSelectedDateKey(dateKey);
  }, []);

  const handleCopyFromDay = useCallback(
    async (sourceDateKey: string) => {
      try {
        const result = await copyCalorieEntriesFromDay(sourceDateKey, surfaceDateKey);
        if (result.status === 'copied') {
          setCopyStatus(
            `Copied ${result.copiedCount} ${
              result.copiedCount === 1 ? 'entry' : 'entries'
            } into ${formatDayContextLabel(surfaceDateKey)}.`,
          );
        } else if (result.status === 'source-empty') {
          setCopyStatus('No entries were logged on that day.');
        } else {
          setCopyStatus('That day cannot be copied onto the selected day.');
        }
      } catch {
        setCopyStatus('Copy failed. Nothing was changed.');
      }
      await refreshAfterMutation.current();
    },
    [surfaceDateKey],
  );

  const handleQuickAddKcal = useCallback(
    async (kcal: number) => {
      const releaseRewardClaim = claimAction('nutrition', surfaceDateKey);
      try {
        await addCalorieEntry(
          {
            foodName: QUICK_ADD_FOOD_NAME,
            calories: kcal,
            protein: 0,
            carbs: 0,
            fats: 0,
            fiber: 0,
            mealType: 'snack',
            consumedOn: surfaceDateKey,
          },
          { maintainSavedMeal: false },
        );
        recordAction('nutrition', surfaceDateKey);
      } finally {
        releaseRewardClaim();
      }
      void refreshAfterMutation.current().catch(() => undefined);
    },
    [claimAction, surfaceDateKey, recordAction],
  );

  const handleSubmit = () => {
    const unitCfg = getPortionUnitConfig(portionUnit);
    const parsedQty = parseNumericInput(quantity, { allowDecimal: unitCfg.allowDecimal });
    if (parsedQty === null || parsedQty <= 0) {
      setCalorieError('Portion quantity must be greater than 0.');
      return;
    }

    const entryError = validateCalorieEntry(food, protein, carbs, fats, fiber, macroInputOptions);
    if (entryError) {
      setCalorieError(entryError);
      return;
    }

    const kcalError = validateCalorieComputedKcal(effectiveKcal);
    if (kcalError) {
      setCalorieError(kcalError);
      return;
    }

    if (editingEntryId) {
      const dateError = validateConsumedDateKey(entryDateKey);
      if (dateError) {
        setCalorieError(dateError);
        return;
      }
    }

    setCalorieError(null);
    if (!entrySubmitGuard.current.tryStart()) return;
    setIsSavingEntry(true);
    void (async () => {
      const targetDateKey = editingEntryId ? entryDateKey : surfaceDateKey;
      const releaseRewardClaim = claimAction('nutrition', targetDateKey);
      try {
        if (editingEntryId) {
          const updateResult = await updateCalorieEntry(editingEntryId, {
            foodName: food.trim(),
            ...draftMacros,
            mealType,
            consumedOn: entryDateKey,
            calories: effectiveKcal,
          });
          const editError = calorieEditSaveError(updateResult);
          if (editError) {
            setCalorieError(editError);
            await refreshAfterMutation.current();
            return;
          }
        } else {
          await addCalorieEntry({
            foodName: food.trim(),
            calories: effectiveKcal,
            ...draftMacros,
            mealType,
            consumedOn: surfaceDateKey,
          });
        }

        resetCalorieForm();
        setEntryModalVisible(false);
        recordAction('nutrition', targetDateKey);
        await refreshAfterMutation.current();
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : typeof error === 'string'
              ? error
              : 'Could not save entry.';
        setCalorieError(message);
      } finally {
        releaseRewardClaim();
        entrySubmitGuard.current.finish();
        setIsSavingEntry(false);
      }
    })();
  };

  const editEntryFooter = (
    <View className="flex-row gap-2">
      <View className="flex-1">
        <Button
          label="Cancel"
          variant="ghost"
          onPress={() => {
            setEntryModalVisible(false);
            resetCalorieForm();
          }}
        />
      </View>
      <View className="flex-1">
        <Button
          label={editingEntryId ? 'Save changes' : 'Add entry'}
          onPress={handleSubmit}
          color={COLOR}
          loading={isSavingEntry}
          disabled={entryDateError !== null}
        />
      </View>
    </View>
  );

  const overBy = goalProgress.over ? consumedKcal - goal.calories : 0;
  const heroVisual = caloriesHeroVisual({
    appearance: resolvedTheme,
    accentFill: sectionAccents.calories.fill,
    accentText: sectionAccents.calories.text,
    surface: tokens.surface,
    surfaceSunken: tokens.surfaceSunken,
    text: tokens.text,
    textMuted: tokens.textMuted,
  });
  const remainingLabel = goalProgress.over
    ? `${formatKcal(overBy)} kcal over`
    : `${formatKcal(goalProgress.remaining)} kcal left`;

  const isScalingActive = baseNutrition !== null;

  return (
    <WorkspacePage
      title="Nutrition"
      subtitle="Fuel your day, your way."
      moduleTag="Workspace / Nutrition"
      moduleAccentColor={MODULE_TILES.nutrition.tile}
      headerActions={
        <View className="flex-row items-center gap-2">
          <SupportingHeaderActions />
          <Pressable
            onPress={() => openManualAddModal('')}
            accessibilityRole="button"
            accessibilityLabel="Add food entry"
            className="min-h-[44px] flex-row items-center gap-[5px] rounded-2xl px-4 py-[10px] active:opacity-85"
            style={{
              backgroundColor: MODULE_TILES.nutrition.tile,
            }}
          >
            <MaterialIcons name="add" size={18} color={MODULE_TILES.nutrition.ink} />
            <Text
              variant="label"
              className="font-bold"
              style={{ color: MODULE_TILES.nutrition.ink }}
            >
              Food
            </Text>
          </Pressable>
        </View>
      }
    >
      <TwoColumnGrid
        primary={
          <View>
            <CaloriesDailyHero
              label={remainingLabel}
              consumed={consumedKcal}
              goal={goal.calories}
              over={goalProgress.over}
              overBy={overBy}
              percent={goalProgress.percent}
              dateKey={surfaceDateKey}
              barFill={heroVisual.barFill}
              mutedInk={MODULE_TILES.nutrition.ink}
              metricInk={MODULE_TILES.nutrition.ink}
              macroRows={macroSummaryRows}
              onEditGoal={() => setGoalSheetVisible(true)}
            />

            <View className="mb-3">
              <ViewModeSwitch
                value={viewMode}
                onChange={setAndPersistViewMode}
                accentColor={heroVisual.segmentedAccent}
              />
            </View>

            {viewMode === 'form' ? (
              <CaloriesFormView
                accentColor={COLOR}
                primaryActionColor={heroVisual.ctaFace}
                groups={groupedEntries}
                collapsedMeals={collapsedMeals}
                logDateKey={surfaceDateKey}
                onLogToToday={() => handleSelectDiaryDate(toDateKey())}
                food={food}
                protein={protein}
                carbs={carbs}
                fats={fats}
                fiber={fiber}
                mealType={mealType}
                mealOptions={MEAL_OPTIONS}
                computedKcal={effectiveKcal}
                calorieError={calorieError}
                quantity={quantity}
                portionUnit={portionUnit}
                isScalingActive={isScalingActive}
                onQuantityChange={handleQuantityChange}
                onPortionUnitChange={handlePortionUnitChange}
                onFoodChange={(value) => {
                  setCalorieError(null);
                  setFood(value);
                }}
                onProteinChange={(value) => {
                  setCalorieError(null);
                  setProtein(value);
                  syncBaseFromManualMacros(value, carbs, fats, fiber);
                }}
                onCarbsChange={(value) => {
                  setCalorieError(null);
                  setCarbs(value);
                  syncBaseFromManualMacros(protein, value, fats, fiber);
                }}
                onFatsChange={(value) => {
                  setCalorieError(null);
                  setFats(value);
                  syncBaseFromManualMacros(protein, carbs, value, fiber);
                }}
                onFiberChange={(value) => {
                  setCalorieError(null);
                  setFiber(value);
                  syncBaseFromManualMacros(protein, carbs, fats, value);
                }}
                onMealTypeChange={(value) => {
                  setCalorieError(null);
                  setMealType(value);
                }}
                onAddEntry={handleSubmit}
                onAddToMeal={(meal) => openManualAddModal('', meal)}
                onToggleGroup={toggleMealGroup}
                onEditEntry={openEntryEditModal}
                onDeleteEntry={handleDeleteEntry}
                error={deleteError}
              />
            ) : (
              <CaloriesDiaryView
                accentColor={COLOR}
                groups={groupedEntries}
                collapsedMeals={collapsedMeals}
                selectedDateKey={surfaceDateKey}
                summaries={summary364}
                copyStatus={copyStatus}
                error={deleteError}
                onManualAdd={openManualAddModal}
                onToggleGroup={toggleMealGroup}
                onSelectDate={handleSelectDiaryDate}
                onCopyFromDay={handleCopyFromDay}
                onEditEntry={openEntryEditModal}
                onDeleteEntry={handleDeleteEntry}
              />
            )}

            <CaloriesHistorySection
              open={historyOpen}
              onToggle={() => setHistoryOpen((open) => !open)}
              accentColor={COLOR}
              dailyTrend={dailyTrend}
              summaries={summary364}
              heatmapDays={calorieHeatmapDays}
              goalKcal={goal.calories}
              daysLogged={daysLogged}
              averageKcal={averageKcal}
            />
          </View>
        }
        secondary={
          <View>
            <CalorieQuickLogCard
              accentColor={COLOR}
              recentMeals={recentMeals}
              frequentFoods={frequentFoods}
              savedMealCount={allSavedMeals.length}
              onSelectSavedMeal={handleSelectSavedMeal}
              onSelectFrequentFood={handleSelectFrequentFood}
              onQuickAddKcal={handleQuickAddKcal}
              onBrowseSavedMeals={() => setSearchSheetVisible(true)}
              onCustomFood={() => openManualAddModal('')}
            >
              {viewMode === 'diary' ? (
                <DiaryQuickAddSearch
                  accentColor={COLOR}
                  allSavedMeals={allSavedMeals}
                  onSelectSavedMeal={handleSelectSavedMeal}
                  onBrowseSavedMeals={() => setSearchSheetVisible(true)}
                  onManualAdd={openManualAddModal}
                />
              ) : null}
            </CalorieQuickLogCard>

            <CaloriesMacroSummary
              rows={macroSummaryRows}
              totals={todayTotals}
              barFill={heroVisual.barFill}
              mutedInk={heroVisual.mutedInk}
              onEditTargets={() => setTargetsSheetVisible(true)}
            />
            {macroSaveNote ? (
              <Text
                variant="caption"
                tone="warning"
                accessibilityLabel="Macro targets backup status"
                className="mb-3 px-1"
              >
                {macroSaveNote}
              </Text>
            ) : null}
          </View>
        }
      />

      <CalorieGoalModal
        visible={goalSheetVisible}
        currentGoal={goal}
        onSave={async (newGoal) => {
          await setCalorieGoal(newGoal);
          setGoal(newGoal);
        }}
        onClose={() => setGoalSheetVisible(false)}
      />

      <MacroTargetsModal
        visible={targetsSheetVisible}
        currentTargets={effectiveTargets}
        onSave={async (next) => {
          const result = await saveMacroTargets(next);
          setMacroTargets(next);
          setMacroSaveNote(
            result.backupEnqueued
              ? null
              : 'Targets saved locally. Backup update could not be confirmed.',
          );
        }}
        onClose={() => setTargetsSheetVisible(false)}
      />

      <SavedMealSearchModal
        visible={searchSheetVisible}
        meals={allSavedMeals}
        onSelect={(meal) => {
          handleSelectSavedMeal(meal);
          setSearchSheetVisible(false);
        }}
        onClose={() => setSearchSheetVisible(false)}
        onDeleted={() => {
          void refreshAfterMutation.current();
        }}
      />

      <Modal
        title={editingEntryId ? 'Edit entry' : 'Manual add'}
        visible={entryModalVisible}
        onClose={() => {
          setEntryModalVisible(false);
          resetCalorieForm();
        }}
        scroll
      >
        {editingEntryId ? (
          <View className="mb-1">
            <Text className="mb-1 text-sm font-medium">Consumed on</Text>
            {Platform.OS === 'web' ? (
              <TextField
                label="Date (YYYY-MM-DD)"
                accessibilityLabel="Consumed date"
                value={entryDateKey}
                onChangeText={(t) => {
                  const next = t.trim();
                  setEntryDateKey(next);
                  setCalorieError(validateConsumedDateKey(next));
                }}
              />
            ) : (
              <>
                <Pressable
                  onPress={() => setShowEntryDatePicker(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Change consumed date"
                  className="py-2"
                >
                  <Text className="text-sm" style={{ color: tokens.textMuted }}>
                    {formatDayContextLabel(entryDateKey)}
                  </Text>
                </Pressable>
                {showEntryDatePicker ? (
                  <DateTimePicker
                    value={
                      isValidDateKey(entryDateKey)
                        ? new Date(entryDateKey + 'T12:00:00')
                        : new Date()
                    }
                    mode="date"
                    display="default"
                    maximumDate={entryDateMax}
                    onChange={(event, selectedDate) => {
                      setShowEntryDatePicker(false);
                      if (event.type === 'set' && selectedDate) {
                        const next = toDateKey(selectedDate);
                        setEntryDateKey(next);
                        setCalorieError(validateConsumedDateKey(next));
                      }
                    }}
                  />
                ) : null}
              </>
            )}
          </View>
        ) : null}
        <CaloriesEntryFields
          fieldIdPrefix="cal-edit"
          allowFractionalMacros={editingEntryId !== null}
          food={food}
          protein={protein}
          carbs={carbs}
          fats={fats}
          fiber={fiber}
          mealType={mealType}
          mealOptions={MEAL_OPTIONS}
          computedKcal={effectiveKcal}
          calorieError={calorieError}
          accentColor={COLOR}
          quantity={quantity}
          portionUnit={portionUnit}
          isScalingActive={isScalingActive}
          onQuantityChange={handleQuantityChange}
          onPortionUnitChange={handlePortionUnitChange}
          onFoodChange={(value) => {
            setCalorieError(null);
            setFood(value);
          }}
          onProteinChange={(value) => {
            setCalorieError(null);
            setProtein(value);
            syncBaseFromManualMacros(value, carbs, fats, fiber);
          }}
          onCarbsChange={(value) => {
            setCalorieError(null);
            setCarbs(value);
            syncBaseFromManualMacros(protein, value, fats, fiber);
          }}
          onFatsChange={(value) => {
            setCalorieError(null);
            setFats(value);
            syncBaseFromManualMacros(protein, carbs, value, fiber);
          }}
          onFiberChange={(value) => {
            setCalorieError(null);
            setFiber(value);
            syncBaseFromManualMacros(protein, carbs, fats, value);
          }}
          onMealTypeChange={(value) => {
            setCalorieError(null);
            setMealType(value);
          }}
          footer={editEntryFooter}
        />
      </Modal>

      {confirmationDialog}
    </WorkspacePage>
  );
}
