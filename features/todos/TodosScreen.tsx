import { useCallback, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, SectionList, useWindowDimensions, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import DraggableFlatList, {
  type RenderItemParams,
  ScaleDecorator,
} from 'react-native-draggable-flatlist';
import { Text } from '@/core/ui/Text';
import { Modal } from '@/core/ui/Modal';
import { Card } from '@/core/ui/Card';
import { LinkedActionsEditorSection } from '@/core/linked-actions/LinkedActionsEditorSection';
import { buildLinkedActionEditorRowsFromRules } from '@/core/linked-actions/linkedActionsEditor.adapter';
import { TODO_LINKED_ACTIONS_EDITOR_CONFIG } from '@/core/linked-actions/linkedActionsEditor.config';
import { createSaveLinkedActionRuleInputFromEditorRow } from '@/core/linked-actions/linkedActionsEditor.model';
import { createLinkedActionsNotice } from '@/core/linked-actions/linkedActionsNotice';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import type {
  LinkedActionEditorRowDraft,
  LinkedActionEditorSourceOption,
} from '@/core/linked-actions/linkedActionsEditor.types';
import type { SaveLinkedActionRuleForSourceInput } from '@/core/linked-actions/linkedActions.types';
import { EmptyStateCard } from '@/core/ui/EmptyStateCard';
import { IconButton } from '@/core/ui/IconButton';
import { PageHeader } from '@/core/ui/PageHeader';
import { HeroPanel, TwoColumnGrid, WorkspacePage } from '@/core/ui/layout';
import { TodoEmptyStateScroll } from './TodoEmptyStateScroll';
import { TextField } from '@/core/ui/TextField';
import { Button } from '@/core/ui/Button';
import { PillChip } from '@/core/ui/PillChip';
import { ModuleArt } from '@/core/ui/artwork';
import { useConfirmationDialog } from '@/core/ui/useConfirmationDialog';
import { useAppTheme } from '@/core/providers/themeContext';
import { useMotionDuration, useReducedMotion } from '@/core/theme/motion';
import { radius, size, spacing } from '@/core/theme/designTokens';
import { useDayRolloverGeneration } from '@/core/providers/dayRolloverContext';
import { MODULE_TILES, SECTION_COLORS } from '@/constants/sectionColors';
import { toDateKey } from '@/lib/time';
import { useActiveForegroundRefresh } from '@/lib/useForegroundRefresh';
import { useSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import { useGuardedAsyncRefresh } from '@/lib/useGuardedAsyncRefresh';
import { validateTodo } from '@/lib/validation';
import { ValidationError } from '@/core/ui/ValidationError';
import { useInAppNotices } from '@/core/providers/inAppNoticeContext';
import { useGamification } from '@/features/gamification/gamificationContext';
import type { Todo, TodoPriority } from './types';
import { TodoItem } from './TodoItem';
import { TodoQuickCapture } from './TodoQuickCapture';
import { TodoListToolbar } from './TodoListToolbar';
import { TodoBulkBar } from './TodoBulkBar';
import { TodoAsideRail, type PriorityBreakdownRow } from './TodoAsideRail';
import {
  applyTodoListQuery,
  dedupeActiveDailyRecurringTodos,
  findMissingRecurrenceIds,
  getTodayDateKey,
  groupTodosByDueWindow,
  shouldAwardTodoFastPath,
  type TodoListFilters,
  type TodoSortMode,
} from './todos.domain';
import { createSubmitGuard } from '@/lib/submitGuard';
import {
  addTodo,
  bulkRemoveTodos,
  bulkSetTodoCompletion,
  bulkUpdateTodoPriority,
  createRecurringInstances,
  getRecurringTodosByIds,
  listTodoLinkedActionRules,
  listAllActiveTodosForRecurrence,
  listTodos,
  removeTodo,
  addTodoWithLinkedActionRules,
  updateTodoWithLinkedActionRules,
  stopRecurringSeries,
  toggleTodo,
  updateRecurringSeriesTemplate,
  updateTodo,
  updateTodoOrder,
} from '@/features/todos/todos.data';
import type { BulkTodoOutcome } from '@/features/todos/todos.data';

const COLOR = SECTION_COLORS.todos;
const TODO_TILE = MODULE_TILES.todos;
const TODO_LINKED_ACTION_SOURCE_KEY = 'todo-linked-actions-source';
const TWO_COLUMN_BREAKPOINT = 960;

export function TodosScreen({ isActive }: { isActive: boolean }) {
  const { width, height } = useWindowDimensions();
  const isWide = width >= TWO_COLUMN_BREAKPOINT;
  const isShortViewport = !isWide && height < 700;
  const { tokens, sectionAccents } = useAppTheme();
  const dayGeneration = useDayRolloverGeneration();
  const { begin: beginRefresh } = useGuardedAsyncRefresh();
  const colorText = sectionAccents.todos.text;
  const todosAccent = sectionAccents.todos.fill;
  const { showNotice } = useInAppNotices();
  const { claimAction, recordAction } = useGamification();
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const reducedMotion = useReducedMotion();
  const settleDuration = useMotionDuration('feedback');
  const [title, setTitle] = useState('');
  const [quickDraft, setQuickDraft] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [editRecurrenceScope, setEditRecurrenceScope] = useState<'instance' | 'series'>('instance');
  const [items, setItems] = useState<Todo[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [todoError, setTodoError] = useState<string | null>(null);
  const [linkedActionRows, setLinkedActionRows] = useState<LinkedActionEditorRowDraft[]>([]);
  const [linkedActionsError, setLinkedActionsError] = useState<string | null>(null);
  const [linkedActionsLoading, setLinkedActionsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<TodoListFilters>({ priority: 'all', dueWindow: 'all' });
  const [sortMode, setSortMode] = useState<TodoSortMode>('manual');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [settlingIds, setSettlingIds] = useState<string[]>([]);
  const submitGuardRef = useRef(createSubmitGuard());
  const lastRecurrenceExpansionDateKeyRef = useRef<string | null>(null);
  const editLoadSeqRef = useRef(0);

  const setItemsIfChanged = useCallback((nextItems: Todo[]) => {
    setItems((currentItems) => {
      if (
        currentItems.length === nextItems.length &&
        currentItems.every((current, index) => {
          const next = nextItems[index];
          return (
            current.id === next.id &&
            current.updated_at === next.updated_at &&
            current.completed === next.completed &&
            current.sort_order === next.sort_order &&
            current.due_date === next.due_date &&
            current.deleted_at === next.deleted_at
          );
        })
      ) {
        return currentItems;
      }
      return nextItems;
    });
  }, []);

  const pendingTasks = useMemo(
    () => [
      ...items.filter((t) => t.completed === 0),
      ...items.filter((t) => t.completed === 1 && settlingIds.includes(t.id)),
    ],
    [items, settlingIds],
  );
  const todayKey = getTodayDateKey();
  const queryActive =
    search.trim().length > 0 ||
    (filters.priority !== undefined && filters.priority !== 'all') ||
    (filters.dueWindow !== undefined && filters.dueWindow !== 'all') ||
    filters.projectId !== undefined ||
    filters.goalId !== undefined ||
    sortMode !== 'manual';
  const visiblePending = useMemo(
    () => applyTodoListQuery(pendingTasks, { search, ...filters, sort: sortMode, todayKey }),
    [pendingTasks, search, filters, sortMode, todayKey],
  );
  const dueGroups = useMemo(
    () => groupTodosByDueWindow(visiblePending, todayKey),
    [visiblePending, todayKey],
  );
  const completedTasks = useMemo(() => items.filter((t) => t.completed === 1), [items]);
  const visibleCompleted = useMemo(
    () =>
      applyTodoListQuery(
        completedTasks.filter((todo) => !settlingIds.includes(todo.id)),
        { search, ...filters, dueWindow: 'all', sort: sortMode, todayKey },
      ),
    [completedTasks, settlingIds, search, filters, sortMode, todayKey],
  );

  const listSections = useMemo(() => {
    if (showCompleted && !selectionMode) {
      return visibleCompleted.length > 0
        ? [{ key: 'completed', title: 'Completed', data: visibleCompleted }]
        : [];
    }
    if (selectionMode || queryActive) {
      return (
        [
          ['overdue', 'Overdue'],
          ['today', 'Today'],
          ['upcoming', 'Upcoming'],
          ['noDue', 'No date'],
        ] as const
      )
        .map(([key, title]) => ({ key, title, data: dueGroups[key] }))
        .filter((section) => section.data.length > 0);
    }
    return [
      { key: 'pending', title: null, data: visiblePending },
      {
        key: 'completed',
        title: 'Completed',
        data: completedTasks.filter((todo) => !settlingIds.includes(todo.id)),
      },
    ];
  }, [
    showCompleted,
    selectionMode,
    visibleCompleted,
    queryActive,
    dueGroups,
    visiblePending,
    completedTasks,
    settlingIds,
  ]);

  const hasCompleted = useMemo(() => completedTasks.length > 0, [completedTasks]);
  const editingTodo = useMemo(
    () => (editingId ? (items.find((item) => item.id === editingId) ?? null) : null),
    [editingId, items],
  );
  const isRecurringLinkedActionSource = editingTodo?.recurrence === 'daily' || isRecurring;

  const dedupedOpenCount = useMemo(
    () => dedupeActiveDailyRecurringTodos(pendingTasks).length,
    [pendingTasks],
  );
  const doneCount = completedTasks.length;
  const totalCount = dedupedOpenCount + doneCount;
  const completionFraction = totalCount > 0 ? doneCount / totalCount : 0;

  const overdueTasksCount = useMemo(
    () => pendingTasks.filter((todo) => todo.due_date && todo.due_date < todayKey).length,
    [pendingTasks, todayKey],
  );
  const dueTodayCount = useMemo(
    () => pendingTasks.filter((todo) => todo.due_date === todayKey).length,
    [pendingTasks, todayKey],
  );

  const priorityBreakdown = useMemo<PriorityBreakdownRow[]>(() => {
    const dedupedItems = dedupeActiveDailyRecurringTodos(items);
    const priorities: { priority: TodoPriority; label: string }[] = [
      { priority: 'urgent', label: 'Urgent' },
      { priority: 'normal', label: 'Normal' },
      { priority: 'low', label: 'Low' },
    ];
    return priorities.map(({ priority: prio, label }) => {
      const matching = dedupedItems.filter((todo) => todo.priority === prio);
      return {
        priority: prio,
        label,
        total: matching.length,
        completed: matching.filter((todo) => todo.completed === 1).length,
      };
    });
  }, [items]);

  const refresh = useCallback(() => listTodos().then(setItemsIfChanged), [setItemsIfChanged]);

  const loadTodosOnFocus = useCallback(async () => {
    const isCurrent = beginRefresh();
    const currentTodayKey = getTodayDateKey();
    if (lastRecurrenceExpansionDateKeyRef.current !== currentTodayKey) {
      const allTodos = await listAllActiveTodosForRecurrence();
      const missingIds = findMissingRecurrenceIds(allTodos, currentTodayKey);

      if (missingIds.length > 0) {
        const templates = await getRecurringTodosByIds(missingIds);
        await createRecurringInstances(
          templates.flatMap((template) => {
            const recurrenceId = template.recurrence_id;
            if (!recurrenceId) return [];
            return [
              {
                title: template.title,
                notes: template.notes,
                priority: template.priority,
                recurrenceId,
                dueDate: currentTodayKey,
              },
            ];
          }),
        );
      }
      lastRecurrenceExpansionDateKeyRef.current = currentTodayKey;
    }
    const list = await listTodos();
    if (!isCurrent()) return;
    setItemsIfChanged(list);
  }, [beginRefresh, setItemsIfChanged]);

  useActiveForegroundRefresh(isActive, loadTodosOnFocus, dayGeneration);
  useSectionRefresh('todos', loadTodosOnFocus, isActive);

  const resetForm = useCallback(() => {
    editLoadSeqRef.current += 1;
    setTitle('');
    setNotes('');
    setDueDate(null);
    setPriority('normal');
    setIsRecurring(false);
    setEditRecurrenceScope('instance');
    setEditingId(null);
    setShowDatePicker(false);
    setTodoError(null);
    setLinkedActionRows([]);
    setLinkedActionsError(null);
    setLinkedActionsLoading(false);
  }, []);

  const closeModal = useCallback(() => {
    if (isSubmitting) return;
    setModalVisible(false);
    resetForm();
  }, [isSubmitting, resetForm]);

  const openNewTodoModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const onSave = async () => {
    if (!submitGuardRef.current.tryStart()) return;
    setIsSubmitting(true);

    try {
      const err = validateTodo(title, notes, dueDate);
      if (err) {
        setTodoError(err);
        return;
      }
      setTodoError(null);
      setLinkedActionsError(null);

      let linkedActionRules: SaveLinkedActionRuleForSourceInput[] = [];
      if (!isRecurringLinkedActionSource) {
        try {
          linkedActionRules = linkedActionRows.map(createSaveLinkedActionRuleInputFromEditorRow);
        } catch (error) {
          setLinkedActionsError(
            error instanceof Error
              ? error.message
              : 'Finish or remove incomplete linked actions before saving this task.',
          );
          return;
        }
      }

      if (editingId) {
        const editFields = {
          title: title.trim(),
          notes: notes.trim(),
          dueDate: dueDate ?? null,
          priority,
          ...(isRecurring && editingTodo?.recurrence !== 'daily'
            ? { recurrence: 'daily' as const }
            : {}),
        };
        const preserveCompletedHistory =
          editRecurrenceScope === 'series' && editingTodo?.completed === 1;
        if (!preserveCompletedHistory) {
          if (isRecurringLinkedActionSource) {
            await updateTodo(editingId, editFields);
          } else {
            await updateTodoWithLinkedActionRules(editingId, editFields, linkedActionRules);
          }
        }
        if (editRecurrenceScope === 'series' && editingTodo?.recurrence_id) {
          try {
            await updateRecurringSeriesTemplate(editingTodo.recurrence_id, {
              title: title.trim(),
              notes: notes.trim() || null,
              priority,
            });
          } catch {
            setTodoError(
              preserveCompletedHistory
                ? 'The recurring series update failed. Save again to retry.'
                : 'This task was saved, but the recurring series update failed. Save again to retry the series.',
            );
            void refresh();
            return;
          }
        }
      } else {
        const payload: {
          title: string;
          notes?: string;
          dueDate: string | null;
          priority: typeof priority;
          recurrence: 'daily' | null;
        } = {
          title: title.trim(),
          notes: notes.trim() || undefined,
          dueDate: dueDate ?? null,
          priority,
          recurrence: isRecurring ? 'daily' : null,
        };
        if (isRecurringLinkedActionSource) {
          await addTodo(payload);
        } else {
          await addTodoWithLinkedActionRules({ ...payload, rules: linkedActionRules });
        }
      }
      setModalVisible(false);
      resetForm();
      void refresh();
    } catch (error) {
      setTodoError(error instanceof Error ? error.message : 'Could not save the task.');
    } finally {
      submitGuardRef.current.finish();
      setIsSubmitting(false);
    }
  };

  const startEdit = useCallback(async (todo: Todo) => {
    setEditingId(todo.id);
    setTitle(todo.title);
    setNotes(todo.notes ?? '');
    setDueDate(todo.due_date);
    setPriority(todo.priority);
    setTodoError(null);
    setLinkedActionsError(null);
    setLinkedActionRows([]);
    setLinkedActionsLoading(todo.recurrence !== 'daily');
    setModalVisible(true);

    if (todo.recurrence === 'daily') {
      setLinkedActionsLoading(false);
      return;
    }

    editLoadSeqRef.current += 1;
    const loadSeq = editLoadSeqRef.current;
    try {
      const rules = await listTodoLinkedActionRules(todo.id);
      const rows = await buildLinkedActionEditorRowsFromRules(rules);
      if (editLoadSeqRef.current !== loadSeq) return;
      setLinkedActionRows(rows);
    } catch (error) {
      if (editLoadSeqRef.current !== loadSeq) return;
      setLinkedActionsError(
        error instanceof Error ? error.message : 'Could not load linked actions for this task.',
      );
    } finally {
      if (editLoadSeqRef.current === loadSeq) {
        setLinkedActionsLoading(false);
      }
    }
  }, []);

  const handleToggleTodo = useCallback(
    async (todo: Todo) => {
      const actionDateKey = toDateKey();
      const releaseRewardClaim = claimAction('todo', todo.id);
      let result: Awaited<ReturnType<typeof toggleTodo>>;
      try {
        try {
          result = await toggleTodo(todo);
        } catch (error) {
          showNotice(
            createLinkedActionsNotice({
              message:
                error instanceof Error && error.message
                  ? error.message
                  : 'That task could not be updated. Try again.',
              reason: 'todo_toggle_failed',
              source: { feature: 'todos', entityType: 'todo' },
              target: { feature: 'todos', entityType: 'todo' },
            }),
          );
          return;
        }
        if (result.noop) {
          showNotice(
            createLinkedActionsNotice({
              message: 'That task is no longer available.',
              reason: 'todo_toggle_noop',
              source: { feature: 'todos', entityType: 'todo' },
              target: { feature: 'todos', entityType: 'todo' },
            }),
          );
          void refresh();
          return;
        }
        for (const notice of result.linkedActions.notices) {
          showNotice(notice);
        }
        if (shouldAwardTodoFastPath(result.completed, actionDateKey, toDateKey()))
          recordAction('todo', todo.id);
      } finally {
        releaseRewardClaim();
      }
      if (todo.completed === 0 && !reducedMotion) {
        setSettlingIds((prev) => (prev.includes(todo.id) ? prev : [...prev, todo.id]));
        try {
          await refresh();
          await new Promise((resolve) => setTimeout(resolve, settleDuration));
        } catch {
          // Focus refresh recovers if list reload fails after write.
        } finally {
          setSettlingIds((prev) => prev.filter((id) => id !== todo.id));
        }
        return;
      }
      void refresh();
    },
    [claimAction, recordAction, refresh, reducedMotion, settleDuration, showNotice],
  );

  const requestDeleteTodo = useCallback(
    async (todo: Todo) => {
      const confirmed = await confirm({
        title: 'Delete task',
        message: `Delete "${todo.title}"?`,
        confirmLabel: 'Delete',
        confirmVariant: 'danger',
      });
      if (!confirmed) return;
      try {
        await removeTodo(todo.id);
      } catch (error) {
        showNotice(
          createLinkedActionsNotice({
            message:
              error instanceof Error && error.message
                ? error.message
                : 'Could not delete that task. Try again.',
            reason: 'todo_delete_failed',
            source: { feature: 'todos', entityType: 'todo' },
            target: { feature: 'todos', entityType: 'todo' },
          }),
        );
        return;
      }
      void refresh();
    },
    [confirm, refresh, showNotice],
  );

  const handleDeleteFromEditor = useCallback(async () => {
    const target = editingTodo;
    if (!target) return;
    const confirmed = await confirm({
      title: 'Delete task',
      message: `Delete "${target.title}"?`,
      confirmLabel: 'Delete',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;
    try {
      await removeTodo(target.id);
    } catch (error) {
      showNotice(
        createLinkedActionsNotice({
          message:
            error instanceof Error && error.message
              ? error.message
              : 'Could not delete that task. Try again.',
          reason: 'todo_delete_failed',
          source: { feature: 'todos', entityType: 'todo' },
          target: { feature: 'todos', entityType: 'todo' },
        }),
      );
      return;
    }
    closeModal();
    void refresh();
  }, [editingTodo, confirm, closeModal, refresh, showNotice]);

  const requestStopRecurring = useCallback(() => {
    const target = editingTodo;
    const recurrenceId = target?.recurrence_id;
    if (!target || !recurrenceId) return;
    closeModal();
    void (async () => {
      const confirmed = await confirm({
        title: 'Stop repeating',
        message: `"${target.title}" will stop creating new daily copies. Completed history and any copy already due today stay in place.`,
        confirmLabel: 'Stop repeating',
      });
      if (!confirmed) return;
      try {
        await stopRecurringSeries(recurrenceId);
      } catch (error) {
        showNotice(
          createLinkedActionsNotice({
            message:
              error instanceof Error && error.message
                ? error.message
                : 'Could not stop that repeating task. Try again.',
            reason: 'todo_stop_recurring_failed',
            source: { feature: 'todos', entityType: 'todo' },
            target: { feature: 'todos', entityType: 'todo' },
          }),
        );
        return;
      }
      void refresh();
    })();
  }, [editingTodo, confirm, closeModal, refresh, showNotice]);

  const handleQuickAdd = useCallback(
    async (quickTitle: string) => {
      const validationError = validateTodo(quickTitle, '', null);
      if (validationError) {
        throw new Error(validationError);
      }
      await addTodo({ title: quickTitle });
      void refresh();
    },
    [refresh],
  );

  const handleQuickAddPersistError = useCallback(
    (error: unknown) => {
      showNotice(
        createLinkedActionsNotice({
          message: getSaveFailureMessage(error, 'Could not add the task. Try again.'),
          reason: 'quick_add_save_failed',
          source: { feature: 'todos', entityType: 'todo' },
          target: { feature: 'todos', entityType: 'todo' },
        }),
      );
    },
    [showNotice],
  );

  const todoKeyExtractor = useCallback((item: Todo) => item.id, []);

  const toggleSelected = useCallback((id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }, []);

  const exitSelectionMode = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds([]);
  }, []);

  type BulkActionVerb = 'Completed' | 'Deleted' | 'Updated';

  const runBulkAction = useCallback(
    async (action: () => Promise<BulkTodoOutcome>, appliedVerb: BulkActionVerb) => {
      try {
        const outcome = await action();
        if (outcome.skipped > 0) {
          const total = outcome.changed + outcome.skipped;
          showNotice(
            createLinkedActionsNotice({
              message: `${appliedVerb} ${outcome.changed} of ${total} selected ${
                total === 1 ? 'task' : 'tasks'
              }; ${outcome.skipped} skipped.`,
              reason: 'bulk_action_partial',
              source: { feature: 'todos', entityType: 'todo' },
              target: { feature: 'todos', entityType: 'todo' },
            }),
          );
        }
      } catch (error) {
        showNotice(
          createLinkedActionsNotice({
            message:
              error instanceof Error ? error.message : 'Bulk action failed. Please try again.',
            reason: 'bulk_action_failed',
            source: { feature: 'todos', entityType: 'todo' },
            target: { feature: 'todos', entityType: 'todo' },
          }),
        );
      } finally {
        exitSelectionMode();
        void refresh();
      }
    },
    [exitSelectionMode, refresh, showNotice],
  );

  const handleBulkComplete = useCallback(
    () => runBulkAction(() => bulkSetTodoCompletion(selectedIds, 1), 'Completed'),
    [runBulkAction, selectedIds],
  );
  const handleBulkDelete = useCallback(async () => {
    const confirmed = await confirm({
      title: 'Delete tasks',
      message: `Delete ${selectedIds.length} selected ${
        selectedIds.length === 1 ? 'task' : 'tasks'
      }?`,
      confirmLabel: 'Delete',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;
    await runBulkAction(() => bulkRemoveTodos(selectedIds), 'Deleted');
  }, [confirm, runBulkAction, selectedIds]);
  const handleBulkPriority = useCallback(
    (prio: TodoPriority) =>
      runBulkAction(() => bulkUpdateTodoPriority(selectedIds, prio), 'Updated'),
    [runBulkAction, selectedIds],
  );

  const allSelected =
    visiblePending.length > 0 && visiblePending.every((todo) => selectedIds.includes(todo.id));
  const toggleSelectAll = useCallback(() => {
    setSelectedIds((current) =>
      visiblePending.every((todo) => current.includes(todo.id))
        ? []
        : visiblePending.map((todo) => todo.id),
    );
  }, [visiblePending]);

  const renderSelectableRow = useCallback(
    (todo: Todo) => {
      const selected = selectedIds.includes(todo.id);
      return (
        <Pressable
          key={todo.id}
          onPress={() => toggleSelected(todo.id)}
          accessibilityRole="checkbox"
          accessibilityLabel={`${selected ? 'Deselect' : 'Select'} ${todo.title}`}
          accessibilityState={{ checked: selected }}
          aria-checked={selected}
          style={{
            minHeight: 48,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 3,
            paddingLeft: 2,
            paddingRight: 2,
            borderBottomWidth: 1,
            borderBottomColor: tokens.border,
            backgroundColor: selected ? sectionAccents.todos.tint : 'transparent',
          }}
        >
          <View
            style={{
              width: 24,
              height: 24,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 12,
              borderWidth: 2,
              borderColor: selected ? todosAccent : tokens.borderStrong,
              backgroundColor: selected ? todosAccent : 'transparent',
            }}
          >
            {selected ? <MaterialIcons name="check" size={16} color={TODO_TILE.ink} /> : null}
          </View>
          <Text variant="bodyMd" className="min-w-0 flex-1" style={{ color: tokens.text }}>
            {todo.title}
          </Text>
        </Pressable>
      );
    },
    [
      selectedIds,
      sectionAccents.todos.tint,
      todosAccent,
      tokens.border,
      tokens.borderStrong,
      tokens.text,
      toggleSelected,
    ],
  );

  const canReorderManually =
    !selectionMode &&
    !queryActive &&
    !showCompleted &&
    visiblePending.length === pendingTasks.length;
  const pendingIdSet = useMemo(() => new Set(pendingTasks.map((t) => t.id)), [pendingTasks]);
  const handleDragBegin = useCallback(() => {}, []);
  const handleDragEnd = useCallback(
    async ({ data }: { data: Todo[] }) => {
      const isFullPendingList =
        data.length === pendingTasks.length &&
        new Set(data.map((item) => item.id)).size === pendingTasks.length &&
        data.every((item) => pendingIdSet.has(item.id));
      if (!canReorderManually || !isFullPendingList) return;
      setItems((prev) =>
        prev.map((item) => {
          const newIndex = data.findIndex((d) => d.id === item.id);
          return newIndex !== -1 ? { ...item, sort_order: newIndex + 1 } : item;
        }),
      );
      try {
        await updateTodoOrder(data.map((d) => d.id));
      } catch (error) {
        showNotice(
          createLinkedActionsNotice({
            message: error instanceof Error ? error.message : 'Could not save the new task order.',
            reason: 'reorder_failed',
            source: { feature: 'todos', entityType: 'todo' },
            target: { feature: 'todos', entityType: 'todo' },
          }),
        );
      }
      void refresh();
    },
    [canReorderManually, pendingIdSet, pendingTasks, refresh, showNotice],
  );

  const renderTodoItem = useCallback(
    ({ item, drag, isActive: itemActive }: RenderItemParams<Todo>) => (
      <ScaleDecorator>
        <TodoItem
          todo={item}
          onLongPress={canReorderManually ? drag : () => {}}
          isActive={itemActive}
          onToggle={() => handleToggleTodo(item)}
          onDelete={() => void requestDeleteTodo(item)}
          onEdit={() => {
            void startEdit(item);
          }}
        />
      </ScaleDecorator>
    ),
    [canReorderManually, handleToggleTodo, requestDeleteTodo, startEdit],
  );

  const renderGroupedTodoItem = ({ item }: { item: Todo }) =>
    selectionMode ? (
      renderSelectableRow(item)
    ) : (
      <TodoItem
        todo={item}
        onLongPress={() => {}}
        isActive={false}
        onToggle={() => handleToggleTodo(item)}
        onDelete={() => void requestDeleteTodo(item)}
        onEdit={() => void startEdit(item)}
      />
    );

  const groupedExtraData = useMemo(() => ({ selectedIds, todayKey }), [selectedIds, todayKey]);

  const handleSelectAsidePriority = useCallback((nextPriority: TodoPriority | 'all') => {
    setShowCompleted(false);
    setFilters((prev) => ({ ...prev, priority: nextPriority }));
  }, []);

  const asideRail = (
    <TodoAsideRail
      totalCount={totalCount}
      openCount={dedupedOpenCount}
      doneCount={doneCount}
      overdueCount={overdueTasksCount}
      dueTodayCount={dueTodayCount}
      breakdown={priorityBreakdown}
      activePriority={filters.priority ?? 'all'}
      onSelectPriority={handleSelectAsidePriority}
    />
  );

  const completedDisclosure =
    hasCompleted || !isWide ? (
      <View style={{ gap: spacing.md, paddingTop: spacing.sm }}>
        {hasCompleted ? (
          <View className="flex-row py-1">
            <PillChip
              label={showCompleted ? 'Hide completed' : 'Show completed'}
              accessibilityLabel={`${showCompleted ? 'Hide' : 'Show'} completed tasks`}
              active={showCompleted}
              color={todosAccent}
              onPress={() => setShowCompleted((value) => !value)}
            />
          </View>
        ) : null}
        {!isWide ? asideRail : null}
      </View>
    ) : null;

  const todoLinkedActionSource: LinkedActionEditorSourceOption = {
    key: TODO_LINKED_ACTION_SOURCE_KEY,
    feature: 'todos',
    entityType: 'todo',
    entityId: editingId ?? 'draft-todo',
    label: title.trim() || 'This task',
    description: 'Rules below run when this task is completed.',
  };

  const totallyEmpty = items.length === 0;
  const noPendingTasksCard = (
    <EmptyStateCard
      accentColor={todosAccent}
      className="mb-0"
      title="No pending tasks"
      description="Nothing on your plate. Enjoy it!"
      illustration={<ModuleArt kind="todo" size={88} />}
    >
      <Button label="Add your first task" icon="add" onPress={openNewTodoModal} />
    </EmptyStateCard>
  );

  const primaryColumn = (
    <View style={{ flex: 1, minHeight: 0, gap: spacing.lg }}>
      <HeroPanel
        backgroundColor={TODO_TILE.tile}
        inkColor={TODO_TILE.ink}
        eyebrow="ON YOUR LIST"
        stat={`${dedupedOpenCount} left`}
        caption={`${doneCount} of ${totalCount} tasks complete`}
        progress={completionFraction}
        trackColor={TODO_TILE.onTileTrack}
        fillColor={TODO_TILE.onTileFill}
        artwork={<ModuleArt kind="todo" size={76} />}
        accessibilityLabel={`On your list: ${dedupedOpenCount} left, ${doneCount} of ${totalCount} tasks complete`}
      />

      <Card
        variant="header"
        headerTitle="Your tasks"
        className="mb-0"
        style={{ flex: 1, minHeight: 0 }}
        innerClassName="min-h-0 flex-1 px-4 pb-3 pt-3"
      >
        <View style={{ flex: 1, minHeight: 0 }}>
          {!selectionMode ? (
            <View className="mb-3 flex-row flex-wrap items-center" style={{ gap: 6 }}>
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'today', label: 'Today' },
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'no_due', label: 'Inbox' },
                  { id: 'completed', label: 'Completed' },
                ] as const
              ).map((tab) => {
                const active =
                  tab.id === 'completed'
                    ? showCompleted
                    : !showCompleted && (filters.dueWindow ?? 'all') === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => {
                      if (tab.id === 'completed') {
                        setFilters((prev) => ({ ...prev, dueWindow: 'all' }));
                        setShowCompleted(true);
                      } else {
                        setShowCompleted(false);
                        setFilters((prev) => ({ ...prev, dueWindow: tab.id }));
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={tab.label}
                    accessibilityState={{ selected: active }}
                    aria-pressed={active}
                    style={({ pressed }) => ({
                      minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : 36,
                      paddingHorizontal: 14,
                      paddingVertical: 7,
                      borderRadius: 11,
                      borderWidth: 1,
                      borderColor: active ? TODO_TILE.tile : tokens.border,
                      backgroundColor: active ? TODO_TILE.tile : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: pressed ? 0.84 : 1,
                    })}
                  >
                    <Text
                      variant="label"
                      style={{
                        color: active ? TODO_TILE.ink : tokens.textMuted,
                        fontWeight: active ? '700' : '600',
                      }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          <TodoQuickCapture
            title={quickDraft}
            onTitleChange={setQuickDraft}
            onSubmit={handleQuickAdd}
            onPersistError={handleQuickAddPersistError}
          />

          {totallyEmpty ? (
            <TodoEmptyStateScroll>
              <View style={{ gap: spacing.lg }}>
                {noPendingTasksCard}
                {!isWide ? asideRail : null}
              </View>
            </TodoEmptyStateScroll>
          ) : null}

          {!totallyEmpty ? (
            <>
              <TodoListToolbar
                search={search}
                onSearchChange={setSearch}
                filters={filters}
                onFiltersChange={setFilters}
                sort={sortMode}
                onSortChange={setSortMode}
              />
              <View
                className="min-h-0 flex-1"
                style={isShortViewport ? { minHeight: 280 } : undefined}
              >
                {selectionMode || queryActive || showCompleted ? (
                  <SectionList
                    key={
                      selectionMode
                        ? 'selection'
                        : showCompleted
                          ? 'completed'
                          : queryActive
                            ? 'query'
                            : 'history'
                    }
                    className="min-h-0 flex-1"
                    sections={listSections}
                    extraData={groupedExtraData}
                    keyExtractor={todoKeyExtractor}
                    renderItem={renderGroupedTodoItem}
                    initialNumToRender={12}
                    maxToRenderPerBatch={12}
                    windowSize={5}
                    stickySectionHeadersEnabled={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ flexGrow: 1, paddingBottom: spacing.lg }}
                    ListHeaderComponent={
                      !selectionMode && !queryActive && !showCompleted ? completedDisclosure : null
                    }
                    ListFooterComponent={!isWide ? asideRail : null}
                    ListEmptyComponent={
                      <EmptyStateCard
                        accentColor={todosAccent}
                        className="mb-0"
                        title="No matching tasks"
                        description="Try a different search or reset the filters."
                        illustration={<ModuleArt kind="todo" size={88} />}
                      />
                    }
                    renderSectionHeader={({ section }) =>
                      section.title && section.data.length > 0 ? (
                        <Text
                          variant="label"
                          className="mb-1 mt-2 px-1 uppercase tracking-wide"
                          style={{
                            color: section.key === 'overdue' ? tokens.dangerText : tokens.textMuted,
                            fontSize: 12,
                          }}
                          accessibilityLabel={`${section.title} group, ${section.data.length} tasks`}
                        >
                          {section.key === 'completed'
                            ? section.title
                            : `${section.title} (${section.data.length})`}
                        </Text>
                      ) : null
                    }
                  />
                ) : (
                  <DraggableFlatList
                    key={todayKey}
                    data={visiblePending}
                    keyExtractor={todoKeyExtractor}
                    containerStyle={{ flex: 1 }}
                    contentContainerStyle={{ flexGrow: 1, paddingBottom: 96 }}
                    initialNumToRender={12}
                    maxToRenderPerBatch={12}
                    windowSize={5}
                    activationDistance={10}
                    onDragBegin={handleDragBegin}
                    onDragEnd={handleDragEnd}
                    ListEmptyComponent={<View className="mb-3">{noPendingTasksCard}</View>}
                    ListFooterComponent={completedDisclosure}
                    renderItem={renderTodoItem}
                    extraData={todayKey}
                  />
                )}
              </View>
            </>
          ) : null}
        </View>
      </Card>
    </View>
  );

  return (
    <WorkspacePage
      scroll={isShortViewport}
      constrainViewport={!isShortViewport && isWide}
      contentPaddingBottom={isWide ? 24 : 96}
    >
      <View
        style={{
          flex: isShortViewport ? undefined : 1,
          minHeight: 0,
          gap: spacing.lg,
        }}
      >
        {selectionMode ? (
          <View>
            <PageHeader
              eyebrow="WORKSPACE / TO DO"
              title={`${selectedIds.length} selected`}
              actions={
                <IconButton
                  icon="close"
                  onPress={exitSelectionMode}
                  accessibilityLabel="Exit multi-select mode"
                  accentColor={colorText}
                />
              }
            />
            <TodoBulkBar
              selectedCount={selectedIds.length}
              totalCount={visiblePending.length}
              allSelected={allSelected}
              onToggleSelectAll={toggleSelectAll}
              onComplete={() => void handleBulkComplete()}
              onDelete={() => void handleBulkDelete()}
              onPriorityChange={(prio) => void handleBulkPriority(prio)}
              onExit={exitSelectionMode}
              accentColor={todosAccent}
            />
          </View>
        ) : (
          <PageHeader
            eyebrow="WORKSPACE / TO DO"
            title="To Do"
            subtitle="Clear the small things. Make room for the big things."
            actions={
              <View className="flex-row items-center" style={{ gap: spacing.sm }}>
                <IconButton
                  icon="playlist-add-check"
                  onPress={() => {
                    setSelectionMode(true);
                  }}
                  accessibilityLabel="Enter multi-select mode"
                  accentColor={colorText}
                />
                <Pressable
                  onPress={openNewTodoModal}
                  accessibilityRole="button"
                  accessibilityLabel="Add task with details"
                  style={({ pressed }) => ({
                    minHeight: size.webTouchTargetMin,
                    paddingHorizontal: 16,
                    borderRadius: radius.md,
                    backgroundColor: TODO_TILE.tile,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    opacity: pressed ? 0.84 : 1,
                  })}
                >
                  <MaterialIcons name="add" size={18} color={TODO_TILE.ink} />
                  <Text variant="label" style={{ color: TODO_TILE.ink, fontWeight: '700' }}>
                    Task
                  </Text>
                </Pressable>
              </View>
            }
          />
        )}

        <TwoColumnGrid
          primary={primaryColumn}
          secondary={isWide ? asideRail : undefined}
          style={{ flex: 1, minHeight: 0, alignItems: 'stretch' }}
          primaryStyle={{ flex: isWide ? 1.6 : 1, minHeight: 0, height: '100%' }}
          secondaryStyle={{ flex: 1, minHeight: 0 }}
        />
      </View>

      <Modal
        visible={modalVisible}
        onClose={closeModal}
        scroll
        accessibilityLabel={editingId ? 'Edit task' : 'Add new task'}
      >
        <Card
          variant="header"
          accentColor={SECTION_COLORS.todos}
          headerTitle={editingId ? 'Edit task' : 'Add new task'}
        >
          <TextField
            label="Title"
            value={title}
            onChangeText={(t) => {
              setTodoError(null);
              setTitle(t);
            }}
            placeholder="Add a task..."
          />
          {Platform.OS === 'web' ? (
            <TextField
              label="Due date (YYYY-MM-DD)"
              value={dueDate ?? ''}
              onChangeText={(t) => {
                setTodoError(null);
                setDueDate(t.trim() || null);
              }}
              placeholder="Optional"
            />
          ) : (
            <>
              <Pressable
                onPress={() => setShowDatePicker(true)}
                className="mb-3 flex-row items-center gap-2 py-2"
              >
                <Text className="text-sm" style={{ color: tokens.textMuted }}>
                  {dueDate ? `Due: ${dueDate}` : 'Add due date (optional)'}
                </Text>
                {dueDate ? (
                  <Pressable
                    onPress={() => {
                      setTodoError(null);
                      setDueDate(null);
                    }}
                    hitSlop={8}
                  >
                    <Text className="text-xs text-rose-400">✕ clear</Text>
                  </Pressable>
                ) : null}
              </Pressable>
              {showDatePicker ? (
                <DateTimePicker
                  value={dueDate ? new Date(dueDate + 'T12:00:00') : new Date()}
                  mode="date"
                  display="default"
                  onChange={(event, selectedDate) => {
                    setShowDatePicker(false);
                    if (event.type === 'set' && selectedDate) {
                      setTodoError(null);
                      setDueDate(toDateKey(selectedDate));
                    }
                  }}
                />
              ) : null}
            </>
          )}
          <View className="mb-3 flex-row flex-wrap">
            {(['urgent', 'normal', 'low'] as TodoPriority[]).map((p) => (
              <PillChip
                key={p}
                label={p}
                active={priority === p}
                color={COLOR}
                onPress={() => {
                  setTodoError(null);
                  setPriority(p);
                }}
              />
            ))}
          </View>
          {!editingId || editingTodo?.recurrence !== 'daily' ? (
            <Pressable
              onPress={() => {
                setTodoError(null);
                setIsRecurring((v) => !v);
              }}
              accessibilityRole="checkbox"
              accessibilityLabel="Repeat task daily"
              accessibilityState={{ checked: isRecurring }}
              aria-checked={isRecurring}
              className="mb-3 flex-row items-center gap-2 py-2"
            >
              <View
                className="h-6 w-6 items-center justify-center rounded-full border-2"
                style={{
                  borderColor: isRecurring ? todosAccent : tokens.borderStrong,
                  backgroundColor: isRecurring ? todosAccent : 'transparent',
                }}
              >
                {isRecurring ? (
                  <Text variant="label" style={{ color: TODO_TILE.ink, fontSize: 12 }}>
                    ↻
                  </Text>
                ) : null}
              </View>
              <Text variant="bodyMd" tone="muted">
                Repeat daily
              </Text>
            </Pressable>
          ) : null}
          {editingId && editingTodo?.recurrence === 'daily' ? (
            <View className="mb-3">
              <Text variant="label" style={{ color: tokens.text, marginBottom: 4 }}>
                Apply changes to
              </Text>
              <View className="mb-1 flex-row flex-wrap gap-2">
                <PillChip
                  label="This task"
                  active={editRecurrenceScope === 'instance'}
                  color={COLOR}
                  onPress={() => setEditRecurrenceScope('instance')}
                />
                <PillChip
                  label="This & future tasks"
                  active={editRecurrenceScope === 'series'}
                  color={COLOR}
                  onPress={() => setEditRecurrenceScope('series')}
                />
              </View>
              <Text variant="caption" tone="muted" style={{ marginBottom: 8 }}>
                {editRecurrenceScope === 'series'
                  ? 'This copy and the daily ones after it change. Completed copies keep their original text.'
                  : 'Only this copy changes. Future daily copies keep the old text.'}
              </Text>
              <Pressable
                onPress={requestStopRecurring}
                accessibilityRole="button"
                accessibilityLabel="Stop repeating this task"
                className="py-2"
              >
                <Text variant="bodyMd" style={{ color: colorText }}>
                  Stop repeating (keeps history)
                </Text>
              </Pressable>
            </View>
          ) : null}
          <TextField
            label="Notes"
            value={notes}
            onChangeText={(t) => {
              setTodoError(null);
              setNotes(t);
            }}
            placeholder="Optional notes"
          />
          {editingId ? (
            <Button
              label="Delete task"
              variant="danger"
              onPress={() => void handleDeleteFromEditor()}
              disabled={isSubmitting}
            />
          ) : null}
          <ValidationError message={todoError} />
        </Card>

        <Card
          variant="header"
          accentColor={SECTION_COLORS.todos}
          headerTitle="Linked Actions"
          headerSubtitle="Optional explicit rules that run when this task is completed."
        >
          {isRecurringLinkedActionSource ? (
            <Text className="text-sm" style={{ color: colorText }}>
              {
                "Linked actions attach to one task copy, and each day's repeat is a new copy \u2014 recurring tasks can't be sources yet."
              }
            </Text>
          ) : linkedActionsLoading ? (
            <Text className="text-sm" style={{ color: colorText }}>
              Loading linked actions...
            </Text>
          ) : (
            <LinkedActionsEditorSection
              sourceOptions={[todoLinkedActionSource]}
              selectedSourceKey={TODO_LINKED_ACTION_SOURCE_KEY}
              rows={linkedActionRows}
              onRowsChange={(rows) => {
                setLinkedActionsError(null);
                setLinkedActionRows(rows);
              }}
              allowSourceSelection={false}
              allowedTargetFeatures={TODO_LINKED_ACTIONS_EDITOR_CONFIG.allowedTargetFeatures}
              allowedTriggerTypes={TODO_LINKED_ACTIONS_EDITOR_CONFIG.allowedTriggerTypes}
              allowCreateNewTarget={TODO_LINKED_ACTIONS_EDITOR_CONFIG.allowCreateNewTarget}
              introTitle="Task completion rules"
              introDescription="Choose a target task or habit and the effect that should run when this task is completed."
            />
          )}
          <ValidationError message={linkedActionsError} />

          <View className="mt-3 flex-row gap-2">
            <View className="flex-1">
              <Button label="Cancel" variant="ghost" onPress={closeModal} disabled={isSubmitting} />
            </View>
            <View className="flex-1">
              <Button
                label={editingId ? 'Save changes' : 'Add task'}
                onPress={onSave}
                disabled={isSubmitting}
                color={COLOR}
              />
            </View>
          </View>
        </Card>
      </Modal>

      {confirmationDialog}
    </WorkspacePage>
  );
}
