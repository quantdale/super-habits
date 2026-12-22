import React, { useEffect, useId, useRef, useState } from 'react';
import { Animated, Platform, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Polygon } from 'react-native-svg';
import { STUDIO_TYPE, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { GlossyProgressBar, TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import type {
  CulinaryTableState,
  MacroVesselState,
  PlatedCourseState,
} from '@/reboot/progression/livingWorlds';

/**
 * Low-poly stoneware dish that marks one meal in the diary. It is a quiet
 * recessed dish until something is logged, then the matching meal springs in.
 */
export function LowPolyBentoDish({
  course,
  pulseKey,
}: {
  course: Pick<PlatedCourseState, 'id' | 'plated'>;
  pulseKey: number;
}) {
  const { palette } = useWorldTheme();
  const [pop] = useState(() => new Animated.Value(1));
  const prevKey = useRef(pulseKey);
  const { reduceMotion } = useRebootFX();

  useEffect(() => {
    if (!reduceMotion && pulseKey > prevKey.current) {
      Animated.sequence([
        Animated.spring(pop, {
          toValue: 1.09,
          tension: 320,
          friction: 9,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(pop, {
          toValue: 1,
          tension: 210,
          friction: 14,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
    prevKey.current = pulseKey;
  }, [pulseKey, pop, reduceMotion]);

  const dishOuter = palette.isDark ? '#252B44' : '#EFE7D8';
  const dishInner = palette.isDark ? '#1A2036' : '#E3D9C7';
  const dishRim = palette.isDark ? 'rgba(245,240,230,0.16)' : '#FAF6EE';

  const renderPlatedFood = () => {
    if (!course.plated) return null;

    if (course.id === 'breakfast') {
      // Sculpted low-poly avocado toast & golden poached egg facets
      return (
        <G>
          {/* Warm sourdough slice */}
          <Polygon points="20,42 46,32 76,42 52,58" fill="#D99B58" />
          <Polygon points="20,42 52,58 52,64 20,48" fill="#B5783A" />
          <Polygon points="52,58 76,42 76,48 52,64" fill="#945F29" />
          {/* Smashed avocado faceted wedge */}
          <Polygon points="27,42 46,35 66,42 49,53" fill="#4BAE75" />
          <Polygon points="46,35 66,42 49,53" fill="#2E8755" />
          {/* Sculpted poached egg & sunlit yolk diamond */}
          <Polygon points="37,40 49,34 61,40 49,48" fill="#FFFDF7" />
          <Polygon points="44,39 49,35 54,39 49,43" fill="#F2A922" />
          <Polygon points="49,35 54,39 49,43" fill="#D98314" />
        </G>
      );
    }

    if (course.id === 'lunch') {
      // Sculpted harvest bento bowl: salmon fillet + rice + jade greens
      return (
        <G>
          {/* Steamed rice mound */}
          <Polygon points="23,46 42,33 56,45 36,56" fill="#FAF6EE" />
          <Polygon points="42,33 56,45 36,56" fill="#E6DEC9" />
          {/* Glazed terracotta salmon wedge */}
          <Polygon points="38,38 62,32 75,45 50,55" fill="#EA6A4D" />
          <Polygon points="50,55 75,45 70,52 48,60" fill="#BF462B" />
          {/* Crisp jade broccoli / edamame facets */}
          <Polygon points="26,51 35,44 45,52 35,60" fill="#2F9E66" />
          <Polygon points="35,44 45,52 35,60" fill="#1F7549" />
          {/* Golden citrus wedge */}
          <Polygon points="56,50 66,46 70,55 59,58" fill="#F2B830" />
        </G>
      );
    }

    if (course.id === 'dinner') {
      // Sculpted warm evening harvest plate with rising geometric steam diamonds
      return (
        <G>
          {/* Rising steam diamonds */}
          <Polygon points="40,14 43,19 40,24 37,19" fill="#F5D798" opacity={0.75} />
          <Polygon points="54,10 57,15 54,20 51,15" fill="#F5D798" opacity={0.6} />
          {/* Roasted savory centerpiece */}
          <Polygon points="24,44 48,30 74,44 50,58" fill="#8B6BE6" />
          <Polygon points="24,44 50,58 50,63 24,49" fill="#6346B8" />
          {/* Golden roasted grain & herb facets */}
          <Polygon points="32,42 48,34 62,42 47,50" fill="#E89B23" />
          <Polygon points="48,34 62,42 47,50" fill="#C47B12" />
          <Polygon points="42,36 48,31 54,36 48,41" fill="#46B87E" />
        </G>
      );
    }

    // Snack: Faceted matcha cup & ruby berries
    return (
      <G>
        {/* Faceted matcha cup */}
        <Polygon points="34,30 62,30 58,56 38,56" fill="#F6F1E6" />
        <Polygon points="48,30 62,30 58,56 48,56" fill="#DED5C3" />
        {/* Matcha jade top facet */}
        <Polygon points="35,30 48,25 61,30 48,35" fill="#4AB57B" />
        <Polygon points="48,25 61,30 48,35" fill="#2E8F5B" />
        {/* Two geometric berry gems beside cup */}
        <Polygon points="24,48 30,43 35,49 29,55" fill="#DF4C7E" />
        <Polygon points="62,49 68,44 74,50 68,56" fill="#E89B23" />
      </G>
    );
  };

  return (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <Svg width={60} height={41} viewBox="6 8 84 64">
        {/* Soft table shadow */}
        <Polygon points="14,58 48,44 82,58 48,71" fill="rgba(18,16,28,0.12)" />
        {/* Faceted octagonal stoneware dish base */}
        <Polygon
          points="12,48 48,30 84,48 48,66"
          fill={dishOuter}
          stroke={dishRim}
          strokeWidth={1.4}
        />
        <Polygon points="20,48 48,34 76,48 48,62" fill={dishInner} />
        {/* Subtle center emblem when empty */}
        {!course.plated ? (
          <Polygon
            points="48,42 54,48 48,54 42,48"
            fill="none"
            stroke={palette.isDark ? 'rgba(245,240,230,0.22)' : 'rgba(28,26,36,0.16)'}
            strokeWidth={1.3}
            strokeDasharray="3,3"
          />
        ) : null}
        {renderPlatedFood()}
      </Svg>
    </Animated.View>
  );
}

/**
 * Each macro fills its own vessel: a terracotta amphora, a golden grain canister
 * and a cobalt oil cruet. A jade sprig appears from 80% to 115% of the target.
 */
function MacroKitchenVessel({
  vessel,
  pulseKey,
  minWidth,
}: {
  vessel: MacroVesselState;
  pulseKey: number;
  minWidth: number;
}) {
  const { palette } = useWorldTheme();
  const uid = useId().replace(/:/g, '');
  const [pulse] = useState(() => new Animated.Value(1));
  const prevKey = useRef(pulseKey);
  const { reduceMotion } = useRebootFX();

  useEffect(() => {
    if (!reduceMotion && pulseKey > prevKey.current) {
      Animated.sequence([
        Animated.spring(pulse, {
          toValue: 1.08,
          tension: 310,
          friction: 9,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.spring(pulse, {
          toValue: 1,
          tension: 210,
          friction: 14,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
    prevKey.current = pulseKey;
  }, [pulseKey, pulse, reduceMotion]);

  const themes = {
    protein: {
      fillMid: '#DF563B',
      fillLight: '#F27D63',
      fillDark: '#AC3B24',
      shellLight: '#FBECE8',
      shellDark: '#2A1D21',
      stroke: palette.isDark ? 'rgba(235,104,76,0.42)' : 'rgba(223,86,59,0.34)',
      accent: palette.coral,
      clipPoints: '26,18 50,18 54,30 66,46 60,92 48,98 28,98 16,92 10,46 22,30',
    },
    carbs: {
      fillMid: '#E49B23',
      fillLight: '#F7BD52',
      fillDark: '#B37412',
      shellLight: '#FBF3DF',
      shellDark: '#2A251B',
      stroke: palette.isDark ? 'rgba(245,181,68,0.42)' : 'rgba(228,155,35,0.38)',
      accent: palette.amber,
      clipPoints: '18,22 58,22 64,34 62,92 50,98 26,98 14,92 12,34',
    },
    fats: {
      fillMid: '#3464DC',
      fillLight: '#6692F5',
      fillDark: '#2145A3',
      shellLight: '#E8EEFC',
      shellDark: '#1A233B',
      stroke: palette.isDark ? 'rgba(91,142,245,0.42)' : 'rgba(52,100,220,0.34)',
      accent: palette.blue,
      clipPoints: '30,14 46,14 48,34 62,56 58,92 46,98 30,98 18,92 14,56 28,34',
    },
  }[vessel.id];

  const liquidTop = 96 - vessel.fillRatio * 74; // 96 empty -> 22 full
  const isBalanced = vessel.status === 'balanced';

  return (
    <View style={{ flex: 1, minWidth, alignItems: 'center' }}>
      <Animated.View style={{ transform: [{ scale: pulse }] }}>
        <Svg width={40} height={54} viewBox="0 0 76 102">
          <Defs>
            <ClipPath id={`macroClip-${vessel.id}-${uid}`}>
              <Polygon points={themes.clipPoints} />
            </ClipPath>
          </Defs>

          {isBalanced ? (
            <G>
              <Polygon points="38,20 27,8 34,12 39,18" fill="#46BA80" />
              <Polygon points="38,19 49,7 44,15 38,20" fill="#2B9962" />
            </G>
          ) : null}

          {/* Outer matte stoneware vessel shell */}
          <Polygon
            points={themes.clipPoints}
            fill={palette.isDark ? themes.shellDark : themes.shellLight}
            stroke={themes.stroke}
            strokeWidth={1.8}
          />

          {/* Subtle left/right ceramic shading facets */}
          <Polygon
            clipPath={`url(#macroClip-${vessel.id}-${uid})`}
            points="0,0 32,0 32,106 0,106"
            fill={palette.isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.44)'}
          />
          <Polygon
            clipPath={`url(#macroClip-${vessel.id}-${uid})`}
            points="46,0 76,0 76,106 46,106"
            fill={palette.isDark ? 'rgba(0,0,0,0.2)' : 'rgba(24,22,32,0.05)'}
          />

          {/* Rising flat-shaded faceted macro fill planes */}
          {vessel.fillRatio > 0 ? (
            <>
              <Polygon
                clipPath={`url(#macroClip-${vessel.id}-${uid})`}
                points={`0,${liquidTop} 26,${liquidTop - 3} 52,${liquidTop + 2} 76,${liquidTop - 2} 76,106 0,106`}
                fill={themes.fillMid}
              />
              <Polygon
                clipPath={`url(#macroClip-${vessel.id}-${uid})`}
                points={`0,${liquidTop} 28,${liquidTop - 3} 32,106 0,106`}
                fill={themes.fillLight}
              />
              <Polygon
                clipPath={`url(#macroClip-${vessel.id}-${uid})`}
                points={`48,${liquidTop + 1} 76,${liquidTop - 2} 76,106 46,106`}
                fill={themes.fillDark}
              />
              <Polygon
                clipPath={`url(#macroClip-${vessel.id}-${uid})`}
                points={`10,${liquidTop} 38,${liquidTop - 3} 66,${liquidTop} 38,${liquidTop + 2.5}`}
                fill="rgba(255,255,255,0.32)"
              />
            </>
          ) : null}

          {/* Vessel neck lip */}
          <Polygon
            points={
              vessel.id === 'fats'
                ? '28,12 48,12 46,16 30,16'
                : vessel.id === 'carbs'
                  ? '17,19 59,19 57,23 19,23'
                  : '24,15 52,15 50,19 26,19'
            }
            fill={palette.isDark ? '#3B4263' : '#D9CEBC'}
          />
        </Svg>
      </Animated.View>

      <Text style={{ ...STUDIO_TYPE.label, color: palette.ink }}>
        {vessel.id === 'fats' ? 'Fat' : vessel.label}
      </Text>
      <Text style={{ ...STUDIO_TYPE.label, textAlign: 'center', color: palette.ink }}>
        {vessel.currentGrams}g{vessel.goalGrams ? ` / ${vessel.goalGrams}g` : ''}
      </Text>
      <Text style={{ ...STUDIO_TYPE.label, textAlign: 'center', color: palette.inkSoft }}>
        {vesselNote(vessel)}
      </Text>
    </View>
  );
}

function vesselNote(vessel: MacroVesselState): string {
  if (!vessel.goalGrams) return 'No target';
  if (vessel.currentGrams > vessel.goalGrams) {
    return `${vessel.currentGrams - vessel.goalGrams}g over`;
  }
  return vessel.remainingGrams ? `${vessel.remainingGrams}g left` : 'Target met';
}

/** What remains today: calories first, then the three macro vessels. */
export function LivingCulinaryTable({
  table,
  isWide,
  textScale,
  mealPulseKey,
  onEditGoals,
}: {
  table: CulinaryTableState;
  isWide: boolean;
  textScale: number;
  mealPulseKey: number;
  onEditGoals: () => void;
}) {
  const { palette } = useWorldTheme();
  const over = table.calorieOverBy > 0;
  return (
    <TactileCard
      style={{
        padding: 14,
        paddingBottom: 12,
        gap: isWide ? 28 : 10,
        flexDirection: isWide ? 'row' : 'column',
        alignItems: isWide ? 'center' : 'stretch',
      }}
    >
      <View style={{ flex: isWide ? 1 : undefined, gap: isWide ? 12 : 8 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            columnGap: 12,
          }}
        >
          <View accessibilityLiveRegion="polite">
            <Text
              style={{
                ...STUDIO_TYPE.title,
                color: palette.ink,
                fontSize: isWide ? 44 : 36,
                lineHeight: isWide ? 50 : 40,
                letterSpacing: -1,
              }}
            >
              {(over ? table.calorieOverBy : table.caloriesRemaining).toLocaleString()}
            </Text>
            <Text style={{ ...STUDIO_TYPE.label, color: palette.inkSoft }}>
              {over ? 'kcal over goal' : 'kcal remaining'}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', minWidth: 116, maxWidth: '100%' }}>
            <Text style={{ ...STUDIO_TYPE.body, fontWeight: '700', color: palette.ink }}>
              {table.caloriesToday.toLocaleString()} / {table.calorieGoal.toLocaleString()} kcal
            </Text>
            <TactileButton
              label="Edit goals"
              tone="ghost"
              size="sm"
              onPress={onEditGoals}
              style={{ alignSelf: 'flex-end', marginRight: -14, marginBottom: -8 }}
            />
          </View>
        </View>
        <GlossyProgressBar ratio={table.calorieRatio} color={palette.amber} height={10} />
      </View>
      <View
        style={{
          flex: isWide ? 1 : undefined,
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: 4,
          rowGap: 10,
        }}
      >
        {Object.values(table.vessels).map((vessel) => (
          <MacroKitchenVessel
            key={vessel.id}
            vessel={vessel}
            pulseKey={mealPulseKey}
            minWidth={48 * textScale}
          />
        ))}
      </View>
    </TactileCard>
  );
}
