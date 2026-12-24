import React, { useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SectionHeading, TactileButton } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { pressedProps } from '@/reboot/components/pressedProps';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_RADIUS, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { ClayButton, ExerciseStage, MoveRow } from '@/reboot/workout/ExerciseStage';
import {
  MUSCLE_LABELS,
  getRelatedExercises,
  type ExerciseDemoEntry,
} from '@/reboot/workout/exerciseLibrary';
import type { ExerciseAngleId } from '@/reboot/workout/studio3d/cameraAngles';
import type { DemoPlaybackSpeed, RepPhase } from '@/reboot/workout/studio3d/liveExercise';
import { BODY_PART_NAMES, sentenceCase } from '@/reboot/workout/workoutModel';

const ANGLES: readonly { id: ExerciseAngleId; label: string }[] = [
  { id: 'three_quarter', label: 'Corner' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'rear', label: 'Back' },
];
const PHASES: readonly RepPhase[] = [0, 1, 2, 3];
/** The moment of the rep that shows each phase best. */
const PHASE_MOMENTS = [0.18, 0.44, 0.68, 0.92] as const;
const NEXT_SPEED: Record<DemoPlaybackSpeed, DemoPlaybackSpeed> = { 1: 0.5, 0.5: 1.5, 1.5: 1 };
/** The figure's own colours for working muscles. */
const PRIMARY_DOT = '#EF563B';
const SECONDARY_DOT = '#E8A22C';

function Fact({ label, value, dot }: { label: string; value: string; dot?: string }) {
  const { palette } = useWorldTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        columnGap: 16,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: palette.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {dot ? (
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} />
        ) : null}
        <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>{label}</Text>
      </View>
      <Text style={{ ...STUDIO_TYPE.name, flexShrink: 1, color: palette.ink }}>{value}</Text>
    </View>
  );
}

/** Everything about doing one exercise well: the figure from any side, its phases, and advice. */
export function ExerciseFormSheet({
  exercise,
  onSelect,
  onAddToRoutine,
  onClose,
}: {
  exercise: ExerciseDemoEntry | null;
  /** Offers similar exercises. */
  onSelect?: (exercise: ExerciseDemoEntry) => void;
  onAddToRoutine?: (exercise: ExerciseDemoEntry) => void;
  onClose: () => void;
}) {
  return (
    <V2ModalDialog
      visible={exercise !== null}
      title={exercise?.name ?? 'Exercise'}
      maxWidth={560}
      align="top"
      onClose={onClose}
      header={
        exercise ? (
          <V2DialogHeader
            title={exercise.name}
            subtitle={`${BODY_PART_NAMES[exercise.bodyPart]}, ${exercise.equipment}, ${exercise.difficulty.toLowerCase()}`}
            closeLabel="Close exercise"
            onClose={onClose}
          />
        ) : undefined
      }
      footer={
        exercise && onAddToRoutine ? (
          <TactileButton
            label="Use in a new routine"
            icon="add"
            size="lg"
            fullWidth
            onPress={() => onAddToRoutine(exercise)}
          />
        ) : undefined
      }
    >
      {exercise ? <FormGuide key={exercise.id} exercise={exercise} onSelect={onSelect} /> : null}
    </V2ModalDialog>
  );
}

