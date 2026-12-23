import type { Habit } from '@/core/db/types';
import {
  COLLECTIBLE_THRESHOLD,
  MAX_STRUCTURAL_STAGES,
  computeEmbellishmentTier,
  computeStructuralStage,
} from '@/reboot/progression/almanacEngine';
import type { MonumentMeta } from '@/reboot/progression/almanacCatalog';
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
  monument,
  ratioBefore,
  ratioAfter,
  habit,
  target,
  prevCount,
  nextCount,
  bonusColor,
}: {
  monument: MonumentMeta;
  /** Share of today's habit work done without and with this check-in. */
  ratioBefore: number;
  ratioAfter: number;
  habit: Pick<Habit, 'name' | 'color' | 'unit'>;
  target: number;
  prevCount: number;
  nextCount: number;
  bonusColor: string;
}): CheckInFeedback {
  const stage = computeStructuralStage(ratioAfter);
  const { tier } = computeEmbellishmentTier(ratioAfter);
  const { tier: tierBefore } = computeEmbellishmentTier(ratioBefore);
  const radiant = tier === 4 && tierBefore < 4;
  const color = habit.color || monument.accentHex;

  if (ratioBefore < COLLECTIBLE_THRESHOLD && ratioAfter >= COLLECTIBLE_THRESHOLD) {
    return {
      moment: 'collected',
      title: 'Monument Complete & Collected!',
      subtitle: radiant
        ? `${monument.name} added to your Passport with all 4 extras!`
        : `${monument.name} added to your Passport!`,
      color: monument.accentHex,
      sound: 'celebrate',
      spark: true,
    };
  }
  if (radiant) {
    return {
      moment: 'radiant',
      title: 'All 4 extras added!',
      subtitle: `${monument.name} · ${monument.embellishmentLabels[3]}`,
      color: monument.accentHex,
      sound: 'celebrate',
      spark: true,
    };
  }
  if (tier > tierBefore) {
    const name = EMBELLISHMENT_TIER_NAMES[tier - 1];
    return {
      moment: 'flourish',
      title: `Extra ${tier} of 4: ${monument.embellishmentLabels[tier - 1] ?? name}`,
      subtitle: `Added to today’s ${monument.name}`,
      color: bonusColor,
      sound: 'chime',
      spark: true,
    };
  }
  if (stage > computeStructuralStage(ratioBefore)) {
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
