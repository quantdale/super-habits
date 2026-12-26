import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { TRACK_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track';

/**
 * Track & field, court, field, ice/water/winter/outdoor, archery & traditional martial arts drills,
 * dispatched per exercise from `builders/athletic/track/`.
 */
export type TrackCourtMartialSpec = {
  /** Exercise id registered in `TRACK_DRILLS`. */
  kind: string;
};

export function createTrackCourtMartialEvaluator({
  kind,
}: TrackCourtMartialSpec): ExerciseEvaluator {
  const drill = TRACK_DRILLS[kind];
  if (!drill) throw new Error(`No track/court/martial drill for "${kind}"`);
  return drill.make();
}

export const trackCourtMartialSeconds = ({ kind }: TrackCourtMartialSpec): number =>
  TRACK_DRILLS[kind]?.seconds ?? 2.4;

export const isTrackCourtMartialHold = ({ kind }: TrackCourtMartialSpec): boolean =>
  Boolean(TRACK_DRILLS[kind]?.hold);
