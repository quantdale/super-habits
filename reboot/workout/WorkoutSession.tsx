import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { useTightText } from '@/core/ui/useTextScale';
import { STUDIO_ART } from '@/reboot/assets';
import { TactileButton } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { pressedProps } from '@/reboot/components/pressedProps';
import { STUDIO_HEADING_ID } from '@/reboot/components/rowFocus';
import { useRebootFX } from '@/reboot/rebootFxContext';
import {
  useRebootData,
  type LoggedArenaSet,
  type RoutineWithExercises,
} from '@/reboot/store/useRebootData';
import { useRebootSession, type WorkoutSummary } from '@/reboot/store/useRebootSession';
import {
  STUDIO_LAYOUT,
  STUDIO_RADIUS,
  STUDIO_TYPE,
  bigNumber,
  mixHex,
  useWorldTheme,
} from '@/reboot/theme';
import { ExerciseFormSheet } from '@/reboot/workout/ExerciseFormSheet';
import { ClayButton, ExerciseStage, ExerciseStrip, MoveRow } from '@/reboot/workout/ExerciseStage';
import { findExerciseDemoByName } from '@/reboot/workout/exerciseLibrary';
import type { RepPhase } from '@/reboot/workout/studio3d/liveExercise';
import {
  clock,
  describeSets,
  nextOpenExercise,
  plural,
  sentenceCase,
  sessionTotals,
  setAmount,
} from '@/reboot/workout/workoutModel';

const TITLE_ID = 'workout-session-title';
const WIDE = 860;
/** Lets the last set's tick be seen before the next exercise arrives. */
const ADVANCE_MS = 650;
/** A session this young with nothing logged can end without a question. */
const ASK_AFTER_SEC = 10;
const PAPER = '#FFF9F0';
const NIGHT = '#1B1624';

/** The running workout, or what the last one came to. Fills the studio on its own page. */
export function WorkoutSession() {
  const { workoutSummary, activeRoutine } = useRebootSession();
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const frame = requestAnimationFrame(() => document.getElementById(TITLE_ID)?.focus());
    return () => {
      cancelAnimationFrame(frame);
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          document.getElementById(STUDIO_HEADING_ID)?.focus();
        }
      });
    };
  }, []);
  if (workoutSummary) return <Summit summary={workoutSummary} />;
  return activeRoutine ? <LiveSession routine={activeRoutine} /> : null;
}

