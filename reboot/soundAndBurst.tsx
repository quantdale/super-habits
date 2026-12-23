import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '@/core/theme/motion';
import { useTextScale, useTightText } from '@/core/ui/useTextScale';
import { V2ModalDialog } from '@/reboot/components/V2ModalDialog';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { setRewardFeedbackPreferences, useRewardFeedbackPreferences } from '@/lib/rewardFeedback';
import {
  DISPLAY_FONT,
  MONO_FONT,
  SANS_FONT,
  SERIF_FONT,
  STUDIO_LAYOUT,
  pickOnFillInk,
  useWorldTheme,
} from '@/reboot/theme';
import { STUDIO_ART } from '@/reboot/assets';
import {
  ERROR_MESSAGE_MS,
  RebootFXContext,
  type MilestonePayload,
  type SoundKind,
} from '@/reboot/rebootFxContext';

type CelebrationToast = {
  id: number;
  title: string;
  subtitle?: string;
  xp?: number;
  color: string;
  spark?: boolean;
  isError?: boolean;
};

let sharedAudioCtx: AudioContext | null = null;
const PENTATONIC_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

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
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function synthJoyfulSound(kind: SoundKind, comboStep = 0) {
  const ctx = getWebAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const playTone = (
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.06,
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
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (kind === 'tap') {
    playTone(260, 0, 0.028, 'triangle', 0.045, 140);
    playTone(620, 0, 0.018, 'sine', 0.025, 420);
  } else if (kind === 'tick') {
    playTone(980, 0, 0.018, 'triangle', 0.032, 620);
  } else if (kind === 'splash') {
    playTone(340, 0, 0.08, 'sine', 0.065, 760);
    playTone(580, 0.05, 0.11, 'sine', 0.055, 1140);
  } else if (kind === 'combo') {
    const idx = Math.min(PENTATONIC_SCALE.length - 1, Math.max(0, comboStep));
    const root = PENTATONIC_SCALE[idx];
    playTone(root, 0, 0.15, 'triangle', 0.075);
    playTone(root * 1.5, 0.045, 0.17, 'sine', 0.055);
  } else if (kind === 'pop') {
    playTone(440, 0, 0.09, 'triangle', 0.07, 780);
    playTone(880, 0.035, 0.09, 'sine', 0.045);
  } else if (kind === 'complete') {
    playTone(523.25, 0, 0.12, 'triangle', 0.065);
    playTone(659.25, 0.06, 0.14, 'triangle', 0.065);
    playTone(783.99, 0.12, 0.22, 'sine', 0.07);
  } else if (kind === 'celebrate') {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      playTone(f, i * 0.065, 0.28, 'triangle', 0.075);
    });
  } else if (kind === 'fanfare') {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      playTone(f, i * 0.075, 0.36, i % 2 === 0 ? 'triangle' : 'sine', 0.082);
    });
  } else if (kind === 'chime') {
    playTone(660, 0, 0.36, 'sine', 0.06);
    playTone(990, 0.1, 0.45, 'sine', 0.045);
  }
}

const SPARK_COLORS = ['#BD3D24', '#1F7D4E', '#3464DC', '#E49B23', '#6F52D9', '#D9467C', '#B8DC28'];

