import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import {
  evalAnimalFlow,
  type AnimalFlowKind,
  type AnimalFlowStyle,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/animalFlow';
import {
  evalClinicalUpper,
  type ClinicalUpperKind,
  type ClinicalUpperStyle,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/clinicalUpper';
import {
  evalClinicalCoreHip,
  type ClinicalCoreHipKind,
  type ClinicalCoreHipStyle,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/clinicalCoreHip';
import {
  evalClinicalLower,
  type ClinicalLowerKind,
  type ClinicalLowerStyle,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/clinicalLower';
import {
  evalChairAccessible,
  type ChairAccessibleKind,
  type ChairAccessibleStyle,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/chairAndAccessible';
import type { RehabEquipKind } from '@/reboot/workout/studio3d/animations/builders2/rehab/shared';

export type RehabPrimalKind =
  | AnimalFlowKind
  | ClinicalUpperKind
  | ClinicalCoreHipKind
  | ClinicalLowerKind
  | ChairAccessibleKind;

export type RehabPrimalStyle =
  | AnimalFlowStyle
  | ClinicalUpperStyle
  | ClinicalCoreHipStyle
  | ClinicalLowerStyle
  | ChairAccessibleStyle;

export type RehabPrimalSpec = {
  kind: RehabPrimalKind;
  style?: RehabPrimalStyle;
  equip?: RehabEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

/**
 * Dispatcher for all rehab, prehab, Animal Flow, primal locomotion, and chair/accessible drills.
 * Modular evaluators live in `builders2/rehab/`.
 */
export function createRehabPrimalEvaluator(spec: RehabPrimalSpec): ExerciseEvaluator {
  const { kind, style, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;

  return (ctx) => {
    switch (kind) {
      case 'animal_loaded_beast':
      case 'animal_side_kickthrough':
      case 'animal_front_step':
      case 'animal_scorpion':
      case 'animal_crab_reach':
      case 'animal_underswitch':
        return evalAnimalFlow(ctx, {
          kind,
          style: style as AnimalFlowStyle | undefined,
          rom,
          isHold,
          variant,
        });

      case 'rehab_cervical':
      case 'rehab_scapular':
      case 'rehab_elbow_wrist':
        return evalClinicalUpper(ctx, {
          kind,
          style: style as ClinicalUpperStyle | undefined,
          equip,
          rom,
          isHold,
          variant,
        });

      case 'rehab_mcgill':
      case 'rehab_hip_glute':
      case 'rehab_restorative':
        return evalClinicalCoreHip(ctx, {
          kind,
          style: style as ClinicalCoreHipStyle | undefined,
          equip,
          rom,
          isHold,
          variant,
        });

      case 'rehab_knee_tke':
      case 'rehab_ankle_foot':
        return evalClinicalLower(ctx, {
          kind,
          style: style as ClinicalLowerStyle | undefined,
          equip,
          rom,
          isHold,
          variant,
        });

      case 'chair_lower':
      case 'chair_upper':
      case 'accessible_standing':
        return evalChairAccessible(ctx, {
          kind,
          style: style as ChairAccessibleStyle | undefined,
          equip,
          rom,
          isHold,
          variant,
        });

      default: {
        const _exhaustive: never = kind;
        return _exhaustive;
      }
    }
  };
}
