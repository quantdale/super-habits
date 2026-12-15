import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { getHabitTargetForDate, isHabitActionableOn } from '@/features/habits/habits.domain';
import {
  FilterChip,
  HabitMatrixStrip,
  KickerLabel,
  RitualCheckButton,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import {
  LivingHabitConservatory,
  LowPolyPlantSpecimen,
} from '@/reboot/components/LivingHabitConservatory';
import {
  MAX_GROWTH_STEPS,
  PLANT_SPECIES_LIST,
  computeConservatoryState,
  pickRandomSpecies,
  type HabitPlantState,
  type PlantSpeciesId,
} from '@/reboot/progression/livingWorlds';
import {
  ensureRandomSpeciesForHabits,
  loadHabitSpeciesPrefsAsync,
  readHabitSpeciesPrefs,
  writeHabitSpeciesPrefs,
} from '@/reboot/progression/speciesPrefs';
import { addLocalDays } from '@/lib/time';
import type { Habit, HabitCategory, HabitIcon } from '@/core/db/types';

const SWATCHES = ['#2B9962', '#3464DC', '#DF563B', '#E49B23', '#6F52D9', '#D9467C'];

const ICON_OPTIONS: { id: HabitIcon; ion: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { id: 'wb-sunny', ion: 'sunny', label: 'Sun' },
  { id: 'water-drop', ion: 'water', label: 'Water' },
  { id: 'menu-book', ion: 'book', label: 'Read' },
  { id: 'self-improvement', ion: 'body', label: 'Flow' },
  { id: 'fitness-center', ion: 'barbell', label: 'Move' },
  { id: 'bedtime', ion: 'moon', label: 'Sleep' },
];

const STARTER_HABITS: {
  name: string;
  target: number;
  unit: string;
  icon: HabitIcon;
  color: string;
  category: HabitCategory;
}[] = [
  {
    name: 'Morning Sunlight Walk',
    target: 1,
    unit: 'walk',
    icon: 'wb-sunny',
    color: '#E49B23',
    category: 'morning',
  },
  {
    name: 'Hydrate 8 Glasses',
    target: 8,
    unit: 'glasses',
    icon: 'water-drop',
    color: '#3464DC',
    category: 'anytime',
  },
  {
    name: 'Read 16 Pages',
    target: 16,
    unit: 'pages',
    icon: 'menu-book',
    color: '#6F52D9',
    category: 'evening',
  },
  {
    name: '10m Mobility Stretch',
    target: 1,
    unit: 'flow',
    icon: 'self-improvement',
    color: '#2B9962',
    category: 'afternoon',
  },
];

const CATEGORIES: { id: HabitCategory; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'anytime', label: 'Anytime' },
];

