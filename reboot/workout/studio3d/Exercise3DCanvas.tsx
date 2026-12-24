import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useWorldTheme } from '@/reboot/theme';
import type { ExerciseDemoEntry } from '@/reboot/workout/exerciseLibrary';
import type { ExerciseAngleId } from '@/reboot/workout/studio3d/cameraAngles';
import type { FigureInsets } from '@/reboot/workout/studio3d/gymScene';
import {
  LiveExerciseView,
  type DemoPlaybackSpeed,
  type RepPhase,
} from '@/reboot/workout/studio3d/liveExercise';

/** Shown instead of movement when the user asked for less of it. */
const STILL_MOMENT = 0.42;

/**
 * The exercise figure, filling its card and standing inside `insets`. Drag to turn it, flick to
 * spin it, tap to see more reps. Phone apps and browsers without WebGL show a quiet icon.
 */
export function Exercise3DCanvas({
  exercise,
  insets,
  angle = { id: 'three_quarter', press: 0 },
  playing: wantsPlay,
  playSeconds = null,
  speed = 1,
  showMuscles = true,
  holdAt = null,
  onPhaseChange,
  onFallbackChange,
}: {
  exercise: ExerciseDemoEntry;
  insets: FigureInsets;
  /** `press` counts choices, so choosing the same angle again also returns to it. */
  angle?: { id: ExerciseAngleId; press: number };
  /** Unset, the figure moves unless the user asked for less movement. */
  playing?: boolean;
  /** Rests after about this long. Without it the figure keeps moving while it is on screen. */
  playSeconds?: number | null;
  speed?: DemoPlaybackSpeed;
  showMuscles?: boolean;
  holdAt?: number | null;
  onPhaseChange?: (phase: RepPhase) => void;
  onFallbackChange?: (fallback: boolean) => void;
}) {
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  const host = useRef<HTMLDivElement | null>(null);
  const live = useRef<LiveExerciseView | null>(null);
  const [failed, setFailed] = useState(Platform.OS !== 'web');
  const { left, top, right, bottom } = insets;
  const { isDark } = palette;
  const label = `${exercise.name} in 3D. Drag or use the arrow keys to turn it.`;
  const playing = wantsPlay ?? !reduceMotion;
  const calmHold = holdAt ?? (reduceMotion && !playing ? STILL_MOMENT : null);
  const props = {
    exercise,
    angle,
    playback: { playing, playSeconds, speed, showMuscles, holdAt: calmHold },
    box: { left, top, right, bottom },
    calm: reduceMotion,
    label,
    onPhaseChange,
    onFallbackChange,
  };
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => live.current?.setExercise(exercise), [exercise]);
  useEffect(() => {
    live.current?.canvas.setAttribute('aria-label', label);
  }, [label]);
  useEffect(() => live.current?.setAngle(angle.id), [angle.id, angle.press]);
  useEffect(() => live.current?.setCalm(reduceMotion), [reduceMotion]);
  useEffect(
    () => live.current?.setPlayback({ playing, playSeconds, speed, showMuscles, holdAt: calmHold }),
    [playing, playSeconds, speed, showMuscles, calmHold],
  );
  useEffect(() => {
    const box = host.current;
    if (box) live.current?.resize(box.clientWidth, box.clientHeight, { left, top, right, bottom });
  }, [left, top, right, bottom]);
  useEffect(() => {
    latest.current.onFallbackChange?.(failed);
  }, [failed]);

  useEffect(() => {
    const box = host.current;
    if (failed || !box) return undefined;
    let disconnect: (() => void) | undefined;
    // After the first paint, so opening the studio never waits for the scene.
    const start = window.setTimeout(() => {
      const now = latest.current;
      let view: LiveExerciseView;
      try {
        view = new LiveExerciseView(now.exercise, now.playback, isDark, now.calm);
      } catch {
        setFailed(true);
        return;
      }
      live.current = view;
      view.onPhase = (phase) => latest.current.onPhaseChange?.(phase);
      if (now.angle.id !== 'three_quarter') view.setAngle(now.angle.id);
      const { canvas } = view;
      canvas.tabIndex = 0;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', now.label);
      Object.assign(canvas.style, {
        display: 'block',
        width: '100%',
        height: '100%',
        cursor: 'grab',
        touchAction: 'pan-y',
        outlineOffset: '-4px',
        borderRadius: 'inherit',
      });
      box.appendChild(canvas);
      const fit = () => view.resize(box.clientWidth, box.clientHeight, latest.current.box);
      fit();
      const sizes = new ResizeObserver(fit);
      sizes.observe(box);
      let onScreen = false;
      const update = () => view.setVisible(onScreen && !document.hidden);
      const sight = new IntersectionObserver((entries) => {
        onScreen = entries.some((entry) => entry.isIntersecting);
        update();
      });
      sight.observe(box);
      document.addEventListener('visibilitychange', update);
      disconnect = () => {
        sizes.disconnect();
        sight.disconnect();
        document.removeEventListener('visibilitychange', update);
        view.dispose();
        live.current = null;
      };
    }, 0);
    return () => {
      window.clearTimeout(start);
      disconnect?.();
    };
  }, [isDark, failed]);

  if (failed) {
    return (
      <View
        aria-hidden
        pointerEvents="none"
        style={{
          position: 'absolute',
          ...insets,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="barbell-outline" size={96} color={palette.claySoft} />
      </View>
    );
  }
  return (
    <div
      ref={host}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        borderRadius: 'inherit',
      }}
    />
  );
}
