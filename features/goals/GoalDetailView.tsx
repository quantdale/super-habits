import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { IconButton } from '@/core/ui/IconButton';
import { TextField } from '@/core/ui/TextField';
import { SECTION_COLORS, SECTION_ON_BRIGHT_INK } from '@/constants/sectionColors';
import {
  addGoal,
  getGoal,
  getGoalRollup,
  listTodosForGoal,
  softDeleteGoal,
  updateGoal,
} from '@/features/goals/goals.data';
import {
  GOAL_HORIZON_LABELS,
  GOAL_HORIZON_VALUES,
  GOAL_STATUS_LABELS,
  GOAL_STATUS_VALUES,
  type GoalInput,
} from '@/features/goals/goals.types';
import {
  computeGoalRollup,
  describeGoalHorizon,
  GOAL_DESCRIPTION_MAX,
  GOAL_TITLE_MAX,
  parseGoalProgressText,
  validateGoalInput,
  type GoalRollup,
} from '@/features/goals/goals.domain';
import { listTodos, setTodoProjectGoal } from '@/features/todos/todos.data';
import { listHabits } from '@/features/habits/habits.data';
import { listProjects } from '@/features/projects/projects.data';
import type { GoalHorizon, GoalStatus } from '@/core/db/types';
import { describePlanningWriteError } from '@/features/planning-hub/planningWriteError';

type GoalDetailViewProps = {
  goalId: string | null;
  onBack: () => void;
  /** Optional hook to open the linked project's detail view (Planning Hub). */
  onOpenProject?: (projectId: string) => void;
};