function FormGuide({
  exercise,
  onSelect,
}: {
  exercise: ExerciseDemoEntry;
  onSelect?: (exercise: ExerciseDemoEntry) => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion } = useRebootFX();
  const { height } = useWindowDimensions();
  const [angle, setAngle] = useState<{ id: ExerciseAngleId; press: number }>({
    id: 'three_quarter',
    press: 0,
  });
  const [playing, setPlaying] = useState(!reduceMotion);
  const [speed, setSpeed] = useState<DemoPlaybackSpeed>(1);
  const [showMuscles, setShowMuscles] = useState(true);
  const [phase, setPhase] = useState<RepPhase>(0);
  const [held, setHeld] = useState<RepPhase | null>(null);
  const [flat, setFlat] = useState(Platform.OS !== 'web');
  const names = (list: ExerciseDemoEntry['primaryMuscles']) =>
    list.map((id) => MUSCLE_LABELS[id]).join(', ');
  const related = onSelect ? getRelatedExercises(exercise, 4) : [];

  const holdPhase = (next: RepPhase) => {
    playSound('tick');
    const release = held === next;
    setHeld(release ? null : next);
    setPlaying(release);
    setPhase(next);
  };

  return (
    <>
      <ExerciseStage
        exercise={exercise}
        style={{ height: Math.max(250, Math.min(360, height * 0.4)) }}
        canvas={{
          angle,
          playing,
          speed,
          showMuscles,
          holdAt: held === null ? null : PHASE_MOMENTS[held],
          onPhaseChange: setPhase,
          onFallbackChange: setFlat,
        }}
      >
        {flat ? (
          <Text
            style={{
              ...STUDIO_TYPE.label,
              textAlign: 'center',
              padding: 16,
              color: palette.claySoft,
            }}
          >
            The moving figure is in the web app. The steps below are the same.
          </Text>
        ) : (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, padding: 12 }}>
            <ClayButton
              icon={playing ? 'pause' : 'play'}
              accessibilityLabel={playing ? 'Pause' : 'Play'}
              onPress={() => {
                setHeld(null);
                setPlaying(held !== null || !playing);
              }}
            />
            <ClayButton
              label={`${speed}×`}
              accessibilityLabel={`Speed ${speed}, change`}
              onPress={() => setSpeed(NEXT_SPEED[speed])}
            />
            <ClayButton
              icon="body-outline"
              accessibilityLabel="Show working muscles"
              pressed={showMuscles}
              onPress={() => setShowMuscles(!showMuscles)}
            />
          </View>
        )}
      </ExerciseStage>

      {flat ? null : (
        <View style={{ gap: 12 }}>
          <View
            style={{
              flexDirection: 'row',
              padding: 4,
              borderRadius: STUDIO_RADIUS.pill,
              backgroundColor: palette.fill,
            }}
          >
            {ANGLES.map(({ id, label }) => {
              const selected = angle.id === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={`${label} view`}
                  accessibilityState={{ selected }}
                  {...pressedProps(selected)}
                  onPress={() => {
                    playSound('tick');
                    setAngle(({ press }) => ({ id, press: press + 1 }));
                  }}
                  style={[
                    {
                      flex: 1,
                      minHeight: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: STUDIO_RADIUS.pill,
                      backgroundColor: selected ? palette.cta : 'transparent',
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Text
                    style={{
                      ...STUDIO_TYPE.label,
                      color: selected ? palette.onCta : palette.inkSoft,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {PHASES.map((index) => {
              const label = sentenceCase(exercise.phaseLabels[index]);
              const now = phase === index;
              return (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  accessibilityLabel={`Hold step ${index + 1}, ${label}`}
                  accessibilityState={{ selected: held === index }}
                  {...pressedProps(held === index)}
                  onPress={() => holdPhase(index)}
                  style={[
                    { flex: 1, minHeight: 52, gap: 6, paddingTop: 6 },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <View
                    style={{
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: now ? palette.ink : palette.borderStrong,
                    }}
                  />
                  <Text
                    style={{
                      ...STUDIO_TYPE.label,
                      fontSize: 13,
                      lineHeight: 17,
                      fontWeight: held === index ? '700' : '500',
                      textDecorationLine: held === index ? 'underline' : 'none',
                      color: now ? palette.ink : palette.inkSoft,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>{exercise.description}</Text>

      <View>
        <SectionHeading title="How to do it" />
        {exercise.formCues.map((cue, index) => (
          <View
            key={cue}
            style={{
              flexDirection: 'row',
              gap: 12,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: palette.border,
            }}
          >
            <Text
              style={{
                ...STUDIO_TYPE.name,
                lineHeight: 23,
                minWidth: 14,
                fontVariant: ['tabular-nums'],
                color: palette.inkSoft,
              }}
            >
              {index + 1}
            </Text>
            <Text style={{ ...STUDIO_TYPE.body, flex: 1, color: palette.ink }}>{cue}</Text>
          </View>
        ))}
        {[
          { label: 'Breathing', text: exercise.breathingCue },
          { label: 'Watch out', text: exercise.commonMistake },
        ].map(({ label, text }) =>
          text ? (
            <View
              key={label}
              style={{
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: palette.border,
              }}
            >
              <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>{label}</Text>
              <Text style={{ ...STUDIO_TYPE.body, color: palette.ink }}>{text}</Text>
            </View>
          ) : null,
        )}
      </View>

      <View>
        <Fact
          label="Works"
          value={names(exercise.primaryMuscles)}
          dot={flat ? undefined : PRIMARY_DOT}
        />
        {exercise.secondaryMuscles.length > 0 ? (
          <Fact
            label="Also"
            value={names(exercise.secondaryMuscles)}
            dot={flat ? undefined : SECONDARY_DOT}
          />
        ) : null}
        <Fact
          label="Style"
          value={`${exercise.trainingStyle}, ${exercise.movementPattern.toLowerCase()}`}
        />
        <Fact label="Tempo" value={exercise.tempo} />
      </View>

      {onSelect && related.length > 0 ? (
        <View>
          <SectionHeading title="Similar exercises" />
          {related.map((item, index) => (
            <MoveRow
              key={item.id}
              exercise={item}
              title={item.name}
              detail={`${sentenceCase(item.equipment)}, ${item.difficulty.toLowerCase()}`}
              last={index === related.length - 1}
              onPress={() => onSelect(item)}
            />
          ))}
        </View>
      ) : null}
    </>
  );
}
