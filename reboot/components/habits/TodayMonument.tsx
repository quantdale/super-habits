import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DISPLAY_FONT, STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { GlossyProgressBar, TactileCard } from '@/reboot/components/TactileKit';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import {
  LivingHabitMonument,
  type LivingHabitMonumentProps,
} from '@/reboot/components/monument3d/LivingHabitMonument';
import { MonumentMedallion } from '@/reboot/components/monument3d/MonumentMedallion';
import { MAX_STRUCTURAL_STAGES, type TodayAlmanacState } from '@/reboot/progression/almanacEngine';

const webPointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;

/**
 * Today's monument as compact vector art plus its real build progress. The 3D scene, camera,
 * festivals and embellishments open on demand, so no WebGL runs behind the habit list.
 */
export function TodayMonument({
  almanac,
  layout,
  openerRef,
  onOpen,
}: {
  almanac: TodayAlmanacState;
  layout: 'strip' | 'panel';
  openerRef: React.Ref<View>;
  onOpen: () => void;
}) {
  const { palette } = useWorldTheme();
  const { activeMonument: monument, structuralStage, embellishmentTier } = almanac;
  const panel = layout === 'panel';
  const collected = almanac.isCollectedToday;
  const stages = `${structuralStage}/${MAX_STRUCTURAL_STAGES} stages (${Math.round(
    almanac.completionRatio * 100,
  )}%)`;
  const reward = collected
    ? `Collected${embellishmentTier > 0 ? ` · +${embellishmentTier}/4 bonus` : ''}`
    : null;
  const occasion = monument.kind === 'festival' ? (monument.occasionName ?? 'Festival') : null;
  const choices =
    almanac.overlappingChoices.length > 1
      ? `${almanac.overlappingChoices.length} monuments to choose from`
      : null;
  const status = panel
    ? stages
    : (reward ?? `Stage ${structuralStage} of ${MAX_STRUCTURAL_STAGES}`);

  return (
    <Pressable
      ref={openerRef}
      accessibilityRole="button"
      accessibilityLabel={`View today’s monument in 3D: ${monument.name}. ${
        reward ?? `Stage ${structuralStage} of ${MAX_STRUCTURAL_STAGES}`
      }`}
      onPress={onOpen}
      style={[{ borderRadius: 24 }, webPointer]}
    >
      <TactileCard
        style={
          panel
            ? { padding: 18, gap: 14, alignItems: 'center' }
            : {
                paddingVertical: 8,
                paddingLeft: 8,
                paddingRight: 12,
                gap: 12,
                flexDirection: 'row',
                alignItems: 'center',
              }
        }
      >
        <MonumentMedallion
          monument={monument}
          size={panel ? 208 : 56}
          structuralStage={structuralStage}
          embellishmentTier={embellishmentTier}
        />
        <View style={panel ? { width: '100%', gap: 8 } : { flex: 1, minWidth: 0, gap: 4 }}>
          <View>
            {occasion ? (
              <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>{occasion}</Text>
            ) : null}
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: panel ? 18 : 15,
                lineHeight: panel ? 23 : 19,
                color: palette.ink,
              }}
            >
              {monument.name}
            </Text>
          </View>
          <GlossyProgressBar
            ratio={structuralStage / MAX_STRUCTURAL_STAGES}
            color={collected ? palette.green : monument.accentHex}
            height={panel ? 9 : 6}
          />
          <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>{status}</Text>
          {panel && reward ? (
            <Text style={[STUDIO_TYPE.label, { color: palette.ink }]}>{reward}</Text>
          ) : null}
          {choices ? (
            <Text style={[STUDIO_TYPE.label, { color: palette.inkSoft }]}>{choices}</Text>
          ) : null}
        </View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            minHeight: panel ? 44 : 36,
            width: panel ? '100%' : undefined,
            paddingHorizontal: 11,
            borderRadius: 999,
            borderWidth: 1.5,
            borderColor: palette.borderStrong,
            backgroundColor: palette.surfaceSubtle,
          }}
        >
          <Ionicons name="cube-outline" size={16} color={palette.ink} />
          <Text style={[STUDIO_TYPE.label, { color: palette.ink }]}>
            {panel ? 'View in 3D' : '3D'}
          </Text>
        </View>
      </TactileCard>
    </Pressable>
  );
}

/** The full scene and its controls. The WebGL canvas exists only while this is open. */
export function MonumentDialog({
  open,
  onClose,
  ...scene
}: LivingHabitMonumentProps & { open: boolean; onClose: () => void }) {
  const { palette } = useWorldTheme();
  const { reduceMotion } = useRebootFX();
  return (
    <V2ModalDialog
      visible={open}
      animationType={reduceMotion ? 'none' : 'fade'}
      title="Today’s monument"
      scroll
      backdropStyle={{ padding: 8 }}
      onClose={onClose}
    >
      {open ? (
        <View
          style={{
            width: '100%',
            maxWidth: 780,
            borderRadius: 30,
            overflow: 'hidden',
            backgroundColor: palette.surface,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingLeft: 18,
              paddingRight: 6,
              paddingVertical: 6,
            }}
          >
            <Text
              accessibilityRole="header"
              style={[STUDIO_TYPE.section, { flex: 1, color: palette.ink }]}
            >
              Today’s monument
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close today’s monument"
              onPress={onClose}
              style={[
                { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
                webPointer,
              ]}
            >
              <Ionicons name="close" size={24} color={palette.inkSoft} />
            </Pressable>
          </View>
          <LivingHabitMonument {...scene} />
        </View>
      ) : null}
    </V2ModalDialog>
  );
}
