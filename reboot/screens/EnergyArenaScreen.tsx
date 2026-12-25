import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { useTightText } from '@/core/ui/useTextScale';
import { toDateKey } from '@/lib/time';
import { STUDIO_ART } from '@/reboot/assets';
import { SectionHeading, TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { STUDIO_HEADING_ID } from '@/reboot/components/rowFocus';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useRebootData, type RoutineWithExercises } from '@/reboot/store/useRebootData';
import { buildInitialLiveSetsForExercise, useRebootSession } from '@/reboot/store/useRebootSession';
import { STUDIO_RADIUS, STUDIO_TYPE, bigNumber, useWorldTheme } from '@/reboot/theme';
import { ExerciseFormSheet } from '@/reboot/workout/ExerciseFormSheet';
import { LibraryPage } from '@/reboot/workout/LibraryPage';
import { ClayButton, ExerciseStage, ExerciseStrip, MoveRow } from '@/reboot/workout/ExerciseStage';
import { RoutineBuilder } from '@/reboot/workout/RoutineBuilder';
import {
  EXERCISE_LIBRARY,
  findExerciseDemoByName,
  type ExerciseDemoEntry,
} from '@/reboot/workout/exerciseLibrary';
import { useRoutineDraft } from '@/reboot/workout/useRoutineDraft';
import {
  LIBRARY_HEADING_ID,
  STARTER_ROUTINES,
  clock,
  describeSets,
  plural,
  sessionTotals,
} from '@/reboot/workout/workoutModel';

const PAPER = '#FFF9F0';
/** How long the figure shows its exercise before it rests. A tap brings it back. */
const SHOW_SECONDS = 14;

/** A saved routine, or one of the starters that can be added. */
type Plan = {
  id: string;
  name: string;
  tag: string;
  description: string | null;
  exercises: { id: string; name: string; sets: string }[];
  routine: RoutineWithExercises | null;
};

/** The foot of the mountain. Its summit is where a finished workout ends. */
function WeekCard({ week, month }: { week: number; month: number }) {
  return (
    <View
      style={{
        height: 172,
        justifyContent: 'flex-end',
        borderRadius: STUDIO_RADIUS.block,
        overflow: 'hidden',
        backgroundColor: '#1B1624',
      }}
    >
      <View
        aria-hidden
        style={{ position: 'absolute', top: -10, width: '100%', aspectRatio: 4 / 3 }}
      >
        <Image
          source={STUDIO_ART.workoutSummit}
          accessibilityIgnoresInvertColors
          resizeMode="cover"
          style={{ width: '100%', height: '100%' }}
        />
      </View>
      <LinearGradient
        colors={['rgba(27,22,36,0)', 'rgba(27,22,36,0.9)']}
        locations={[0.28, 0.94]}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          columnGap: 8,
          paddingHorizontal: 20,
          paddingBottom: 16,
        }}
      >
        <Text style={[bigNumber(44), { color: PAPER }]}>{week}</Text>
        <Text style={{ ...STUDIO_TYPE.name, flexGrow: 1, color: PAPER }}>
          {week === 1 ? 'session' : 'sessions'} this week
        </Text>
        <Text style={{ ...STUDIO_TYPE.label, color: PAPER }}>{month} in 28 days</Text>
      </View>
    </View>
  );
}

