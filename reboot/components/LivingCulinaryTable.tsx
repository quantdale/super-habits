import React, { useEffect, useId, useRef, useState } from 'react';
import { Animated, Image, Platform, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { ClipPath, Defs, G, Polygon } from 'react-native-svg';
import { useTightText } from '@/core/ui/useTextScale';
import { STUDIO_ART } from '@/reboot/assets';
import { STUDIO_RADIUS, STUDIO_TYPE, bigNumber, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { ProgressBar, TactileButton, TactileCard } from '@/reboot/components/TactileKit';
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
  row,
}: {
  vessel: MacroVesselState;
  pulseKey: number;
  minWidth: number;
  /** Beside its words instead of above them. */
  row: boolean;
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
    <View
      style={
        row
          ? { flexDirection: 'row', alignItems: 'center', gap: 14 }
          : { flex: 1, minWidth, alignItems: 'center', gap: 6 }
      }
    >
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

      <View style={row ? { flex: 1, minWidth: 0 } : { alignItems: 'center' }}>
        <Text
          style={{ ...STUDIO_TYPE.name, textAlign: row ? 'left' : 'center', color: palette.ink }}
        >
          {vessel.currentGrams}g{' '}
          {/* A space that may break, so enlarged text wraps between the amount and its name. */}
          {vessel.id === 'fats' ? 'fat' : vessel.label.toLowerCase()}
        </Text>
        <Text
          style={{
            ...STUDIO_TYPE.label,
            textAlign: row ? 'left' : 'center',
            color: palette.inkSoft,
          }}
        >
          {vesselNote(vessel)}
        </Text>
      </View>
    </View>
  );
}

function vesselNote(vessel: MacroVesselState): string {
  if (!vessel.goalGrams) return 'No target';
  if (vessel.currentGrams > vessel.goalGrams) {
    return `${vessel.currentGrams - vessel.goalGrams}g over`;
  }
  return vessel.remainingGrams ? `${vessel.remainingGrams}g to go` : 'Target met';
}

const SCENE_WIDTH = 380;

/** What remains of today's calories, beside the kitchen still life. */
export function NutritionHero({
  table,
  isWide,
  onEditGoals,
  onLogFood,
}: {
  table: CulinaryTableState;
  isWide: boolean;
  onEditGoals: () => void;
  onLogFood: () => void;
}) {
  const { palette } = useWorldTheme();
  const tight = useTightText();
  const over = table.calorieOverBy > 0;
  // The room keeps its own light by day. At night the same room is lit by the world's block.
  const wall = palette.isDark ? palette.honey : '#DDCAB1';
  const clear = palette.isDark ? 'rgba(59,48,34,0)' : 'rgba(221,202,177,0)';
  const ink = palette.isDark ? palette.honeyInk : '#33260E';
  const soft = palette.isDark ? palette.honeySoft : '#574420';
  const quietPill = palette.isDark ? '#54463A' : '#F4EADB';
  const sceneWidth = isWide ? SCENE_WIDTH * 1.35 : SCENE_WIDTH;
  return (
    <View
      style={{
        minHeight: isWide ? 320 : 228,
        // Large text stays above the fruit bowl.
        paddingBottom: tight ? 120 : 0,
        borderRadius: STUDIO_RADIUS.block,
        overflow: 'hidden',
        backgroundColor: wall,
      }}
    >
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <View
          style={{
            position: 'absolute',
            right: isWide ? -40 : -96,
            bottom: 0,
            width: sceneWidth,
            height: sceneWidth * 0.75,
          }}
        >
          <Image
            source={STUDIO_ART.nutritionOrchard}
            resizeMode="stretch"
            style={{ width: '100%', height: '100%', opacity: palette.isDark ? 0.5 : 1 }}
          />
          <LinearGradient
            colors={[wall, clear]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ position: 'absolute', left: -1, top: 0, bottom: 0, width: '34%' }}
          />
          <LinearGradient
            colors={[wall, clear]}
            style={{ position: 'absolute', left: 0, right: 0, top: -1, height: '22%' }}
          />
        </View>
      </View>

      <View style={{ flexGrow: 1, justifyContent: 'space-between', padding: 20, gap: 16 }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap-reverse',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 8,
          }}
        >
          <View accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
            <Text style={[bigNumber(isWide ? 72 : 56), { color: ink }]}>
              {(over ? table.calorieOverBy : table.caloriesRemaining).toLocaleString()}
            </Text>
            <Text style={{ ...STUDIO_TYPE.name, color: ink }}>
              {over ? 'kcal over goal' : 'kcal left today'}
            </Text>
          </View>
          <TactileButton
            label="Edit goals"
            customColor={quietPill}
            size="sm"
            onPress={onEditGoals}
            // The row stacks upwards, so its end is the top.
            style={{ alignSelf: 'flex-end' }}
          />
        </View>
        <View style={{ gap: 14, alignItems: 'flex-start' }}>
          <View style={{ width: '40%', minWidth: 132, gap: 6 }}>
            <ProgressBar
              ratio={table.calorieRatio}
              color={ink}
              trackColor={palette.isDark ? 'rgba(252,243,224,0.22)' : 'rgba(51,38,14,0.16)'}
            />
            <Text style={{ ...STUDIO_TYPE.label, color: soft }}>
              {table.caloriesToday.toLocaleString()} of {table.calorieGoal.toLocaleString()}
            </Text>
          </View>
          <TactileButton label="Log food" icon="add" onPress={onLogFood} />
        </View>
      </View>
    </View>
  );
}

/** Protein, carbs and fat, each filling its own vessel. */
export function MacroVessels({
  table,
  textScale,
  mealPulseKey,
}: {
  table: CulinaryTableState;
  textScale: number;
  mealPulseKey: number;
}) {
  const row = textScale > 1.3;
  return (
    <TactileCard
      style={{
        paddingVertical: 14,
        paddingHorizontal: 10,
        flexDirection: row ? 'column' : 'row',
        gap: row ? 14 : 4,
      }}
    >
      {Object.values(table.vessels).map((vessel) => (
        <MacroKitchenVessel
          key={vessel.id}
          vessel={vessel}
          pulseKey={mealPulseKey}
          minWidth={48 * textScale}
          row={row}
        />
      ))}
    </TactileCard>
  );
}
