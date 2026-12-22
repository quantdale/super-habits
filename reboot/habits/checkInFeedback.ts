import type { Habit } from '@/core/db/types';
import {
  COLLECTIBLE_THRESHOLD,
  MAX_STRUCTURAL_STAGES,
  computeEmbellishmentTier,
  computeStructuralStage,
  type TodayAlmanacState,
} from '@/reboot/progression/almanacEngine';
import type { SoundKind } from '@/reboot/rebootFxContext';

const EMBELLISHMENT_TIER_NAMES = ['Landscape', 'Light', 'Motion', 'Radiance'] as const;

export type CheckInFeedback = {
  /** What this check-in did, most important first. `progress` earns a sound and no message. */
  moment: 'collected' | 'radiant' | 'flourish' | 'stage' | 'complete' | 'progress';
  title: string;
  subtitle: string;
  color: string;
  sound: SoundKind;
  spark: boolean;
};

/** What one check-in did for the habit and today's monument, in the words every studio uses. */
export function describeCheckIn({
  almanac,
  habit,
  target,
  prevCount,
  nextCount,
  bonusColor,
}: {
  /** Today's monument before the check-in. */
  almanac: Pick<
    TodayAlmanacState,
    | 'activeMonument'
    | 'scheduledCount'
    | 'completedUnits'
    | 'structuralStage'
    | 'embellishmentTier'
    | 'isCollectedToday'
  >;
  habit: Pick<Habit, 'name' | 'color' | 'unit'>;
  target: number;
  prevCount: number;
  nextCount: number;
  bonusColor: string;
}): CheckInFeedback {
  const monument = almanac.activeMonument;
  const credit = Math.min(1, nextCount / target) - Math.min(1, prevCount / target);
  const ratio = Math.min(
    1,
    (almanac.completedUnits + Math.max(0, credit)) / Math.max(1, almanac.scheduledCount),
  );
  const stage = computeStructuralStage(ratio);
  const { tier } = computeEmbellishmentTier(ratio);
  const radiant = tier === 4 && almanac.embellishmentTier < 4;
  const color = habit.color || monument.accentHex;

  if (!almanac.isCollectedToday && ratio >= COLLECTIBLE_THRESHOLD) {
    return {
      moment: 'collected',
      title: 'Monument Complete & Collected!',
      subtitle: radiant
        ? `${monument.name} added to your Passport — plus Full Radiance bonus unlocked!`
        : `${monument.name} added to your Passport!`,
      color: monument.accentHex,
      sound: 'celebrate',
      spark: true,
    };
  }
  if (radiant) {
    return {
      moment: 'radiant',
      title: 'Full Radiance Bonus Unlocked! ✨',
      subtitle: `${monument.name} · ${monument.embellishmentLabels[3]}`,
      color: monument.accentHex,
      sound: 'celebrate',
      spark: true,
    };
  }
  if (tier > almanac.embellishmentTier) {
    const name = EMBELLISHMENT_TIER_NAMES[tier - 1];
    return {
      moment: 'flourish',
      title: `+Bonus: ${monument.embellishmentLabels[tier - 1] ?? name}!`,
      subtitle: `${name} flourish (+${tier}/4) on ${monument.name}`,
      color: bonusColor,
      sound: 'chime',
      spark: true,
    };
  }
  if (stage > almanac.structuralStage) {
    return {
      moment: 'stage',
      title: `Stage ${stage}/${MAX_STRUCTURAL_STAGES} · ${monument.stageLabels[stage - 1]}`,
      subtitle: `${habit.name} raised today’s ${monument.name}`,
      color,
      sound: 'combo',
      spark: false,
    };
  }
  const complete = prevCount < target && nextCount >= target;
  return {
    moment: complete ? 'complete' : 'progress',
    title: `${habit.name} complete!`,
    subtitle: `${nextCount}/${target} ${habit.unit?.trim() || 'done'} today`,
    color,
    sound: complete ? 'combo' : 'pop',
    spark: false,
  };
}
