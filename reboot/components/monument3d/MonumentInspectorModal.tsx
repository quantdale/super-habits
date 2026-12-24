import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { toDateKey } from '@/lib/time';
import { FilterChip, TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import { Monument3DCanvas } from '@/reboot/components/monument3d/Monument3DCanvas';
import { CAMERA_PRESETS, type CameraPresetId } from '@/reboot/components/monument3d/cameraPresets';
import { CollectionHeading } from '@/reboot/components/passport/CollectionCards';
import { formatIsoDate, nextFestivalDates } from '@/reboot/components/passport/passportModel';
import { pressedProps } from '@/reboot/components/pressedProps';
import {
  MONUMENTS_BY_ID,
  type MonumentId,
  type MonumentMeta,
} from '@/reboot/progression/almanacCatalog';
import {
  MAX_EMBELLISHMENT_TIERS,
  MAX_STRUCTURAL_STAGES,
  type AlmanacCollectionEntry,
  type AlmanacSkyPhase,
} from '@/reboot/progression/almanacEngine';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_RADIUS, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';

export type MonumentInspectorModalProps = {
  visible: boolean;
  monumentId: MonumentId | null;
  collectionEntry?: AlmanacCollectionEntry | null;
  liveStage?: number;
  liveEmbellishment?: number;
  isDarkTheme?: boolean;
  onClose: () => void;
};

const CAMERA_ORDER: readonly CameraPresetId[] = ['iso', 'front', 'side', 'aerial'];
const LAST_STEP = MAX_STRUCTURAL_STAGES + MAX_EMBELLISHMENT_TIERS;
const EXTRAS = ['Landscape', 'Light', 'Motion', 'Radiance'] as const;
const STAGE_STEPS = Array.from({ length: MAX_STRUCTURAL_STAGES + 1 }, (_, index) => index);

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, Math.round(value)));

/** One timeline for the build: 0 is the blueprint, then the stages, then the extras. */
function firstStep(
  unlocked: boolean,
  bestExtras: number,
  liveStage: number | undefined,
  liveExtras: number | undefined,
): number {
  if (liveStage !== undefined) {
    const stage = clamp(liveStage, MAX_STRUCTURAL_STAGES);
    return stage < MAX_STRUCTURAL_STAGES
      ? stage
      : stage + clamp(liveExtras ?? 0, MAX_EMBELLISHMENT_TIERS);
  }
  return unlocked ? MAX_STRUCTURAL_STAGES + clamp(bestExtras, MAX_EMBELLISHMENT_TIERS) : 0;
}

function skyPhaseForStep(step: number): AlmanacSkyPhase {
  if (step <= 0) return 'mist';
  if (step <= 5) return 'dawn';
  if (step < MAX_STRUCTURAL_STAGES) return 'sunlit';
  if (step < LAST_STEP) return 'golden';
  return 'radiant';
}

function stepCaption(monument: MonumentMeta, step: number): { title: string; detail: string } {
  if (step === 0) return { title: 'Blueprint', detail: 'The plan before building starts' };
  if (step <= MAX_STRUCTURAL_STAGES) {
    return {
      title: `Stage ${step} of ${MAX_STRUCTURAL_STAGES}`,
      detail: monument.stageLabels[step - 1] ?? '',
    };
  }
  const extra = step - MAX_STRUCTURAL_STAGES;
  return {
    title: `Extra ${extra} of ${MAX_EMBELLISHMENT_TIERS}`,
    detail: monument.embellishmentLabels[extra - 1] ?? EXTRAS[extra - 1] ?? '',
  };
}

function returnLine(monument: MonumentMeta): string {
  if (monument.kind === 'calendar') return `Returns on day ${monument.dayOfMonth ?? 1}`;
  const next = monument.festivalId && nextFestivalDates(toDateKey())[monument.festivalId];
  return next
    ? `Returns on ${formatIsoDate(next)}`
    : `Returns with ${monument.occasionName ?? monument.name}`;
}