export function EnergyArenaScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const session = useRebootSession();
  const { activeDestination, setActiveDestination } = useAppNavigation();
  const { triggerBurst, showError } = useRebootFX();
  const { width } = useWindowDimensions();
  const tight = useTightText();
  const wide = width >= 1180;
  const unit = data.workoutWeightUnit;

  const [library, setLibrary] = useState<ExerciseDemoEntry | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [form, setForm] = useState<ExerciseDemoEntry | null>(null);
  const [adding, setAdding] = useState(false);
  const addLock = useRef(false);
  const draft = useRoutineDraft();
  const saved = data.routines.length > 0;

  const plans: Plan[] = saved
    ? data.routines.map((routine) => ({
        id: routine.id,
        name: routine.name,
        tag: routine.goal_tag || 'Strength',
        description: routine.description,
        exercises: routine.exercises.map((item) => ({
          id: item.id,
          name: item.name,
          sets: describeSets(buildInitialLiveSetsForExercise(item, unit), item.modality, unit),
        })),
        routine,
      }))
    : STARTER_ROUTINES.map((starter) => ({
        id: starter.name,
        name: starter.name,
        tag: starter.goalTag,
        description: starter.description,
        exercises: starter.exercises.map((name) => ({ id: name, name, sets: '' })),
        routine: null,
      }));
  const plan = plans.find((item) => item.id === planId) ?? plans[0];
  const others = plans.filter((item) => item !== plan);
  const exercise = plan.exercises.find((item) => item.id === exerciseId) ?? plan.exercises[0];
  const demo = exercise ? findExerciseDemoByName(exercise.name) : null;
  const doneToday = new Set(
    data.workoutLogs
      .filter((log) => toDateKey(new Date(log.completed_at)) === data.todayKey)
      .map((log) => log.routine_id),
  );
  const running = session.activeRoutine;
  const totals = running ? sessionTotals(running.exercises, session.workoutLiveSets) : null;

  // Pressing the tab of the open studio scrolls it to the top; so does this.
  const toTop = () => setActiveDestination('workout');
  const choosePlan = (id: string) => {
    setPlanId(id);
    setExerciseId(null);
    toTop();
  };
  const start = (item: Plan) => {
    if (item.routine) session.startWorkoutSession(item.routine);
  };
  const openLibrary = () => {
    setLibrary(demo ?? EXERCISE_LIBRARY[0]);
    toTop();
  };
  const focusId = library ? LIBRARY_HEADING_ID : STUDIO_HEADING_ID;
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current && Platform.OS === 'web') {
      document.getElementById(focusId)?.focus({ preventScroll: true });
    }
    moved.current = true;
  }, [focusId]);

  const addStarters = async (starters: typeof STARTER_ROUTINES) => {
    if (addLock.current) return;
    addLock.current = true;
    setAdding(true);
    try {
      if (starters.length === 1) await data.createRoutineWithExercises(starters[0]);
      else await data.createRoutinesBatch(starters);
      triggerBurst({
        title: starters.length === 1 ? 'Routine added' : `${starters.length} routines added`,
        subtitle: starters.map((item) => item.name).join(', '),
        color: palette.coral,
      });
    } catch (error) {
      showError(
        'Routine not saved',
        getSaveFailureMessage(error, 'Could not add the starter routines.'),
      );
    } finally {
      addLock.current = false;
      setAdding(false);
    }
  };
  const addStarter = (name: string) =>
    void addStarters(STARTER_ROUTINES.filter((item) => item.name === name));
  const removePlan = async () => {
    if (!plan.routine) return;
    try {
      await data.removeRoutineById(plan.routine.id);
      setRemoving(false);
      setDetails(false);
      setPlanId(null);
      setExerciseId(null);
    } catch (error) {
      showError(
        'Could not remove the routine',
        getSaveFailureMessage(error, 'The routine is still in your list.'),
      );
    }
  };

  const covered =
    activeDestination === 'settings' || details || removing || draft.open || form !== null;
  const builder = <RoutineBuilder draft={draft} onSaved={() => setLibrary(null)} />;

  if (library) {
    return (
      <>
        <LibraryPage
          initial={library}
          paused={covered}
          onBack={() => {
            setLibrary(null);
            toTop();
          }}
          onAddToRoutine={(item) => {
            draft.add([item.name]);
            draft.setOpen(true);
          }}
        />
        {builder}
      </>
    );
  }

  const runningCard =
    running && totals ? (
      <TactileCard
        tintBg={palette.cta}
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 14,
          paddingLeft: 20,
          paddingRight: 14,
        }}
      >
        <View style={{ flex: 1, minWidth: 150 }}>
          <Text style={{ ...STUDIO_TYPE.name, color: palette.onCta }}>{running.name}</Text>
          <Text
            style={{
              ...STUDIO_TYPE.label,
              fontVariant: ['tabular-nums'],
              color: palette.onCta,
              opacity: 0.8,
            }}
          >
            {clock(session.workoutElapsedSec)}, {totals.done} of {plural(totals.total, 'set')}
          </Text>
        </View>
        <TactileButton
          label="Continue"
          accessibilityLabel={`Continue ${running.name}`}
          customColor={palette.onCta}
          style={{ alignSelf: 'center' }}
          onPress={() => session.setWorkoutOpen(true)}
        />
      </TactileCard>
    ) : null;

  const stage = (
    <ExerciseStage
      exercise={demo}
      caption={`${plan.tag}, ${plural(plan.exercises.length, 'exercise')}`}
      title={plan.name}
      place={tight ? 'center' : 'right'}
      style={{ minHeight: wide ? 520 : 420 }}
      canvas={{ playing: covered ? false : undefined, playSeconds: SHOW_SECONDS }}
      action={
        <ClayButton
          icon="ellipsis-horizontal"
          accessibilityLabel={`About ${plan.name}`}
          onPress={() => setDetails(true)}
        />
      }
    >
      <View pointerEvents="box-none" style={{ gap: 10, paddingHorizontal: 16, paddingBottom: 16 }}>
        {exercise ? (
          <View
            pointerEvents="none"
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              columnGap: 12,
              paddingHorizontal: 4,
            }}
          >
            <Text style={{ ...STUDIO_TYPE.label, color: palette.clayInk }}>{exercise.name}</Text>
            <Text style={{ ...STUDIO_TYPE.label, fontWeight: '500', color: palette.claySoft }}>
              {exercise.sets}
            </Text>
          </View>
        ) : null}
        <ExerciseStrip
          exercises={plan.exercises}
          selectedId={exercise?.id ?? null}
          onSelect={setExerciseId}
        />
        {plan.routine ? (
          <TactileButton
            label={doneToday.has(plan.id) ? 'Do it again' : 'Start workout'}
            accessibilityLabel={`${doneToday.has(plan.id) ? 'Do again' : 'Start'} ${plan.name}`}
            size="lg"
            fullWidth
            disabled={running !== null || plan.exercises.length === 0}
            onPress={() => start(plan)}
          />
        ) : (
          <TactileButton
            label={adding ? 'Adding' : 'Add this routine'}
            size="lg"
            fullWidth
            disabled={adding}
            onPress={() => addStarter(plan.name)}
          />
        )}
      </View>
    </ExerciseStage>
  );

  const list = (
    <View>
      <SectionHeading
        title={saved ? (others.length > 0 ? 'More routines' : 'Routines') : 'Starter routines'}
        detail={
          <TactileButton
            label="New"
            accessibilityLabel="New routine"
            icon="add"
            tone="surface"
            size="sm"
            onPress={() => draft.setOpen(true)}
          />
        }
      />
      {others.map((item) => (
        <MoveRow
          key={item.id}
          exercise={findExerciseDemoByName(item.exercises[0]?.name ?? '')}
          title={item.name}
          detail={`${item.tag}, ${plural(item.exercises.length, 'exercise')}${doneToday.has(item.id) ? ', done today' : ''}`}
          accessibilityLabel={`Show ${item.name}`}
          onPress={() => choosePlan(item.id)}
          trailing={
            <TactileButton
              icon={item.routine ? 'play' : 'add'}
              accessibilityLabel={`${item.routine ? 'Start' : 'Add'} ${item.name}`}
              tone="surface"
              size="sm"
              style={{ alignSelf: 'center' }}
              disabled={
                adding ||
                (item.routine !== null && (running !== null || item.exercises.length === 0))
              }
              onPress={() => (item.routine ? start(item) : addStarter(item.name))}
            />
          }
        />
      ))}
      {saved ? null : (
        <View style={{ paddingVertical: 12 }}>
          <TactileButton
            label={`Add all ${STARTER_ROUTINES.length}`}
            tone="surface"
            fullWidth
            disabled={adding}
            onPress={() => void addStarters(STARTER_ROUTINES)}
          />
        </View>
      )}
      <MoveRow
        icon="cube-outline"
        title="Exercise library"
        detail={`${plural(EXERCISE_LIBRARY.length, 'exercise')}${Platform.OS === 'web' ? ' in 3D' : ''}`}
        last
        onPress={openLibrary}
      />
    </View>
  );

  const week = <WeekCard week={data.workoutsThisWeek} month={data.workoutLogs.length} />;
  const closeDetails = () => setDetails(false);

  return (
    <View style={{ gap: 12 }}>
      {runningCard}
      {wide ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 28 }}>
          <View style={{ flex: 1.15 }}>{stage}</View>
          <View style={{ flex: 1, gap: 12 }}>
            {week}
            {list}
          </View>
        </View>
      ) : (
        <>
          {stage}
          {week}
          {list}
        </>
      )}

      {builder}

      <V2ModalDialog
        visible={details && !removing}
        title={plan.name}
        onClose={closeDetails}
        header={
          <V2DialogHeader
            title={plan.name}
            subtitle={`${plan.tag}, ${plural(plan.exercises.length, 'exercise')}`}
            closeLabel="Close routine"
            onClose={closeDetails}
          />
        }
        footer={
          plan.routine ? (
            <TactileButton
              label="Remove routine"
              icon="trash-outline"
              tone="surface"
              size="lg"
              fullWidth
              onPress={() => setRemoving(true)}
            />
          ) : undefined
        }
      >
        {plan.description ? (
          <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>{plan.description}</Text>
        ) : null}
        <View>
          {plan.exercises.map((item, index) => {
            const guide = findExerciseDemoByName(item.name);
            return (
              <MoveRow
                key={item.id}
                exercise={guide}
                title={item.name}
                detail={item.sets || undefined}
                accessibilityLabel={guide ? `Form guide for ${item.name}` : undefined}
                last={index === plan.exercises.length - 1}
                onPress={
                  guide
                    ? () => {
                        setDetails(false);
                        setForm(guide);
                      }
                    : undefined
                }
              />
            );
          })}
        </View>
      </V2ModalDialog>

      <V2ModalDialog
        visible={removing}
        title="Remove this routine?"
        maxWidth={420}
        onClose={() => setRemoving(false)}
        header={
          <V2DialogHeader
            title="Remove this routine?"
            closeLabel="Keep routine"
            onClose={() => setRemoving(false)}
          />
        }
        footer={
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <TactileButton
              label="Keep it"
              tone="surface"
              size="lg"
              style={{ flexGrow: 1 }}
              onPress={() => setRemoving(false)}
            />
            <TactileButton
              label="Remove"
              accessibilityLabel={`Remove ${plan.name}`}
              tone="danger"
              size="lg"
              style={{ flexGrow: 1 }}
              onPress={() => void removePlan()}
            />
          </View>
        }
      >
        <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>
          {plan.name} leaves your list. Workouts you logged with it stay in your history.
        </Text>
      </V2ModalDialog>

      <ExerciseFormSheet exercise={form} onSelect={setForm} onClose={() => setForm(null)} />
    </View>
  );
}
