import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { Button } from '@/core/ui/Button';
import { IconButton } from '@/core/ui/IconButton';
import { TextField } from '@/core/ui/TextField';
import { SECTION_COLORS, SECTION_ON_BRIGHT_INK } from '@/constants/sectionColors';
import {
  addProject,
  getProject,
  getProjectRollup,
  listGoalsForProject,
  listHabitsForProject,
  listTodosForProject,
  softDeleteProject,
  updateProject,
} from '@/features/projects/projects.data';
import {
  PROJECT_COLORS,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_VALUES,
  type ProjectInput,
} from '@/features/projects/projects.types';
import { listHabits, setHabitProjectGoal } from '@/features/habits/habits.data';
import { listTodos, setTodoProjectGoal } from '@/features/todos/todos.data';
import {
  PROJECT_DESCRIPTION_MAX,
  PROJECT_NAME_MAX,
  validateProjectInput,
  computeProjectProgress,
  computeTargetDateCountdown,
  compareTodosByNextUp,
} from '@/features/projects/projects.domain';

import { updateGoal } from '@/features/goals/goals.data';
import type { ProjectStatus } from '@/core/db/types';

import type { ProjectRollup } from '@/features/projects/projects.data';
import { toDateKey } from '@/lib/time';
import { describePlanningWriteError } from '@/features/planning-hub/planningWriteError';

type ProjectDetailViewProps = {
  projectId: string | null;
  onBack: () => void;
};