function LiveSession({ routine }: { routine: RoutineWithExercises }) {
  const { palette } = useWorldTheme();
  const { showError } = useRebootFX();
  const { completeWorkout } = useRebootData();
  const { activeDestination } = useAppNavigation();
  const { width, height } = useWindowDimensions();
  const tight = useTightText();
  const {
    workoutStartedAtMs,
    workoutElapsedSec,
    workoutRestSec,
    workoutRestTotalSec,
    workoutLiveSets: sets,
    workoutSessionUnit: unit,
    workoutExerciseId,
    setWorkoutExerciseId,
    setWorkoutOpen,
    finishWorkoutSession,
    cancelWorkoutSession,
    toggleWorkoutSet,
    updateWorkoutSetField,
    addWorkoutSetRow,
    adjustWorkoutRest,
    skipWorkoutRest,
  } = useRebootSession();
  const { exercises } = routine;
  const index = Math.max(
    0,
    exercises.findIndex((item) => item.id === workoutExerciseId),
  );
  const exercise = exercises[index];
  const upNext = exercises[index + 1];
  const demo = exercise ? findExerciseDemoByName(exercise.name) : null;
  const rows = (exercise && sets[exercise.id]) ?? [];
  const totals = sessionTotals(exercises, sets);
  const allDone = totals.total > 0 && totals.done === totals.total;

  /** A set the user tapped. Otherwise the first one still to do. */
  const [picked, setPicked] = useState<{ exId: string; set: number } | null>(null);
  const open = rows.findIndex((row) => !row.completed);
  const current =
    picked && picked.exId === exercise?.id && picked.set < rows.length
      ? picked.set
      : open < 0
        ? rows.length - 1
        : open;
  const row = rows[current];
  const [phase, setPhase] = useState<RepPhase>(0);
  const [formOpen, setFormOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (advance.current) clearTimeout(advance.current);
    },
    [],
  );

  const goTo = (id: string) => {
    if (advance.current) clearTimeout(advance.current);
    setPicked(null);
    setPhase(0);
    setWorkoutExerciseId(id);
  };

  const finish = async () => {
    if (lock.current || totals.done === 0) return;
    lock.current = true;
    setSaving(true);
    const seconds = Math.max(1, workoutElapsedSec);
    const completed: Record<string, number> = {};
    const logged: Record<string, LoggedArenaSet[]> = {};
    for (const [id, list] of Object.entries(sets)) {
      completed[id] = list.filter((item) => item.completed).length;
      logged[id] = list.map((item) => ({ ...item }));
    }
    try {
      await completeWorkout({
        routine,
        durationSeconds: seconds,
        startedAtIso:
          workoutStartedAtMs === null ? undefined : new Date(workoutStartedAtMs).toISOString(),
        completedSetsByExercise: completed,
        setsByExercise: logged,
      });
      finishWorkoutSession({
        routineName: routine.name,
        volume: totals.volume,
        unit,
        sets: totals.done,
        exercises: totals.exercises,
        seconds,
      });
    } catch (reason) {
      showError(
        'Workout not saved',
        getSaveFailureMessage(reason, 'Could not save your workout. Your sets are still here.'),
      );
      lock.current = false;
      setSaving(false);
    }
  };

  const logSet = () => {
    if (!exercise || !row) return;
    if (allDone) {
      void finish();
      return;
    }
    toggleWorkoutSet(exercise.id, current);
    setPicked(null);
    if (row.completed) return;
    const lastOne = rows.every((item, at) => at === current || item.completed);
    const target = lastOne
      ? nextOpenExercise(exercises, { ...sets, [exercise.id]: [] }, exercise.id)
      : null;
    if (target) advance.current = setTimeout(() => goTo(target), ADVANCE_MS);
  };

  const leave = () => {
    if (totals.done === 0 && workoutElapsedSec < ASK_AFTER_SEC) cancelWorkoutSession();
    else setAsking(true);
  };

  const wide = width >= WIDE;
  const resting = workoutRestSec > 0 && !allDone;
  const timed = exercise?.modality === 'timed';
  const weighted = (exercise?.modality ?? 'weighted_strength') === 'weighted_strength';
  const paused = saving || formOpen || activeDestination === 'settings';

  const stepper = (
    field: 'weight' | 'reps' | 'durationSeconds',
    label: string,
    value: number,
    step: number,
  ) => {
    const change = (delta: number) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${delta < 0 ? 'Less' : 'More'} ${label.toLowerCase()}`}
        onPress={() => exercise && updateWorkoutSetField(exercise.id, current, field, delta)}
        style={[
          {
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: palette.bg,
          },
          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
        ]}
      >
        <Ionicons name={delta < 0 ? 'remove' : 'add'} size={22} color={palette.ink} />
      </Pressable>
    );
    return (
      <View
        style={{
          flex: 1,
          minWidth: 150,
          gap: 10,
          paddingTop: 14,
          paddingBottom: 10,
          paddingHorizontal: 10,
          borderRadius: STUDIO_RADIUS.card,
          backgroundColor: palette.fill,
        }}
      >
        <Text style={{ ...STUDIO_TYPE.label, paddingHorizontal: 8, color: palette.inkSoft }}>
          {label}
        </Text>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          {change(-step)}
          <Text
            accessibilityLiveRegion="polite"
            style={[bigNumber(String(value).length > 4 ? 26 : 32), { color: palette.ink }]}
          >
            {value}
          </Text>
          {change(step)}
        </View>
      </View>
    );
  };

  const stage = (
    <ExerciseStage
      exercise={demo}
      caption={`Exercise ${index + 1} of ${exercises.length}`}
      title={exercise?.name ?? routine.name}
      titleId={TITLE_ID}
      style={{ flexGrow: 1, flexShrink: 0, minHeight: wide ? 420 : 300 }}
      canvas={{ playing: paused ? false : undefined, onPhaseChange: setPhase }}
      action={
        demo ? (
          <ClayButton
            icon="bulb-outline"
            label="Form"
            accessibilityLabel={`Form guide for ${demo.name}`}
            onPress={() => setFormOpen(true)}
          />
        ) : undefined
      }
    >
      <View pointerEvents="box-none" style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
        <Text style={{ ...STUDIO_TYPE.label, paddingHorizontal: 4, color: palette.claySoft }}>
          {demo ? (Platform.OS === 'web' ? sentenceCase(demo.phaseLabels[phase]) : ' ') : ' '}
        </Text>
        <ExerciseStrip
          exercises={exercises}
          selectedId={exercise?.id ?? null}
          isDone={(id) => (sets[id] ?? []).length > 0 && sets[id].every((item) => item.completed)}
          onSelect={goTo}
        />
      </View>
    </ExerciseStage>
  );

  const setChips = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {rows.map((item, at) => {
        const selected = at === current;
        const ink = item.completed ? palette.onCta : palette.ink;
        return (
          <Pressable
            key={item.setNumber}
            accessibilityRole="button"
            accessibilityLabel={`Set ${item.setNumber}, ${setAmount(item, exercise?.modality)}${item.completed ? ', done' : ''}`}
            accessibilityState={{ selected }}
            {...pressedProps(selected)}
            onPress={() => exercise && setPicked({ exId: exercise.id, set: at })}
            style={[
              {
                flexGrow: 1,
                flexBasis: 72,
                minHeight: 60,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 18,
                borderWidth: 2,
                borderColor: selected
                  ? item.completed
                    ? mixHex(palette.onCta, palette.cta, 0.55)
                    : palette.ink
                  : 'transparent',
                backgroundColor: item.completed ? palette.cta : palette.fill,
              },
              Platform.OS === 'web' ? { cursor: 'pointer' } : null,
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              {item.completed ? <Ionicons name="checkmark" size={13} color={ink} /> : null}
              <Text
                style={{
                  ...STUDIO_TYPE.label,
                  fontSize: 12,
                  lineHeight: 16,
                  color: item.completed ? ink : palette.inkSoft,
                }}
              >
                Set {item.setNumber}
              </Text>
            </View>
            <Text style={{ ...STUDIO_TYPE.name, fontWeight: '700', color: ink }}>
              {setAmount(item, exercise?.modality)}
            </Text>
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add a set"
        onPress={() => {
          if (!exercise) return;
          addWorkoutSetRow(exercise.id);
          setPicked({ exId: exercise.id, set: rows.length });
        }}
        style={[
          {
            width: 52,
            minHeight: 60,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 18,
            backgroundColor: palette.fill,
          },
          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
        ]}
      >
        <Ionicons name="add" size={22} color={palette.inkSoft} />
      </Pressable>
    </View>
  );

  const controls = (
    <>
      {setChips}
      {row ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {weighted ? stepper('weight', `Weight, ${unit}`, row.weight, 2.5) : null}
          {timed
            ? stepper('durationSeconds', 'Seconds', row.durationSeconds, 5)
            : stepper('reps', 'Reps', row.reps, 1)}
        </View>
      ) : null}
      {upNext ? (
        <MoveRow
          exercise={findExerciseDemoByName(upNext.name)}
          title={upNext.name}
          detail={`Next, ${describeSets(sets[upNext.id] ?? [], upNext.modality, unit)}`}
          last
          onPress={() => goTo(upNext.id)}
        />
      ) : null}
    </>
  );

  const mainButton = resting ? (
    <View
      accessibilityRole="timer"
      accessibilityLabel={`Rest, ${clock(workoutRestSec)} left`}
      style={{
        minHeight: 60,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingLeft: 24,
        paddingRight: 8,
        borderRadius: STUDIO_RADIUS.pill,
        overflow: 'hidden',
        backgroundColor: mixHex(palette.cta, palette.bg, 0.76),
      }}
    >
      <View
        style={{
          ...StyleSheet.absoluteFill,
          right: undefined,
          width: `${Math.min(100, (workoutRestSec / Math.max(1, workoutRestTotalSec)) * 100)}%`,
          backgroundColor: palette.cta,
        }}
      />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={{ ...STUDIO_TYPE.name, color: palette.onCta }}>Rest</Text>
        <Text style={[bigNumber(24, true), { color: palette.onCta }]}>{clock(workoutRestSec)}</Text>
      </View>
      <TactileButton
        label="+15 s"
        accessibilityLabel="Add 15 seconds of rest"
        size="sm"
        customColor={palette.cta}
        style={{ alignSelf: 'center' }}
        onPress={() => adjustWorkoutRest(15)}
      />
      <TactileButton
        label="Skip"
        accessibilityLabel="Skip rest"
        size="sm"
        customColor={palette.onCta}
        style={{ alignSelf: 'center' }}
        onPress={skipWorkoutRest}
      />
    </View>
  ) : (
    <TactileButton
      label={
        saving
          ? 'Saving'
          : allDone
            ? 'Finish workout'
            : row?.completed
              ? `Undo set ${current + 1}`
              : `Log set ${current + 1}`
      }
      tone={row?.completed && !allDone ? 'surface' : 'ink'}
      size="xl"
      fullWidth
      disabled={saving || !row}
      onPress={logSet}
    />
  );

  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: palette.bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: wide ? STUDIO_LAYOUT.wideGutter - 8 : 8,
          paddingVertical: 8,
        }}
      >
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <TactileButton
            icon="close"
            accessibilityLabel="Leave workout"
            tone="ghost"
            size="sm"
            disabled={saving}
            onPress={leave}
          />
        </View>
        <Text
          accessibilityLabel={`${routine.name}, ${clock(workoutElapsedSec)}`}
          {...(Platform.OS === 'web' ? ({ role: 'timer' } as object) : null)}
          style={[bigNumber(20, true), { color: palette.ink }]}
        >
          {clock(workoutElapsedSec)}
        </Text>
        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          <TactileButton
            label="Finish"
            accessibilityLabel="Finish workout"
            tone="ghost"
            size="sm"
            disabled={saving || totals.done === 0}
            style={{ alignSelf: 'flex-end' }}
            onPress={() => void finish()}
          />
        </View>
      </View>

      {wide ? (
        <View
          style={{
            flex: 1,
            minHeight: 0,
            width: '100%',
            maxWidth: STUDIO_LAYOUT.maxWidth,
            alignSelf: 'center',
            flexDirection: 'row',
            gap: 24,
            paddingHorizontal: STUDIO_LAYOUT.wideGutter,
            paddingBottom: 24,
          }}
        >
          <ScrollView style={{ flex: 1.3 }} contentContainerStyle={{ flexGrow: 1 }}>
            {stage}
          </ScrollView>
          <View style={{ flex: 1, minWidth: 340, gap: 12 }}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 12 }}>
              {controls}
            </ScrollView>
            {mainButton}
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              flexGrow: 1,
              gap: 12,
              paddingHorizontal: STUDIO_LAYOUT.gutter,
              paddingBottom: 4,
            }}
          >
            {stage}
            {controls}
            {tight || height < 420 ? mainButton : null}
          </ScrollView>
          {tight || height < 420 ? null : (
            <View
              style={{ paddingHorizontal: STUDIO_LAYOUT.gutter, paddingTop: 8, paddingBottom: 16 }}
            >
              {mainButton}
            </View>
          )}
        </>
      )}

      <ExerciseFormSheet exercise={formOpen ? demo : null} onClose={() => setFormOpen(false)} />

      <V2ModalDialog
        visible={asking}
        title="Leave this workout?"
        maxWidth={420}
        onClose={() => setAsking(false)}
        header={
          <V2DialogHeader
            title="Leave this workout?"
            closeLabel="Keep training"
            onClose={() => setAsking(false)}
          />
        }
        footer={
          <View style={{ gap: 10 }}>
            <TactileButton
              label="Come back later"
              size="lg"
              fullWidth
              onPress={() => {
                setAsking(false);
                setWorkoutOpen(false);
              }}
            />
            <TactileButton
              label="End without saving"
              tone="surface"
              size="lg"
              fullWidth
              onPress={() => {
                setAsking(false);
                cancelWorkoutSession();
              }}
            />
          </View>
        }
      >
        <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>
          {totals.done > 0
            ? `You can keep it running and use the rest of the app. Ending it now loses ${plural(totals.done, 'logged set')}.`
            : 'You can keep it running and use the rest of the app, or end it now.'}
        </Text>
      </V2ModalDialog>
    </View>
  );
}

/** The mountain from the Workout page, reached. */
function Summit({ summary }: { summary: WorkoutSummary }) {
  const { palette } = useWorldTheme();
  const { closeWorkoutSummary } = useRebootSession();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const facts = [
    { label: 'Time', value: clock(summary.seconds) },
    { label: summary.sets === 1 ? 'Set' : 'Sets', value: String(summary.sets) },
    {
      label: summary.exercises === 1 ? 'Exercise' : 'Exercises',
      value: String(summary.exercises),
    },
  ];
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{
        flexGrow: 1,
        gap: 16,
        width: '100%',
        maxWidth: STUDIO_LAYOUT.maxWidth,
        alignSelf: 'center',
        padding: wide ? STUDIO_LAYOUT.wideGutter : STUDIO_LAYOUT.gutter,
      }}
    >
      <View
        style={{
          flexGrow: 1,
          minHeight: 420,
          justifyContent: 'flex-end',
          borderRadius: STUDIO_RADIUS.block,
          overflow: 'hidden',
          backgroundColor: NIGHT,
        }}
      >
        <Image
          source={STUDIO_ART.workoutSummit}
          accessibilityIgnoresInvertColors
          aria-hidden
          resizeMode="cover"
          style={{ position: 'absolute', width: '100%', height: '100%' }}
        />
        <LinearGradient
          colors={['rgba(27,22,36,0)', 'rgba(27,22,36,0.86)']}
          locations={[0.3, 0.92]}
          style={StyleSheet.absoluteFill}
        />
        <View style={{ padding: 24 }}>
          <Text
            nativeID={TITLE_ID}
            accessibilityRole="header"
            {...(Platform.OS === 'web' ? { tabIndex: -1 } : null)}
            style={{ ...STUDIO_TYPE.section, color: PAPER }}
          >
            {summary.routineName}, done
          </Text>
          <Text style={[bigNumber(72), { marginTop: 6, color: PAPER }]}>
            {(summary.volume > 0 ? summary.volume : summary.sets).toLocaleString()}
          </Text>
          <Text style={{ ...STUDIO_TYPE.section, fontWeight: '600', color: PAPER }}>
            {summary.volume > 0
              ? `${summary.unit} lifted`
              : summary.sets === 1
                ? 'set done'
                : 'sets done'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 28, marginTop: 24 }}>
            {facts.map((fact) => (
              <View key={fact.label}>
                <Text style={[bigNumber(24), { color: PAPER }]}>{fact.value}</Text>
                <Text style={{ ...STUDIO_TYPE.label, color: PAPER }}>{fact.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
      <TactileButton label="Done" size="xl" fullWidth onPress={closeWorkoutSummary} />
    </ScrollView>
  );
}
