import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  Text,
  View,
  useWindowDimensions,
  type ImageStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootData } from '@/reboot/store/useRebootData';
import { useRebootSession, type FocusSoundscapeId } from '@/reboot/store/useRebootSession';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { STUDIO_ART } from '@/reboot/assets';
import {
  KickerLabel,
  LiveSoundBars,
  StudioHeader,
  TactileButton,
  TactileCard,
} from '@/reboot/components/TactileKit';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
import type { Todo } from '@/core/db/types';

const PRESETS = [
  { label: '5m Reset', minutes: 5, tag: 'BREATHE' },
  { label: '15m Sprint', minutes: 15, tag: 'QUICK' },
  { label: '25m Deep', minutes: 25, tag: 'CLASSIC' },
  { label: '50m Flow', minutes: 50, tag: 'MARATHON' },
];

const SOUNDSCAPES: {
  id: FocusSoundscapeId;
  label: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'silent', label: 'Pure Silence', desc: 'Crisp quiet room', icon: 'volume-mute' },
  { id: 'rain', label: 'Warm Rain', desc: 'Soft window drizzle', icon: 'rainy' },
  { id: 'hum', label: 'Deep Hum', desc: 'Warm harmonic drone', icon: 'radio' },
  { id: 'vinyl', label: 'Cozy Cafe', desc: 'Filtered brown noise', icon: 'cafe' },
];

