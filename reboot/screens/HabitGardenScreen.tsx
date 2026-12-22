import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, SANS_FONT, STUDIO_LAYOUT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { saveHabit } from '@/reboot/store/saveHabit';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { useAppNavigation } from '@/core/providers/navigationContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import {
  buildDayCompletions,
  calculateCurrentStreak,
  formatHabitSchedule,
  getHabitRuleForDate,
  getHabitTargetForDate,
  habitCreationDateKey,
  isHabitActionableOn,
} from '@/features/habits/habits.domain';
import { FilterChip, TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { HabitDetailDialog } from '@/reboot/components/habits/HabitDetailDialog';
import { HabitEditorDialog } from '@/reboot/components/habits/HabitEditorDialog';
import { HabitRow } from '@/reboot/components/habits/HabitRow';
import { MonumentDialog, TodayMonument } from '@/reboot/components/habits/TodayMonument';
import {
  CATEGORIES,
  STARTER_HABITS,
  type HabitMetricSummary,
} from '@/reboot/components/habits/habitVisuals';
import { MonumentInspectorModal } from '@/reboot/components/monument3d/MonumentInspectorModal';
import {
  NEW_HABIT_DRAFT,
  draftFromHabit,
  orderHabitsForToday,
  type HabitDraft,
} from '@/reboot/habits/habitGarden';
import type { MonumentId } from '@/reboot/progression/almanacCatalog';
import {
  COLLECTIBLE_THRESHOLD,
  MAX_STRUCTURAL_STAGES,
  computeEmbellishmentTier,
  computeStructuralStage,
} from '@/reboot/progression/almanacEngine';
import { addLocalDays } from '@/lib/time';
import type { Habit, HabitCategory } from '@/core/db/types';
import type { HabitCompletionRow } from '@/features/habits/habits.data';

const webPointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;

const EMBELLISHMENT_TIER_NAMES: readonly [string, string, string, string] = [
  'Landscape',
  'Light',
  'Motion',
  'Radiance',
];

/** 44px pill for the two list options, icon-only when the row is tight. */
function OptionButton({
  icon,
  label,
  accessibilityLabel,
  active,
  expanded,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label?: string;
  accessibilityLabel: string;
  active: boolean;
  expanded?: boolean;
  onPress: () => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      aria-expanded={expanded}
      aria-selected={expanded === undefined ? active : undefined}
      onPress={() => {
        playSound('tick');
        onPress();
      }}
      style={[
        {
          minWidth: STUDIO_LAYOUT.target,
          minHeight: STUDIO_LAYOUT.target,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingHorizontal: label ? 12 : 0,
          borderRadius: 999,
          borderWidth: 1.5,
          borderColor: active ? palette.ink : palette.border,
          backgroundColor: palette.surface,
        },
        webPointer,
      ]}
    >
      <Ionicons name={icon} size={17} color={active ? palette.ink : palette.inkSoft} />
      {label ? (
        <Text style={[STUDIO_TYPE.label, { color: active ? palette.ink : palette.inkSoft }]}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function HabitGardenScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst, showError, triggerMilestone, reduceMotion } = useRebootFX();
  const { activeDestination, consumePendingHabitFocus, setActiveDestination } = useAppNavigation();
  const { width } = useWindowDimensions();

  const compact = width < 480;
  const roomyControls = width >= 700;
  const sidePanel = width >= 1180;

  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | HabitCategory>('all');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [restSectionOpen, setRestSectionOpen] = useState<boolean | null>(null);

  const [monumentOpen, setMonumentOpen] = useState(false);
  const [inspectMonumentId, setInspectMonumentId] = useState<MonumentId | null>(null);
  const monumentOpenerRef = useRef<View>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [loadingStarters, setLoadingStarters] = useState(false);
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null);
  const [editHabit, setEditHabit] = useState<Habit | null>(null);
  const [confirmRemoveHabit, setConfirmRemoveHabit] = useState<Habit | null>(null);

  // Honor notification deep-links targeting a specific habit (P07).
  useEffect(() => {
    if (activeDestination !== 'habits') return undefined;
    const focused = consumePendingHabitFocus();
    if (!focused) return undefined;
    const timer = setTimeout(() => {
      setDetailHabitId(focused);
    }, 0);
    return () => clearTimeout(timer);
  }, [activeDestination, consumePendingHabitFocus]);

  const last21Keys = useMemo(
    () => Array.from({ length: 21 }, (_, i) => addLocalDays(data.todayKey, i - 20)),
    [data.todayKey],
  );

  const completionsByHabitId = useMemo(() => {
    const grouped: Record<string, HabitCompletionRow[]> = {};
    for (const row of data.habitCompletions) {
      if (!grouped[row.habit_id]) grouped[row.habit_id] = [];
      grouped[row.habit_id].push(row);
    }
    return grouped;
  }, [data.habitCompletions]);

  const restDayIdSet = useMemo(
    () => new Set(data.restDayHabits.map((h) => h.id)),
    [data.restDayHabits],
  );

  const habitMetricsById = useMemo(() => {
    const map: Record<string, HabitMetricSummary> = {};
    for (const habit of data.habits) {
      const creationKey = habitCreationDateKey(habit.created_at);
      const isRestDay = restDayIdSet.has(habit.id);
      const todayCount = data.todayHabitCounts[habit.id] ?? 0;
      const todayTarget = Math.max(
        1,
        getHabitTargetForDate(habit.rule_history, data.todayKey, habit.target_per_day, creationKey),
      );
      const done = !isRestDay && todayCount >= todayTarget;
      const progressRatio = isRestDay ? 0 : Math.min(1, todayCount / todayTarget);

      const rows = completionsByHabitId[habit.id] ?? [];
      const dayCompletions = buildDayCompletions(
        rows,
        habit.target_per_day,
        90,
        habit.rule_history,
        creationKey,
        data.todayKey,
        habit.lifecycle_history,
      );
      const streak = calculateCurrentStreak(dayCompletions, data.todayKey);

      const rule = getHabitRuleForDate(
        habit.rule_history,
        data.todayKey,
        habit.target_per_day,
        creationKey,
      );
      const scheduleLabel = rule ? formatHabitSchedule(rule.weekdays) : 'Every day';
      const categoryLabel = CATEGORIES.find((c) => c.id === habit.category)?.label ?? 'Anytime';

      const byDate: Record<string, number> = {};
      for (const r of rows) {
        byDate[r.date_key] = r.count;
      }

      // Evaluate each historical cell against its effective-dated target (P19).
      const ratios21 = last21Keys.map((dk, idx) => {
        const c = idx === last21Keys.length - 1 ? todayCount : (byDate[dk] ?? 0);
        const dayTarget = Math.max(
          1,
          getHabitTargetForDate(habit.rule_history, dk, habit.target_per_day, creationKey),
        );
        const actionable = isHabitActionableOn(
          habit.rule_history,
          dk,
          habit.target_per_day,
          creationKey,
          habit.lifecycle_history,
        );
        if (!actionable && c === 0) return 0;
        return Math.min(1, c / dayTarget);
      });

      const hits21 = ratios21.filter((r) => r >= 1).length;

      map[habit.id] = {
        habit,
        todayCount,
        todayTarget,
        isRestDay,
        done,
        progressRatio,
        streak,
        scheduleLabel,
        categoryLabel,
        ratios21,
        hits21,
      };
    }
    return map;
  }, [
    completionsByHabitId,
    data.habits,
    data.todayHabitCounts,
    data.todayKey,
    last21Keys,
    restDayIdSet,
  ]);

  // Daily progress denominator uses due (scheduled) habits only (P18).
  const totalDueHabits = data.dueHabits.length;
  const doneDueHabits = data.habitsDoneToday;
  const remaining = Math.max(0, totalDueHabits - doneDueHabits);

  // Finished habits sink when the list is opened or refiltered, never under the finger.
  const orderKey = `${data.todayKey}|${statusFilter}|${timeFilter}`;
  const settledNow = () =>
    new Set(data.dueHabits.filter((h) => habitMetricsById[h.id]?.done).map((h) => h.id));
  const [settled, setSettled] = useState(() => ({ key: orderKey, ids: settledNow() }));
  if (settled.key !== orderKey) setSettled({ key: orderKey, ids: settledNow() });

  const visibleDueHabits = useMemo(
    () =>
      orderHabitsForToday(
        data.dueHabits.filter((h) => {
          const done = habitMetricsById[h.id]?.done ?? false;
          if (statusFilter === 'todo' && done) return false;
          if (statusFilter === 'done' && !done) return false;
          return timeFilter === 'all' || h.category === timeFilter;
        }),
        settled.ids,
      ),
    [data.dueHabits, habitMetricsById, statusFilter, timeFilter, settled.ids],
  );

  const visibleRestHabits = useMemo(
    () => data.restDayHabits.filter((h) => timeFilter === 'all' || h.category === timeFilter),
    [data.restDayHabits, timeFilter],
  );
  // Open by default only when rest days are all there is to show.
  const restSectionExpanded = restSectionOpen ?? totalDueHabits === 0;

  // High-contrast FilterChip accents (>= 4.5:1 with white in every world theme).
  const chipGreen = palette.isDark ? '#167445' : palette.green;
  const chipBlue = palette.isDark ? '#2854B5' : palette.blue;
  const chipAmber = '#965B00';
  const chipViolet = palette.isDark ? '#5A3EC2' : palette.violet;

  const handlePop = async (habit: Habit) => {
    if (restDayIdSet.has(habit.id)) {
      showError('Rest day', `${habit.name} is not scheduled today.`);
      return;
    }

    const creationKey = habitCreationDateKey(habit.created_at);
    const target = Math.max(
      1,
      getHabitTargetForDate(habit.rule_history, data.todayKey, habit.target_per_day, creationKey),
    );
    const prevCount = data.todayHabitCounts[habit.id] ?? 0;
    // A finished once-a-day habit has nothing left to log; Undo sits beside it.
    if (target === 1 && prevCount >= 1) return;
    const prevAlmanac = data.almanacToday;

    try {
      const res = await data.popHabit(habit);
      if (!res.applied) {
        showError('Not updated', `${habit.name} could not be incremented today.`);
        return;
      }

      // Compute exact previous vs next Architectural Almanac thresholds
      const prevHabitCredit = Math.min(1, prevCount / target);
      const nextHabitCredit = Math.min(1, res.nextCount / target);
      const deltaCredit = Math.max(0, nextHabitCredit - prevHabitCredit);
      const scheduledCount = Math.max(1, prevAlmanac.scheduledCount);
      const nextRatio = Math.min(1, (prevAlmanac.completedUnits + deltaCredit) / scheduledCount);
      const nextStage = computeStructuralStage(nextRatio);
      const nextEmbellishment = computeEmbellishmentTier(nextRatio).tier;
      const monument = prevAlmanac.activeMonument;

      const crossedCollectible =
        !prevAlmanac.isCollectedToday && nextRatio >= COLLECTIBLE_THRESHOLD;
      const crossedFullRadiance = prevAlmanac.embellishmentTier < 4 && nextEmbellishment === 4;
      const crossedMidEmbellishment =
        nextEmbellishment > prevAlmanac.embellishmentTier && nextEmbellishment < 4;
      const advancedStage =
        nextStage > prevAlmanac.structuralStage && nextStage < MAX_STRUCTURAL_STAGES;

      if (crossedCollectible) {
        // 75% (Stage 16/16) is genuine, complete victory! (triggerMilestone plays 'fanfare')
        triggerMilestone({
          title: 'Monument Complete & Collected!',
          subtitle: crossedFullRadiance
            ? `${monument.name} added to your Passport — plus Full Radiance bonus unlocked!`
            : `${monument.name} added to your Passport!`,
          xp: 0,
          badgeKind: 'star',
          accentColor: monument.accentHex,
          ctaLabel: 'Celebrate',
        });
      } else if (crossedFullRadiance) {
        // 100% is pure joyful bonus delight — never an obligation!
        playSound('celebrate');
        triggerBurst({
          title: 'Full Radiance Bonus Unlocked! ✨',
          subtitle: `${monument.name} · ${monument.embellishmentLabels[3]}`,
          color: monument.accentHex,
          celebratePip: true,
        });
      } else if (crossedMidEmbellishment) {
        const tierIdx = Math.max(0, Math.min(3, nextEmbellishment - 1));
        const tierName = EMBELLISHMENT_TIER_NAMES[tierIdx] ?? 'Flourish';
        const customLabel = monument.embellishmentLabels[tierIdx] ?? tierName;
        playSound('chime');
        triggerBurst({
          title: `+Bonus: ${customLabel}!`,
          subtitle: `${tierName} flourish (+${nextEmbellishment}/4) on ${monument.name}`,
          color: palette.amber,
          celebratePip: true,
        });
      } else if (advancedStage) {
        const stageLabel = monument.stageLabels[Math.max(0, nextStage - 1)] ?? `Stage ${nextStage}`;
        playSound('combo');
        triggerBurst({
          title: `Stage ${nextStage}/${MAX_STRUCTURAL_STAGES} · ${stageLabel}`,
          subtitle: `${habit.name} raised today’s ${monument.name}`,
          color: habit.color || monument.accentHex,
        });
      } else if (res.justFinished) {
        playSound('combo');
        triggerBurst({
          title: `${habit.name} complete!`,
          subtitle: `${res.nextCount}/${target} ${habit.unit ?? 'done'} today`,
          color: habit.color || palette.green,
        });
      } else {
        playSound('pop');
      }
    } catch (err) {
      showError('Check-in failed', getSaveFailureMessage(err, 'Could not save habit check-in.'));
    }
  };

  const handleUndo = async (habit: Habit) => {
    try {
      await data.unpopHabit(habit);
      playSound('tap');
    } catch (err) {
      showError('Undo failed', getSaveFailureMessage(err, 'Could not undo habit check-in.'));
    }
  };

  const handleSave = async (draft: HabitDraft, habitId?: string) => {
    await saveHabit(draft, habitId);
    playSound(habitId ? 'chime' : 'celebrate');
    triggerBurst({
      title: habitId ? 'Habit updated' : 'Habit added!',
      subtitle: habitId
        ? draft.name.trim()
        : `${draft.name.trim()} now builds today’s ${activeMonument.name}`,
      color: draft.color,
    });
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
        title: '4 starter habits ready!',
        subtitle: `Check in to start raising today’s ${data.almanacToday.activeMonument.name}`,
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

  const closeInspector = () => {
    setInspectMonumentId(null);
    // The inspector replaced the monument sheet, so return focus to the shared opener.
    if (Platform.OS === 'web') requestAnimationFrame(() => monumentOpenerRef.current?.focus());
  };

  const detailMetric = detailHabitId ? (habitMetricsById[detailHabitId] ?? null) : null;
  const activeMonument = data.almanacToday.activeMonument;
  const perHabitSharePct = Math.round(100 / Math.max(1, data.almanacToday.scheduledCount));
  const monumentNote = detailMetric?.isRestDay
    ? `Rest days don’t count against today’s ${activeMonument.name}.`
    : detailMetric?.done
      ? `Added ${perHabitSharePct}% to today’s ${activeMonument.name}.`
      : `Finishing adds ${perHabitSharePct}% to today’s ${activeMonument.name}.`;

  const hasHabits = data.habits.length > 0;
  const headline = !hasHabits
    ? null
    : totalDueHabits === 0
      ? 'Nothing scheduled today'
      : remaining === 0
        ? 'All done for today'
        : null;

  const renderRows = (habits: Habit[]) => (
    <TactileCard style={{ paddingHorizontal: compact ? 12 : 18, paddingVertical: 3 }}>
      {habits.map((habit, index) => {
        const metric = habitMetricsById[habit.id];
        return metric ? (
          <HabitRow
            key={habit.id}
            metric={metric}
            first={index === 0}
            compact={compact}
            showHistory={showHistory}
            onOpen={() => {
              playSound('tap');
              setDetailHabitId(habit.id);
            }}
            onCheckIn={() => void handlePop(habit)}
            onUndo={() => void handleUndo(habit)}
          />
        ) : null;
      })}
    </TactileCard>
  );

  const monument = (
    <TodayMonument
      almanac={data.almanacToday}
      layout={sidePanel ? 'panel' : 'strip'}
      openerRef={monumentOpenerRef}
      onOpen={() => {
        playSound('tap');
        setMonumentOpen(true);
      }}
    />
  );

  const historyButton = (
    <OptionButton
      icon="calendar-outline"
      label="21-day history"
      accessibilityLabel={showHistory ? 'Hide 21-day history' : 'Show 21-day history'}
      active={showHistory}
      onPress={() => setShowHistory((v) => !v)}
    />
  );

  return (
    <View style={{ gap: STUDIO_LAYOUT.gap }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          minHeight: 48,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={[STUDIO_TYPE.title, { color: palette.ink }]}>
            Habits
          </Text>
          {headline ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Ionicons
                name={totalDueHabits === 0 ? 'moon-outline' : 'checkmark-circle'}
                size={15}
                color={totalDueHabits === 0 ? palette.inkSoft : palette.green}
              />
              <Text style={[STUDIO_TYPE.label, { flexShrink: 1, color: palette.inkSoft }]}>
                {headline}
              </Text>
            </View>
          ) : null}
        </View>
        {hasHabits || data.loadError ? (
          <TactileButton
            label="New Habit"
            accessibilityLabel="Add habit"
            icon="add"
            tone="green"
            onPress={() => setCreateOpen(true)}
          />
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 20 }}>
        <View style={{ flex: 1, minWidth: 0, gap: STUDIO_LAYOUT.gap }}>
          {sidePanel ? null : monument}

          {hasHabits ? (
            <View style={{ gap: 8 }}>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}
              >
                <FilterChip
                  label="All"
                  active={statusFilter === 'all'}
                  accent={chipGreen}
                  count={totalDueHabits}
                  onPress={() => setStatusFilter('all')}
                />
                <FilterChip
                  label="To Do"
                  active={statusFilter === 'todo'}
                  accent={chipBlue}
                  count={remaining}
                  onPress={() => setStatusFilter('todo')}
                />
                <FilterChip
                  label="Done"
                  active={statusFilter === 'done'}
                  accent={chipGreen}
                  count={doneDueHabits}
                  onPress={() => setStatusFilter('done')}
                />
                <View style={{ flex: 1 }} />
                <OptionButton
                  icon={roomyControls ? 'time-outline' : 'options-outline'}
                  label={
                    roomyControls
                      ? (CATEGORIES.find((c) => c.id === timeFilter)?.label ?? 'Time')
                      : undefined
                  }
                  accessibilityLabel={
                    roomyControls ? 'Filter habits by time of day' : 'Time of day and history'
                  }
                  active={optionsOpen || timeFilter !== 'all' || (!roomyControls && showHistory)}
                  expanded={optionsOpen}
                  onPress={() => setOptionsOpen((v) => !v)}
                />
                {roomyControls ? historyButton : null}
              </View>

              {optionsOpen || timeFilter !== 'all' ? (
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}
                >
                  <FilterChip
                    label="All times"
                    active={timeFilter === 'all'}
                    accent={chipAmber}
                    onPress={() => setTimeFilter('all')}
                  />
                  {CATEGORIES.map((cat) => (
                    <FilterChip
                      key={cat.id}
                      label={cat.label}
                      active={timeFilter === cat.id}
                      accent={
                        cat.id === 'morning'
                          ? chipAmber
                          : cat.id === 'afternoon'
                            ? chipBlue
                            : cat.id === 'evening'
                              ? chipViolet
                              : chipGreen
                      }
                      count={data.habits.filter((h) => h.category === cat.id).length}
                      onPress={() => setTimeFilter((prev) => (prev === cat.id ? 'all' : cat.id))}
                    />
                  ))}
                  {roomyControls ? null : historyButton}
                </View>
              ) : null}
            </View>
          ) : null}

          {!hasHabits ? (
            data.loadError ? (
              <TactileCard variant="inset" style={{ padding: 24, gap: 6 }}>
                <Text style={[STUDIO_TYPE.section, { color: palette.ink }]}>
                  Habits may not have loaded
                </Text>
                <Text style={[STUDIO_TYPE.body, { color: palette.inkSoft }]}>
                  Some data could not be read. Use Retry above before adding anything again.
                </Text>
              </TactileCard>
            ) : (
              <TactileCard style={{ padding: compact ? 22 : 32, alignItems: 'center', gap: 14 }}>
                <View style={{ gap: 4, alignItems: 'center' }}>
                  <Text style={[STUDIO_TYPE.section, { color: palette.ink, textAlign: 'center' }]}>
                    Start your first daily habit
                  </Text>
                  <Text
                    style={[
                      STUDIO_TYPE.body,
                      { color: palette.inkSoft, textAlign: 'center', maxWidth: 380 },
                    ]}
                  >
                    Each check-in builds today’s monument.
                  </Text>
                </View>
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: 10,
                  }}
                >
                  <TactileButton
                    label="New Habit"
                    accessibilityLabel="Add habit"
                    icon="add"
                    tone="green"
                    onPress={() => setCreateOpen(true)}
                  />
                  <TactileButton
                    label={loadingStarters ? 'Adding starters...' : 'Load 4 Starters'}
                    icon="sparkles"
                    tone="surface"
                    disabled={loadingStarters}
                    onPress={() => void handleLoadStarters()}
                  />
                </View>
                <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft, textAlign: 'center' }]}>
                  Starters: {STARTER_HABITS.map((item) => item.name).join(', ')}
                </Text>
              </TactileCard>
            )
          ) : visibleDueHabits.length > 0 ? (
            renderRows(visibleDueHabits)
          ) : totalDueHabits > 0 ? (
            <TactileCard variant="inset" style={{ padding: 24, alignItems: 'center', gap: 10 }}>
              <Text style={[STUDIO_TYPE.section, { color: palette.ink, textAlign: 'center' }]}>
                {statusFilter === 'todo' && remaining === 0
                  ? 'All scheduled habits complete!'
                  : 'No habits in this view'}
              </Text>
              <TactileButton
                label="Show All Habits"
                tone="surface"
                onPress={() => {
                  setStatusFilter('all');
                  setTimeFilter('all');
                }}
              />
            </TactileCard>
          ) : null}

          {visibleRestHabits.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Resting today, ${visibleRestHabits.length} ${
                  visibleRestHabits.length === 1 ? 'habit' : 'habits'
                }`}
                aria-expanded={restSectionExpanded}
                onPress={() => {
                  playSound('tick');
                  setRestSectionOpen(!restSectionExpanded);
                }}
                style={[
                  {
                    minHeight: STUDIO_LAYOUT.target,
                    paddingHorizontal: 4,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  },
                  webPointer,
                ]}
              >
                <Ionicons name="moon-outline" size={17} color={palette.inkSoft} />
                <Text
                  style={{
                    flex: 1,
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 15,
                    color: palette.ink,
                  }}
                >
                  Resting today ({visibleRestHabits.length})
                </Text>
                <Ionicons
                  name={restSectionExpanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={palette.inkSoft}
                />
              </Pressable>
              {restSectionExpanded ? renderRows(visibleRestHabits) : null}
            </View>
          ) : null}
        </View>

        {sidePanel ? <View style={{ width: 288 }}>{monument}</View> : null}
      </View>

      <MonumentDialog
        open={monumentOpen}
        onClose={() => setMonumentOpen(false)}
        almanac={data.almanacToday}
        isDarkTheme={palette.isDark}
        onSelectMonumentOverride={(id) => {
          void data.selectTodayMonumentOverride(id).catch((err) => {
            showError(
              'Could not switch monument',
              getSaveFailureMessage(err, 'Failed to update today’s monument selection.'),
            );
          });
        }}
        onOpenInspector={(id) => {
          // Swap, don't stack: one WebGL scene at a time and one Escape per layer.
          setMonumentOpen(false);
          setInspectMonumentId(id);
        }}
        onOpenAlmanac={() => {
          setMonumentOpen(false);
          setActiveDestination('momentum');
        }}
      />
      <MonumentInspectorModal
        visible={Boolean(inspectMonumentId)}
        monumentId={inspectMonumentId}
        collectionEntry={
          inspectMonumentId
            ? (data.almanacCollection.byMonumentId[inspectMonumentId] ?? null)
            : null
        }
        liveStage={
          inspectMonumentId === data.almanacToday.activeMonument.id
            ? data.almanacToday.structuralStage
            : undefined
        }
        liveEmbellishment={
          inspectMonumentId === data.almanacToday.activeMonument.id
            ? data.almanacToday.embellishmentTier
            : undefined
        }
        isDarkTheme={palette.isDark}
        onClose={closeInspector}
      />

      <HabitEditorDialog
        visible={createOpen}
        title="New Habit"
        mode="create"
        initialDraft={NEW_HABIT_DRAFT}
        onSave={(draft) => handleSave(draft)}
        onClose={() => setCreateOpen(false)}
      />

      <HabitDetailDialog
        metric={detailMetric}
        monumentNote={monumentNote}
        onCheckIn={() => detailMetric && void handlePop(detailMetric.habit)}
        onUndo={() => detailMetric && void handleUndo(detailMetric.habit)}
        onEdit={() => detailMetric && setEditHabit(detailMetric.habit)}
        onRemove={() => {
          playSound('tap');
          setConfirmRemoveHabit(detailMetric?.habit ?? null);
        }}
        onClose={() => setDetailHabitId(null)}
      />

      {editHabit ? (
        <HabitEditorDialog
          key={editHabit.id}
          visible
          title="Edit Habit"
          mode="edit"
          initialDraft={draftFromHabit(editHabit, data.todayKey)}
          onSave={(draft) => handleSave(draft, editHabit.id)}
          onClose={() => setEditHabit(null)}
        />
      ) : null}

      {/* CONFIRM REMOVE HABIT MODAL (P06, P09) */}
      <V2ModalDialog
        visible={confirmRemoveHabit !== null}
        animationType={reduceMotion ? 'none' : 'fade'}
        title="Remove Habit"
        onClose={() => setConfirmRemoveHabit(null)}
      >
        <TactileCard variant="hero" style={{ width: '100%', maxWidth: 420, padding: 24, gap: 14 }}>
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
          <Text
            style={{
              fontFamily: SANS_FONT,
              fontSize: 14,
              color: palette.inkSoft,
              lineHeight: 20,
            }}
          >
            This removes the habit from your daily list. Any monuments you already sealed in your
            Passport stay preserved.
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <TactileButton
              label="Cancel"
              tone="surface"
              size="md"
              onPress={() => setConfirmRemoveHabit(null)}
            />
            <TactileButton
              label="Remove Habit"
              icon="trash"
              tone="coral"
              size="md"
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
      </V2ModalDialog>
    </View>
  );
}