export function HabitGardenScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst, showError, triggerMilestone } = useRebootFX();
  const { activeDestination, consumePendingHabitFocus } = useAppNavigation();
  const { width } = useWindowDimensions();

  const isWide = width >= 840;

  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | HabitCategory>('all');
  const [timeDrawerOpen, setTimeDrawerOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [loadingStarters, setLoadingStarters] = useState(false);
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null);
  const [confirmRemoveHabit, setConfirmRemoveHabit] = useState<Habit | null>(null);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [speciesPrefs, setSpeciesPrefs] =
    useState<Record<string, PlantSpeciesId>>(readHabitSpeciesPrefs);
  const [speciesHydrated, setSpeciesHydrated] = useState(Platform.OS === 'web');

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    void loadHabitSpeciesPrefsAsync().then((loaded) => {
      if (!active) return;
      setSpeciesPrefs((prev) => ({ ...loaded, ...prev }));
      setSpeciesHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Honor notification deep-links targeting a specific habit (P07).
  useEffect(() => {
    if (activeDestination !== 'habits') return undefined;
    const focused = consumePendingHabitFocus();
    if (!focused) return undefined;
    const timer = setTimeout(() => {
      setSelectedHabitId(focused);
      setDetailHabitId(focused);
    }, 0);
    return () => clearTimeout(timer);
  }, [activeDestination, consumePendingHabitFocus]);

  const [waterPulseKey, setWaterPulseKey] = useState(0);
  const [plantPulseMap, setPlantPulseMap] = useState<Record<string, number>>({});

  // Creator form ('random' by default — user can pick any of the 16 varieties!)
  const [newName, setNewName] = useState('');
  const [newTargetText, setNewTargetText] = useState('8');
  const [newUnit, setNewUnit] = useState('glasses');
  const [newColor, setNewColor] = useState(SWATCHES[0]);
  const [newIcon, setNewIcon] = useState<HabitIcon>('water-drop');
  const [newCategory, setNewCategory] = useState<HabitCategory>('anytime');
  const [newSpecies, setNewSpecies] = useState<'random' | PlantSpeciesId>('random');

  // Auto-assign varied random species by default (deferred write avoids setState-in-effect warning)
  const resolvedSpeciesPrefs = useMemo(() => {
    if (!speciesHydrated || data.habits.length === 0) return speciesPrefs;
    return ensureRandomSpeciesForHabits(
      data.habits.map((h) => h.id),
      speciesPrefs,
    ).next;
  }, [data.habits, speciesHydrated, speciesPrefs]);

  useEffect(() => {
    if (!speciesHydrated || data.habits.length === 0) return;
    const { next, changed } = ensureRandomSpeciesForHabits(
      data.habits.map((h) => h.id),
      speciesPrefs,
    );
    if (changed) {
      writeHabitSpeciesPrefs(next);
    }
  }, [data.habits, speciesHydrated, speciesPrefs]);

  const last21Keys = useMemo(
    () => Array.from({ length: 21 }, (_, i) => addLocalDays(data.todayKey, i - 20)),
    [data.todayKey],
  );

  const completionMap = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    for (const row of data.habitCompletions) {
      if (!map[row.habit_id]) map[row.habit_id] = {};
      map[row.habit_id][row.date_key] = row.count;
    }
    return map;
  }, [data.habitCompletions]);

  const conservatory = useMemo(
    () =>
      computeConservatoryState(
        data.dueHabits,
        data.habitCompletions,
        data.todayHabitCounts,
        data.todayKey,
        resolvedSpeciesPrefs,
      ),
    [
      data.dueHabits,
      data.habitCompletions,
      data.todayHabitCounts,
      data.todayKey,
      resolvedSpeciesPrefs,
    ],
  );

  const allPlantsById = useMemo(() => {
    const full = computeConservatoryState(
      data.habits,
      data.habitCompletions,
      data.todayHabitCounts,
      data.todayKey,
      resolvedSpeciesPrefs,
    );
    const map: Record<string, HabitPlantState> = {};
    for (const p of full.plants) {
      map[p.habit.id] = p;
    }
    return map;
  }, [
    data.habits,
    data.habitCompletions,
    data.todayHabitCounts,
    data.todayKey,
    resolvedSpeciesPrefs,
  ]);

  const effectiveSelectedHabitId =
    selectedHabitId && allPlantsById[selectedHabitId]
      ? selectedHabitId
      : (conservatory.plants[0]?.habit.id ?? null);

  const setHabitSpecies = (habitId: string, species: PlantSpeciesId) => {
    setSpeciesPrefs((prev) => {
      const next = { ...resolvedSpeciesPrefs, ...prev, [habitId]: species };
      writeHabitSpeciesPrefs(next);
      return next;
    });
  };

  // Daily progress denominator uses due (scheduled) habits only (P18).
  const totalHabits = data.dueHabits.length;
  const doneHabits = data.habitsDoneToday;

  const restDayIdSet = useMemo(
    () => new Set(data.restDayHabits.map((h) => h.id)),
    [data.restDayHabits],
  );

  const filteredHabits = useMemo(() => {
    return data.habits.filter((h) => {
      const isRest = restDayIdSet.has(h.id);
      const target = Math.max(
        1,
        getHabitTargetForDate(h.rule_history, data.todayKey, h.target_per_day),
      );
      const done = !isRest && (data.todayHabitCounts[h.id] ?? 0) >= target;
      if (statusFilter === 'todo' && (done || isRest)) return false;
      if (statusFilter === 'done' && !done) return false;
      if (timeFilter !== 'all' && h.category !== timeFilter) return false;
      return true;
    });
  }, [data.habits, data.todayHabitCounts, data.todayKey, restDayIdSet, statusFilter, timeFilter]);

  const pulsePlant = (habitId: string) => {
    setWaterPulseKey((k) => k + 1);
    setPlantPulseMap((prev) => ({ ...prev, [habitId]: (prev[habitId] ?? 0) + 1 }));
  };

  const handlePop = async (habit: Habit) => {
    if (restDayIdSet.has(habit.id)) {
      showError('Rest day', `${habit.name} is not scheduled today.`);
      return;
    }
    const target = Math.max(
      1,
      getHabitTargetForDate(habit.rule_history, data.todayKey, habit.target_per_day),
    );
    const wasAllDone = totalHabits > 0 && doneHabits >= totalHabits;
    const willBeAllDone =
      !wasAllDone &&
      (data.todayHabitCounts[habit.id] ?? 0) + 1 >= target &&
      doneHabits + 1 >= totalHabits;

    try {
      const res = await data.popHabit(habit);
      if (!res.applied) {
        showError('Not updated', `${habit.name} could not be incremented today.`);
        return;
      }
      setSelectedHabitId(habit.id);
      pulsePlant(habit.id);
      playSound('splash');

      if (res.justFinished && willBeAllDone) {
        triggerMilestone({
          title: 'Conservatory in Full Bloom!',
          subtitle: `All ${totalHabits} pots grew from empty soil to full maturity today.`,
          xp: 0,
          badgeKind: 'bloom',
          accentColor: palette.green,
        });
      } else if (res.justFinished) {
        playSound('combo');
        const spName = allPlantsById[habit.id]?.species.name ?? 'Specimen';
        triggerBurst({
          title: `${spName} fully grown!`,
          subtitle: `${habit.name} reached step 16/16 today`,
          color: habit.color || palette.green,
          celebratePip: true,
        });
      } else {
        playSound('combo');
      }
    } catch (err) {
      showError('Check-in failed', getSaveFailureMessage(err, 'Could not save habit check-in.'));
    }
  };

  const handleUndo = async (habit: Habit) => {
    try {
      await data.unpopHabit(habit);
      setSelectedHabitId(habit.id);
      playSound('tap');
    } catch (err) {
      showError('Undo failed', getSaveFailureMessage(err, 'Could not undo habit check-in.'));
    }
  };

  // Match persistence limit in lib/validation.ts (1..99 — P17).
  const parsedNewTarget = Math.max(1, Math.min(99, parseInt(newTargetText, 10) || 1));

  const handleCreate = async () => {
    const cleanName = newName.trim();
    if (!cleanName || creatingRef.current) return;
    setCreateError(null);
    const rawNum = parseInt(newTargetText, 10);
    if (!Number.isFinite(rawNum) || rawNum < 1 || rawNum > 99) {
      setCreateError('Daily target must be between 1 and 99.');
      return;
    }

    const chosenSpecies =
      newSpecies === 'random' ? pickRandomSpecies(Object.values(resolvedSpeciesPrefs)) : newSpecies;

    creatingRef.current = true;
    setCreating(true);
    try {
      const createdId = await data.createHabit({
        name: cleanName,
        targetPerDay: rawNum,
        category: newCategory,
        icon: newIcon,
        color: newColor,
        unit: newUnit.trim() || 'times',
      });
      setHabitSpecies(createdId, chosenSpecies);
      setSelectedHabitId(createdId);
      playSound('celebrate');
      triggerBurst({
        title: 'Fresh pot placed!',
        subtitle: `${cleanName} starts empty and grows across 16 steps`,
        color: newColor,
      });
      setNewName('');
      setNewTargetText('8');
      setNewSpecies('random');
      setCreateError(null);
      setCreateOpen(false);
    } catch (err) {
      const msg = getSaveFailureMessage(err, 'Could not create habit.');
      setCreateError(msg);
      showError('Habit not saved', msg);
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  const handleLoadStarters = async () => {
    if (loadingStarters) return;
    setLoadingStarters(true);
    try {
      await data.createHabitsBatch(
        STARTER_HABITS.map((item) => ({
          name: item.name,
          targetPerDay: item.target,
          category: item.category,
          icon: item.icon,
          color: item.color,
          unit: item.unit,
        })),
      );
      playSound('fanfare');
      triggerBurst({
        title: '4 fresh pots placed!',
        subtitle: 'Log your first check-in to watch them sprout',
        color: palette.green,
        celebratePip: true,
      });
    } catch (err) {
      showError(
        'Could not add starters',
        getSaveFailureMessage(err, 'Failed to add starter habits.'),
      );
    } finally {
      setLoadingStarters(false);
    }
  };

  const detailPlant = detailHabitId ? (allPlantsById[detailHabitId] ?? null) : null;

  return (
    <View style={{ gap: 22 }}>
      {/* COMPACT PAGE HEADER (keeps the Living Conservatory as the visual star) */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <View>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 30,
              letterSpacing: -0.8,
              color: palette.ink,
            }}
          >
            Habit Garden
          </Text>
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 14,
              color: palette.inkSoft,
              marginTop: 2,
            }}
          >
            Every pot grows across 16 daily steps as you check in.
          </Text>
        </View>
        <TactileButton
          label="Plant Habit"
          icon="add"
          tone="green"
          size="md"
          onPress={() => setCreateOpen(true)}
        />
      </View>

      {/* INTERACTIVE 16-STEP LIVING CONSERVATORY */}
      <LivingHabitConservatory
        conservatory={conservatory}
        selectedHabitId={effectiveSelectedHabitId}
        onSelectHabit={(id) => setSelectedHabitId(id)}
        onWaterHabit={(plant) => void handlePop(plant.habit)}
        onUndoHabit={(plant) => void handleUndo(plant.habit)}
        onChangeSpecies={setHabitSpecies}
        onPlantFirst={() => {
          setCreateError(null);
          setCreateOpen(true);
        }}
        onLoadStarters={() => void handleLoadStarters()}
        waterPulseKey={waterPulseKey}
        plantPulseMap={plantPulseMap}
      />

      {/* CLEAN FILTER BAR + PROGRESSIVE TIME-OF-DAY & 21-DAY HISTORY CONTROLS */}
      <View style={{ gap: 10 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <FilterChip
              label="All"
              active={statusFilter === 'all'}
              accent={palette.green}
              count={totalHabits}
              onPress={() => setStatusFilter('all')}
            />
            <FilterChip
              label="To Do"
              active={statusFilter === 'todo'}
              accent={palette.cyan}
              count={Math.max(0, totalHabits - doneHabits)}
              onPress={() => setStatusFilter('todo')}
            />
            <FilterChip
              label="Grown"
              active={statusFilter === 'done'}
              accent={palette.green}
              count={doneHabits}
              onPress={() => setStatusFilter('done')}
            />

            <Pressable
              onPress={() => {
                playSound('tick');
                setTimeDrawerOpen((v) => !v);
              }}
              accessibilityLabel="Filter habits by time of day"
              style={[
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 99,
                  backgroundColor:
                    timeFilter !== 'all' || timeDrawerOpen
                      ? palette.amberSoft
                      : palette.surfaceRaised,
                  borderWidth: 1.5,
                  borderColor:
                    timeFilter !== 'all' || timeDrawerOpen ? `${palette.amber}66` : palette.border,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons
                name="time-outline"
                size={13}
                color={timeFilter !== 'all' ? palette.amberDeep : palette.inkSoft}
              />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 12,
                  color: timeFilter !== 'all' ? palette.amberDeep : palette.inkSoft,
                }}
              >
                {timeFilter === 'all'
                  ? 'Time'
                  : (CATEGORIES.find((c) => c.id === timeFilter)?.label ?? 'Time')}
              </Text>
              <Ionicons
                name={timeDrawerOpen ? 'chevron-up' : 'chevron-down'}
                size={12}
                color={timeFilter !== 'all' ? palette.amberDeep : palette.inkMuted}
              />
            </Pressable>
          </View>

          {totalHabits > 0 ? (
            <Pressable
              onPress={() => {
                playSound('tick');
                setShowHistory((v) => !v);
              }}
              style={[
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 99,
                  backgroundColor: showHistory ? palette.greenSoft : palette.surfaceRaised,
                  borderWidth: 1,
                  borderColor: showHistory ? `${palette.green}55` : palette.border,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons
                name="calendar-outline"
                size={13}
                color={showHistory ? palette.green : palette.inkMuted}
              />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 12,
                  color: showHistory ? palette.green : palette.inkSoft,
                }}
              >
                {showHistory ? 'Hide 21-day grids' : '21-day history'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {timeDrawerOpen || timeFilter !== 'all' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <FilterChip
              label="All times"
              active={timeFilter === 'all'}
              accent={palette.amber}
              onPress={() => setTimeFilter('all')}
            />
            {CATEGORIES.map((cat) => (
              <FilterChip
                key={cat.id}
                label={cat.label}
                active={timeFilter === cat.id}
                accent={
                  cat.id === 'morning'
                    ? palette.amber
                    : cat.id === 'afternoon'
                      ? palette.blue
                      : cat.id === 'evening'
                        ? palette.violet
                        : palette.green
                }
                count={data.habits.filter((h) => h.category === cat.id).length}
                onPress={() => setTimeFilter((prev) => (prev === cat.id ? 'all' : cat.id))}
              />
            ))}
          </View>
        ) : null}
      </View>

      {/* 2-COLUMN TACTILE HABIT CARDS WITH LIVE 16-STEP POTTED SPECIMEN */}
      {filteredHabits.length === 0 ? (
        <TactileCard variant="inset" style={{ padding: 34, alignItems: 'center', gap: 12 }}>
          <Ionicons name="leaf-outline" size={34} color={palette.inkMuted} />
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 18,
              color: palette.ink,
            }}
          >
            No specimens in this view yet
          </Text>
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 14,
              color: palette.inkSoft,
              textAlign: 'center',
            }}
          >
            Switch filters or place a new habit pot on your conservatory shelf.
          </Text>
          <TactileButton
            label="Plant New Habit"
            icon="add"
            tone="green"
            size="sm"
            onPress={() => setCreateOpen(true)}
          />
        </TactileCard>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {filteredHabits.map((habit) => {
            const plant = allPlantsById[habit.id];
            const isRestDay = restDayIdSet.has(habit.id);
            const color = habit.color || palette.green;
            const count = data.todayHabitCounts[habit.id] ?? 0;
            const todayTarget = Math.max(
              1,
              getHabitTargetForDate(habit.rule_history, data.todayKey, habit.target_per_day),
            );
            const done = !isRestDay && count >= todayTarget;
            const streak = plant?.streak ?? 0;
            const byDate = completionMap[habit.id] ?? {};
            // Evaluate each historical cell against its effective-dated target (P19).
            const ratios21 = last21Keys.map((dk, idx) => {
              const c = idx === last21Keys.length - 1 ? count : (byDate[dk] ?? 0);
              const dayTarget = Math.max(
                1,
                getHabitTargetForDate(habit.rule_history, dk, habit.target_per_day),
              );
              const actionable = isHabitActionableOn(
                habit.rule_history,
                dk,
                habit.target_per_day,
                undefined,
                habit.lifecycle_history,
              );
              if (!actionable && c === 0) return 0;
              return Math.min(1, c / dayTarget);
            });

            return (
              <TactileCard
                key={habit.id}
                variant="raised"
                accentColor={done ? color : undefined}
                containerStyle={{ width: isWide ? '48.6%' : '100%', flexGrow: 1 }}
                style={{ padding: 20, gap: 16 }}
              >
                {/* Top Header with Live Sequential Potted Plant */}
                <Pressable
                  onPress={() => {
                    playSound('tap');
                    setSelectedHabitId(habit.id);
                    setDetailHabitId(habit.id);
                  }}
                  style={[
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <View
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: 18,
                        backgroundColor: done ? `${color}18` : palette.surfaceSubtle,
                        borderWidth: 1,
                        borderColor: done ? `${color}45` : palette.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {plant ? (
                        <LowPolyPlantSpecimen
                          species={plant.species}
                          growthStep={plant.growthStep}
                          size={54}
                          animateKey={plantPulseMap[habit.id] ?? 0}
                        />
                      ) : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontFamily: DISPLAY_FONT,
                          fontWeight: '800',
                          fontSize: 18,
                          color: palette.ink,
                        }}
                        numberOfLines={1}
                      >
                        {habit.name}
                      </Text>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 2,
                          flexWrap: 'wrap',
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '700',
                            fontSize: 12,
                            color: palette.inkMuted,
                          }}
                        >
                          {plant
                            ? `${plant.species.name} · ${plant.growthStep}/${MAX_GROWTH_STEPS}`
                            : habit.category}
                        </Text>
                        <Text style={{ color: palette.inkMuted }}>•</Text>
                        <Text
                          style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 12, color }}
                        >
                          {count}/{habit.target_per_day} {habit.unit ?? 'today'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: streak > 0 ? palette.coralSoft : palette.surfaceSubtle,
                    }}
                  >
                    <Ionicons
                      name="flame"
                      size={13}
                      color={streak > 0 ? palette.coral : palette.inkMuted}
                    />
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 12,
                        color: streak > 0 ? palette.coral : palette.inkMuted,
                      }}
                    >
                      {streak}d
                    </Text>
                  </View>
                </Pressable>

                {/* Optional 21-Day Matrix (toggled via header or viewed in Detail Modal on card tap) */}
                {showHistory ? (
                  <View
                    style={{
                      padding: 12,
                      borderRadius: 16,
                      backgroundColor: palette.surfaceSubtle,
                      gap: 8,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: '700',
                          fontSize: 11,
                          color: palette.inkMuted,
                        }}
                      >
                        LAST 21 DAYS
                      </Text>
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '700',
                          fontSize: 11,
                          color: palette.inkSoft,
                        }}
                      >
                        {plant
                          ? plant.growthStep >= MAX_GROWTH_STEPS
                            ? `${plant.growthShortLabel} today`
                            : `${plant.growthShortLabel} · +${plant.unitsToNextGrowth} to grow`
                          : `${ratios21.filter((r) => r >= 1).length}/21 hit`}
                      </Text>
                    </View>
                    <HabitMatrixStrip ratios={ratios21} color={color} columns={7} />
                  </View>
                ) : null}

                {/* Tactile 3D Water / Check-In Button (honest rest-day lock — P18) */}
                {isRestDay ? (
                  <View
                    style={{
                      paddingVertical: 11,
                      paddingHorizontal: 14,
                      borderRadius: 15,
                      backgroundColor: palette.surfaceSubtle,
                      borderWidth: 1,
                      borderColor: palette.border,
                      alignItems: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '700',
                        fontSize: 13,
                        color: palette.inkMuted,
                      }}
                    >
                      Scheduled rest day
                    </Text>
                  </View>
                ) : (
                  <RitualCheckButton
                    done={done}
                    color={color}
                    progressLabel={
                      todayTarget > 1 ? `Water +1 (${count}/${todayTarget})` : 'Grow Today'
                    }
                    onComplete={() => void handlePop(habit)}
                    onUndo={count > 0 ? () => void handleUndo(habit) : undefined}
                  />
                )}
              </TactileCard>
            );
          })}
        </View>
      )}

      {/* CREATE NEW HABIT MODAL */}
      <Modal
        visible={createOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TactileCard
            variant="hero"
            style={{ width: '100%', maxWidth: 520, padding: 24, gap: 16, maxHeight: '92%' }}
          >
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View>
                  <KickerLabel color={palette.green}>NEW 16-STEP SPECIMEN</KickerLabel>
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontWeight: '800',
                      fontSize: 24,
                      color: palette.ink,
                    }}
                  >
                    Plant a Habit Pot
                  </Text>
                </View>
                <Pressable onPress={() => setCreateOpen(false)} style={{ padding: 6 }}>
                  <Ionicons name="close" size={24} color={palette.inkSoft} />
                </Pressable>
              </View>

              {/* Quick Template Chips */}
              <View style={{ gap: 8 }}>
                <KickerLabel>QUICK STARTERS</KickerLabel>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {STARTER_HABITS.map((tpl) => (
                    <Pressable
                      key={tpl.name}
                      onPress={() => {
                        playSound('tap');
                        setNewName(tpl.name);
                        setNewTargetText(String(tpl.target));
                        setNewUnit(tpl.unit);
                        setNewColor(tpl.color);
                        setNewIcon(tpl.icon);
                        setNewCategory(tpl.category);
                      }}
                      style={[
                        {
                          paddingHorizontal: 11,
                          paddingVertical: 7,
                          borderRadius: 999,
                          backgroundColor: palette.surfaceSubtle,
                          borderWidth: 1,
                          borderColor: palette.border,
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: '700',
                          fontSize: 12,
                          color: palette.inkSoft,
                        }}
                      >
                        + {tpl.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Choose Botanical Variety (Random by default!) */}
              <View style={{ gap: 8 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <KickerLabel>PLANT VARIETY (16 TYPES)</KickerLabel>
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '700',
                      fontSize: 11,
                      color: palette.green,
                    }}
                  >
                    {newSpecies === 'random'
                      ? 'Random surprise'
                      : PLANT_SPECIES_LIST.find((s) => s.id === newSpecies)?.name}
                  </Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
                >
                  <Pressable
                    onPress={() => {
                      playSound('tap');
                      setNewSpecies('random');
                    }}
                    style={[
                      {
                        width: 88,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingVertical: 10,
                        paddingHorizontal: 6,
                        borderRadius: 16,
                        backgroundColor:
                          newSpecies === 'random' ? palette.greenSoft : palette.surfaceSubtle,
                        borderWidth: 1.5,
                        borderColor: newSpecies === 'random' ? palette.green : palette.border,
                        gap: 6,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Ionicons
                      name="shuffle"
                      size={26}
                      color={newSpecies === 'random' ? palette.green : palette.inkSoft}
                    />
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '800',
                        fontSize: 11,
                        color: newSpecies === 'random' ? palette.green : palette.inkSoft,
                      }}
                    >
                      Random
                    </Text>
                  </Pressable>

                  {PLANT_SPECIES_LIST.map((sp) => {
                    const active = newSpecies === sp.id;
                    return (
                      <Pressable
                        key={sp.id}
                        onPress={() => {
                          playSound('tap');
                          setNewSpecies(sp.id);
                        }}
                        style={[
                          {
                            width: 96,
                            alignItems: 'center',
                            paddingVertical: 8,
                            paddingHorizontal: 6,
                            borderRadius: 16,
                            backgroundColor: active ? palette.greenSoft : palette.surfaceSubtle,
                            borderWidth: 1.5,
                            borderColor: active ? palette.green : palette.border,
                            gap: 2,
                          },
                          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                        ]}
                      >
                        <LowPolyPlantSpecimen species={sp} growthStep={16} size={48} instant />
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '800',
                            fontSize: 11,
                            color: active ? palette.green : palette.inkSoft,
                          }}
                          numberOfLines={1}
                        >
                          {sp.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Name */}
              <View style={{ gap: 6 }}>
                <KickerLabel>HABIT NAME</KickerLabel>
                <TextInput
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="e.g. Drink 8 glasses of water"
                  placeholderTextColor={palette.inkMuted}
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 15,
                    color: palette.ink,
                    backgroundColor: palette.surfaceSubtle,
                    borderRadius: 16,
                    paddingHorizontal: 16,
                    paddingVertical: 13,
                    borderWidth: 1.5,
                    borderColor: palette.border,
                  }}
                />
              </View>

              {/* Adaptive Daily Target (supports 1, 8, 16, 100, etc.) & Unit */}
              <View style={{ flexDirection: 'row', gap: 14 }}>
                <View style={{ flex: 1, gap: 6 }}>
                  <KickerLabel>DAILY TARGET</KickerLabel>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: palette.surfaceSubtle,
                      borderRadius: 16,
                      padding: 6,
                      borderWidth: 1.5,
                      borderColor: palette.border,
                    }}
                  >
                    <TactileButton
                      icon="remove"
                      accessibilityLabel="Decrease daily target"
                      tone="surface"
                      size="sm"
                      onPress={() => setNewTargetText(String(Math.max(1, parsedNewTarget - 1)))}
                    />
                    <TextInput
                      value={newTargetText}
                      onChangeText={(txt) => {
                        const digits = txt.replace(/[^0-9]/g, '');
                        if (!digits) {
                          setNewTargetText('');
                        } else {
                          const clamped = Math.min(99, parseInt(digits, 10));
                          setNewTargetText(String(clamped));
                        }
                        if (createError) setCreateError(null);
                      }}
                      keyboardType="numeric"
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 18,
                        color: palette.ink,
                        textAlign: 'center',
                        minWidth: 44,
                      }}
                    />
                    <TactileButton
                      icon="add"
                      accessibilityLabel="Increase daily target"
                      tone="surface"
                      size="sm"
                      onPress={() => setNewTargetText(String(Math.min(99, parsedNewTarget + 1)))}
                    />
                  </View>
                </View>

                <View style={{ flex: 1, gap: 6 }}>
                  <KickerLabel>UNIT LABEL</KickerLabel>
                  <TextInput
                    value={newUnit}
                    onChangeText={setNewUnit}
                    placeholder="glasses / pages"
                    placeholderTextColor={palette.inkMuted}
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '700',
                      fontSize: 14,
                      color: palette.ink,
                      backgroundColor: palette.surfaceSubtle,
                      borderRadius: 16,
                      paddingHorizontal: 14,
                      paddingVertical: 13,
                      borderWidth: 1.5,
                      borderColor: palette.border,
                    }}
                  />
                </View>
              </View>

              {/* Rhythm */}
              <View style={{ gap: 6 }}>
                <KickerLabel>RHYTHM</KickerLabel>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {CATEGORIES.map((c) => (
                    <FilterChip
                      key={c.id}
                      label={c.label}
                      active={newCategory === c.id}
                      accent={newColor}
                      onPress={() => setNewCategory(c.id)}
                    />
                  ))}
                </View>
              </View>

              {/* Accent Color & Icon */}
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {SWATCHES.map((sw) => (
                    <Pressable
                      key={sw}
                      onPress={() => {
                        playSound('tap');
                        setNewColor(sw);
                      }}
                      style={[
                        {
                          width: 30,
                          height: 30,
                          borderRadius: 99,
                          backgroundColor: sw,
                          borderWidth: newColor === sw ? 3 : 0,
                          borderColor: palette.ink,
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    />
                  ))}
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {ICON_OPTIONS.map((ic) => (
                    <Pressable
                      key={ic.id}
                      onPress={() => {
                        playSound('tap');
                        setNewIcon(ic.id);
                      }}
                      style={[
                        {
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          backgroundColor: newIcon === ic.id ? newColor : palette.surfaceSubtle,
                          alignItems: 'center',
                          justifyContent: 'center',
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <Ionicons
                        name={ic.ion}
                        size={17}
                        color={newIcon === ic.id ? '#FFFFFF' : palette.inkSoft}
                      />
                    </Pressable>
                  ))}
                </View>
              </View>

              {createError ? (
                <Text
                  accessibilityRole="alert"
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 12,
                    color: palette.coral,
                  }}
                >
                  {createError}
                </Text>
              ) : null}

              <View
                style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}
              >
                <TactileButton
                  label="Cancel"
                  tone="surface"
                  size="md"
                  disabled={creating}
                  onPress={() => setCreateOpen(false)}
                />
                <TactileButton
                  label={creating ? 'Saving...' : 'Place Pot'}
                  icon="leaf"
                  customColor={newColor}
                  size="md"
                  disabled={!newName.trim() || creating}
                  onPress={() => void handleCreate()}
                />
              </View>
            </ScrollView>
          </TactileCard>
        </View>
      </Modal>

      {/* HABIT SPECIMEN DETAIL INSPECTOR MODAL */}
      <Modal
        visible={!!detailPlant}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailHabitId(null)}
      >
        {detailPlant ? (
          <View style={styles.modalBackdrop}>
            <TactileCard
              variant="hero"
              style={{ width: '100%', maxWidth: 460, padding: 26, gap: 16 }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <LowPolyPlantSpecimen
                    species={detailPlant.species}
                    growthStep={detailPlant.growthStep}
                    size={78}
                    animateKey={plantPulseMap[detailPlant.habit.id] ?? 0}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '800',
                        fontSize: 22,
                        color: palette.ink,
                      }}
                    >
                      {detailPlant.habit.name}
                    </Text>
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '700',
                        fontSize: 13,
                        color: palette.green,
                      }}
                    >
                      {detailPlant.species.name} · Step {detailPlant.growthStep}/{MAX_GROWTH_STEPS}
                    </Text>
                    <Text
                      style={{
                        fontFamily: SERIF_FONT,
                        fontStyle: 'italic',
                        fontSize: 12,
                        color: palette.inkSoft,
                        marginTop: 2,
                      }}
                    >
                      {detailPlant.growthNote}
                    </Text>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close habit details"
                  onPress={() => setDetailHabitId(null)}
                  style={{ padding: 6 }}
                >
                  <Ionicons name="close" size={24} color={palette.inkSoft} />
                </Pressable>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TactileCard variant="inset" style={{ flex: 1, padding: 12, alignItems: 'center' }}>
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 22,
                      color: palette.coral,
                    }}
                  >
                    {detailPlant.streak}d
                  </Text>
                  <KickerLabel>STREAK</KickerLabel>
                </TactileCard>
                <TactileCard variant="inset" style={{ flex: 1, padding: 12, alignItems: 'center' }}>
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 22,
                      color: palette.green,
                    }}
                  >
                    {detailPlant.growthStep}/16
                  </Text>
                  <KickerLabel>GROWTH</KickerLabel>
                </TactileCard>
                <TactileCard variant="inset" style={{ flex: 1, padding: 12, alignItems: 'center' }}>
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 22,
                      color: palette.ink,
                    }}
                  >
                    {detailPlant.todayCount}/{detailPlant.todayTarget}
                  </Text>
                  <KickerLabel>TODAY</KickerLabel>
                </TactileCard>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  gap: 10,
                  marginTop: 4,
                }}
              >
                <TactileButton
                  label="Remove"
                  icon="trash"
                  tone="surface"
                  size="sm"
                  onPress={() => {
                    playSound('tap');
                    setConfirmRemoveHabit(detailPlant.habit);
                  }}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {detailPlant.todayCount > 0 ? (
                    <TactileButton
                      icon="arrow-undo"
                      accessibilityLabel="Undo check-in"
                      tone="surface"
                      size="sm"
                      onPress={() => void handleUndo(detailPlant.habit)}
                    />
                  ) : null}
                  {!restDayIdSet.has(detailPlant.habit.id) ? (
                    <TactileButton
                      label="Water +1"
                      icon="water"
                      customColor={detailPlant.habit.color || palette.green}
                      size="sm"
                      onPress={() => void handlePop(detailPlant.habit)}
                    />
                  ) : null}
                </View>
              </View>
            </TactileCard>
          </View>
        ) : null}
      </Modal>

      {/* CONFIRM REMOVE HABIT MODAL (P06, P09) */}
      <Modal
        visible={confirmRemoveHabit !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmRemoveHabit(null)}
      >
        <View style={styles.modalBackdrop}>
          <TactileCard
            variant="hero"
            style={{ width: '100%', maxWidth: 420, padding: 24, gap: 14 }}
          >
            <KickerLabel color={palette.coral}>REMOVE HABIT</KickerLabel>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: 22,
                color: palette.ink,
              }}
            >
              Remove “{confirmRemoveHabit?.name}”?
            </Text>
            <Text style={{ fontFamily: SANS_FONT, fontSize: 14, color: palette.inkSoft }}>
              This removes the habit from your conservatory shelf.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TactileButton
                label="Cancel"
                tone="surface"
                size="sm"
                onPress={() => setConfirmRemoveHabit(null)}
              />
              <TactileButton
                label="Remove Habit"
                icon="trash"
                tone="coral"
                size="sm"
                onPress={async () => {
                  const target = confirmRemoveHabit;
                  if (!target) return;
                  try {
                    await data.removeHabitById(target.id);
                    setConfirmRemoveHabit(null);
                    setDetailHabitId(null);
                    playSound('tap');
                  } catch (err) {
                    showError(
                      'Could not remove habit',
                      getSaveFailureMessage(err, 'Failed to remove habit.'),
                    );
                  }
                }}
              />
            </View>
          </TactileCard>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 13, 21, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
});
