import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { BALLISTIC_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/ballistic';
import { GETUP_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/getups';
import { LEVER_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/levers';
import { CLUB_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/clubs';
import { COMBO_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/combos';
import { OLYMPIC_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/olympic';
import { GYMNASTIC_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/gymnastics';
import { STRONGMAN_MOVES } from '@/reboot/workout/studio3d/animations/builders2/kb/strongman';
import { YOKE_MOVES, type Timed } from '@/reboot/workout/studio3d/animations/builders2/kb/yokes';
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
  ...STRONGMAN_MOVES,
  ...GYMNASTIC_MOVES,
  ...COMBO_MOVES,
} satisfies Record<string, Move>;

export type KbStrongmanGymKind = keyof typeof MOVES | keyof typeof YOKE_MOVES;
export type KbStrongmanGymSpec = { kind: KbStrongmanGymKind; isHold?: boolean } | OldKbSpec;

const isNew = (kind: string): kind is KbStrongmanGymKind => kind in MOVES || kind in YOKE_MOVES;
const find = (kind: KbStrongmanGymKind): Timed =>
  kind in YOKE_MOVES
    ? YOKE_MOVES[kind as keyof typeof YOKE_MOVES]
    : timed(MOVES[kind as keyof typeof MOVES]);
const timed = (move: Move): Timed => ({ loop: move.loop, evaluate: playReel(move) });

/** Seconds for one loop of a move. */
export const kbStrongmanGymLoopSeconds = (spec: KbStrongmanGymSpec): number =>
  isNew(spec.kind) ? find(spec.kind).loop : 3.2;

export const createKbStrongmanGymEvaluator = (spec: KbStrongmanGymSpec): ExerciseEvaluator =>
  isNew(spec.kind) ? find(spec.kind).evaluate : createOldKb(spec as OldKbSpec);
