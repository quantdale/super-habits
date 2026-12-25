import { ROW_MOVES } from '@/reboot/workout/studio3d/animations/builders/pull/rows';
import {
  runRecipe,
  type PullRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';

/** Pulling variations with a recipe or an evaluator of their own. */
const RECIPES = { ...ROW_MOVES };

export type PullMove = keyof typeof RECIPES;

export function createPullMove(move: PullMove): ExerciseEvaluator {
  const recipe: PullRecipe = RECIPES[move]();
  return (ctx) => runRecipe(recipe, ctx);
}