function ConfettiBurst({
  burstId,
  count = 24,
  spread = 1,
}: {
  burstId: number;
  count?: number;
  spread?: number;
}) {
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => {
        const angle = (idx / count) * Math.PI * 2 + (idx % 2) * 0.14;
        const dist = (68 + (idx % 4) * 32) * spread;
        const shape = idx % 3;
        return {
          key: idx,
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist - 30 * spread,
          size: 6 + (idx % 3) * 2.5,
          color: SPARK_COLORS[idx % SPARK_COLORS.length],
          shape,
          rot: (idx % 2 === 0 ? 1 : -1) * (130 + (idx % 4) * 55),
        };
      }),
    [count, spread],
  );

  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 840,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [burstId, progress]);

  return (
    <View pointerEvents="none" style={styles.sparkStage}>
      {particles.map((p) => (
        <Animated.View
          key={p.key}
          style={{
            position: 'absolute',
            width: p.size,
            height: p.shape === 1 ? p.size * 0.48 : p.size,
            borderRadius: p.shape === 0 ? 999 : p.shape === 1 ? 3 : 2,
            backgroundColor: p.color,
            opacity: progress.interpolate({ inputRange: [0, 0.72, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
              {
                translateY: progress.interpolate({
                  inputRange: [0, 0.45, 1],
                  outputRange: [0, p.dy, p.dy + 60 * spread],
                }),
              },
              {
                rotate: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [p.shape === 2 ? '45deg' : '0deg', `${p.rot}deg`],
                }),
              },
              {
                scale: progress.interpolate({
                  inputRange: [0, 0.25, 1],
                  outputRange: [0.2, 1.25, 0.3],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}

function MilestoneSpotlight({
  art: customArt,
  badgeKind,
  accent,
  isDark,
  reduceMotion,
}: {
  art?: MilestonePayload['art'];
  badgeKind?: MilestonePayload['badgeKind'];
  accent: string;
  isDark?: boolean;
  reduceMotion: boolean;
}) {
  const [floatAnim] = useState(() => new Animated.Value(0));
  const [popAnim] = useState(() => new Animated.Value(reduceMotion ? 1 : 0.82));

  useEffect(() => {
    if (reduceMotion) {
      popAnim.setValue(1);
      floatAnim.setValue(0);
      return undefined;
    }
    Animated.spring(popAnim, {
      toValue: 1,
      tension: 140,
      friction: 9,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -7,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(floatAnim, {
          toValue: 4,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [floatAnim, popAnim, reduceMotion]);

  const art =
    badgeKind === 'focus'
      ? STUDIO_ART.focusObservatory
      : badgeKind === 'mover'
        ? STUDIO_ART.workoutSummit
        : badgeKind === 'bloom'
          ? isDark
            ? STUDIO_ART.companionPipNight
            : STUDIO_ART.companionPip
          : STUDIO_ART.passportMonument;

  return (
    <View style={{ width: 184, height: 184, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute',
          width: 174,
          height: 174,
          borderRadius: 42,
          backgroundColor: accent,
          opacity: 0.16,
          transform: [{ rotate: '8deg' }],
        }}
      />
      <Animated.View
        style={[
          customArt
            ? null
            : {
                width: 152,
                height: 152,
                borderRadius: 28,
                overflow: 'hidden',
                borderWidth: 2,
                borderColor: 'rgba(245, 240, 230, 0.78)',
                backgroundColor: '#F5F0E6',
              },
          { transform: [{ scale: popAnim }, { translateY: floatAnim }] },
        ]}
      >
        {customArt ?? (
          <Image source={art} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        )}
      </Animated.View>
    </View>
  );
}

export function RebootFXProvider({ children }: { children: React.ReactNode }) {
  const { palette } = useWorldTheme();
  // Single source of truth with Settings -> Accessibility reward feedback prefs (S05).
  const feedbackPrefs = useRewardFeedbackPreferences();
  const soundEnabled = feedbackPrefs.sound;
  const hapticsEnabled = feedbackPrefs.haptics;

  const setSoundEnabled = useCallback((next: boolean) => {
    setRewardFeedbackPreferences({ sound: next });
  }, []);

  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const textScale = useTextScale();
  const tight = useTightText();
  // Messages sit above the bottom edge, clear of the header, titles and the phone tab bar.
  // Icons are a font, which a browser enlarges with the text and a phone does not.
  const dockIcon = Platform.OS === 'web' ? 20 * textScale : 20;
  const dockHeight =
    width >= STUDIO_LAYOUT.railBreakpoint
      ? 0
      : (16 + dockIcon + 16 * textScale) * (width / textScale < 335 ? 2 : 1) + 10;
  const [toast, setToast] = useState<CelebrationToast | null>(null);
  const [milestone, setMilestone] = useState<(MilestonePayload & { id: number }) | null>(null);
  const seqRef = useRef(0);
  const comboRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [toastAnim] = useState(() => new Animated.Value(0));

  const playSound = useCallback(
    (kind: SoundKind) => {
      if (Platform.OS !== 'web' && hapticsEnabled) {
        void Haptics.impactAsync(
          kind === 'celebrate' || kind === 'fanfare'
            ? Haptics.ImpactFeedbackStyle.Medium
            : Haptics.ImpactFeedbackStyle.Light,
        ).catch(() => undefined);
      }
      if (!soundEnabled) return;
      if (kind === 'combo') {
        const now = Date.now();
        if (now - comboRef.current.lastAt < 12000) {
          comboRef.current.count += 1;
        } else {
          comboRef.current.count = 0;
        }
        comboRef.current.lastAt = now;
        synthJoyfulSound('combo', comboRef.current.count);
      } else {
        synthJoyfulSound(kind);
      }
    },
    [soundEnabled, hapticsEnabled],
  );

  const presentToast = useCallback(
    (nextToast: CelebrationToast, durationMs: number) => {
      setToast(nextToast);
      if (reduceMotion) {
        toastAnim.setValue(1);
      } else {
        toastAnim.setValue(0);
        Animated.spring(toastAnim, {
          toValue: 1,
          tension: 170,
          friction: 13,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      }
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        if (reduceMotion) {
          setToast((cur) => (cur?.id === nextToast.id ? null : cur));
          return;
        }
        Animated.timing(toastAnim, {
          toValue: 0,
          duration: 210,
          useNativeDriver: Platform.OS !== 'web',
        }).start(() => {
          setToast((cur) => (cur?.id === nextToast.id ? null : cur));
        });
      }, durationMs);
    },
    [reduceMotion, toastAnim],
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
      presentToast(
        {
          id,
          title: opts.title,
          subtitle: opts.subtitle,
          xp: opts.xp,
          color: opts.color ?? palette.green,
          spark: opts.celebratePip && !reduceMotion,
        },
        2400,
      );
    },
    [palette.green, playSound, presentToast, reduceMotion],
  );

  const showError = useCallback(
    (title: string, subtitle?: string) => {
      const id = ++seqRef.current;
      presentToast(
        {
          id,
          title,
          subtitle,
          color: palette.coral,
          isError: true,
        },
        ERROR_MESSAGE_MS,
      );
    },
    [palette.coral, presentToast],
  );

  const triggerMilestone = useCallback(
    (opts: MilestonePayload) => {
      const id = ++seqRef.current;
      playSound('fanfare');
      setMilestone({ ...opts, id });
    },
    [playSound],
  );

  const value = useMemo(
    () => ({
      soundEnabled,
      setSoundEnabled,
      reduceMotion,
      playSound,
      triggerBurst,
      showError,
      triggerMilestone,
    }),
    [
      soundEnabled,
      setSoundEnabled,
      reduceMotion,
      playSound,
      triggerBurst,
      showError,
      triggerMilestone,
    ],
  );

  const toastXp = toast?.xp ? (
    <View
      style={{
        paddingHorizontal: 10,
        paddingVertical: 5,
        alignSelf: tight ? 'flex-start' : undefined,
        borderRadius: 999,
        backgroundColor: `${toast.color}20`,
      }}
    >
      <Text style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 12, color: palette.ink }}>
        +{toast.xp} XP
      </Text>
    </View>
  ) : null;

  const mAccent = milestone?.accentColor ?? palette.coral;

  return (
    <RebootFXContext.Provider value={value}>
      {children}

      {/* FLOATING TACTILE TOAST (XP OR ERROR) */}
      {toast ? (
        <View
          pointerEvents="none"
          accessibilityLiveRegion={toast.isError ? 'assertive' : 'polite'}
          accessibilityRole={toast.isError ? 'alert' : undefined}
          style={[
            styles.overlayRoot,
            {
              bottom: insets.bottom + dockHeight + 12,
              paddingHorizontal: 12 + Math.max(insets.left, insets.right),
            },
          ]}
        >
          {toast.spark && !reduceMotion ? <ConfettiBurst burstId={toast.id} count={24} /> : null}
          <Animated.View
            style={[
              styles.toastPill,
              {
                backgroundColor: palette.surface,
                borderColor: `${toast.color}60`,
                borderBottomColor: toast.color,
                opacity: toastAnim,
                transform: reduceMotion
                  ? []
                  : [
                      {
                        translateY: toastAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [24, 0],
                        }),
                      },
                      {
                        scale: toastAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.92, 1],
                        }),
                      },
                    ],
              },
              Platform.OS === 'web' ? { boxShadow: '0 16px 40px rgba(18, 16, 28, 0.16)' } : null,
            ]}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: toast.color,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name={toast.isError ? 'alert-circle' : 'sparkles'}
                size={18}
                color={pickOnFillInk(toast.color)}
              />
            </View>
            <View style={{ flexShrink: 1, gap: tight ? 6 : 0 }}>
              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 15,
                  color: palette.ink,
                }}
              >
                {toast.title}
              </Text>
              {toast.subtitle ? (
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '600',
                    fontSize: 12,
                    color: palette.inkSoft,
                    marginTop: 1,
                  }}
                  numberOfLines={tight ? 4 : 2}
                >
                  {toast.subtitle}
                </Text>
              ) : null}
              {tight ? toastXp : null}
            </View>
            {tight ? null : toastXp}
          </Animated.View>
        </View>
      ) : null}

      {/* FULL-SCREEN MILESTONE CELEBRATION MODAL */}
      <V2ModalDialog
        title={milestone?.title ?? 'Milestone'}
        scroll
        backdropStyle={styles.milestoneBackdrop}
        visible={!!milestone}
        transparent
        onClose={() => setMilestone(null)}
      >
        {milestone ? (
          <>
            {!reduceMotion ? (
              <ConfettiBurst burstId={milestone.id} count={32} spread={1.5} />
            ) : null}
            <View
              style={[
                styles.milestoneCard,
                tight ? { padding: 16 } : null,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                  borderBottomColor: palette.lipNeutral,
                },
                Platform.OS === 'web' ? { boxShadow: '0 28px 80px rgba(0, 0, 0, 0.45)' } : null,
              ]}
            >
              <MilestoneSpotlight
                art={milestone.art}
                badgeKind={milestone.badgeKind}
                accent={mAccent}
                isDark={palette.isDark}
                reduceMotion={reduceMotion}
              />

              {(milestone.xp ?? 0) > 0 ? (
                <View
                  style={{
                    marginTop: 14,
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: `${mAccent}20`,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 13,
                      color: palette.ink,
                    }}
                  >
                    +{milestone.xp} XP UNLOCKED
                  </Text>
                </View>
              ) : null}

              <Text
                style={{
                  fontFamily: DISPLAY_FONT,
                  fontWeight: '800',
                  fontSize: 28,
                  color: palette.ink,
                  textAlign: 'center',
                  marginTop: 14,
                  letterSpacing: -0.6,
                }}
              >
                {milestone.title}
              </Text>

              <Text
                style={{
                  fontFamily: SERIF_FONT,
                  fontStyle: 'italic',
                  fontSize: 15,
                  color: palette.inkSoft,
                  textAlign: 'center',
                  lineHeight: 22,
                  marginTop: 8,
                }}
              >
                {milestone.subtitle}
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={milestone.ctaLabel ?? 'Keep the streak going'}
                onPress={() => {
                  playSound('tap');
                  setMilestone(null);
                }}
                style={[
                  {
                    marginTop: 24,
                    width: '100%',
                    paddingVertical: 14,
                    borderRadius: 18,
                    backgroundColor: mAccent,
                    borderBottomWidth: 5,
                    borderBottomColor: 'rgba(0,0,0,0.26)',
                    alignItems: 'center',
                  },
                  Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                ]}
              >
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 16,
                    color: pickOnFillInk(mAccent),
                  }}
                >
                  {milestone.ctaLabel ?? 'Keep the streak going'}
                </Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </V2ModalDialog>
    </RebootFXContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  sparkStage: {
    position: 'absolute',
    top: 44,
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
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    maxWidth: 400,
    flexShrink: 1,
  },
  milestoneBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 11, 20, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  milestoneCard: {
    width: '100%',
    maxWidth: 410,
    borderRadius: 32,
    borderWidth: 1.5,
    borderBottomWidth: 6,
    padding: 28,
    alignItems: 'center',
  },
});