export function ProjectDetailView({ projectId, onBack }: ProjectDetailViewProps) {
  const { tokens } = useAppTheme();
  const isCreate = projectId === null;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(PROJECT_COLORS[0]);
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [statusDraft, setStatusDraft] = useState<ProjectStatus>();
  const selectedStatus = statusDraft ?? status;
  const [targetDate, setTargetDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [showRelatedWork, setShowRelatedWork] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Edit mode renders no editable fields until the stored row is in state, so
  // typing or Save during the async read cannot race the hydration.
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'missing'>(
    isCreate ? 'ready' : 'loading',
  );
  // A lifecycle write owns the row until it settles. `ProjectListView` loads
  // exactly once on mount, so leaving the detail view before this commit lands
  // makes the list's single read win the race and freeze the pre-write status
  // on screen forever. The back action therefore queues behind it.
  const pendingStatusWrite = useRef<Promise<void> | null>(null);

  const [linkedTodos, setLinkedTodos] = useState<{ id: string; title: string }[]>([]);
  const [linkedHabits, setLinkedHabits] = useState<{ id: string; name: string }[]>([]);
  const [linkedGoals, setLinkedGoals] = useState<{ id: string; title: string }[]>([]);
  const [rollup, setRollup] = useState<ProjectRollup | null>(null);
  const [candidateTodos, setCandidateTodos] = useState<{ id: string; title: string }[]>([]);
  const [candidateHabits, setCandidateHabits] = useState<{ id: string; name: string }[]>([]);
  const [candidateGoals, setCandidateGoals] = useState<{ id: string; title: string }[]>([]);

  const reloadLinks = useCallback(async () => {
    if (isCreate || !projectId) return;
    const [todos, habits, goals, nextRollup] = await Promise.all([
      listTodosForProject(projectId),
      listHabitsForProject(projectId),
      listGoalsForProject(projectId),
      getProjectRollup(projectId),
    ]);
    setRollup(nextRollup);
    setLinkedTodos(todos.map((t) => ({ id: t.id, title: t.title })));
    setLinkedHabits(habits.map((h) => ({ id: h.id, name: h.name })));
    setLinkedGoals(goals.map((g) => ({ id: g.id, title: g.title })));

    const [allTodos, allHabits, allGoals] = await Promise.all([
      listTodos(),
      listHabits(),
      import('@/features/goals/goals.data').then((m) => m.listGoals()),
    ]);
    const linkedTodoIds = new Set(todos.map((t) => t.id));
    const linkedHabitIds = new Set(habits.map((h) => h.id));
    const linkedGoalIds = new Set(goals.map((g) => g.id));
    setCandidateTodos(
      allTodos
        .filter((t) => !t.completed && !t.project_id && !linkedTodoIds.has(t.id))
        .sort(compareTodosByNextUp)
        .slice(0, 20)
        .map((t) => ({ id: t.id, title: t.title })),
    );
    setCandidateHabits(
      allHabits
        .filter((h) => !h.project_id && !linkedHabitIds.has(h.id))
        .slice(0, 20)
        .map((h) => ({ id: h.id, name: h.name })),
    );
    setCandidateGoals(
      allGoals
        .filter((g) => !g.project_id && !linkedGoalIds.has(g.id))
        .slice(0, 20)
        .map((g) => ({ id: g.id, title: g.title })),
    );
  }, [isCreate, projectId]);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (isCreate || !projectId) return;
      const project = await getProject(projectId);
      if (!active) return;
      if (!project) {
        setLoadState('missing');
        return;
      }
      setName(project.name);
      setDescription(project.description ?? '');
      setColor(project.color);
      setStatus(project.status);
      setStatusDraft(undefined);
      setTargetDate(project.target_date ?? '');
      setLoadState('ready');
      await reloadLinks();
    })();
    return () => {
      active = false;
    };
  }, [projectId, isCreate, reloadLinks]);

  const handleSave = useCallback(async () => {
    setError(null);
    const input: ProjectInput = {
      name,
      description,
      color,
      status: statusDraft,
      targetDate: targetDate || null,
    };
    const validation = validateProjectInput(input);
    if (!validation.ok) {
      setError(
        validation.name ?? validation.description ?? validation.targetDate ?? 'Check the fields.',
      );
      return;
    }
    setSaving(true);
    try {
      if (isCreate) {
        await addProject(input);
      } else if (projectId) {
        await updateProject(projectId, input);
      }
      onBack();
    } catch (e) {
      setError(describePlanningWriteError(e, 'Could not save the project. Please try again.'));
    } finally {
      setSaving(false);
    }
  }, [name, description, color, statusDraft, targetDate, isCreate, projectId, onBack]);

  const handleDelete = useCallback(async () => {
    if (isCreate || !projectId) return;
    try {
      await softDeleteProject(projectId);
      onBack();
    } catch (e) {
      setDeleteError(
        describePlanningWriteError(e, 'Could not delete the project. Please try again.'),
      );
    }
  }, [isCreate, projectId, onBack]);

  if (loadState !== 'ready') {
    return (
      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <IconButton icon="arrow-back" onPress={onBack} accessibilityLabel="Back to projects" />
          <Text className="text-lg font-bold" style={{ color: tokens.text }}>
            Project
          </Text>
          <View className="w-11" />
        </View>
        <Text
          accessibilityRole={loadState === 'missing' ? 'alert' : undefined}
          className="text-sm"
          style={{ color: tokens.textMuted }}
        >
          {loadState === 'missing' ? 'This project no longer exists.' : 'Loading project…'}
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <IconButton
          icon="arrow-back"
          onPress={() => {
            // Serialise behind an in-flight lifecycle write so the list that
            // mounts on the way out reads the committed row, not a stale one.
            void (pendingStatusWrite.current ?? Promise.resolve()).then(onBack);
          }}
          accessibilityLabel="Back to projects"
        />
        <Text className="text-lg font-bold" style={{ color: tokens.text }}>
          {isCreate ? 'New Project' : 'Project'}
        </Text>
        <View className="w-11" />
      </View>

      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="Project name"
        accessibilityLabel={`Project name, up to ${PROJECT_NAME_MAX} chars`}
      />
      {!isCreate && projectId ? (
        <ProjectProgressPanel rollup={rollup} targetDate={targetDate || null} />
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Project more options"
        accessibilityState={{ expanded: showMoreOptions }}
        aria-expanded={showMoreOptions}
        className="min-h-11 self-start justify-center rounded-xl border px-3"
        style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
        onPress={() => setShowMoreOptions((open) => !open)}
      >
        <Text className="text-sm" style={{ color: tokens.text }}>
          {showMoreOptions ? 'Hide project options' : 'More options'}
        </Text>
      </Pressable>
      {showMoreOptions ? (
        <View className="gap-3">
          <TextField
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Optional"
            accessibilityLabel={`Project description, up to ${PROJECT_DESCRIPTION_MAX} chars`}
          />
          <TextField
            label="Target date (YYYY-MM-DD)"
            value={targetDate}
            onChangeText={setTargetDate}
            placeholder="Optional"
          />

          <Text className="mb-1.5 text-sm font-medium" style={{ color: tokens.textMuted }}>
            Color
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {PROJECT_COLORS.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Color ${c}`}
                className="h-9 w-9 rounded-full"
                style={{
                  backgroundColor: c,
                  borderWidth: color === c ? 3 : 0,
                  borderColor: tokens.text,
                }}
                onPress={() => setColor(c)}
              />
            ))}
          </View>

          <Text className="mb-1.5 mt-2 text-sm font-medium" style={{ color: tokens.textMuted }}>
            Status
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {PROJECT_STATUS_VALUES.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityLabel={PROJECT_STATUS_LABELS[s]}
                className="rounded-full border px-4 py-2"
                style={
                  selectedStatus === s
                    ? { backgroundColor: SECTION_COLORS.todos, borderColor: SECTION_COLORS.todos }
                    : { borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }
                }
                onPress={() => setStatusDraft(s)}
              >
                <Text
                  style={{ color: selectedStatus === s ? SECTION_ON_BRIGHT_INK : tokens.textMuted }}
                >
                  {PROJECT_STATUS_LABELS[s]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {error ? (
        <Text className="text-sm" style={{ color: tokens.dangerSolid }}>
          {error}
        </Text>
      ) : null}

      <Button
        label={isCreate ? 'Create Project' : 'Save Project'}
        onPress={handleSave}
        disabled={saving}
        color={SECTION_COLORS.todos}
      />

      {!isCreate && projectId ? (
        <ProjectLifecycleActions
          status={selectedStatus}
          onStatusChange={(next) => {
            // The confirmed action supersedes the previous status draft. An
            // unrelated save must leave the in-flight lifecycle write intact.
            setStatusDraft(undefined);
            // Persist first: a rejected transition must never leave an
            // optimistic status on screen.
            const write = (async () => {
              try {
                setStatusError(null);
                await updateProject(projectId, { status: next });
                const refreshed = await getProject(projectId);
                if (refreshed) setStatus(refreshed.status);
              } catch (e) {
                setStatusDraft((current) => current ?? statusDraft);
                setStatusError(
                  describePlanningWriteError(
                    e,
                    'Could not update the project status. Please try again.',
                  ),
                );
              }
            })();
            pendingStatusWrite.current = write;
            void write.finally(() => {
              if (pendingStatusWrite.current === write) pendingStatusWrite.current = null;
            });
            return write;
          }}
        />
      ) : null}
      {statusError ? (
        <Text className="text-sm" style={{ color: tokens.dangerText }}>
          {statusError}
        </Text>
      ) : null}

      {!isCreate && projectId ? (
        <AssociationSection
          title="Next up"
          linked={linkedTodos}
          candidates={candidateTodos}
          labelOf={(i) => i.title ?? ''}
          onLink={(id) => setTodoProjectGoal(id, { projectId })}
          onUnlink={(id) => setTodoProjectGoal(id, { projectId: null })}
          onChanged={reloadLinks}
        />
      ) : null}

      {!isCreate && projectId ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Manage project associations"
          accessibilityState={{ expanded: showRelatedWork }}
          aria-expanded={showRelatedWork}
          className="min-h-11 self-start justify-center rounded-xl border px-3"
          style={{ borderColor: tokens.border, backgroundColor: tokens.surface }}
          onPress={() => setShowRelatedWork((open) => !open)}
        >
          <Text className="text-sm" style={{ color: tokens.text }}>
            Related habits & goals ({linkedHabits.length + linkedGoals.length}){' '}
            {showRelatedWork ? '−' : '+'}
          </Text>
        </Pressable>
      ) : null}
      {showRelatedWork ? (
        <>
          {!isCreate && projectId ? (
            <AssociationSection
              title="Linked Habits"
              linked={linkedHabits}
              candidates={candidateHabits}
              labelOf={(i) => i.name ?? ''}
              onLink={(id) => setHabitProjectGoal(id, { projectId })}
              onUnlink={(id) => setHabitProjectGoal(id, { projectId: null })}
              onChanged={reloadLinks}
            />
          ) : null}

          {!isCreate && projectId ? (
            <AssociationSection
              title="Linked Goals"
              linked={linkedGoals}
              candidates={candidateGoals}
              labelOf={(i) => i.title ?? ''}
              onLink={(id) => updateGoal(id, { projectId })}
              onUnlink={(id) => updateGoal(id, { projectId: null })}
              onChanged={reloadLinks}
            />
          ) : null}
        </>
      ) : null}

      {!isCreate && projectId ? (
        <>
          {deleteError ? (
            <Text className="text-sm" style={{ color: tokens.dangerText }}>
              {deleteError}
            </Text>
          ) : null}
          <Button
            label="Delete Project"
            variant="danger"
            onPress={handleDelete}
            disabled={saving}
          />
        </>
      ) : null}
    </View>
  );
}

type Item = { id: string; title?: string; name?: string };

function AssociationSection({
  title,
  linked,
  candidates,
  labelOf,
  onLink,
  onUnlink,
  onChanged,
}: {
  title: string;
  linked: Item[];
  candidates: Item[];
  labelOf: (item: Item) => string;
  onLink: (id: string) => void | Promise<void>;
  onUnlink: (id: string) => void | Promise<void>;
  onChanged: () => void | Promise<void>;
}) {
  const { tokens } = useAppTheme();
  // Tier-2 honesty: a rejected association write used to be swallowed by an
  // empty `catch` (the refresh simply left the row where it was), so the tap
  // looked like it silently did nothing. Persist first, then refresh, and
  // report the failure next to the control that caused it.
  const [linkError, setLinkError] = useState<string | null>(null);

  const runAssociationWrite = async (write: () => void | Promise<void>): Promise<void> => {
    setLinkError(null);
    try {
      await write();
    } catch (e) {
      setLinkError(describePlanningWriteError(e, 'Could not update that link. Please try again.'));
    } finally {
      try {
        await onChanged();
      } catch {
        // A refresh that fails after the write settled only leaves the list
        // stale; the write's own outcome above is what the user is told.
      }
    }
  };

  if (linked.length === 0 && candidates.length === 0 && !linkError) return null;
  return (
    <View className="mt-2">
      <Text className="mb-2 text-sm font-semibold" style={{ color: tokens.text }}>
        {title}
      </Text>
      {linkError ? (
        <Text
          accessibilityRole="alert"
          className="mb-2 text-sm"
          style={{ color: tokens.dangerText }}
        >
          {linkError}
        </Text>
      ) : null}
      {linked.map((item) => (
        <View
          key={item.id}
          className="mb-2 flex-row items-center justify-between rounded-xl border p-2"
          style={{ borderColor: tokens.border }}
        >
          <Text className="flex-1 text-sm" style={{ color: tokens.text }} numberOfLines={1}>
            {labelOf(item)}
          </Text>
          <IconButton
            icon="link-off"
            onPress={() => void runAssociationWrite(() => onUnlink(item.id))}
            accessibilityLabel={`Unlink ${labelOf(item)}`}
          />
        </View>
      ))}
      {candidates.map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          className="mb-2 flex-row items-center gap-2 rounded-xl border p-2"
          style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
          onPress={() => void runAssociationWrite(() => onLink(item.id))}
        >
          <Text style={{ fontSize: 18 }}>•</Text>
          <Text className="flex-1 text-sm" style={{ color: tokens.textMuted }} numberOfLines={1}>
            {labelOf(item)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function ProjectProgressPanel({
  rollup,
  targetDate,
}: {
  rollup: ProjectRollup | null;
  targetDate: string | null;
}) {
  const { tokens } = useAppTheme();
  const progress = rollup
    ? computeProjectProgress({
        todos: rollup.todos,
        goals: rollup.goals,
        habits: rollup.habits,
      })
    : null;
  const countdown = computeTargetDateCountdown(targetDate, toDateKey(new Date()));

  if (!progress) return null;

  return (
    <View
      className="mt-2 rounded-2xl border p-3"
      style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
      accessibilityLabel={`Project progress ${progress.percent} percent`}
    >
      <View className="flex-row items-center justify-between">
        <Text className="text-sm font-semibold" style={{ color: tokens.text }}>
          Progress
        </Text>
        <Text className="text-sm font-bold" style={{ color: tokens.text }}>
          {progress.percent}%
        </Text>
      </View>
      <View
        className="mt-2 h-3 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: tokens.surface }}
      >
        <View
          className="h-3 rounded-full"
          style={{ width: `${progress.percent}%`, backgroundColor: SECTION_COLORS.todos }}
        />
      </View>

      <Text className="mt-2 text-xs" style={{ color: tokens.textMuted }}>
        {rollup?.todos.total
          ? `${rollup.todos.done}/${rollup.todos.total} tasks done`
          : 'No linked tasks'}
        {rollup && rollup.goals.count > 0
          ? ` · goals avg ${Math.round(rollup.goals.averageProgressPercent)}%`
          : ''}
        {rollup && rollup.habits.habitCount > 0
          ? ` · ${rollup.habits.recentCompletions} habit check-ins in ${rollup.habits.windowDays}d`
          : ''}
      </Text>

      {countdown ? (
        <Text
          className="mt-1 text-xs font-medium"
          style={{ color: countdown.isOverdue ? tokens.dangerSolid : tokens.textMuted }}
        >
          Target: {countdown.label} ({countdown.targetDate})
        </Text>
      ) : null}
    </View>
  );
}

const LIFECYCLE_ACTIONS: { status: ProjectStatus; label: string }[] = [
  { status: 'completed', label: 'Complete' },
  { status: 'paused', label: 'Pause' },
  { status: 'archived', label: 'Archive' },
];

function ProjectLifecycleActions({
  status,
  onStatusChange,
}: {
  status: ProjectStatus;
  onStatusChange: (next: ProjectStatus) => Promise<void>;
}) {
  const { tokens } = useAppTheme();
  const [confirming, setConfirming] = useState<ProjectStatus | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'archived') return null;

  return (
    <View className="mt-1">
      {!confirming ? (
        <View className="flex-row flex-wrap gap-2">
          {LIFECYCLE_ACTIONS.filter((a) => a.status !== status).map((action) => (
            <Pressable
              key={action.status}
              accessibilityRole="button"
              accessibilityLabel={`${action.label} project`}
              className="rounded-full border px-4 py-2"
              style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
              onPress={() => setConfirming(action.status)}
            >
              <Text style={{ color: tokens.textMuted }}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <View
          className="rounded-xl border p-3"
          style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
        >
          <Text className="text-sm" style={{ color: tokens.text }}>
            {confirming === 'completed'
              ? 'Mark this project as completed?'
              : confirming === 'paused'
                ? 'Pause this project? You can resume it later.'
                : 'Archive this project? It stays in your data but leaves active lists.'}
          </Text>
          <View className="mt-2 flex-row gap-2">
            <Button
              label="Confirm"
              color={SECTION_COLORS.todos}
              disabled={busy}
              onPress={async () => {
                setBusy(true);
                try {
                  await onStatusChange(confirming);
                } finally {
                  setBusy(false);
                  setConfirming(null);
                }
              }}
            />
            <Button
              label="Cancel"
              variant="ghost"
              disabled={busy}
              onPress={() => setConfirming(null)}
            />
          </View>
        </View>
      )}
    </View>
  );
}
