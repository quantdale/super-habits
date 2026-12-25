import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pressedProps } from '@/reboot/components/pressedProps';
import { Monument3DCanvas } from '@/reboot/components/monument3d/Monument3DCanvas';
import { CAMERA_PRESETS, type CameraPresetId } from '@/reboot/components/monument3d/cameraPresets';
import { MAX_STRUCTURAL_STAGES, type TodayAlmanacState } from '@/reboot/progression/almanacEngine';
import { MONUMENTS_BY_ID, type MonumentId } from '@/reboot/progression/almanacCatalog';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import { STUDIO_LAYOUT, STUDIO_RADIUS, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { FilterChip, SegmentBar, TactileButton } from '@/reboot/components/TactileKit';

export type LivingHabitMonumentProps = {
  almanac: TodayAlmanacState;
  isDarkTheme?: boolean;
  /** Rejects when the choice was not saved. */
  onSelectMonumentOverride: (monumentId: MonumentId | null) => Promise<void>;
  onOpenInspector: (monumentId: MonumentId) => void;
  onOpenAlmanac: () => void;
};

const CAMERA_ORDER: readonly CameraPresetId[] = ['iso', 'front', 'side', 'aerial'];

const EMBELLISHMENT_TIERS: readonly {
  tier: 1 | 2 | 3 | 4;
  title: string;
  iconActive: keyof typeof Ionicons.glyphMap;
  iconIdle: keyof typeof Ionicons.glyphMap;
}[] = [
  { tier: 1, title: 'Landscape', iconActive: 'leaf', iconIdle: 'leaf-outline' },
  { tier: 2, title: 'Light', iconActive: 'sunny', iconIdle: 'sunny-outline' },
  { tier: 3, title: 'Motion', iconActive: 'sync', iconIdle: 'sync-outline' },
  { tier: 4, title: 'Radiance', iconActive: 'sparkles', iconIdle: 'sparkles-outline' },
];

export function LivingHabitMonument({
  almanac,
  isDarkTheme,
  onSelectMonumentOverride,
  onOpenInspector,
  onOpenAlmanac,
}: LivingHabitMonumentProps) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion, showError } = useRebootFX();
  const { width } = useWindowDimensions();

  const isWide = width >= 680;
  const effectiveDark = isDarkTheme ?? palette.isDark;
  const stageHeight = isWide ? 360 : 320;

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [presetTrigger, setPresetTrigger] = useState(0);

  const [saveError, setSaveError] = useState<{ reason: string; attempt: number }>();
  const openRef = useRef(true);
  useEffect(() => {
    openRef.current = true;
    return () => {
      openRef.current = false;
    };
  }, []);

  const selectMonument = async (monumentId: MonumentId) => {
    try {
      await onSelectMonumentOverride(monumentId);
      setSaveError(undefined);
    } catch (err) {
      const reason = getSaveFailureMessage(err, 'Failed to update today’s monument selection.');
      // The dialog covers the toast, which is in view only once the dialog has closed.
      if (!openRef.current) showError('Could not switch monument', reason);
      setSaveError((prev) => ({ reason, attempt: (prev?.attempt ?? 0) + 1 }));
    }
  };

  const { activeMonument, calendarMonument, structuralStage, embellishmentTier } = almanac;
  const pctComplete = Math.round(almanac.completionRatio * 100);

  const matchedActiveFestival = useMemo(() => {
    if (activeMonument.kind !== 'festival') return null;
    return almanac.activeFestivals.find((m) => m.festivalId === activeMonument.id) ?? null;
  }, [activeMonument, almanac.activeFestivals]);

  const caption = useMemo(() => {
    if (activeMonument.kind === 'festival') {
      const occasion = activeMonument.occasionName ?? activeMonument.name;
      if (matchedActiveFestival && matchedActiveFestival.totalDays > 1) {
        return `${occasion}, day ${matchedActiveFestival.dayIndex} of ${matchedActiveFestival.totalDays}`;
      }
      return occasion;
    }
    return `Day ${activeMonument.dayOfMonth ?? calendarMonument.dayOfMonth ?? 1}`;
  }, [activeMonument, calendarMonument, matchedActiveFestival]);

  const nextFestivalMeta = useMemo(() => {
    const next = almanac.upcomingFestivals[0];
    if (!next) return null;
    const meta = MONUMENTS_BY_ID[next.festivalId];
    const occasionName = meta?.occasionName ?? meta?.name ?? next.festivalId;
    const daysLabel =
      next.daysUntil <= 0
        ? 'Today'
        : next.daysUntil === 1
          ? 'in 1 day'
          : `in ${next.daysUntil} days`;
    return {
      occasionName,
      daysLabel,
      daysUntil: next.daysUntil,
    };
  }, [almanac.upcomingFestivals]);

  const statusSummary = almanac.isCollectedToday
    ? `Collected${embellishmentTier > 0 ? ` with ${embellishmentTier} of 4 extras` : ''}`
    : `Stage ${structuralStage} of ${MAX_STRUCTURAL_STAGES}`;

  const pointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;
  const quiet = { ...STUDIO_TYPE.label, color: palette.inkSoft } as const;
  const group = {
    borderRadius: STUDIO_RADIUS.card,
    backgroundColor: palette.surface,
    paddingHorizontal: 16,
  } as const;

  return (
    <View style={{ paddingBottom: 20, gap: 24 }}>
      <View style={{ gap: 8 }}>
        <View
          style={{
            height: stageHeight,
            overflow: 'hidden',
            backgroundColor: effectiveDark ? '#14192E' : activeMonument.skyHex,
          }}
        >
          <Monument3DCanvas
            monumentId={activeMonument.id}
            structuralStage={structuralStage}
            embellishmentTier={embellishmentTier}
            skyPhase={almanac.skyPhase}
            isDarkTheme={effectiveDark}
            cameraPreset={cameraPreset}
            presetTrigger={presetTrigger}
            reduceMotion={reduceMotion}
            height={stageHeight}
            accessibilityLabel={`${activeMonument.name} 3D monument, ${activeMonument.regionTag}, ${statusSummary}`}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Inspect ${activeMonument.name} in 3D`}
            onPress={() => {
              playSound('tap');
              onOpenInspector(activeMonument.id);
            }}
            style={[
              {
                position: 'absolute',
                top: 12,
                right: 12,
                width: STUDIO_LAYOUT.target,
                height: STUDIO_LAYOUT.target,
                borderRadius: STUDIO_RADIUS.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: palette.surface,
              },
              pointer,
            ]}
          >
            <Ionicons name="expand-outline" size={19} color={palette.ink} />
          </Pressable>
        </View>
        <View
          role="group"
          accessibilityLabel="3D camera presets"
          style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 2 }}
        >
          {CAMERA_ORDER.map((presetId) => (
            <FilterChip
              key={presetId}
              label={CAMERA_PRESETS[presetId].label}
              accessibilityLabel={`Camera angle ${CAMERA_PRESETS[presetId].label}`}
              active={cameraPreset === presetId}
              onPress={() => {
                setCameraPreset(presetId);
                setPresetTrigger((n) => n + 1);
              }}
            />
          ))}
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, gap: 24 }}>
        <View style={{ gap: 12 }}>
          <View style={{ gap: 3 }}>
            <Text style={quiet}>
              {caption}, {activeMonument.regionTag}
            </Text>
            <Text style={{ ...STUDIO_TYPE.section, color: palette.ink }}>
              {activeMonument.name}
            </Text>
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Monument structural construction: ${structuralStage} of ${MAX_STRUCTURAL_STAGES} stages built`}
            accessibilityValue={{ min: 0, max: MAX_STRUCTURAL_STAGES, now: structuralStage }}
          >
            <SegmentBar
              total={MAX_STRUCTURAL_STAGES}
              filled={structuralStage}
              color={palette.ink}
            />
          </View>
          <View style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {almanac.isCollectedToday ? (
                <Ionicons name="checkmark-circle" size={18} color={palette.green} />
              ) : null}
              <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>{statusSummary}</Text>
            </View>
            <Text style={quiet}>
              {almanac.isRestDay
                ? 'Rest day. No habits are scheduled, and your rhythm is protected.'
                : `${pctComplete}% of today’s habits done. ${
                    almanac.isCollectedToday
                      ? '100% adds all 4 extras.'
                      : '75% completes the monument.'
                  }`}
            </Text>
          </View>
        </View>

        {almanac.overlappingChoices.length > 1 ? (
          <View style={{ gap: 10 }}>
            <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>
              {almanac.suggestCalendarSwitch
                ? 'Festival collected this year. Choose today’s monument'
                : 'Choose today’s monument'}
            </Text>
            {saveError ? (
              <Text
                // Remounted, so the same failure is announced again after another try.
                key={saveError.attempt}
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
                style={{ ...STUDIO_TYPE.label, color: palette.coral }}
              >
                Could not switch monument. {saveError.reason}
              </Text>
            ) : null}
            <View style={group}>
              {almanac.overlappingChoices.map((choice, index) => {
                const selected = choice.id === activeMonument.id;
                const kindTag =
                  choice.kind === 'festival'
                    ? (choice.occasionName ?? 'Festival')
                    : `Day ${choice.dayOfMonth ?? calendarMonument.dayOfMonth ?? 1}`;
                return (
                  <Pressable
                    key={choice.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Switch monument to ${choice.name} (${kindTag})`}
                    accessibilityState={{ selected }}
                    {...pressedProps(selected)}
                    onPress={() => {
                      playSound('tap');
                      void selectMonument(choice.id);
                    }}
                    style={[
                      {
                        minHeight: 64,
                        paddingVertical: 10,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        borderTopWidth: index ? 1 : 0,
                        borderTopColor: palette.border,
                      },
                      pointer,
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                      <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>{choice.name}</Text>
                      <Text style={quiet}>{kindTag}</Text>
                    </View>
                    <Ionicons
                      name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={24}
                      color={selected ? palette.ink : palette.inkMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={{ gap: 10 }}>
          <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>Extras after 75%</Text>
          <View style={group}>
            {EMBELLISHMENT_TIERS.map((item, index) => {
              const unlocked = embellishmentTier >= item.tier;
              const customLabel = activeMonument.embellishmentLabels[index];
              return (
                <View
                  key={item.tier}
                  accessible
                  accessibilityLabel={`${item.title} extra (${customLabel}): ${
                    unlocked ? 'Unlocked' : 'Locked'
                  }`}
                  style={{
                    minHeight: 60,
                    paddingVertical: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    borderTopWidth: index ? 1 : 0,
                    borderTopColor: palette.border,
                  }}
                >
                  <Ionicons
                    name={unlocked ? item.iconActive : item.iconIdle}
                    size={20}
                    color={unlocked ? palette.ink : palette.inkSoft}
                  />
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>{customLabel}</Text>
                    <Text style={quiet}>{item.title}</Text>
                  </View>
                  <Ionicons
                    name={unlocked ? 'checkmark' : 'lock-closed-outline'}
                    size={unlocked ? 20 : 16}
                    color={unlocked ? palette.green : palette.inkSoft}
                  />
                </View>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 12 }}>
          <Text style={[quiet, { textAlign: 'center' }]}>
            {nextFestivalMeta
              ? `Next festival: ${nextFestivalMeta.occasionName} ${nextFestivalMeta.daysLabel}`
              : '53 monuments in the Almanac'}
          </Text>
          <TactileButton label="Open Almanac" tone="surface" fullWidth onPress={onOpenAlmanac} />
        </View>
      </View>
    </View>
  );
}
