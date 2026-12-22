import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useWorldTheme } from '@/reboot/theme';
import { useRebootFX, type MilestonePayload } from '@/reboot/rebootFxContext';
import type { CheckInFeedback } from '@/reboot/habits/checkInFeedback';
import type { useRebootData } from '@/reboot/store/useRebootData';
import { FinishedArt } from './DailyList';
import { dailyHabits, dailyTasks, finishMoment } from './dailyChecklist';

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

/** What a studio may ask for beyond the item's own message. */
export type FinishOptions = {
  /** Something the item completed, such as a grown plant, shown in place of the day's art. */
  earned?: Pick<MilestonePayload, 'art' | 'accentColor' | 'ctaLabel'>;
  /** Says that the day is done without taking over the screen, still naming the item. */
  quiet?: boolean;
};

/**
 * Today's checklist and the one rule for marking progress on it, shared by every studio that
 * can finish an item: the screen is taken over once, when nothing due today is left.
 */
export function useDayFinish(data: ReturnType<typeof useRebootData>) {
  const { palette } = useWorldTheme();
  const fx = useRebootFX();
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

  // Saves overlap when items are ticked quickly, so each one reads the day as it is by then.
  const latest = useRef({ habits, tasks, incomplete, monument, finishedArt });
  useEffect(() => {
    latest.current = { habits, tasks, incomplete, monument, finishedArt };
  });
  // Saved items the lists have not caught up with yet. Once they have, only the lists decide.
  const saved = useRef({ dayKey: data.todayKey, ids: new Set<string>() });
  useEffect(() => {
    const pending = new Set([...habits.pending, ...tasks.pending].map((item) => item.id));
    for (const id of Array.from(saved.current.ids)) {
      if (!pending.has(id)) saved.current.ids.delete(id);
    }
  });

  /** Notes a finished item and counts the unfinished work that remains today. */
  function finish(id: string) {
    if (saved.current.dayKey !== data.todayKey) {
      saved.current = { dayKey: data.todayKey, ids: new Set() };
    }
    const { ids } = saved.current;
    const pending = [...latest.current.habits.pending, ...latest.current.tasks.pending];
    if (pending.some((item) => item.id === id)) ids.add(id);
    const left = (items: readonly { id: string }[]) =>
      items.filter((item) => !ids.has(item.id)).length;
    return {
      habitsLeft: left(latest.current.habits.pending),
      tasksLeft: left(latest.current.tasks.pending),
      incomplete: latest.current.incomplete,
    };
  }

  function burst(item: CheckInFeedback) {
    fx.playSound(item.sound);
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
    id: string,
    item: CheckInFeedback,
    { earned, quiet }: FinishOptions = {},
  ) {
    const left = finish(id);
    const { tasksLeft } = left;
    const now = latest.current;
    const moment = finishMoment({
      kind,
      ...left,
      celebrated: (quiet && !earned) || wasCelebrated(data.todayKey),
    });
    const allHabits = now.habits.pending.length + now.habits.completed.length;
    const all = allHabits + now.tasks.pending.length + now.tasks.completed.length;
    const built = `${now.monument.name} is complete`;
    if (moment === 'celebrate') {
      rememberCelebration(data.todayKey);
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
      burst(item);
      return;
    }
    burst({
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
    });
  }

  /** Marks a check-in, whether or not it finished the habit. */
  function announceCheckIn(habitId: string, feedback: CheckInFeedback, justFinished: boolean) {
    if (justFinished) announceFinish('habit', habitId, feedback);
    else if (feedback.moment === 'progress') fx.playSound(feedback.sound);
    else burst(feedback);
  }

  /** Forgets a finished item after an undo. */
  function reopen(id: string) {
    saved.current.ids.delete(id);
  }

  return {
    habits,
    tasks,
    incomplete,
    finishedArt,
    announceFinish,
    announceCheckIn,
    reopen,
  };
}
