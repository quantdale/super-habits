import React, { useEffect, useReducer } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Habit, Todo } from '@/core/db/types';
import { useWorldTheme } from '@/reboot/theme';
import { useRebootFX, type MilestonePayload } from '@/reboot/rebootFxContext';
import { describeCheckIn, type CheckInFeedback } from '@/reboot/habits/checkInFeedback';
import { computeDailyHabitRatio } from '@/reboot/progression/almanacEngine';
import { CULTIVAR_META } from '@/reboot/progression/botanicalCatalog';
import { createSavedProgress } from '@/reboot/progression/savedProgress';
import { TASKS_PER_PLANT, plantFedBy, type FedPlant } from '@/reboot/progression/taskConservatory';
import type { useRebootData } from '@/reboot/store/useRebootData';
import { FinishedArt } from './DailyList';
import { dailyHabits, dailyTasks, finishMoment, habitTarget } from './dailyChecklist';

const CELEBRATED_KEY = 'superhabits.v3.celebratedDay';

/** The day whose full celebration has been shown. Stored, so that a reload cannot repeat it. */
let celebratedDay = '';
if (Platform.OS !== 'web') {
  void AsyncStorage.getItem(CELEBRATED_KEY)
    .then((day) => {
      celebratedDay ||= day ?? '';
    })
    .catch(() => undefined);
}

function wasCelebrated(dayKey: string) {
  if (Platform.OS === 'web') {
    try {
      celebratedDay = window.localStorage.getItem(CELEBRATED_KEY) ?? celebratedDay;
    } catch {
      // Storage is unavailable; this visit still remembers.
    }
  }
  return celebratedDay === dayKey;
}

function rememberCelebration(dayKey: string) {
  celebratedDay = dayKey;
  if (Platform.OS === 'web') {
    try {
      window.localStorage.setItem(CELEBRATED_KEY, dayKey);
    } catch {
      // As above.
    }
  } else {
    void AsyncStorage.setItem(CELEBRATED_KEY, dayKey).catch(() => undefined);
  }
}

/** Something the item completed, such as a grown plant, shown in place of the day's art. */
type Earned = Pick<MilestonePayload, 'art' | 'accentColor' | 'ctaLabel'>;

type Data = ReturnType<typeof useRebootData>;

/** Shared by every studio, since a save can outlive the screen that made it. */
const progress = createSavedProgress();
/** The lists as last drawn, whichever studio drew them. */
let shown: {
  data: Data;
  finishedArt: (size: number) => React.ReactNode;
  redraw: () => void;
} | null = null;

let awaitingDraw: (() => void)[] = [];

/** Resolves once the lists read so far are drawn, or shortly after if no studio draws them. */
function listsDrawn() {
  return new Promise<void>((resolve) => {
    awaitingDraw.push(resolve);
    setTimeout(resolve, 250);
    shown?.redraw();
  });
}

/** Finished tasks that messages have accounted for, so that a linked one is not missed. */
let countedTasks = 0;

/** While a rare message is on screen, an ordinary one may not replace it. */
const RARE_MESSAGE_MS = 2400;
let rareMessageAt = 0;

/** The day's lists with each touched item at the amount its messages have reached. */
function announcedDay(data: Data) {
  const counts = { ...data.todayHabitCounts };
  for (const { id } of data.dueHabits) counts[id] = progress.amount(id, counts[id] ?? 0);
  const todos = data.todos.map((todo): Todo => {
    const completed = progress.amount(todo.id, todo.completed) ? 1 : 0;
    if (completed === todo.completed) return todo;
    return { ...todo, completed, completed_at: completed ? new Date().toISOString() : null };
  });
  return {
    counts,
    habits: dailyHabits(data.dueHabits, counts, data.todayKey),
    tasks: dailyTasks(todos, data.todayKey),
    finishedTasks: todos.filter((todo) => todo.completed).length,
  };
}

/**
 * Today's checklist, and the one way every studio saves progress on it. Messages follow the
 * saves in order, and the screen is taken over once a day, when nothing due is left.
 */
