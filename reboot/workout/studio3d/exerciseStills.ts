import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseLibrary';
import { EXERCISE_CAMERA_ANGLES } from '@/reboot/workout/studio3d/cameraAngles';
import { GymScene } from '@/reboot/workout/studio3d/gymScene';
import { homeTheta } from '@/reboot/workout/studio3d/liveExercise';

const SIZE = 160;
const MARGIN = { left: 9, top: 11, right: 9, bottom: 9 };
/** The part of a rep that shows best what the exercise is. */
const TELLING_MOMENT = 0.42;
/** Browsers allow only a few 3D scenes at once, so this one leaves soon after its last picture. */
const KEEP_SCENE_MS = 6000;

const pictures = new Map<string, string>();
const waiting = new Map<string, { exercise: ExerciseDemoEntry; ready: Set<() => void> }>();
let gym: GymScene | null = null;
let unavailable = typeof document === 'undefined';
let timer: ReturnType<typeof setTimeout> | null = null;

export function cachedStill(id: string): string | null {
  return pictures.get(id) ?? null;
}

function draw(exercise: ExerciseDemoEntry): string {
  if (!gym) {
    gym = new GymScene(false, 1);
    gym.resize(SIZE, SIZE);
  }
  const theta = homeTheta(exercise, 'three_quarter');
  const { phi } = EXERCISE_CAMERA_ANGLES.three_quarter;
  const view = gym.fit(exercise, theta, phi, MARGIN, 0.6);
  gym.pose(exercise, 0, TELLING_MOMENT);
  gym.render(exercise, theta, phi, view);
  return gym.renderer.domElement.toDataURL('image/png');
}

/** Draws one picture at a time, leaving at least as long between them as each one took. */
function next() {
  const [id, job] = waiting.entries().next().value ?? [];
  if (!id || !job) {
    timer = setTimeout(() => {
      timer = null;
      gym?.dispose();
      gym = null;
    }, KEEP_SCENE_MS);
    return;
  }
  waiting.delete(id);
  const started = performance.now();
  try {
    pictures.set(id, draw(job.exercise));
  } catch {
    unavailable = true;
    waiting.clear();
    timer = null;
    return;
  }
  job.ready.forEach((notify) => notify());
  timer = setTimeout(next, Math.max(16, (performance.now() - started) * 1.5));
}

/** Asks for one exercise's picture and calls `ready` once. Returns a way to stop waiting. */
export function requestStill(exercise: ExerciseDemoEntry, ready: () => void): () => void {
  if (unavailable) return () => undefined;
  const job = waiting.get(exercise.id) ?? { exercise, ready: new Set() };
  job.ready.add(ready);
  const idle = waiting.size === 0;
  waiting.set(exercise.id, job);
  if (idle) {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(next, 60);
  }
  return () => {
    job.ready.delete(ready);
    if (job.ready.size === 0) waiting.delete(exercise.id);
  };
}
