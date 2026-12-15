import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MUSCLE_LABELS, type ExerciseDemoEntry } from '@/reboot/workout/exerciseLibrary';
import {
  EXERCISE_CAMERA_ANGLES,
  type ExerciseAngleId,
} from '@/reboot/workout/studio3d/cameraAngles';
import { Exercise3DCanvas } from '@/reboot/workout/studio3d/Exercise3DCanvas';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';

const ANGLE_ORDER: ExerciseAngleId[] = ['three_quarter', 'side', 'front'];

export function ExerciseDemoStage({
  exercise,
  compact = false,
  onAddToRoutine,
  onClose,
}: {
  exercise: ExerciseDemoEntry;
  compact?: boolean;
  onAddToRoutine?: (exercise: ExerciseDemoEntry) => void;
  onClose?: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();

  const [angleId, setAngleId] = useState<ExerciseAngleId>('three_quarter');
  const [angleTrigger, setAngleTrigger] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [phaseIdx, setPhaseIdx] = useState<0 | 1 | 2 | 3>(0);
  const [inFallback, setInFallback] = useState(Platform.OS !== 'web');

  const stageHeight = compact ? 248 : 320;
  const activePhaseLabel = exercise.phaseLabels[phaseIdx] ?? exercise.phaseLabels[0];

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
          backgroundColor: '#1A1F34',
        }}
      >
        <Exercise3DCanvas
          exercise={exercise}
          angleId={angleId}
          angleTrigger={angleTrigger}
          playing={playing}
          speed={speed}
          isDarkTheme={palette.isDark}
          height={stageHeight}
          onPhaseChange={setPhaseIdx}
          onFallbackChange={setInFallback}
        />

        {/* TOP-LEFT: Exercise Kicker + Live Rep Phase */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 14,
            left: 16,
            right: 170,
            gap: 4,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 99,
                backgroundColor: 'rgba(16, 20, 36, 0.72)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.14)',
              }}
            >
              <View style={{ width: 7, height: 7, borderRadius: 99, backgroundColor: '#EF563B' }} />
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

            {!inFallback ? (
              <View
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 99,
                  backgroundColor: 'rgba(202, 246, 58, 0.18)',
                  borderWidth: 1,
                  borderColor: 'rgba(202, 246, 58, 0.36)',
                }}
              >
                <Text
                  style={{
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 10,
                    color: '#CAF63A',
                    letterSpacing: 0.5,
                  }}
                >
                  {playing ? activePhaseLabel : 'PAUSED'}
                </Text>
              </View>
            ) : null}
          </View>

          {!compact ? (
            <Text
              numberOfLines={1}
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: 22,
                color: '#FFFFFF',
                letterSpacing: -0.4,
                marginTop: 2,
              }}
            >
              {exercise.name}
            </Text>
          ) : null}
        </View>

        {/* TOP-RIGHT: Playback Controls (hidden in static fallback mode — S06) */}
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
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  playSound('tick');
                  setSpeed((s) => (s === 1 ? 0.5 : 1));
                }}
                accessibilityLabel="Toggle demonstration speed"
                style={[
                  {
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 99,
                    backgroundColor: speed === 0.5 ? '#E49B23' : 'rgba(16, 20, 36, 0.72)',
                    borderWidth: 1,
                    borderColor: speed === 0.5 ? '#F5C469' : 'rgba(255,255,255,0.16)',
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
                  {speed === 0.5 ? '0.5× Slow' : '1×'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  playSound('tap');
                  setPlaying((p) => !p);
                }}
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

        {/* BOTTOM OVERLAYS: Orbit cue & camera angles (hidden in static fallback — S06) */}
        {!inFallback ? (
          <>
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

            <View
              style={{
                position: 'absolute',
                bottom: 12,
                right: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                padding: 4,
                borderRadius: 99,
                backgroundColor: 'rgba(16, 20, 36, 0.78)',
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
                        paddingHorizontal: 11,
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

      {/* ACTIVE MUSCLE LEGEND + FORM CUES FOOTER */}
      <View style={{ padding: compact ? 14 : 18, gap: compact ? 10 : 14 }}>
        {/* Muscle Pills + Tempo + Optional Action */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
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

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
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

        {/* Common Form Watch-Out */}
        {!compact ? (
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
        ) : null}
      </View>
    </View>
  );
}
