import { COMBAT_TRACK_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/combat';
import { CONDITIONING_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/conditioning';
import { COURT_TRACK_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/court';
import { FIELD_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/field';
import { HURDLE_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/hurdles';
import { JUMPS_THROWS_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/jumpsThrows';
import { MARTIAL_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/martial';
import { RUN_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/runs';
import type { TrackDrills } from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';
import { START_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/starts';
import { WINTER_WATER_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track/winterWater';

/** Rebuilt per-exercise track, court, field, winter/water, conditioning, combat & martial drills. */
export const TRACK_DRILLS: TrackDrills = {
  ...RUN_DRILLS,
  ...START_DRILLS,
  ...HURDLE_DRILLS,
  ...JUMPS_THROWS_DRILLS,
  ...CONDITIONING_DRILLS,
  ...COMBAT_TRACK_DRILLS,
  ...MARTIAL_DRILLS,
  ...COURT_TRACK_DRILLS,
  ...FIELD_DRILLS,
  ...WINTER_WATER_DRILLS,
};
