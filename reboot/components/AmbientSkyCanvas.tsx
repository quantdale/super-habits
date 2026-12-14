import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useWorldTheme, type WorldPalette } from '@/reboot/theme';

export type SkyMood = 'sunny' | 'petals' | 'fireflies' | 'aurora';

export const SKY_MOOD_ORDER: SkyMood[] = ['sunny', 'petals', 'fireflies', 'aurora'];

export const SKY_MOOD_META: Record<
  SkyMood,
  {
    label: string;
    emoji: string;
    accent: (p: WorldPalette) => string;
  }
> = {
  sunny: {
    label: 'Sunny',
    emoji: '☀️',
    accent: (p) => p.gold,
  },
  petals: {
    label: 'Petals',
    emoji: '🌸',
    accent: (p) => p.pink,
  },
  fireflies: {
    label: 'Fireflies',
    emoji: '✨',
    accent: (p) => p.mint,
  },
  aurora: {
    label: 'Aurora',
    emoji: '🌌',
    accent: (p) => p.violet,
  },
};

type ParticleSpec = {
  id: number;
  startXRatio: number;
  startYRatio: number;
  size: number;
  duration: number;
  delay: number;
  driftX: number;
  driftY: number;
  spinDeg: number;
  colorIndex: number;
  isBeam?: boolean;
};

const PARTICLE_COUNT = 18;

function buildParticles(mood: SkyMood): ParticleSpec[] {
  return Array.from({ length: PARTICLE_COUNT }, (_, idx) => {
    const seed = (idx * 37 + 13) % 100;
    const seedB = (idx * 53 + 29) % 100;

    if (mood === 'petals') {
      return {
        id: idx,
        startXRatio: ((idx * 17 + 5) % 96) / 100,
        startYRatio: -0.06 - (idx % 4) * 0.08,
        size: 10 + (idx % 4) * 3.5,
        duration: 7200 + (idx % 5) * 1450,
        delay: (idx * 420) % 4800,
        driftX: (idx % 2 === 0 ? 1 : -1) * (36 + (seed % 44)),
        driftY: 1.15,
        spinDeg: idx % 2 === 0 ? 220 : -240,
        colorIndex: idx % 4,
      };
    }

    if (mood === 'fireflies') {
      return {
        id: idx,
        startXRatio: ((idx * 19 + 8) % 92) / 100,
        startYRatio: 0.14 + (seedB % 76) / 100,
        size: 6 + (idx % 4) * 2.5,
        duration: 4800 + (idx % 5) * 1100,
        delay: (idx * 310) % 3400,
        driftX: (idx % 2 === 0 ? 1 : -1) * (24 + (seed % 32)),
        driftY: -(48 + (seedB % 56)),
        spinDeg: 0,
        colorIndex: idx % 3,
      };
    }

    if (mood === 'aurora') {
      return {
        id: idx,
        startXRatio: ((idx * 23 + 4) % 94) / 100,
        startYRatio: 0.06 + (seed % 82) / 100,
        size: idx < 3 ? 190 + idx * 45 : 4 + (idx % 4) * 2,
        duration: idx < 3 ? 9200 + idx * 1800 : 4200 + (idx % 5) * 950,
        delay: (idx * 260) % 3600,
        driftX: idx < 3 ? (idx % 2 === 0 ? 70 : -70) : (idx % 2 === 0 ? 18 : -18),
        driftY: idx < 3 ? 18 : -(26 + (seedB % 30)),
        spinDeg: idx < 3 ? 12 : 180,
        colorIndex: idx % 4,
        isBeam: idx < 3,
      };
    }

    // 'sunny': golden sunbeams + floating sunlit pollen/stardust motes
    return {
      id: idx,
      startXRatio: idx < 3 ? 0.12 + idx * 0.3 : ((idx * 21 + 7) % 92) / 100,
      startYRatio: idx < 3 ? -0.1 : 0.12 + (seedB % 78) / 100,
      size: idx < 3 ? 86 + idx * 24 : 5 + (idx % 4) * 2.2,
      duration: idx < 3 ? 6800 + idx * 1400 : 5400 + (idx % 5) * 1200,
      delay: (idx * 290) % 3200,
      driftX: idx < 3 ? 28 : (idx % 2 === 0 ? 22 : -22),
      driftY: idx < 3 ? 14 : -(34 + (seed % 40)),
      spinDeg: 0,
      colorIndex: idx % 3,
      isBeam: idx < 3,
    };
  });
}

