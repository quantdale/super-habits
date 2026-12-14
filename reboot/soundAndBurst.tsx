import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { WORLD_ART } from '@/reboot/assets';
import { DISPLAY_FONT, useWorldTheme } from '@/reboot/theme';

type SoundKind = 'pop' | 'complete' | 'celebrate' | 'tap' | 'chime';

type BurstToast = {
  id: number;
  title: string;
  subtitle?: string;
  xp?: number;
  color: string;
  celebratePip?: boolean;
};

type RebootFXContextValue = {
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  playSound: (kind: SoundKind) => void;
  triggerBurst: (opts: {
    title: string;
    subtitle?: string;
    xp?: number;
    color?: string;
    celebratePip?: boolean;
  }) => void;
};

const RebootFXContext = createContext<RebootFXContextValue | null>(null);

let sharedAudioCtx: AudioContext | null = null;

function getWebAudioContext(): AudioContext | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function synthPlayfulSound(kind: SoundKind) {
  const ctx = getWebAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const playTone = (
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    endFreq?: number,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + duration);
    }
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (kind === 'tap') {
    playTone(520, 0, 0.06, 'sine', 0.04, 680);
  } else if (kind === 'pop') {
    playTone(420, 0, 0.11, 'triangle', 0.09, 760);
    playTone(840, 0.04, 0.1, 'sine', 0.05);
  } else if (kind === 'complete') {
    playTone(523.25, 0, 0.14, 'triangle', 0.08);
    playTone(659.25, 0.07, 0.16, 'triangle', 0.08);
    playTone(783.99, 0.14, 0.24, 'sine', 0.09);
  } else if (kind === 'celebrate') {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      playTone(f, i * 0.075, 0.28, 'triangle', 0.09);
    });
  } else if (kind === 'chime') {
    playTone(660, 0, 0.4, 'sine', 0.08);
    playTone(990, 0.12, 0.5, 'sine', 0.06);
  }
}

const CONFETTI_COLORS = ['#FF613C', '#00C288', '#FFB700', '#3282F6', '#FF4582', '#8B5CF6'];

function ConfettiShower({ burstId }: { burstId: number }) {
  const particles = useMemo(
    () =>
      Array.from({ length: 24 }, (_, idx) => {
        const angle = (idx / 24) * Math.PI * 2 + (idx % 3) * 0.15;
        const dist = 70 + (idx % 5) * 34;
        return {
          key: idx,
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist - 60,
          size: 8 + (idx % 4) * 3,
          color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
          round: idx % 2 === 0,
        };
      }),
    [],
  );

  const progress = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [burstId, progress]);

  return (
    <View pointerEvents="none" style={styles.confettiStage}>
      {particles.map((p) => {
        const translateX = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, p.dx],
        });
        const translateY = progress.interpolate({
          inputRange: [0, 0.4, 1],
          outputRange: [0, p.dy, p.dy + 90],
        });
        const opacity = progress.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [1, 1, 0],
        });
        const scale = progress.interpolate({
          inputRange: [0, 0.25, 1],
          outputRange: [0.3, 1.2, 0.5],
        });
        const rotate = progress.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', p.dx > 0 ? '240deg' : '-240deg'],
        });
        return (
          <Animated.View
            key={p.key}
            style={{
              position: 'absolute',
              width: p.size,
              height: p.round ? p.size : p.size * 0.55,
              borderRadius: p.round ? 999 : 3,
              backgroundColor: p.color,
              opacity,
              transform: [{ translateX }, { translateY }, { scale }, { rotate }],
            }}
          />
        );
      })}
    </View>
  );
}

export function RebootFXProvider({ children }: { children: React.ReactNode }) {
  const { palette } = useWorldTheme();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toast, setToast] = useState<BurstToast | null>(null);
  const seqRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;

  const playSound = useCallback(
    (kind: SoundKind) => {
      if (Platform.OS !== 'web') {
        void Haptics.impactAsync(
          kind === 'celebrate'
            ? Haptics.ImpactFeedbackStyle.Heavy
            : Haptics.ImpactFeedbackStyle.Light,
        ).catch(() => {});
      }
      if (!soundEnabled) return;
      synthPlayfulSound(kind);
    },
    [soundEnabled],
  );

  const triggerBurst = useCallback(
    (opts: {
      title: string;
      subtitle?: string;
      xp?: number;
      color?: string;
      celebratePip?: boolean;
    }) => {
      const id = ++seqRef.current;
      playSound(opts.celebratePip ? 'celebrate' : 'complete');
      setToast({
        id,
        title: opts.title,
        subtitle: opts.subtitle,
        xp: opts.xp,
        color: opts.color ?? palette.mint,
        celebratePip: opts.celebratePip,
      });

      toastAnim.setValue(0);
      Animated.spring(toastAnim, {
        toValue: 1,
        tension: 120,
        friction: 10,
        useNativeDriver: true,
      }).start();

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        Animated.timing(toastAnim, {
          toValue: 0,
          duration: 240,
          useNativeDriver: true,
        }).start(() => {
          setToast((cur) => (cur?.id === id ? null : cur));
        });
      }, 2400);
    },
    [palette.mint, playSound, toastAnim],
  );

  const value = useMemo(
    () => ({ soundEnabled, setSoundEnabled, playSound, triggerBurst }),
    [soundEnabled, playSound, triggerBurst],
  );

  const toastTranslateY = toastAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-30, 0],
  });

  return (
    <RebootFXContext.Provider value={value}>
      {children}
      {toast ? (
        <View pointerEvents="none" style={styles.overlayRoot}>
          <ConfettiShower burstId={toast.id} />
          <Animated.View
            style={[
              styles.toastPill,
              {
                backgroundColor: palette.surface,
                borderColor: toast.color,
                borderBottomColor: toast.color,
                shadowColor: palette.shadowColor,
                opacity: toastAnim,
                transform: [{ translateY: toastTranslateY }],
              },
            ]}
          >
            <Image
              source={toast.celebratePip ? WORLD_ART.pipCelebrating : WORLD_ART.mascotPip}
              style={styles.toastAvatar}
            />
            <View style={{ flexShrink: 1 }}>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontSize: 15,
                  fontWeight: '700',
                  color: palette.ink,
                }}
                numberOfLines={1}
              >
                {toast.title}
              </Text>
              {toast.subtitle ? (
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: palette.inkSoft,
                  }}
                  numberOfLines={1}
                >
                  {toast.subtitle}
                </Text>
              ) : null}
            </View>
            {toast.xp ? (
              <View
                style={{
                  backgroundColor: toast.color,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 999,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 12 }}>
                  +{toast.xp} XP
                </Text>
              </View>
            ) : null}
          </Animated.View>
        </View>
      ) : null}
    </RebootFXContext.Provider>
  );
}

export function useRebootFX(): RebootFXContextValue {
  const ctx = useContext(RebootFXContext);
  if (!ctx) throw new Error('useRebootFX must be inside RebootFXProvider');
  return ctx;
}

const styles = StyleSheet.create({
  overlayRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    alignItems: 'center',
    paddingTop: 22,
  },
  confettiStage: {
    position: 'absolute',
    top: 120,
    left: '50%',
    width: 1,
    height: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 2,
    borderBottomWidth: 5,
    maxWidth: 380,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
  },
  toastAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
});
