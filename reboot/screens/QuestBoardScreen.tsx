import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  DISPLAY_FONT,
  SANS_FONT,
  STUDIO_LAYOUT,
  STUDIO_TYPE,
  pickOnFillInk,
  useWorldTheme,
  type WorldPalette,
} from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { useUnsavedDraft } from '@/core/ui/unsavedDrafts';
import {
  FilterChip,
  GlossyProgressBar,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { pressedProps } from '@/reboot/components/pressedProps';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import {
  focusRowControl,
  followFocus,
  rowNativeId,
  rowNeighbours,
} from '@/reboot/components/rowFocus';
import { nameLines, wholeWords } from '@/reboot/components/wholeWords';
import { LivingTaskConservatory } from '@/reboot/components/botanical/LivingTaskConservatory';
import type { PlantSpeciesId } from '@/reboot/progression/botanicalCatalog';
import { TASKS_PER_PLANT, describeBotanicalStage } from '@/reboot/progression/taskConservatory';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import type { Todo, TodoPriority } from '@/core/db/types';
import { DailyArt, GrowthDisclosure, TaskCheckbox, TaskFacts } from './DailyList';
import { useDayFinish } from './useDayFinish';
import { useDailyColumns } from './useDailyColumns';

const BOTANICAL_MILESTONE_STEPS = new Set([1, 5, 10, 15, 17]);

const WEB_POINTER_STYLE: ViewStyle | null = Platform.OS === 'web' ? { cursor: 'pointer' } : null;

const LIST_HEADING_ID = 'tasks-heading';

type QuestTodoRowProps = {
  todo: Todo;
  idx: number;
  todayKey: string;
  canReorder: boolean;
  isFirst: boolean;
  isLast: boolean;
  menuOpen: boolean;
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
  const { fontScale } = useWindowDimensions();
  const titleSize = { text: todo.title, fontSize: STUDIO_TYPE.body.fontSize, fontScale };
  const action = (
    label: string,
    icon: keyof typeof Ionicons.glyphMap,
    color: string,
    onPress: () => void,
    { disabled = false, style }: { disabled?: boolean; style?: ViewStyle } = {},
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.iconActionTarget,
        { opacity: disabled ? 0.35 : 1 },
        style,
        disabled ? null : WEB_POINTER_STYLE,
      ]}
    >
      <Ionicons name={icon} size={18} color={color} />
    </Pressable>
  );

  return (
    <View
      nativeID={rowNativeId(todo.id)}
      style={[rowCardStyle, menuOpen ? { alignItems: 'flex-start' } : null]}
    >
      <View
        style={[
          styles.todoMain,
          wholeWords({ ...titleSize, beside: 48 }),
          menuOpen ? { alignItems: 'flex-start' } : null,
        ]}
      >
        <TaskCheckbox todo={todo} onToggle={onToggle} />
        <View style={[wholeWords(titleSize), { gap: 2 }, menuOpen ? { paddingTop: 11 } : null]}>
          <Text
            style={{
              ...STUDIO_TYPE.body,
              fontWeight: '700',
              color: isDone ? palette.inkSoft : palette.ink,
              textDecorationLine: isDone ? 'line-through' : 'none',
            }}
            numberOfLines={menuOpen ? undefined : nameLines(todo.title, fontScale)}
          >
            {todo.title}
          </Text>
          <TaskFacts todo={todo} todayKey={todayKey} />
          {todo.notes ? (
            <Text
              style={{ ...STUDIO_TYPE.label, fontWeight: '500', color: palette.inkSoft }}
              numberOfLines={menuOpen ? undefined : 1}
            >
              {todo.notes}
            </Text>
          ) : null}
          {/* One toggle reveals the full title and note with Focus, reorder and delete. */}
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
                  <Ionicons name="timer-outline" size={16} color={palette.violet} />
                  <Text style={{ ...STUDIO_TYPE.label, color: palette.violet }}>Focus</Text>
                </Pressable>
              ) : null}
              {canReorder ? (
                <>
                  {action('Move up', 'chevron-up', palette.ink, () => onMove(idx, -1), {
                    disabled: isFirst,
                  })}
                  {action('Move down', 'chevron-down', palette.ink, () => onMove(idx, 1), {
                    disabled: isLast,
                  })}
                </>
              ) : null}
              {action(`Delete ${todo.title}`, 'trash-outline', palette.coral, () =>
                onRequestDelete(todo),
              )}
            </View>
          ) : null}
        </View>
      </View>
      {action(
        menuOpen ? 'Close task actions' : `Actions for ${todo.title}`,
        menuOpen ? 'close' : 'ellipsis-horizontal',
        palette.inkSoft,
        () => (menuOpen ? onCloseMenu() : onOpenMenu(todo.id)),
        // At large text this wraps below the title, still on the right.
        { style: { marginLeft: 'auto' } },
      )}
    </View>
  );
});

