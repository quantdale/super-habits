import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  DISPLAY_FONT,
  MONO_FONT,
  SANS_FONT,
  SERIF_FONT,
  pickOnFillInk,
  useWorldTheme,
} from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { TactileCard } from '@/reboot/components/TactileKit';
import { Monument3DCanvas } from '@/reboot/components/monument3d/Monument3DCanvas';
import { CAMERA_PRESETS, type CameraPresetId } from '@/reboot/components/monument3d/cameraPresets';
import {
  TASK_STRUCTURES,
  type MonumentPiece,
  type MonumentState,
  type TaskStructureId,
} from '@/reboot/progression/livingWorlds';

const MATERIAL_HEX: Record<
  MonumentPiece['materialTone'],
  { mid: string; dark: string; pillBg: string; pillText: string }
> = {
  terracotta: {
    mid: '#DF563B',
    dark: '#A83822',
    pillBg: 'rgba(223, 86, 59, 0.14)',
    pillText: '#DF563B',
  },
  cobalt: {
    mid: '#3464DC',
    dark: '#2247A3',
    pillBg: 'rgba(52, 100, 220, 0.14)',
    pillText: '#3464DC',
  },
  jade: {
    mid: '#2B9962',
    dark: '#1D6E45',
    pillBg: 'rgba(43, 153, 98, 0.14)',
    pillText: '#2B9962',
  },
};

const CAMERA_ORDER: CameraPresetId[] = ['iso', 'front', 'side', 'aerial'];

