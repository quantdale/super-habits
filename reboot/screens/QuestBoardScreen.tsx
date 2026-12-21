import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  DISPLAY_FONT,
  SANS_FONT,
  SERIF_FONT,
  useWorldTheme,
  type WorldPalette,
} from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { useUnsavedDraft } from '@/core/ui/unsavedDrafts';
import {
  FilterChip,
  KickerLabel,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { LivingTaskConservatory } from '@/reboot/components/botanical/LivingTaskConservatory';
import { CULTIVAR_META, type PlantSpeciesId } from '@/reboot/progression/botanicalCatalog';
import { TASKS_PER_PLANT, describeBotanicalStage } from '@/reboot/progression/taskConservatory';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import type { Todo, TodoPriority } from '@/core/db/types';

const BOTANICAL_MILESTONE_STEPS = new Set([1, 5, 10, 15, 17]);

const WEB_POINTER_STYLE: ViewStyle | null = Platform.OS === 'web' ? { cursor: 'pointer' } : null;

type QuestTodoRowProps = {
  todo: Todo;
  idx: number;
  todayKey: string;
  canReorder: boolean;
  isFirst: boolean;
  isLast: boolean;
  menuOpen: boolean;
  priorityColor: string;
  onAccentInk: string;
  palette: WorldPalette;
  rowCardStyle: ViewStyle;
  onToggle: (todo: Todo) => void;
  onOpenMenu: (todoId: string) => void;
  onCloseMenu: () => void;
  onFocusTodo: (todo: Todo) => void;
  onMove: (idx: number, delta: -1 | 1) => void;
  onRequestDelete: (todo: Todo) => void;
};

const QuestTodoRow = React.memo(function QuestTodoRow({
  todo,
  idx,
  todayKey,
  canReorder,
  isFirst,
  isLast,
  menuOpen,
  priorityColor,
  onAccentInk,
  palette,
  rowCardStyle,
  onToggle,
  onOpenMenu,
  onCloseMenu,
  onFocusTodo,
  onMove,
  onRequestDelete,
}: QuestTodoRowProps) {
  const isDone = !!todo.completed;

  return (
    <View style={[rowCardStyle, isDone ? styles.todoRowDone : null]}>
      {/* Tactile Superlist Checkbox (>= 44x44 accessible hit target) */}
      <Pressable
        onPress={() => onToggle(todo)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isDone }}
        aria-checked={isDone}
        accessibilityLabel={isDone ? `Reopen ${todo.title}` : `Complete ${todo.title}`}
        {...(Platform.OS === 'web'
          ? ({
              onKeyDown: (event: { key?: string; preventDefault?: () => void }) => {
                if (event.key === ' ' || event.key === 'Spacebar') {
                  event.preventDefault?.();
                  onToggle(todo);
                }
              },
            } as object)
          : {})}
        style={[styles.checkboxTarget, WEB_POINTER_STYLE]}
      >
        <View
          style={[
            styles.checkboxBox,
            {
              borderColor: isDone ? palette.green : priorityColor,
              backgroundColor: isDone ? palette.green : palette.surface,
              borderBottomWidth: isDone ? 2.5 : 4,
            },
          ]}
        >
          {isDone ? <Ionicons name="checkmark" size={18} color={onAccentInk} /> : null}
        </View>
      </Pressable>

      {/* Title & Notes (clean, subtle priority dot instead of loud pill) */}
      <View style={styles.todoContent}>
        <View style={styles.todoTitleRow}>
          <Text
            style={[
              styles.todoTitleText,
              {
                color: isDone ? palette.inkSoft : palette.ink,
                textDecorationLine: isDone ? 'line-through' : 'none',
              },
            ]}
            numberOfLines={1}
          >
            {todo.title}
          </Text>
          {todo.priority === 'urgent' ? (
            <View style={[styles.urgentDot, { backgroundColor: palette.coral }]} />
          ) : null}
          {todo.recurrence === 'daily' ? (
            <Ionicons name="repeat" size={12} color={palette.inkMuted} />
          ) : null}
          {todo.due_date && todo.due_date > todayKey ? (
            <Text style={[styles.dueDateText, { color: palette.inkMuted }]}>
              Due {todo.due_date}
            </Text>
          ) : null}
        </View>
        {todo.notes ? (
          <Text style={[styles.todoNotesText, { color: palette.inkSoft }]} numberOfLines={1}>
            {todo.notes}
          </Text>
        ) : null}
      </View>

      {/* Contextual Actions: 1 clean menu toggle reveals Focus, Reorder & Delete on demand */}
      {menuOpen ? (
        <View style={styles.menuRow}>
          {!isDone ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Focus on ${todo.title}`}
              onPress={() => onFocusTodo(todo)}
              style={[
                styles.focusActionPill,
                { backgroundColor: palette.violetSoft },
                WEB_POINTER_STYLE,
              ]}
            >
              <Ionicons name="timer-outline" size={13} color={palette.violet} />
              <Text style={[styles.focusActionLabel, { color: palette.violet }]}>Focus</Text>
            </Pressable>
          ) : null}

          {canReorder ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => onMove(idx, -1)}
                disabled={isFirst}
                accessibilityLabel="Move up"
                style={[
                  styles.iconActionTarget,
                  { opacity: isFirst ? 0.25 : 0.75 },
                  Platform.OS === 'web' ? { cursor: isFirst ? 'auto' : 'pointer' } : null,
                ]}
              >
                <Ionicons name="chevron-up" size={16} color={palette.inkSoft} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => onMove(idx, 1)}
                disabled={isLast}
                accessibilityLabel="Move down"
                style={[
                  styles.iconActionTarget,
                  { opacity: isLast ? 0.25 : 0.75 },
                  Platform.OS === 'web' ? { cursor: isLast ? 'auto' : 'pointer' } : null,
                ]}
              >
                <Ionicons name="chevron-down" size={16} color={palette.inkSoft} />
              </Pressable>
            </>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={() => onRequestDelete(todo)}
            accessibilityLabel={`Delete ${todo.title}`}
            style={[styles.iconActionTarget, WEB_POINTER_STYLE]}
          >
            <Ionicons name="trash-outline" size={16} color={palette.coral} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={onCloseMenu}
            accessibilityLabel="Close task actions"
            style={[styles.iconActionTarget, WEB_POINTER_STYLE]}
          >
            <Ionicons name="close" size={16} color={palette.inkMuted} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => onOpenMenu(todo.id)}
          accessibilityLabel={`Actions for ${todo.title}`}
          style={[styles.iconActionTarget, WEB_POINTER_STYLE]}
        >
          <Ionicons name="ellipsis-horizontal" size={17} color={palette.inkMuted} />
        </Pressable>
      )}
    </View>
  );
});

export function QuestBoardScreen({ onLaunchFocus }: { onLaunchFocus: (todo: Todo) => void }) {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const fx = useRebootFX();
  const nav = useAppNavigation();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const titleRef = useRef('');
  const notesRef = useRef('');
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [openMenuTodoId, setOpenMenuTodoId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'open' | 'urgent' | 'done'>('open');
  const [donePageSize, setDonePageSize] = useState(30);
  const [pendingAdds, setPendingAdds] = useState(0);
  const pendingAddsRef = useRef(0);
  const addQueueRef = useRef<Promise<void>>(Promise.resolve());
  const adding = pendingAdds > 0;
  const togglingIdsRef = useRef(new Set<string>());
  const [confirmDeleteTodo, setConfirmDeleteTodo] = useState<Todo | null>(null);
  const [growthPulseKey, setGrowthPulseKey] = useState(0);

  const todoDraftSnapshot = JSON.stringify([title, notes]);
  const hasUnsavedTodoDraft = title.trim() !== '' || notes.trim() !== '';
  useUnsavedDraft(hasUnsavedTodoDraft, todoDraftSnapshot);

  const openTodos = useMemo(() => data.todos.filter((t) => !t.completed), [data.todos]);
  const urgentTodos = useMemo(() => openTodos.filter((t) => t.priority === 'urgent'), [openTodos]);
  const doneTodos = useMemo(() => data.todos.filter((t) => !!t.completed), [data.todos]);

  // Paginate historical completed tasks so large restores do not stall ScrollView (S12).
  const visibleTodos =
    filter === 'open'
      ? openTodos
      : filter === 'urgent'
        ? urgentTodos
        : doneTodos.slice(0, donePageSize);
  const hasMoreDone = filter === 'done' && doneTodos.length > donePageSize;

  const handleSelectNextSeed = async (speciesId: PlantSpeciesId | null) => {
    try {
      await data.selectPreferredNextSpecies(speciesId);
    } catch (err) {
      fx.showError(
        'Could not save seed choice',
        getSaveFailureMessage(err, 'Failed to update your next conservatory seed.'),
      );
    }
  };

  const handleAdd = async () => {
    const submittedTitle = titleRef.current;
    const submittedNotes = notesRef.current;
    const submittedPriority = priority;
    const clean = submittedTitle.trim();
    const cleanNotes = submittedNotes.trim();
    if (!clean) return;
    // Synchronously consume the current draft so a same-tick double-submit never
    // creates duplicate rows, while typing and submitting the next task during an
    // in-flight write queues cleanly without clobbering or dropping it.
    titleRef.current = '';
    notesRef.current = '';
    setTitle('');
    setNotes('');
    pendingAddsRef.current += 1;
    setPendingAdds(pendingAddsRef.current);

    const run = async () => {
      try {
        await data.createTodo({
          title: clean,
          priority: submittedPriority,
          notes: cleanNotes || undefined,
        });
        fx.playSound('pop');
        fx.triggerBurst({
          title: 'Task captured',
          subtitle: clean,
          color: submittedPriority === 'urgent' ? palette.coral : palette.blue,
        });
      } catch (err) {
        if (titleRef.current === '') {
          titleRef.current = submittedTitle;
          setTitle(submittedTitle);
        }
        if (notesRef.current === '') {
          notesRef.current = submittedNotes;
          setNotes(submittedNotes);
        }
        fx.showError('Task not saved', getSaveFailureMessage(err, 'Could not add task.'));
      } finally {
        pendingAddsRef.current = Math.max(0, pendingAddsRef.current - 1);
        setPendingAdds(pendingAddsRef.current);
      }
    };

    const next = addQueueRef.current.then(run, run);
    addQueueRef.current = next;
    await next;
  };

  const conservatoryRef = useRef(data.taskConservatory);
  useEffect(() => {
    conservatoryRef.current = data.taskConservatory;
  }, [data.taskConservatory]);

  const handleToggle = useCallback(
    async (todo: Todo) => {
      if (togglingIdsRef.current.has(todo.id)) return;
      togglingIdsRef.current.add(todo.id);

      const prevTotal = conservatoryRef.current.totalCompletedTasks;
      const growingPlant = conservatoryRef.current.activePlant;
      const wasIncomplete = todo.completed === 0;

      try {
        const becomingDone = await data.flipTodo(todo);
        if (wasIncomplete && becomingDone) {
          setGrowthPulseKey((k) => k + 1);
          const nextTotal = prevTotal + 1;
          const reachedMaturity = nextTotal % TASKS_PER_PLANT === 0;

          if (reachedMaturity) {
            const cultivarMeta = CULTIVAR_META[growingPlant.cultivarTier];
            const specimenLabel =
              growingPlant.cycle >= 2
                ? `${cultivarMeta.badgeLabel} ${growingPlant.species.name}`
                : growingPlant.species.name;
            fx.triggerMilestone({
              title: `${specimenLabel} Matured!`,
              subtitle: `Plant #${growingPlant.plantNumber} reached ${TASKS_PER_PLANT}/${TASKS_PER_PLANT}. Joined your Botanical Conservatory!`,
              xp: 0,
              badgeKind: 'bloom',
              accentColor:
                growingPlant.cycle >= 2 ? cultivarMeta.rimColor : growingPlant.species.bloomColor,
              ctaLabel: 'Admire Conservatory',
            });
          } else {
            const nextStep = nextTotal % TASKS_PER_PLANT;
            const stage = describeBotanicalStage(nextStep);
            if (BOTANICAL_MILESTONE_STEPS.has(nextStep)) {
              fx.playSound(nextStep === 17 ? 'complete' : 'splash');
              fx.triggerBurst({
                title: `Stage ${nextStep}/${TASKS_PER_PLANT} · ${stage.title}!`,
                subtitle: `${growingPlant.species.name} · ${todo.title}`,
                color: palette.green,
                celebratePip: true,
              });
            } else {
              fx.playSound('pop');
              fx.triggerBurst({
                title: `+1 Botanical Growth · Stage ${nextStep}/${TASKS_PER_PLANT}`,
                subtitle: `${growingPlant.species.name} · ${todo.title}`,
                color: palette.green,
                celebratePip: true,
              });
            }
          }
        } else {
          // Honest undo / retraction: step back calmly with zero phantom celebration.
          fx.playSound('tap');
        }
      } catch (err) {
        fx.showError('Could not update task', getSaveFailureMessage(err, 'Failed to update task.'));
      } finally {
        togglingIdsRef.current.delete(todo.id);
      }
    },
    [data, fx, palette.green],
  );

  const openTodosRef = useRef(openTodos);
  useEffect(() => {
    openTodosRef.current = openTodos;
  }, [openTodos]);

  const handleMove = useCallback(
    async (index: number, delta: -1 | 1) => {
      const currentOpen = openTodosRef.current;
      const target = index + delta;
      if (target < 0 || target >= currentOpen.length) return;
      const ids = currentOpen.map((t) => t.id);
      const [moved] = ids.splice(index, 1);
      ids.splice(target, 0, moved);
      fx.playSound('tap');
      try {
        await data.reorderTodos(ids);
      } catch (err) {
        fx.showError('Reorder failed', getSaveFailureMessage(err, 'Could not save task order.'));
      }
    },
    [data, fx],
  );

  const handleRowToggle = useCallback(
    (todo: Todo) => {
      void handleToggle(todo);
    },
    [handleToggle],
  );

  const handleRowMove = useCallback(
    (index: number, delta: -1 | 1) => {
      void handleMove(index, delta);
    },
    [handleMove],
  );

  const handleOpenRowMenu = useCallback(
    (todoId: string) => {
      fx.playSound('tick');
      setOpenMenuTodoId(todoId);
    },
    [fx],
  );

  const handleCloseRowMenu = useCallback(() => {
    setOpenMenuTodoId(null);
  }, []);

  const handleFocusRowTodo = useCallback(
    (todo: Todo) => {
      fx.playSound('tap');
      setOpenMenuTodoId(null);
      onLaunchFocus(todo);
    },
    [fx, onLaunchFocus],
  );

  const handleRequestRowDelete = useCallback(
    (todo: Todo) => {
      fx.playSound('tap');
      setOpenMenuTodoId(null);
      setConfirmDeleteTodo(todo);
    },
    [fx],
  );

  const { openRowCardStyle, doneRowCardStyle } = useMemo<{
    openRowCardStyle: ViewStyle;
    doneRowCardStyle: ViewStyle;
  }>(() => {
    const webShadow: ViewStyle =
      Platform.OS === 'web'
        ? {
            boxShadow: palette.isDark
              ? '0 14px 36px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.08)'
              : '0 8px 24px rgba(24,22,32,0.055), 0 2px 0 rgba(24,22,32,0.04)',
          }
        : {};
    const base: ViewStyle = {
      backgroundColor: palette.surface,
      borderRadius: 24,
      borderWidth: 1.5,
      borderBottomWidth: palette.isDark ? 3 : 3.5,
      paddingVertical: 10,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      ...webShadow,
    };
    return {
      openRowCardStyle: {
        ...base,
        borderColor: palette.border,
        borderBottomColor: palette.isDark ? '#0A0910' : palette.lipNeutral,
      },
      doneRowCardStyle: {
        ...base,
        borderColor: `${palette.green}48`,
        borderBottomColor: palette.isDark ? '#0A0910' : `${palette.green}44`,
      },
    };
  }, [palette]);

  const priorityMeta = (p: TodoPriority) => {
    if (p === 'urgent')
      return {
        label: 'Urgent',
        color: palette.coral,
        soft: palette.coralSoft,
        icon: 'flame' as const,
      };
    if (p === 'low')
      return {
        label: 'Chill',
        color: palette.green,
        soft: palette.greenSoft,
        icon: 'leaf' as const,
      };
    return { label: 'Focus', color: palette.blue, soft: palette.blueSoft, icon: 'flash' as const };
  };

  const onAccentInk = palette.isDark ? palette.inkInverse : '#FFFFFF';

  return (
    <View style={{ gap: 22 }}>
      {/* COMPACT PAGE HEADER (wrapped cleanly inside narrow 360px viewport — S01) */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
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
            Tasks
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
            Every completed task grows your botanical conservatory.
          </Text>
        </View>
      </View>

      {/* TASKS — LIVING BOTANICAL CONSERVATORY (20 Growth Stages · Persists Across Days) */}
      <LivingTaskConservatory
        conservatory={data.taskConservatory}
        growthPulseKey={growthPulseKey}
        onSelectNextSeed={(id) => void handleSelectNextSeed(id)}
        onOpenPassport={() => nav.setActiveDestination('momentum')}
      />

      {/* SUPERLIST-INSPIRED PROGRESSIVE COMPOSER (1 quiet line at rest; options reveal on focus) */}
      <TactileCard variant="raised" style={{ padding: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 11,
              backgroundColor: priorityMeta(priority).soft,
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Ionicons name="add" size={20} color={priorityMeta(priority).color} />
          </View>
          <TextInput
            value={title}
            accessibilityState={{ busy: adding }}
            aria-busy={adding}
            onFocus={() => setComposerExpanded(true)}
            onChangeText={(val) => {
              titleRef.current = val;
              setTitle(val);
              if (val.length > 0 && !composerExpanded) setComposerExpanded(true);
            }}
            onSubmitEditing={() => void handleAdd()}
            placeholder="Add a task..."
            placeholderTextColor={palette.inkMuted}
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: 44,
              fontFamily: DISPLAY_FONT,
              fontWeight: '700',
              fontSize: 16,
              color: palette.ink,
              paddingVertical: 10,
            }}
          />
          {title.trim().length > 0 ? (
            <TactileButton
              label="Add"
              icon="add"
              tone={priority === 'urgent' ? 'coral' : priority === 'low' ? 'green' : 'blue'}
              size="md"
              onPress={() => void handleAdd()}
            />
          ) : adding ? (
            <TactileButton
              label="Adding..."
              icon="add"
              tone={priority === 'urgent' ? 'coral' : priority === 'low' ? 'green' : 'blue'}
              size="md"
              disabled
              onPress={() => undefined}
            />
          ) : (
            <Pressable
              onPress={() => {
                fx.playSound('tick');
                setComposerExpanded((v) => !v);
              }}
              accessibilityRole="button"
              accessibilityLabel="Toggle task options"
              style={[
                {
                  minWidth: 44,
                  minHeight: 44,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 99,
                  backgroundColor: palette.surfaceSubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 11.5,
                  color: palette.inkSoft,
                }}
              >
                {composerExpanded ? 'Hide options' : 'Priority & note'}
              </Text>
            </Pressable>
          )}
        </View>

        {composerExpanded ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              paddingTop: 10,
              borderTopWidth: 1,
              borderTopColor: palette.border,
            }}
          >
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(['urgent', 'normal', 'low'] as TodoPriority[]).map((p) => {
                const meta = priorityMeta(p);
                const active = priority === p;
                return (
                  <Pressable
                    key={p}
                    accessibilityRole="button"
                    accessibilityLabel={`Priority ${meta.label}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      fx.playSound('tap');
                      setPriority(p);
                    }}
                    style={[
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        minWidth: 44,
                        minHeight: 44,
                        paddingHorizontal: 13,
                        paddingVertical: 8,
                        borderRadius: 999,
                        backgroundColor: active ? meta.color : meta.soft,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Ionicons
                      name={meta.icon}
                      size={12}
                      color={active ? onAccentInk : meta.color}
                    />
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 11.5,
                        color: active ? onAccentInk : meta.color,
                      }}
                    >
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={notes}
              onChangeText={(val) => {
                notesRef.current = val;
                setNotes(val);
              }}
              placeholder="Optional note..."
              placeholderTextColor={palette.inkMuted}
              style={{
                minWidth: 160,
                minHeight: 44,
                flex: 1,
                fontFamily: SANS_FONT,
                fontWeight: '500',
                fontSize: 13,
                color: palette.inkSoft,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 8,
              }}
            />
          </View>
        ) : null}
      </TactileCard>

      {/* FILTER TABS */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <FilterChip
          label="Today"
          active={filter === 'open'}
          accent={palette.blue}
          count={openTodos.length}
          onPress={() => setFilter('open')}
        />
        <FilterChip
          label="Urgent"
          active={filter === 'urgent'}
          accent={palette.coral}
          count={urgentTodos.length}
          onPress={() => setFilter('urgent')}
        />
        <FilterChip
          label="Completed"
          active={filter === 'done'}
          accent={palette.green}
          count={doneTodos.length}
          onPress={() => setFilter('done')}
        />
      </View>

      {/* TASK LIST */}
      {visibleTodos.length === 0 ? (
        <TactileCard variant="inset" style={{ padding: 36, alignItems: 'center', gap: 10 }}>
          <Ionicons name="checkmark-done-circle" size={38} color={palette.green} />
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 20,
              color: palette.ink,
              textAlign: 'center',
            }}
          >
            {filter === 'done' ? 'No completed tasks yet' : 'Crisp & clear!'}
          </Text>
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 15,
              color: palette.inkSoft,
              textAlign: 'center',
            }}
          >
            {filter === 'done'
              ? 'Complete your first task above to plant a seed in your conservatory.'
              : 'Your list is spotless. Capture your next spark above.'}
          </Text>
        </TactileCard>
      ) : (
        <View style={{ gap: 10 }}>
          {visibleTodos.map((todo, idx) => {
            const isDone = !!todo.completed;
            const priorityColor =
              todo.priority === 'urgent'
                ? palette.coral
                : todo.priority === 'low'
                  ? palette.green
                  : palette.blue;
            return (
              <QuestTodoRow
                key={todo.id}
                todo={todo}
                idx={idx}
                todayKey={data.todayKey}
                canReorder={filter === 'open' && openTodos.length > 1}
                isFirst={idx === 0}
                isLast={idx === openTodos.length - 1}
                menuOpen={openMenuTodoId === todo.id}
                priorityColor={priorityColor}
                onAccentInk={onAccentInk}
                palette={palette}
                rowCardStyle={isDone ? doneRowCardStyle : openRowCardStyle}
                onToggle={handleRowToggle}
                onOpenMenu={handleOpenRowMenu}
                onCloseMenu={handleCloseRowMenu}
                onFocusTodo={handleFocusRowTodo}
                onMove={handleRowMove}
                onRequestDelete={handleRequestRowDelete}
              />
            );
          })}

          {hasMoreDone ? (
            <View style={{ alignItems: 'center', marginTop: 6 }}>
              <TactileButton
                label={`Show more (${doneTodos.length - donePageSize} remaining)`}
                tone="surface"
                size="md"
                onPress={() => setDonePageSize((n) => n + 30)}
              />
            </View>
          ) : null}
        </View>
      )}

      {/* CONFIRM DELETE TASK MODAL (P09) */}
      <V2ModalDialog
        visible={confirmDeleteTodo !== null}
        transparent
        animationType="fade"
        title="Remove Task"
        backdropStyle={styles.modalBackdrop}
        onClose={() => setConfirmDeleteTodo(null)}
      >
        <TactileCard variant="hero" style={{ width: '100%', maxWidth: 420, padding: 24, gap: 14 }}>
          <KickerLabel color={palette.coral}>DELETE TASK</KickerLabel>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 22,
              color: palette.ink,
            }}
          >
            Remove this task?
          </Text>
          <Text style={{ fontFamily: SANS_FONT, fontSize: 14, color: palette.inkSoft }}>
            “{confirmDeleteTodo?.title}” will be removed from your task list.
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <TactileButton
              label="Cancel"
              tone="surface"
              size="md"
              onPress={() => setConfirmDeleteTodo(null)}
            />
            <TactileButton
              label="Delete Task"
              icon="trash"
              tone="coral"
              size="md"
              onPress={async () => {
                const target = confirmDeleteTodo;
                if (!target) return;
                try {
                  await data.deleteTodoById(target.id);
                  setConfirmDeleteTodo(null);
                } catch (err) {
                  fx.showError(
                    'Could not delete task',
                    getSaveFailureMessage(err, 'Failed to remove task.'),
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
  todoRowDone: {
    opacity: 0.92,
  },
  checkboxTarget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkboxBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todoContent: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  todoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  todoTitleText: {
    fontFamily: DISPLAY_FONT,
    fontWeight: '700',
    fontSize: 15.5,
    flexShrink: 1,
  },
  urgentDot: {
    width: 7,
    height: 7,
    borderRadius: 99,
    flexShrink: 0,
  },
  dueDateText: {
    fontFamily: SANS_FONT,
    fontWeight: '700',
    fontSize: 10.5,
    flexShrink: 0,
  },
  todoNotesText: {
    fontFamily: SANS_FONT,
    fontSize: 12.5,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  focusActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  focusActionLabel: {
    fontFamily: SANS_FONT,
    fontWeight: '800',
    fontSize: 11.5,
  },
  iconActionTarget: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 99,
    flexShrink: 0,
  },
});
