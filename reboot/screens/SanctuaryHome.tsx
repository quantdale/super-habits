import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTextScale } from '@/core/ui/useTextScale';
import { STUDIO_LAYOUT, STUDIO_TYPE, bigNumber, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootSession } from '@/reboot/store/useRebootSession';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useTaskSaves } from '@/reboot/components/useTaskSaves';
import { ProgressBar, TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import { HabitActions } from '@/reboot/components/habits/HabitRow';
import { HabitEditorDialog } from '@/reboot/components/habits/HabitEditorDialog';
import { HabitTile } from '@/reboot/components/habits/HabitTile';
import { nameLines, wholeWords } from '@/reboot/components/wholeWords';
import {
  followFocus,
  rowNativeId,
  rowNeighbours,
  sectionHeadingProps,
  focusFieldAfterPress,
  selectFieldText,
} from '@/reboot/components/rowFocus';
import { NEW_HABIT_DRAFT, type HabitDraft } from '@/reboot/habits/habitGarden';
import { saveHabit } from '@/reboot/store/saveHabit';
import { dateKeyToLocalDate } from '@/lib/time';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import type { AppDestination } from '@/core/providers/navigationContext';
import type { Habit, Todo } from '@/core/db/types';
import { GrowthCard, TaskCheckbox, TaskFacts } from './DailyList';
import { focusShortcut, habitTarget } from './dailyChecklist';
import { useDailyColumns } from './useDailyColumns';
import { useDayFinish } from './useDayFinish';

/** Wide enough that the page would otherwise leave its lower half empty. */
const SHOWCASE_WIDTH = 1440;

const SECTION_HEADING = { habits: 'today-habits-heading', tasks: 'today-tasks-heading' } as const;

/** Date, greeting and today's checklist total, over the world's vista that the shell draws. */
function DayHeader({
  todayKey,
  done,
  total,
  incomplete,
  wide,
  children,
}: {
  todayKey: string;
  done: number;
  total: number;
  incomplete: boolean;
  wide: boolean;
  children?: React.ReactNode;
}) {
  const { palette } = useWorldTheme();
  const { fontScale } = useWindowDimensions();
  const allDone = !incomplete && total > 0 && done === total;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  // Leaves the vista clear, but never at the cost of splitting a word.
  const greetingWidth: ViewStyle =
    Platform.OS === 'web'
      ? { maxWidth: wide ? 420 : '58%', minWidth: 'min-content' as ViewStyle['minWidth'] }
      : { maxWidth: fontScale > 1.2 ? '100%' : wide ? 420 : '58%' };
  return (
    <View style={{ minHeight: wide ? 214 : 150, paddingHorizontal: 4, gap: wide ? 22 : 10 }}>
      <View style={greetingWidth}>
        <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>
          {dateKeyToLocalDate(todayKey).toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
          })}
        </Text>
        <Text
          accessibilityRole="header"
          style={[wide ? STUDIO_TYPE.title : STUDIO_TYPE.section, { color: palette.ink }]}
        >
          {allDone ? 'All done today' : greeting}
        </Text>
      </View>
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={
          total ? `${done} of ${total} done` : incomplete ? 'Not fully loaded' : 'Clear slate'
        }
        style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}
      >
        {total ? (
          <>
            <Text style={[bigNumber(wide ? 72 : 52), { color: palette.ink }]}>{done}</Text>
            <Text style={[STUDIO_TYPE.name, { color: palette.ink }]}>of {total} done</Text>
          </>
        ) : (
          <Text style={[STUDIO_TYPE.name, { color: palette.ink }]}>
            {incomplete ? 'Not fully loaded' : 'Clear slate'}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}

function DailySection({
  kind,
  done,
  remaining,
  hidden,
  incomplete,
  empty,
  onOpen,
  children,
}: {
  kind: 'habits' | 'tasks';
  done: number;
  remaining: number;
  /** Unfinished items the preview leaves out; the header link says so and opens them. */
  hidden: number;
  /** A failed read cannot prove that nothing is left. */
  incomplete: boolean;
  empty: string;
  onOpen: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useWorldTheme();
  const { fontScale } = useWindowDimensions();
  const title = kind === 'habits' ? 'Habits' : 'Tasks';
  const total = done + remaining;
  const status = remaining
    ? kind === 'habits'
      ? `${remaining} left today`
      : `${remaining} open`
    : incomplete
      ? 'Not fully loaded'
      : total
        ? 'All done'
        : empty;
  const link = hidden ? `${hidden} more ${hidden === 1 ? kind.slice(0, -1) : kind}` : `All ${kind}`;
  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 8,
          paddingLeft: 4,
          minHeight: STUDIO_LAYOUT.target,
        }}
      >
        <Text
          {...sectionHeadingProps(SECTION_HEADING[kind])}
          style={[
            STUDIO_TYPE.section,
            wholeWords({ text: title, fontSize: STUDIO_TYPE.section.fontSize, fontScale }),
            { color: palette.ink },
          ]}
        >
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${link}, ${total ? `${done} of ${total} done, ` : ''}${status}`}
          onPress={onOpen}
          cssInterop={false}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            flexShrink: 1,
            gap: 4,
            minHeight: STUDIO_LAYOUT.target,
            paddingLeft: 12,
            paddingRight: 4,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text style={{ ...STUDIO_TYPE.label, flexShrink: 1, color: palette.inkSoft }}>
            {total ? `${done} of ${total}` : status}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={palette.inkSoft} />
        </Pressable>
      </View>
      {children}
    </View>
  );
}

/** Activity score, rhythm and XP: a separate measure from the checklist, on demand. */
function ActivityDetails({ openByDefault }: { openByDefault: boolean }) {
  const data = useRebootData();
  const { palette } = useWorldTheme();
  const [choice, setChoice] = useState<boolean | null>(null);
  const expanded = choice ?? openByDefault;
  const days = data.mosaic28.slice(-7);
  const activeDays = days.filter((day) => day.intensity > 0).length;
  const label = { ...STUDIO_TYPE.label, color: palette.inkSoft };
  const facts = [
    ['Focus', `${data.focusMinutesToday}m`, 'today'],
    ['Nutrition', `${data.caloriesToday} kcal`, `of ${data.calorieGoal.calories}`],
    ['Workouts', `${data.workoutsThisWeek}`, 'last 7 days'],
    ['Daily energy', `${data.energyScore}%`, 'activity score'],
  ];
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Toggle daily energy and 7-day rhythm"
        aria-expanded={expanded}
        onPress={() => setChoice(!expanded)}
        style={{ minHeight: 44, alignItems: 'center', flexDirection: 'row', gap: 6 }}
      >
        <Ionicons name="pulse-outline" size={18} color={palette.inkSoft} />
        <Text style={label}>Daily energy and 7-day rhythm</Text>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={palette.inkSoft}
        />
      </Pressable>
      {expanded ? (
        <TactileCard style={{ padding: 20, gap: 20 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
            {facts.map(([name, value, scope]) => (
              <View key={name} style={{ minWidth: 132, flexGrow: 1, flexBasis: '22%' }}>
                <Text style={label}>{name}</Text>
                <Text style={{ ...STUDIO_TYPE.section, color: palette.ink }}>{value}</Text>
                <Text style={label}>{scope}</Text>
              </View>
            ))}
          </View>
          {/* Activity of any kind, drawn as on Passport; a check here would claim finished work. */}
          <View
            accessible
            accessibilityLabel={`${activeDays} active ${activeDays === 1 ? 'day' : 'days'} in the last week`}
            style={{ flexDirection: 'row', justifyContent: 'space-between', maxWidth: 420 }}
          >
            {days.map((day) => {
              const active = day.intensity > 0;
              const today = day.dateKey === data.todayKey;
              return (
                <View key={day.dateKey} style={{ alignItems: 'center', gap: 3 }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 999,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? palette.cta : palette.surfaceSubtle,
                      borderWidth: today ? 2 : 0,
                      borderColor: active ? palette.inkMuted : palette.ink,
                    }}
                  >
                    <Ionicons
                      name={active ? 'flash' : 'remove'}
                      size={16}
                      color={active ? palette.onCta : palette.inkMuted}
                    />
                  </View>
                  <Text
                    style={{
                      ...label,
                      fontWeight: today ? '700' : '500',
                      color: today ? palette.ink : palette.inkSoft,
                    }}
                  >
                    {dateKeyToLocalDate(day.dateKey).toLocaleDateString('en-US', {
                      weekday: 'narrow',
                    })}
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={{ gap: 8 }}>
            <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>
              Level {data.level}, {data.streakDays} day streak
            </Text>
            <ProgressBar
              ratio={data.xpIntoLevel / Math.max(1, data.xpForNextLevel)}
              color={palette.ink}
            />
            <Text style={label}>
              {data.xpIntoLevel} / {data.xpForNextLevel} XP to next level
            </Text>
          </View>
        </TactileCard>
      ) : null}
    </View>
  );
}

/** Starts a session, or opens the one that exists. Only this redraws while the clock runs. */
function FocusShortcut({
  onNavigate,
  onLaunchFocus,
}: Pick<TodayActions, 'onNavigate' | 'onLaunchFocus'>) {
  const { pomodoroDefaultMinutes } = useRebootData();
  const { focusPhase, focusElapsedTotalSec, focusDurationMin } = useRebootSession();
  const { label, name, starts } = focusShortcut({
    phase: focusPhase,
    elapsedSec: focusElapsedTotalSec,
    durationMin: focusDurationMin,
    defaultMinutes: pomodoroDefaultMinutes,
  });
  return (
    <TactileButton
      label={label}
      accessibilityLabel={name}
      icon={starts ? 'play' : 'timer-outline'}
      tone="surface"
      onPress={() => (starts ? onLaunchFocus() : onNavigate('pomodoro'))}
    />
  );
}

type TodayActions = {
  onNavigate: (section: AppDestination) => void;
  onLaunchFocus: (todo?: Todo | null) => void;
  onRequestDemoDay: () => void;
};

/** The shell redraws on every tick of a running clock; Today redraws when its own data does. */
export function SanctuaryHome(props: TodayActions) {
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const actions = useMemo<TodayActions>(
    () => ({
      onNavigate: (section) => latest.current.onNavigate(section),
      onLaunchFocus: (todo) => latest.current.onLaunchFocus(todo),
      onRequestDemoDay: () => latest.current.onRequestDemoDay(),
    }),
    [],
  );
  return <Today {...actions} />;
}

const Today = React.memo(function Today({
  onNavigate,
  onLaunchFocus,
  onRequestDemoDay,
}: TodayActions) {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const fx = useRebootFX();
  const wide = useDailyColumns();
  const { width } = useWindowDimensions();
  const fontScale = useTextScale();
  const showcase = wide && width >= SHOWCASE_WIDTH;
  const [createOpen, setCreateOpen] = useState(false);
  const [quickTaskText, setQuickTaskText] = useState('');
  const quickTaskInput = useRef<TextInput>(null);
  const taskSaves = useTaskSaves();
  const savingText = useRef<string | null>(null);
  const togglingIds = useRef(new Set<string>());
  // Finished work stays reviewable; it opens by itself only once nothing is left to do.
  const [shown, setShown] = useState<{ habits?: boolean; tasks?: boolean }>({});
  const day = useDayFinish(data);
  const { habits, tasks, incomplete } = day;
  const stackCards = !wide && fontScale > 1.3;
  const total = data.dueHabits.length + tasks.pending.length + tasks.completed.length;
  const done = habits.completed.length + tasks.completed.length;
  const allDone = !incomplete && total > 0 && done === total;
  // Reserve space for the other checklist, including an unabridged long first row.
  const longRows =
    habits.pending.slice(0, 2).some((h) => h.name.length > 32 || (h.unit?.length ?? 0) > 12) ||
    (tasks.pending[0]?.title.length ?? 0) > 60;
  const habitLimit = wide || !tasks.pending.length ? 6 : longRows ? 1 : 2;
  const taskLimit = wide || !habits.pending.length ? 6 : 3;

  const monument = data.almanacToday.activeMonument;
  async function changeHabit(habit: Habit, undo: boolean) {
    const target = habitTarget(habit, data.todayKey);
    const prevCount = data.todayHabitCounts[habit.id] ?? 0;
    // A finished once-a-day habit has nothing left to log; Undo sits beside it.
    if (!undo && target === 1 && prevCount >= 1) return;
    const settleFocus = followFocus();
    const others = rowNeighbours(
      habits.pending.map((item) => item.id),
      habit.id,
    );
    try {
      if (undo) {
        await day.undoCheckIn(habit);
        void settleFocus([habit.id], SECTION_HEADING.habits);
        return;
      }
      // Focus settles first so that a celebration returns to it.
      await day.checkIn(habit, (finished) =>
        finished ? settleFocus(others, SECTION_HEADING.habits) : undefined,
      );
    } catch (err) {
      fx.showError(
        undo ? 'Could not undo check-in' : 'Could not check in habit',
        getSaveFailureMessage(err, 'Please try again.'),
      );
    }
  }

  async function toggleTask(todo: Todo) {
    if (togglingIds.current.has(todo.id)) return;
    togglingIds.current.add(todo.id);
    const settleFocus = followFocus();
    const others = rowNeighbours(
      tasks.pending.map((item) => item.id),
      todo.id,
    );
    try {
      await day.toggleTask(todo, {
        onSaved: (completed) => {
          if (completed) return settleFocus(others, SECTION_HEADING.tasks);
          void settleFocus([todo.id], SECTION_HEADING.tasks);
          return undefined;
        },
        describe: () => ({
          moment: 'complete',
          title: 'Task complete',
          subtitle: todo.title,
          color: palette.blue,
          sound: 'combo',
          spark: false,
        }),
      });
    } catch (err) {
      fx.showError('Could not update task', getSaveFailureMessage(err, 'Please try again.'));
    } finally {
      togglingIds.current.delete(todo.id);
    }
  }

  async function createHabit(draft: HabitDraft) {
    await saveHabit(draft);
    fx.playSound('celebrate');
    fx.triggerBurst({
      title: 'Habit added!',
      subtitle: `${draft.name.trim()} now builds today’s ${monument.name}`,
      color: draft.color,
    });
  }

  function closeHabitEditor() {
    const settleFocus = followFocus();
    setCreateOpen(false);
    // Saving removes the button that opened the editor.
    void settleFocus([], SECTION_HEADING.habits);
  }

  /** The field empties only once the task is saved. Until then, typing the next one replaces it. */
  function addTask() {
    if (!quickTaskText.trim() || quickTaskText === savingText.current) return;
    savingText.current = quickTaskText;
    selectFieldText(quickTaskInput.current);
    void saveTask(quickTaskText);
  }

  async function saveTask(submitted: string) {
    const title = submitted.trim();
    const saved = await taskSaves.save(title, palette.blue, () =>
      data.createTodo({ title, priority: 'normal' }),
    );
    if (saved) setQuickTaskText((typed) => (typed === submitted ? '' : typed));
    if (savingText.current === submitted) savingText.current = null;
  }

  const row = {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'center',
    alignItems: 'center',
    columnGap: 8,
    minHeight: 64,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
    paddingVertical: 7,
    paddingHorizontal: 4,
  } as const;
  const titleStyle = { ...STUDIO_TYPE.name, color: palette.ink } as const;
  const note = { ...STUDIO_TYPE.label, fontWeight: '500', color: palette.inkSoft } as const;

  /** An item's mark and text. At large text the row's actions, then the mark, get their own line. */
  function rowText(text: string, gap: number, mark: React.ReactNode, body: React.ReactNode) {
    const size = { text, fontSize: titleStyle.fontSize, fontScale };
    return (
      <View
        style={{
          ...wholeWords({ ...size, beside: 44 + gap }),
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap,
        }}
      >
        {mark}
        <View style={wholeWords(size)}>{body}</View>
      </View>
    );
  }

  function habitRow(habit: Habit) {
    const count = data.todayHabitCounts[habit.id] ?? 0;
    const target = habitTarget(habit, data.todayKey);
    return (
      <View key={habit.id} nativeID={rowNativeId(habit.id)} style={row}>
        {rowText(
          habit.name,
          14,
          <HabitTile icon={habit.icon} color={habit.color || palette.green} />,
          <>
            <Text
              style={[titleStyle, count >= target ? { color: palette.inkSoft } : null]}
              numberOfLines={nameLines(habit.name, fontScale)}
            >
              {habit.name}
            </Text>
            <Text style={note}>
              {count} of {target} {habit.unit?.trim() || 'today'}
            </Text>
          </>,
        )}
        <HabitActions
          name={habit.name}
          count={count}
          target={target}
          onCheckIn={() => void changeHabit(habit, false)}
          onUndo={() => void changeHabit(habit, true)}
        />
      </View>
    );
  }

  function taskRow(todo: Todo) {
    return (
      <View key={todo.id} nativeID={rowNativeId(todo.id)} style={row}>
        {rowText(
          todo.title,
          8,
          <TaskCheckbox todo={todo} onToggle={(item) => void toggleTask(item)} />,
          <>
            <Text
              style={[
                titleStyle,
                todo.completed
                  ? { color: palette.inkSoft, textDecorationLine: 'line-through' }
                  : null,
              ]}
              numberOfLines={nameLines(todo.title, fontScale)}
            >
              {todo.title}
            </Text>
            <TaskFacts todo={todo} todayKey={data.todayKey} />
          </>,
        )}
        {!todo.completed ? (
          <TactileButton
            tone="ghost"
            size="sm"
            icon="timer-outline"
            style={{ alignSelf: 'center', marginLeft: 'auto' }}
            accessibilityLabel={`Focus on ${todo.title}`}
            onPress={() => onLaunchFocus(todo)}
          />
        ) : null}
      </View>
    );
  }

  function completedRows(kind: 'habits' | 'tasks', count: number, render: () => React.ReactNode) {
    if (!count) return null;
    const open = shown[kind] ?? allDone;
    return (
      <>
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          onPress={() => setShown({ ...shown, [kind]: !open })}
          style={{ ...row, flexWrap: 'nowrap', minHeight: 46, paddingVertical: 1 }}
        >
          <View style={{ width: 44, alignItems: 'center' }}>
            <Ionicons name="checkmark-circle" size={20} color={palette.inkSoft} />
          </View>
          <Text style={{ ...note, flex: 1 }}>{`${count} completed today`}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={palette.inkSoft} />
        </Pressable>
        {open ? render() : null}
      </>
    );
  }

  const column = wide ? { flex: 1, minWidth: 0 } : null;
  const growth = (kind: 'habits' | 'tasks') => (
    <GrowthCard
      key={`growth-${kind}`}
      kind={kind}
      wide={wide}
      stacked={stackCards}
      onPress={() => onNavigate(kind === 'habits' ? 'habits' : 'todos')}
    />
  );
  const habitSection = (
    <View key="habits" style={column}>
      <DailySection
        kind="habits"
        done={habits.completed.length}
        remaining={habits.pending.length}
        hidden={Math.max(0, habits.pending.length - habitLimit)}
        incomplete={incomplete}
        empty={data.restDayHabits.length ? 'Rest day' : 'None yet'}
        onOpen={() => onNavigate('habits')}
      >
        {habits.pending.slice(0, habitLimit).map(habitRow)}
        {completedRows('habits', habits.completed.length, () => habits.completed.map(habitRow))}
        {!data.dueHabits.length ? (
          <View style={{ ...row, justifyContent: 'space-between', rowGap: 10 }}>
            <Text style={{ ...note, flexShrink: 1 }}>
              {incomplete
                ? 'Some data could not be read. Use Retry above.'
                : data.restDayHabits.length
                  ? `${data.restDayHabits.length} resting. Nothing is scheduled today.`
                  : 'Start with one small daily habit.'}
            </Text>
            {!incomplete && !data.restDayHabits.length ? (
              <TactileButton
                label="Add a habit"
                icon="add"
                tone="ink"
                size="sm"
                onPress={() => setCreateOpen(true)}
              />
            ) : null}
          </View>
        ) : null}
      </DailySection>
    </View>
  );
  const taskSection = (
    <View key="tasks" style={column}>
      <DailySection
        kind="tasks"
        done={tasks.completed.length}
        remaining={tasks.pending.length}
        hidden={Math.max(0, tasks.pending.length - taskLimit)}
        incomplete={incomplete}
        empty="Nothing due"
        onOpen={() => onNavigate('todos')}
      >
        {tasks.pending.slice(0, taskLimit).map(taskRow)}
        <View style={{ ...row, flexWrap: 'nowrap', minHeight: 56, paddingVertical: 4 }}>
          <View style={{ width: 44, alignItems: 'center' }}>
            <Ionicons name="add" size={22} color={palette.ink} />
          </View>
          <TextInput
            ref={quickTaskInput}
            accessibilityLabel="Add a task for today"
            placeholder="Add a task"
            placeholderTextColor={palette.inkMuted}
            value={quickTaskText}
            onChangeText={setQuickTaskText}
            onSubmitEditing={addTask}
            blurOnSubmit={Platform.OS !== 'web'}
            style={{ ...STUDIO_TYPE.body, flex: 1, minWidth: 0, minHeight: 44, color: palette.ink }}
          />
          {quickTaskText.trim() ? (
            <TactileButton
              label="Add"
              tone="ink"
              size="sm"
              onPress={() => {
                focusFieldAfterPress(quickTaskInput.current);
                addTask();
              }}
            />
          ) : null}
        </View>
        {completedRows('tasks', tasks.completed.length, () => tasks.completed.map(taskRow))}
      </DailySection>
    </View>
  );

  const focusButton = <FocusShortcut onNavigate={onNavigate} onLaunchFocus={onLaunchFocus} />;

  return (
    <View style={{ gap: 10 }}>
      <DayHeader
        todayKey={data.todayKey}
        done={done}
        total={total}
        incomplete={incomplete}
        wide={wide}
      >
        {data.isEmptyWorkspace ? (
          <TactileButton
            label={data.seeding ? 'Planting...' : 'Try a Demo Day'}
            icon="sparkles"
            disabled={data.seeding}
            onPress={onRequestDemoDay}
          />
        ) : wide ? (
          focusButton
        ) : null}
      </DayHeader>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: wide ? 28 : 10 }}>
        {growth('habits')}
        {growth('tasks')}
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 28 : 8 }}>
        {!wide && !habits.pending.length && tasks.pending.length
          ? [taskSection, habitSection]
          : [habitSection, taskSection]}
      </View>
      {allDone ? (
        <Text style={[STUDIO_TYPE.name, { paddingHorizontal: 4, color: palette.inkSoft }]}>
          Everything for today is done. The rest of the day is yours.
        </Text>
      ) : null}
      {wide ? null : focusButton}
      <ActivityDetails openByDefault={showcase} />
      <HabitEditorDialog
        visible={createOpen}
        title="New Habit"
        mode="create"
        initialDraft={NEW_HABIT_DRAFT}
        onSave={createHabit}
        onClose={closeHabitEditor}
      />
    </View>
  );
});