function colorsForMood(mood: SkyMood, palette: WorldPalette): string[] {
  if (mood === 'petals') {
    return [palette.pink, '#FFB3CE', palette.coral, '#FFD4E5'];
  }
  if (mood === 'fireflies') {
    return [palette.gold, palette.mint, '#FFF2A6'];
  }
  if (mood === 'aurora') {
    return [palette.violet, palette.mint, palette.sky, palette.pink];
  }
  return [palette.gold, '#FFE08A', palette.coral];
}

function AmbientParticle({
  spec,
  mood,
  color,
  stageWidth,
  stageHeight,
  isDark,
}: {
  spec: ParticleSpec;
  mood: SkyMood;
  color: string;
  stageWidth: number;
  stageHeight: number;
  isDark: boolean;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(spec.delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: spec.duration,
          easing: mood === 'petals' ? Easing.linear : Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [mood, progress, spec.delay, spec.duration]);

  const left = spec.startXRatio * stageWidth;
  const top = spec.startYRatio * stageHeight;

  if (mood === 'sunny' && spec.isBeam) {
    const beamOpacity = progress.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [isDark ? 0.05 : 0.1, isDark ? 0.13 : 0.24, isDark ? 0.05 : 0.1],
    });
    const beamShift = progress.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [-spec.driftX, spec.driftX, -spec.driftX],
    });

    return (
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left,
          top: -80,
          width: spec.size,
          height: stageHeight * 0.95,
          borderRadius: 999,
          backgroundColor: color,
          opacity: beamOpacity,
          transform: [{ translateX: beamShift }, { rotate: '22deg' }],
        }}
      />
    );
  }

  if (mood === 'aurora' && spec.isBeam) {
    const waveOpacity = progress.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [isDark ? 0.11 : 0.09, isDark ? 0.24 : 0.18, isDark ? 0.11 : 0.09],
    });
    const waveShiftX = progress.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [-spec.driftX, spec.driftX, -spec.driftX],
    });
    const waveScale = progress.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [0.92, 1.15, 0.92],
    });

    return (
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: left - spec.size * 0.3,
          top: top - 40,
          width: spec.size * 1.6,
          height: spec.size * 0.62,
          borderRadius: 999,
          backgroundColor: color,
          opacity: waveOpacity,
          transform: [{ translateX: waveShiftX }, { scale: waveScale }, { rotate: '-14deg' }],
        }}
      />
    );
  }

  if (mood === 'petals') {
    const translateY = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0, stageHeight * spec.driftY],
    });
    const translateX = progress.interpolate({
      inputRange: [0, 0.35, 0.7, 1],
      outputRange: [0, spec.driftX * 0.6, -spec.driftX * 0.35, spec.driftX],
    });
    const rotate = progress.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', `${spec.spinDeg}deg`],
    });
    const opacity = progress.interpolate({
      inputRange: [0, 0.12, 0.85, 1],
      outputRange: [0, isDark ? 0.68 : 0.82, isDark ? 0.58 : 0.72, 0],
    });

    return (
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left,
          top,
          width: spec.size,
          height: spec.size * 0.66,
          borderTopLeftRadius: spec.size,
          borderBottomRightRadius: spec.size,
          borderTopRightRadius: spec.size * 0.28,
          borderBottomLeftRadius: spec.size * 0.28,
          backgroundColor: color,
          opacity,
          transform: [{ translateX }, { translateY }, { rotate }],
        }}
      />
    );
  }

  // Fireflies, Sunny motes, Aurora stardust
  const translateX = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, spec.driftX, 0],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, spec.driftY, 0],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.25, 0.5, 0.78, 1],
    outputRange: [0.12, isDark ? 0.92 : 0.78, 0.38, isDark ? 0.95 : 0.82, 0.12],
  });
  const scale = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.75, 1.32, 0.75],
  });

  const isFirefly = mood === 'fireflies';

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        width: spec.size,
        height: spec.size,
        borderRadius: 999,
        backgroundColor: color,
        opacity,
        shadowColor: color,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: isFirefly ? 0.9 : 0.65,
        shadowRadius: isFirefly ? 10 : 6,
        transform: [{ translateX }, { translateY }, { scale }],
      }}
    />
  );
}

export function AmbientSkyCanvas({ mood }: { mood: SkyMood }) {
  const { palette } = useWorldTheme();
  const { width, height } = useWindowDimensions();

  const specs = useMemo(() => buildParticles(mood), [mood]);
  const colors = useMemo(() => colorsForMood(mood, palette), [mood, palette]);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.canvas]}>
      {specs.map((spec) => (
        <AmbientParticle
          key={`${mood}-${spec.id}`}
          spec={spec}
          mood={mood}
          color={colors[spec.colorIndex % colors.length]}
          stageWidth={Math.max(360, width)}
          stageHeight={Math.max(640, height)}
          isDark={palette.isDark}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    overflow: 'hidden',
    zIndex: 2,
  },
});
