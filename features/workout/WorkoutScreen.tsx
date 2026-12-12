import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { size, spacing } from '@/core/theme/designTokens';
import { MaterialIcons } from '@expo/vector-icons';
import { RectButton } from 'react-native-gesture-handler';
import { Card } from '@/core/ui/Card';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { SupportingHeaderActions } from '@/core/shell/SupportingHeaderActions';
import { HeroPanel, MetricTrio, TwoColumnGrid, WorkspacePage } from '@/core/ui/layout';
import { ModuleArt } from '@/core/ui/artwork';
import { useAppTheme } from '@/core/providers/themeContext';
import { useDayRolloverGeneration } from '@/core/providers/dayRolloverContext';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { SectionLabel } from '@/core/ui/SectionLabel';
import { workoutDayNodeVisual, type WorkoutDayState } from './workoutLanding.visual';
import { TextField } from '@/core/ui/TextField';
import { Button } from '@/core/ui/Button';
import { MenuSheet } from '@/core/ui/MenuSheet';
import { Modal } from '@/core/ui/Modal';
import { PillChip } from '@/core/ui/PillChip';
import type { WorkoutRoutine, RoutineWithExercises, WorkoutLog } from './types';
import {
  addRoutine,
  clearWorkoutSessionDraft,
  completeRoutine,
  createStarterTemplatePack,
  deleteRoutine,
  getRoutineWithExercises,
  getWorkoutSessionDraft,
  getWorkoutPendingSave,
  hasCorruptedWorkoutSessionDraft,
  prepareWorkoutSessionStart,
  clearWorkoutPendingSave,
  getLastPerformedByRoutine,
  listRoutines,
  listRoutineCounts,
  listSessionTotalsForRange,
  listWorkoutLogsForRange,
  duplicateRoutine,
  listWeeklyPlan,
  upsertWeeklyPlanEntry,
  setWorkoutScheduleOverride,
  rescheduleWorkoutDate,
  resolveWorkoutScheduleForDate,
  listBodyWeightEntries,
  addBodyWeightEntry,
  updateBodyWeightEntry,
  deleteBodyWeightEntry,
  listCustomExercises,
  listWorkoutPerformanceRows,
  listWorkoutSessionExerciseCounts,
  getWorkoutPreferences,
  saveWorkoutPreferences,
  type WorkoutPerformanceRow,
  type WorkoutSessionDraft,
  type WorkoutPendingSave,
  reconcileWorkoutPendingSave,
  type WorkoutPreferences,
} from '@/features/workout/workout.data';
import {
  getPendingWorkoutRoutine,
  getDraftWorkoutRoutine,
  buildVolumePerWeek,
  buildWorkoutActivityDays,
  buildWorkoutHeatmapDays,
  computeWorkoutStreakFromHeatmapDays,
  computePersonalRecords,
  computeTrainingTotals,
  resolveTrainingWeightUnit,
  computeBodyAreaDistribution,
  isQuickLoggedSession,
  type EnteredSetValues,
  type PhaseDisposition,
  type ScheduleResolution,
} from '@/features/workout/workout.domain';
import {
  buildQuickStartRows,
  buildTrainingState,
  buildWeekStrip,
  completedWeekdaysForWeek,
  weekdayLabel,
  type QuickStartRow,
  type WeekStripCell,
} from '@/features/workout/workoutLanding';
import type {
  BodyWeightEntry,
  CustomExercise,
  WorkoutWeeklyPlanEntry,
  WorkoutWeightUnit,
} from '@/core/db/types';
import type { ActivityDay, HeatmapDay } from '@/features/shared/activityTypes';
import { GitHubHeatmap } from '@/features/shared/GitHubHeatmap';
import { isValidDateKey, toDateKey } from '@/lib/time';
import { sanitizeNumericInput } from '@/lib/numericInput';
import { useActiveForegroundRefresh } from '@/lib/useForegroundRefresh';
import { useSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import { useGuardedAsyncRefresh } from '@/lib/useGuardedAsyncRefresh';
import { RoutineDetailModal } from './RoutineDetailScreen';
import { WorkoutSessionScreen, type SessionResume } from './WorkoutSessionScreen';
import { WorkoutHistoryDetailModal } from './WorkoutHistoryDetail';
import { QuickLogBadge } from './QuickLogBadge';
import { WeeklyVolumeChart } from './WeeklyVolumeChart';

import { MODULE_TILES, SECTION_COLORS } from '@/constants/sectionColors';
import { SwipeableCard } from '@/core/ui/SwipeableCard';
import { ValidationError } from '@/core/ui/ValidationError';
import { useConfirmationDialog } from '@/core/ui/useConfirmationDialog';
import { useGamification } from '@/features/gamification/gamificationContext';
import { validateRoutineName } from '@/lib/validation';
import { createSubmitGuard } from '@/lib/submitGuard';
import { BodyWeightCard, WorkoutProgressCard, WorkoutTotalsCard } from './WorkoutGymPanels';
import { STARTER_WORKOUT_TEMPLATES, type StarterTemplatePack } from './starterTemplates';
import { BUILT_IN_EXERCISES } from './exerciseCatalog';
import { workoutWriteFailureCopy } from './workoutWriteFailure';

const COLOR = SECTION_COLORS.workout;

type ViewState =
  { type: 'list' } | { type: 'session'; routine: RoutineWithExercises; resume?: SessionResume };

type RoutineModalState = { routineId: string; routineName: string };

/**
 * W9.1 quick-start row: one routine per flat row — identity, the facts needed
 * to choose (exercise/set counts, last performed), the schedule marker, and
 * one obvious Start. Row press opens the routine detail; the swipe actions
 * keep edit/delete. "Complete workout" stays as the quick-log action.
 */
function QuickStartRoutineRow({
  row,
  onOpenDetail,
  onStart,
  onCompleteWorkout,
  onRequestDelete,
  accentColor,
}: {
  row: QuickStartRow;
  onOpenDetail: () => void;
  onStart: () => void;
  onCompleteWorkout: () => void | Promise<void>;
  onRequestDelete: () => void | Promise<void>;
  accentColor: string;
}) {
  const { tokens, sectionAccents } = useAppTheme();
  const meta = [
    `${row.exerciseCount} exercise${row.exerciseCount === 1 ? '' : 's'}`,
    `${row.setCount} set${row.setCount === 1 ? '' : 's'}`,
    row.lastPerformedLabel ? `Last: ${row.lastPerformedLabel}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <SwipeableCard
      accentColor={accentColor}
      style={{ marginBottom: 12 }}
      onEdit={onOpenDetail}
      onDelete={onRequestDelete}
    >
      <View className="flex-row items-center gap-3">
        <RectButton
          onPress={onOpenDetail}
          accessibilityRole="button"
          accessibilityLabel={`Open ${row.name} routine`}
          style={{ flex: 1, minWidth: 0, backgroundColor: 'transparent' }}
        >
          <View className="flex-row items-center gap-3">
            <View
              className="h-10 w-10 items-center justify-center rounded-xl"
              style={{ backgroundColor: MODULE_TILES.workout.tile }}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              <MaterialIcons name="fitness-center" size={20} color={MODULE_TILES.workout.ink} />
            </View>
            <View className="min-w-0 flex-1">
              <View className="flex-row items-center gap-2">
                <Text
                  className="text-base font-semibold"
                  style={{ color: tokens.text, flexShrink: 1 }}
                  numberOfLines={2}
                >
                  {row.name}
                </Text>
                {row.isScheduledToday ? (
                  <View
                    className="rounded-full px-2 py-0.5"
                    style={{ backgroundColor: `${accentColor}22` }}
                  >
                    <Text
                      className="text-[11px] font-semibold"
                      style={{ color: sectionAccents.workout.text }}
                    >
                      Today
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text className="mt-1 text-sm" style={{ color: tokens.textMuted }}>
                {meta}
              </Text>
            </View>
          </View>
        </RectButton>
        <Button
          label="Start"
          size="sm"
          color={accentColor}
          accessibilityLabel={`Start ${row.name}`}
          onPress={onStart}
        />
      </View>
      <RectButton
        onPress={onCompleteWorkout}
        accessibilityRole="button"
        accessibilityLabel={`Complete workout ${row.name}`}
        hitSlop={4}
        style={{
          alignSelf: 'flex-start',
          backgroundColor: 'transparent',
          paddingVertical: 6,
          minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : undefined,
          justifyContent: 'center',
        }}
      >
        <Text className="text-xs font-semibold" style={{ color: tokens.textMuted }}>
          Complete workout
        </Text>
      </RectButton>
    </SwipeableCard>
  );
}

/**
 * "This week" day nodes (§"Workout landing"): 7 nodes in a row — done = Coral
 * bright check, rest = moon on the sunken face, planned = outline, unassigned =
 * outline without a mark. Each node opens the existing day sheet, keeps its
 * 44pt target, and names the day + assignment for assistive tech (the assignment
 * labels also stay visible in the compact rows below).
 *
 * Inks come from `workoutDayNodeVisual`, which resolves them against the ACTUAL
 * node fill (the Coral bright face is theme-invariant, so theme ink lands at
 * ~2.4:1 there) and never uses `tokens.border` for the outline (1.25-1.48:1).
 */
function WeekDayNodesRow({
  cells,
  onOpenDay,
}: {
  cells: WeekStripCell[];
  onOpenDay: (cell: WeekStripCell) => void;
}) {
  const { tokens } = useAppTheme();
  return (
    // Half-gutters recover the room for seven real 44px web targets at 360px
    // without clipping or horizontal scrolling. Smaller windows may wrap;
    // native retains its compact strip. Dots keep their quiet 38px face.
    <View
      className="flex-row items-stretch"
      style={
        Platform.OS === 'web' ? { marginHorizontal: -spacing.sm, flexWrap: 'wrap' } : undefined
      }
    >
      {cells.map((cell) => {
        // Assignment is NOT completion: a planned routine renders `planned`
        // (outline + dot) and only a real logged session this week renders
        // `done` (Coral face + check). Rest is its own moon state.
        const state: WorkoutDayState = cell.completed
          ? 'done'
          : cell.state === 'rest'
            ? 'rest'
            : cell.state === 'workout'
              ? 'planned'
              : 'unassigned';
        const node = workoutDayNodeVisual({
          state,
          selected: cell.isToday,
          surface: tokens.surface,
          surfaceSunken: tokens.surfaceSunken,
          text: tokens.text,
          textMuted: tokens.textMuted,
          onSolid: tokens.onSolid,
        });
        const assignment = cell.routineName ?? (cell.state === 'rest' ? 'Rest' : 'Not planned');
        return (
          <Pressable
            key={cell.weekday}
            onPress={() => onOpenDay(cell)}
            accessibilityRole="button"
            accessibilityLabel={`${weekdayLabel(cell.weekday)}: ${assignment}`}
            // Today is a DATE reference, not a toggle: `aria-current` names it
            // for assistive tech without impersonating a pressed button state
            // (the selection semantics belong to the day sheet, not the node).
            aria-current={cell.isToday ? 'date' : undefined}
            className="flex-1 items-center gap-1"
            style={{
              minWidth: Platform.OS === 'web' ? size.webTouchTargetMin : 40,
              minHeight: 44,
              paddingHorizontal: 1,
            }}
          >
            <View className="h-[38px] w-[38px] items-center justify-center">
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 9999,
                  borderWidth: node.borderWidth,
                  borderColor: node.borderColor,
                  backgroundColor: node.fill,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {node.selectionRing ? (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: node.selectionRingInset,
                      right: node.selectionRingInset,
                      bottom: node.selectionRingInset,
                      left: node.selectionRingInset,
                      borderRadius: 9999,
                      borderWidth: node.selectionRingWidth,
                      borderColor: node.selectionRing,
                    }}
                  />
                ) : null}
                {/* Shape-coded state mark (check / moon / dot), never colour alone. */}
                {node.mark === 'check' ? (
                  <MaterialIcons name="check" size={18} color={node.markInk} />
                ) : node.mark === 'moon' ? (
                  <MaterialIcons name="bedtime" size={16} color={node.markInk} />
                ) : node.mark === 'dot' ? (
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: node.markInk,
                    }}
                  />
                ) : null}
              </View>
            </View>
            <Text
              className="text-[10px] font-semibold"
              style={{ color: cell.isToday ? tokens.text : tokens.textMuted }}
            >
              {cell.dayLabel}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * One day of the collapsed weekly strip (SUR-06): readable assignment, explicit
 * Rest distinct from unplanned, today marked, and direct Rest/assign controls
 * that keep 44pt targets without repeating a row of pills per day.
 */
function WeekStripRow({
  cell,
  onRest,
  onAssign,
}: {
  cell: WeekStripCell;
  onRest: () => void;
  onAssign: () => void;
}) {
  const { tokens } = useAppTheme();
  const assignment = cell.routineName ?? (cell.state === 'rest' ? 'Rest' : 'Not planned');
  return (
    <View
      className="flex-row items-center gap-2 px-1 py-1"
      style={{
        borderTopWidth: cell.weekday === 1 ? 0 : 1,
        borderTopColor: tokens.border,
      }}
    >
      <Text
        className="w-9 text-sm font-semibold"
        style={{ color: cell.isToday ? tokens.text : tokens.textMuted }}
      >
        {cell.dayLabel}
      </Text>
      <View className="min-w-0 flex-1 flex-row items-center gap-2">
        <Text
          className="text-sm"
          style={{
            color: cell.state === 'workout' ? tokens.text : tokens.textMuted,
            flexShrink: 1,
          }}
          // W16: the day and its assignment are separate visual nodes, so
          // assistive tech (and the native flows) had no way to relate the two.
          // Naming the pair fixes that and makes the weekly plan assertable.
          accessibilityLabel={`${weekdayLabel(cell.weekday)}: ${assignment}`}
          numberOfLines={2}
        >
          {assignment}
        </Text>
        {cell.isToday ? (
          <Text className="text-[10px] font-semibold uppercase" style={{ color: tokens.text }}>
            Today
          </Text>
        ) : null}
        {cell.isOverride ? (
          <Text className="text-[10px] font-semibold uppercase" style={{ color: tokens.textMuted }}>
            Override
          </Text>
        ) : null}
      </View>
      <Pressable
        onPress={onRest}
        accessibilityRole="button"
        accessibilityLabel={`${weekdayLabel(cell.weekday)} rest`}
        accessibilityState={{ selected: cell.state === 'rest' }}
        className="items-center justify-center rounded-lg"
        style={{
          // P15: the per-row bordered boxes go away — a quiet 44pt text
          // control replaces the filled chip (target size is unchanged).
          minWidth: 44,
          minHeight: 44,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          className="text-[11px] font-semibold"
          style={{ color: cell.state === 'rest' ? tokens.text : tokens.textMuted }}
        >
          Rest
        </Text>
      </Pressable>
      <Pressable
        onPress={onAssign}
        accessibilityRole="button"
        accessibilityLabel={`${weekdayLabel(cell.weekday)} assign routine`}
        className="items-center justify-center rounded-lg"
        style={{
          minWidth: 44,
          minHeight: 44,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons
          name={cell.state === 'workout' ? 'swap-horiz' : 'add'}
          size={16}
          color={tokens.textMuted}
        />
      </Pressable>
    </View>
  );
}

export function WorkoutScreen({ isActive }: { isActive: boolean }) {
  const { tokens, sectionAccents } = useAppTheme();
  const { claimAction, recordAction } = useGamification();
  const dayGeneration = useDayRolloverGeneration();
  const colorText = sectionAccents.workout.text;
  const { confirm, alert, confirmationDialog } = useConfirmationDialog();
  const [corruptedDraft, setCorruptedDraft] = useState(false);
  const [creatingTemplateId, setCreatingTemplateId] = useState<string | null>(null);
  const { begin: beginRefresh } = useGuardedAsyncRefresh();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [routines, setRoutines] = useState<WorkoutRoutine[]>([]);
  const [workoutActivityDays, setWorkoutActivityDays] = useState<ActivityDay[]>([]);
  const [workoutHeatmapDays, setWorkoutHeatmapDays] = useState<HeatmapDay[]>([]);
  const [recentLogs, setRecentLogs] = useState<WorkoutLog[]>([]);
  const [allLogs, setAllLogs] = useState<WorkoutLog[]>([]);
  const [weeklyVolume, setWeeklyVolume] = useState<ReturnType<typeof buildVolumePerWeek>>([]);
  const [detailLogId, setDetailLogId] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<ViewState>({ type: 'list' });
  const [routineModal, setRoutineModal] = useState<RoutineModalState | null>(null);
  const [workoutError, setWorkoutError] = useState<string | null>(null);
  // Failure copy for the surfaces whose rejection cannot land in the landing
  // form (route deletes, quick logs, weight-row deletes). The landing's own
  // `workoutError` sits inside the New routine card, so it is invisible from
  // those surfaces; each of them names its own failure here instead.
  const [actionError, setActionError] = useState<string | null>(null);
  const [routineDeleteError, setRoutineDeleteError] = useState<{
    routineId: string;
    message: string;
  } | null>(null);
  // Synchronous re-entry guards for the async write paths: React state
  // updates are async, so two taps in the same tick would both pass a state
  // check and persist twice (CG-3 defect class). tryStart() is synchronous
  // and drops the second press before any write begins. Separate guards so
  // the two forms never block each other.
  const createRoutineGuardRef = useRef(createSubmitGuard());
  const quickCompleteGuardRef = useRef(createSubmitGuard());
  const deleteRoutineGuardRef = useRef(createSubmitGuard());
  const [draft, setDraft] = useState<WorkoutSessionDraft | null>(null);
  /** Finished-but-unsaved session (`AUD-SH04-A`); cleared only by save or discard. */
  const [pendingSave, setPendingSave] = useState<WorkoutPendingSave | null>(null);
  const [chooserVisible, setChooserVisible] = useState(false);
  const [lastPerformed, setLastPerformed] = useState<Map<string, string>>(new Map());
  const [todaySchedule, setTodaySchedule] = useState<ScheduleResolution | null>(null);
  const [weeklyPlan, setWeeklyPlan] = useState<WorkoutWeeklyPlanEntry[]>([]);
  const [todayRoutine, setTodayRoutine] = useState<RoutineWithExercises | null>(null);
  const [bodyWeightEntries, setBodyWeightEntries] = useState<BodyWeightEntry[]>([]);
  const [performanceRows, setPerformanceRows] = useState<WorkoutPerformanceRow[]>([]);
  const [sessionExerciseCounts, setSessionExerciseCounts] = useState<
    { logId: string; exerciseCount: number }[]
  >([]);
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([]);
  const [selectedProgressExerciseKey, setSelectedProgressExerciseKey] = useState<string | null>(
    null,
  );
  const [weekEditorVisible, setWeekEditorVisible] = useState(false);
  // The recurring-template chips write straight from the "Plan your week"
  // sheet, whose rejections must be reported INSIDE that sheet (the landing
  // form's `workoutError` is behind the scrim and unreachable).
  const [weekError, setWeekError] = useState<string | null>(null);
  // Row actions inside the History & insights disclosure (body-weight delete)
  // report beside the card that owns the row, so the message is where the user
  // is looking instead of at the top of a long page.
  const [historyError, setHistoryError] = useState<string | null>(null);
  // The per-day assignment sheet owns its own failure copy: reusing the form's
  // `workoutError` would print the same sentence twice on screen (the form is
  // just behind the scrim), and the message belongs where the user acted.
  const [daySheetError, setDaySheetError] = useState<string | null>(null);
  // The move dialog owns its own alert too: a rejection there must be readable
  // while the dialog is the only interactive surface.
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  // W9.1: the focused per-day assignment sheet replaces the old "Change
  // today" modal. `scope` is explicit so a one-day override can never be
  // confused with the recurring weekly template.
  const [daySheet, setDaySheet] = useState<{
    weekday: number;
    scope: 'today' | 'weekly';
  } | null>(null);
  // History & insights disclosure: collapsed by default so training actions
  // lead, and the heavy history derivations below only run while it is open.
  const [historyOpen, setHistoryOpen] = useState(false);
  const [routineCounts, setRoutineCounts] = useState<
    { routineId: string; exerciseCount: number; setCount: number }[]
  >([]);
  const [rescheduleVisible, setRescheduleVisible] = useState(false);
  const [rescheduleDateInput, setRescheduleDateInput] = useState('');
  const [bodyWeightModalVisible, setBodyWeightModalVisible] = useState(false);
  const [editingBodyWeight, setEditingBodyWeight] = useState<BodyWeightEntry | null>(null);
  const [bodyWeightValue, setBodyWeightValue] = useState('');
  const [bodyWeightUnit, setBodyWeightUnit] = useState<WorkoutWeightUnit>('kg');
  const [bodyWeightNote, setBodyWeightNote] = useState('');
  const [bodyWeightGoalValue, setBodyWeightGoalValue] = useState('');
  // True once the user types in the goal field during this dialog session.
  const [bodyWeightGoalEdited, setBodyWeightGoalEdited] = useState(false);
  // Inline validation: `Alert.alert` is a NO-OP on react-native-web, so every
  // rejected save in this dialog was silent there.
  const [bodyWeightError, setBodyWeightError] = useState<string | null>(null);
  const [workoutPreferences, setWorkoutPreferences] = useState<WorkoutPreferences | null>(null);

  const refresh = useCallback(async () => {
    const isCurrent = beginRefresh();
    const start364 = new Date();
    start364.setDate(start364.getDate() - 363);
    const startKey = toDateKey(start364);
    const todayKey = toDateKey(new Date());
    const volumeStart = new Date();
    volumeStart.setDate(volumeStart.getDate() - 7 * 7 - ((volumeStart.getDay() + 6) % 7));

    // Every read here is mutually independent, so they run as ONE concurrent
    // batch instead of ~ten serialized round trips through the async SQLite
    // bridge on each tab activation. Only the routine-detail fetch depends on
    // another read (the resolved schedule) and stays sequential after.
    const [
      r,
      allLogs,
      totals,
      lastPerformedMap,
      sessionDraft,
      draftCorrupted,
      pendingSaveState,
      resolved,
      plan,
      weightEntries,
      performanceRowsLoaded,
      sessionExerciseCountsLoaded,
      customExercisesLoaded,
      preferences,
      routineCountsLoaded,
    ] = await Promise.all([
      listRoutines(),
      listWorkoutLogsForRange(startKey, todayKey),
      listSessionTotalsForRange(toDateKey(volumeStart), todayKey),
      getLastPerformedByRoutine(),
      getWorkoutSessionDraft().catch(() => null),
      hasCorruptedWorkoutSessionDraft(),
      getWorkoutPendingSave(),
      resolveWorkoutScheduleForDate(todayKey),
      listWeeklyPlan(),
      listBodyWeightEntries(),
      listWorkoutPerformanceRows(),
      listWorkoutSessionExerciseCounts(),
      listCustomExercises(),
      getWorkoutPreferences(),
      listRoutineCounts(),
    ]);
    if (!isCurrent()) return;

    setRoutines(r);
    setWorkoutActivityDays(buildWorkoutActivityDays(allLogs, 364));
    setWorkoutHeatmapDays(buildWorkoutHeatmapDays(allLogs, 364));
    setAllLogs(allLogs);
    setRecentLogs(allLogs.slice(0, 10));
    setWeeklyVolume(buildVolumePerWeek(totals, 8));
    setLastPerformed(lastPerformedMap);
    setDraft(sessionDraft);
    setCorruptedDraft(draftCorrupted);
    setPendingSave(pendingSaveState);
    setTodaySchedule(resolved);
    setWeeklyPlan(plan);
    setBodyWeightEntries(weightEntries);
    setPerformanceRows(performanceRowsLoaded);
    setSessionExerciseCounts(sessionExerciseCountsLoaded);
    setCustomExercises(customExercisesLoaded);
    setWorkoutPreferences(preferences);
    setRoutineCounts(routineCountsLoaded);
    setBodyWeightGoalValue(preferences.goalWeight ? String(preferences.goalWeight.value) : '');
    if (preferences.goalWeight) setBodyWeightUnit(preferences.goalWeight.unit);
    if (resolved.routineId) {
      if (!isCurrent()) return;
      setTodayRoutine(await getRoutineWithExercises(resolved.routineId));
    } else {
      setTodayRoutine(null);
    }
  }, [beginRefresh]);

  useActiveForegroundRefresh(isActive, refresh, dayGeneration);
  useSectionRefresh('workout', refresh, isActive && currentView.type !== 'session');

  const onCreate = async () => {
    if (!createRoutineGuardRef.current.tryStart()) return;
    try {
      const err = validateRoutineName(name);
      if (err) {
        setWorkoutError(err);
        return;
      }
      setWorkoutError(null);

      try {
        await addRoutine(name.trim(), description.trim());
      } catch (error) {
        // A rejected create must not vanish: keep the typed name/description
        // (so a retry needs no re-typing) and say so on the form that owns it.
        setWorkoutError(workoutWriteFailureCopy(error, 'Could not add the routine. Try again.'));
        return;
      }
      setName('');
      setDescription('');
      void refresh();
    } finally {
      createRoutineGuardRef.current.finish();
    }
  };

  const openRoutineModal = useCallback((routineId: string, routineName: string) => {
    setRoutineDeleteError(null);
    setRoutineModal({ routineId, routineName });
  }, []);

  const handleDeleteRoutine = useCallback(
    async (routine: Pick<WorkoutRoutine, 'id' | 'name'>) => {
      if (!deleteRoutineGuardRef.current.tryStart()) return;
      try {
        const confirmed = await confirm({
          title: 'Remove routine',
          message: `Remove "${routine.name}"?`,
          confirmLabel: 'Delete routine',
          confirmVariant: 'danger',
        });
        if (!confirmed) return;

        try {
          await deleteRoutine(routine.id);
        } catch (error) {
          // Keep the routine live and report the failure on both possible
          // invoking surfaces, including the sheet above the landing.
          const message = workoutWriteFailureCopy(
            error,
            'Could not remove the routine. Try again.',
          );
          setActionError(message);
          setRoutineDeleteError({ routineId: routine.id, message });
          return;
        }
        // Clear the previous failure only once the write landed: a retry that
        // succeeds must not leave "Could not remove the routine" on a landing
        // whose row is already gone.
        setActionError(null);
        setRoutineDeleteError(null);
        if (routineModal?.routineId === routine.id) {
          setRoutineModal(null);
        }
        await refresh();
      } finally {
        deleteRoutineGuardRef.current.finish();
      }
    },
    [confirm, refresh, routineModal],
  );

  const startRoutineRef = useRef<((state: WorkoutPendingSave) => void) | null>(null);
  const resumeDraftRef = useRef<((state: WorkoutSessionDraft) => void) | null>(null);
  const startRoutineById = useCallback(
    async (routineId: string) => {
      // `AUD-SH04-A` (review findings 1 / R3-01): a finished workout awaiting save
      // lives in ONE durable slot. Starting a second session used to overwrite it
      // with the new session's state, silently destroying a completed-but-unsaved
      // workout with no history row and no explicit discard.
      //
      // R3-01: the check must read AUTHORITATIVE durable state, not the React
      // `pendingSave` snapshot. A cancelled session leaves the workout list
      // reachable before its async refresh finishes, so with `refresh` paused a
      // second start could slip past the stale React state and reach the slot.
      // The durable read below is what actually gates the slot.
      let admission: Awaited<ReturnType<typeof prepareWorkoutSessionStart>>;
      try {
        admission = await prepareWorkoutSessionStart(routineId);
      } catch {
        void alert({
          title: 'Could not check finished workouts',
          message:
            'Your saved recovery state could not be checked. Try starting again when it can be read; the existing workout has been kept.',
        });
        return;
      }
      const durablePending = admission.status === 'pending' ? admission.pending : null;
      if (durablePending || pendingSave) {
        if (durablePending) {
          // The slot changed underneath us: adopt it so the UI reflects reality.
          setPendingSave(durablePending);
        }
        const viewIt = await confirm({
          title: 'Finish the workout you have?',
          message:
            'A finished workout is still waiting to be saved. Save or discard it before starting another one.',
          confirmLabel: 'View it',
          cancelLabel: 'Not now',
        });
        if (viewIt) startRoutineRef.current?.(durablePending ?? pendingSave!);
        return;
      }
      if (admission.status === 'draft') {
        setDraft(admission.draft);
        const resumeIt = await confirm({
          title: 'Unfinished workout',
          message:
            'You have a workout in progress. Resume it, or keep it until you are ready to resume or discard it.',
          confirmLabel: 'Resume',
          cancelLabel: 'Keep it',
        });
        if (resumeIt) resumeDraftRef.current?.(admission.draft);
        return;
      }
      if (admission.status !== 'ready') {
        void alert({
          title: 'No exercises',
          message: 'Add exercises to this routine before starting.',
        });
        return;
      }
      setCurrentView({ type: 'session', routine: admission.routine });
    },
    [pendingSave, confirm, alert],
  );

  const handleResumeDraft = useCallback(
    (state: WorkoutSessionDraft | null = draft) => {
      if (!state) return;
      let full: RoutineWithExercises;
      try {
        full = getDraftWorkoutRoutine(state);
      } catch (error) {
        void alert({
          title: 'Workout recovery unavailable',
          message:
            error instanceof Error
              ? error.message
              : 'Your entered values have been kept. Try again.',
        });
        return;
      }
      const startedAtMs = Date.parse(state.startedAtIso);
      const dispositions: Record<number, PhaseDisposition> = {};
      for (const [index, disposition] of Object.entries(state.dispositions ?? {})) {
        const parsed = Number.parseInt(index, 10);
        if (Number.isInteger(parsed)) dispositions[parsed] = disposition;
      }
      const enteredSets: Record<number, EnteredSetValues> = {};
      for (const [index, values] of Object.entries(state.enteredSets ?? {})) {
        const parsed = Number.parseInt(index, 10);
        if (Number.isInteger(parsed)) enteredSets[parsed] = values;
      }
      setCurrentView({
        type: 'session',
        routine: full,
        resume: {
          phaseIndex: state.phaseIndex,
          startedAtMs: Number.isFinite(startedAtMs) ? startedAtMs : Date.now(),
          elapsedSeconds: state.elapsedAdjustSeconds ?? 0,
          notes: state.notes,
          effortScale: state.effortScale,
          // The unit those measurements were typed in; without it a preference
          // change between Start and Resume relabels 100 kg as 100 lb.
          ...(state.weightUnit ? { weightUnit: state.weightUnit } : {}),
          ...(Object.keys(dispositions).length > 0 ? { dispositions } : {}),
          ...(Object.keys(enteredSets).length > 0 ? { enteredSets } : {}),
          ...(typeof state.remainingSeconds === 'number'
            ? { remainingSeconds: state.remainingSeconds }
            : {}),
          ...(state.addedSets
            ? {
                addedSets: Object.fromEntries(
                  Object.entries(state.addedSets)
                    .map(([index, count]) => [Number.parseInt(index, 10), count] as const)
                    .filter(([index]) => Number.isInteger(index) && index >= 0),
                ),
              }
            : {}),
        },
      });
    },
    [alert, draft],
  );

  useEffect(() => {
    resumeDraftRef.current = (state) => {
      void handleResumeDraft(state);
    };
    return () => {
      resumeDraftRef.current = null;
    };
  }, [handleResumeDraft]);

  /**
   * Re-open a finished-but-unsaved session on its summary (`AUD-SH04-B`).
   *
   * The first step reconciles against committed logs: a crash AFTER the log
   * committed but BEFORE the pending state was cleared must not insert a second
   * log (`AUD-SH04-C`), so an already-committed session is reported as saved and
   * its recovery state is retired instead.
   */
  const handleRetryPendingSave = useCallback(
    async (state: WorkoutPendingSave | null = pendingSave) => {
      if (!state) return;
      let full: RoutineWithExercises;
      try {
        const reconciled = await reconcileWorkoutPendingSave(state);
        if (reconciled.status === 'saved') {
          setPendingSave(null);
          await refresh();
          return;
        }
        full = getPendingWorkoutRoutine(state);
      } catch (error) {
        void alert({
          title: 'Workout recovery unavailable',
          message:
            error instanceof Error
              ? error.message
              : 'Your entered values have been kept. Try again.',
        });
        return;
      }
      const dispositions: Record<number, PhaseDisposition> = {};
      for (const [index, disposition] of Object.entries(state.dispositions)) {
        const parsed = Number.parseInt(index, 10);
        if (Number.isInteger(parsed)) dispositions[parsed] = disposition;
      }
      const enteredSets: Record<number, EnteredSetValues> = {};
      for (const [index, values] of Object.entries(state.enteredSets)) {
        const parsed = Number.parseInt(index, 10);
        if (Number.isInteger(parsed)) enteredSets[parsed] = values;
      }
      setCurrentView({
        type: 'session',
        routine: full,
        resume: {
          // `AUD-SH04-A`: a finished session must reopen at its FINAL cursor, not
          // at 0. The collectors only walk phases up to `completedUpToIndex`, so
          // reopening at 0 re-saved only the first exercise and silently dropped
          // every later one.
          phaseIndex: state.phaseIndex,
          startedAtMs: Date.parse(state.startedAtIso),
          endedAtMs: state.endedAtIso ? Date.parse(state.endedAtIso) : undefined,
          elapsedSeconds: state.elapsedSeconds,
          alreadyFinished: true,
          notes: state.notes,
          effortScale: state.effortScale,
          // Saved in the unit the measurements were typed in, never relabelled by
          // a preference change since the summary was reached.
          ...(state.weightUnit ? { weightUnit: state.weightUnit } : {}),
          ...(Object.keys(dispositions).length > 0 ? { dispositions } : {}),
          ...(Object.keys(enteredSets).length > 0 ? { enteredSets } : {}),
          ...(state.addedSets
            ? {
                addedSets: Object.fromEntries(
                  Object.entries(state.addedSets)
                    .map(([index, count]) => [Number.parseInt(index, 10), count] as const)
                    .filter(([index]) => Number.isInteger(index) && index >= 0),
                ),
              }
            : {}),
        },
      });
    },
    [alert, pendingSave, refresh],
  );

  // `startRoutineById` is declared before `handleRetryPendingSave`; the handler is
  // reachable through this ref so the declaration order does not need reshuffling.
  useEffect(() => {
    startRoutineRef.current = (state) => {
      void handleRetryPendingSave(state);
    };
    return () => {
      startRoutineRef.current = null;
    };
  }, [handleRetryPendingSave]);

  /** Explicit discard of a finished-but-unsaved session. */
  const handleDiscardPendingSave = useCallback(async () => {
    const confirmed = await confirm({
      title: 'Discard finished workout?',
      message:
        'The entered sets from this finished session will be removed and never saved to your history.',
      confirmLabel: 'Discard',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;
    if (pendingSave) {
      try {
        await clearWorkoutPendingSave(pendingSave);
      } catch (error) {
        // The recovery record is still durable: dropping the React copy here
        // would hide a session that a remount would resurrect, so keep it and
        // report the failed discard instead.
        setActionError(
          workoutWriteFailureCopy(error, 'Could not discard that workout. Try again.'),
        );
        return;
      }
    }
    setActionError(null);
    setPendingSave(null);
  }, [confirm, pendingSave]);

  const handleDiscardDraft = useCallback(async () => {
    const confirmed = await confirm({
      title: 'Discard workout?',
      message: 'Saved progress for this session will be removed.',
      confirmLabel: 'Discard',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;
    if (draft) {
      try {
        await clearWorkoutSessionDraft(draft);
      } catch (error) {
        // Same rule as the finished-workout discard: never hide a draft the
        // database still holds.
        setActionError(
          workoutWriteFailureCopy(error, 'Could not discard that workout. Try again.'),
        );
        return;
      }
    }
    setActionError(null);
    setDraft(null);
  }, [confirm, draft]);

  const draftRoutineName = draft
    ? (routines.find((r) => r.id === draft.routineId)?.name ?? 'Workout')
    : null;
  const pendingSaveRoutineName = pendingSave ? pendingSave.routineName : null;
  const todayKey = toDateKey(new Date());
  const todayWeekdayNum = ((new Date().getDay() + 6) % 7) + 1;
  const completedWorkoutToday = allLogs.some(
    (log) => toDateKey(new Date(log.completed_at)) === todayKey,
  );

  /**
   * Weekdays (1 = Monday) with a completed session THIS week, derived from the
   * existing log history (`workout_logs.completed_at`) — read-only, no schema
   * or domain change.
   *
   * The week start comes from the per-render `todayKey`, NOT from `new Date()`
   * inside the memo: keying on `[allLogs]` alone would pin last week's window
   * across a midnight / Monday rollover while mounted and could keep marking
   * last week's logs done.
   */
  const completedWeekdaysThisWeek = useMemo(
    () => completedWeekdaysForWeek(allLogs, todayKey, toDateKey),
    [allLogs, todayKey],
  );

  // W9.1 landing view models. The training state decides the single dominant
  // action (resume > scheduled > quick-start chooser); rest context is compact
  // and never a hero (SYS-20).
  const trainingState = buildTrainingState({
    schedule: todaySchedule
      ? { planKind: todaySchedule.planKind, routineId: todaySchedule.routineId }
      : null,
    scheduledRoutine: todayRoutine
      ? {
          id: todayRoutine.id,
          name: todayRoutine.name,
          exerciseCount: todayRoutine.exercises.length,
          setCount: todayRoutine.exercises.reduce((total, ex) => total + ex.sets.length, 0),
        }
      : null,
    completedToday: completedWorkoutToday,
    draftRoutineName,
    hasDraft: draft !== null,
    routineCount: routines.length,
    // A finished-but-unsaved session outranks the draft and the schedule.
    pendingSave: pendingSave
      ? { routineName: pendingSaveRoutineName, lastError: pendingSave.lastError ?? null }
      : null,
  });

  const quickStartRows = useMemo(
    () =>
      buildQuickStartRows(routines, routineCounts, lastPerformed, todaySchedule?.routineId ?? null),
    [routines, routineCounts, lastPerformed, todaySchedule?.routineId],
  );

  const weekStrip = useMemo(
    () =>
      buildWeekStrip({
        weeklyPlan,
        routines,
        todayWeekday: todayWeekdayNum,
        todayResolution: todaySchedule
          ? {
              planKind: todaySchedule.planKind,
              routineId: todaySchedule.routineId,
              isOverride: todaySchedule.source === 'override',
            }
          : undefined,
        completedWeekdays: completedWeekdaysThisWeek,
      }),
    [weeklyPlan, routines, todayWeekdayNum, todaySchedule, completedWeekdaysThisWeek],
  );

  // Heavy history derivations (records, totals, body-area split) run only
  // while the History & insights disclosure is open — the training path never
  // pays for them, and a collapsed landing does not re-render them on ticks.
  const displayWeightUnit = resolveTrainingWeightUnit(workoutPreferences);
  const landingAnalytics = useMemo(() => {
    if (!historyOpen) return null;
    const records = computePersonalRecords(
      performanceRows
        .filter((row) => row.completed === 1)
        .map((row) => ({
          exerciseName: row.exerciseName,
          catalogExerciseId: row.catalogExerciseId,
          modality: row.modality ?? undefined,
          weight: row.weight,
          weightUnit: row.weightUnit,
          reps: row.reps,
          durationSeconds: row.durationSeconds,
          distance: row.distance,
        })),
      displayWeightUnit,
    );
    const performanceByLog = new Map<string, WorkoutPerformanceRow[]>();
    for (const row of performanceRows) {
      const bucket = performanceByLog.get(row.logId) ?? [];
      bucket.push(row);
      performanceByLog.set(row.logId, bucket);
    }
    const totals = computeTrainingTotals(
      allLogs.map((log) => ({
        completedAt: log.completed_at,
        durationSeconds: log.duration_seconds,
        sets: (performanceByLog.get(log.id) ?? []).map((row) => ({
          completed: row.completed === 1,
          weight: row.weight,
          weightUnit: row.weightUnit,
          reps: row.reps,
          modality: row.modality ?? undefined,
        })),
      })),
      displayWeightUnit,
    );
    const catalogAreaById = new Map<string, string>([
      ...BUILT_IN_EXERCISES.map((exercise) => [exercise.id, exercise.primaryArea] as const),
      ...customExercises.map((exercise) => [exercise.id, exercise.primary_area] as const),
    ]);
    const bodyAreas = computeBodyAreaDistribution(
      performanceRows
        .filter((row) => row.completed === 1 && row.catalogExerciseId)
        .map((row) => ({
          primaryArea: catalogAreaById.get(row.catalogExerciseId ?? '') ?? '',
          setsCompleted: 1,
        })),
    );
    return { records, totals, bodyAreas };
  }, [historyOpen, performanceRows, allLogs, customExercises, displayWeightUnit]);
  const personalRecords = landingAnalytics?.records ?? [];
  const trainingTotals = landingAnalytics?.totals ?? null;
  const bodyAreaDistribution = landingAnalytics?.bodyAreas ?? [];

  // Cheap per-render facts used by the history disclosure header.
  const workoutStripHasActivity = workoutActivityDays.some((d) => d.active);
  const workoutStreak = computeWorkoutStreakFromHeatmapDays(workoutHeatmapDays);
  const workoutDaysCount = workoutActivityDays.filter((d) => d.active).length;

  /**
   * Assign a day from the focused assignment sheet. `scope` is explicit:
   * 'today' writes a one-day override, 'weekly' edits the recurring template.
   * A one-day override can never silently rewrite the weekly plan.
   */
  const assignWeekday = useCallback(
    async (weekday: number, routineId: string | null, scope: 'today' | 'weekly') => {
      try {
        if (scope === 'today') {
          await setWorkoutScheduleOverride({
            dateKey: todayKey,
            overrideKind: routineId ? 'workout' : 'rest',
            ...(routineId ? { routineId } : {}),
          });
        } else {
          await upsertWeeklyPlanEntry({
            weekday,
            planKind: routineId ? 'workout' : 'rest',
            routineId,
          });
        }
      } catch (error) {
        // Keep the assignment sheet open with the reason instead of closing as
        // if the day was assigned.
        setDaySheetError(workoutWriteFailureCopy(error, 'Could not save that day. Try again.'));
        return;
      }
      setDaySheetError(null);
      setDaySheet(null);
      await refresh();
    },
    [refresh, todayKey],
  );

  /**
   * Recurring-template chip write from the "Plan your week" sheet. The chip
   * paints its selected state from the reloaded plan, so a rejected write
   * leaves the stored assignment untouched — it only needs to be announced
   * inside the sheet that owns the control.
   */
  const saveWeeklyPlanChip = useCallback(
    async (write: () => Promise<void>): Promise<void> => {
      try {
        await write();
      } catch (error) {
        setWeekError(workoutWriteFailureCopy(error, 'Could not save that day. Try again.'));
        return;
      }
      setWeekError(null);
      await refresh();
    },
    [refresh],
  );

  /** The landing's single dominant training action. */
  const handlePrimaryAction = useCallback(() => {
    switch (trainingState.primaryAction) {
      case 'resume':
        void handleResumeDraft();
        break;
      case 'retry-save':
        void handleRetryPendingSave();
        break;
      case 'start-scheduled':
        if (trainingState.primaryRoutineId) {
          void startRoutineById(trainingState.primaryRoutineId);
        }
        break;
      case 'choose-routine':
        setChooserVisible(true);
        break;
      default:
        break;
    }
  }, [
    trainingState.primaryAction,
    trainingState.primaryRoutineId,
    handleResumeDraft,
    handleRetryPendingSave,
    startRoutineById,
  ]);

  const openBodyWeightModal = (entry?: BodyWeightEntry) => {
    setEditingBodyWeight(entry ?? null);
    setBodyWeightValue(entry ? String(entry.weight) : '');
    setBodyWeightUnit(entry?.unit ?? workoutPreferences?.goalWeight?.unit ?? 'kg');
    setBodyWeightNote(entry?.note ?? '');
    setBodyWeightGoalValue(
      workoutPreferences?.goalWeight ? String(workoutPreferences.goalWeight.value) : '',
    );
    setBodyWeightGoalEdited(false);
    setBodyWeightError(null);
    setBodyWeightModalVisible(true);
  };

  const handleDeleteBodyWeight = async (entry: BodyWeightEntry) => {
    const confirmed = await confirm({
      title: 'Delete body-weight entry',
      message: `Delete the ${entry.weight} ${entry.unit} measurement?`,
      confirmLabel: 'Delete entry',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;
    try {
      await deleteBodyWeightEntry(entry.id);
    } catch (error) {
      // The measurement is still stored and still on the card.
      setHistoryError(workoutWriteFailureCopy(error, 'Could not delete that entry. Try again.'));
      return;
    }
    setHistoryError(null);
    await refresh();
  };

  if (currentView.type === 'session') {
    return (
      <WorkoutSessionScreen
        routine={currentView.routine}
        resume={currentView.resume}
        onFinish={() => {
          setCurrentView({ type: 'list' });
          void refresh();
        }}
        onCancel={() => {
          setCurrentView({ type: 'list' });
          setRoutineModal({
            routineId: currentView.routine.id,
            routineName: currentView.routine.name,
          });
          void refresh();
        }}
      />
    );
  }

  // History/analytics sections, composed into a two-column grid at content-max
  // widths (isWide) and stacked on phones. One responsive tree — only one
  // branch renders, so there are no duplicated SQLite reads or chart mounts.
  // A log missing from the exercise-count map has no recorded exercises: the
  // quick-log contract (shared `isQuickLoggedSession` predicate).
  const exerciseCountByLog = new Map(
    sessionExerciseCounts.map((row) => [row.logId, row.exerciseCount]),
  );

  // Recent workouts card for the secondary rail (mirrors Momentum Mosaic studio layout).
  const recentWorkoutsRailCard =
    recentLogs.length > 0 ? (
      <Card accentColor={COLOR} className="mb-0">
        <View className="mb-3 flex-row items-center justify-between gap-2">
          <Text variant="titleMd" style={{ color: tokens.text }}>
            Recent workouts
          </Text>
          <Text variant="caption" tone="muted">
            Tap to inspect
          </Text>
        </View>
        <View className="gap-2">
          {recentLogs.map((log, index) => {
            const routine = routines.find((r) => r.id === log.routine_id);
            const isQuickLog = isQuickLoggedSession(exerciseCountByLog.get(log.id) ?? 0);
            const exerciseCount = exerciseCountByLog.get(log.id) ?? 0;
            return (
              <View
                key={log.id}
                style={{
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: tokens.border,
                  paddingTop: index === 0 ? 0 : 8,
                }}
              >
                <RectButton
                  onPress={() => setDetailLogId(log.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open session from ${log.completed_at}`}
                  style={{ backgroundColor: 'transparent' }}
                >
                  <View className="flex-row items-center gap-3 py-1">
                    <View
                      className="h-9 w-9 items-center justify-center rounded-xl"
                      style={{ backgroundColor: MODULE_TILES.workout.tile }}
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                    >
                      <MaterialIcons
                        name="fitness-center"
                        size={17}
                        color={MODULE_TILES.workout.ink}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <View className="flex-row items-center gap-2">
                        <Text
                          className="min-w-0 flex-1 text-sm font-semibold"
                          style={{ color: tokens.text }}
                          numberOfLines={1}
                        >
                          {routine?.name ?? 'Workout'}
                        </Text>
                        {isQuickLog ? <QuickLogBadge /> : null}
                      </View>
                      <Text className="mt-0.5 text-xs" style={{ color: tokens.textMuted }}>
                        {new Date(log.completed_at).toLocaleString('en', {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                    {exerciseCount > 0 ? (
                      <Text
                        className="text-xs font-semibold"
                        style={{ color: tokens.textMuted, fontVariant: ['tabular-nums'] }}
                      >
                        {exerciseCount} ex
                      </Text>
                    ) : null}
                  </View>
                </RectButton>
              </View>
            );
          })}
        </View>
      </Card>
    ) : null;

  // Rendered only while the History & insights disclosure is open; the
  // totals themselves are gated on `historyOpen` above.
  const analyticsCardSection = trainingTotals ? (
    <View className="gap-4">
      <WorkoutTotalsCard
        sessions={trainingTotals.sessions}
        sets={trainingTotals.completedSets}
        durationSeconds={trainingTotals.durationSeconds}
        volume={trainingTotals.measurableVolume}
        trainingDays={trainingTotals.trainingDays}
      />
      <WorkoutProgressCard
        rows={performanceRows}
        records={personalRecords}
        bodyAreas={bodyAreaDistribution}
        selectedExerciseKey={selectedProgressExerciseKey}
        onSelectExercise={setSelectedProgressExerciseKey}
        weightUnit={displayWeightUnit}
      />
      <ValidationError message={historyError} />
      <BodyWeightCard
        entries={bodyWeightEntries}
        goalWeight={workoutPreferences?.goalWeight ?? null}
        onAdd={() => openBodyWeightModal()}
        onEdit={openBodyWeightModal}
        onDelete={(entry) => void handleDeleteBodyWeight(entry)}
      />
    </View>
  ) : null;

  const volumeSection = (
    <Card
      variant="header"
      accentColor={COLOR}
      headerTitle="Weekly volume"
      headerSubtitle="Completed sets per week over the last 8 weeks."
      headerRight={<MaterialIcons name="bar-chart" size={22} color={tokens.textOnAccent} />}
      className="mb-0"
    >
      {weeklyVolume.some((w) => w.totalSets > 0) ? (
        <WeeklyVolumeChart data={weeklyVolume} />
      ) : (
        <Text className="text-sm" style={{ color: tokens.textMuted }}>
          Complete a session to start filling your weekly volume chart.
        </Text>
      )}
    </Card>
  );

  const historySection = (
    <Card
      variant="header"
      accentColor={COLOR}
      headerTitle="Workout history"
      headerSubtitle="Session intensity over the last 52 weeks."
      headerRight={<MaterialIcons name="insights" size={22} color={tokens.textOnAccent} />}
      className="mb-0"
    >
      <View className="w-full min-w-0 items-center justify-center">
        <GitHubHeatmap days={workoutHeatmapDays} color={COLOR} weeks={52} />
      </View>
    </Card>
  );

  const historyAnalyticsComposition = (
    <View className="gap-4">
      {analyticsCardSection}
      {historySection}
    </View>
  );

  return (
    <>
      <Modal
        visible={weekEditorVisible}
        onClose={() => setWeekEditorVisible(false)}
        title="Plan your week"
        scroll
      >
        <Text className="mb-3 text-sm" style={{ color: tokens.textMuted }}>
          This recurring template uses Monday–Sunday local calendar days. A date override never
          edits these rows.
        </Text>
        <ValidationError message={weekError} />
        <View className="gap-4">
          {Array.from({ length: 7 }, (_, index) => index + 1).map((weekday) => (
            <View key={weekday}>
              <Text className="mb-2 text-sm font-semibold" style={{ color: tokens.text }}>
                {
                  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][
                    weekday - 1
                  ]
                }
              </Text>
              <View className="flex-row flex-wrap">
                <PillChip
                  label="Rest"
                  accessibilityLabel={`${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][weekday - 1]} rest`}
                  active={
                    weeklyPlan.find((entry) => entry.weekday === weekday)?.plan_kind === 'rest'
                  }
                  color={COLOR}
                  onPress={() =>
                    void saveWeeklyPlanChip(() =>
                      upsertWeeklyPlanEntry({ weekday, planKind: 'rest', routineId: null }),
                    )
                  }
                />
                {routines.map((routine) => (
                  <PillChip
                    key={routine.id}
                    label={routine.name}
                    accessibilityLabel={`${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][weekday - 1]} ${routine.name}`}
                    active={
                      weeklyPlan.find((entry) => entry.weekday === weekday)?.routine_id ===
                      routine.id
                    }
                    color={COLOR}
                    onPress={() =>
                      void saveWeeklyPlanChip(() =>
                        upsertWeeklyPlanEntry({
                          weekday,
                          planKind: 'workout',
                          routineId: routine.id,
                        }),
                      )
                    }
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      </Modal>
      <Modal
        visible={daySheet !== null}
        onClose={() => setDaySheet(null)}
        title={
          daySheet === null
            ? ''
            : daySheet.weekday === todayWeekdayNum
              ? 'Plan today'
              : `Plan ${weekdayLabel(daySheet.weekday)}`
        }
        scroll
      >
        {daySheet !== null ? (
          <>
            <ValidationError message={daySheetError} />
            {daySheet.weekday === todayWeekdayNum ? (
              <View className="mb-3 flex-row gap-2">
                <PillChip
                  label="Just today"
                  active={daySheet.scope === 'today'}
                  color={COLOR}
                  accessibilityLabel="Just today"
                  onPress={() =>
                    setDaySheet((current) => (current ? { ...current, scope: 'today' } : current))
                  }
                />
                <PillChip
                  label={`Every ${weekdayLabel(daySheet.weekday)}`}
                  active={daySheet.scope === 'weekly'}
                  color={COLOR}
                  accessibilityLabel={`Every ${weekdayLabel(daySheet.weekday)}`}
                  onPress={() =>
                    setDaySheet((current) => (current ? { ...current, scope: 'weekly' } : current))
                  }
                />
              </View>
            ) : null}
            <Text className="mb-3 text-sm" style={{ color: tokens.textMuted }}>
              {daySheet.scope === 'today'
                ? `Choose a one-day override for ${todayKey}. Your weekly plan stays unchanged.`
                : `Assign ${weekdayLabel(daySheet.weekday)} in your recurring weekly plan.`}
            </Text>
            <View className="flex-row flex-wrap">
              <PillChip
                label={daySheet.scope === 'today' ? 'Rest today' : 'Rest'}
                active={
                  daySheet.scope === 'today'
                    ? todaySchedule?.source === 'override' && todaySchedule.planKind === 'rest'
                    : weeklyPlan.find((entry) => entry.weekday === daySheet.weekday)?.plan_kind ===
                      'rest'
                }
                color={COLOR}
                onPress={() => void assignWeekday(daySheet.weekday, null, daySheet.scope)}
              />
              {routines.map((routine) => (
                <PillChip
                  key={routine.id}
                  label={routine.name}
                  active={
                    daySheet.scope === 'today'
                      ? todaySchedule?.source === 'override' &&
                        todaySchedule.routineId === routine.id
                      : weeklyPlan.find((entry) => entry.weekday === daySheet.weekday)
                          ?.routine_id === routine.id
                  }
                  color={COLOR}
                  onPress={() => void assignWeekday(daySheet.weekday, routine.id, daySheet.scope)}
                />
              ))}
            </View>
          </>
        ) : null}
      </Modal>
      <Modal
        visible={rescheduleVisible}
        onClose={() => setRescheduleVisible(false)}
        title="Move workout"
      >
        <Text className="mb-3 text-sm" style={{ color: tokens.textMuted }}>
          Move this scheduled workout to a single date. The recurring week stays intact.
        </Text>
        <TextField
          label="New date"
          value={rescheduleDateInput}
          onChangeText={setRescheduleDateInput}
          placeholder="YYYY-MM-DD"
        />
        <ValidationError message={rescheduleError} />
        <Button
          label="Move workout"
          color={COLOR}
          onPress={() => {
            const fromDateKey = toDateKey(new Date());
            const routineId = todaySchedule?.routineId ?? todayRoutine?.id;
            if (!routineId || !isValidDateKey(rescheduleDateInput)) {
              void alert({
                title: 'Enter a date',
                message: 'Use a valid date as YYYY-MM-DD.',
              });
              return;
            }
            void rescheduleWorkoutDate({
              fromDateKey,
              toDateKey: rescheduleDateInput,
              routineId,
            }).then(
              () => {
                setRescheduleError(null);
                setRescheduleVisible(false);
                void refresh();
              },
              (error) => {
                // The move is atomic in the data layer; a rejection keeps the
                // dialog open with the reason instead of vanishing silently.
                // The second-argument form keeps a later refresh failure from
                // being mislabeled as a failed move.
                setRescheduleError(
                  workoutWriteFailureCopy(error, 'Could not move the workout. Try again.'),
                );
              },
            );
          }}
        />
      </Modal>
      <Modal
        visible={bodyWeightModalVisible}
        onClose={() => setBodyWeightModalVisible(false)}
        title={editingBodyWeight ? 'Edit body weight' : 'Log body weight'}
      >
        <TextField
          label="Weight"
          value={bodyWeightValue}
          onChangeText={(value) => {
            setBodyWeightError(null);
            setBodyWeightValue(sanitizeNumericInput(value, { allowDecimal: true }));
          }}
          placeholder="80.0"
          keyboardType="numeric"
        />
        <Text className="mb-2 text-sm font-semibold" style={{ color: tokens.text }}>
          Unit
        </Text>
        <View className="mb-3 flex-row">
          <PillChip
            label="kg"
            active={bodyWeightUnit === 'kg'}
            color={COLOR}
            onPress={() => setBodyWeightUnit('kg')}
          />
          <PillChip
            label="lb"
            active={bodyWeightUnit === 'lb'}
            color={COLOR}
            onPress={() => setBodyWeightUnit('lb')}
          />
        </View>
        <TextField
          label="Note (optional)"
          value={bodyWeightNote}
          onChangeText={setBodyWeightNote}
          placeholder="Morning, post-workout…"
        />
        <TextField
          label="Goal weight (optional)"
          value={bodyWeightGoalValue}
          onChangeText={(value) => {
            setBodyWeightGoalEdited(true);
            setBodyWeightError(null);
            setBodyWeightGoalValue(sanitizeNumericInput(value, { allowDecimal: true }));
          }}
          placeholder="75.0"
          keyboardType="numeric"
        />
        <ValidationError message={bodyWeightError} />
        <Button
          label={editingBodyWeight ? 'Save changes' : 'Save weight and goal'}
          color={COLOR}
          onPress={() => {
            const value = Number(bodyWeightValue);
            const goal = Number(bodyWeightGoalValue);
            const goalTrimmed = bodyWeightGoalValue.trim();
            const hasMeasurement = Number.isFinite(value) && value > 0;
            const hasGoal = goalTrimmed === '' || (Number.isFinite(goal) && goal > 0);
            const storedGoal = workoutPreferences?.goalWeight ?? null;
            // The goal this save would persist; an untouched goal keeps its
            // stored value AND unit (the kg/lb toggle belongs to the
            // measurement; reusing it reinterpreted a 75 kg goal as 75 lb).
            const nextGoal =
              goalTrimmed === ''
                ? null
                : storedGoal && !bodyWeightGoalEdited
                  ? storedGoal
                  : { value: goal, unit: bodyWeightUnit };
            const goalChanged =
              (nextGoal?.value ?? null) !== (storedGoal?.value ?? null) ||
              (nextGoal?.unit ?? null) !== (storedGoal?.unit ?? null);
            // Nothing to persist: no measurement and no goal change. Dismissing
            // this as a success (the pre-fix behaviour) told the user a weight
            // was logged when the row count never moved.
            if (!editingBodyWeight && !hasMeasurement && !goalChanged) {
              setBodyWeightError('Enter a weight to log.');
              return;
            }
            if (editingBodyWeight && !hasMeasurement) {
              setBodyWeightError('Enter a weight.');
              return;
            }
            if (!hasGoal) {
              setBodyWeightError('Use a positive number for the goal weight.');
              return;
            }
            void (async () => {
              try {
                await saveBodyWeightAndGoal();
              } catch (error) {
                // A rejected write (e.g. above the 1,000 cap) must surface in
                // the open dialog and never escape as an unhandled rejection.
                setBodyWeightError(
                  error instanceof Error ? error.message : 'Could not save this weight.',
                );
              }
            })();

            async function saveBodyWeightAndGoal(): Promise<void> {
              if (editingBodyWeight) {
                await updateBodyWeightEntry(editingBodyWeight.id, {
                  weight: value,
                  unit: bodyWeightUnit,
                  note: bodyWeightNote,
                });
              } else if (hasMeasurement) {
                await addBodyWeightEntry({
                  weight: value,
                  unit: bodyWeightUnit,
                  note: bodyWeightNote,
                });
              }
              const nextPreferences: WorkoutPreferences = {
                ...(workoutPreferences ?? { effortScale: 'off', workoutReminder: null }),
                goalWeight: nextGoal,
              };
              await saveWorkoutPreferences(nextPreferences);
              setWorkoutPreferences(nextPreferences);
              setBodyWeightValue('');
              setBodyWeightNote('');
              setEditingBodyWeight(null);
              setBodyWeightError(null);
              setBodyWeightModalVisible(false);
              await refresh();
            }
          }}
        />
      </Modal>
      <RoutineDetailModal
        visible={routineModal !== null}
        routineId={routineModal?.routineId ?? ''}
        routineName={routineModal?.routineName ?? ''}
        onClose={() => setRoutineModal(null)}
        onDelete={() => {
          if (!routineModal) return;
          return handleDeleteRoutine({
            id: routineModal.routineId,
            name: routineModal.routineName,
          });
        }}
        deleteError={
          routineDeleteError?.routineId === routineModal?.routineId
            ? (routineDeleteError?.message ?? null)
            : null
        }
        onUseAsTemplate={async () => {
          if (!routineModal) return;
          await duplicateRoutine(routineModal.routineId);
          setRoutineModal(null);
          void refresh();
        }}
        onStartWorkout={() => {
          if (!routineModal) return;
          const routineId = routineModal.routineId;
          setRoutineModal(null);
          void startRoutineById(routineId);
        }}
        onRenamed={(name) => {
          setRoutineModal((current) => (current ? { ...current, routineName: name } : current));
          void refresh();
        }}
      />
      <WorkoutHistoryDetailModal
        visible={detailLogId !== null}
        logId={detailLogId}
        weightUnit={displayWeightUnit}
        onClose={() => setDetailLogId(null)}
        onUpdated={() => {
          void refresh();
        }}
        onDeleted={() => {
          setDetailLogId(null);
          void refresh();
        }}
      />
      <MenuSheet
        visible={chooserVisible}
        onClose={() => setChooserVisible(false)}
        title="Start workout — choose a routine"
        items={routines.map((routine) => ({
          icon: 'fitness-center' as const,
          label: routine.name,
          onPress: () => {
            void startRoutineById(routine.id);
          },
        }))}
      />
      {confirmationDialog}
      <WorkspacePage
        title="Workout"
        subtitle="Train with intention."
        moduleTag="Workspace / Workout"
        moduleAccentColor={MODULE_TILES.workout.tile}
        headerActions={<SupportingHeaderActions />}
        scroll
      >
        <ValidationError message={actionError} />
        <TwoColumnGrid
          primary={
            <View className="gap-5">
              {/* Momentum Mosaic peach HeroPanel with geometric dumbbell artwork. */}
              <HeroPanel
                backgroundColor={MODULE_TILES.workout.tile}
                inkColor={MODULE_TILES.workout.ink}
                eyebrow={trainingState.kind === 'scheduled' ? 'Routine today' : 'Today'}
                artwork={<ModuleArt kind="workout" size={72} />}
                footer={
                  <View className="gap-2">
                    {trainingState.primaryLabel ? (
                      <Button
                        label={trainingState.primaryLabel}
                        accessibilityLabel={
                          trainingState.kind === 'resume' && draftRoutineName
                            ? `Resume workout · ${draftRoutineName}`
                            : undefined
                        }
                        icon={trainingState.kind === 'scheduled' ? 'play-arrow' : undefined}
                        size="lg"
                        onPress={handlePrimaryAction}
                        color={MODULE_TILES.workout.ink}
                        fullWidth
                      />
                    ) : null}
                    {trainingState.kind === 'resume' ? (
                      <Button
                        label="Discard workout"
                        variant="ghost"
                        onColor={MODULE_TILES.workout.tile}
                        onPress={() => void handleDiscardDraft()}
                        fullWidth
                      />
                    ) : null}
                    {trainingState.kind === 'pending-save' ? (
                      <Button
                        label="Discard finished workout"
                        variant="ghost"
                        onColor={MODULE_TILES.workout.tile}
                        onPress={() => void handleDiscardPendingSave()}
                        fullWidth
                      />
                    ) : null}
                    {trainingState.kind !== 'resume' ? (
                      <View className="flex-row flex-wrap gap-2">
                        <View className="min-w-[140px] flex-1">
                          <Button
                            label="Change today"
                            variant="ghost"
                            size="sm"
                            onColor={MODULE_TILES.workout.tile}
                            onPress={() => {
                              setDaySheetError(null);
                              setDaySheet({ weekday: todayWeekdayNum, scope: 'today' });
                            }}
                          />
                        </View>
                        {trainingState.kind === 'scheduled' ? (
                          <View className="min-w-[140px] flex-1">
                            <Button
                              label="Move workout to another day"
                              variant="ghost"
                              size="sm"
                              onColor={MODULE_TILES.workout.tile}
                              onPress={() => {
                                const next = new Date();
                                next.setDate(next.getDate() + 1);
                                setRescheduleDateInput(toDateKey(next));
                                setRescheduleError(null);
                                setRescheduleVisible(true);
                              }}
                            />
                          </View>
                        ) : (
                          <View className="min-w-[140px] flex-1">
                            <Button
                              label="Plan week"
                              variant="ghost"
                              size="sm"
                              onColor={MODULE_TILES.workout.tile}
                              onPress={() => {
                                setWeekError(null);
                                setWeekEditorVisible(true);
                              }}
                            />
                          </View>
                        )}
                      </View>
                    ) : null}
                  </View>
                }
              >
                <View className="gap-1">
                  <Text
                    variant="titleLg"
                    style={{ color: MODULE_TILES.workout.ink }}
                    accessibilityLabel={`Training status: ${trainingState.headline}`}
                  >
                    {trainingState.headline}
                  </Text>
                  <Text variant="bodyMd" style={{ color: MODULE_TILES.workout.ink, opacity: 0.85 }}>
                    {trainingState.detail}
                  </Text>
                  <View className="mt-1 flex-row items-center gap-2">
                    <MaterialIcons name="today" size={14} color={MODULE_TILES.workout.ink} />
                    <Text
                      className="min-w-0 flex-1 text-xs"
                      style={{ color: MODULE_TILES.workout.ink, opacity: 0.78 }}
                    >
                      {trainingState.contextLine}
                    </Text>
                    {trainingState.completedToday ? (
                      <View
                        className="rounded-full px-2 py-0.5"
                        style={{ backgroundColor: MODULE_TILES.workout.onTileTrack }}
                      >
                        <Text
                          className="text-[11px] font-semibold"
                          style={{ color: MODULE_TILES.workout.ink }}
                        >
                          Logged
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </HeroPanel>

              {corruptedDraft ? (
                <Card accentColor={COLOR} className="mb-0">
                  <Text variant="titleMd" style={{ color: tokens.text }}>
                    Saved workout draft couldn&apos;t be read
                  </Text>
                  <Text variant="bodyMd" tone="muted" className="mt-1">
                    A previous in-progress session draft appears corrupted. Discard it to start
                    fresh without affecting your saved history or routines.
                  </Text>
                  <View className="mt-3 flex-row justify-end">
                    <Button
                      label="Discard corrupted draft"
                      variant="danger"
                      size="sm"
                      onPress={() => {
                        void clearWorkoutSessionDraft().then(() => {
                          setCorruptedDraft(false);
                          void refresh();
                        });
                      }}
                    />
                  </View>
                </Card>
              ) : null}

              <ScreenSection className="mb-0">
                <SectionLabel>Quick start</SectionLabel>
                {routines.length === 0 ? (
                  <EmptyStateCard
                    accentColor={COLOR}
                    className="mb-0"
                    title="No routines yet"
                    description="Start with an editable starter plan or create a custom routine below."
                    icon={<MaterialIcons name="fitness-center" size={26} color={colorText} />}
                  >
                    <View className="mt-2 w-full gap-2">
                      {STARTER_WORKOUT_TEMPLATES.map((pack: StarterTemplatePack) => (
                        <Button
                          key={pack.id}
                          label={`Start ${pack.title}`}
                          size="sm"
                          variant="secondary"
                          color={COLOR}
                          loading={creatingTemplateId === pack.id}
                          disabled={creatingTemplateId !== null}
                          onPress={() => {
                            setCreatingTemplateId(pack.id);
                            void createStarterTemplatePack(pack)
                              .then(() => refresh())
                              .catch((err) => {
                                void alert({
                                  title: 'Could not add starter plan',
                                  message:
                                    err instanceof Error
                                      ? err.message
                                      : 'Could not create starter routines. Try again.',
                                });
                              })
                              .finally(() => setCreatingTemplateId(null));
                          }}
                        />
                      ))}
                    </View>
                  </EmptyStateCard>
                ) : (
                  quickStartRows.map((row) => (
                    <QuickStartRoutineRow
                      key={row.routineId}
                      row={row}
                      accentColor={COLOR}
                      onOpenDetail={() => openRoutineModal(row.routineId, row.name)}
                      onStart={() => void startRoutineById(row.routineId)}
                      onCompleteWorkout={() => {
                        if (!quickCompleteGuardRef.current.tryStart()) return;
                        void (async () => {
                          const releaseRewardClaim = claimAction('workout');
                          try {
                            const result = await completeRoutine(row.routineId);
                            // Attribute the award to the log just written; a skipped
                            // write (missing routine) earns no XP.
                            if (result.status === 'applied' && result.logId) {
                              recordAction('workout', result.logId);
                            }
                            setActionError(null);
                            void refresh();
                          } catch (error) {
                            // A rejected quick log must not look like a logged
                            // session: no reward was attributed and nothing is in
                            // history, so say it on the landing that owns the action
                            // and keep the ring free for a retry.
                            setActionError(
                              workoutWriteFailureCopy(
                                error,
                                'Could not log the workout. Try again.',
                              ),
                            );
                          } finally {
                            releaseRewardClaim();
                            quickCompleteGuardRef.current.finish();
                          }
                        })();
                      }}
                      onRequestDelete={async () => {
                        const routine = routines.find((item) => item.id === row.routineId);
                        if (routine) await handleDeleteRoutine(routine);
                      }}
                    />
                  ))
                )}
              </ScreenSection>

              <ScreenSection className="mb-0">
                <SectionLabel>New routine</SectionLabel>
                <Card accentColor={COLOR} className="mb-0">
                  <TextField
                    label="Routine name"
                    accessibilityLabel="New routine name"
                    value={name}
                    onChangeText={(t) => {
                      setWorkoutError(null);
                      setName(t);
                    }}
                    placeholder="Push Day"
                  />
                  <TextField
                    label="Description"
                    accessibilityLabel="New routine description"
                    value={description}
                    onChangeText={(t) => {
                      setWorkoutError(null);
                      setDescription(t);
                    }}
                    placeholder="Bench + accessories"
                  />
                  <ValidationError message={workoutError} />
                  <Button label="Add routine" onPress={onCreate} color={COLOR} />
                </Card>
              </ScreenSection>
            </View>
          }
          secondary={
            <View className="gap-4">
              <Card accentColor={COLOR} className="mb-0">
                <Text variant="titleMd" style={{ color: tokens.text }} className="mb-2.5">
                  Training rhythm
                </Text>
                <MetricTrio
                  items={[
                    {
                      id: 'this-week',
                      value: `${completedWeekdaysThisWeek.length}/7`,
                      label: 'This week',
                    },
                    { id: 'streak', value: `${workoutStreak}d`, label: 'Streak' },
                    { id: 'active-days', value: workoutDaysCount, label: 'Days logged' },
                  ]}
                />
              </Card>

              <View>
                <View className="mb-2 flex-row items-center justify-between">
                  <SectionLabel className="mb-0">This week</SectionLabel>
                  <Button
                    label="Edit plan"
                    variant="ghost"
                    size="sm"
                    accessibilityLabel="Edit weekly plan"
                    onPress={() => {
                      setWeekError(null);
                      setWeekEditorVisible(true);
                    }}
                  />
                </View>
                <Card accentColor={COLOR} className="mb-0">
                  <View className="pb-2">
                    <WeekDayNodesRow
                      cells={weekStrip}
                      onOpenDay={(cell) => {
                        setDaySheetError(null);
                        setDaySheet({
                          weekday: cell.weekday,
                          scope: cell.isToday ? 'today' : 'weekly',
                        });
                      }}
                    />
                  </View>
                  {weekStrip.map((cell) => (
                    <WeekStripRow
                      key={cell.weekday}
                      cell={cell}
                      onRest={() =>
                        void assignWeekday(cell.weekday, null, cell.isToday ? 'today' : 'weekly')
                      }
                      onAssign={() => {
                        setDaySheetError(null);
                        setDaySheet({
                          weekday: cell.weekday,
                          scope: cell.isToday ? 'today' : 'weekly',
                        });
                      }}
                    />
                  ))}
                </Card>
              </View>

              {recentWorkoutsRailCard}

              {volumeSection}

              <Card accentColor={COLOR} className="mb-0">
                <Pressable
                  onPress={() => setHistoryOpen((open) => !open)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: historyOpen }}
                  accessibilityLabel="History and insights"
                  className="flex-row items-center justify-between py-1"
                >
                  <View className="min-w-0 flex-1">
                    <SectionLabel className="mb-0">History &amp; insights</SectionLabel>
                    <Text className="mt-1 text-xs" style={{ color: tokens.textMuted }}>
                      {workoutStripHasActivity
                        ? `${workoutDaysCount} workout days · streak ${workoutStreak} · last 52 weeks`
                        : 'Personal records, body weight, totals, and your 52-week heatmap.'}
                    </Text>
                  </View>
                  <MaterialIcons
                    name={historyOpen ? 'expand-less' : 'expand-more'}
                    size={22}
                    color={tokens.iconMuted}
                  />
                </Pressable>
                {historyOpen ? (
                  <View className="mt-3">
                    {!workoutStripHasActivity ? (
                      <EmptyStateCard
                        accentColor={COLOR}
                        className="mb-4"
                        title="Complete a workout to start tracking"
                        description="Your routine history and yearly intensity map will appear here once you log a session."
                        icon={<MaterialIcons name="self-improvement" size={26} color={colorText} />}
                      />
                    ) : null}
                    {historyAnalyticsComposition}
                  </View>
                ) : null}
              </Card>
            </View>
          }
        />
      </WorkspacePage>
    </>
  );
}
