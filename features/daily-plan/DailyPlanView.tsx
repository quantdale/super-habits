import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { size } from '@/core/theme/designTokens';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { IconButton } from '@/core/ui/IconButton';
import { TextField } from '@/core/ui/TextField';
import { ValidationError } from '@/core/ui/ValidationError';
import { SECTION_COLORS, SECTION_ON_BRIGHT_INK } from '@/constants/sectionColors';
import {
  getDailyPlan,
  upsertDailyPlan,
  carryForwardFromPreviousDay,
  getDailyPlanAdherence,
} from '@/features/daily-plan/dailyPlan.data';
import {
  parseTopTodoIds,
  parseTopTodoTitles,
  resolveTopTodoTitles,
  toggleTopTodoId,
  normalizeEnergyScore,
  selectScheduledHabitNamesForPlan,
} from '@/features/daily-plan/dailyPlan.domain';
import { MAX_TOP_PRIORITIES } from '@/features/daily-plan/dailyPlan.types';
import { DailyPlanHistoryView } from '@/features/daily-plan/DailyPlanHistoryView';
import { listPendingTodos } from '@/features/todos/todos.data';
import { listHabits } from '@/features/habits/habits.data';
import { toDateKey } from '@/lib/time';
import { useGuardedAsyncRefresh } from '@/lib/useGuardedAsyncRefresh';
import { createEditableFieldOwner } from '@/lib/editableDraft';
import { useUnsavedDraft } from '@/core/ui/unsavedDrafts';
import { describePlanningWriteError } from '@/features/planning-hub/planningWriteError';
import type { DailyPlan } from '@/core/db/types';

type DailyPlanViewProps = {
  dateKey?: string;
};

type EditableField =
  'intention' | 'notes' | 'reflection' | 'energyScore' | 'focusTarget' | 'topTodoIds';

type AdherenceSummary = {
  committedStreak: number;
  completedStreak: number;
};

/** Curated read-failure copy (never the raw engine message). */
const PLAN_LOAD_ERROR = 'Could not load your plan. Try again.';