function MonumentInspectorContent({
  monument,
  collectionEntry,
  liveStage,
  liveEmbellishment,
  isDarkTheme,
  onClose,
}: Omit<MonumentInspectorModalProps, 'visible' | 'monumentId'> & { monument: MonumentMeta }) {
  const { palette } = useWorldTheme();
  const { playSound, reduceMotion } = useRebootFX();
  const dark = isDarkTheme ?? palette.isDark;
  const unlocked = Boolean(collectionEntry?.unlocked);
  const canInspectBuild = unlocked || liveStage !== undefined;

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [timelineStep, setTimelineStep] = useState(() =>
    firstStep(unlocked, collectionEntry?.bestEmbellishmentTier ?? 0, liveStage, liveEmbellishment),
  );
  const [isReplaying, setIsReplaying] = useState(false);

  useEffect(() => {
    if (!isReplaying || !canInspectBuild) return;
    const timer = setInterval(
      () => {
        setTimelineStep((prev) => {
          if (prev < LAST_STEP) return prev + 1;
          setIsReplaying(false);
          return LAST_STEP;
        });
      },
      reduceMotion ? 850 : 600,
    );
    return () => clearInterval(timer);
  }, [isReplaying, canInspectBuild, reduceMotion]);

  const step = canInspectBuild ? timelineStep : 0;
  const caption = stepCaption(monument, step);
  const goTo = (next: number) => {
    setIsReplaying(false);
    setTimelineStep(clamp(next, LAST_STEP));
  };

  const record = unlocked && collectionEntry ? collectionEntry : null;
  const label = { ...STUDIO_TYPE.label, color: palette.inkSoft };

  return (
    <V2ModalDialog
      visible
      title={`${monument.name} in 3D`}
      maxWidth={640}
      onClose={onClose}
      header={
        <V2DialogHeader
          title={monument.name}
          subtitle={
            monument.kind === 'festival'
              ? (monument.occasionName ?? 'Festival monument')
              : `Day ${monument.dayOfMonth ?? 1} of the month`
          }
          closeLabel="Close monument inspector"
          onClose={onClose}
        />
      }
    >
      <View style={{ gap: 20 }}>
        <View style={{ gap: 10 }}>
          <View
            style={{
              height: 320,
              borderRadius: STUDIO_RADIUS.block,
              overflow: 'hidden',
              backgroundColor: dark ? '#14192E' : monument.skyHex,
            }}
          >
            <Monument3DCanvas
              monumentId={monument.id}
              structuralStage={Math.min(MAX_STRUCTURAL_STAGES, step)}
              embellishmentTier={Math.max(0, step - MAX_STRUCTURAL_STAGES)}
              skyPhase={skyPhaseForStep(step)}
              isDarkTheme={dark}
              cameraPreset={cameraPreset}
              presetTrigger={presetTrigger}
              reduceMotion={reduceMotion}
              height={320}
              accessibilityLabel={`Interactive 3D view of ${monument.name}, ${caption.title}, ${caption.detail}`}
            />
          </View>
          <View
            accessibilityRole="toolbar"
            accessibilityLabel="Camera"
            style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}
          >
            {CAMERA_ORDER.map((id) => (
              <FilterChip
                key={id}
                label={CAMERA_PRESETS[id].label}
                accessibilityLabel={`Camera preset ${CAMERA_PRESETS[id].label}`}
                active={cameraPreset === id}
                onPress={() => {
                  setCameraPreset(id);
                  setPresetTrigger((n) => n + 1);
                }}
              />
            ))}
          </View>
        </View>

        {canInspectBuild ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <View
                accessibilityLiveRegion="polite"
                style={{ flexGrow: 1, flexShrink: 1, flexBasis: 170 }}
              >
                <Text style={{ ...STUDIO_TYPE.section, color: palette.ink }}>{caption.title}</Text>
                <Text style={label}>{caption.detail}</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <TactileButton
                  icon="remove"
                  accessibilityLabel="Previous construction stage"
                  tone="surface"
                  size="sm"
                  disabled={step <= 0}
                  onPress={() => goTo(step - 1)}
                />
                <TactileButton
                  icon="add"
                  accessibilityLabel="Next construction stage"
                  tone="surface"
                  size="sm"
                  disabled={step >= LAST_STEP}
                  onPress={() => goTo(step + 1)}
                />
                <TactileButton
                  label={isReplaying ? 'Pause' : 'Replay'}
                  icon={isReplaying ? 'pause' : 'play'}
                  accessibilityLabel={isReplaying ? 'Pause build replay' : 'Replay monument build'}
                  size="sm"
                  onPress={() => {
                    if (!isReplaying && step >= LAST_STEP) setTimelineStep(0);
                    setIsReplaying(!isReplaying);
                  }}
                />
              </View>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingVertical: 3 }}
            >
              {STAGE_STEPS.map((index) => (
                <FilterChip
                  key={index}
                  choice
                  label={index === 0 ? 'Blueprint' : `${index}`}
                  accessibilityLabel={
                    index === 0 ? 'Blueprint' : `Stage ${index}: ${monument.stageLabels[index - 1]}`
                  }
                  active={step === index}
                  onPress={() => goTo(index)}
                />
              ))}
            </ScrollView>
            <Text style={label}>Extras, once 75% of the day’s habits are done</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {EXTRAS.map((name, index) => {
                const value = MAX_STRUCTURAL_STAGES + index + 1;
                const selected = step === value;
                const detail = monument.embellishmentLabels[index];
                return (
                  <Pressable
                    key={name}
                    accessibilityRole="button"
                    accessibilityLabel={`${name}: ${detail}`}
                    accessibilityState={{ selected }}
                    {...pressedProps(selected)}
                    onPress={() => {
                      playSound('tap');
                      goTo(value);
                    }}
                    style={[
                      {
                        flexGrow: 1,
                        flexBasis: 150,
                        minHeight: 60,
                        paddingHorizontal: 16,
                        paddingVertical: 10,
                        borderRadius: 18,
                        justifyContent: 'center',
                        backgroundColor: selected ? palette.cta : palette.fill,
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text
                        style={{
                          ...STUDIO_TYPE.name,
                          color: selected ? palette.onCta : palette.ink,
                        }}
                      >
                        {name}
                      </Text>
                      {step >= value ? (
                        <Ionicons
                          name="checkmark"
                          size={16}
                          color={selected ? palette.onCta : palette.ink}
                        />
                      ) : null}
                    </View>
                    <Text style={{ ...label, color: selected ? palette.onCta : palette.inkSoft }}>
                      {detail}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <TactileCard tintBg={palette.honey} style={{ padding: 20, gap: 4 }}>
            <Text style={{ ...STUDIO_TYPE.section, color: palette.honeyInk }}>
              {returnLine(monument)}
            </Text>
            <Text style={{ ...STUDIO_TYPE.body, color: palette.honeySoft }}>
              Finish 75% of that day’s habits to build it in full 3D and add it to your collection.
            </Text>
          </TactileCard>
        )}

        <View style={{ gap: 6 }}>
          <CollectionHeading title={monument.regionTag} note={monument.heritage} />
          <Text style={{ ...STUDIO_TYPE.body, color: palette.ink }}>{monument.tagline}</Text>
          {monument.culturalNote ? (
            <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>
              {monument.culturalNote}
            </Text>
          ) : null}
        </View>

        {record ? (
          <View>
            <CollectionHeading title="Your record" />
            {[
              ['Times built', `${record.timesEarned}`],
              ['First built', formatIsoDate(record.firstEarnedDate)],
              ['Last built', formatIsoDate(record.lastEarnedDate)],
              ['Most extras', `${record.bestEmbellishmentTier} of ${MAX_EMBELLISHMENT_TIERS}`],
              ...(monument.kind === 'festival' && record.earnedYears.length
                ? [['Years', [...record.earnedYears].sort((a, b) => a - b).join(', ')]]
                : []),
            ].map(([name, value]) => (
              <View
                key={name}
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  columnGap: 16,
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderColor: palette.border,
                }}
              >
                <Text style={{ ...STUDIO_TYPE.body, color: palette.inkSoft }}>{name}</Text>
                <Text style={{ ...STUDIO_TYPE.name, color: palette.ink }}>{value}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </V2ModalDialog>
  );
}

export function MonumentInspectorModal({
  visible,
  monumentId,
  ...props
}: MonumentInspectorModalProps) {
  const monument = visible && monumentId ? MONUMENTS_BY_ID[monumentId] : undefined;
  return monument ? (
    <MonumentInspectorContent key={monument.id} monument={monument} {...props} />
  ) : null;
}
