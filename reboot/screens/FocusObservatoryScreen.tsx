import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import { MaterialIcons } from '@expo/vector-icons';
import type { Todo } from '@/core/db/types';
import { WORLD_ART } from '@/reboot/assets';
import {
  ChipPill,
  ClayButton,
  ClayCard,
  SectionHeader,
  WorldHeroBanner,
} from '@/reboot/components/ClayPrimitives';
import { useRebootFX } from '@/reboot/soundAndBurst';
import { useRebootData } from '@/reboot/store/useRebootData';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';

const PRESETS = [
  { id: 'spark', label: 'Spark', emoji: '⚡', minutes: 15, color: '#FFB700' },
  { id: 'orbit', label: 'Deep Orbit', emoji: '🪐', minutes: 25, color: '#8B5CF6' },
  { id: 'flow', label: 'Flow State', emoji: '🚀', minutes: 50, color: '#FF613C' },
  { id: 'nebula', label: 'Starlight Break', emoji: '☕', minutes: 5, color: '#00C288' },
];

type SoundscapeId = 'off' | 'cosmic' | 'rain';

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function FocusObservatoryScreen({
  initialTodo,
  onClearInitialTodo,
}: {
  initialTodo?: Todo | null;
  onClearInitialTodo?: () => void;
}) {
  const { palette } = useWorldTheme();
  const { triggerBurst, playSound } = useRebootFX();
  const data = useRebootData();
  const { width } = useWindowDimensions();
  const isWide = width >= 920;

  const [presetId, setPresetId] = useState('orbit');
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[1];
  const [remainingSec, setRemainingSec] = useState(preset.minutes * 60);
  const [running, setRunning] = useState(false);
  const [linkedTodoId, setLinkedTodoId] = useState<string | null>(initialTodo?.id ?? null);
  const [soundscape, setSoundscape] = useState<SoundscapeId>('off');

  const ambientNodesRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (initialTodo) {
      setLinkedTodoId(initialTodo.id);
      onClearInitialTodo?.();
    }
  }, [initialTodo, onClearInitialTodo]);

  const activeTodos = useMemo(() => data.todos.filter((t) => t.completed === 0), [data.todos]);
  const linkedTodo = useMemo(
    () => activeTodos.find((t) => t.id === linkedTodoId) ?? null,
    [activeTodos, linkedTodoId],
  );

  // Ambient Web Audio soundscape synthesizer
  useEffect(() => {
    ambientNodesRef.current?.stop();
    ambientNodesRef.current = null;
    if (soundscape === 'off' || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    try {
      const ctx = new Ctx();
      const master = ctx.createGain();
      master.gain.value = 0.04;
      master.connect(ctx.destination);

      if (soundscape === 'cosmic') {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.value = 174;
        osc2.frequency.value = 261;
        osc1.connect(master);
        osc2.connect(master);
        osc1.start();
        osc2.start();
        ambientNodesRef.current = {
          stop: () => {
            try {
              osc1.stop();
              osc2.stop();
              void ctx.close();
            } catch {}
          },
        };
      } else if (soundscape === 'rain') {
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const out = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) out[i] = Math.random() * 2 - 1;
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 650;
        noise.connect(filter);
        filter.connect(master);
        noise.start();
        ambientNodesRef.current = {
          stop: () => {
            try {
              noise.stop();
              void ctx.close();
            } catch {}
          },
        };
      }
    } catch {}

    return () => {
      ambientNodesRef.current?.stop();
      ambientNodesRef.current = null;
    };
  }, [soundscape]);

  // Countdown tick
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemainingSec((cur) => {
        if (cur <= 1) {
          setRunning(false);
          void handleCompleteOrbit(preset.minutes);
          return preset.minutes * 60;
        }
        return cur - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, preset.minutes, linkedTodo]);

  const handleCompleteOrbit = async (loggedMin: number) => {
    await data.logFocusMinutes(Math.max(1, loggedMin), linkedTodo);
    triggerBurst({
      title: 'Orbit Complete! 🪐',
      subtitle: linkedTodo ? `Focused on ${linkedTodo.title}` : `${loggedMin} minutes of stardust banked!`,
      xp: 35,
      color: preset.color,
      celebratePip: true,
    });
  };

  const totalSec = preset.minutes * 60;
  const progress = 1 - remainingSec / Math.max(1, totalSec);
  const dialSize = isWide ? 204 : 210;
  const stroke = 14;
  const r = (dialSize - stroke * 2) / 2;
  const circ = 2 * Math.PI * r;
  const angleRad = progress * Math.PI * 2 - Math.PI / 2;
  const orbX = dialSize / 2 + Math.cos(angleRad) * r;
  const orbY = dialSize / 2 + Math.sin(angleRad) * r;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: isWide ? 28 : 16,
        paddingTop: 10,
        paddingBottom: 150,
        maxWidth: 1240,
        width: '100%',
        alignSelf: 'center',
        gap: 14,
      }}
    >
      <WorldHeroBanner
        image={WORLD_ART.worldFocus}
        eyebrow="🪐 FOCUS OBSERVATORY"
        title="Drift into deep, glowing flow."
        subtitle={`${data.focusMinutesToday} focused minutes banked today · Launch an orbit & listen to ambient stardust`}
        accentColor={palette.violet}
        height={148}
      />

      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 16, alignItems: 'stretch' }}>
        {/* Left: Colossal Orbital Chronograph */}
        <ClayCard
          accentColor={preset.color}
          style={{
            flex: 1.35,
            padding: 18,
            alignItems: 'center',
            gap: 14,
          }}
        >
          {/* Presets */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            {PRESETS.map((p) => (
              <ChipPill
                key={p.id}
                label={`${p.label} ${p.minutes}m`}
                emoji={p.emoji}
                active={presetId === p.id}
                color={p.color}
                onPress={() => {
                  setRunning(false);
                  setPresetId(p.id);
                  setRemainingSec(p.minutes * 60);
                }}
              />
            ))}
          </View>

          {/* SVG Orbital Dial */}
          <View style={{ width: dialSize, height: dialSize, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={dialSize} height={dialSize}>
              <Defs>
                <SvgGradient id="orbitGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor={preset.color} />
                  <Stop offset="100%" stopColor={palette.pink} />
                </SvgGradient>
              </Defs>
              <Circle
                cx={dialSize / 2}
                cy={dialSize / 2}
                r={r}
                stroke={palette.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.07)'}
                strokeWidth={stroke}
                fill="none"
              />
              <Circle
                cx={dialSize / 2}
                cy={dialSize / 2}
                r={r}
                stroke="url(#orbitGrad)"
                strokeWidth={stroke}
                strokeDasharray={`${circ} ${circ}`}
                strokeDashoffset={circ * (1 - progress)}
                strokeLinecap="round"
                fill="none"
                transform={`rotate(-90 ${dialSize / 2} ${dialSize / 2})`}
              />
              {/* Orbiting Planet Orb */}
              <Circle cx={orbX} cy={orbY} r={11} fill="#FFFFFF" stroke={preset.color} strokeWidth={4} />
            </Svg>

            <View style={{ position: 'absolute', alignItems: 'center', gap: 2 }}>
              <Text style={{ fontSize: 22 }}>{preset.emoji}</Text>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontSize: 44,
                  fontWeight: '700',
                  color: palette.ink,
                  letterSpacing: 1,
                }}
              >
                {formatClock(remainingSec)}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '800',
                  color: palette.inkMuted,
                  maxWidth: 160,
                  textAlign: 'center',
                }}
                numberOfLines={1}
              >
                {linkedTodo ? `Target: ${linkedTodo.title}` : running ? 'Orbiting in flow…' : 'Ready for liftoff'}
              </Text>
            </View>
          </View>

          {/* Controls */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            <ClayButton
              label={running ? 'Pause Orbit' : 'Launch Orbit'}
              icon={running ? 'pause' : 'play-arrow'}
              size="md"
              color={preset.color}
              shadowColor="rgba(0,0,0,0.28)"
              onPress={() => setRunning((v) => !v)}
            />
            <ClayButton
              label="Reset"
              icon="replay"
              size="md"
              color={palette.surfaceAlt}
              shadowColor={palette.surfaceBevel}
              textColor={palette.ink}
              onPress={() => {
                setRunning(false);
                setRemainingSec(preset.minutes * 60);
              }}
            />
            <ClayButton
              label="Bank Session"
              icon="auto-awesome"
              size="md"
              color={palette.mint}
              shadowColor={palette.mintDark}
              onPress={() => {
                setRunning(false);
                const elapsedMin = Math.max(
                  1,
                  Math.round((totalSec - remainingSec) / 60) || preset.minutes,
                );
                setRemainingSec(preset.minutes * 60);
                void handleCompleteOrbit(elapsedMin);
              }}
            />
          </View>
        </ClayCard>

        {/* Right: Soundscapes, Task Linker & Constellation Log */}
        <View style={{ flex: 1, gap: 16 }}>
          <ClayCard style={{ padding: 20, gap: 12 }}>
            <SectionHeader title="Ambient Soundscape" subtitle="Synthesized live in-browser" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <ChipPill
                label="Silence"
                emoji="🤫"
                active={soundscape === 'off'}
                color={palette.inkSoft}
                onPress={() => setSoundscape('off')}
              />
              <ChipPill
                label="Cosmic Hum"
                emoji="🌌"
                active={soundscape === 'cosmic'}
                color={palette.violet}
                onPress={() => setSoundscape('cosmic')}
              />
              <ChipPill
                label="Warm Rain"
                emoji="🌧️"
                active={soundscape === 'rain'}
                color={palette.sky}
                onPress={() => setSoundscape('rain')}
              />
            </View>
          </ClayCard>

          <ClayCard style={{ padding: 20, gap: 12 }}>
            <SectionHeader title="Orbit Around a Quest" subtitle="Pick one ticket to lock in" />
            {activeTodos.length === 0 ? (
              <Text style={{ fontSize: 13, fontWeight: '700', color: palette.inkMuted }}>
                No pending quests — free-flow focus mode!
              </Text>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {activeTodos.slice(0, 5).map((t) => (
                  <ChipPill
                    key={t.id}
                    label={t.title.length > 26 ? `${t.title.slice(0, 24)}…` : t.title}
                    active={linkedTodoId === t.id}
                    color={palette.violet}
                    onPress={() => {
                      playSound('tap');
                      setLinkedTodoId((cur) => (cur === t.id ? null : t.id));
                    }}
                  />
                ))}
              </View>
            )}
          </ClayCard>

          <ClayCard style={{ padding: 20, gap: 10, flex: 1 }}>
            <SectionHeader
              title="Starlight Log"
              subtitle={`${data.pomodoroSessions.length} total logged orbits`}
            />
            {data.pomodoroSessions.length === 0 ? (
              <Text style={{ fontSize: 13, fontWeight: '700', color: palette.inkMuted }}>
                Complete or bank your first orbit to ignite your starlight constellation!
              </Text>
            ) : (
              <View style={{ gap: 8 }}>
                {data.pomodoroSessions.slice(0, 5).map((s) => (
                  <View
                    key={s.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      padding: 10,
                      borderRadius: 16,
                      backgroundColor: palette.surfaceAlt,
                    }}
                  >
                    <MaterialIcons name="auto-awesome" size={18} color={palette.gold} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: palette.ink }} numberOfLines={1}>
                        {s.linked_todo_title ?? 'Deep Flow Orbit'}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: palette.inkMuted }}>
                        {Math.max(1, Math.round(s.duration_seconds / 60))} min focused
                      </Text>
                    </View>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: palette.violet }}>+35 XP</Text>
                  </View>
                ))}
              </View>
            )}
          </ClayCard>
        </View>
      </View>
    </ScrollView>
  );
}
