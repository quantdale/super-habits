import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  MUSCLE_LABELS,
  getRelatedExercises,
  type ExerciseDemoEntry,
} from '@/reboot/workout/exerciseLibrary';
import {
  EXERCISE_CAMERA_ANGLES,
  type ExerciseAngleId,
} from '@/reboot/workout/studio3d/cameraAngles';
import {
  Exercise3DCanvas,
  type DemoPlaybackSpeed,
} from '@/reboot/workout/studio3d/Exercise3DCanvas';
import {
  hasMigratedShanimClipSync,
  loadShanimManifest,
} from '@/reboot/workout/studio3d/clipLoader';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';

const ANGLE_ORDER: ExerciseAngleId[] = ['three_quarter', 'side', 'front', 'rear'];
const DEFAULT_PHASE_SCRUB_POINTS: readonly [number, number, number, number] = [
  0.18, 0.44, 0.68, 0.92,
];

function nextSpeed(cur: DemoPlaybackSpeed): DemoPlaybackSpeed {
  if (cur === 1) return 0.5;
  if (cur === 0.5) return 1.5;
  return 1;
}

export function ExerciseDemoStage({
  exercise,
  compact = false,
  paused = false,
  positionLabel,
  onPrevExercise,
  onNextExercise,
  onSelectExercise,
  onAddToRoutine,
  onClose,
}: {
  exercise: ExerciseDemoEntry;
  compact?: boolean;
  paused?: boolean;
  positionLabel?: string;
  onPrevExercise?: () => void;
  onNextExercise?: () => void;
  onSelectExercise?: (exercise: ExerciseDemoEntry) => void;
  onAddToRoutine?: (exercise: ExerciseDemoEntry) => void;
  onClose?: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const { width: winWidth } = useWindowDimensions();
  const isNarrow = winWidth < 560;

  const [angleId, setAngleId] = useState<ExerciseAngleId>('three_quarter');
  const [angleTrigger, setAngleTrigger] = useState(0);
  const [playingState, setPlayingState] = useState<{ exId: string; playing: boolean }>({
    exId: exercise.id,
    playing: true,
  });
  const [speed, setSpeed] = useState<DemoPlaybackSpeed>(1);
  const [showMuscles, setShowMuscles] = useState(true);
  const [scrubState, setScrubState] = useState<{ exId: string; cycle01: number | null }>({
    exId: exercise.id,
    cycle01: null,
  });
  const [phaseState, setPhaseState] = useState<{ exId: string; idx: 0 | 1 | 2 | 3 }>({
    exId: exercise.id,
    idx: 0,
  });
  const [v2ScrubState, setV2ScrubState] = useState<{
    exId: string;
    points: readonly [number, number, number, number] | null;
  }>({
    exId: exercise.id,
    points: null,
  });
  const [inFallback, setInFallback] = useState(Platform.OS !== 'web');
  const [compareMode, setCompareMode] = useState<'skinned' | 'baseline' | 'split'>('skinned');
  const [manifestRev, setManifestRev] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let active = true;
    void loadShanimManifest().then(() => {
      if (active) setManifestRev((n) => n + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  const supportsSkinnedV2 = useMemo(() => {
    void manifestRev;
    return hasMigratedShanimClipSync(exercise.animId);
  }, [exercise.animId, manifestRev]);

  const playing = playingState.exId === exercise.id ? playingState.playing : true;
  const effectivePlaying = playing && !paused;
  const scrubCycle01 = scrubState.exId === exercise.id ? scrubState.cycle01 : null;
  const phaseIdx = phaseState.exId === exercise.id ? phaseState.idx : 0;
  const v2PhaseScrub = v2ScrubState.exId === exercise.id ? v2ScrubState.points : null;
  const phaseScrubPoints =
    supportsSkinnedV2 && compareMode !== 'baseline' && v2PhaseScrub
      ? v2PhaseScrub
      : DEFAULT_PHASE_SCRUB_POINTS;

  const setPhaseIdx = (idx: 0 | 1 | 2 | 3) => setPhaseState({ exId: exercise.id, idx });

  const handlePhaseScrubPointsChange = (
    points: readonly [number, number, number, number] | null,
  ) => {
    setV2ScrubState({ exId: exercise.id, points });
  };

  const relatedExercises = useMemo(
    () => (compact || !onSelectExercise ? [] : getRelatedExercises(exercise, 4)),
    [exercise, compact, onSelectExercise],
  );

  const baseStageHeight = compact ? 256 : 348;
  const isSplitView = !compact && supportsSkinnedV2 && compareMode === 'split';
  const stageHeight = isSplitView && isNarrow ? 404 : baseStageHeight;
  const splitPaneHeight = isNarrow ? 201 : baseStageHeight;
  const activePhaseLabel = exercise.phaseLabels[phaseIdx] ?? exercise.phaseLabels[0];

  const handleTogglePlay = () => {
    playSound('tap');
    if (scrubCycle01 !== null) {
      setScrubState({ exId: exercise.id, cycle01: null });
      setPlayingState({ exId: exercise.id, playing: true });
    } else {
      setPlayingState({ exId: exercise.id, playing: !playing });
    }
  };

  const handleScrubPhase = (idx: 0 | 1 | 2 | 3) => {
    playSound('tick');
    const target = phaseScrubPoints[idx];
    if (scrubCycle01 === target) {
      setScrubState({ exId: exercise.id, cycle01: null });
      setPlayingState({ exId: exercise.id, playing: true });
    } else {
      setScrubState({ exId: exercise.id, cycle01: target });
      setPhaseState({ exId: exercise.id, idx });
      setPlayingState({ exId: exercise.id, playing: false });
    }
  };

  return (
    <View
      style={{
        borderRadius: compact ? 18 : 22,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: palette.borderStrong,
        backgroundColor: palette.surfaceRaised,
      }}
    >
      {/* FULL-BLEED 3D BIOMECHANICAL STUDIO STAGE */}
      <View
        style={{
          position: 'relative',
          width: '100%',
          height: stageHeight,
          backgroundColor: '#181E33',
        }}
      >
        {isSplitView ? (
          <View
            style={{
              flexDirection: isNarrow ? 'column' : 'row',
              width: '100%',
              height: stageHeight,
            }}
          >
            <View
              style={{
                flex: isNarrow ? undefined : 1,
                width: isNarrow ? '100%' : undefined,
                height: splitPaneHeight,
                position: 'relative',
              }}
            >
              <Exercise3DCanvas
                exercise={exercise}
                angleId={angleId}
                angleTrigger={angleTrigger}
                playing={effectivePlaying}
                speed={speed}
                showMuscles={showMuscles}
                scrubCycle01={scrubCycle01}
                rigMode="baseline"
                isDarkTheme={palette.isDark}
                height={splitPaneHeight}
                onFallbackChange={setInFallback}
              />
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  bottom: isNarrow ? 10 : 86,
                  left: 14,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 99,
                  backgroundColor: 'rgba(16, 20, 36, 0.82)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.18)',
                }}
              >
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 9,
                    color: '#FF9D8A',
                    letterSpacing: 0.5,
                  }}
                >
                  BASELINE v1
                </Text>
              </View>
            </View>
            <View
              style={{
                width: isNarrow ? '100%' : 2,
                height: isNarrow ? 2 : stageHeight,
                backgroundColor: 'rgba(255,255,255,0.22)',
              }}
            />
            <View
              style={{
                flex: isNarrow ? undefined : 1,
                width: isNarrow ? '100%' : undefined,
                height: splitPaneHeight,
                position: 'relative',
              }}
            >
              <Exercise3DCanvas
                exercise={exercise}
                angleId={angleId}
                angleTrigger={angleTrigger}
                playing={effectivePlaying}
                speed={speed}
                showMuscles={showMuscles}
                scrubCycle01={scrubCycle01}
                rigMode="skinned"
                isDarkTheme={palette.isDark}
                height={splitPaneHeight}
                onPhaseChange={setPhaseIdx}
                onPhaseScrubPointsChange={handlePhaseScrubPointsChange}
                onFallbackChange={setInFallback}
              />
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: isNarrow ? 10 : undefined,
                  bottom: isNarrow ? undefined : 86,
                  right: 14,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 99,
                  backgroundColor: 'rgba(16, 20, 36, 0.82)',
                  borderWidth: 1,
                  borderColor: 'rgba(202, 246, 58, 0.45)',
                }}
              >
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 9,
                    color: '#CAF63A',
                    letterSpacing: 0.5,
                  }}
                >
                  SKINNED v2
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <Exercise3DCanvas
            exercise={exercise}
            angleId={angleId}
            angleTrigger={angleTrigger}
            playing={effectivePlaying}
            speed={speed}
            showMuscles={showMuscles}
            scrubCycle01={scrubCycle01}
            rigMode={
              compact
                ? 'auto'
                : supportsSkinnedV2 && compareMode === 'skinned'
                  ? 'skinned'
                  : 'baseline'
            }
            isDarkTheme={palette.isDark}
            height={stageHeight}
            onPhaseChange={setPhaseIdx}
            onPhaseScrubPointsChange={handlePhaseScrubPointsChange}
            onFallbackChange={setInFallback}
          />
        )}

        {/* RIG MODE COMPARISON TOGGLE (only on full stage for V2-migrated exercises) */}
        {supportsSkinnedV2 && !inFallback && !compact ? (
          <View
            style={{
              position: 'absolute',
              bottom: 50,
              left: isNarrow ? undefined : 14,
              alignSelf: isNarrow ? 'center' : undefined,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 3,
              padding: 3,
              borderRadius: 99,
              backgroundColor: 'rgba(16, 20, 36, 0.82)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.16)',
              zIndex: 4,
            }}
          >
            {(
              [
                { id: 'skinned', label: 'Skinned v2' },
                { id: 'baseline', label: 'Baseline v1' },
                { id: 'split', label: 'Compare' },
              ] as const
            ).map((opt) => {
              const active = compareMode === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Switch 3D rig to ${opt.label}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    playSound('tick');
                    setCompareMode(opt.id);
                  }}
                  style={[
                    {
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 99,
                      backgroundColor: active
                        ? opt.id === 'baseline'
                          ? 'rgba(239, 86, 59, 0.85)'
                          : 'rgba(202, 246, 58, 0.90)'
                        : 'transparent',
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 9.5,
                      color: active
                        ? opt.id === 'baseline'
                          ? '#FFFFFF'
                          : '#111527'
                        : 'rgba(255,255,255,0.78)',
                      letterSpacing: 0.4,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* TOP-LEFT: Exercise Kicker + Live Rep Phase */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 14,
            left: 14,
            right: isNarrow ? 156 : 210,
            gap: 4,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {!isNarrow ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 99,
                  backgroundColor: 'rgba(16, 20, 36, 0.76)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.14)',
                }}
              >
                <View
                  style={{ width: 7, height: 7, borderRadius: 99, backgroundColor: '#EF563B' }}
                />
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 10,
                    color: '#FFFFFF',
                    letterSpacing: 0.6,
                  }}
                >
                  {exercise.equipment.toUpperCase()} · {exercise.difficulty.toUpperCase()}
                </Text>
              </View>
            ) : null}

            {!inFallback ? (
              <View
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 99,
                  backgroundColor:
                    scrubCycle01 !== null ? 'rgba(239, 86, 59, 0.24)' : 'rgba(202, 246, 58, 0.18)',
                  borderWidth: 1,
                  borderColor:
                    scrubCycle01 !== null ? 'rgba(239, 86, 59, 0.55)' : 'rgba(202, 246, 58, 0.36)',
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 10,
                    color: scrubCycle01 !== null ? '#FF9D8A' : '#CAF63A',
                    letterSpacing: 0.5,
                  }}
                >
                  {scrubCycle01 !== null
                    ? `INSPECT: ${activePhaseLabel}`
                    : playing
                      ? activePhaseLabel
                      : 'PAUSED'}
                </Text>
              </View>
            ) : null}
          </View>

          {!compact && !isNarrow ? (
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 22,
                  color: '#FFFFFF',
                  letterSpacing: -0.4,
                  flexShrink: 1,
                }}
              >
                {exercise.name}
              </Text>
              {positionLabel ? (
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '700',
                    fontSize: 11,
                    color: 'rgba(255,255,255,0.58)',
                  }}
                >
                  {positionLabel}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* TOP-RIGHT: Playback, Anatomy Glow, Speed, Prev/Next, Close */}
        <View
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
          }}
        >
          {!inFallback ? (
            <>
              {onPrevExercise && onNextExercise && !compact && !isNarrow ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    borderRadius: 99,
                    backgroundColor: 'rgba(16, 20, 36, 0.74)',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.16)',
                    overflow: 'hidden',
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Previous exercise"
                    onPress={() => {
                      playSound('tick');
                      onPrevExercise();
                    }}
                    style={[
                      { paddingHorizontal: 8, paddingVertical: 6 },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Ionicons name="chevron-back" size={14} color="#FFFFFF" />
                  </Pressable>
                  <View
                    style={{ width: 1, height: 14, backgroundColor: 'rgba(255,255,255,0.16)' }}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Next exercise"
                    onPress={() => {
                      playSound('tick');
                      onNextExercise();
                    }}
                    style={[
                      { paddingHorizontal: 8, paddingVertical: 6 },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
                  </Pressable>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showMuscles ? 'Hide muscle heatmap' : 'Show muscle heatmap'}
                accessibilityState={{ selected: showMuscles }}
                onPress={() => {
                  playSound('tick');
                  setShowMuscles((v) => !v);
                }}
                style={[
                  {
                    width: 32,
                    height: 32,
                    borderRadius: 99,
                    backgroundColor: showMuscles
                      ? 'rgba(239, 86, 59, 0.85)'
                      : 'rgba(16, 20, 36, 0.74)',
                    borderWidth: 1,
                    borderColor: showMuscles ? '#FF8E77' : 'rgba(255,255,255,0.18)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Ionicons name="body-outline" size={15} color="#FFFFFF" />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  playSound('tick');
                  setSpeed((s) => nextSpeed(s));
                }}
                accessibilityLabel="Toggle demonstration speed"
                style={[
                  {
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 99,
                    backgroundColor:
                      speed === 0.5
                        ? '#E49B23'
                        : speed === 1.5
                          ? '#2E7D6F'
                          : 'rgba(16, 20, 36, 0.76)',
                    borderWidth: 1,
                    borderColor:
                      speed === 0.5
                        ? '#F5C469'
                        : speed === 1.5
                          ? '#59C7B4'
                          : 'rgba(255,255,255,0.16)',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 11,
                    color: '#FFFFFF',
                  }}
                >
                  {speed === 0.5 ? '0.5×' : speed === 1.5 ? '1.5×' : '1×'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={handleTogglePlay}
                accessibilityLabel={playing ? 'Pause animation' : 'Play animation'}
                style={[
                  {
                    width: 32,
                    height: 32,
                    borderRadius: 99,
                    backgroundColor: 'rgba(16, 20, 36, 0.76)',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.18)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Ionicons name={playing ? 'pause' : 'play'} size={15} color="#FFFFFF" />
              </Pressable>
            </>
          ) : null}

          {onClose ? (
            <Pressable
              onPress={() => {
                playSound('tap');
                onClose();
              }}
              accessibilityLabel="Close form demo"
              style={[
                {
                  width: 32,
                  height: 32,
                  borderRadius: 99,
                  backgroundColor: 'rgba(16, 20, 36, 0.76)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.18)',
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons name="close" size={16} color="#FFFFFF" />
            </Pressable>
          ) : null}
        </View>

        {/* BOTTOM OVERLAYS: Orbit cue & 4 Camera Angles */}
        {!inFallback ? (
          <>
            {!isNarrow ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  bottom: 12,
                  left: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 99,
                  backgroundColor: 'rgba(16, 20, 36, 0.66)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.12)',
                }}
              >
                <Ionicons name="move-outline" size={12} color="rgba(255,255,255,0.8)" />
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 11,
                    color: 'rgba(255,255,255,0.85)',
                  }}
                >
                  Drag to orbit 360°
                </Text>
              </View>
            ) : null}

            <View
              style={{
                position: 'absolute',
                bottom: 12,
                right: isNarrow ? undefined : 14,
                alignSelf: isNarrow ? 'center' : undefined,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 3,
                padding: 4,
                borderRadius: 99,
                backgroundColor: 'rgba(16, 20, 36, 0.82)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.14)',
              }}
            >
              {ANGLE_ORDER.map((id) => {
                const active = angleId === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={`${EXERCISE_CAMERA_ANGLES[id].label} camera`}
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      playSound('tick');
                      setAngleId(id);
                      setAngleTrigger((n) => n + 1);
                    }}
                    style={[
                      {
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 99,
                        backgroundColor: active ? '#BD3D24' : 'transparent',
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 11,
                        color: active ? '#FFFFFF' : 'rgba(255,255,255,0.75)',
                      }}
                    >
                      {EXERCISE_CAMERA_ANGLES[id].label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}
      </View>

      {/* INTERACTIVE 4-PHASE BIOMECHANICAL TIMELINE SCRUBBER */}
      {!inFallback ? (
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: '#121628',
            borderBottomWidth: 1,
            borderBottomColor: palette.borderStrong,
            paddingHorizontal: 10,
            paddingVertical: 8,
            gap: 6,
          }}
        >
          {([0, 1, 2, 3] as const).map((idx) => {
            const label = exercise.phaseLabels[idx] ?? `PHASE ${idx + 1}`;
            const isCurrent = phaseIdx === idx;
            const isLocked = scrubCycle01 === phaseScrubPoints[idx];
            return (
              <Pressable
                key={idx}
                accessibilityRole="button"
                accessibilityLabel={`Inspect phase ${idx + 1}: ${label}`}
                accessibilityState={{ selected: isCurrent }}
                onPress={() => handleScrubPhase(idx)}
                style={[
                  {
                    flex: 1,
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                    borderRadius: 10,
                    backgroundColor: isLocked
                      ? 'rgba(239, 86, 59, 0.28)'
                      : isCurrent
                        ? 'rgba(202, 246, 58, 0.16)'
                        : 'rgba(255,255,255,0.04)',
                    borderWidth: 1,
                    borderColor: isLocked
                      ? '#EF563B'
                      : isCurrent
                        ? 'rgba(202, 246, 58, 0.45)'
                        : 'rgba(255,255,255,0.08)',
                    alignItems: 'center',
                    gap: 3,
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <View
                  style={{
                    width: '100%',
                    height: 3,
                    borderRadius: 99,
                    backgroundColor: isLocked
                      ? '#EF563B'
                      : isCurrent
                        ? '#CAF63A'
                        : 'rgba(255,255,255,0.16)',
                  }}
                />
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 9,
                    color: isLocked ? '#FFB09F' : isCurrent ? '#CAF63A' : 'rgba(255,255,255,0.62)',
                    letterSpacing: 0.3,
                  }}
                >
                  {idx + 1}. {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* ACTIVE MUSCLE LEGEND + FORM CUES FOOTER */}
      <View style={{ padding: compact ? 14 : 18, gap: compact ? 10 : 14 }}>
        {/* Mobile Clean Title + Prev/Next Row (zero stage overlay collision!) */}
        {!compact && isNarrow ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 20,
                  color: palette.ink,
                  letterSpacing: -0.4,
                }}
              >
                {exercise.name}
              </Text>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '700',
                  fontSize: 10,
                  color: palette.inkMuted,
                }}
              >
                {exercise.equipment.toUpperCase()} · {exercise.difficulty.toUpperCase()}
                {positionLabel ? ` · ${positionLabel}` : ''}
              </Text>
            </View>
            {onPrevExercise && onNextExercise ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Previous exercise"
                  onPress={() => {
                    playSound('tick');
                    onPrevExercise();
                  }}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 99,
                    backgroundColor: palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: palette.borderStrong,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="chevron-back" size={15} color={palette.ink} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Next exercise"
                  onPress={() => {
                    playSound('tick');
                    onNextExercise();
                  }}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 99,
                    backgroundColor: palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: palette.borderStrong,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="chevron-forward" size={15} color={palette.ink} />
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Muscle Pills + Style/Pattern/Tempo + Optional Action */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              maxWidth: '100%',
            }}
          >
            {exercise.primaryMuscles.map((m) => (
              <View
                key={`p-${m}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 99,
                  backgroundColor: palette.coralSoft,
                  borderWidth: 1,
                  borderColor: `${palette.coral}44`,
                }}
              >
                <View
                  style={{ width: 6, height: 6, borderRadius: 99, backgroundColor: '#EF563B' }}
                />
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 11,
                    color: palette.coral,
                  }}
                >
                  {MUSCLE_LABELS[m]}
                </Text>
              </View>
            ))}

            {exercise.secondaryMuscles.map((m) => (
              <View
                key={`s-${m}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 99,
                  backgroundColor: palette.amberSoft,
                  borderWidth: 1,
                  borderColor: `${palette.amber}44`,
                }}
              >
                <View
                  style={{ width: 6, height: 6, borderRadius: 99, backgroundColor: '#E8A22C' }}
                />
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 11,
                    color: palette.amberDeep,
                  }}
                >
                  {MUSCLE_LABELS[m]}
                </Text>
              </View>
            ))}
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              maxWidth: '100%',
            }}
          >
            <View
              style={{
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 99,
                backgroundColor: palette.surfaceSubtle,
              }}
            >
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 10,
                  color: palette.inkSoft,
                }}
              >
                {exercise.trainingStyle.toUpperCase()} · {exercise.movementPattern.toUpperCase()}
              </Text>
            </View>

            <View
              style={{
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 99,
                backgroundColor: palette.surfaceSubtle,
              }}
            >
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 10,
                  color: palette.inkSoft,
                }}
              >
                TEMPO {exercise.tempo}
              </Text>
            </View>

            {onAddToRoutine ? (
              <Pressable
                onPress={() => {
                  playSound('pop');
                  onAddToRoutine(exercise);
                }}
                style={[
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 99,
                    backgroundColor: palette.coral,
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Ionicons name="add" size={14} color="#FFFFFF" />
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '800',
                    fontSize: 12,
                    color: '#FFFFFF',
                  }}
                >
                  Use in Routine
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {!compact ? (
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 14,
              color: palette.inkSoft,
              lineHeight: 20,
            }}
          >
            {exercise.description}
          </Text>
        ) : null}

        {/* Form Coaching Cues */}
        <View style={{ gap: 6 }}>
          {(compact ? exercise.formCues.slice(0, 2) : exercise.formCues).map((cue, idx) => (
            <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <View
                style={{
                  width: 19,
                  height: 19,
                  borderRadius: 99,
                  backgroundColor: palette.surfaceSubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 1,
                }}
              >
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 10,
                    color: palette.coral,
                  }}
                >
                  {idx + 1}
                </Text>
              </View>
              <Text
                style={{
                  flex: 1,
                  fontFamily: SANS_FONT,
                  fontWeight: '600',
                  fontSize: compact ? 12 : 13,
                  color: palette.ink,
                  lineHeight: 18,
                }}
              >
                {cue}
              </Text>
            </View>
          ))}
        </View>

        {/* Breathing Cue + Common Form Watch-Out */}
        {!compact ? (
          <View style={{ gap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 12,
                backgroundColor: palette.surfaceSubtle,
              }}
            >
              <Ionicons name="leaf-outline" size={15} color={palette.green} />
              <Text
                style={{
                  flex: 1,
                  fontFamily: SANS_FONT,
                  fontWeight: '600',
                  fontSize: 12,
                  color: palette.inkSoft,
                }}
              >
                <Text style={{ fontWeight: '800', color: palette.ink }}>Breathing: </Text>
                {exercise.breathingCue}
              </Text>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 12,
                paddingVertical: 9,
                borderRadius: 12,
                backgroundColor: palette.surfaceSubtle,
              }}
            >
              <Ionicons name="alert-circle-outline" size={15} color={palette.amberDeep} />
              <Text
                style={{
                  flex: 1,
                  fontFamily: SANS_FONT,
                  fontWeight: '600',
                  fontSize: 12,
                  color: palette.inkSoft,
                }}
              >
                <Text style={{ fontWeight: '800', color: palette.ink }}>Watch out: </Text>
                {exercise.commonMistake}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Related Exercises Quick-Jump Bar */}
        {relatedExercises.length > 0 && onSelectExercise ? (
          <View style={{ gap: 6, paddingTop: 2 }}>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 10,
                color: palette.inkMuted,
                letterSpacing: 0.6,
              }}
            >
              RELATED MOVEMENTS
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {relatedExercises.map((rel) => (
                <Pressable
                  key={rel.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Switch 3D demo to ${rel.name}`}
                  onPress={() => {
                    playSound('pop');
                    onSelectExercise(rel);
                  }}
                  style={[
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 99,
                      backgroundColor: palette.surfaceSubtle,
                      borderWidth: 1,
                      borderColor: palette.borderStrong,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Ionicons name="cube-outline" size={12} color={palette.coral} />
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '700',
                      fontSize: 12,
                      color: palette.ink,
                    }}
                  >
                    {rel.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}
