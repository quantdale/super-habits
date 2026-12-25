import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { BALLISTIC_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/ballistic';
import { GETUP_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/getups';
import { LEVER_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/levers';
import { CLUB_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/clubs';
import { OLYMPIC_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/olympic';
import { playReel, type Move } from '@/reboot/workout/studio3d/animations/builders2/kb/reel';
import {
  createOldKb,
  type OldKbSpec,
} from '@/reboot/workout/studio3d/animations/builders2/kb/oldTemp';

/**
 * Kettlebells, maces, clubs, strongman lifts, weightlifting drills and gymnastics. Every `kind` is
 * one hand-placed move, written as key poses in `kb/`.
 */
const MOVES = {
  ...BALLISTIC_MOVES,
  ...GETUP_MOVES,
  ...LEVER_MOVES,
  ...CLUB_MOVES,
  ...OLYMPIC_MOVES,
} satisfies Record<string, Move>;

export type KbStrongmanGymKind = keyof typeof MOVES;
export type KbStrongmanGymSpec = { kind: KbStrongmanGymKind; isHold?: boolean } | OldKbSpec;

const isNew = (kind: string): kind is KbStrongmanGymKind => kind in MOVES;

/** Seconds for one loop of a move. */
export const kbStrongmanGymLoopSeconds = (spec: KbStrongmanGymSpec): number =>
  isNew(spec.kind) ? MOVES[spec.kind].loop : 3.2;

export const createKbStrongmanGymEvaluator = (spec: KbStrongmanGymSpec): ExerciseEvaluator =>
  isNew(spec.kind) ? playReel(MOVES[spec.kind]) : createOldKb(spec as OldKbSpec);