export function useDayFinish(data: Data) {
  const { palette } = useWorldTheme();
  const fx = useRebootFX();
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const habits = dailyHabits(data.dueHabits, data.todayHabitCounts, data.todayKey);
  const tasks = dailyTasks(data.todos, data.todayKey);
  const incomplete = !!data.loadError;
  const monument = data.almanacToday.activeMonument;
  const { activePlant } = data.taskConservatory;
  const finishedArt = (size: number) => (
    <FinishedArt
      monument={data.dueHabits.length ? monument : null}
      plant={tasks.completed.length || !data.dueHabits.length ? activePlant : null}
      size={size}
    />
  );

  useEffect(() => {
    shown = { data, finishedArt, redraw };
    awaitingDraw.forEach((resolve) => resolve());
    awaitingDraw = [];
    progress.catchUp(
      (id) =>
        data.todayHabitCounts[id] ?? data.todos.find((todo) => todo.id === id)?.completed ?? 0,
    );
  });

  /** The lists as last drawn for the day this screen shows: a save can end after midnight. */
  function current() {
    return shown?.data.todayKey === data.todayKey ? shown : { data, finishedArt };
  }

  const save: typeof progress.save = (change) => {
    if (progress.idle()) countedTasks = announcedDay(current().data).finishedTasks;
    return progress.save(change);
  };

  /** The message for a plant grown since the last count, whichever item finished its last task. */
  function maturedPlant() {
    const before = countedTasks;
    countedTasks = announcedDay(current().data).finishedTasks;
    const grown = Math.floor(countedTasks / TASKS_PER_PLANT);
    if (grown <= Math.floor(before / TASKS_PER_PLANT)) return null;
    const plant = plantFedBy(grown * TASKS_PER_PLANT, activePlant);
    const cultivar = CULTIVAR_META[plant.cultivarTier];
    const color = plant.cycle >= 2 ? cultivar.rimColor : plant.species.bloomColor;
    const name =
      plant.cycle >= 2 ? `${cultivar.badgeLabel} ${plant.species.name}` : plant.species.name;
    const item: CheckInFeedback = {
      moment: 'complete',
      title: `${name} Matured!`,
      subtitle: `Plant #${plant.plantNumber} reached ${TASKS_PER_PLANT}/${TASKS_PER_PLANT}. Joined your Conservatory!`,
      color,
      sound: 'celebrate',
      spark: true,
    };
    const earned: Earned = {
      art: <FinishedArt monument={null} plant={plant} size={168} />,
      accentColor: color,
      ctaLabel: 'Admire Conservatory',
    };
    return { item, earned };
  }

  function burst(item: CheckInFeedback, rare = false) {
    fx.playSound(item.sound);
    const now = Date.now();
    if (rare) rareMessageAt = now;
    else if (now - rareMessageAt < RARE_MESSAGE_MS) return;
    fx.triggerBurst({
      title: item.title,
      subtitle: item.subtitle,
      color: item.color,
      celebratePip: item.spark,
    });
  }

  /** Marks one finished item: the full celebration only when it was the last thing due today. */
  function announceFinish(
    kind: 'habit' | 'task',
    item: CheckInFeedback,
    { earned, quiet }: { earned?: Earned; quiet?: boolean } = {},
  ) {
    const now = current();
    const day = announcedDay(now.data);
    const tasksLeft = day.tasks.pending.length;
    const moment = finishMoment({
      kind,
      habitsLeft: day.habits.pending.length,
      tasksLeft,
      incomplete: !!now.data.loadError,
      celebrated: (quiet && !earned) || wasCelebrated(now.data.todayKey),
    });
    const allHabits = now.data.dueHabits.length;
    const all = allHabits + tasksLeft + day.tasks.completed.length;
    const built = `${now.data.almanacToday.activeMonument.name} is complete`;
    if (moment === 'celebrate') {
      rememberCelebration(now.data.todayKey);
      fx.triggerMilestone(
        earned
          ? { title: item.title, subtitle: `${item.subtitle} All done today!`, ...earned }
          : {
              title: 'All done today!',
              subtitle: allHabits ? `${all} of ${all} done. ${built}.` : `${all} of ${all} done.`,
              art: now.finishedArt(168),
              accentColor: palette.green,
              ctaLabel: 'Celebrate',
            },
      );
      return;
    }
    if (moment === 'item' || earned) {
      burst(item, !!earned || item.moment === 'collected');
      return;
    }
    // Finishing the habits also says that the monument is complete, so nothing rare is lost.
    rareMessageAt = 0;
    burst(
      {
        ...item,
        title: moment === 'day' ? 'All done today!' : 'All habits done!',
        subtitle:
          moment === 'day'
            ? quiet
              ? item.subtitle
              : `${all} of ${all} done`
            : `${built}. ${tasksLeft} ${tasksLeft === 1 ? 'task' : 'tasks'} left.`,
        color: palette.green,
        sound: 'celebrate',
        spark: true,
      },
      item.moment === 'collected',
    );
  }

  /**
   * Saves one check-in and announces what it did. `onSaved` runs before the message, so that
   * focus can settle first; in a run of presses only the last one waits for it. Rejects when the
   * save fails.
   */
  function checkIn(habit: Habit, onSaved: (finished: boolean) => Promise<void> | void) {
    const target = habitTarget(habit, data.todayKey);
    return save({
      day: data.todayKey,
      id: habit.id,
      listed: data.todayHabitCounts[habit.id] ?? 0,
      run: () => data.popHabit(habit),
      // A refused check-in reports no count.
      amountAfter: ({ nextCount }, before) => nextCount || before,
      settle: async ({ result, before, after, last }) => {
        if (!result.nextCount) {
          fx.showError('Not updated', `${habit.name} could not be incremented today.`);
          return;
        }
        const finished = before < target && after >= target;
        const focusSettled = onSaved(finished);
        if (last) await focusSettled;
        // An extra press on a finished once-a-day habit adds nothing to report.
        if (after <= before) return;
        await listsDrawn();
        const now = current().data;
        const { counts } = announcedDay(now);
        const ratio = (count: number) =>
          computeDailyHabitRatio(now.habits, { ...counts, [habit.id]: count }, now.todayKey).ratio;
        const feedback = describeCheckIn({
          monument: now.almanacToday.activeMonument,
          ratioBefore: ratio(before),
          ratioAfter: ratio(after),
          habit,
          target,
          prevCount: before,
          nextCount: after,
          bonusColor: palette.amber,
        });
        const matured = maturedPlant();
        if (matured) {
          const { item, earned } = matured;
          // One message for both, since a second would replace the first.
          const { subtitle } = feedback.moment === 'collected' ? feedback : item;
          announceFinish('habit', { ...item, subtitle }, { earned });
        } else if (finished) announceFinish('habit', feedback);
        else if (feedback.moment === 'progress') fx.playSound(feedback.sound);
        else burst(feedback, feedback.moment === 'collected');
      },
    });
  }

  /** Takes one check-in back. Rejects when the save fails. */
  function undoCheckIn(habit: Habit) {
    return save({
      day: data.todayKey,
      id: habit.id,
      listed: data.todayHabitCounts[habit.id] ?? 0,
      run: () => data.unpopHabit(habit),
      amountAfter: (_, before) => Math.max(0, before - 1),
      settle: () => fx.playSound('tap'),
    });
  }

  /**
   * Completes or reopens a task. `describe` words an ordinary finish from the plant it fed; a
   * plant that matures is announced the same way everywhere. Rejects when the save fails.
   */
  function toggleTask(
    todo: Todo,
    {
      describe,
      onSaved,
      quiet,
    }: {
      describe: (plant: FedPlant) => CheckInFeedback;
      onSaved: (completed: boolean) => Promise<void> | void;
      /** Says that the day is done without taking over the screen, still naming the item. */
      quiet?: boolean;
    },
  ) {
    return save({
      day: data.todayKey,
      id: todo.id,
      listed: todo.completed,
      run: () => data.flipTodo(todo),
      amountAfter: (completed) => (completed ? 1 : 0),
      settle: async ({ before, after, last }) => {
        const focusSettled = onSaved(after === 1);
        if (last) await focusSettled;
        if (after && !before) await listsDrawn();
        const matured = maturedPlant();
        if (!after) fx.playSound('tap');
        else if (matured) announceFinish('task', matured.item, { quiet, earned: matured.earned });
        else if (!before) {
          announceFinish('task', describe(plantFedBy(countedTasks, activePlant)), { quiet });
        }
      },
    });
  }

  return { habits, tasks, incomplete, finishedArt, checkIn, undoCheckIn, toggleTask };
}
