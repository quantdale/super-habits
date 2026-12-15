import React, { useEffect, useId, useRef, useState } from 'react';
import { Animated, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { ClipPath, Defs, G, Polygon } from 'react-native-svg';
import { DISPLAY_FONT, MONO_FONT, SANS_FONT, SERIF_FONT, useWorldTheme } from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { TactileCard } from '@/reboot/components/TactileKit';
import type {
  CulinaryTableState,
  MacroVesselState,
  MealCourseId,
  PlatedCourseState,
} from '@/reboot/progression/livingWorlds';

/**
 * Low-poly stoneware dish for each of the 4 Bento Platter courses.
 * Empty = quiet matte recessed ceramic dish.
 * Plated = sculpted geometric low-poly meal that springs into place when real meals are logged!
 */
function LowPolyBentoDish({ course, pulseKey }: { course: PlatedCourseState; pulseKey: number }) {
  const { palette } = useWorldTheme();
  const [pop] = useState(() => new Animated.Value(1));
  const prevKey = useRef(pulseKey);

  useEffect(() => {
    if (pulseKey > prevKey.current) {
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
  }, [pulseKey, pop]);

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
      <Svg width={96} height={74} viewBox="0 0 96 74">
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
 * Tactile Low-Poly Macro Vessel — direct architectural sibling of the beloved Hydration Carafe!
 * Each macro has its own iconic matte vessel silhouette:
 * - Protein: Wide-shouldered Terracotta Amphora
 * - Carbs: Faceted Golden Grain Canister
 * - Fats: Slender Cobalt Olive-Oil Cruet
 */
function MacroKitchenVessel({ vessel, pulseKey }: { vessel: MacroVesselState; pulseKey: number }) {
  const { palette } = useWorldTheme();
  const uid = useId().replace(/:/g, '');
  const [pulse] = useState(() => new Animated.Value(1));
  const prevKey = useRef(pulseKey);

  useEffect(() => {
    if (pulseKey > prevKey.current) {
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
  }, [pulseKey, pulse]);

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
  const isOver = vessel.status === 'over';

  return (
    <View style={{ flex: 1, minWidth: 96, alignItems: 'center', gap: 6 }}>
      <Animated.View style={{ transform: [{ scale: pulse }] }}>
        <Svg width={76} height={106} viewBox="0 0 76 106">
          <Defs>
            <ClipPath id={`macroClip-${vessel.id}-${uid}`}>
              <Polygon points={themes.clipPoints} />
            </ClipPath>
          </Defs>

          {/* Blooming Jade Balance Sprig when macro is in the 80%-115% sweet spot! */}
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
            stroke={isOver ? palette.amber : themes.stroke}
            strokeWidth={isOver ? 2.4 : 1.8}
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

      <View style={{ alignItems: 'center', gap: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: 13,
              color: palette.ink,
            }}
          >
            {vessel.label}
          </Text>
          {isBalanced ? <Ionicons name="leaf" size={12} color={palette.green} /> : null}
        </View>
        <Text
          style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 12, color: themes.accent }}
        >
          {vessel.currentGrams}g{' '}
          <Text style={{ color: palette.inkMuted, fontWeight: '700' }}>/ {vessel.goalGrams}g</Text>
        </Text>
        <Text
          style={{
            fontFamily: SANS_FONT,
            fontWeight: '700',
            fontSize: 10,
            color: palette.inkMuted,
          }}
        >
          {isBalanced
            ? 'Balanced!'
            : isOver
              ? `${Math.round(vessel.rawRatio * 100)}% full`
              : `${vessel.remainingGrams}g left`}
        </Text>
      </View>
    </View>
  );
}

const COURSE_ORDER: {
  id: MealCourseId;
  icon: keyof typeof Ionicons.glyphMap;
  colorKey: 'amber' | 'green' | 'violet' | 'pink';
}[] = [
  { id: 'breakfast', icon: 'sunny', colorKey: 'amber' },
  { id: 'lunch', icon: 'restaurant', colorKey: 'green' },
  { id: 'dinner', icon: 'moon', colorKey: 'violet' },
  { id: 'snack', icon: 'cafe', colorKey: 'pink' },
];

export function LivingCulinaryTable({
  table,
  onSelectCourse,
  mealPulseKey,
  coursePulseMap,
}: {
  table: CulinaryTableState;
  onSelectCourse: (courseId: MealCourseId) => void;
  mealPulseKey: number;
  coursePulseMap: Partial<Record<MealCourseId, number>>;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const { width } = useWindowDimensions();
  const isWide = width >= 880;
  const isCompact = width < 560;

  return (
    <TactileCard
      variant="hero"
      style={{
        overflow: 'hidden',
        backgroundColor: palette.isDark ? '#1A1822' : '#FDF8EF',
      }}
    >
      {/* TOP TABLE HEADER & CALORIE EQUILIBRIUM READOUT */}
      <View
        style={{
          paddingHorizontal: isCompact ? 16 : 24,
          paddingTop: 20,
          paddingBottom: 14,
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          borderBottomWidth: 1,
          borderBottomColor: palette.border,
        }}
      >
        <View style={{ flex: 1, minWidth: 220 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: palette.amberSoft,
              }}
            >
              <Ionicons name="sparkles" size={12} color={palette.amber} />
              <Text
                style={{
                  fontFamily: MONO_FONT,
                  fontWeight: '800',
                  fontSize: 10,
                  color: palette.amber,
                  letterSpacing: 0.6,
                }}
              >
                {table.tableMoodLabel}
              </Text>
            </View>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '700',
                fontSize: 11,
                color: palette.inkMuted,
              }}
            >
              {table.platedCourseCount}/4 dishes plated
            </Text>
          </View>
          <Text
            style={{
              fontFamily: DISPLAY_FONT,
              fontWeight: '800',
              fontSize: isCompact ? 22 : 26,
              color: palette.ink,
              letterSpacing: -0.6,
              marginTop: 6,
            }}
          >
            {table.caloriesToday.toLocaleString()}{' '}
            <Text style={{ fontSize: 16, color: palette.inkMuted, fontWeight: '700' }}>
              / {table.calorieGoal.toLocaleString()} kcal
            </Text>
          </Text>
          <Text
            style={{
              fontFamily: SERIF_FONT,
              fontStyle: 'italic',
              fontSize: 14,
              color: palette.inkSoft,
              marginTop: 2,
            }}
          >
            {table.tableMoodNote}
          </Text>
        </View>

        {/* Crisp Energy Pill */}
        <View
          style={{
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 16,
            backgroundColor: palette.surfaceSubtle,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: 'flex-end',
          }}
        >
          <Text
            style={{
              fontFamily: MONO_FONT,
              fontWeight: '800',
              fontSize: 20,
              color: table.calorieOverBy > 0 ? palette.coral : palette.ink,
            }}
          >
            {table.calorieOverBy > 0 ? `+${table.calorieOverBy}` : table.caloriesRemaining}
          </Text>
          <Text
            style={{
              fontFamily: SANS_FONT,
              fontWeight: '700',
              fontSize: 10,
              color: palette.inkMuted,
              letterSpacing: 0.5,
            }}
          >
            {table.calorieOverBy > 0 ? 'KCAL OVER GOAL' : 'KCAL REMAINING'}
          </Text>
        </View>
      </View>

      {/* MAIN LIVING CULINARY STAGE: BENTO PLATTER (LEFT) + 3 TACTILE MACRO VESSELS (RIGHT) */}
      <View
        style={{
          flexDirection: isWide ? 'row' : 'column',
          alignItems: 'stretch',
        }}
      >
        {/* LEFT: INTERACTIVE 4-COURSE STONEWARE BENTO PLATTER */}
        <View
          style={{
            flex: 1.25,
            padding: isCompact ? 14 : 20,
            backgroundColor: palette.isDark ? '#151828' : '#F4ECDE',
            gap: 12,
          }}
        >
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 11,
                color: palette.inkSoft,
                letterSpacing: 0.7,
              }}
            >
              TODAY’S BENTO PLATTER
            </Text>
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 11,
                color: palette.inkMuted,
              }}
            >
              Tap any dish to plate a meal
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {COURSE_ORDER.map((meta) => {
              const course = table.courses[meta.id];
              const accent = palette[meta.colorKey];
              return (
                <Pressable
                  key={meta.id}
                  onPress={() => {
                    playSound('tap');
                    onSelectCourse(meta.id);
                  }}
                  style={[
                    {
                      width: '48%',
                      flexGrow: 1,
                      paddingVertical: 12,
                      paddingHorizontal: 12,
                      borderRadius: 20,
                      backgroundColor: course.plated
                        ? palette.surface
                        : palette.isDark
                          ? 'rgba(255,255,255,0.035)'
                          : 'rgba(255,255,255,0.52)',
                      borderWidth: 1.5,
                      borderColor: course.plated ? `${accent}48` : palette.border,
                      alignItems: 'center',
                      gap: 4,
                    },
                    Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                  ]}
                >
                  <View
                    style={{
                      width: '100%',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Ionicons
                        name={meta.icon}
                        size={13}
                        color={course.plated ? accent : palette.inkMuted}
                      />
                      <Text
                        style={{
                          fontFamily: DISPLAY_FONT,
                          fontWeight: '800',
                          fontSize: 13,
                          color: palette.ink,
                        }}
                      >
                        {course.label}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontFamily: MONO_FONT,
                        fontWeight: '800',
                        fontSize: 11,
                        color: course.plated ? accent : palette.inkMuted,
                      }}
                    >
                      {course.plated ? `${course.totalCalories} kcal` : '+ Plate'}
                    </Text>
                  </View>

                  <LowPolyBentoDish course={course} pulseKey={coursePulseMap[meta.id] ?? 0} />

                  <Text
                    style={{
                      fontFamily: SANS_FONT,
                      fontWeight: '700',
                      fontSize: 11,
                      color: course.plated ? palette.inkSoft : palette.inkMuted,
                      textAlign: 'center',
                    }}
                    numberOfLines={1}
                  >
                    {course.plated
                      ? course.count > 1
                        ? `${course.headlineFood} +${course.count - 1}`
                        : course.headlineFood
                      : 'Empty stoneware dish'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* RIGHT: THREE TACTILE MACRO VESSELS SHELF (Extending Hydration Carafe philosophy!) */}
        <View
          style={{
            flex: 1,
            padding: isCompact ? 16 : 22,
            backgroundColor: palette.surface,
            borderLeftWidth: isWide ? 1 : 0,
            borderTopWidth: isWide ? 0 : 1,
            borderColor: palette.border,
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <View>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 11,
                color: palette.coral,
                letterSpacing: 0.7,
              }}
            >
              MACRO VESSELS
            </Text>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: 18,
                color: palette.ink,
                marginTop: 2,
              }}
            >
              Fill your three kitchen vessels
            </Text>
            <Text
              style={{
                fontFamily: SANS_FONT,
                fontWeight: '600',
                fontSize: 12,
                color: palette.inkMuted,
                marginTop: 2,
              }}
            >
              Every logged meal raises each vessel cleanly — reach 80%+ to sprout a balance sprig.
            </Text>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 8,
              paddingVertical: 10,
              paddingHorizontal: 6,
              borderRadius: 20,
              backgroundColor: palette.surfaceSubtle,
            }}
          >
            <MacroKitchenVessel vessel={table.vessels.protein} pulseKey={mealPulseKey} />
            <MacroKitchenVessel vessel={table.vessels.carbs} pulseKey={mealPulseKey} />
            <MacroKitchenVessel vessel={table.vessels.fats} pulseKey={mealPulseKey} />
          </View>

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
                fontFamily: SANS_FONT,
                fontWeight: '700',
                fontSize: 11,
                color: palette.inkSoft,
              }}
            >
              {table.balancedVesselCount}/3 vessels balanced today
            </Text>
            <Text
              style={{
                fontFamily: MONO_FONT,
                fontWeight: '800',
                fontSize: 11,
                color: palette.green,
              }}
            >
              {Math.round(table.calorieRatio * 100)}% energy banked
            </Text>
          </View>
        </View>
      </View>
    </TactileCard>
  );
}