export function DailyPlanView({ dateKey }: DailyPlanViewProps) {
  const { tokens, sectionAccents } = useAppTheme();
  const today = dateKey ?? toDateKey();
  const { begin } = useGuardedAsyncRefresh();
  const draft = useMemo(() => createEditableFieldOwner<EditableField>(), []);
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [intention, setIntention] = useState('');
  const [notes, setNotes] = useState('');
  const [reflection, setReflection] = useState('');
  const [energyScore, setEnergyScore] = useState<number | null>(null);
  const [focusTarget, setFocusTarget] = useState(0);
  const [topTodoIds, setTopTodoIds] = useState<string[]>([]);
  const [pendingTodos, setPendingTodos] = useState<{ id: string; title: string }[]>([]);
  const [scheduledHabits, setScheduledHabits] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [adherence, setAdherence] = useState<AdherenceSummary | null>(null);
  const [carryingForward, setCarryingForward] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showPriorityPicker, setShowPriorityPicker] = useState(false);
  const [showPlanningOptions, setShowPlanningOptions] = useState(false);
  const [showReflection, setShowReflection] = useState(false);
  // A rejected READ is its own state. Before the first successful load it
  // replaces the editor (an editor over an unread plan invites a blind
  // overwrite that would erase the real one); after it, a failed refresh only
  // adds a notice and keeps the loaded plan on screen.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [retryingLoad, setRetryingLoad] = useState(false);

  const loadPlanData = useCallback(
    () =>
      Promise.all([
        getDailyPlan(today),
        listPendingTodos(),
        listHabits(),
        getDailyPlanAdherence().catch(() => null),
      ]),
    [today],
  );

  const applyLoadedPlan = useCallback(
    (isCurrent: () => boolean, data: Awaited<ReturnType<typeof loadPlanData>>) => {
      if (!isCurrent()) return;
      const [existing, todos, habits, adherenceSummary] = data;
      if (existing) {
        setPlan(existing);
        // Editable fields only adopt the persisted value when the user has not
        // edited them since this load began (F-01 / D3): a slow refresh can
        // never discard an in-progress user edit, while untouched fields still
        // hydrate normally.
        draft.applyIfPristine('intention', () => setIntention(existing.intention));
        draft.applyIfPristine('notes', () => setNotes(existing.notes));
        draft.applyIfPristine('reflection', () => setReflection(existing.reflection));
        draft.applyIfPristine('energyScore', () => setEnergyScore(existing.energy_score));
        draft.applyIfPristine('focusTarget', () => setFocusTarget(existing.focus_target_minutes));
        draft.applyIfPristine('topTodoIds', () =>
          setTopTodoIds(parseTopTodoIds(existing.top_todo_ids)),
        );
      } else {
        // Read-only draft: do not persist until explicit Save/Commit/Complete.
        // Keeps pristine provisional devices eligible for Recover Existing.
        setPlan(null);
        draft.applyIfPristine('intention', () => setIntention(''));
        draft.applyIfPristine('notes', () => setNotes(''));
        draft.applyIfPristine('reflection', () => setReflection(''));
        draft.applyIfPristine('energyScore', () => setEnergyScore(null));
        draft.applyIfPristine('focusTarget', () => setFocusTarget(0));
        draft.applyIfPristine('topTodoIds', () => setTopTodoIds([]));
      }
      setPendingTodos(todos.map((t) => ({ id: t.id, title: t.title })));
      setScheduledHabits(selectScheduledHabitNamesForPlan(habits, today));
      if (adherenceSummary) {
        setAdherence({
          committedStreak: adherenceSummary.committedStreak,
          completedStreak: adherenceSummary.completedStreak,
        });
      }
    },
    [draft, today],
  );

  const refresh = useCallback(async () => {
    const isCurrent = begin();
    try {
      const data = await loadPlanData();
      if (!isCurrent()) return;
      applyLoadedPlan(isCurrent, data);
      setLoadError(null);
      setHasLoaded(true);
    } catch {
      // Surface the rejected read instead of leaking an unhandled rejection.
      // Nothing is applied, so a failed REFRESH can never blank the plan that
      // is already on screen.
      if (isCurrent()) setLoadError(PLAN_LOAD_ERROR);
    }
  }, [begin, loadPlanData, applyLoadedPlan]);

  useEffect(() => {
    // The initial read is asynchronous; scheduling it on a microtask keeps the
    // effect free of a synchronous setState cascade (same pattern as the
    // activity timeline's initial load).
    queueMicrotask(() => void refresh());
  }, [refresh]);

  const handleRetryLoad = useCallback(async () => {
    setRetryingLoad(true);
    try {
      await refresh();
    } finally {
      setRetryingLoad(false);
    }
  }, [refresh]);

  const toggleTodo = useCallback(
    (todoId: string) => {
      if (carryingForward || saving) return;
      draft.markDirty('topTodoIds');
      setTopTodoIds((current) => toggleTopTodoId(current, todoId));
    },
    [draft, carryingForward, saving],
  );

  const [carryForwardError, setCarryForwardError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleCarryForward = useCallback(async () => {
    setCarryingForward(true);
    setCarryForwardError(null);
    try {
      const updated = await carryForwardFromPreviousDay(
        today,
        draft.isDirty('topTodoIds') ? topTodoIds : undefined,
      );
      if (updated) {
        setPlan(updated);
        // This explicit action owns the priority merge; a normal refresh must
        // continue protecting the other unsaved fields.
        setTopTodoIds(parseTopTodoIds(updated.top_todo_ids));
      }
      await refresh();
    } catch (e) {
      // Surface the failure instead of leaking an unhandled rejection; the
      // plan draft stays untouched and the user can retry.
      setCarryForwardError(
        describePlanningWriteError(e, 'Could not carry forward. Please try again.'),
      );
    } finally {
      setCarryingForward(false);
    }
  }, [today, refresh, draft, topTodoIds]);

  const persist = useCallback(
    async (
      extra: {
        status?: DailyPlan['status'];
        reflection?: string;
        energyScore?: number | null;
      } = {},
    ) => {
      setSaving(true);
      setSaveError(null);
      try {
        const updated = await upsertDailyPlan(today, {
          intention,
          notes,
          reflection: extra.reflection ?? reflection,
          energyScore: extra.energyScore !== undefined ? extra.energyScore : energyScore,
          focusTargetMinutes: focusTarget,
          topTodoIds,
          ...(extra.status ? { status: extra.status } : {}),
        });
        setPlan(updated);
        draft.clear();
      } catch (e) {
        // Surface the rejected write instead of leaking an unhandled
        // rejection; the draft stays dirty so the user can retry.
        setSaveError(describePlanningWriteError(e, 'Could not save the plan. Please try again.'));
      } finally {
        setSaving(false);
      }
    },
    [today, intention, notes, reflection, energyScore, focusTarget, topTodoIds, draft],
  );

  // Typed plan text is only persisted by an explicit Save/Complete, so a
  // refresh or PWA update must not discard it silently. While a save is in
  // flight the write owns the text and the form reports clean.
  const typedPlanDraftDirty =
    !saving &&
    (intention !== (plan?.intention ?? '') ||
      notes !== (plan?.notes ?? '') ||
      reflection !== (plan?.reflection ?? ''));
  useUnsavedDraft(typedPlanDraftDirty, `${intention}\u0000${notes}\u0000${reflection}`);

  const isCompleted = plan?.status === 'completed';
  const pendingById = new Map(pendingTodos.map((t) => [t.id, t.title]));
  // Title resolution: save-time snapshot first (survives deletion/renames),
  // then the live todo lookup; '(unavailable)' stays the last resort.
  const selectedTitles = resolveTopTodoTitles({
    selectedIds: topTodoIds,
    savedIds: parseTopTodoIds(plan?.top_todo_ids),
    savedTitles: parseTopTodoTitles(plan?.top_todo_titles),
    liveTitleFor: (id) => pendingById.get(id),
  });
  const selectedItems = topTodoIds.map((id, i) => ({
    id,
    title: selectedTitles[i],
  }));
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const candidateTodos = pendingTodos
    .filter((t) => !topTodoIds.includes(t.id))
    .filter((t) => normalizedQuery.length === 0 || t.title.toLowerCase().includes(normalizedQuery));

  // Nothing has ever been read successfully: render the failure INSTEAD of the
  // editor. Showing an empty editor here would read as "today is unsaved" and
  // a Save from it would overwrite the plan that actually exists. `retryingLoad`
  // keeps this branch mounted for the whole retry, so a pending read can never
  // fall through to an apparently-empty editor.
  if ((loadError || retryingLoad) && !hasLoaded) {
    return (
      <View className="gap-3">
        <View className="gap-1">
          <Text className="text-lg font-bold" style={{ color: tokens.text }}>
            Plan for {today}
          </Text>
        </View>
        <Card>
          <View className="gap-2 py-1">
            {loadError ? <ValidationError message={loadError} /> : null}
            <Button
              label="Retry loading the plan"
              variant="ghost"
              loading={retryingLoad}
              onPress={() => void handleRetryLoad()}
            />
          </View>
        </Card>
      </View>
    );
  }

  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text className="text-lg font-bold" style={{ color: tokens.text }}>
          Plan for {today}
        </Text>
        <Text className="text-xs" style={{ color: tokens.textMuted }}>
          {plan?.status === 'completed'
            ? 'Completed'
            : plan?.status === 'committed'
              ? 'Committed'
              : 'Not yet saved'}
        </Text>
      </View>

      {adherence ? (
        <Text className="text-sm" style={{ color: tokens.textMuted }}>
          Streaks: {adherence.committedStreak} committed · {adherence.completedStreak} completed
        </Text>
      ) : null}

      {carryForwardError ? <ValidationError message={carryForwardError} /> : null}
      {saveError ? <ValidationError message={saveError} /> : null}
      {/* A failed REFRESH (post-delete, post-action, foreground) keeps the plan
          already on screen and adds only the notice + retry, so a rejected
          re-read can never blank the editor. */}
      {loadError && hasLoaded ? (
        <View className="gap-2">
          <ValidationError message={loadError} />
          <Button
            label="Retry loading the plan"
            variant="ghost"
            loading={retryingLoad}
            onPress={() => void handleRetryLoad()}
          />
        </View>
      ) : null}

      {!isCompleted ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Carry forward unfinished priorities from yesterday"
          className="self-start justify-center rounded-full border px-3 py-1.5"
          style={{
            borderColor: tokens.border,
            backgroundColor: tokens.surfaceElevated,
            minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : undefined,
          }}
          onPress={() => void handleCarryForward()}
          disabled={carryingForward || saving}
        >
          <Text className="text-sm" style={{ color: tokens.text }}>
            {carryingForward ? 'Carrying forward…' : 'Carry forward from yesterday'}
          </Text>
        </Pressable>
      ) : null}

      <TextField
        label="Intention"
        value={intention}
        onChangeText={(value) => {
          draft.markDirty('intention');
          setIntention(value);
        }}
        placeholder="What is the one thing that matters most today?"
      />

      <Text className="mb-1.5 text-sm font-medium" style={{ color: tokens.textMuted }}>
        Top priorities ({topTodoIds.length}/{MAX_TOP_PRIORITIES})
      </Text>
      {selectedItems.map((item) => (
        <View
          key={item.id}
          className="mb-2 flex-row items-center justify-between rounded-xl border p-2"
          style={{ borderColor: tokens.border }}
        >
          <Text className="flex-1 text-sm" style={{ color: tokens.text }} numberOfLines={1}>
            {item.title}
          </Text>
          <IconButton
            icon="remove-circle-outline"
            onPress={() => toggleTodo(item.id)}
            accessibilityLabel={`Remove ${item.title}`}
          />
        </View>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={showPriorityPicker ? 'Hide priority picker' : 'Add priority'}
        accessibilityState={{ expanded: showPriorityPicker }}
        aria-expanded={showPriorityPicker}
        className="min-h-11 self-start justify-center rounded-xl border px-3"
        style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
        onPress={() => setShowPriorityPicker((open) => !open)}
      >
        <Text className="text-sm" style={{ color: tokens.text }}>
          {showPriorityPicker ? 'Done adding priorities' : 'Add priority'}
        </Text>
      </Pressable>
      {showPriorityPicker ? (
        <View className="gap-2">
          <TextField
            label="Quick-add priority"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search todos to add…"
          />
          {candidateTodos.slice(0, 12).map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              className="mb-2 flex-row items-center gap-2 rounded-xl border p-2"
              style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
              onPress={() => toggleTodo(t.id)}
              disabled={carryingForward || saving}
            >
              <Text style={{ fontSize: 18 }}>•</Text>
              <Text
                className="flex-1 text-sm"
                style={{ color: tokens.textMuted }}
                numberOfLines={1}
              >
                {t.title}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Button
        label="Save Plan"
        onPress={() =>
          persist({
            status:
              plan?.status === 'committed' || plan?.status === 'completed'
                ? plan.status
                : 'committed',
          })
        }
        disabled={saving || carryingForward}
        color={SECTION_COLORS.focus}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="More planning options"
        accessibilityState={{ expanded: showPlanningOptions }}
        aria-expanded={showPlanningOptions}
        className="min-h-11 self-start justify-center rounded-xl border px-3"
        style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
        onPress={() => setShowPlanningOptions((open) => !open)}
      >
        <Text className="text-sm" style={{ color: tokens.text }}>
          {showPlanningOptions ? 'Hide planning options' : 'More planning options'}
        </Text>
      </Pressable>
      {showPlanningOptions ? (
        <View className="gap-3">
          <View className="mt-2">
            <Text className="mb-1.5 text-sm font-medium" style={{ color: tokens.textMuted }}>
              Scheduled habits today
            </Text>
            {scheduledHabits.length === 0 ? (
              <Text className="text-sm" style={{ color: tokens.textMuted }}>
                Rest day
              </Text>
            ) : (
              scheduledHabits.map((name) => (
                <Text
                  key={name}
                  className="text-sm"
                  style={{ color: tokens.text }}
                  numberOfLines={1}
                >
                  • {name}
                </Text>
              ))
            )}
          </View>

          <TextField
            label="Focus target (minutes)"
            value={String(focusTarget)}
            onChangeText={(value) => {
              draft.markDirty('focusTarget');
              setFocusTarget(Number(value.replace(/\D/g, '')) || 0);
            }}
            keyboardType="number-pad"
            placeholder="0"
          />

          <TextField
            label="Notes"
            value={notes}
            onChangeText={(value) => {
              draft.markDirty('notes');
              setNotes(value);
            }}
            placeholder="Optional"
          />
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="End-of-day reflection"
        accessibilityState={{ expanded: showReflection }}
        aria-expanded={showReflection}
        className="min-h-11 self-start justify-center rounded-xl border px-3"
        style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
        onPress={() => setShowReflection((open) => !open)}
      >
        <Text className="text-sm" style={{ color: tokens.text }}>
          End-of-day reflection {showReflection ? '−' : '+'}
        </Text>
      </Pressable>
      {showReflection ? (
        <View className="gap-3">
          <View className="mt-2">
            <Text className="mb-1.5 text-sm font-medium" style={{ color: tokens.textMuted }}>
              End-of-day reflection
            </Text>
            <TextField
              label="Reflection"
              value={reflection}
              onChangeText={(value) => {
                draft.markDirty('reflection');
                setReflection(value);
              }}
              placeholder="How did today go?"
            />
            <Text className="mb-1.5 text-sm font-medium" style={{ color: tokens.textMuted }}>
              Energy score (1–5): {energyScore ?? '—'}
            </Text>
            <View className="flex-row gap-2">
              {[1, 2, 3, 4, 5].map((score) => (
                <Pressable
                  key={score}
                  accessibilityRole="button"
                  accessibilityLabel={`Energy ${score}`}
                  className="h-10 w-10 items-center justify-center rounded-full border"
                  style={
                    energyScore === score
                      ? { backgroundColor: SECTION_COLORS.focus, borderColor: SECTION_COLORS.focus }
                      : { borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }
                  }
                  onPress={() => {
                    draft.markDirty('energyScore');
                    setEnergyScore(normalizeEnergyScore(score));
                  }}
                >
                  <Text
                    style={{ color: energyScore === score ? SECTION_ON_BRIGHT_INK : tokens.text }}
                  >
                    {score}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {!isCompleted ? (
            <Button
              label="Complete Daily Plan"
              onPress={() => persist({ status: 'completed' })}
              disabled={saving || carryingForward}
              color={SECTION_COLORS.habits}
            />
          ) : (
            <Text className="text-sm font-semibold" style={{ color: sectionAccents.habits.text }}>
              Plan completed.
            </Text>
          )}
        </View>
      ) : null}
      {isCompleted && !showReflection ? (
        <Text className="text-sm font-semibold" style={{ color: sectionAccents.habits.text }}>
          Plan completed.
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={showHistory ? 'Hide plan history' : 'Show plan history'}
        accessibilityState={{ expanded: showHistory }}
        className="self-start justify-center rounded-full border px-3 py-1.5"
        style={{
          borderColor: tokens.border,
          backgroundColor: tokens.surfaceElevated,
          minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : undefined,
        }}
        onPress={() => setShowHistory((current) => !current)}
      >
        <Text className="text-sm" style={{ color: tokens.text }}>
          {showHistory ? 'Hide plan history' : 'Plan history'}
        </Text>
      </Pressable>
      {showHistory ? <DailyPlanHistoryView onPlanDeleted={() => void refresh()} /> : null}
    </View>
  );
}