function formatClock(sec: number): string {
  const abs = Math.abs(sec);
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function FocusObservatoryScreen({
  initialLinkedTodo,
  onClearLinkedTodo,
}: {
  initialLinkedTodo?: Todo | null;
  onClearLinkedTodo?: () => void;
}) {
  const { palette } = useWorldTheme();
  const data = useRebootData();
  const session = useRebootSession();
  const { playSound, showError, triggerMilestone } = useRebootFX();
  const { width } = useWindowDimensions();
  const isWide = width >= 880;
  const uid = useId().replace(/:/g, '');
  const isWeb = Platform.OS === 'web';

  const [logging, setLogging] = useState(false);
  const loggingRef = useRef(false);

  const {
    focusDurationMin: durationMin,
    focusRunning: running,
    focusStartedAtMs: startedAtMs,
    focusElapsedTotalSec: elapsedTotalSec,
    focusSecondsLeft: secondsLeft,
    focusOvershootSec: overshootSec,
    focusSoundscape: soundscape,
    focusLinkedTodoId: linkedTodoId,
    selectFocusPreset,
    adjustFocusMinutes,
    toggleFocusRunning,
    resetFocusSession,
    setFocusSoundscape,
    setFocusLinkedTodoId,
  } = session;

  useEffect(() => {
    if (initialLinkedTodo?.id && initialLinkedTodo.id !== linkedTodoId) {
      setFocusLinkedTodoId(initialLinkedTodo.id);
    }
  }, [initialLinkedTodo, linkedTodoId, setFocusLinkedTodoId]);

  const activeTodos = useMemo(() => data.todos.filter((t) => !t.completed), [data.todos]);
  const linkedTodo = useMemo(
    () => activeTodos.find((t) => t.id === linkedTodoId) ?? null,
    [activeTodos, linkedTodoId],
  );

  // Real synthesized Web Audio ambient soundscape engine
  const audioRef = useRef<{ stop: () => void } | null>(null);
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
    }
    if (Platform.OS !== 'web' || typeof window === 'undefined' || soundscape === 'silent') return;

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    try {
      const ctx = new Ctx();
      const master = ctx.createGain();
      master.gain.value = 0.055;
      master.connect(ctx.destination);

      if (soundscape === 'hum') {
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'sine';
        o2.type = 'triangle';
        o1.frequency.value = 110;
        o2.frequency.value = 164.81;
        const g2 = ctx.createGain();
        g2.gain.value = 0.35;
        o1.connect(master);
        o2.connect(g2);
        g2.connect(master);
        o1.start();
        o2.start();
        audioRef.current = {
          stop: () => {
            try {
              o1.stop();
              o2.stop();
              void ctx.close();
            } catch {
              // Audio context already closed
            }
          },
        };
      } else {
        const bufferSize = ctx.sampleRate * 3;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] =
            (lastOut + (soundscape === 'rain' ? 0.06 : 0.025) * white) /
            (soundscape === 'rain' ? 1.06 : 1.025);
          lastOut = output[i];
          output[i] *= soundscape === 'rain' ? 2.4 : 3.2;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = soundscape === 'rain' ? 'bandpass' : 'lowpass';
        filter.frequency.value = soundscape === 'rain' ? 1100 : 380;
        filter.Q.value = soundscape === 'rain' ? 0.7 : 0.5;

        noise.connect(filter);
        filter.connect(master);
        noise.start();
        audioRef.current = {
          stop: () => {
            try {
              noise.stop();
              void ctx.close();
            } catch {
              // Audio context already closed
            }
          },
        };
      }
    } catch {
      // Ignore autoplay restrictions gracefully
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.stop();
        audioRef.current = null;
      }
    };
  }, [soundscape]);

  // Continuous, transparent logging without the 30s→25m / 31s→1m discontinuity (P10).
  // Idle (0s elapsed) explicitly logs a manual preset block; any started session
  // logs its actual elapsed time (minimum 1m), preserving state if persistence fails (P06).
  const isManualBlockLog = !running && elapsedTotalSec === 0;
  const minutesToLog = isManualBlockLog
    ? durationMin
    : Math.max(1, Math.round(elapsedTotalSec / 60));

  const handleFinishAndLog = async () => {
    if (loggingRef.current) return;
    loggingRef.current = true;
    setLogging(true);
    try {
      const durationSecToPersist = isManualBlockLog
        ? durationMin * 60
        : Math.max(60, elapsedTotalSec);
      const startedIso =
        !isManualBlockLog && startedAtMs !== null ? new Date(startedAtMs).toISOString() : undefined;
      await data.logFocusMinutes(minutesToLog, linkedTodo, {
        startedAtIso: startedIso,
        durationSeconds: durationSecToPersist,
      });
      resetFocusSession();
      triggerMilestone({
        title: `${minutesToLog} Minutes of Pure Flow`,
        subtitle: isManualBlockLog
          ? linkedTodo
            ? `Logged a ${minutesToLog}m manual focus block on “${linkedTodo.title}”.`
            : `Logged a ${minutesToLog}m manual focus block into today’s momentum.`
          : linkedTodo
            ? `Locked in on “${linkedTodo.title}” for ${formatClock(elapsedTotalSec)}.`
            : `Recorded ${formatClock(elapsedTotalSec)} of studio focus into today’s momentum.`,
        xp: 0,
        badgeKind: 'focus',
        accentColor: '#9F75FF',
        ctaLabel: 'Continue',
      });
    } catch (err) {
      const msg = getSaveFailureMessage(err, 'Could not save your focus session.');
      showError('Focus log failed', msg);
    } finally {
      loggingRef.current = false;
      setLogging(false);
    }
  };

  const totalSec = durationMin * 60;
  const elapsedSec = totalSec - secondsLeft;
  const progress =
    secondsLeft === 0 ? 1 : Math.max(0, Math.min(1, elapsedSec / Math.max(1, totalSec)));

  const dialSize = isWide ? 316 : 276;
  const cx = dialSize / 2;
  const cy = dialSize / 2;
  const ringR = dialSize / 2 - 26;
  const circ = 2 * Math.PI * ringR;
  const dashOffset = circ * (1 - progress);

  const ticks = useMemo(() => {
    return Array.from({ length: 60 }, (_, i) => {
      const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      const r1 = dialSize / 2 - (major ? 14 : 10);
      const r2 = dialSize / 2 - 4;
      return {
        key: i,
        major,
        x1: cx + Math.cos(angle) * r1,
        y1: cy + Math.sin(angle) * r1,
        x2: cx + Math.cos(angle) * r2,
        y2: cy + Math.sin(angle) * r2,
      };
    });
  }, [dialSize, cx, cy]);

  const todaySessions = useMemo(
    () => data.pomodoroSessions.filter((s) => s.session_type === 'focus').slice(0, 5),
    [data.pomodoroSessions],
  );

  const webImagePositionStyle: ImageStyle | null = isWeb
    ? ({ objectPosition: 'center 22%' } as unknown as ImageStyle)
    : null;

  return (
    <View style={{ gap: 22 }}>
      <StudioHeader
        kicker="FOCUS INSTRUMENT"
        kickerColor={palette.violet}
        title="Focus Chronometer"
        squiggleColor={palette.violet}
        subtitle="Turn the brass crown, pick your atmosphere, and savor uninterrupted time."
      />

      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 20, alignItems: 'flex-start' }}>
        {/* LEFT MAIN STAGE: PHYSICAL OBSIDIAN CHRONOMETER */}
        <TactileCard
          variant="darkStage"
          style={{
            flex: isWide ? 1.35 : undefined,
            width: isWide ? undefined : '100%',
            padding: isWide ? 32 : 22,
            alignItems: 'center',
            gap: 22,
          }}
        >
          {/* Status Pill + Linked Task */}
          <View
            style={{
              width: '100%',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 7,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: running ? 'rgba(202, 246, 58, 0.16)' : 'rgba(159, 117, 255, 0.18)',
              }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 99,
                  backgroundColor: running ? '#CAF63A' : '#9F75FF',
                }}
              />
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 11,
                  color: running ? '#CAF63A' : '#C6B0FF',
                }}
              >
                {overshootSec > 0
                  ? 'FLOW OVERSHOOT'
                  : running
                    ? 'CHRONOMETER RUNNING'
                    : elapsedTotalSec > 0
                      ? 'PAUSED'
                      : 'READY TO FOCUS'}
              </Text>
            </View>

            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '700',
                fontSize: 12,
                color: 'rgba(255,255,255,0.68)',
              }}
            >
              {data.focusMinutesToday}m logged today
            </Text>
          </View>

          {/* SCULPTED 60-TICK PHYSICAL ROTARY DIAL */}
          <View
            style={{
              width: dialSize,
              height: dialSize,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Svg width={dialSize} height={dialSize} viewBox={`0 0 ${dialSize} ${dialSize}`}>
              <Defs>
                <SvgGradient id={`dialArc-${uid}`} x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor={overshootSec > 0 ? '#CAF63A' : '#FF5B45'} />
                  <Stop offset="55%" stopColor="#9F75FF" />
                  <Stop offset="100%" stopColor="#2AD4FF" />
                </SvgGradient>
              </Defs>

              <Circle
                cx={cx}
                cy={cy}
                r={dialSize / 2 - 2}
                fill="#191827"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth={2}
              />

              {ticks.map((t) => (
                <Line
                  key={t.key}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={t.major ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.14)'}
                  strokeWidth={t.major ? 2.2 : 1.2}
                  strokeLinecap="round"
                />
              ))}

              <Circle
                cx={cx}
                cy={cy}
                r={ringR}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={14}
                fill="#11101C"
              />

              <Circle
                cx={cx}
                cy={cy}
                r={ringR}
                stroke={`url(#dialArc-${uid})`}
                strokeWidth={14}
                strokeDasharray={`${circ} ${circ}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                fill="none"
                transform={`rotate(-90 ${cx} ${cy})`}
              />
            </Svg>

            {/* Center Crisp Tabular Readout + Detent Steppers */}
            <View style={{ position: 'absolute', alignItems: 'center', gap: 6 }}>
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: isWide ? 56 : 48,
                  color: overshootSec > 0 ? '#CAF63A' : '#FFFFFF',
                  letterSpacing: -2,
                }}
              >
                {overshootSec > 0 ? `+${formatClock(overshootSec)}` : formatClock(secondsLeft)}
              </Text>
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '700',
                  fontSize: 12,
                  color: 'rgba(255,255,255,0.68)',
                  letterSpacing: 1.2,
                  textTransform: 'uppercase',
                }}
              >
                {overshootSec > 0 ? 'BONUS FLOW TIME' : `${durationMin} MIN SESSION`}
              </Text>

              {!running ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Decrease focus duration by 5 minutes"
                    onPress={() => adjustFocusMinutes(-5)}
                    style={[
                      {
                        minWidth: 44,
                        minHeight: 44,
                        paddingHorizontal: 12,
                        borderRadius: 99,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'rgba(255,255,255,0.09)',
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.14)',
                      },
                      isWeb ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 12,
                        color: '#FFFFFF',
                      }}
                    >
                      -5m
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Increase focus duration by 5 minutes"
                    onPress={() => adjustFocusMinutes(5)}
                    style={[
                      {
                        minWidth: 44,
                        minHeight: 44,
                        paddingHorizontal: 12,
                        borderRadius: 99,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'rgba(255,255,255,0.09)',
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.14)',
                      },
                      isWeb ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 12,
                        color: '#FFFFFF',
                      }}
                    >
                      +5m
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </View>

          {/* PRESET DETENT STRIP */}
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}
          >
            {PRESETS.map((p) => {
              const active = durationMin === p.minutes && !running && elapsedTotalSec === 0;
              return (
                <Pressable
                  key={p.minutes}
                  accessibilityRole="button"
                  accessibilityLabel={p.label}
                  accessibilityState={{ selected: active }}
                  onPress={() => selectFocusPreset(p.minutes)}
                  style={[
                    {
                      minWidth: 44,
                      minHeight: 44,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? '#7C4DFF' : 'rgba(255,255,255,0.07)',
                      borderWidth: 1.5,
                      borderColor: active ? '#BFA3FF' : 'rgba(255,255,255,0.1)',
                    },
                    isWeb ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: DISPLAY_FONT,
                      fontWeight: '800',
                      fontSize: 13,
                      color: '#FFFFFF',
                    }}
                  >
                    {p.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* PRIMARY TACTILE ACTUATORS */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 12,
              width: '100%',
            }}
          >
            <TactileButton
              label={running ? 'Pause Flow' : elapsedTotalSec > 0 ? 'Resume Flow' : 'Engage Focus'}
              icon={running ? 'pause' : 'play'}
              tone={running ? 'amber' : 'coral'}
              size="lg"
              disabled={logging}
              onPress={toggleFocusRunning}
            />

            <TactileButton
              label={
                logging
                  ? 'Saving...'
                  : isManualBlockLog
                    ? `Log ${durationMin}m`
                    : `Finish (${minutesToLog}m)`
              }
              icon="checkmark-circle"
              tone="volt"
              size="lg"
              disabled={logging}
              onPress={() => void handleFinishAndLog()}
            />

            {elapsedTotalSec > 0 ? (
              <TactileButton
                icon="refresh"
                accessibilityLabel="Reset focus timer"
                tone="surface"
                size="lg"
                disabled={logging}
                onPress={() => {
                  playSound('tap');
                  resetFocusSession();
                }}
              />
            ) : null}
          </View>
        </TactileCard>

        {/* RIGHT RACK: OBSERVATORY VISTA + LINKED TASK + AMBIENT MIXER */}
        <View style={{ flex: isWide ? 1 : undefined, width: isWide ? undefined : '100%', gap: 18 }}>
          <TactileCard variant="raised" style={{ overflow: 'hidden' }}>
            <View
              style={{
                width: '100%',
                height: 186,
                overflow: 'hidden',
                backgroundColor: '#161B33',
              }}
            >
              <Image
                source={STUDIO_ART.focusObservatory}
                style={[{ width: '100%', height: '100%' }, webImagePositionStyle]}
                resizeMode="cover"
              />
            </View>
            <View style={{ padding: 18, gap: 14 }}>
              <View>
                <KickerLabel color={palette.violet}>TARGET OBJECTIVE</KickerLabel>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 19,
                    color: palette.ink,
                    marginTop: 3,
                  }}
                  numberOfLines={2}
                >
                  {linkedTodo ? linkedTodo.title : 'Open Creative Flow'}
                </Text>
                {linkedTodo ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Unpin task"
                    onPress={() => {
                      setFocusLinkedTodoId(null);
                      onClearLinkedTodo?.();
                    }}
                    style={[
                      {
                        minWidth: 44,
                        minHeight: 44,
                        alignSelf: 'flex-start',
                        justifyContent: 'center',
                      },
                      isWeb ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '700',
                        fontSize: 12,
                        color: palette.coral,
                      }}
                    >
                      Unpin task
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {activeTodos.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '700',
                      fontSize: 11,
                      color: palette.inkMuted,
                    }}
                  >
                    PIN AN OPEN TASK TO THIS SPRINT
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                    {activeTodos.slice(0, 4).map((t) => {
                      const selected = linkedTodoId === t.id;
                      return (
                        <Pressable
                          key={t.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => {
                            playSound('tap');
                            setFocusLinkedTodoId(selected ? null : t.id);
                          }}
                          style={[
                            {
                              minWidth: 44,
                              minHeight: 44,
                              paddingHorizontal: 13,
                              paddingVertical: 10,
                              borderRadius: 999,
                              maxWidth: '100%',
                              justifyContent: 'center',
                              backgroundColor: selected ? palette.violet : palette.surfaceSubtle,
                              borderWidth: 1,
                              borderColor: selected ? palette.violet : palette.border,
                            },
                            isWeb ? { cursor: 'pointer' } : null,
                          ]}
                        >
                          <Text
                            style={{
                              fontFamily: SANS_FONT,
                              fontWeight: '700',
                              fontSize: 12,
                              color: selected ? '#FFFFFF' : palette.inkSoft,
                            }}
                            numberOfLines={1}
                          >
                            {t.title}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>
          </TactileCard>

          {/* AMBIENT SOUNDSCAPE MIXER (honest web-only guard on native — S05) */}
          <TactileCard variant="raised" style={{ padding: 18, gap: 12 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View>
                <KickerLabel color={palette.violet}>ATMOSPHERE MIXER</KickerLabel>
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 18,
                    color: palette.ink,
                    marginTop: 2,
                  }}
                >
                  Studio Soundscapes
                </Text>
              </View>
              <LiveSoundBars active={isWeb && soundscape !== 'silent'} color={palette.violet} />
            </View>

            {!isWeb ? (
              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontSize: 12,
                  color: palette.inkMuted,
                }}
              >
                Ambient Web Audio soundscapes are available in the browser edition.
              </Text>
            ) : null}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
              {SOUNDSCAPES.map((sc) => {
                const active = soundscape === sc.id;
                const disabled = !isWeb && sc.id !== 'silent';
                return (
                  <Pressable
                    key={sc.id}
                    accessibilityRole="button"
                    accessibilityLabel={sc.label}
                    accessibilityState={{ selected: active, disabled }}
                    disabled={disabled}
                    onPress={() => {
                      playSound('tap');
                      setFocusSoundscape(sc.id);
                    }}
                    style={[
                      {
                        width: '48%',
                        flexGrow: 1,
                        padding: 12,
                        borderRadius: 16,
                        opacity: disabled ? 0.45 : 1,
                        backgroundColor: active ? palette.violetSoft : palette.surfaceSubtle,
                        borderWidth: 1.5,
                        borderColor: active ? palette.violet : 'transparent',
                        gap: 4,
                      },
                      isWeb ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <Ionicons
                      name={sc.icon}
                      size={18}
                      color={active ? palette.violet : palette.inkSoft}
                    />
                    <Text
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '800',
                        fontSize: 14,
                        color: palette.ink,
                      }}
                    >
                      {sc.label}
                    </Text>
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontSize: 11,
                        color: palette.inkMuted,
                      }}
                    >
                      {sc.desc}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </TactileCard>

          {/* RECENT SESSIONS */}
          <TactileCard variant="raised" style={{ padding: 18, gap: 10 }}>
            <KickerLabel color={palette.inkMuted}>RECENT FOCUS LOG</KickerLabel>
            {todaySessions.length === 0 ? (
              <Text
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: 'italic',
                  fontSize: 14,
                  color: palette.inkMuted,
                }}
              >
                Complete your first focus block to start your session timeline.
              </Text>
            ) : (
              todaySessions.map((s) => (
                <View
                  key={s.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    borderRadius: 13,
                    backgroundColor: palette.surfaceSubtle,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
                    <Ionicons name="checkmark-circle" size={16} color={palette.violet} />
                    <Text
                      style={{
                        fontFamily: SANS_FONT,
                        fontWeight: '700',
                        fontSize: 13,
                        color: palette.ink,
                      }}
                      numberOfLines={1}
                    >
                      {s.linked_todo_title || 'Deep Focus Sprint'}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 12,
                      color: palette.violet,
                    }}
                  >
                    {Math.max(1, Math.round(s.duration_seconds / 60))}m
                  </Text>
                </View>
              ))
            )}
          </TactileCard>
        </View>
      </View>
    </View>
  );
}
