import { buildLowPolyMannequin } from '@/reboot/workout/studio3d/mannequin/lowPolyMannequin';
import type { Mannequin } from '@/reboot/workout/studio3d/mannequin/mannequinModel';

export * from '@/reboot/workout/studio3d/mannequin/mannequinModel';

/**
 * The figure shown in every exercise. To replace it, build another `Mannequin` in this folder and
 * assign it here; nothing else changes. Steps: .agents/skills/workout-exercises/SKILL.md.
 */
export const buildMannequin: () => Mannequin = buildLowPolyMannequin;
