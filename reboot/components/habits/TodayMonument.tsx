import React, { useCallback, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  STUDIO_LAYOUT,
  STUDIO_RADIUS,
  STUDIO_TYPE,
  bigNumber,
  useWorldTheme,
} from '@/reboot/theme';
import { useTightText } from '@/core/ui/useTextScale';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { SegmentBar } from '@/reboot/components/TactileKit';
import { V2DialogHeader, V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import {
  LivingHabitMonument,
  type LivingHabitMonumentProps,
} from '@/reboot/components/monument3d/LivingHabitMonument';
import { LiveMonument } from '@/reboot/components/monument3d/LiveMonument';
import {
  COLLECTIBLE_THRESHOLD,
  MAX_EMBELLISHMENT_TIERS,
  MAX_STRUCTURAL_STAGES,
  type TodayAlmanacState,
} from '@/reboot/progression/almanacEngine';

/**
 * Today's building, live in its card with its real progress. The view button opens camera
 * angles, extras and the other buildings to choose from.
 */
export function TodayMonument({
  almanac,
  layout,
  height,
  openerRef,
  onOpen,
}: {
  almanac: TodayAlmanacState;
  /** `card` spans the list with text on the left; `panel` stands beside it with text on top. */
  layout: 'card' | 'panel';
  height: number;
  openerRef: React.Ref<View>;
  onOpen: () => void;
}) {
  const { palette } = useWorldTheme();
  const [turned, setTurned] = useState(false);
  const onTurn = useCallback(() => setTurned(true), []);
  const { activeMonument: monument, structuralStage, embellishmentTier } = almanac;
  // Large text takes the full width, with the building below it as in the side panel.
  const tight = useTightText();
  const panel = layout === 'panel' || tight;
  const extras = structuralStage >= MAX_STRUCTURAL_STAGES ? embellishmentTier : 0;
  const status = almanac.isCollectedToday
    ? `Collected${extras ? ` with ${extras} of ${MAX_EMBELLISHMENT_TIERS} extras` : ''}`
    : `Stage ${structuralStage} of ${MAX_STRUCTURAL_STAGES}`;
  const caption =
    monument.kind === 'festival' ? (monument.occasionName ?? 'Festival') : 'Building today';
  const choices = almanac.overlappingChoices.length;
  const goal = `Finish ${Math.round(COLLECTIBLE_THRESHOLD * 100)}% of today’s habits to complete it.`;
  const hint = turned || Platform.OS !== 'web' ? null : 'Drag to turn';
  const note = panel && !almanac.isCollectedToday ? goal : hint;
  const small = { ...STUDIO_TYPE.label, color: palette.skySoft } as const;

  return (
    <View
      style={{
        height: tight ? height + 190 : height,
        borderRadius: STUDIO_RADIUS.block,
        overflow: 'hidden',
        backgroundColor: palette.sky,
      }}
    >
      <LiveMonument
        monument={monument}
        structuralStage={structuralStage}
        embellishmentTier={embellishmentTier}
        placement={panel ? 'center' : 'side'}
        accessibilityLabel={`${monument.name}, ${status}. Use the left and right arrow keys to turn it.`}
        onTurn={onTurn}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: tight ? 64 : 20,
          left: 20,
          right: tight ? 20 : panel ? (almanac.overlappingChoices.length > 1 ? 124 : 72) : '52%',
          gap: 3,
        }}
      >
        <Text style={small}>{caption}</Text>
        <Text
          accessibilityRole="header"
          style={[STUDIO_TYPE.section, { lineHeight: 25, color: palette.skyInk }]}
        >
          {monument.name}
        </Text>
        {note ? <Text style={[small, { marginTop: 5, fontSize: 13 }]}>{note}</Text> : null}
      </View>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 20, right: 20, bottom: 20, gap: 10 }}
      >
        <View accessible accessibilityLabel={status}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={[bigNumber(44), { color: palette.skyInk }]}>{structuralStage}</Text>
            <Text style={small}>of {MAX_STRUCTURAL_STAGES}</Text>
          </View>
          {extras ? (
            <Text style={small}>
              {extras} of {MAX_EMBELLISHMENT_TIERS} extras
            </Text>
          ) : null}
        </View>
        <SegmentBar total={MAX_STRUCTURAL_STAGES} filled={structuralStage} color={palette.skyInk} />
      </View>
      <Pressable
        ref={openerRef}
        accessibilityRole="button"
        accessibilityLabel={`View today’s monument in 3D: ${monument.name}. ${status}${
          choices > 1 ? `. ${choices} monuments to choose from` : ''
        }`}
        onPress={onOpen}
        style={[
          {
            position: 'absolute',
            top: 12,
            right: 12,
            minWidth: STUDIO_LAYOUT.target,
            height: STUDIO_LAYOUT.target,
            flexDirection: 'row',
            gap: 6,
            paddingHorizontal: choices > 1 ? 14 : 0,
            borderRadius: STUDIO_RADIUS.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: palette.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.72)',
          },
          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
        ]}
      >
        {choices > 1 ? (
          <Text style={[STUDIO_TYPE.label, { color: palette.skyInk }]}>{choices} today</Text>
        ) : null}
        <Ionicons name="expand-outline" size={19} color={palette.skyInk} />
      </Pressable>
    </View>
  );
}

/** The full scene and its controls. The WebGL canvas exists only while this is open. */
export function MonumentDialog({
  open,
  onClose,
  ...scene
}: LivingHabitMonumentProps & { open: boolean; onClose: () => void }) {
  const { reduceMotion } = useRebootFX();
  return (
    <V2ModalDialog
      visible={open}
      animationType={reduceMotion ? 'none' : 'fade'}
      title="Today’s monument"
      maxWidth={780}
      backdropStyle={{ padding: 8 }}
      bodyStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 }}
      onClose={onClose}
      header={
        <V2DialogHeader
          title="Today’s monument"
          closeLabel="Close today’s monument"
          onClose={onClose}
        />
      }
    >
      {open ? <LivingHabitMonument {...scene} /> : null}
    </V2ModalDialog>
  );
}
