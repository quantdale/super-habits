import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SECTION_COLORS } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { useDayRolloverGeneration } from '@/core/providers/dayRolloverContext';
import { useGamification } from '@/features/gamification/gamificationContext';
import { useConfirmationDialog } from '@/core/ui/useConfirmationDialog';
import { Button } from '@/core/ui/Button';
import { Modal } from '@/core/ui/Modal';
import { PageHeader } from '@/core/ui/PageHeader';
import { Screen } from '@/core/ui/Screen';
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
import { loadMacroTargets, saveMacroTargets } from './caloriesTargets';
import { MacroTargetsModal } from './MacroTargetsModal';
import { CaloriesDailyHero } from './CaloriesDailyHero';
import { caloriesHeroVisual } from './caloriesHero.visual';
import { CaloriesDiaryView } from './CaloriesDiaryView';
import { CaloriesEntryFields } from './CaloriesEntryFields';
import { CaloriesFormView } from './CaloriesFormView';
import { CaloriesHistorySection } from './CaloriesHistorySection';
import { CaloriesMacroSummary } from './CaloriesMacroSummary';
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
  // The control stretches to the hero width so both segment labels get an
  // equal half and the sliding pill always lands exactly on its label.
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
 * Calories (V3 W10 reconstruction, R5): one logging-first surface with two
 * entry modes. The remaining-kcal number is the dominant daily indicator
 * (screen title); a compact macro summary carries totals and targets; every
 * fast entry path sits in one quick-log card; the day's entries are
 * meal-grouped with immediately accessible edit/delete actions; and all
 * historical trends live behind one collapsed disclosure so analytics never
 * compete with logging. Doc-copy subtitles (SYS-06) are gone, food chips
 * wrap instead of truncating (SYS-18), and no floating control overlaps the
 * form (SUR-07).
 *
 * Persistence semantics are unchanged from the pre-W10 surface: the same
 * data-layer write paths, sync/backup intents, saved-meal maintenance rules,
 * goal/target persistence, and day-correction contract.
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
  /**
   * Stored kcal + macros of the row being edited or the meal chip prefilled
   * into the draft. The stored kcal stands in for the macro-derived value
   * while the macro fields still match this source (kcal-only "Quick add"
   * rows and explicit-kcal rows from the command path cannot be derived from
   * macros at all); `resolveEntryKcal` switches to derivation as soon as the
   * user edits a macro.
   */
  const [kcalSource, setKcalSource] = useState<EntryKcalSource | null>(null);
  const [entryDateKey, setEntryDateKey] = useState<string>(() => toDateKey());
  const [showEntryDatePicker, setShowEntryDatePicker] = useState(false);
  const [entryModalVisible, setEntryModalVisible] = useState(false);
  const [isSavingEntry, setIsSavingEntry] = useState(false);
  /**
   * Field snapshot taken when the edit modal opens, so an untouched edit
   * session never counts as unsaved input. Null on the create path.
   */
  const [editBaseline, setEditBaseline] = useState<string | null>(null);
  const entrySubmitGuard = useRef(createSubmitGuard());
  const [viewMode, setViewMode] = useState<CaloriesViewMode>('form');
  /** AsyncStorage hydration resolves asynchronously; on a slow cold start it
   *  can settle AFTER the user already tapped the view switch, and a plain
   *  setViewMode(stored) would silently revert their choice. The shared
   *  precedence guard owns the F-05 contract (see lib/preferencePrecedence). */
  const viewPreferenceGuard = useMemo(() => createPreferencePrecedenceGuard(), []);
  const [collapsedMeals, setCollapsedMeals] = useState<Partial<Record<MealType, boolean>>>({});
  const [macroTargets, setMacroTargets] = useState<MacroTargets | null>(null);
  const [macroSaveNote, setMacroSaveNote] = useState<string | null>(null);
  const [targetsSheetVisible, setTargetsSheetVisible] = useState(false);
  // Diary day selection (findings 1/6): defaults to today; the diary
  // navigator moves it and every entry read follows it.
  const [selectedDateKey, setSelectedDateKey] = useState(() => toDateKey());
  /** True while the diary selection tracks the current local day. An explicit
   *  past-day navigation detaches it so a midnight tick never yanks the user
   *  away from the day they deliberately opened (decided contract D9b). */
  const [followsToday, setFollowsToday] = useState(true);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  /** Day-log write failure (a failed delete must never look deleted). */
  const [deleteError, setDeleteError] = useState<string | null>(null);
  /** History & insights disclosure (W10): collapsed by default so the logging
   *  surface leads and the heavy rolling derivations only run while open. */
  const [historyOpen, setHistoryOpen] = useState(false);

  /**
   * The ONE day the Calories surface shows AND writes to.
   *
   * Both modes share it: the diary navigator moves `selectedDateKey`, and the
   * inline form, the quick-add chips, the kcal quick add, and the manual-add
   * modal all log to this resolved day (audit C #14 — Form mode used to fall
   * back to an implicit "today").
   *
   * A selection that has drifted into the future (a clock/timezone move
   * BACKWARDS past an explicitly selected past day, or a restored preference)
   * collapses onto today — and the DISPLAY follows the same collapse, because
   * showing a day the writes do not reach silently files meals onto a day the
   * visible diary never showed.
   *
   * The memo also depends on `dayGeneration` (the app-wide local-day signal):
   * a backwards clock/timezone move can turn an explicitly selected past day
   * into a future one WITHOUT touching `selectedDateKey` (D9b keeps that
   * pinned), so a selection-only dependency list would keep serving the day it
   * cached before the move and the diary would stay on a day its writes cannot
   * reach.
   */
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
    // Rolling 30-day window feeding the Frequent chips (most-logged foods).
    const startWindow = new Date();
    startWindow.setDate(startWindow.getDate() - 29);

    // The diary's saved-meal search is interactive as soon as the Calories
    // section appears. Start its small catalog independently of the heavier
    // entry/summary reads and publish it as soon as it is ready so an early
    // search never waits for unrelated aggregate work.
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

  // A mutation may finish after navigation or midnight. Refresh the day
  // currently on screen while keeping the mutation targeted at its original row/day.
  const refreshAfterMutation = useRef(refresh);
  useLayoutEffect(() => {
    refreshAfterMutation.current = refresh;
  }, [refresh]);

  useActiveForegroundRefresh(isActive, refresh, dayGeneration);
  useSectionRefresh('calories', refresh, isActive);

  useEffect(() => {
    // D9b: when the local day rolls over, a selection that pointed at
    // "today" must follow the new day so the active section never renders
    // yesterday's totals under the Today header. An explicitly selected
    // past day stays put — while it is still a past day.
    if (followsToday) {
      queueMicrotask(() => setSelectedDateKey(todayKey));
      return;
    }
    // A BACKWARDS day change (clock or timezone moved before the explicitly
    // selected day) makes that pin impossible: `surfaceDateKey` already clamps
    // the surface to today, and keeping the stale pin would snap the surface
    // back to an unreachable day on the next forward move. Release it.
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
  // History facts are cheap rollups over the already-loaded 365-day summary;
  // the expensive chart/heatmap derivations only run while the disclosure is
  // open, so the logging surface's refresh cost stays bounded.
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
  // Existing rows can contain fractional grams from command or linked-action
  // logs. Use the same parsed values for the preview, validation and update.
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
  /**
   * Pre-submit consumed-date validation for the edit modal (mirrors
   * `assertConsumableDateKey`): the error surfaces as soon as the date
   * becomes invalid/future, and Save stays disabled until it is saveable.
   * Null on the create path (no free date field there).
   */
  const entryDateError = useMemo(
    () => (editingEntryId ? validateConsumedDateKey(entryDateKey) : null),
    [editingEntryId, entryDateKey],
  );
  // End of today (local) capping the native date picker. Computed per
  // render (cheap) so a midnight rollover can never leave a stale cap.
  const entryDateMax = new Date();
  entryDateMax.setHours(23, 59, 59, 999);

  // Stable identity: `handleDeleteEntry` is a `useCallback` that resets the
  // form on the deleted row's own edit session, so this must not be a fresh
  // closure per render (`react-hooks/exhaustive-deps`).
  const resetCalorieForm = useCallback(() => {
    setFood('');
    setProtein('');
    setCarbs('');
    setFats('');
    setFiber('');
    setMealType('breakfast');
    // The edit-only date field starts on the day the surface is showing, so a
    // stale value from a previous edit session can never survive a reset
    // (audit C §3.6).
    setEntryDateKey(surfaceDateKey);
    setShowEntryDatePicker(false);
    setEditingEntryId(null);
    setKcalSource(null);
    setCalorieError(null);
    setEditBaseline(null);
  }, [surfaceDateKey]);

  /**
   * Unsaved entry input (web: guards refresh/close and PWA update apply). A
   * create draft is dirty once any field holds text; an edit session once a
   * field differs from the row it opened with. Input already handed to the
   * save is not a draft any more: the write queue owns it.
   */
  const entryDraftSnapshot = JSON.stringify([
    food,
    protein,
    carbs,
    fats,
    fiber,
    mealType,
    entryDateKey,
  ]);
  const hasUnsavedEntryDraft =
    !isSavingEntry &&
    (editingEntryId
      ? entryModalVisible && editBaseline !== null && entryDraftSnapshot !== editBaseline
      : [food, protein, carbs, fats, fiber].some((value) => value.trim() !== ''));
  useUnsavedDraft(hasUnsavedEntryDraft, entryDraftSnapshot);

  const setAndPersistViewMode = useCallback(
    (nextMode: CaloriesViewMode) => {
      // A manual choice always wins over the still-pending AsyncStorage
      // hydration (see viewPreferenceGuard).
      viewPreferenceGuard.markChoiceMade();
      setViewMode(nextMode);
      // The selected day is SHARED by both modes, so switching views must not
      // silently retarget the day the user is looking at. Entering Form mode
      // from a past diary day keeps that day — the header, the totals and the
      // day log all name it via `formatDayContext`/the day log, so nothing can
      // be labelled "Today" while showing another day (decided contract D9b).
      setCopyStatus(null);
      void AsyncStorage.setItem(CALORIES_VIEW_MODE_STORAGE_KEY, nextMode).catch(() => undefined);
    },
    [viewPreferenceGuard],
  );

  /** Shared prefill for saved-meal and frequent-food chips; identical tap path. */
  const applyMealToDraft = useCallback((meal: MealPrefillSource) => {
    setCalorieError(null);
    setEditingEntryId(null);
    // Draft fields are integer-only, so the stored macros are rendered in the
    // same whole grams the form submits and the `kcalSource` describes THOSE
    // grams with the meal's own kcal. Prefilling the raw numbers put text the
    // form can never parse into an integer field ("12.5"), which submit
    // collapsed to 0 and refused — a one-tap re-log that could not be saved.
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
    // Surface a legacy future date immediately (Save is also disabled
    // via entryDateError); today/past entries clear any stale error.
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
      ]),
    );
    setEntryModalVisible(true);
  };

  const openManualAddModal = (query = '') => {
    const prefilledFood = query.trim();
    resetCalorieForm();
    if (prefilledFood) {
      setFood(prefilledFood);
    }
    setEntryModalVisible(true);
  };

  const handleDeleteEntry = useCallback(
    async (entry: CalorieEntry) => {
      // Entries are deleted from a visible row action, so the destructive step
      // is confirmed explicitly (the retired swipe-to-reveal protected against
      // stray taps by hiding the action).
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
        // A failed delete must never look like a deleted row: the entry stays
        // in the log and the failure is surfaced next to it.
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

  /**
   * Copy a previous day into the selected diary day. The structured
   * CopyDayResult is surfaced as inline status text; refresh() then reloads
   * the selected day so copied entries appear immediately.
   */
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
        // The copy is all-or-nothing: a failure left the selected day intact.
        setCopyStatus('Copy failed. Nothing was changed.');
      }
      await refreshAfterMutation.current();
    },
    [surfaceDateKey],
  );

  /**
   * Kcal-only quick add. calorie_entries stores an explicit calories column,
   * so a zero-macro entry needs no fabricated macros and no schema change;
   * it rides the same create path (sync/backup intents included) as the full
   * form and logs onto the diary's selected day (today in form mode).
   *
   * A one-off kcal log is not a reusable meal, so saved-meal catalog
   * maintenance is skipped ({@link addCalorieEntry} `maintainSavedMeal:
   * false`): no phantom "Quick add" row, no use_count inflation, no chip
   * pollution.
   */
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
      // Resolve once the entry has committed, without waiting for the day
      // refresh: QuickAddKcal's same-tick guard is held until this resolves,
      // and holding it through the whole refresh (364-day summary, frequent
      // foods) silently dropped a second preset pressed meanwhile. The newest
      // refresh wins (beginRefresh). A failed re-read must not be reported as
      // a failed save; the next refresh reconciles the list.
      void refreshAfterMutation.current().catch(() => undefined);
    },
    [claimAction, surfaceDateKey, recordAction],
  );

  const handleSubmit = () => {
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

    // Pre-submit consumed-date check (edit path only): refuse before the
    // submit guard with the exact data-layer message, so the user gets
    // feedback before — not after — the throw in `updateCalorieEntry`.
    if (editingEntryId) {
      const dateError = validateConsumedDateKey(entryDateKey);
      if (dateError) {
        setCalorieError(dateError);
        return;
      }
    }

    setCalorieError(null);
    // Double-submit guard: rapid re-taps must not create duplicate entries.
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
            // The effective kcal the modal displayed: kept while the macros
            // still match the row (kcal-only and explicit-kcal rows),
            // recomputed by the data layer as soon as a macro changed.
            calories: effectiveKcal,
          });
          // A row deleted meanwhile (e.g. by sync from another device) must
          // never look saved: keep the modal open with the reason and reload
          // the day log so the vanished entry disappears immediately.
          const editError = calorieEditSaveError(updateResult);
          if (editError) {
            setCalorieError(editError);
            await refreshAfterMutation.current();
            return;
          }
        } else {
          // Both modes log to the day the surface is showing (`surfaceDateKey`),
          // never an implicit "today": a meal added while the diary sits on
          // last Tuesday belongs to last Tuesday. The same resolved value feeds
          // the reads and the hero, so a backwards clock/timezone move can
          // clamp the day without the write landing somewhere the diary never
          // displayed.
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
  // P17 §7 Calories: one hue. The card is a flat theme surface, so the Berry
  // tier is chosen against THAT fill in the current appearance (`solid` Berry
  // is 5.60:1 on a white card while `bright` Berry is 2.58:1 there; the tiers
  // swap in dark). Every berry-shaped mark on the surface — daily bar, macro
  // mini bars, metric and caption inks — reads from this one resolved pair.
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

  return (
    <Screen
      scroll
      hero={
        <View>
          {/* §6 PageHeader: titleLg section name, no doc-copy subtitle and no
              second overline repeating it. The remaining-kcal number is the
              hero card's `metric` headline right below, so the daily fact still
              renders exactly once (W10 duplicate-UI contract). */}
          <PageHeader title="Nutrition" />
          <View className="mt-4">
            <ViewModeSwitch
              value={viewMode}
              onChange={setAndPersistViewMode}
              // §6 SegmentedControl: the selected label sits on the WHITE thumb,
              // so the accent must be the text-safe tier (bright Berry is
              // 2.58:1 on white; solid Berry is 5.60:1).
              accentColor={heroVisual.segmentedAccent}
            />
          </View>
        </View>
      }
    >
      {/* One daily summary + one compact macro summary; at content-max widths
          they compose side by side, on phones they stack (single responsive
          tree — only one branch renders). */}
      <View className="mb-6 flex-row flex-wrap" style={{ gap: 16 }}>
        <View className="min-w-[280px] flex-1">
          <CaloriesDailyHero
            label={remainingLabel}
            consumed={consumedKcal}
            goal={goal.calories}
            over={goalProgress.over}
            overBy={overBy}
            percent={goalProgress.percent}
            dateKey={surfaceDateKey}
            barFill={heroVisual.barFill}
            mutedInk={heroVisual.mutedInk}
            metricInk={heroVisual.metricInk}
            onEditGoal={() => setGoalSheetVisible(true)}
          />
        </View>
        <View className="min-w-[280px] flex-1">
          <CaloriesMacroSummary
            rows={macroTargetBars.map(({ key, label, actual, target, progress }) => ({
              key,
              label,
              actual,
              target,
              percent: progress.percent,
              remaining: progress.remaining,
              over: progress.over,
            }))}
            barFill={heroVisual.barFill}
            mutedInk={heroVisual.mutedInk}
            onEditTargets={() => setTargetsSheetVisible(true)}
          />
          {macroSaveNote ? (
            <Text variant="caption" tone="warning" accessibilityLabel="Macro targets backup status">
              {macroSaveNote}
            </Text>
          ) : null}
        </View>
      </View>

      {viewMode === 'form' ? (
        <CaloriesFormView
          accentColor={COLOR}
          primaryActionColor={heroVisual.ctaFace}
          recentMeals={recentMeals}
          frequentFoods={frequentFoods}
          savedMealCount={allSavedMeals.length}
          groups={groupedEntries}
          collapsedMeals={collapsedMeals}
          // Form mode's "Logging to …" line names the day the form writes to, and
          // the reset seed for the edit-only date field starts there too.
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
          onSelectSavedMeal={handleSelectSavedMeal}
          onSelectFrequentFood={handleSelectFrequentFood}
          onQuickAddKcal={handleQuickAddKcal}
          onBrowseSavedMeals={() => setSearchSheetVisible(true)}
          onFoodChange={(value) => {
            setCalorieError(null);
            setFood(value);
          }}
          onProteinChange={(value) => {
            setCalorieError(null);
            setProtein(value);
          }}
          onCarbsChange={(value) => {
            setCalorieError(null);
            setCarbs(value);
          }}
          onFatsChange={(value) => {
            setCalorieError(null);
            setFats(value);
          }}
          onFiberChange={(value) => {
            setCalorieError(null);
            setFiber(value);
          }}
          onMealTypeChange={(value) => {
            setCalorieError(null);
            setMealType(value);
          }}
          onAddEntry={handleSubmit}
          onToggleGroup={toggleMealGroup}
          onEditEntry={openEntryEditModal}
          onDeleteEntry={handleDeleteEntry}
          error={deleteError}
        />
      ) : (
        <CaloriesDiaryView
          accentColor={COLOR}
          recentMeals={recentMeals}
          frequentFoods={frequentFoods}
          allSavedMeals={allSavedMeals}
          groups={groupedEntries}
          collapsedMeals={collapsedMeals}
          selectedDateKey={surfaceDateKey}
          summaries={summary364}
          copyStatus={copyStatus}
          error={deleteError}
          onSelectSavedMeal={handleSelectSavedMeal}
          onSelectFrequentFood={handleSelectFrequentFood}
          onQuickAddKcal={handleQuickAddKcal}
          onBrowseSavedMeals={() => setSearchSheetVisible(true)}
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
          // Local-first: the save only throws when the local write itself
          // failed. A committed local value with an unrecorded backup intent
          // still closes the editor and reports the unconfirmed backup.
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
          onFoodChange={(value) => {
            setCalorieError(null);
            setFood(value);
          }}
          onProteinChange={(value) => {
            setCalorieError(null);
            setProtein(value);
          }}
          onCarbsChange={(value) => {
            setCalorieError(null);
            setCarbs(value);
          }}
          onFatsChange={(value) => {
            setCalorieError(null);
            setFats(value);
          }}
          onFiberChange={(value) => {
            setCalorieError(null);
            setFiber(value);
          }}
          onMealTypeChange={(value) => {
            setCalorieError(null);
            setMealType(value);
          }}
          footer={editEntryFooter}
        />
      </Modal>

      {confirmationDialog}
    </Screen>
  );
}
