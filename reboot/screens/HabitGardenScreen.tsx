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
import Svg, { Circle } from 'react-native-svg';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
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
import {
  FilterChip,
  HabitMatrixStrip,
  KickerLabel,
  RitualCheckButton,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { LivingHabitMonument } from '@/reboot/components/monument3d/LivingHabitMonument';
import { MonumentInspectorModal } from '@/reboot/components/monument3d/MonumentInspectorModal';
import type { MonumentId } from '@/reboot/progression/almanacCatalog';
import {
  COLLECTIBLE_THRESHOLD,
  MAX_STRUCTURAL_STAGES,
  computeEmbellishmentTier,
  computeStructuralStage,
} from '@/reboot/progression/almanacEngine';
import { addLocalDays } from '@/lib/time';
import type { Habit, HabitCategory, HabitIcon } from '@/core/db/types';
import type { HabitCompletionRow } from '@/features/habits/habits.data';

const SWATCHES: readonly { hex: string; name: string }[] = [
  { hex: '#1F7D4E', name: 'Emerald' },
  { hex: '#3464DC', name: 'Cobalt' },
  { hex: '#C6442B', name: 'Terracotta' },
  { hex: '#B5760D', name: 'Ochre' },
  { hex: '#6F52D9', name: 'Amethyst' },
  { hex: '#BE3468', name: 'Crimson' },
];

const ICON_OPTIONS: readonly {
  id: HabitIcon;
  ion: keyof typeof Ionicons.glyphMap;
  label: string;
}[] = [
  { id: 'wb-sunny', ion: 'sunny', label: 'Sun' },
  { id: 'water-drop', ion: 'water', label: 'Water' },
  { id: 'menu-book', ion: 'book', label: 'Read' },
  { id: 'self-improvement', ion: 'body', label: 'Flow' },
  { id: 'fitness-center', ion: 'barbell', label: 'Move' },
  { id: 'bedtime', ion: 'moon', label: 'Sleep' },
];

const HABIT_ICON_GLYPH: Record<HabitIcon, keyof typeof Ionicons.glyphMap> = {
  'check-circle': 'checkmark-circle',
  favorite: 'heart',
  'local-drink': 'cafe',
  'menu-book': 'book',
  'fitness-center': 'barbell',
  'wb-sunny': 'sunny',
  bedtime: 'moon',
  'self-improvement': 'body',
  'water-drop': 'water',
  coffee: 'cafe',
  psychology: 'bulb',
  spa: 'sparkles',
};

const STARTER_HABITS: readonly {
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
    color: '#B5760D',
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
    color: '#1F7D4E',
    category: 'afternoon',
  },
];

const CATEGORIES: readonly { id: HabitCategory; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'anytime', label: 'Anytime' },
];

const EMBELLISHMENT_TIER_NAMES: readonly [string, string, string, string] = [
  'Landscape',
  'Light',
  'Motion',
  'Radiance',
];