export function LivingTaskMonument({
  monument,
  structureMode,
  todayDefaultStructureId,
  onSelectStructureMode,
}: {
  monument: MonumentState;
  structureMode: 'auto' | TaskStructureId;
  todayDefaultStructureId: TaskStructureId;
  onSelectStructureMode: (mode: 'auto' | TaskStructureId) => void;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const { width } = useWindowDimensions();
  const isCompact = width < 560;

  const [selectedPieceIdx, setSelectedPieceIdx] = useState<number | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [worldsOpen, setWorldsOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const effectiveSelectedIdx =
    monument.pieces.length === 0
      ? null
      : selectedPieceIdx !== null && selectedPieceIdx < monument.pieces.length
        ? selectedPieceIdx
        : monument.pieces.length - 1;

  const isDarkStage = monument.skyPhase === 'twilight' || palette.isDark;
  const selectedPiece =
    effectiveSelectedIdx !== null ? (monument.pieces[effectiveSelectedIdx] ?? null) : null;

  const pieceTones = monument.pieces.map((p) => p.materialTone);

  const stageHeight = isCompact ? 290 : 350;

  return (
    <TactileCard
      variant="hero"
      style={{
        overflow: 'hidden',
        backgroundColor: palette.surface,
      }}
    >
      {/* FULL-BLEED INTERACTIVE 3D LOW-POLY DIORAMA STAGE */}
      <View
        style={{
          position: 'relative',
          width: '100%',
          height: stageHeight,
          overflow: 'hidden',
          backgroundColor: isDarkStage ? '#14192E' : '#EFEAE0',
        }}
      >
        <Monument3DCanvas
          structureId={monument.structure.id}
          builtCount={monument.structuralTiersBuilt}
          skyLanternsCount={monument.skyLanternsCount}
          pieceTones={pieceTones}
          skyPhase={monument.skyPhase}
          isDarkTheme={palette.isDark}
          cameraPreset={cameraPreset}
          presetTrigger={presetTrigger}
          height={stageHeight}
        />

        {/* TOP OVERLAY HEADER: STRUCTURE IDENTITY, PHASE & 7-WORLD SWITCHER */}
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            paddingHorizontal: isCompact ? 14 : 22,
            paddingTop: isCompact ? 14 : 18,
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <View pointerEvents="none" style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  maxWidth: '100%',
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: isDarkStage
                    ? 'rgba(18, 22, 42, 0.72)'
                    : 'rgba(255, 255, 255, 0.82)',
                  borderWidth: 1,
                  borderColor: isDarkStage ? 'rgba(255,255,255,0.14)' : palette.border,
                }}
              >
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 99,
                    backgroundColor: monument.structure.accentHex,
                  }}
                />
                <Text
                  numberOfLines={1}
                  style={{
                    flexShrink: 1,
                    fontFamily: MONO_FONT,
                    fontWeight: '800',
                    fontSize: 10,
                    letterSpacing: 0.6,
                    color: isDarkStage ? '#F7EFE0' : palette.ink,
                  }}
                >
                  {isCompact
                    ? `${monument.structure.weekdayShort.toUpperCase()} · ${monument.completedCount} ${monument.completedCount === 1 ? 'STONE' : 'STONES'}`
                    : `${monument.structure.weekdayShort.toUpperCase()} · ${monument.structure.name.toUpperCase()} · ${monument.completedCount} ${monument.completedCount === 1 ? 'STONE' : 'STONES'}`}
                </Text>
              </View>
            </View>

            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: isCompact ? 20 : 24,
                letterSpacing: -0.5,
                color: isDarkStage ? '#FAF7F1' : palette.ink,
                marginTop: 5,
              }}
            >
              {monument.phaseTitle}
            </Text>
            <Text
              style={{
                fontFamily: SERIF_FONT,
                fontStyle: 'italic',
                fontSize: 13,
                color: isDarkStage ? 'rgba(245, 240, 230, 0.8)' : palette.inkSoft,
                marginTop: 1,
                maxWidth: 390,
              }}
              numberOfLines={2}
            >
              {monument.phaseSubtitle}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable
              onPress={() => {
                playSound('tap');
                setWorldsOpen((v) => !v);
              }}
              style={[
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: worldsOpen
                    ? monument.structure.accentHex
                    : isDarkStage
                      ? 'rgba(18, 22, 42, 0.78)'
                      : 'rgba(255, 255, 255, 0.88)',
                  borderWidth: 1,
                  borderColor: worldsOpen
                    ? monument.structure.accentHex
                    : isDarkStage
                      ? 'rgba(255,255,255,0.16)'
                      : palette.borderStrong,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Ionicons
                name="cube"
                size={13}
                color={worldsOpen ? '#FFFFFF' : isDarkStage ? '#F5E8C7' : palette.ink}
              />
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 12,
                  color: worldsOpen ? '#FFFFFF' : isDarkStage ? '#F5E8C7' : palette.ink,
                }}
              >
                7 Worlds
              </Text>
            </Pressable>
          </View>
        </View>

        {/* BOTTOM OVERLAY: ORBIT CUE (LEFT) + PREDETERMINED CAMERA ANGLES (RIGHT) */}
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            bottom: 12,
            left: isCompact ? 12 : 20,
            right: isCompact ? 12 : 20,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <View
            pointerEvents="none"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: isDarkStage ? 'rgba(16, 20, 38, 0.72)' : 'rgba(255, 255, 255, 0.78)',
              borderWidth: 1,
              borderColor: isDarkStage ? 'rgba(255,255,255,0.12)' : palette.border,
            }}
          >
            <Ionicons
              name="move"
              size={12}
              color={isDarkStage ? 'rgba(245,240,230,0.82)' : palette.inkSoft}
            />
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 11,
                color: isDarkStage ? 'rgba(245,240,230,0.86)' : palette.inkSoft,
              }}
            >
              Drag to orbit 3D
            </Text>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              padding: 4,
              borderRadius: 999,
              backgroundColor: isDarkStage ? 'rgba(16, 20, 38, 0.78)' : 'rgba(255, 255, 255, 0.86)',
              borderWidth: 1,
              borderColor: isDarkStage ? 'rgba(255,255,255,0.14)' : palette.border,
            }}
          >
            {CAMERA_ORDER.map((presetId) => {
              const active = cameraPreset === presetId;
              return (
                <Pressable
                  key={presetId}
                  onPress={() => {
                    playSound('tap');
                    setCameraPreset(presetId);
                    setPresetTrigger((n) => n + 1);
                  }}
                  style={[
                    {
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: active ? monument.structure.accentHex : 'transparent',
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 11,
                      color: active
                        ? '#FFFFFF'
                        : isDarkStage
                          ? 'rgba(245,240,230,0.8)'
                          : palette.inkSoft,
                    }}
                  >
                    {CAMERA_PRESETS[presetId].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* COLLAPSIBLE 7-DAY ARCHITECTURAL WORLD GALLERY */}
      {worldsOpen ? (
        <View
          style={{
            paddingHorizontal: isCompact ? 14 : 22,
            paddingVertical: 14,
            borderTopWidth: 1,
            borderTopColor: palette.border,
            backgroundColor: palette.surfaceSubtle,
            gap: 10,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 11,
                color: palette.inkSoft,
                letterSpacing: 0.6,
              }}
            >
              7 DAILY ARCHITECTURES — ROTATES AUTOMATICALLY EACH DAY OF THE WEEK
            </Text>
            <Pressable
              onPress={() => {
                playSound('tap');
                onSelectStructureMode('auto');
              }}
              style={[
                {
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: structureMode === 'auto' ? palette.blue : palette.surface,
                  borderWidth: 1,
                  borderColor: structureMode === 'auto' ? palette.blue : palette.border,
                },
                Platform.OS === 'web' ? { cursor: 'pointer' } : null,
              ]}
            >
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '800',
                  fontSize: 11,
                  color: structureMode === 'auto' ? pickOnFillInk(palette.blue) : palette.inkSoft,
                }}
              >
                Auto (Today)
              </Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {TASK_STRUCTURES.map((st) => {
              const isSelected = monument.structure.id === st.id;
              const isTodayAuto = st.id === todayDefaultStructureId;
              return (
                <Pressable
                  key={st.id}
                  onPress={() => {
                    playSound('tap');
                    onSelectStructureMode(st.id);
                  }}
                  style={[
                    {
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      borderRadius: 14,
                      backgroundColor: isSelected ? palette.surface : 'rgba(255,255,255,0.42)',
                      borderWidth: 1.5,
                      borderColor: isSelected ? st.accentHex : palette.border,
                      minWidth: 118,
                      gap: 2,
                    },
                    palette.isDark && !isSelected
                      ? { backgroundColor: 'rgba(255,255,255,0.04)' }
                      : null,
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 10,
                        color: st.accentHex,
                      }}
                    >
                      {st.weekdayShort.toUpperCase()}
                      {isTodayAuto ? ' · TODAY' : ''}
                    </Text>
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 99,
                        backgroundColor: st.accentHex,
                      }}
                    />
                  </View>
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontWeight: '800',
                      fontSize: 13,
                      color: palette.ink,
                    }}
                    numberOfLines={1}
                  >
                    {st.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* COMPACT 1-LINE SUMMARY FOOTER + EXPANDABLE MILESTONES & STONE LEDGER */}
      <View
        style={{
          paddingHorizontal: isCompact ? 16 : 22,
          paddingVertical: 12,
          borderTopWidth: 1,
          borderTopColor: palette.border,
          backgroundColor: palette.surface,
          gap: 11,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 11.5,
                color: palette.ink,
              }}
            >
              {monument.structuralTiersBuilt}/6 tiers built
            </Text>
            <Text style={{ color: palette.inkMuted }}>·</Text>
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 12,
                color: palette.inkSoft,
              }}
            >
              {monument.nextBlueprintLabel}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              playSound('tick');
              setLedgerOpen((v) => !v);
            }}
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 99,
                backgroundColor: ledgerOpen ? palette.blueSoft : palette.surfaceSubtle,
              },
              Platform.OS === 'web' ? { cursor: 'pointer' } : null,
            ]}
          >
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '800',
                fontSize: 11.5,
                color: ledgerOpen ? palette.blue : palette.inkSoft,
              }}
            >
              Milestones & Stones
            </Text>
            <Ionicons
              name={ledgerOpen ? 'chevron-up' : 'chevron-down'}
              size={13}
              color={ledgerOpen ? palette.blue : palette.inkMuted}
            />
          </Pressable>
        </View>

        {ledgerOpen ? (
          <>
            {/* 3 Milestone Visual Effect Threshold Pills */}
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              {[
                {
                  step: 3,
                  label: monument.structure.thresholds.raysLabel,
                  active: monument.thresholds.raysUnlocked,
                  icon: 'sunny' as const,
                },
                {
                  step: 5,
                  label: monument.structure.thresholds.motionLabel,
                  active: monument.thresholds.motionUnlocked,
                  icon: 'sync' as const,
                },
                {
                  step: 6,
                  label: monument.structure.thresholds.crownLabel,
                  active: monument.thresholds.crownUnlocked,
                  icon: 'sparkles' as const,
                },
              ].map((th) => (
                <View
                  key={th.step}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: th.active
                      ? `${monument.structure.accentHex}1A`
                      : palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: th.active ? `${monument.structure.accentHex}55` : 'transparent',
                  }}
                >
                  <Ionicons
                    name={th.active ? th.icon : 'lock-closed-outline'}
                    size={11}
                    color={th.active ? monument.structure.accentHex : palette.inkMuted}
                  />
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 10,
                      color: th.active ? monument.structure.accentHex : palette.inkMuted,
                    }}
                  >
                    {th.step} · {th.label}
                  </Text>
                </View>
              ))}
            </View>

            {/* Stone Ledger Chips */}
            {monument.pieces.length === 0 ? (
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '600',
                  fontSize: 12,
                  color: palette.inkMuted,
                }}
              >
                Complete tasks below to lay stones · Urgent = Terracotta · Focus = Cobalt · Chill =
                Jade
              </Text>
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, alignItems: 'center' }}
                >
                  {monument.pieces.map((piece) => {
                    const active = selectedPiece?.index === piece.index;
                    const mat = MATERIAL_HEX[piece.materialTone];
                    return (
                      <Pressable
                        key={piece.todoId}
                        onPress={() => {
                          playSound('tap');
                          setSelectedPieceIdx(piece.index);
                        }}
                        style={[
                          {
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            paddingHorizontal: 11,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: active ? mat.mid : mat.pillBg,
                            borderWidth: 1,
                            borderColor: active ? mat.dark : 'transparent',
                          },
                          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                        ]}
                      >
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '800',
                            fontSize: 11,
                            color: active ? '#FFFFFF' : mat.pillText,
                          }}
                        >
                          #{piece.index + 1}
                        </Text>
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '800',
                            fontSize: 12,
                            color: active ? '#FFFFFF' : palette.ink,
                          }}
                        >
                          {piece.shortLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {selectedPiece ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      paddingHorizontal: 12,
                      paddingVertical: 9,
                      borderRadius: 13,
                      backgroundColor: palette.surfaceSubtle,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                      <View
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          backgroundColor: MATERIAL_HEX[selectedPiece.materialTone].mid,
                          transform: [{ rotate: '45deg' }],
                        }}
                      />
                      <Text
                        style={{
                          fontFamily: SANS_FONT,
                          fontWeight: '700',
                          fontSize: 13,
                          color: palette.ink,
                          flex: 1,
                        }}
                        numberOfLines={1}
                      >
                        <Text style={{ color: palette.inkMuted }}>{selectedPiece.tierLabel}: </Text>
                        {selectedPiece.todoTitle}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 11,
                        color: MATERIAL_HEX[selectedPiece.materialTone].pillText,
                        textTransform: 'uppercase',
                      }}
                    >
                      {selectedPiece.priority}
                    </Text>
                  </View>
                ) : null}
              </>
            )}
          </>
        ) : null}
      </View>
    </TactileCard>
  );
}
