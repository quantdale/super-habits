import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { STUDIO_LAYOUT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { STUDIO_ART } from '@/reboot/assets';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { GlossyProgressBar, TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import { HabitActions } from '@/reboot/components/habits/HabitRow';
import { HabitEditorDialog } from '@/reboot/components/habits/HabitEditorDialog';
import { HabitProgressMedallion } from '@/reboot/components/habits/HabitProgressMedallion';
import {
  followFocus,
  rowNativeId,
  rowNeighbours,
  sectionHeadingProps,
} from '@/reboot/components/rowFocus';
import { describeCheckIn, type CheckInFeedback } from '@/reboot/habits/checkInFeedback';
import { NEW_HABIT_DRAFT, type HabitDraft } from '@/reboot/habits/habitGarden';
import { saveHabit } from '@/reboot/store/saveHabit';
import { dateKeyToLocalDate } from '@/lib/time';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import type { AppDestination } from '@/core/providers/navigationContext';
import type { Habit, Todo } from '@/core/db/types';
import { DailyArt, FinishedArt, TaskCheckbox, TaskFacts } from './DailyList';
import { dailyHabits, dailyTasks, finishMoment, habitTarget } from './dailyChecklist';
import { useDailyColumns } from './useDailyColumns';

// Each world's vista, with the sky colour it fades into behind the text.
const VISTAS = {
  atelier: { art: STUDIO_ART.heroValleyDay, sky: '#F6F1E6' },
  obsidian: { art: STUDIO_ART.heroValleyNight, sky: '#171B34' },
  terrarium: { art: STUDIO_ART.heroValleyMoss, sky: '#E7EFE7' },
  sunset: { art: STUDIO_ART.heroValleyCanyon, sky: '#FBF0E2' },
} as const;

/** Wide enough that the page would otherwise leave its lower half empty. */
const SHOWCASE_WIDTH = 1440;

const SECTION_HEADING = { habits: 'today-habits-heading', tasks: 'today-tasks-heading' } as const;

/** The day whose full celebration has been shown, kept while studios unmount and remount. */
const celebration = { dayKey: '' };

/** Date, greeting and today's checklist total, set in the current world. */
function DayHeader({
  todayKey,
  done,
  total,
  incomplete,
  wide,
  showcase,
  finishedArt,
  children,
}: {
  todayKey: string;
  done: number;
  total: number;
  incomplete: boolean;
  wide: boolean;
  /** Gives the vista the width that very wide windows leave free. */
  showcase: boolean;
  /** Drawn at rest once everything due is done. */
  finishedArt: (size: number) => React.ReactNode;
  children?: React.ReactNode;
}) {
  const { palette, themeId } = useWorldTheme();
  const { art, sky } = VISTAS[themeId];
  const allDone = !incomplete && total > 0 && done === total;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return (
    <TactileCard variant="hero" style={{ overflow: 'hidden', backgroundColor: sky }}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          ...(showcase ? { width: 420 } : { aspectRatio: 16 / 9, maxWidth: '100%' }),
        }}
      >
        <Image source={art} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        <LinearGradient
          colors={[sky, `${sky}00`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.42, y: 0 }}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        />
      </View>
      {allDone ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            right: wide ? (showcase ? 60 : 36) : 14,
            bottom: 0,
            justifyContent: 'center',
          }}
        >
          {finishedArt(wide ? 116 : 96)}
        </View>
      ) : null}
      <View
        style={{
          minHeight: wide ? 136 : 118,
          justifyContent: 'center',
          paddingHorizontal: wide ? 24 : 16,
          paddingVertical: 14,
          gap: 8,
        }}
      >
        <View style={{ maxWidth: '72%' }}>
          <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>
            {dateKeyToLocalDate(todayKey).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </Text>
          <Text accessibilityRole="header" style={{ ...STUDIO_TYPE.title, color: palette.ink }}>
            {allDone ? 'All done today' : greeting}
          </Text>
        </View>
        <View style={{ width: '54%', maxWidth: 260, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {allDone ? <Ionicons name="checkmark-circle" size={18} color={palette.green} /> : null}
            <Text
              accessibilityLiveRegion="polite"
              style={{ ...STUDIO_TYPE.label, flexShrink: 1, color: palette.ink }}
            >
              {total ? `${done} of ${total} done` : incomplete ? 'Not fully loaded' : 'Clear slate'}
            </Text>
          </View>
          {total ? (
            <GlossyProgressBar ratio={done / total} color={palette.green} height={10} />
          ) : null}
        </View>
        {children}
      </View>
    </TactileCard>
  );
}

function DailySection({
  kind,
  done,
  remaining,
  hidden,
  incomplete,
  empty,
  growing,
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
  /** What this work builds today, named beside its art. */
  growing?: string;
  onOpen: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useWorldTheme();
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
    <TactileCard style={{ paddingHorizontal: 12, paddingBottom: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <DailyArt kind={kind} size={48} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text
              {...sectionHeadingProps(SECTION_HEADING[kind])}
              style={{ ...STUDIO_TYPE.section, flex: 1, color: palette.ink }}
            >
              {kind === 'habits' ? 'Habits' : 'Tasks'}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${link}, ${total ? `${done} of ${total} done, ` : ''}${status}`}
              onPress={onOpen}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                flexShrink: 1,
                gap: 6,
                minHeight: STUDIO_LAYOUT.target,
                // The 44pt target reaches past the line it sits on without making it taller.
                marginVertical: -10,
                paddingLeft: 12,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text style={{ ...STUDIO_TYPE.label, flexShrink: 1, color: palette.ink }}>
                {link}
              </Text>
              <Ionicons name="arrow-forward" size={16} color={palette.ink} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 }}>
            {total ? (
              <Text style={{ ...STUDIO_TYPE.label, color: palette.ink }}>{`${done}/${total}`}</Text>
            ) : null}
            <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>{status}</Text>
            {growing ? (
              // Fills what is left of this line, so a long festival name never adds a row.
              <Text
                numberOfLines={1}
                style={{
                  ...STUDIO_TYPE.label,
                  color: palette.inkSoft,
                  flexGrow: 1,
                  flexShrink: 1,
                  flexBasis: 88,
                }}
              >
                {growing}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
      {children}
    </TactileCard>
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
        <TactileCard style={{ padding: 16, gap: 14 }}>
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
                      width: 30,
                      height: 30,
                      borderRadius: 999,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? palette.volt : palette.surfaceSubtle,
                      borderWidth: today ? 2.5 : 1,
                      borderColor: today ? palette.ink : palette.border,
                    }}
                  >
                    <Ionicons
                      name={active ? 'flash' : 'remove'}
                      size={15}
                      color={active ? '#171B04' : palette.inkMuted}
                    />
                  </View>
                  <Text
                    style={{
                      ...label,
                      fontWeight: today ? '800' : '600',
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
          <View style={{ gap: 2 }}>
            <Text style={{ ...STUDIO_TYPE.body, color: palette.ink }}>
              Level {data.level} · {data.streakDays}d streak
            </Text>
            <Text style={label}>
              {data.xpIntoLevel} / {data.xpForNextLevel} XP to next level
            </Text>
          </View>
        </TactileCard>
      ) : null}
    </View>
  );
}

export function SanctuaryHome({
  onNavigate,
  onLaunchFocus,
  onRequestDemoDay,
}: {
  onNavigate: (section: AppDestination) => void;
  onLaunchFocus: (todo?: Todo | null) => void;
  onRequestDemoDay: () => void;
}) {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const fx = useRebootFX();
  const wide = useDailyColumns();
  const showcase = useWindowDimensions().width >= SHOWCASE_WIDTH;
  const [createOpen, setCreateOpen] = useState(false);
  const [quickTaskText, setQuickTaskText] = useState('');
  const [addingTask, setAddingTask] = useState(false);
  const addingTaskRef = useRef(false);
  const togglingIds = useRef(new Set<string>());
  // Finished work stays reviewable; it opens by itself only once nothing is left to do.
  const [shown, setShown] = useState<{ habits?: boolean; tasks?: boolean }>({});
  const habits = dailyHabits(data.dueHabits, data.todayHabitCounts, data.todayKey);
  const tasks = dailyTasks(data.todos, data.todayKey);
  const total = data.dueHabits.length + tasks.pending.length + tasks.completed.length;
  const done = habits.completed.length + tasks.completed.length;
  const incomplete = !!data.loadError;
  const allDone = !incomplete && total > 0 && done === total;
  // Reserve space for the other checklist, including an unabridged long first row.
  const longRows =
    habits.pending.slice(0, 2).some((h) => h.name.length > 32 || (h.unit?.length ?? 0) > 12) ||
    (tasks.pending[0]?.title.length ?? 0) > 60;
  const habitLimit = wide || !tasks.pending.length ? 6 : longRows ? 1 : 2;
  const taskLimit = wide || !habits.pending.length ? 6 : 3;

  const monument = data.almanacToday.activeMonument;
  const { activePlant } = data.taskConservatory;
  const finishedArt = (size: number) => (
    <FinishedArt
      monument={data.dueHabits.length ? monument : null}
      plant={tasks.completed.length || !data.dueHabits.length ? activePlant : null}
      size={size}
    />
  );

  // Saves overlap when items are ticked quickly, so each one reads the day as it is by then.
  const latest = useRef({ habits, tasks, incomplete, almanac: data.almanacToday, finishedArt });
  useEffect(() => {
    latest.current = { habits, tasks, incomplete, almanac: data.almanacToday, finishedArt };
  });
  const finishedHere = useRef(new Set<string>());

  /** Marks one finished item: the full celebration only when it was the last thing due today. */
  function announceFinish(kind: 'habit' | 'task', id: string, item: CheckInFeedback) {
    finishedHere.current.add(id);
    const now = latest.current;
    const unfinished = (items: readonly { id: string }[]) =>
      items.filter((other) => other.id !== id && !finishedHere.current.has(other.id)).length;
    const tasksLeft = unfinished(now.tasks.pending);
    const moment = finishMoment({
      kind,
      habitsLeft: unfinished(now.habits.pending),
      tasksLeft,
      incomplete: now.incomplete,
      celebrated: celebration.dayKey === data.todayKey,
    });
    const allHabits = now.habits.pending.length + now.habits.completed.length;
    const all = allHabits + now.tasks.pending.length + now.tasks.completed.length;
    const built = `${now.almanac.activeMonument.name} is complete`;
    if (moment === 'celebrate') {
      celebration.dayKey = data.todayKey;
      fx.triggerMilestone({
        title: 'All done today!',
        subtitle: allHabits ? `${all} of ${all} done. ${built}.` : `${all} of ${all} done.`,
        art: now.finishedArt(168),
        accentColor: palette.green,
        ctaLabel: 'Celebrate',
      });
      return;
    }
    fx.playSound(moment === 'item' ? item.sound : 'celebrate');
    fx.triggerBurst(
      moment === 'day'
        ? {
            title: 'All done today!',
            subtitle: `${all} of ${all} done`,
            color: palette.green,
            celebratePip: true,
          }
        : moment === 'habits'
          ? {
              title: 'All habits done!',
              subtitle: `${built}. ${tasksLeft} ${tasksLeft === 1 ? 'task' : 'tasks'} left.`,
              color: palette.green,
              celebratePip: true,
            }
          : {
              title: item.title,
              subtitle: item.subtitle,
              color: item.color,
              celebratePip: item.spark,
            },
    );
  }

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
    const { almanac } = latest.current;
    try {
      if (undo) {
        await data.unpopHabit(habit);
        finishedHere.current.delete(habit.id);
        fx.playSound('tap');
        void settleFocus([habit.id], SECTION_HEADING.habits);
        return;
      }
      const result = await data.popHabit(habit);
      if (!result.applied) {
        fx.showError('Not updated', `${habit.name} could not be incremented today.`);
        return;
      }
      const feedback = describeCheckIn({
        almanac,
        habit,
        target,
        prevCount,
        nextCount: result.nextCount,
        bonusColor: palette.amber,
      });
      if (result.justFinished) {
        // Focus settles first so that a celebration returns to it.
        await settleFocus(others, SECTION_HEADING.habits);
        announceFinish('habit', habit.id, feedback);
      } else {
        fx.playSound(feedback.sound);
        if (feedback.moment !== 'progress') {
          fx.triggerBurst({
            title: feedback.title,
            subtitle: feedback.subtitle,
            color: feedback.color,
            celebratePip: feedback.spark,
          });
        }
      }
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
      const completed = await data.flipTodo(todo);
      if (todo.completed || !completed) {
        finishedHere.current.delete(todo.id);
        fx.playSound('tap');
        void settleFocus([todo.id], SECTION_HEADING.tasks);
      } else {
        await settleFocus(others, SECTION_HEADING.tasks);
        announceFinish('task', todo.id, {
          moment: 'complete',
          title: 'Task complete',
          subtitle: todo.title,
          color: palette.blue,
          sound: 'combo',
          spark: false,
        });
      }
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

  async function addTask() {
    const title = quickTaskText.trim();
    if (!title || addingTaskRef.current) return;
    addingTaskRef.current = true;
    setAddingTask(true);
    try {
      await data.createTodo({ title, priority: 'normal' });
      setQuickTaskText('');
      fx.playSound('pop');
      fx.triggerBurst({ title: 'Task added', subtitle: title, color: palette.blue });
    } catch (err) {
      fx.showError('Could not add task', getSaveFailureMessage(err, 'Please try again.'));
    } finally {
      addingTaskRef.current = false;
      setAddingTask(false);
    }
  }

  const row = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingVertical: 7,
  } as const;
  const titleStyle = { ...STUDIO_TYPE.body, fontWeight: '700', color: palette.ink } as const;
  const note = { ...STUDIO_TYPE.label, color: palette.inkSoft };

  function habitRow(habit: Habit) {
    const count = data.todayHabitCounts[habit.id] ?? 0;
    const target = habitTarget(habit, data.todayKey);
    return (
      <View key={habit.id} nativeID={rowNativeId(habit.id)} style={row}>
        <HabitProgressMedallion
          icon={habit.icon}
          color={habit.color || palette.green}
          ratio={count / target}
          done={count >= target}
          size={44}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={titleStyle} numberOfLines={4}>
            {habit.name}
          </Text>
          <Text style={note}>
            {count}/{target} {habit.unit?.trim() || 'today'}
          </Text>
        </View>
        <HabitActions
          name={habit.name}
          count={count}
          target={target}
          color={habit.color || palette.green}
          onCheckIn={() => void changeHabit(habit, false)}
          onUndo={() => void changeHabit(habit, true)}
        />
      </View>
    );
  }

  function taskRow(todo: Todo) {
    return (
      <View key={todo.id} nativeID={rowNativeId(todo.id)} style={{ ...row, gap: 4 }}>
        <TaskCheckbox todo={todo} onToggle={(item) => void toggleTask(item)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={[
              titleStyle,
              todo.completed
                ? { color: palette.inkSoft, textDecorationLine: 'line-through' }
                : null,
            ]}
            numberOfLines={4}
          >
            {todo.title}
          </Text>
          <TaskFacts todo={todo} todayKey={data.todayKey} />
        </View>
        {!todo.completed ? (
          <TactileButton
            tone="ghost"
            size="sm"
            icon="timer-outline"
            style={{ alignSelf: 'center' }}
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
          style={{ ...row, minHeight: 44, paddingVertical: 4 }}
        >
          <Ionicons name="checkmark-circle" size={18} color={palette.green} />
          <Text style={{ ...note, flex: 1 }}>{`Completed today (${count})`}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={palette.inkSoft} />
        </Pressable>
        {open ? render() : null}
      </>
    );
  }

  const column = wide ? { flex: 1, minWidth: 0 } : null;
  const habitSection = (
    <View key="habits" style={column}>
      <DailySection
        kind="habits"
        done={habits.completed.length}
        remaining={habits.pending.length}
        hidden={Math.max(0, habits.pending.length - habitLimit)}
        incomplete={incomplete}
        empty={data.restDayHabits.length ? 'Rest day' : 'None yet'}
        growing={
          !data.dueHabits.length
            ? undefined
            : monument.kind === 'festival' && monument.occasionName
              ? `${monument.occasionName}: ${monument.name}`
              : monument.name
        }
        onOpen={() => onNavigate('habits')}
      >
        {habits.pending.slice(0, habitLimit).map(habitRow)}
        {completedRows('habits', habits.completed.length, () => habits.completed.map(habitRow))}
        {!data.dueHabits.length ? (
          <View style={{ ...row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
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
                tone="green"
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
        <View style={{ ...row, gap: 4, paddingVertical: 4 }}>
          <View style={{ width: 44, alignItems: 'center' }}>
            <Ionicons name="add" size={22} color={palette.blue} />
          </View>
          <TextInput
            accessibilityLabel="Add a task for today"
            placeholder="Add a task and press Enter..."
            placeholderTextColor={palette.inkMuted}
            value={quickTaskText}
            editable={!addingTask}
            onChangeText={setQuickTaskText}
            onSubmitEditing={() => void addTask()}
            style={{ ...STUDIO_TYPE.body, flex: 1, minWidth: 0, minHeight: 44, color: palette.ink }}
          />
          {quickTaskText.trim() ? (
            <TactileButton
              label={addingTask ? 'Adding...' : 'Add'}
              disabled={addingTask}
              tone="blue"
              size="sm"
              onPress={() => void addTask()}
            />
          ) : null}
        </View>
        {completedRows('tasks', tasks.completed.length, () => tasks.completed.map(taskRow))}
      </DailySection>
    </View>
  );

  const startFocus = (
    <TactileButton
      label={`Start ${data.pomodoroDefaultMinutes}m Focus`}
      icon="play"
      tone="surface"
      onPress={() => onLaunchFocus()}
    />
  );

  return (
    <View style={{ gap: STUDIO_LAYOUT.gap }}>
      <DayHeader
        todayKey={data.todayKey}
        done={done}
        total={total}
        incomplete={incomplete}
        wide={wide}
        showcase={showcase}
        finishedArt={finishedArt}
      >
        {data.isEmptyWorkspace ? (
          <TactileButton
            label={data.seeding ? 'Planting...' : 'Try a Demo Day'}
            icon="sparkles"
            tone="green"
            disabled={data.seeding}
            onPress={onRequestDemoDay}
          />
        ) : null}
        {wide ? (
          <View
            style={{
              position: 'absolute',
              right: showcase ? 446 : 268,
              top: 0,
              bottom: 0,
              justifyContent: 'center',
            }}
          >
            {startFocus}
          </View>
        ) : null}
      </DayHeader>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: STUDIO_LAYOUT.gap }}>
        {!wide && !habits.pending.length && tasks.pending.length
          ? [taskSection, habitSection]
          : [habitSection, taskSection]}
      </View>
      {wide ? null : startFocus}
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
}
