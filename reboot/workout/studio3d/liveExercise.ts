import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseLibrary';
import {
  EXERCISE_CAMERA_ANGLES,
  type ExerciseAngleId,
} from '@/reboot/workout/studio3d/cameraAngles';
import { GymScene, type FigureInsets, type FigureView } from '@/reboot/workout/studio3d/gymScene';

export type DemoPlaybackSpeed = 0.5 | 1 | 1.5;
export type RepPhase = 0 | 1 | 2 | 3;

export type ExercisePlayback = {
  playing: boolean;
  speed: DemoPlaybackSpeed;
  showMuscles: boolean;
  /** Holds one moment of the rep, from 0 to 1, instead of playing. */
  holdAt: number | null;
  /** Stops at the end of a rep after this many seconds. A tap starts it again. */
  playSeconds: number | null;
};

/** Finger travel that still counts as a tap. */
const TAP_SLOP = 7;
const TURN = 0.0125;
const TILT = 0.006;
const TILT_RANGE = [0.6, 1.52] as const;
const MAX_SPIN = 9;
/** Closest the camera comes, as a share of the exercise's own distance. */
const CLOSEST = 0.9;

export function homeTheta(exercise: ExerciseDemoEntry, angle: ExerciseAngleId): number {
  const own = {
    three_quarter: exercise.threeQuarterTheta,
    side: exercise.sideTheta,
    front: exercise.frontTheta,
    rear: exercise.rearTheta,
  }[angle];
  return own ?? EXERCISE_CAMERA_ANGLES[angle].theta;
}

/** One moving figure on a clear canvas. Drag turns it, a flick spins it, a tap plays more reps. */
export class LiveExerciseView {
  readonly canvas: HTMLCanvasElement;
  onPhase: (phase: RepPhase) => void = () => undefined;
  private readonly gym: GymScene;
  private exercise: ExerciseDemoEntry;
  private playback: ExercisePlayback;
  private angle: ExerciseAngleId = 'three_quarter';
  private insets: FigureInsets = { left: 0, top: 0, right: 0, bottom: 0 };
  private width = 0;
  private height = 0;
  private view: FigureView = { radius: 3, x: 0, y: 0 };
  private targetView: FigureView = this.view;
  private zoom = 1;
  private theta = 0;
  private targetTheta = 0;
  private phi = 1.24;
  private targetPhi = 1.24;
  private spin = 0;
  private dragging = false;
  private elapsed = 0;
  private played = 0;
  private resting = false;
  private phase = -1;
  private visible = false;
  private dirty = true;
  private last = 0;
  private frame = 0;
  private pause: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private readonly listeners = new AbortController();

