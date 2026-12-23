import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTextScale } from '@/core/ui/useTextScale';
import { STUDIO_LAYOUT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { STUDIO_ART } from '@/reboot/assets';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootSession } from '@/reboot/store/useRebootSession';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { GlossyProgressBar, TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import { HabitActions } from '@/reboot/components/habits/HabitRow';
import { HabitEditorDialog } from '@/reboot/components/habits/HabitEditorDialog';
import { HabitProgressMedallion } from '@/reboot/components/habits/HabitProgressMedallion';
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
import { DailyArt, TaskCheckbox, TaskFacts } from './DailyList';
import { focusShortcut, habitTarget } from './dailyChecklist';
import { useDailyColumns } from './useDailyColumns';
import { useDayFinish } from './useDayFinish';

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

/** Date, greeting and today's checklist total, set in the current world. */
function DayHeader({
  todayKey,
  done,
  total,
  incomplete,
  wide,
  showcase,
  finishedArt,
  action,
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
  /** Sits between the text and the vista on wide canvases. */
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { palette, themeId } = useWorldTheme();
  const { art, sky } = VISTAS[themeId];
  const allDone = !incomplete && total > 0 && done === total;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const { fontScale } = useWindowDimensions();
  // Leaves the vista clear, but never at the cost of splitting a word.
  const greetingWidth: ViewStyle = wide
    ? {}
    : Platform.OS === 'web'
      ? { maxWidth: '72%', minWidth: 'min-content' as ViewStyle['minWidth'] }
      : { maxWidth: fontScale > 1.2 ? '100%' : '72%' };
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
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: wide ? 24 : 16,
          paddingVertical: 14,
          gap: 8,
        }}
      >
        {/* At large text the action moves below the greeting. */}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: wide ? 'auto' : 0,
          }}
        >
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: wide ? 'auto' : 0, gap: 8 }}>
            <View style={greetingWidth}>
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
            <View style={{ width: wide ? '100%' : '54%', maxWidth: 260, gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                {allDone ? (
                  <Ionicons name="checkmark-circle" size={18} color={palette.green} />
                ) : null}
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ ...STUDIO_TYPE.label, flexShrink: 1, color: palette.ink }}
                >
                  {total
                    ? `${done} of ${total} done`
                    : incomplete
                      ? 'Not fully loaded'
                      : 'Clear slate'}
                </Text>
              </View>
              {total ? (
                <GlossyProgressBar ratio={done / total} color={palette.green} height={10} />
              ) : null}
            </View>
            {children}
          </View>
          {action ? <View style={{ maxWidth: '100%' }}>{action}</View> : null}
        </View>
        {/* Room for the vista, given up before the greeting is. */}
        {wide ? <View style={{ width: showcase ? 414 : 236, flexShrink: 1000 }} /> : null}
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
    <TactileCard style={{ paddingHorizontal: 12, paddingBottom: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <DailyArt kind={kind} size={48} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 }}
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
                gap: 6,
                minHeight: STUDIO_LAYOUT.target,
                // The 44pt target reaches past the line it sits on without making it taller.
                paddingVertical: 13,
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
  const taskSaves = useRef<Promise<void>>(Promise.resolve());
  const savingText = useRef<string | null>(null);
  const togglingIds = useRef(new Set<string>());
  // Finished work stays reviewable; it opens by itself only once nothing is left to do.
  const [shown, setShown] = useState<{ habits?: boolean; tasks?: boolean }>({});
  const day = useDayFinish(data);
  const { habits, tasks, incomplete, finishedArt } = day;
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
    taskSaves.current = taskSaves.current.then(() => saveTask(quickTaskText));
  }

  async function saveTask(submitted: string) {
    const title = submitted.trim();
    try {
      await data.createTodo({ title, priority: 'normal' });
      setQuickTaskText((typed) => (typed === submitted ? '' : typed));
      fx.playSound('pop');
      fx.triggerBurst({ title: 'Task added', subtitle: title, color: palette.blue });
    } catch (err) {
      fx.showError(
        'Could not add task',
        `"${title}" was not saved. ${getSaveFailureMessage(err, 'Please try again.')}`,
      );
    } finally {
      if (savingText.current === submitted) savingText.current = null;
    }
  }

  const row = {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingVertical: 7,
  } as const;
  const titleStyle = { ...STUDIO_TYPE.body, fontWeight: '700', color: palette.ink } as const;
  const note = { ...STUDIO_TYPE.label, color: palette.inkSoft };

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
          8,
          <HabitProgressMedallion
            icon={habit.icon}
            color={habit.color || palette.green}
            ratio={count / target}
            done={count >= target}
            size={44}
          />,
          <>
            <Text style={titleStyle} numberOfLines={nameLines(habit.name, fontScale)}>
              {habit.name}
            </Text>
            <Text style={note}>
              {count}/{target} {habit.unit?.trim() || 'today'}
            </Text>
          </>,
        )}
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
        {rowText(
          todo.title,
          4,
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
          style={{ ...row, flexWrap: 'nowrap', minHeight: 44, paddingVertical: 4 }}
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
          <View style={{ ...row, justifyContent: 'space-between' }}>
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
        <View style={{ ...row, flexWrap: 'nowrap', gap: 4, paddingVertical: 4 }}>
          <View style={{ width: 44, alignItems: 'center' }}>
            <Ionicons name="add" size={22} color={palette.blue} />
          </View>
          <TextInput
            ref={quickTaskInput}
            accessibilityLabel="Add a task for today"
            placeholder="Add a task and press Enter..."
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
              tone="blue"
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
    <View style={{ gap: STUDIO_LAYOUT.gap }}>
      <DayHeader
        todayKey={data.todayKey}
        done={done}
        total={total}
        incomplete={incomplete}
        wide={wide}
        showcase={showcase}
        finishedArt={finishedArt}
        action={wide ? focusButton : null}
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
      </DayHeader>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: STUDIO_LAYOUT.gap }}>
        {!wide && !habits.pending.length && tasks.pending.length
          ? [taskSection, habitSection]
          : [habitSection, taskSection]}
      </View>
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
