import { describe, expect, it } from 'vitest';
import { HABIT_ICONS } from '@/features/habits/habitPresets';
import { ICON_OPTIONS, resolveHabitIconGlyph } from '@/reboot/components/habits/habitVisuals';
import { rowNeighbours } from '@/reboot/components/rowFocus';
import { describeCheckIn } from '@/reboot/habits/checkInFeedback';
import { MONUMENTS_BY_ID } from '@/reboot/progression/almanacCatalog';
import {
  computeEmbellishmentTier,
  computeStructuralStage,
} from '@/reboot/progression/almanacEngine';
import { finishMoment } from '@/reboot/screens/dailyChecklist';

const monument = MONUMENTS_BY_ID.fest_christmas_day;

/** One check-in on a four-habit day after `units` habits' worth of work. */
function checkIn(units: number, prevCount = 0, nextCount = 1, target = 1) {
  const ratio = units / 4;
  return describeCheckIn({
    almanac: {
      activeMonument: monument,
      scheduledCount: 4,
      completedUnits: units,
      structuralStage: computeStructuralStage(ratio),
      embellishmentTier: computeEmbellishmentTier(ratio).tier,
      isCollectedToday: ratio >= 0.75,
    },
    habit: { name: 'Stretch', color: '#1F7D4E', unit: null },
    target,
    prevCount,
    nextCount,
    bonusColor: '#965B00',
  });
}

describe('describeCheckIn', () => {
  it('names the festival monument when it advances and when it is collected', () => {
    const advanced = checkIn(0);
    expect(advanced.moment).toBe('stage');
    expect(advanced.title).toContain(`Stage ${computeStructuralStage(0.25)}/16`);
    expect(advanced.subtitle).toBe(`Stretch raised today’s ${monument.name}`);

    const collected = checkIn(2);
    expect(collected.moment).toBe('collected');
    expect(collected.title).toBe('Monument Complete & Collected!');
    expect(collected.subtitle).toContain(monument.name);
  });

  it('collects once, then reports the finished embellishments', () => {
    expect(checkIn(3).moment).toBe('radiant');
  });

  it('stays quiet when a check-in moves nothing', () => {
    expect(checkIn(4, 1, 2).moment).toBe('progress');
    expect(checkIn(4, 1, 2).sound).toBe('pop');
  });
});

describe('finishMoment', () => {
  const day = { incomplete: false, celebrated: false };

  it('celebrates the whole day once, whichever kind of item was last', () => {
    for (const kind of ['habit', 'task'] as const) {
      expect(finishMoment({ kind, habitsLeft: 0, tasksLeft: 0, ...day })).toBe('celebrate');
      expect(finishMoment({ kind, habitsLeft: 0, tasksLeft: 0, ...day, celebrated: true })).toBe(
        'day',
      );
    }
  });

  it('only sends a message while work is left', () => {
    expect(finishMoment({ kind: 'habit', habitsLeft: 0, tasksLeft: 3, ...day })).toBe('habits');
    expect(finishMoment({ kind: 'habit', habitsLeft: 1, tasksLeft: 0, ...day })).toBe('item');
    expect(finishMoment({ kind: 'task', habitsLeft: 1, tasksLeft: 0, ...day })).toBe('item');
  });

  it('claims nothing after a failed read', () => {
    expect(
      finishMoment({
        kind: 'habit',
        habitsLeft: 0,
        tasksLeft: 0,
        incomplete: true,
        celebrated: false,
      }),
    ).toBe('item');
  });
});

describe('habit icons', () => {
  it('offers each drawing once under a name of its own', () => {
    expect(new Set(ICON_OPTIONS.map((o) => resolveHabitIconGlyph(o.id))).size).toBe(
      ICON_OPTIONS.length,
    );
    expect(new Set(ICON_OPTIONS.map((o) => o.label)).size).toBe(ICON_OPTIONS.length);
  });

  it('can show every stored icon as selected in the picker', () => {
    const offered = new Set(ICON_OPTIONS.map((o) => resolveHabitIconGlyph(o.id)));
    for (const icon of HABIT_ICONS) expect(offered).toContain(resolveHabitIconGlyph(icon));
  });
});

describe('rowNeighbours', () => {
  it('prefers the rows after the one that left, then the nearest one before', () => {
    expect(rowNeighbours(['a', 'b', 'c', 'd'], 'b')).toEqual(['c', 'd', 'a']);
    expect(rowNeighbours(['a', 'b', 'c'], 'c')).toEqual(['b', 'a']);
    expect(rowNeighbours(['a'], 'a')).toEqual([]);
  });
});