export function QuestBoardScreen({ onLaunchFocus }: { onLaunchFocus: (todo: Todo) => void }) {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const fx = useRebootFX();
  const nav = useAppNavigation();
  const showPlantPanel = useDailyColumns(860);
  const [conservatoryOpen, setConservatoryOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const titleRef = useRef('');
  const notesRef = useRef('');
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [optionsOpen, setOptionsOpen] = useState(false);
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
  // Priority and note appear with a draft or on request, then fold away again.
  const composerExpanded = optionsOpen || hasUnsavedTodoDraft;
  useUnsavedDraft(hasUnsavedTodoDraft, todoDraftSnapshot);

  const openTodos = useMemo(() => data.todos.filter((t) => !t.completed), [data.todos]);
  const urgentTodos = useMemo(() => openTodos.filter((t) => t.priority === 'urgent'), [openTodos]);
  const { fontScale } = useWindowDimensions();
  const day = useDayFinish(data);
  const dayRef = useRef(day);
  useEffect(() => {
    dayRef.current = day;
  });
  const doneToday = day.tasks.completed.length;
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
          title: 'Task added',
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

  const visibleIdsRef = useRef<string[]>([]);
  useEffect(() => {
    visibleIdsRef.current = visibleTodos.map((todo) => todo.id);
  }, [visibleTodos]);

  const handleToggle = useCallback(
    async (todo: Todo) => {
      if (togglingIdsRef.current.has(todo.id)) return;
      togglingIdsRef.current.add(todo.id);
      const settleFocus = followFocus();
      const others = rowNeighbours(visibleIdsRef.current, todo.id);

      try {
        await dayRef.current.toggleTask(todo, {
          // People often clear several tasks here in a row, so only a grown plant stops them.
          quiet: true,
          onSaved: async (completed) => {
            await settleFocus(others, LIST_HEADING_ID);
            if (completed) setGrowthPulseKey((k) => k + 1);
          },
          describe: ({ growthStep, species }) => {
            const grew = BOTANICAL_MILESTONE_STEPS.has(growthStep);
            return {
              moment: 'complete',
              title: grew
                ? `Stage ${growthStep}/${TASKS_PER_PLANT} · ${describeBotanicalStage(growthStep).title}!`
                : `+1 Botanical Growth · Stage ${growthStep}/${TASKS_PER_PLANT}`,
              subtitle: `${species.name} · ${todo.title}`,
              color: palette.green,
              sound: !grew ? 'pop' : growthStep === 17 ? 'complete' : 'splash',
              spark: true,
            };
          },
        });
      } catch (err) {
        fx.showError('Could not update task', getSaveFailureMessage(err, 'Failed to update task.'));
      } finally {
        togglingIdsRef.current.delete(todo.id);
      }
    },
    [fx, palette.green],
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
        // The arrow just used is disabled at either end, which would drop keyboard focus.
        if (target === 0) focusRowControl(moved, 'Move down');
        else if (target === ids.length - 1) focusRowControl(moved, 'Move up');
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
      // The menu stays open behind the question so that Cancel returns focus to it.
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
      borderRadius: 20,
      borderWidth: 1.5,
      borderBottomWidth: palette.isDark ? 3 : 3.5,
      minHeight: 62,
      paddingVertical: 6,
      paddingHorizontal: 6,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignContent: 'center',
      alignItems: 'center',
      gap: 4,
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

  const { activePlant } = data.taskConservatory;
  const openConservatory = () => {
    fx.playSound('tap');
    setConservatoryOpen(true);
  };
  // A failed read is not an empty list.
  const emptyState = data.loadError
    ? {
        title: 'Tasks may not have loaded',
        body: 'Some data could not be read. Use Retry above before adding anything again.',
      }
    : filter === 'done'
      ? {
          title: 'No completed tasks yet',
          body: 'Finished tasks collect here and grow your plant.',
        }
      : filter === 'urgent' && openTodos.length > 0
        ? { title: 'Nothing urgent', body: `${openTodos.length} open without the urgent mark.` }
        : {
            title: 'Crisp & clear!',
            body: doneToday
              ? `${doneToday} done today, and your ${activePlant.species.name} is growing.`
              : 'Add a task above when something comes up.',
          };

  const list = (
    <View style={{ flex: showPlantPanel ? 1 : undefined, minWidth: 0, gap: STUDIO_LAYOUT.gap }}>
      {/* One quiet line at rest; priority and note appear with the draft. */}
      <TactileCard variant="raised" style={{ paddingHorizontal: 10, paddingVertical: 6, gap: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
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
            <Ionicons
              name={priority === 'normal' ? 'add' : priorityMeta(priority).icon}
              size={20}
              color={priorityMeta(priority).color}
            />
          </View>
          <TextInput
            value={title}
            accessibilityState={{ busy: adding }}
            aria-busy={adding}
            onChangeText={(val) => {
              titleRef.current = val;
              setTitle(val);
            }}
            onSubmitEditing={() => void handleAdd()}
            placeholder="Add a task..."
            placeholderTextColor={palette.inkMuted}
            style={{
              flexGrow: 1,
              flexShrink: 1,
              // Room for the placeholder; at large text the button moves below instead.
              flexBasis: Platform.OS === 'web' ? ('5em' as ViewStyle['flexBasis']) : 80 * fontScale,
              // Android does not wrap on that basis at large text, so it also needs a minimum.
              minWidth: Platform.OS !== 'web' && fontScale > 1.3 ? '70%' : 0,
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
                setOptionsOpen((v) => !v);
              }}
              accessibilityRole="button"
              aria-expanded={composerExpanded}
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
                  marginLeft: 'auto',
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>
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
              gap: 8,
              paddingVertical: 6,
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
                    {...pressedProps(active)}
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
                      color={active ? pickOnFillInk(meta.color) : meta.color}
                    />
                    <Text
                      style={{
                        ...STUDIO_TYPE.label,
                        color: active ? pickOnFillInk(meta.color) : meta.color,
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
                fontSize: 14,
                color: palette.ink,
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <FilterChip
          label="Open"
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
        <TactileCard variant="inset" style={{ padding: 20, alignItems: 'center', gap: 6 }}>
          <DailyArt kind="tasks" size={88} />
          <Text style={{ ...STUDIO_TYPE.section, color: palette.ink, textAlign: 'center' }}>
            {emptyState.title}
          </Text>
          <Text
            style={{
              ...STUDIO_TYPE.body,
              maxWidth: 280,
              color: palette.inkSoft,
              textAlign: 'center',
            }}
          >
            {emptyState.body}
          </Text>
        </TactileCard>
      ) : (
        <View style={{ gap: 8 }}>
          {visibleTodos.map((todo, idx) => {
            const isDone = !!todo.completed;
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
    </View>
  );

  return (
    <View style={{ gap: STUDIO_LAYOUT.gap }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          minHeight: 52,
          gap: 12,
        }}
      >
        <Text
          nativeID={LIST_HEADING_ID}
          accessibilityRole="header"
          {...(Platform.OS === 'web' ? { tabIndex: -1 } : null)}
          style={{ ...STUDIO_TYPE.title, color: palette.ink }}
        >
          Tasks
        </Text>
        {!showPlantPanel ? (
          <GrowthDisclosure animateKey={growthPulseKey} onPress={openConservatory} />
        ) : null}
      </View>

      {showPlantPanel ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 20 }}>
          {list}
          <TactileCard style={{ width: 268, padding: 16, gap: 12, alignItems: 'center' }}>
            <View
              style={{
                alignSelf: 'stretch',
                alignItems: 'center',
                paddingVertical: 10,
                borderRadius: 18,
                backgroundColor: palette.greenSoft,
              }}
            >
              <DailyArt kind="tasks" size={148} animateKey={growthPulseKey} />
            </View>
            <View style={{ alignSelf: 'stretch', gap: 8 }}>
              <View>
                <Text style={{ ...STUDIO_TYPE.section, color: palette.ink }}>
                  {activePlant.species.name}
                </Text>
                <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>
                  {`Stage ${activePlant.growthStep}/${TASKS_PER_PLANT}`}
                </Text>
              </View>
              <GlossyProgressBar
                ratio={activePlant.growthStep / TASKS_PER_PLANT}
                color={palette.green}
                height={10}
              />
              <TactileButton
                label={
                  data.taskConservatory.canChooseNextSeed ? 'Choose next seed' : 'Open conservatory'
                }
                icon="leaf"
                tone="surface"
                fullWidth
                onPress={openConservatory}
              />
            </View>
          </TactileCard>
        </View>
      ) : (
        list
      )}

      <V2ModalDialog
        visible={conservatoryOpen}
        title="Conservatory"
        maxWidth={760}
        backdropStyle={{ padding: 8 }}
        bodyStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}
        onClose={() => setConservatoryOpen(false)}
        header={
          <V2DialogHeader
            // The soft hyphen shows only where the word cannot fit: large text on a small phone.
            title={'Conserva\u00ADtory'}
            closeLabel="Close conservatory"
            onClose={() => setConservatoryOpen(false)}
          />
        }
      >
        <LivingTaskConservatory
          conservatory={data.taskConservatory}
          growthPulseKey={growthPulseKey}
          onSelectNextSeed={(id) => void handleSelectNextSeed(id)}
          onOpenPassport={() => {
            setConservatoryOpen(false);
            nav.setActiveDestination('momentum');
          }}
        />
      </V2ModalDialog>

      {/* CONFIRM DELETE TASK MODAL (P09) */}
      <V2ModalDialog
        visible={confirmDeleteTodo !== null}
        title="Remove Task"
        maxWidth={440}
        onClose={() => setConfirmDeleteTodo(null)}
        header={
          <V2DialogHeader
            title="Remove this task?"
            closeLabel="Close remove task"
            onClose={() => setConfirmDeleteTodo(null)}
          />
        }
        footer={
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
              onPress={() => setConfirmDeleteTodo(null)}
            />
            <TactileButton
              label="Delete Task"
              icon="trash"
              tone="coral"
              onPress={async () => {
                const target = confirmDeleteTodo;
                if (!target) return;
                const settleFocus = followFocus();
                const others = rowNeighbours(
                  visibleTodos.map((item) => item.id),
                  target.id,
                );
                try {
                  await data.deleteTodoById(target.id);
                  setConfirmDeleteTodo(null);
                  void settleFocus(others, LIST_HEADING_ID);
                } catch (err) {
                  fx.showError(
                    'Could not delete task',
                    getSaveFailureMessage(err, 'Failed to remove task.'),
                  );
                }
              }}
            />
          </View>
        }
      >
        <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>
          “{confirmDeleteTodo?.title}” will be removed from your task list.
        </Text>
      </V2ModalDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  todoMain: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  focusActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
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