export function GoalDetailView({ goalId, onBack, onOpenProject }: GoalDetailViewProps) {
  const { tokens } = useAppTheme();
  const isCreate = goalId === null;
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [horizon, setHorizon] = useState<GoalHorizon>('month');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [progress, setProgress] = useState(0);
  const [targetDate, setTargetDate] = useState('');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [showLinkedTasks, setShowLinkedTasks] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  /** Tier-2 honesty: rejected todo link/unlink writes used to vanish silently. */
  const [linkError, setLinkError] = useState<string | null>(null);

  const [linkedTodos, setLinkedTodos] = useState<{ id: string; title: string; completed: 0 | 1 }[]>(
    [],
  );
  const [candidateTodos, setCandidateTodos] = useState<{ id: string; title: string }[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [suggestedRollup, setSuggestedRollup] = useState<GoalRollup | null>(null);
  const [linkedActiveHabitCount, setLinkedActiveHabitCount] = useState(0);
  const [progressText, setProgressText] = useState('0');
  const [progressParseError, setProgressParseError] = useState<string | null>(null);
  // Edit mode renders no editable fields until the stored row is in state.
  // Otherwise typing (or Save) during the async read races the hydration:
  // the late setTitle() lands mid-edit and a Save would write the blank
  // defaults (status/horizon/progress) over the stored goal.
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'missing'>(
    isCreate ? 'ready' : 'loading',
  );

  const reloadLinks = useCallback(async () => {
    if (isCreate || !goalId) return;
    const [todos, allHabits, rollupData, all] = await Promise.all([
      listTodosForGoal(goalId),
      listHabits(),
      getGoalRollup(goalId),
      listTodos(),
    ]);
    setLinkedTodos(todos.map((t) => ({ id: t.id, title: t.title, completed: t.completed })));
    // Active habits only (legacy rows without a status count as active).
    setLinkedActiveHabitCount(
      allHabits.filter((h) => h.goal_id === goalId && (h.status ?? 'active') === 'active').length,
    );
    setSuggestedRollup(computeGoalRollup(rollupData));
    const linkedIds = new Set(todos.map((t) => t.id));
    setCandidateTodos(
      all
        .filter((t) => !t.completed && !t.goal_id && !linkedIds.has(t.id))
        .slice(0, 20)
        .map((t) => ({ id: t.id, title: t.title })),
    );
  }, [isCreate, goalId]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const projectList = await listProjects();
      if (!active) return;
      setProjects(projectList.map((p) => ({ id: p.id, name: p.name })));
      if (isCreate || !goalId) return;
      const goal = await getGoal(goalId);
      if (!active) return;
      if (!goal) {
        setLoadState('missing');
        return;
      }
      setTitle(goal.title);
      setDescription(goal.description ?? '');
      setHorizon(goal.horizon);
      setStatus(goal.status);
      setProgress(goal.progress_percent);
      setProgressText(String(goal.progress_percent));
      setTargetDate(goal.target_date ?? '');
      setProjectId(goal.project_id);
      setLoadState('ready');
      await reloadLinks();
    })();
    return () => {
      active = false;
    };
  }, [goalId, isCreate, reloadLinks]);

  const handleSave = useCallback(async () => {
    setError(null);
    // A typed draft wins over the last committed value; an empty draft keeps it.
    const resolvedProgress = progressText.trim() ? parseGoalProgressText(progressText) : null;
    if (resolvedProgress && !resolvedProgress.ok) {
      setProgressParseError(resolvedProgress.error);
      setError(resolvedProgress.error);
      return;
    }
    const nextProgress = resolvedProgress ? resolvedProgress.value : progress;
    setProgressParseError(null);
    setProgress(nextProgress);
    const input: GoalInput = {
      title,
      description,
      horizon,
      status,
      progressPercent: nextProgress,
      targetDate: targetDate || null,
      projectId,
    };
    const validation = validateGoalInput(input);
    if (!validation.ok) {
      setError(
        validation.title ?? validation.description ?? validation.targetDate ?? 'Check the fields.',
      );
      return;
    }
    setSaving(true);
    try {
      if (isCreate) {
        await addGoal(input);
      } else if (goalId) {
        await updateGoal(goalId, input);
      }
      onBack();
    } catch (e) {
      setError(describePlanningWriteError(e, 'Could not save the goal. Please try again.'));
    } finally {
      setSaving(false);
    }
  }, [
    title,
    description,
    horizon,
    status,
    progress,
    progressText,
    targetDate,
    projectId,
    isCreate,
    goalId,
    onBack,
  ]);

  const handleDelete = useCallback(async () => {
    if (isCreate || !goalId) return;
    try {
      await softDeleteGoal(goalId);
      onBack();
    } catch (e) {
      setDeleteError(describePlanningWriteError(e, 'Could not delete the goal. Please try again.'));
    }
  }, [isCreate, goalId, onBack]);

  const applyGoalTodoLink = useCallback(
    async (write: () => Promise<void>): Promise<void> => {
      setLinkError(null);
      try {
        await write();
      } catch (e) {
        setLinkError(
          describePlanningWriteError(e, 'Could not update that link. Please try again.'),
        );
      } finally {
        try {
          await reloadLinks();
        } catch {
          // A refresh that fails after the write settled only leaves the list
          // stale; the write's own outcome above is what the user is told.
        }
      }
    },
    [reloadLinks],
  );

  const applyProgressText = useCallback(() => {
    const result = parseGoalProgressText(progressText);
    if (!result.ok) {
      setProgressParseError(result.error);
      return;
    }
    setProgressParseError(null);
    setProgress(result.value);
    setProgressText(String(result.value));
  }, [progressText]);

  // Gentle planning cue (blueprint §8): a goal without any pending linked task
  // or active linked habit has no next action yet — neutral, never a warning.
  const pendingLinkedTodoCount = linkedTodos.filter((t) => !t.completed).length;
  const showNextActionCue =
    !isCreate && goalId !== null && pendingLinkedTodoCount === 0 && linkedActiveHabitCount === 0;

  if (loadState !== 'ready') {
    return (
      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <IconButton icon="arrow-back" onPress={onBack} accessibilityLabel="Back to goals" />
          <Text className="text-lg font-bold" style={{ color: tokens.text }}>
            Goal
          </Text>
          <View className="w-11" />
        </View>
        <Text
          accessibilityRole={loadState === 'missing' ? 'alert' : undefined}
          className="text-sm"
          style={{ color: tokens.textMuted }}
        >
          {loadState === 'missing' ? 'This goal no longer exists.' : 'Loading goal…'}
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <IconButton icon="arrow-back" onPress={onBack} accessibilityLabel="Back to goals" />
        <Text className="text-lg font-bold" style={{ color: tokens.text }}>
          {isCreate ? 'New Goal' : 'Goal'}
        </Text>
        <View className="w-11" />
      </View>

      <TextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder="Goal title"
        accessibilityLabel={`Goal title, up to ${GOAL_TITLE_MAX} chars`}
      />
      <View className="mt-2">
        <Text className="mb-1.5 text-sm font-medium" style={{ color: tokens.textMuted }}>
          Progress: {progress}%
        </Text>
        <View
          className="h-3 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: tokens.surfaceElevated }}
        >
          <View
            className="h-3 rounded-full"
            style={{ width: `${progress}%`, backgroundColor: SECTION_COLORS.todos }}
          />
        </View>
        <View className="mt-2 flex-row gap-2">
          <Button
            label="-10"
            onPress={() => {
              const next = Math.max(0, progress - 10);
              setProgress(next);
              setProgressText(String(next));
              setProgressParseError(null);
            }}
            variant="ghost"
          />
          <Button
            label="+10"
            onPress={() => {
              const next = Math.min(100, progress + 10);
              setProgress(next);
              setProgressText(String(next));
              setProgressParseError(null);
            }}
            variant="ghost"
          />
        </View>

        {!isCreate && suggestedRollup && !suggestedRollup.isEmpty ? (
          <Text
            className="mt-2 text-xs"
            style={{ color: tokens.textMuted }}
            accessibilityLabel={`Suggested from linked work: ${suggestedRollup.suggestedPercent} percent`}
          >
            Suggested from linked work: {suggestedRollup.suggestedPercent}%
          </Text>
        ) : null}

        <View className="mt-2 flex-row items-end gap-2">
          <View className="flex-1">
            <TextField
              label="Or type progress (0–100)"
              value={progressText}
              onChangeText={(v) => {
                setProgressText(v);
                if (progressParseError) setProgressParseError(null);
              }}
              keyboardType="number-pad"
              placeholder="e.g. 42%"
              accessibilityLabel="Goal progress percent"
            />
          </View>
          <Button label="Set" onPress={applyProgressText} variant="ghost" />
        </View>
        {progressParseError ? (
          <Text className="mt-1 text-xs" style={{ color: tokens.dangerSolid }}>
            {progressParseError}
          </Text>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Goal more options"
        accessibilityState={{ expanded: showMoreOptions }}
        aria-expanded={showMoreOptions}
        className="min-h-11 self-start justify-center rounded-xl border px-3"
        style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
        onPress={() => setShowMoreOptions((open) => !open)}
      >
        <Text className="text-sm" style={{ color: tokens.text }}>
          {showMoreOptions ? 'Hide goal options' : 'More options'}
        </Text>
      </Pressable>
      {showMoreOptions ? (
        <View className="gap-3">
          <TextField
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Optional"
            accessibilityLabel={`Goal description, up to ${GOAL_DESCRIPTION_MAX} chars`}
          />
          <TextField
            label="Target date (YYYY-MM-DD)"
            value={targetDate}
            onChangeText={setTargetDate}
            placeholder="Optional"
          />

          <Text className="mb-1.5 text-sm font-medium" style={{ color: tokens.textMuted }}>
            Horizon
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {GOAL_HORIZON_VALUES.map((h) => (
              <Pressable
                key={h}
                accessibilityRole="button"
                accessibilityLabel={GOAL_HORIZON_LABELS[h]}
                className="rounded-full border px-4 py-2"
                style={
                  horizon === h
                    ? { backgroundColor: SECTION_COLORS.todos, borderColor: SECTION_COLORS.todos }
                    : { borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }
                }
                onPress={() => setHorizon(h)}
              >
                <Text style={{ color: horizon === h ? SECTION_ON_BRIGHT_INK : tokens.textMuted }}>
                  {GOAL_HORIZON_LABELS[h]}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text className="mt-2 text-xs" style={{ color: tokens.textMuted }}>
            {describeGoalHorizon(horizon).cadenceHint}
          </Text>

          <Text className="mb-1.5 mt-2 text-sm font-medium" style={{ color: tokens.textMuted }}>
            Status
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {GOAL_STATUS_VALUES.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityLabel={GOAL_STATUS_LABELS[s]}
                className="rounded-full border px-4 py-2"
                style={
                  status === s
                    ? { backgroundColor: SECTION_COLORS.todos, borderColor: SECTION_COLORS.todos }
                    : { borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }
                }
                onPress={() => setStatus(s)}
              >
                <Text style={{ color: status === s ? SECTION_ON_BRIGHT_INK : tokens.textMuted }}>
                  {GOAL_STATUS_LABELS[s]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {showNextActionCue ? (
        <View
          className="rounded-xl border p-3"
          style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
        >
          <Text className="text-sm" style={{ color: tokens.textMuted }}>
            No next action linked yet
          </Text>
          {candidateTodos.slice(0, 2).map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`Link task ${t.title} to this goal`}
              className="mt-2 flex-row items-center gap-2 self-start rounded-lg border px-3 py-3"
              style={{ borderColor: tokens.border }}
              onPress={async () => {
                if (!goalId) return;
                await applyGoalTodoLink(() => setTodoProjectGoal(t.id, { goalId }));
              }}
            >
              <MaterialIcons name="add" size={18} color={tokens.iconMuted} />
              <Text className="text-sm" style={{ color: tokens.text }} numberOfLines={1}>
                Link “{t.title}”
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {showMoreOptions && projects.length > 0 ? (
        <View className="mt-2">
          <Text className="mb-1.5 text-sm font-medium" style={{ color: tokens.textMuted }}>
            Project
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Pressable
              accessibilityRole="button"
              className="rounded-full border px-4 py-2"
              style={
                projectId === null
                  ? { backgroundColor: SECTION_COLORS.todos, borderColor: SECTION_COLORS.todos }
                  : { borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }
              }
              onPress={() => setProjectId(null)}
            >
              <Text
                style={{ color: projectId === null ? SECTION_ON_BRIGHT_INK : tokens.textMuted }}
              >
                None
              </Text>
            </Pressable>
            {projects.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                className="rounded-full border px-4 py-2"
                style={
                  projectId === p.id
                    ? { backgroundColor: SECTION_COLORS.todos, borderColor: SECTION_COLORS.todos }
                    : { borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }
                }
                onPress={() => setProjectId(p.id)}
              >
                <Text
                  style={{ color: projectId === p.id ? SECTION_ON_BRIGHT_INK : tokens.textMuted }}
                  numberOfLines={1}
                >
                  {p.name}
                </Text>
              </Pressable>
            ))}
          </View>
          {projectId !== null && onOpenProject ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open linked project"
              className="mt-2 self-start rounded-full border px-3 py-1.5"
              style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
              onPress={() => onOpenProject(projectId)}
            >
              <Text className="text-sm" style={{ color: tokens.text }}>
                Open project →
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {error ? (
        <Text className="text-sm" style={{ color: tokens.dangerSolid }}>
          {error}
        </Text>
      ) : null}

      {linkError ? (
        <Text accessibilityRole="alert" className="text-sm" style={{ color: tokens.dangerText }}>
          {linkError}
        </Text>
      ) : null}

      <Button
        label={isCreate ? 'Create Goal' : 'Save Goal'}
        onPress={handleSave}
        disabled={saving}
        color={SECTION_COLORS.todos}
      />

      {!isCreate && goalId ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Manage linked goal tasks"
          accessibilityState={{ expanded: showLinkedTasks }}
          aria-expanded={showLinkedTasks}
          className="min-h-11 self-start justify-center rounded-xl border px-3"
          style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
          onPress={() => setShowLinkedTasks((open) => !open)}
        >
          <Text className="text-sm" style={{ color: tokens.text }}>
            Linked tasks ({linkedTodos.length}) {showLinkedTasks ? '−' : '+'}
          </Text>
        </Pressable>
      ) : null}
      {showLinkedTasks ? (
        <>
          {!isCreate && goalId ? (
            <View className="mt-2">
              <Text className="mb-2 text-sm font-semibold" style={{ color: tokens.text }}>
                Linked Tasks
              </Text>
              {linkedTodos.map((t) => (
                <View
                  key={t.id}
                  className="mb-2 flex-row items-center justify-between rounded-xl border p-2"
                  style={{ borderColor: tokens.border }}
                >
                  <Text className="flex-1 text-sm" style={{ color: tokens.text }} numberOfLines={1}>
                    {t.title}
                  </Text>
                  <IconButton
                    icon="link-off"
                    onPress={() =>
                      void applyGoalTodoLink(() => setTodoProjectGoal(t.id, { goalId: null }))
                    }
                    accessibilityLabel={`Unlink ${t.title}`}
                  />
                </View>
              ))}
              {candidateTodos.map((t) => (
                <Pressable
                  key={t.id}
                  accessibilityRole="button"
                  className="mb-2 flex-row items-center gap-2 rounded-xl border p-2"
                  style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
                  onPress={() => void applyGoalTodoLink(() => setTodoProjectGoal(t.id, { goalId }))}
                >
                  <MaterialIcons name="add" size={18} color={tokens.iconMuted} />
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
        </>
      ) : null}

      {!isCreate && goalId ? (
        <>
          {deleteError ? (
            <Text className="text-sm" style={{ color: tokens.dangerText }}>
              {deleteError}
            </Text>
          ) : null}
          <Button label="Delete Goal" variant="danger" onPress={handleDelete} disabled={saving} />
        </>
      ) : null}
    </View>
  );
}