  constructor(
    exercise: ExerciseDemoEntry,
    playback: ExercisePlayback,
    dark: boolean,
    private calm: boolean,
  ) {
    this.gym = new GymScene(dark, Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)));
    this.canvas = this.gym.renderer.domElement;
    this.exercise = exercise;
    this.playback = playback;
    this.targetTheta = homeTheta(exercise, this.angle);
    this.theta = this.targetTheta - (calm ? 0 : 0.6);
    this.listen();
  }

  setExercise(exercise: ExerciseDemoEntry) {
    if (exercise.id === this.exercise.id) return;
    this.exercise = exercise;
    this.elapsed = 0;
    this.phase = -1;
    this.spin = 0;
    this.zoom = 1;
    this.wakeUp();
    this.aim();
    // The new figure turns in to its best side, already the right size.
    this.theta = this.targetTheta - (this.calm ? 0 : 0.45);
    this.phi = this.targetPhi;
    this.view = this.targetView;
  }

  setAngle(angle: ExerciseAngleId) {
    this.angle = angle;
    this.spin = 0;
    this.zoom = 1;
    // Turns the short way round after free spinning.
    this.theta = Math.atan2(Math.sin(this.theta), Math.cos(this.theta));
    this.aim();
  }

  setPlayback(playback: ExercisePlayback) {
    this.playback = playback;
    this.wakeUp();
  }

  setCalm(calm: boolean) {
    this.calm = calm;
    this.schedule();
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    if (visible) {
      this.dirty = true;
      this.schedule();
    } else this.cancel();
  }

  resize(width: number, height: number, insets: FigureInsets) {
    if (width < 1 || height < 1) return;
    const first = this.width === 0;
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.gym.resize(width, height);
    } else if (
      insets.left === this.insets.left &&
      insets.top === this.insets.top &&
      insets.right === this.insets.right &&
      insets.bottom === this.insets.bottom
    ) {
      return;
    }
    this.insets = insets;
    this.fit();
    this.view = this.targetView;
    // A resized canvas is blank until it is drawn again.
    if (this.visible && !first) this.draw(0);
    this.dirty = true;
    this.schedule();
  }

  dispose() {
    this.disposed = true;
    this.cancel();
    this.listeners.abort();
    this.gym.dispose();
    this.canvas.remove();
  }

  private aim() {
    this.targetTheta = homeTheta(this.exercise, this.angle);
    this.targetPhi = EXERCISE_CAMERA_ANGLES[this.angle].phi;
    if (this.width > 0) this.fit();
    this.dirty = true;
    this.schedule();
  }

  private fit() {
    const phi = EXERCISE_CAMERA_ANGLES[this.angle].phi;
    const theta = homeTheta(this.exercise, this.angle);
    this.targetView = this.gym.fit(this.exercise, theta, phi, this.insets, CLOSEST);
  }

  private wakeUp() {
    this.played = 0;
    this.resting = false;
    this.dirty = true;
    this.schedule();
  }

  private listen() {
    const { canvas } = this;
    const { signal } = this.listeners;
    let x = 0;
    let y = 0;
    let at = 0;
    let travel = 0;
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        this.dragging = true;
        this.spin = 0;
        this.targetTheta = this.theta;
        travel = 0;
        x = event.clientX;
        y = event.clientY;
        at = event.timeStamp;
        canvas.style.cursor = 'grabbing';
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch {
          // Synthetic events have no pointer to capture.
        }
      },
      { signal },
    );
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (!this.dragging) return;
        const dx = event.clientX - x;
        const dy = event.clientY - y;
        const seconds = Math.max(4, event.timeStamp - at) / 1000;
        x = event.clientX;
        y = event.clientY;
        at = event.timeStamp;
        travel += Math.abs(dx) + Math.abs(dy);
        this.targetTheta -= dx * TURN;
        this.targetPhi = Math.max(
          TILT_RANGE[0],
          Math.min(TILT_RANGE[1], this.targetPhi - dy * TILT),
        );
        this.spin = this.spin * 0.55 + ((-dx * TURN) / seconds) * 0.45;
        this.dirty = true;
        this.schedule();
      },
      { signal },
    );
    const release = (event: PointerEvent) => {
      if (!this.dragging) return;
      this.dragging = false;
      canvas.style.cursor = 'grab';
      if (this.calm || event.timeStamp - at > 90) this.spin = 0;
      this.spin = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, this.spin));
      if (travel < TAP_SLOP && event.type === 'pointerup') this.wakeUp();
      this.schedule();
    };
    canvas.addEventListener('pointerup', release, { signal });
    canvas.addEventListener('pointercancel', release, { signal });
    canvas.addEventListener(
      'wheel',
      (event) => {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        this.zoom = Math.max(0.65, Math.min(1.55, this.zoom + Math.sign(event.deltaY) * 0.07));
        this.dirty = true;
        this.schedule();
      },
      { passive: false, signal },
    );
    canvas.addEventListener(
      'keydown',
      (event) => {
        const side = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
        if (side) {
          event.preventDefault();
          if (this.calm) this.targetTheta += side * 0.3;
          else this.spin = side * 1.6;
          this.dirty = true;
          this.schedule();
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.wakeUp();
        }
      },
      { signal },
    );
  }

  private cancel() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (this.pause !== null) clearTimeout(this.pause);
    this.pause = null;
  }

  private schedule() {
    if (this.disposed || !this.visible || this.width === 0) return;
    if (this.frame !== 0 || this.pause !== null) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  private draw(seconds: number): boolean {
    const { playback } = this;
    const moving = playback.playing && playback.holdAt === null && !this.resting;
    if (moving) {
      this.elapsed += seconds * playback.speed;
      this.played += seconds;
    }
    const pose = this.gym.pose(
      this.exercise,
      this.elapsed,
      playback.holdAt ?? undefined,
      playback.showMuscles,
    );
    if (pose.phaseIndex !== this.phase) {
      const repDone = this.phase > 0 && pose.phaseIndex === 0;
      if (repDone && playback.playSeconds !== null && this.played >= playback.playSeconds) {
        this.resting = true;
      }
      this.phase = pose.phaseIndex;
      this.onPhase(pose.phaseIndex);
    }
    if (!this.dragging && Math.abs(this.spin) > 0.02) {
      this.targetTheta += this.spin * seconds;
      this.spin *= Math.exp(-seconds * 1.7);
    } else if (!this.dragging) this.spin = 0;
    const ease = this.calm ? 1 : 1 - Math.exp(-(this.dragging || this.spin ? 26 : 6) * seconds);
    const radius = this.targetView.radius * this.zoom;
    const gaps = [
      this.targetTheta - this.theta,
      this.targetPhi - this.phi,
      radius - this.view.radius,
      (this.targetView.x - this.view.x) / 100,
      (this.targetView.y - this.view.y) / 100,
    ];
    this.theta += gaps[0] * ease;
    this.phi += gaps[1] * ease;
    this.view = {
      radius: this.view.radius + gaps[2] * ease,
      x: this.view.x + gaps[3] * 100 * ease,
      y: this.view.y + gaps[4] * 100 * ease,
    };
    this.gym.render(this.exercise, this.theta, this.phi, this.view);
    this.dirty = false;
    return (
      (moving && !this.resting) ||
      this.dragging ||
      this.spin !== 0 ||
      gaps.some((gap) => Math.abs(gap) > 0.001)
    );
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    if (this.disposed || !this.visible) return;
    const started = performance.now();
    const seconds = this.last === 0 ? 0.016 : Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.draw(seconds) && !this.dirty) {
      this.last = 0;
      return;
    }
    // On a slow machine, leave time for touches and saving between frames.
    const took = performance.now() - started;
    if (this.gym.software || took > 32) {
      this.pause = setTimeout(
        () => {
          this.pause = null;
          this.frame = requestAnimationFrame(this.tick);
        },
        Math.min(400, Math.max(32, Math.round(took * 1.5))),
      );
    } else this.frame = requestAnimationFrame(this.tick);
  };
}
