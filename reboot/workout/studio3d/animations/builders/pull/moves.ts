import { CABLE_ROW_MOVES } from '@/reboot/workout/studio3d/animations/builders/pull/cableRows';
import { CABLE_MOVES } from '@/reboot/workout/studio3d/animations/builders/pull/cables';
import { FLOOR_MOVES } from '@/reboot/workout/studio3d/animations/builders/pull/floor';
import { HANG_MOVES } from '@/reboot/workout/studio3d/animations/builders/pull/hangs';
import { LEVER_MOVES } from '@/reboot/workout/studio3d/animations/builders/pull/levers';
import { ROW_MOVES } from '@/reboot/workout/studio3d/animations/builders/pull/rows';
import {
  runRecipe,
  type PullRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';

/** Pulling variations with a recipe or an evaluator of their own. */
const RECIPES = {
  ...ROW_MOVES,
  ...CABLE_MOVES,
  ...CABLE_ROW_MOVES,
} satisfies Record<string, () => PullRecipe>;
const EVALUATORS = { ...HANG_MOVES, ...LEVER_MOVES, ...FLOOR_MOVES } satisfies Record<
  string,
  ExerciseEvaluator
>;

export type PullMove = keyof typeof RECIPES | keyof typeof EVALUATORS;

const isRecipe = (move: PullMove): move is keyof typeof RECIPES => move in RECIPES;

export function createPullMove(move: PullMove): ExerciseEvaluator {
  if (!isRecipe(move)) return EVALUATORS[move];
  const recipe: PullRecipe = RECIPES[move]();
  return (ctx) => runRecipe(recipe, ctx);
}
