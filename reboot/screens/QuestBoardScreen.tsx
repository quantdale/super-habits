import React, { useMemo, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useAppNavigation } from '@/core/providers/navigationContext';
import {
  FilterChip,
  KickerLabel,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { LivingTaskConservatory } from '@/reboot/components/botanical/LivingTaskConservatory';
import { CULTIVAR_META, type PlantSpeciesId } from '@/reboot/progression/botanicalCatalog';
import { TASKS_PER_PLANT, describeBotanicalStage } from '@/reboot/progression/taskConservatory';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import type { Todo, TodoPriority } from '@/core/db/types';

const BOTANICAL_MILESTONE_STEPS = new Set([1, 5, 10, 15, 17]);

export function QuestBoardScreen({ onLaunchFocus }: { onLaunchFocus: (todo: Todo) => void }) {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const fx = useRebootFX();
  const nav = useAppNavigation();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [openMenuTodoId, setOpenMenuTodoId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'open' | 'urgent' | 'done'>('open');
  const [donePageSize, setDonePageSize] = useState(30);
  const [adding, setAdding] = useState(false);
  const addingRef = useRef(false);
  const togglingIdsRef = useRef(new Set<string>());
  const [confirmDeleteTodo, setConfirmDeleteTodo] = useState<Todo | null>(null);
  const [growthPulseKey, setGrowthPulseKey] = useState(0);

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
    const clean = title.trim();
    if (!clean || addingRef.current) return;
    addingRef.current = true;
    setAdding(true);
    try {
      await data.createTodo({ title: clean, priority, notes: notes.trim() || undefined });
      // Clear fields ONLY after persistence succeeds (P06).
      setTitle('');
      setNotes('');
      fx.playSound('pop');
      fx.triggerBurst({
        title: 'Task captured',
        subtitle: clean,
        color: priority === 'urgent' ? palette.coral : palette.blue,
      });
    } catch (err) {
      fx.showError('Task not saved', getSaveFailureMessage(err, 'Could not add task.'));
    } finally {
      addingRef.current = false;
      setAdding(false);
    }
  };

  const handleToggle = async (todo: Todo) => {
    if (togglingIdsRef.current.has(todo.id)) return;
    togglingIdsRef.current.add(todo.id);

    const prevTotal = data.taskConservatory.totalCompletedTasks;
    const growingPlant = data.taskConservatory.activePlant;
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
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= openTodos.length) return;
    const ids = openTodos.map((t) => t.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    fx.playSound('tap');
    try {
      await data.reorderTodos(ids);
    } catch (err) {
      fx.showError('Reorder failed', getSaveFailureMessage(err, 'Could not save task order.'));
    }
  };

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
            onFocus={() => setComposerExpanded(true)}
            onChangeText={(val) => {
              setTitle(val);
              if (val.length > 0 && !composerExpanded) setComposerExpanded(true);
            }}
            onSubmitEditing={() => void handleAdd()}
            placeholder="Add a task..."
            placeholderTextColor={palette.inkMuted}
            style={{
              flex: 1,
              minWidth: 0,
              fontFamily: DISPLAY_FONT,
              fontWeight: '700',
              fontSize: 16,
              color: palette.ink,
              paddingVertical: 8,
            }}
          />
          {title.trim().length > 0 ? (
            <TactileButton
              label={adding ? 'Adding...' : 'Add'}
              icon="add"
              tone={priority === 'urgent' ? 'coral' : priority === 'low' ? 'green' : 'blue'}
              size="sm"
              disabled={adding}
              onPress={() => void handleAdd()}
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
                  minHeight: 36,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 99,
                  backgroundColor: palette.surfaceSubtle,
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
                        gap: 5,
                        paddingHorizontal: 11,
                        paddingVertical: 6,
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
              onChangeText={setNotes}
              placeholder="Optional note..."
              placeholderTextColor={palette.inkMuted}
              style={{
                minWidth: 160,
                flex: 1,
                fontFamily: SANS_FONT,
                fontWeight: '500',
                fontSize: 13,
                color: palette.inkSoft,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 6,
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
            const meta = priorityMeta(todo.priority);
            const isDone = !!todo.completed;
            return (
              <TactileCard
                key={todo.id}
                variant="raised"
                accentColor={isDone ? palette.green : undefined}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  opacity: isDone ? 0.92 : 1,
                }}
              >
                {/* Tactile Superlist Checkbox (>= 44x44 accessible hit target) */}
                <Pressable
                  onPress={() => void handleToggle(todo)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isDone }}
                  accessibilityLabel={isDone ? `Reopen ${todo.title}` : `Complete ${todo.title}`}
                  style={[
                    {
                      width: 44,
                      height: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 10,
                      borderWidth: 2.5,
                      borderColor: isDone ? palette.green : meta.color,
                      backgroundColor: isDone ? palette.green : palette.surface,
                      borderBottomWidth: isDone ? 2.5 : 4,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isDone ? <Ionicons name="checkmark" size={18} color={onAccentInk} /> : null}
                  </View>
                </Pressable>

                {/* Title & Notes (clean, subtle priority dot instead of loud pill) */}
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '700',
                        fontSize: 15.5,
                        color: isDone ? palette.inkSoft : palette.ink,
                        textDecorationLine: isDone ? 'line-through' : 'none',
                        flexShrink: 1,
                      }}
                      numberOfLines={1}
                    >
                      {todo.title}
                    </Text>
                    {todo.priority === 'urgent' ? (
                      <View
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 99,
                          backgroundColor: palette.coral,
                          flexShrink: 0,
                        }}
                      />
                    ) : null}
                    {todo.recurrence === 'daily' ? (
                      <Ionicons name="repeat" size={12} color={palette.inkMuted} />
                    ) : null}
                    {todo.due_date && todo.due_date > data.todayKey ? (
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: '700',
                          fontSize: 10.5,
                          color: palette.inkMuted,
                          flexShrink: 0,
                        }}
                      >
                        Due {todo.due_date}
                      </Text>
                    ) : null}
                  </View>
                  {todo.notes ? (
                    <Text
                      style={{ fontFamily: SANS_FONT, fontSize: 12.5, color: palette.inkSoft }}
                      numberOfLines={1}
                    >
                      {todo.notes}
                    </Text>
                  ) : null}
                </View>

                {/* Contextual Actions: 1 clean menu toggle reveals Focus, Reorder & Delete on demand */}
                {openMenuTodoId === todo.id ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 2,
                      flexShrink: 0,
                    }}
                  >
                    {!isDone ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Focus on ${todo.title}`}
                        onPress={() => {
                          fx.playSound('tap');
                          setOpenMenuTodoId(null);
                          onLaunchFocus(todo);
                        }}
                        style={[
                          {
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: palette.violetSoft,
                          },
                          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                        ]}
                      >
                        <Ionicons name="timer-outline" size={13} color={palette.violet} />
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '800',
                            fontSize: 11.5,
                            color: palette.violet,
                          }}
                        >
                          Focus
                        </Text>
                      </Pressable>
                    ) : null}

                    {filter === 'open' && openTodos.length > 1 ? (
                      <>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => void handleMove(idx, -1)}
                          disabled={idx === 0}
                          accessibilityLabel="Move up"
                          style={[
                            { padding: 6, opacity: idx === 0 ? 0.25 : 0.75 },
                            Platform.OS === 'web'
                              ? { cursor: idx === 0 ? 'auto' : 'pointer' }
                              : null,
                          ]}
                        >
                          <Ionicons name="chevron-up" size={15} color={palette.inkSoft} />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => void handleMove(idx, 1)}
                          disabled={idx === openTodos.length - 1}
                          accessibilityLabel="Move down"
                          style={[
                            { padding: 6, opacity: idx === openTodos.length - 1 ? 0.25 : 0.75 },
                            Platform.OS === 'web'
                              ? {
                                  cursor: idx === openTodos.length - 1 ? 'auto' : 'pointer',
                                }
                              : null,
                          ]}
                        >
                          <Ionicons name="chevron-down" size={15} color={palette.inkSoft} />
                        </Pressable>
                      </>
                    ) : null}

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        fx.playSound('tap');
                        setOpenMenuTodoId(null);
                        setConfirmDeleteTodo(todo);
                      }}
                      accessibilityLabel={`Delete ${todo.title}`}
                      style={[
                        { padding: 6, borderRadius: 10 },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Ionicons name="trash-outline" size={16} color={palette.coral} />
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setOpenMenuTodoId(null)}
                      accessibilityLabel="Close task actions"
                      style={[
                        { padding: 5, borderRadius: 99 },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Ionicons name="close" size={15} color={palette.inkMuted} />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      fx.playSound('tick');
                      setOpenMenuTodoId(todo.id);
                    }}
                    accessibilityLabel={`Actions for ${todo.title}`}
                    style={[
                      {
                        minWidth: 44,
                        minHeight: 44,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 99,
                        flexShrink: 0,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Ionicons name="ellipsis-horizontal" size={17} color={palette.inkMuted} />
                  </Pressable>
                )}
              </TactileCard>
            );
          })}

          {hasMoreDone ? (
            <View style={{ alignItems: 'center', marginTop: 6 }}>
              <TactileButton
                label={`Show more (${doneTodos.length - donePageSize} remaining)`}
                tone="surface"
                size="sm"
                onPress={() => setDonePageSize((n) => n + 30)}
              />
            </View>
          ) : null}
        </View>
      )}

      {/* CONFIRM DELETE TASK MODAL (P09) */}
      <Modal
        visible={confirmDeleteTodo !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDeleteTodo(null)}
      >
        <View style={styles.modalBackdrop}>
          <TactileCard
            variant="hero"
            style={{ width: '100%', maxWidth: 420, padding: 24, gap: 14 }}
          >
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
                size="sm"
                onPress={() => setConfirmDeleteTodo(null)}
              />
              <TactileButton
                label="Delete Task"
                icon="trash"
                tone="coral"
                size="sm"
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
        </View>
      </Modal>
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