function resolveHabitIconGlyph(icon: HabitIcon | undefined): keyof typeof Ionicons.glyphMap {
  if (!icon) return 'checkmark-circle';
  return HABIT_ICON_GLYPH[icon] ?? 'checkmark-circle';
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.35;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(lumA: number, lumB: number): number {
  const hi = Math.max(lumA, lumB);
  const lo = Math.min(lumA, lumB);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Ensures any habit accent text clears WCAG AA (>= 4.5:1) on the active card surface.
 */
function resolveAccessibleAccentText(
  accentHex: string,
  surfaceHex: string,
  fallbackInk: string,
): string {
  const ratio = contrastRatio(hexLuminance(accentHex), hexLuminance(surfaceHex));
  return ratio >= 4.5 ? accentHex : fallbackInk;
}

/**
 * Ensures foreground glyph contrast >= 4.5:1 inside a solid accent fill.
 */
function resolveOnAccentFg(accentHex: string): string {
  const lum = hexLuminance(accentHex);
  return contrastRatio(1, lum) >= contrastRatio(lum, hexLuminance('#16141F'))
    ? '#FFFFFF'
    : '#16141F';
}

type HabitMetricSummary = {
  habit: Habit;
  todayCount: number;
  todayTarget: number;
  isRestDay: boolean;
  done: boolean;
  progressRatio: number;
  streak: number;
  scheduleLabel: string;
  categoryLabel: string;
  ratios21: number[];
  hits21: number;
};

/**
 * Crisp architectural emblem medallion with a circular daily progress ring.
 */
function HabitProgressMedallion({
  icon,
  color,
  ratio,
  done,
  isRestDay,
  size = 56,
}: {
  icon: HabitIcon;
  color: string;
  ratio: number;
  done: boolean;
  isRestDay?: boolean;
  size?: number;
}) {
  const { palette } = useWorldTheme();
  const strokeWidth = size >= 64 ? 4.5 : 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, ratio));
  const strokeDashoffset = circumference * (1 - clamped);
  const innerSize = size - strokeWidth * 2 - 6;
  const glyph = resolveHabitIconGlyph(icon);

  const innerBg = isRestDay
    ? palette.surfaceSubtle
    : done
      ? color
      : palette.isDark
        ? 'rgba(255, 255, 255, 0.07)'
        : palette.surfaceSubtle;
  const glyphColor = isRestDay
    ? palette.inkMuted
    : done
      ? resolveOnAccentFg(color)
      : resolveAccessibleAccentText(color, palette.surfaceSubtle, palette.ink);
  const trackColor = palette.isDark ? 'rgba(245, 240, 230, 0.14)' : 'rgba(28, 26, 36, 0.1)';

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        flexShrink: 0,
      }}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {!isRestDay && clamped > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="none"
            rotation={-90}
            origin={`${size / 2}, ${size / 2}`}
          />
        ) : null}
      </Svg>

      <View
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: 999,
          backgroundColor: innerBg,
          borderWidth: 1,
          borderColor: done ? `${color}88` : palette.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={glyph} size={Math.round(innerSize * 0.5)} color={glyphColor} />
      </View>

      {done && !isRestDay ? (
        <View
          style={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: 18,
            height: 18,
            borderRadius: 999,
            backgroundColor: palette.isDark ? '#167445' : palette.green,
            borderWidth: 2,
            borderColor: palette.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="checkmark" size={10} color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
}

export function HabitGardenScreen() {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const { playSound, triggerBurst, showError, triggerMilestone, reduceMotion } = useRebootFX();
  const { activeDestination, consumePendingHabitFocus, setActiveDestination } = useAppNavigation();
  const { width } = useWindowDimensions();

  const isWide = width >= 840;
  const isNarrow = width < 400;

  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | HabitCategory>('all');
  const [timeDrawerOpen, setTimeDrawerOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [restSectionOpen, setRestSectionOpen] = useState(false);
  const [inspectMonumentId, setInspectMonumentId] = useState<MonumentId | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [loadingStarters, setLoadingStarters] = useState(false);

  const [detailHabitId, setDetailHabitId] = useState<string | null>(null);
  const [confirmRemoveHabit, setConfirmRemoveHabit] = useState<Habit | null>(null);

  // Creator form
  const [newName, setNewName] = useState('');
  const [newTargetText, setNewTargetText] = useState('8');
  const [newUnit, setNewUnit] = useState('glasses');
  const [newColor, setNewColor] = useState(SWATCHES[0].hex);
  const [newIcon, setNewIcon] = useState<HabitIcon>('water-drop');
  const [newCategory, setNewCategory] = useState<HabitCategory>('anytime');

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

  const filteredDueHabits = useMemo(() => {
    return data.dueHabits.filter((h) => {
      const m = habitMetricsById[h.id];
      const done = m?.done ?? false;
      if (statusFilter === 'todo' && done) return false;
      if (statusFilter === 'done' && !done) return false;
      if (timeFilter !== 'all' && h.category !== timeFilter) return false;
      return true;
    });
  }, [data.dueHabits, habitMetricsById, statusFilter, timeFilter]);

  const filteredRestHabits = useMemo(() => {
    if (timeFilter === 'all') return data.restDayHabits;
    return data.restDayHabits.filter((h) => h.category === timeFilter);
  }, [data.restDayHabits, timeFilter]);

  const restSectionExpanded =
    restSectionOpen || (data.dueHabits.length === 0 && filteredRestHabits.length > 0);

  // High-contrast FilterChip accent tokens (guaranteed >= 4.5:1 with #FFFFFF foreground in all 4 themes)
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

    creatingRef.current = true;
    setCreating(true);
    try {
      await data.createHabit({
        name: cleanName,
        targetPerDay: rawNum,
        category: newCategory,
        icon: newIcon,
        color: newColor,
        unit: newUnit.trim() || 'times',
      });
      playSound('celebrate');
      triggerBurst({
        title: 'Habit added!',
        subtitle: `${cleanName} now builds today’s ${data.almanacToday.activeMonument.name}`,
        color: newColor,
      });
      setNewName('');
      setNewTargetText('8');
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

  const detailMetric = detailHabitId ? (habitMetricsById[detailHabitId] ?? null) : null;
  const activeMonument = data.almanacToday.activeMonument;
  const perHabitSharePct =
    data.almanacToday.scheduledCount > 0 ? Math.round(100 / data.almanacToday.scheduledCount) : 100;

  const renderHabitCard = (habit: Habit) => {
    const metric = habitMetricsById[habit.id];
    if (!metric) return null;

    const {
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
    } = metric;
    const color = habit.color || palette.green;
    const progressTextColor = resolveAccessibleAccentText(
      color,
      palette.surfaceSubtle,
      palette.ink,
    );
    const unitLabel = habit.unit?.trim() || 'today';
    const showPartialUndo = !isRestDay && !done && todayCount > 0;

    return (
      <TactileCard
        key={habit.id}
        variant="raised"
        accentColor={done ? color : undefined}
        containerStyle={{ width: isWide ? '48.6%' : '100%', flexGrow: 1, minWidth: 0 }}
        style={{ padding: isNarrow ? 16 : 20, gap: 14 }}
      >
        {/* Top Header with Sculpted Architectural Medallion */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${habit.name} details. ${
            isRestDay ? 'Scheduled rest day' : `${todayCount} of ${todayTarget} ${unitLabel}`
          }, ${streak} day streak`}
          onPress={() => {
            playSound('tap');
            setDetailHabitId(habit.id);
          }}
          style={[
            {
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              minHeight: 56,
            },
            Platform.OS === 'web' ? { cursor: 'pointer' } : null,
          ]}
        >
          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}
          >
            <HabitProgressMedallion
              icon={habit.icon}
              color={color}
              ratio={progressRatio}
              done={done}
              isRestDay={isRestDay}
              size={56}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 17.5,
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
                  flexWrap: 'wrap',
                }}
              >
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 12,
                    color: palette.inkSoft,
                  }}
                >
                  {categoryLabel}
                  {scheduleLabel !== 'Every day' ? ` · ${scheduleLabel}` : ''}
                </Text>
                {!isRestDay ? (
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 999,
                      backgroundColor: palette.surfaceSubtle,
                      borderWidth: 1,
                      borderColor: done ? `${color}55` : palette.border,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 11,
                        color: progressTextColor,
                      }}
                    >
                      {todayCount}/{todayTarget} {unitLabel}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          <View
            accessible
            accessibilityLabel={`${streak} day streak`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: streak > 0 ? palette.coralSoft : palette.surfaceSubtle,
              flexShrink: 0,
            }}
          >
            <Ionicons name="flame" size={13} color={streak > 0 ? palette.coral : palette.inkSoft} />
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 12,
                color: streak > 0 ? palette.coral : palette.inkSoft,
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
                gap: 8,
              }}
            >
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 11,
                  color: palette.inkSoft,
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
                {hits21}/21 days hit
              </Text>
            </View>
            <HabitMatrixStrip ratios={ratios21} color={color} columns={7} />
          </View>
        ) : null}

        {/* Tactile Check-In Button (honest rest-day lock — P18) */}
        {isRestDay ? (
          <View
            style={{
              minHeight: 44,
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: 15,
              backgroundColor: palette.surfaceSubtle,
              borderWidth: 1,
              borderColor: palette.border,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <Ionicons name="moon-outline" size={14} color={palette.inkSoft} />
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 13,
                color: palette.inkSoft,
              }}
            >
              Scheduled rest day
            </Text>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {showPartialUndo ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Undo check-in for ${habit.name}`}
                onPress={() => void handleUndo(habit)}
                style={[
                  {
                    width: 44,
                    height: 46,
                    flexShrink: 0,
                    borderRadius: 14,
                    backgroundColor: palette.surfaceSubtle,
                    borderWidth: 1.5,
                    borderColor: palette.borderStrong,
                    borderBottomWidth: 3.5,
                    borderBottomColor: palette.lipNeutral,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Ionicons name="arrow-undo" size={16} color={palette.inkSoft} />
              </Pressable>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <RitualCheckButton
                done={done}
                color={color}
                progressLabel={
                  todayTarget > 1 ? `Check in +1 (${todayCount}/${todayTarget})` : 'Check In Today'
                }
                onComplete={() => void handlePop(habit)}
                onUndo={todayCount > 0 ? () => void handleUndo(habit) : undefined}
              />
            </View>
          </View>
        )}
      </TactileCard>
    );
  };

  return (
    <View style={{ gap: 22 }}>
      {/* COMPACT PAGE HEADER */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <View style={{ flexShrink: 1, minWidth: 180 }}>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 30,
              letterSpacing: -0.8,
              color: palette.ink,
            }}
          >
            Habits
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
            Daily consistency builds today’s architectural masterpiece.
          </Text>
        </View>
        <TactileButton
          label="New Habit"
          accessibilityLabel="Add habit"
          icon="add"
          tone="green"
          size="md"
          onPress={() => {
            setCreateError(null);
            setCreateOpen(true);
          }}
        />
      </View>

      {/* INTERACTIVE 3D ARCHITECTURAL ALMANAC MONUMENT HERO */}
      <LivingHabitMonument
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
        onOpenInspector={(id) => setInspectMonumentId(id)}
        onOpenAlmanac={() => setActiveDestination('momentum')}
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
              accent={chipGreen}
              count={totalDueHabits}
              onPress={() => setStatusFilter('all')}
            />
            <FilterChip
              label="To Do"
              active={statusFilter === 'todo'}
              accent={chipBlue}
              count={Math.max(0, totalDueHabits - doneDueHabits)}
              onPress={() => setStatusFilter('todo')}
            />
            <FilterChip
              label="Done"
              active={statusFilter === 'done'}
              accent={chipGreen}
              count={doneDueHabits}
              onPress={() => setStatusFilter('done')}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Filter habits by time of day"
              accessibilityState={{ expanded: timeDrawerOpen }}
              onPress={() => {
                playSound('tick');
                setTimeDrawerOpen((v) => !v);
              }}
              style={[
                {
                  minHeight: 44,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 13,
                  paddingVertical: 8,
                  borderRadius: 99,
                  backgroundColor:
                    timeFilter !== 'all' || timeDrawerOpen
                      ? palette.amberSoft
                      : palette.surfaceRaised,
                  borderWidth: 1.5,
                  borderColor:
                    timeFilter !== 'all' || timeDrawerOpen ? palette.amberDeep : palette.border,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons
                name="time-outline"
                size={14}
                color={timeFilter !== 'all' ? palette.ink : palette.inkSoft}
              />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 12.5,
                  color: timeFilter !== 'all' ? palette.ink : palette.inkSoft,
                }}
              >
                {timeFilter === 'all'
                  ? 'Time'
                  : (CATEGORIES.find((c) => c.id === timeFilter)?.label ?? 'Time')}
              </Text>
              <Ionicons
                name={timeDrawerOpen ? 'chevron-up' : 'chevron-down'}
                size={13}
                color={timeFilter !== 'all' ? palette.ink : palette.inkSoft}
              />
            </Pressable>
          </View>

          {data.habits.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showHistory ? 'Hide 21-day history' : 'Show 21-day history'}
              accessibilityState={{ selected: showHistory }}
              onPress={() => {
                playSound('tick');
                setShowHistory((v) => !v);
              }}
              style={[
                {
                  minHeight: 44,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 13,
                  paddingVertical: 8,
                  borderRadius: 99,
                  backgroundColor: showHistory ? palette.greenSoft : palette.surfaceRaised,
                  borderWidth: 1.5,
                  borderColor: showHistory ? palette.green : palette.border,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons
                name="calendar-outline"
                size={14}
                color={
                  showHistory ? (palette.isDark ? palette.ink : palette.greenDeep) : palette.inkSoft
                }
              />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 12.5,
                  color: showHistory
                    ? palette.isDark
                      ? palette.ink
                      : palette.greenDeep
                    : palette.inkSoft,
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
          </View>
        ) : null}
      </View>

      {/* DUE HABITS GRID OR CALM EMPTY STATE */}
      {data.habits.length === 0 ? (
        <TactileCard
          variant="inset"
          style={{ padding: isNarrow ? 24 : 34, alignItems: 'center', gap: 12 }}
        >
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.borderStrong,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="business-outline" size={26} color={palette.inkSoft} />
          </View>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 19,
              color: palette.ink,
              textAlign: 'center',
            }}
          >
            Start your first daily habit
          </Text>
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 14,
              color: palette.inkSoft,
              textAlign: 'center',
              maxWidth: 420,
            }}
          >
            Each check-in raises today’s {activeMonument.name} stage by stage — reach 75% to seal it
            in your Passport.
          </Text>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 10,
              marginTop: 4,
            }}
          >
            <TactileButton
              label="New Habit"
              icon="add"
              tone="green"
              size="sm"
              onPress={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
            />
            <TactileButton
              label={loadingStarters ? 'Adding starters...' : 'Load 4 Starters'}
              icon="sparkles"
              tone="surface"
              size="sm"
              disabled={loadingStarters}
              onPress={() => void handleLoadStarters()}
            />
          </View>
        </TactileCard>
      ) : filteredDueHabits.length === 0 ? (
        data.dueHabits.length > 0 ? (
          <TactileCard variant="inset" style={{ padding: 28, alignItems: 'center', gap: 10 }}>
            <Ionicons
              name={statusFilter === 'todo' ? 'checkmark-done-circle-outline' : 'filter-outline'}
              size={30}
              color={palette.inkSoft}
            />
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: 18,
                color: palette.ink,
                textAlign: 'center',
              }}
            >
              {statusFilter === 'todo' && timeFilter === 'all'
                ? 'All scheduled habits complete!'
                : 'No habits in this view'}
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
              {statusFilter === 'todo' && timeFilter === 'all'
                ? `Today’s ${activeMonument.name} shines at full radiance.`
                : 'Try switching filters or add a new habit to your routine.'}
            </Text>
            {statusFilter !== 'all' || timeFilter !== 'all' ? (
              <TactileButton
                label="Show All Habits"
                tone="surface"
                size="sm"
                onPress={() => {
                  setStatusFilter('all');
                  setTimeFilter('all');
                }}
              />
            ) : null}
          </TactileCard>
        ) : null
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {filteredDueHabits.map((habit) => renderHabitCard(habit))}
        </View>
      )}

      {/* PEACEFUL COLLAPSIBLE "RESTING TODAY" SECTION (ZERO GUILT) */}
      {filteredRestHabits.length > 0 ? (
        <View style={{ gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Resting today, ${filteredRestHabits.length} ${
              filteredRestHabits.length === 1 ? 'habit' : 'habits'
            }`}
            accessibilityState={{ expanded: restSectionExpanded }}
            onPress={() => {
              playSound('tick');
              setRestSectionOpen((v) => !v);
            }}
            style={[
              {
                minHeight: 48,
                paddingHorizontal: 16,
                paddingVertical: 12,
                borderRadius: 18,
                backgroundColor: palette.surface,
                borderWidth: 1,
                borderColor: palette.border,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              },
              Platform.OS === 'web' ? { cursor: 'pointer' } : null,
            ]}
          >
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 999,
                  backgroundColor: palette.surfaceSubtle,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Ionicons name="moon-outline" size={16} color={palette.inkSoft} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 15,
                    color: palette.ink,
                  }}
                >
                  Resting today ({filteredRestHabits.length})
                </Text>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '600',
                    fontSize: 12,
                    color: palette.inkSoft,
                  }}
                >
                  Scheduled off today — excluded from today’s monument target.
                </Text>
              </View>
            </View>
            <Ionicons
              name={restSectionExpanded ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={palette.inkSoft}
            />
          </Pressable>

          {restSectionExpanded ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
              {filteredRestHabits.map((habit) => renderHabitCard(habit))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* FULL-SCREEN INTERACTIVE 3D MONUMENT INSPECTOR MODAL */}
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
        onClose={() => setInspectMonumentId(null)}
      />

      {/* CREATE NEW HABIT MODAL */}
      <Modal
        visible={createOpen}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setCreateOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TactileCard
            variant="hero"
            style={{
              width: '100%',
              maxWidth: 520,
              padding: isNarrow ? 18 : 24,
              gap: 16,
              maxHeight: '92%',
            }}
          >
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <HabitProgressMedallion
                    icon={newIcon}
                    color={newColor}
                    ratio={0.75}
                    done={false}
                    size={50}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <KickerLabel color={palette.isDark ? palette.green : palette.greenDeep}>
                      ARCHITECTURAL ALMANAC
                    </KickerLabel>
                    <Text
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '800',
                        fontSize: 23,
                        color: palette.ink,
                      }}
                    >
                      New Habit
                    </Text>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close new habit modal"
                  onPress={() => setCreateOpen(false)}
                  style={[
                    {
                      minWidth: 44,
                      minHeight: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 999,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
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
                      accessibilityRole="button"
                      accessibilityLabel={`Use template ${tpl.name}`}
                      onPress={() => {
                        playSound('tap');
                        setNewName(tpl.name);
                        setNewTargetText(String(tpl.target));
                        setNewUnit(tpl.unit);
                        setNewColor(tpl.color);
                        setNewIcon(tpl.icon);
                        setNewCategory(tpl.category);
                        setCreateError(null);
                      }}
                      style={[
                        {
                          minHeight: 40,
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          borderRadius: 999,
                          backgroundColor: palette.surfaceSubtle,
                          borderWidth: 1,
                          borderColor: palette.border,
                          justifyContent: 'center',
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

              {/* Habit Name */}
              <View style={{ gap: 6 }}>
                <KickerLabel>HABIT NAME</KickerLabel>
                <TextInput
                  accessibilityLabel="Habit name"
                  value={newName}
                  onChangeText={(val) => {
                    setNewName(val);
                    if (createError) setCreateError(null);
                  }}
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

              {/* Daily Target (1..99) & Unit */}
              <View style={{ flexDirection: isNarrow ? 'column' : 'row', gap: 14 }}>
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
                      accessibilityLabel="Daily target value"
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
                    accessibilityLabel="Unit label"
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

              {/* Time-of-day Rhythm */}
              <View style={{ gap: 6 }}>
                <KickerLabel>RHYTHM</KickerLabel>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {CATEGORIES.map((c) => (
                    <FilterChip
                      key={c.id}
                      label={c.label}
                      active={newCategory === c.id}
                      accent={chipGreen}
                      onPress={() => setNewCategory(c.id)}
                    />
                  ))}
                </View>
              </View>

              {/* Accent Color Swatches */}
              <View style={{ gap: 8 }}>
                <KickerLabel>EMBLEM COLOR</KickerLabel>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {SWATCHES.map((sw) => {
                    const selected = newColor === sw.hex;
                    return (
                      <Pressable
                        key={sw.hex}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${sw.name} color`}
                        accessibilityState={{ selected }}
                        onPress={() => {
                          playSound('tap');
                          setNewColor(sw.hex);
                        }}
                        style={[
                          {
                            width: 44,
                            height: 44,
                            borderRadius: 99,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderWidth: selected ? 2 : 1,
                            borderColor: selected ? palette.ink : palette.border,
                            backgroundColor: palette.surfaceSubtle,
                          },
                          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                        ]}
                      >
                        <View
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 99,
                            backgroundColor: sw.hex,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {selected ? (
                            <Ionicons
                              name="checkmark"
                              size={15}
                              color={resolveOnAccentFg(sw.hex)}
                            />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Emblem Icon Picker */}
              <View style={{ gap: 8 }}>
                <KickerLabel>EMBLEM ICON</KickerLabel>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {ICON_OPTIONS.map((ic) => {
                    const selected = newIcon === ic.id;
                    return (
                      <Pressable
                        key={ic.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${ic.label} icon`}
                        accessibilityState={{ selected }}
                        onPress={() => {
                          playSound('tap');
                          setNewIcon(ic.id);
                        }}
                        style={[
                          {
                            minWidth: 44,
                            minHeight: 44,
                            paddingHorizontal: 10,
                            borderRadius: 12,
                            backgroundColor: selected ? newColor : palette.surfaceSubtle,
                            borderWidth: 1,
                            borderColor: selected ? newColor : palette.border,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                          },
                          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                        ]}
                      >
                        <Ionicons
                          name={ic.ion}
                          size={17}
                          color={selected ? resolveOnAccentFg(newColor) : palette.inkSoft}
                        />
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '700',
                            fontSize: 12,
                            color: selected ? resolveOnAccentFg(newColor) : palette.inkSoft,
                          }}
                        >
                          {ic.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {createError ? (
                <Text
                  accessibilityRole="alert"
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 12.5,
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
                  label={creating ? 'Saving...' : 'Create Habit'}
                  icon="checkmark-circle"
                  tone="green"
                  size="md"
                  disabled={!newName.trim() || creating}
                  onPress={() => void handleCreate()}
                />
              </View>
            </ScrollView>
          </TactileCard>
        </View>
      </Modal>

      {/* HABIT DETAIL INSPECTOR MODAL */}
      <Modal
        visible={Boolean(detailMetric)}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setDetailHabitId(null)}
      >
        {detailMetric ? (
          <View style={styles.modalBackdrop}>
            <TactileCard
              variant="hero"
              style={{
                width: '100%',
                maxWidth: 480,
                maxHeight: '92%',
                padding: isNarrow ? 18 : 24,
                gap: 16,
              }}
            >
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <HabitProgressMedallion
                      icon={detailMetric.habit.icon}
                      color={detailMetric.habit.color || palette.green}
                      ratio={detailMetric.progressRatio}
                      done={detailMetric.done}
                      isRestDay={detailMetric.isRestDay}
                      size={66}
                    />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={{
                          fontFamily: DISPLAY_FONT,
                          fontWeight: '800',
                          fontSize: 21,
                          color: palette.ink,
                        }}
                      >
                        {detailMetric.habit.name}
                      </Text>
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: '700',
                          fontSize: 13,
                          color: palette.inkSoft,
                          marginTop: 2,
                        }}
                      >
                        {detailMetric.categoryLabel} · {detailMetric.scheduleLabel}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close habit details"
                    onPress={() => setDetailHabitId(null)}
                    style={[
                      {
                        minWidth: 44,
                        minHeight: 44,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 999,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Ionicons name="close" size={24} color={palette.inkSoft} />
                  </Pressable>
                </View>

                {/* Streak / Today / 21-Day KPIs */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TactileCard
                    variant="inset"
                    style={{ flex: 1, padding: 12, alignItems: 'center', gap: 2 }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 21,
                        color: palette.coral,
                      }}
                    >
                      {detailMetric.streak}d
                    </Text>
                    <KickerLabel>STREAK</KickerLabel>
                  </TactileCard>
                  <TactileCard
                    variant="inset"
                    style={{ flex: 1, padding: 12, alignItems: 'center', gap: 2 }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 21,
                        color: palette.ink,
                      }}
                    >
                      {detailMetric.todayCount}/{detailMetric.todayTarget}
                    </Text>
                    <KickerLabel>TODAY</KickerLabel>
                  </TactileCard>
                  <TactileCard
                    variant="inset"
                    style={{ flex: 1, padding: 12, alignItems: 'center', gap: 2 }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 21,
                        color: palette.isDark ? palette.green : palette.greenDeep,
                      }}
                    >
                      {detailMetric.hits21}/21
                    </Text>
                    <KickerLabel>21-DAY</KickerLabel>
                  </TactileCard>
                </View>

                {/* 21-Day Consistency Matrix */}
                <View
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    backgroundColor: palette.surfaceSubtle,
                    gap: 8,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <KickerLabel>LAST 21 DAYS</KickerLabel>
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '700',
                        fontSize: 11,
                        color: palette.inkSoft,
                      }}
                    >
                      {Math.round((detailMetric.hits21 / 21) * 100)}% consistency
                    </Text>
                  </View>
                  <HabitMatrixStrip
                    ratios={detailMetric.ratios21}
                    color={detailMetric.habit.color || palette.green}
                    columns={7}
                  />
                </View>

                {/* Calm Architectural Almanac Contribution Note */}
                <View
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    backgroundColor: palette.surfaceWarm,
                    borderWidth: 1,
                    borderColor: palette.border,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="business-outline" size={14} color={palette.inkSoft} />
                    <KickerLabel color={palette.inkSoft}>ARCHITECTURAL ALMANAC</KickerLabel>
                  </View>
                  <Text
                    style={{
                      fontFamily: SERIF_FONT,
                      fontStyle: 'italic',
                      fontSize: 13.5,
                      lineHeight: 19,
                      color: palette.inkSoft,
                    }}
                  >
                    {detailMetric.isRestDay
                      ? `Resting today — this habit is excluded from today’s ${activeMonument.name} blueprint so your rhythm stays calm.`
                      : detailMetric.done
                        ? `Contributing full credit (+${perHabitSharePct}%) toward today’s ${activeMonument.name} (Stage ${data.almanacToday.structuralStage}/${MAX_STRUCTURAL_STAGES}).`
                        : `Each check-in raises today’s ${activeMonument.name} (up to +${perHabitSharePct}% of today’s blueprint — reach 75% to seal it in your Passport).`}
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    marginTop: 2,
                  }}
                >
                  <TactileButton
                    label="Remove"
                    icon="trash"
                    tone="surface"
                    size="sm"
                    onPress={() => {
                      playSound('tap');
                      setConfirmRemoveHabit(detailMetric.habit);
                    }}
                  />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {detailMetric.todayCount > 0 ? (
                      <TactileButton
                        icon="arrow-undo"
                        accessibilityLabel="Undo check-in"
                        tone="surface"
                        size="sm"
                        onPress={() => void handleUndo(detailMetric.habit)}
                      />
                    ) : null}
                    {!detailMetric.isRestDay ? (
                      <TactileButton
                        label={
                          detailMetric.done
                            ? 'Completed'
                            : detailMetric.todayTarget > 1
                              ? `Check in +1`
                              : 'Check In'
                        }
                        icon={detailMetric.done ? 'checkmark-circle' : 'add-circle'}
                        tone="green"
                        size="sm"
                        onPress={() => void handlePop(detailMetric.habit)}
                      />
                    ) : null}
                  </View>
                </View>
              </ScrollView>
            </TactileCard>
          </View>
        ) : null}
      </Modal>

      {/* CONFIRM REMOVE HABIT MODAL (P06, P09) */}
      <Modal
        visible={confirmRemoveHabit !== null}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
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
