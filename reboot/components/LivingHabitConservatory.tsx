import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  G,
  LinearGradient as SvgGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  DISPLAY_FONT,
  MONO_FONT,
  SANS_FONT,
  SERIF_FONT,
  pickOnFillInk,
  useWorldTheme,
} from '@/reboot/theme';
import { useRebootFX } from '@/reboot/rebootFxContext';
import { TactileButton, TactileCard } from '@/reboot/components/TactileKit';
import {
  MAX_GROWTH_STEPS,
  PLANT_SPECIES_LIST,
  pickRandomSpecies,
  type ConservatorySkyPhase,
  type ConservatoryState,
  type HabitPlantState,
  type PlantCategory,
  type PlantSpeciesId,
  type PlantSpeciesMeta,
} from '@/reboot/progression/livingWorlds';

const POT_PALETTES: Record<
  PlantSpeciesMeta['potTone'],
  { light: string; mid: string; dark: string; rim: string }
> = {
  terracotta: { light: '#E3876A', mid: '#CC6A4C', dark: '#9E4B32', rim: '#EB9A7F' },
  sandstone: { light: '#EFE6D5', mid: '#DDD0BA', dark: '#B8A88F', rim: '#F7F1E6' },
  slate: { light: '#7A869E', mid: '#5D6880', dark: '#414A5E', rim: '#929DB5' },
  sage: { light: '#8BB39B', mid: '#6B967D', dark: '#4B725B', rim: '#A3C7B1' },
  ochre: { light: '#E6B260', mid: '#CE9640', dark: '#A07025', rim: '#F2C67C' },
  cobalt: { light: '#6B8FE0', mid: '#4D71C7', dark: '#34529C', rim: '#88A7EB' },
};

/**
 * Pure sculptural flat-shaded low-poly botanical specimen (Monument Valley × Avocation).
 * Supports 16 distinct botanical varieties with true sequential 0..16 incremental growth:
 * - step 0 = empty pot with soil (nothing sprouted yet!)
 * - steps 1..15 = real sequential emergence of shoots, stems, branches, leaves, buds, and petals
 * - step 16 = full mature tree / blooming flower / full conservatory specimen
 * Smoothly steps through intermediate frames when jumping multiple steps so growth feels genuinely alive!
 */
export function LowPolyPlantSpecimen({
  species,
  growthStep,
  size = 104,
  animateKey,
  instant,
}: {
  species: PlantSpeciesMeta;
  /** 0..16 sequential growth step (0 = empty pot, 16 = fully grown). */
  growthStep: number;
  size?: number;
  animateKey?: number;
  /** Skip step-by-step time-lapse animation (used for species preview swatches). */
  instant?: boolean;
}) {
  const targetStep = Math.max(0, Math.min(MAX_GROWTH_STEPS, Math.round(growthStep)));
  const [displayStep, setDisplayStep] = useState(targetStep);

  useEffect(() => {
    if (instant) return;
    if (displayStep === targetStep) return;
    const diff = Math.abs(targetStep - displayStep);
    // Faster ticks for big jumps (e.g., 0 -> 16 takes ~0.95s), deliberate ticks for +1/+2 jumps
    const delayMs = diff > 6 ? 58 : diff > 2 ? 95 : 130;
    const timer = setTimeout(() => {
      setDisplayStep((cur) => (cur < targetStep ? cur + 1 : cur > targetStep ? cur - 1 : cur));
    }, delayMs);
    return () => clearTimeout(timer);
  }, [displayStep, targetStep, instant]);

  const [springScale] = useState(() => new Animated.Value(1));
  const [dropY] = useState(() => new Animated.Value(0));
  const [dropOpacity] = useState(() => new Animated.Value(0));
  const prevKeyRef = useRef(animateKey ?? 0);

  useEffect(() => {
    const next = animateKey ?? 0;
    if (next > prevKeyRef.current) {
      dropY.setValue(-16);
      dropOpacity.setValue(1);
      Animated.parallel([
        Animated.sequence([
          Animated.spring(springScale, {
            toValue: 1.07,
            tension: 310,
            friction: 10,
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.spring(springScale, {
            toValue: 1,
            tension: 210,
            friction: 14,
            useNativeDriver: Platform.OS !== 'web',
          }),
        ]),
        Animated.timing(dropY, {
          toValue: 14,
          duration: 420,
          easing: Easing.in(Easing.quad),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.sequence([
          Animated.delay(220),
          Animated.timing(dropOpacity, {
            toValue: 0,
            duration: 220,
            useNativeDriver: Platform.OS !== 'web',
          }),
        ]),
      ]).start();
    }
    prevKeyRef.current = next;
  }, [animateKey, springScale, dropY, dropOpacity]);

  const pot = POT_PALETTES[species.potTone];
  const s = instant ? targetStep : displayStep;
  const stem = species.stemColor;
  const leaf = species.leafPrimary;
  const leafHi = species.leafLight;
  const leafLo = species.leafShadow;
  const bloom = species.bloomColor;
  const bloomHi = species.bloomLight;

  const renderBotanicalGrowth = () => {
    // STEP 0: Truly EMPTY POT — nothing sprouted yet!
    if (s <= 0) return null;

    // ------------------------------------------------------------------
    // 1. CANOPY TREES: Japanese Maple, Cherry Blossom, Citrus Tree, Silver Olive
    // ------------------------------------------------------------------
    if (
      species.id === 'maple' ||
      species.id === 'sakura' ||
      species.id === 'citrus' ||
      species.id === 'olive'
    ) {
      const hasFruit = species.id === 'citrus' || species.id === 'olive';
      return (
        <G>
          {/* Step 1: Tiny seed shoot breaking soil */}
          {s >= 1 && s < 4 ? <Polygon points="50,66 53,72 50,74 47,72" fill={leafHi} /> : null}
          {/* Step 2: Tender sprout stem rises */}
          {s >= 2 && s < 4 ? (
            <Polygon points="48.8,73 51.2,73 50.8,59 49.2,59" fill={leaf} />
          ) : null}
          {/* Step 3: Twin seedling leaves */}
          {s === 3 ? (
            <G>
              <Polygon points="50,62 39,55 41,61 49,64" fill={leafHi} />
              <Polygon points="50,61 61,54 59,60 51,63" fill={leaf} />
            </G>
          ) : null}

          {/* Step 4+: Woody sapling trunk rising */}
          {s >= 4 ? (
            <G>
              <Polygon
                points={s >= 9 ? '46.5,74 53.5,74 52,36 48,36' : '47.5,74 52.5,74 51.5,50 48.5,50'}
                fill={stem}
              />
              <Polygon
                points={s >= 9 ? '50,74 53.5,74 52,36 50,36' : '50,74 52.5,74 51.5,50 50,50'}
                fill="rgba(0,0,0,0.18)"
              />
            </G>
          ) : null}
          {/* Step 5+: Lower left branch */}
          {s >= 5 ? <Polygon points="48.5,58 32,48 34,45 49,54" fill={stem} /> : null}
          {/* Step 6+: Lower right branch */}
          {s >= 6 ? <Polygon points="51.5,55 68,45 66,42 51,51" fill={stem} /> : null}
          {/* Step 7+: Left foliage cloud */}
          {s >= 7 ? (
            <G>
              <Polygon points="20,46 33,35 46,45 33,54" fill={leafHi} />
              <Polygon points="33,35 46,45 33,54" fill={leaf} />
              <Polygon points="20,46 33,54 27,54" fill={leafLo} />
            </G>
          ) : null}
          {/* Step 8+: Right foliage cloud */}
          {s >= 8 ? (
            <G>
              <Polygon points="54,44 67,33 80,43 67,52" fill={leaf} />
              <Polygon points="54,44 67,33 67,52" fill={leafHi} />
              <Polygon points="67,52 80,43 74,52" fill={leafLo} />
            </G>
          ) : null}
          {/* Step 9+: Upper forked boughs */}
          {s >= 9 ? (
            <G>
              <Polygon points="49,44 37,31 39,29 50,40" fill={stem} />
              <Polygon points="51,42 63,30 61,28 50,38" fill={stem} />
            </G>
          ) : null}
          {/* Step 10+: Central heart canopy */}
          {s >= 10 ? (
            <G>
              <Polygon points="35,38 50,24 65,38 50,47" fill={leafHi} />
              <Polygon points="50,24 65,38 50,47" fill={leaf} />
            </G>
          ) : null}
          {/* Step 11+: Upper-left canopy tier */}
          {s >= 11 ? (
            <G>
              <Polygon points="24,33 38,20 51,31 37,40" fill={leafHi} />
              <Polygon points="38,20 51,31 37,40" fill={leaf} />
            </G>
          ) : null}
          {/* Step 12+: Upper-right canopy tier */}
          {s >= 12 ? (
            <G>
              <Polygon points="49,31 62,19 76,32 62,40" fill={leaf} />
              <Polygon points="49,31 62,19 62,40" fill={leafHi} />
            </G>
          ) : null}
          {/* Step 13+: Crowning apex foliage */}
          {s >= 13 ? (
            <G>
              <Polygon points="37,22 50,10 63,22 50,30" fill={leafHi} />
              <Polygon points="50,10 63,22 50,30" fill={leaf} />
            </G>
          ) : null}
          {/* Step 14+: First fruits or blossoms in canopy */}
          {s >= 14 ? (
            <G>
              <Polygon points="33,40 37.5,44 33,48 28.5,44" fill={bloom} />
              <Polygon points="64,37 68.5,41 64,45 59.5,41" fill={bloomHi} />
              <Polygon points="50,23 54.5,27 50,31 45.5,27" fill={bloom} />
            </G>
          ) : null}
          {/* Step 15+: Rich secondary fruits / blossoms */}
          {s >= 15 ? (
            <G>
              <Polygon points="39,25 43,29 39,33 35,29" fill={bloomHi} />
              <Polygon points="59,24 63,28 59,32 55,28" fill={bloom} />
              <Polygon points="46,37 50,41 46,45 42,41" fill={hasFruit ? bloom : bloomHi} />
            </G>
          ) : null}
          {/* Step 16: Full-grown radiant tree with drifting petals / sunlit glints */}
          {s >= 16 ? (
            <G>
              <Polygon points="22,20 25,23 22,26 19,23" fill={bloomHi} />
              <Polygon points="78,24 81,27 78,30 75,27" fill={bloom} />
              <Polygon points="50,5 53,9 50,13 47,9" fill="#FCE09B" />
            </G>
          ) : null}
        </G>
      );
    }

    // ------------------------------------------------------------------
    // 2. VALLEY PINE (Conifer climbing whorl by whorl)
    // ------------------------------------------------------------------
    if (species.id === 'pine') {
      return (
        <G>
          {s >= 1 && s < 4 ? <Polygon points="50,65 53,73 47,73" fill={leafHi} /> : null}
          {s >= 2 && s < 4 ? <Polygon points="49,73 51,73 50.6,59 49.4,59" fill={leaf} /> : null}
          {s === 3 ? (
            <G>
              <Polygon points="50,60 40,67 50,68" fill={leafHi} />
              <Polygon points="50,60 60,67 50,68" fill={leaf} />
            </G>
          ) : null}

          {/* Step 4+: Woody pine trunk */}
          {s >= 4 ? <Polygon points="47.5,74 52.5,74 51.5,56 48.5,56" fill={stem} /> : null}
          {/* Step 5: Bottom whorl left wing */}
          {s >= 5 ? <Polygon points="50,46 25,65 50,68" fill={leafHi} /> : null}
          {/* Step 6: Bottom whorl right wing */}
          {s >= 6 ? <Polygon points="50,46 75,65 50,68" fill={leaf} /> : null}
          {/* Step 7: Lower shadow fold */}
          {s >= 7 ? <Polygon points="50,56 75,65 50,68" fill={leafLo} /> : null}
          {/* Step 8: Second evergreen whorl */}
          {s >= 8 ? (
            <G>
              <Polygon points="50,35 30,54 50,57" fill={leafHi} />
              <Polygon points="50,35 70,54 50,57" fill={leaf} />
            </G>
          ) : null}
          {/* Step 9: Deep shadow plane on second tier */}
          {s >= 9 ? <Polygon points="50,45 70,54 50,57" fill={leafLo} /> : null}
          {/* Step 10: Third evergreen whorl */}
          {s >= 10 ? (
            <G>
              <Polygon points="50,24 35,43 50,46" fill={leafHi} />
              <Polygon points="50,24 65,43 50,46" fill={leaf} />
            </G>
          ) : null}
          {/* Step 11: Fourth upper whorl */}
          {s >= 11 ? (
            <G>
              <Polygon points="50,15 40,33 50,36" fill={leafHi} />
              <Polygon points="50,15 60,33 50,36" fill={leaf} />
            </G>
          ) : null}
          {/* Step 12: Slender pine peak spire */}
          {s >= 12 ? (
            <G>
              <Polygon points="50,8 44,23 50,25" fill={leafHi} />
              <Polygon points="50,8 56,23 50,25" fill={leaf} />
            </G>
          ) : null}
          {/* Step 13+: Lower golden cones */}
          {s >= 13 ? (
            <G>
              <Polygon points="36,57 39.5,61 36,65 32.5,61" fill={bloom} />
              <Polygon points="63,56 66.5,60 63,64 59.5,60" fill={bloomHi} />
            </G>
          ) : null}
          {/* Step 14+: Upper golden cones */}
          {s >= 14 ? (
            <G>
              <Polygon points="42,42 45.5,46 42,50 38.5,46" fill={bloomHi} />
              <Polygon points="58,36 61.5,40 58,44 54.5,40" fill={bloom} />
            </G>
          ) : null}
          {/* Step 15+: Star-tip crown */}
          {s >= 15 ? <Polygon points="50,4 54,10 50,15 46,10" fill={bloomHi} /> : null}
          {/* Step 16: Radiant alpine sparkle */}
          {s >= 16 ? (
            <G>
              <Polygon points="24,38 27,41 24,44 21,41" fill={bloomHi} />
              <Polygon points="76,34 79,37 76,40 73,37" fill={bloom} />
            </G>
          ) : null}
        </G>
      );
    }

    // ------------------------------------------------------------------
    // 3. STONE BONSAI (Asymmetric sculpted trunk + layered cloud pads)
    // ------------------------------------------------------------------
    if (species.id === 'bonsai') {
      return (
        <G>
          {s >= 1 && s < 4 ? <Polygon points="50,66 53,73 47,73" fill={leafHi} /> : null}
          {s >= 2 && s < 4 ? <Polygon points="48,73 51,73 48,60 45,61" fill={stem} /> : null}
          {s === 3 ? <Polygon points="47,60 39,55 43,62 49,62" fill={leafHi} /> : null}

          {/* Step 4+: Sculpted curving bonsai base trunk */}
          {s >= 4 ? <Polygon points="46,74 54,74 50,55 43,58" fill={stem} /> : null}
          {/* Step 5+: Left cantilevered bonsai limb */}
          {s >= 5 ? <Polygon points="47,58 30,50 32,46 49,54" fill={stem} /> : null}
          {/* Step 6+: Left cloud pad */}
          {s >= 6 ? (
            <G>
              <Polygon points="17,49 30,38 43,48 30,54" fill={leafHi} />
              <Polygon points="30,38 43,48 30,54" fill={leaf} />
            </G>
          ) : null}
          {/* Step 7+: Upper S-sweep trunk */}
          {s >= 7 ? <Polygon points="44,58 50,55 58,39 52,37" fill={stem} /> : null}
          {/* Step 8+: Right limb */}
          {s >= 8 ? <Polygon points="54,46 72,41 71,37 53,42" fill={stem} /> : null}
          {/* Step 9+: Right cloud pad */}
          {s >= 9 ? (
            <G>
              <Polygon points="57,41 70,31 83,40 70,47" fill={leaf} />
              <Polygon points="57,41 70,31 70,47" fill={leafHi} />
            </G>
          ) : null}
          {/* Step 10+: Upper crest stem */}
          {s >= 10 ? <Polygon points="53,39 58,39 54,26 49,26" fill={stem} /> : null}
          {/* Step 11+: Central cloud pad */}
          {s >= 11 ? (
            <G>
              <Polygon points="37,33 52,21 67,33 52,41" fill={leafHi} />
              <Polygon points="52,21 67,33 52,41" fill={leaf} />
            </G>
          ) : null}
          {/* Step 12+: Deep lower foliage cushion */}
          {s >= 12 ? (
            <G>
              <Polygon points="22,52 36,46 43,53 30,56" fill={leafLo} />
              <Polygon points="60,44 74,40 80,45 68,48" fill={leafLo} />
            </G>
          ) : null}
          {/* Step 13+: Crowning apex cloud */}
          {s >= 13 ? (
            <G>
              <Polygon points="41,23 52,13 64,23 52,29" fill={leafHi} />
              <Polygon points="52,13 64,23 52,29" fill={leaf} />
            </G>
          ) : null}
          {/* Step 14+: First terracotta blossoms */}
          {s >= 14 ? (
            <G>
              <Polygon points="30,40 34,44 30,48 26,44" fill={bloom} />
              <Polygon points="52,23 56,27 52,31 48,27" fill={bloomHi} />
            </G>
          ) : null}
          {/* Step 15+: Full blossom pads */}
          {s >= 15 ? (
            <G>
              <Polygon points="70,33 74,37 70,41 66,37" fill={bloom} />
              <Polygon points="44,18 48,22 44,26 40,22" fill={bloomHi} />
            </G>
          ) : null}
          {/* Step 16: Full radiant Stone Bonsai */}
          {s >= 16 ? (
            <G>
              <Polygon points="52,8 55,12 52,16 49,12" fill="#FCE09B" />
              <Polygon points="20,30 23,33 20,36 17,33" fill={bloomHi} />
            </G>
          ) : null}
        </G>
      );
    }

    // ------------------------------------------------------------------
    // 4. TALL RADIANT FLOWERS: Sunflower, Crimson Tulip, Golden Marigold
    // ------------------------------------------------------------------
    if (species.id === 'sunflower' || species.id === 'tulip' || species.id === 'marigold') {
      const stemTop = s >= 8 ? 32 : s >= 5 ? 46 : s >= 2 ? 59 : 66;
      return (
        <G>
          {/* Step 1: Tiny green shoot tip */}
          {s >= 1 ? <Polygon points="48.5,73 51.5,73 51,66 49,66" fill={leafHi} /> : null}
          {/* Step 2+: Rising stalk */}
          {s >= 2 ? (
            <Polygon points={`48.3,73 51.7,73 51.2,${stemTop} 48.8,${stemTop}`} fill={stem} />
          ) : null}
          {/* Step 3+: First basal leaf left */}
          {s >= 3 ? (
            <G>
              <Polygon points="49,66 32,57 36,66 49,69" fill={leafHi} />
              <Polygon points="49,66 36,66 49,69" fill={leaf} />
            </G>
          ) : null}
          {/* Step 4+: Second basal leaf right */}
          {s >= 4 ? (
            <G>
              <Polygon points="51,65 68,56 64,65 51,68" fill={leaf} />
              <Polygon points="51,65 68,56 60,61" fill={leafHi} />
            </G>
          ) : null}
          {/* Step 6+: Mid-left broad leaf */}
          {s >= 6 ? (
            <G>
              <Polygon points="49,54 27,42 33,54 49,58" fill={leafHi} />
              <Polygon points="49,54 33,54 49,58" fill={leaf} />
            </G>
          ) : null}
          {/* Step 7+: Mid-right broad leaf */}
          {s >= 7 ? (
            <G>
              <Polygon points="51,52 73,40 67,52 51,56" fill={leaf} />
              <Polygon points="51,52 73,40 62,47" fill={leafHi} />
            </G>
          ) : null}
          {/* Step 9+: Upper leaves / side flower stems */}
          {s >= 9 ? (
            <G>
              <Polygon points="49,44 35,34 38,42 49,47" fill={leafLo} />
              <Polygon points="51,43 65,33 62,41 51,46" fill={leaf} />
            </G>
          ) : null}
          {/* Step 10+: Calyx green bud at crown */}
          {s >= 10 ? <Polygon points="50,24 56,33 50,38 44,33" fill={leafHi} /> : null}

          {/* Steps 11..16: Species-distinct blooming geometry */}
          {species.id === 'sunflower' ? (
            <G>
              {s >= 11 ? <Polygon points="50,14 55,27 45,27" fill={bloom} /> : null}
              {s >= 12 ? (
                <G>
                  <Polygon points="50,38 55,27 45,27" fill={bloom} />
                  <Polygon points="35,27 50,22 50,32" fill={bloomHi} />
                  <Polygon points="65,27 50,22 50,32" fill={bloom} />
                </G>
              ) : null}
              {s >= 13 ? (
                <G>
                  <Polygon points="38,16 49,25 43,31" fill={bloomHi} />
                  <Polygon points="62,16 51,25 57,31" fill={bloom} />
                  <Polygon points="38,38 49,29 43,23" fill={bloom} />
                  <Polygon points="62,38 51,29 57,23" fill={bloomHi} />
                </G>
              ) : null}
              {s >= 14 ? (
                <G>
                  {/* Dark rich sunflower seed disc */}
                  <Polygon points="50,19 58,27 50,35 42,27" fill="#593A22" />
                  <Polygon points="50,19 54,27 50,35 46,27" fill="#785032" />
                </G>
              ) : null}
              {s >= 15 ? (
                <G>
                  {/* Outer grand golden ray crown */}
                  <Polygon points="50,9 54,19 46,19" fill={bloomHi} />
                  <Polygon points="31,27 41,23 41,31" fill={bloomHi} />
                  <Polygon points="69,27 59,23 59,31" fill={bloom} />
                </G>
              ) : null}
              {s >= 16 ? (
                <G>
                  <Polygon points="24,18 27,21 24,24 21,21" fill={bloomHi} />
                  <Polygon points="76,18 79,21 76,24 73,21" fill={bloomHi} />
                </G>
              ) : null}
            </G>
          ) : species.id === 'tulip' ? (
            <G>
              {/* Sculpted ruby tulip goblet opening petal by petal */}
              {s >= 11 ? <Polygon points="50,16 55,34 45,34" fill={bloom} /> : null}
              {s >= 12 ? <Polygon points="40,18 49,35 42,35" fill={bloomHi} /> : null}
              {s >= 13 ? <Polygon points="60,18 58,35 51,35" fill={bloom} /> : null}
              {s >= 14 ? (
                <G>
                  <Polygon points="50,12 58,29 50,36 42,29" fill={bloomHi} />
                  <Polygon points="50,12 58,29 50,36" fill={bloom} />
                </G>
              ) : null}
              {s >= 15 ? (
                <G>
                  <Polygon points="36,22 46,35 39,35" fill={bloom} />
                  <Polygon points="64,22 61,35 54,35" fill={bloomHi} />
                </G>
              ) : null}
              {s >= 16 ? (
                <G>
                  <Polygon points="50,6 53,10 50,14 47,10" fill="#FCE09B" />
                  <Polygon points="30,17 33,20 30,23 27,20" fill={bloomHi} />
                </G>
              ) : null}
            </G>
          ) : (
            /* Golden Marigold: layered pom-pom + twin side blooms */
            <G>
              {s >= 11 ? <Polygon points="50,21 57,28 50,35 43,28" fill={bloom} /> : null}
              {s >= 12 ? <Polygon points="50,16 61,27 50,38 39,27" fill={bloom} /> : null}
              {s >= 13 ? <Polygon points="50,16 56,27 50,38 44,27" fill={bloomHi} /> : null}
              {s >= 14 ? (
                <G>
                  <Polygon points="33,31 40,38 33,45 26,38" fill={bloomHi} />
                  <Polygon points="33,31 40,38 33,45" fill={bloom} />
                </G>
              ) : null}
              {s >= 15 ? (
                <G>
                  <Polygon points="67,30 74,37 67,44 60,37" fill={bloom} />
                  <Polygon points="67,30 67,44 60,37" fill={bloomHi} />
                </G>
              ) : null}
              {s >= 16 ? (
                <G>
                  <Polygon points="50,10 54,15 50,20 46,15" fill={bloomHi} />
                  <Polygon points="22,26 25,29 22,32 19,29" fill={bloomHi} />
                  <Polygon points="78,25 81,28 78,31 75,28" fill={bloom} />
                </G>
              ) : null}
            </G>
          )}
        </G>
      );
    }

    // ------------------------------------------------------------------
    // 5. DEW LOTUS (Lily pads spreading -> stalk -> lotus petals opening)
    // ------------------------------------------------------------------
    if (species.id === 'lotus') {
      return (
        <G>
          {s >= 1 ? <Polygon points="50,66 53,73 47,73" fill={leafHi} /> : null}
          {s >= 2 ? <Polygon points="50,70 38,63 44,71" fill={leafHi} /> : null}
          {s >= 3 ? <Polygon points="50,71 21,59 34,71" fill={leaf} /> : null}
          {s >= 4 ? <Polygon points="50,71 79,59 66,71" fill={leafLo} /> : null}
          {s >= 5 ? <Polygon points="50,70 28,48 44,64" fill={leafHi} /> : null}
          {s >= 6 ? <Polygon points="50,70 72,48 56,64" fill={leaf} /> : null}
          {s >= 7 ? <Polygon points="48.5,69 51.5,69 51,43 49,43" fill={stem} /> : null}
          {s >= 8 ? <Polygon points="50,34 55,46 50,50 45,46" fill={bloom} /> : null}
          {s >= 9 ? <Polygon points="50,48 27,34 38,50" fill={bloom} /> : null}
          {s >= 10 ? <Polygon points="50,48 73,34 62,50" fill={bloom} /> : null}
          {s >= 11 ? <Polygon points="50,26 36,46 49,49" fill={bloomHi} /> : null}
          {s >= 12 ? <Polygon points="50,26 64,46 51,49" fill={bloom} /> : null}
          {s >= 13 ? <Polygon points="50,17 57,38 50,47 43,38" fill={bloomHi} /> : null}
          {s >= 14 ? <Polygon points="50,24 55,34 50,41 45,34" fill="#FCE09B" /> : null}
          {s >= 15 ? (
            <G>
              <Polygon points="28,46 33,38 38,46 33,50" fill={bloomHi} />
              <Polygon points="72,46 67,38 62,46 67,50" fill={bloom} />
            </G>
          ) : null}
          {s >= 16 ? (
            <G>
              <Polygon points="50,9 53,13 50,17 47,13" fill="#7CE0F4" />
              <Polygon points="22,30 25,33 22,36 19,33" fill={bloomHi} />
              <Polygon points="78,30 81,33 78,36 75,33" fill="#FCE09B" />
            </G>
          ) : null}
        </G>
      );
    }

    // ------------------------------------------------------------------
    // 6. SPIRE & ARCHING FLOWERS: Moon Orchid & Starlight Lavender
    // ------------------------------------------------------------------
    if (species.id === 'orchid' || species.id === 'lavender') {
      const isOrchid = species.id === 'orchid';
      return (
        <G>
          {s >= 1 ? <Polygon points="50,65 53,73 47,73" fill={leafHi} /> : null}
          {s >= 2 ? <Polygon points="49,71 29,57 36,69 49,72" fill={leafHi} /> : null}
          {s >= 3 ? <Polygon points="51,71 71,57 64,69 51,72" fill={leaf} /> : null}
          {s >= 4 ? (
            <G>
              <Polygon points="49,70 37,51 44,65" fill={leaf} />
              <Polygon points="51,70 63,51 56,65" fill={leafLo} />
            </G>
          ) : null}

          {isOrchid ? (
            /* Moon Orchid: graceful arching spike + cascading moth blooms */
            <G>
              {s >= 5 ? <Polygon points="48.5,72 51.5,72 47,42 44,43" fill={stem} /> : null}
              {s >= 6 ? <Polygon points="44,43 47,42 54,23 51,22" fill={stem} /> : null}
              {s >= 7 ? <Polygon points="51,22 54,23 68,26 67,29" fill={stem} /> : null}
              {s >= 8 ? <Polygon points="46,45 52,41 56,47 50,51" fill={bloom} /> : null}
              {s >= 9 ? <Polygon points="46,35 53,30 58,36 51,41" fill={bloomHi} /> : null}
              {s >= 10 ? <Polygon points="51,24 58,19 63,25 56,30" fill={bloom} /> : null}
              {s >= 11 ? (
                <G>
                  <Polygon points="46,45 38,40 41,49 48,48" fill={bloomHi} />
                  <Polygon points="46,35 37,30 40,39 48,38" fill={bloom} />
                </G>
              ) : null}
              {s >= 12 ? (
                <G>
                  <Polygon points="64,27 72,22 76,30 68,34" fill={bloomHi} />
                  <Polygon points="68,34 76,30 73,39 66,37" fill={bloom} />
                </G>
              ) : null}
              {s >= 13 ? <Polygon points="66,39 74,36 77,44 69,46" fill={bloom} /> : null}
              {s >= 14 ? (
                <G>
                  <Polygon points="45,22 51,14 57,22 51,27" fill={bloomHi} />
                </G>
              ) : null}
              {s >= 15 ? (
                <G>
                  <Polygon points="51,33 54,36 51,39 48,36" fill="#FCE09B" />
                  <Polygon points="69,28 72,31 69,34 66,31" fill="#FCE09B" />
                </G>
              ) : null}
              {s >= 16 ? (
                <G>
                  <Polygon points="30,22 33,25 30,28 27,25" fill={bloomHi} />
                  <Polygon points="80,20 83,23 80,26 77,23" fill="#FCE09B" />
                </G>
              ) : null}
            </G>
          ) : (
            /* Starlight Lavender: 3 fragrant violet floret spires climbing step by step */
            <G>
              {s >= 5 ? <Polygon points="49,71 51,71 50.8,24 49.2,24" fill={stem} /> : null}
              {s >= 6 ? <Polygon points="47,71 49,71 36,34 34,35" fill={stem} /> : null}
              {s >= 7 ? <Polygon points="51,71 53,71 66,34 64,33" fill={stem} /> : null}
              {s >= 8 ? <Polygon points="50,42 56,47 50,52 44,47" fill={bloom} /> : null}
              {s >= 9 ? <Polygon points="50,33 56,38 50,43 44,38" fill={bloomHi} /> : null}
              {s >= 10 ? <Polygon points="50,24 55,29 50,34 45,29" fill={bloom} /> : null}
              {s >= 11 ? <Polygon points="50,15 54,20 50,25 46,20" fill={bloomHi} /> : null}
              {s >= 12 ? (
                <G>
                  <Polygon points="37,40 42,45 37,50 32,45" fill={bloomHi} />
                  <Polygon points="35,31 40,36 35,41 30,36" fill={bloom} />
                </G>
              ) : null}
              {s >= 13 ? (
                <G>
                  <Polygon points="63,40 68,45 63,50 58,45" fill={bloom} />
                  <Polygon points="65,31 70,36 65,41 60,36" fill={bloomHi} />
                </G>
              ) : null}
              {s >= 14 ? (
                <G>
                  <Polygon points="34,23 38,28 34,32 30,28" fill={bloomHi} />
                  <Polygon points="66,23 70,28 66,32 62,28" fill={bloom} />
                </G>
              ) : null}
              {s >= 15 ? <Polygon points="50,9 53.5,14 50,18 46.5,14" fill="#FCE09B" /> : null}
              {s >= 16 ? (
                <G>
                  <Polygon points="24,25 27,28 24,31 21,28" fill={bloomHi} />
                  <Polygon points="76,25 79,28 76,31 73,28" fill={bloomHi} />
                </G>
              ) : null}
            </G>
          )}
        </G>
      );
    }

    // ------------------------------------------------------------------
    // 7. TROPICAL & FROND FOLIAGE: Folded Monstera & Emerald Fern
    // ------------------------------------------------------------------
    if (species.id === 'monstera' || species.id === 'fern') {
      const isFern = species.id === 'fern';
      return (
        <G>
          {s >= 1 ? <Polygon points="50,65 53,73 47,73" fill={leafHi} /> : null}
          {s >= 2 ? <Polygon points="48.5,73 51,73 47,56 44.5,57" fill={stem} /> : null}
          {s >= 3 ? (
            <G>
              <Polygon points="46,59 31,51 35,61 47,64" fill={leafHi} />
              <Polygon points="46,59 35,61 47,64" fill={leaf} />
            </G>
          ) : null}
          {s >= 4 ? (
            <G>
              <Polygon points="51,73 53.5,73 57,55 54.5,54" fill={stem} />
              <Polygon points="55,58 70,50 66,60 54,63" fill={leaf} />
            </G>
          ) : null}
          {s >= 5 ? <Polygon points="48,73 50.5,73 43,43 40.5,44" fill={stem} /> : null}
          {s >= 6 ? (
            <G>
              <Polygon points="42,47 20,36 25,52 43,57" fill={leafHi} />
              <Polygon points="42,47 25,52 43,57" fill={leaf} />
            </G>
          ) : null}
          {s >= 7 ? (
            <G>
              <Polygon points="50,73 52.5,73 60,42 57.5,41" fill={stem} />
              <Polygon points="58,45 80,34 75,50 57,55" fill={leaf} />
              <Polygon points="58,45 80,34 67,43" fill={leafHi} />
            </G>
          ) : null}
          {s >= 8 ? <Polygon points="49,73 51,73 51,27 49,27" fill={stem} /> : null}
          {s >= 9 ? (
            <G>
              <Polygon points="50,24 38,42 50,48" fill={leafHi} />
              <Polygon points="50,24 62,42 50,48" fill={leaf} />
            </G>
          ) : null}
          {s >= 10 ? <Polygon points="38,54 16,47 22,58 39,60" fill={leafLo} /> : null}
          {s >= 11 ? <Polygon points="62,54 84,47 78,58 61,60" fill={leafLo} /> : null}
          {s >= 12 ? (
            <G>
              <Polygon points="46,35 26,21 31,35 45,40" fill={leafHi} />
              <Polygon points="46,35 31,35 45,40" fill={leaf} />
            </G>
          ) : null}
          {s >= 13 ? (
            <G>
              <Polygon points="54,35 74,21 69,35 55,40" fill={leaf} />
              <Polygon points="54,35 74,21 62,29" fill={leafHi} />
            </G>
          ) : null}
          {s >= 14 ? (
            <G>
              <Polygon points="50,11 40,28 50,35" fill={leafHi} />
              <Polygon points="50,11 60,28 50,35" fill={leaf} />
            </G>
          ) : null}
          {s >= 15 ? (
            isFern ? (
              <G>
                <Polygon points="28,26 33,22 36,28 31,31" fill={bloomHi} />
                <Polygon points="72,26 67,22 64,28 69,31" fill={bloom} />
              </G>
            ) : (
              <G>
                <Polygon points="40,42 45,36 50,42 45,47" fill={bloom} />
                <Polygon points="58,40 64,34 69,40 64,45" fill={bloomHi} />
              </G>
            )
          ) : null}
          {s >= 16 ? (
            <G>
              <Polygon points="50,5 54,10 50,15 46,10" fill={bloomHi} />
              <Polygon points="20,25 23,28 20,31 17,28" fill="#7CE0F4" />
            </G>
          ) : null}
        </G>
      );
    }

    // ------------------------------------------------------------------
    // 8. DESERT SCULPTURES: Desert Saguaro & Canyon Agave
    // ------------------------------------------------------------------
    if (species.id === 'cactus') {
      const colTop = s >= 12 ? 19 : s >= 9 ? 28 : s >= 6 ? 38 : s >= 3 ? 51 : 60;
      return (
        <G>
          {/* Step 1: Tiny barrel bud */}
          {s >= 1 ? (
            <G>
              <Polygon points={`43,74 50,${colTop} 50,74`} fill={leafHi} />
              <Polygon points={`57,74 50,${colTop} 50,74`} fill={leaf} />
            </G>
          ) : null}
          {/* Step 2+: Rounded faceted barrel sides */}
          {s >= 2 ? (
            <G>
              <Polygon points={`43,74 43,${colTop + 6} 50,${colTop} 50,74`} fill={leafHi} />
              <Polygon points={`57,74 57,${colTop + 6} 50,${colTop} 50,74`} fill={leaf} />
            </G>
          ) : null}
          {/* Step 5+: Deep architectural rib facet */}
          {s >= 5 ? (
            <Polygon points={`53,74 57,74 57,${colTop + 6} 53,${colTop + 4}`} fill={leafLo} />
          ) : null}
          {/* Step 7: Left arm elbow */}
          {s >= 7 ? <Polygon points="43,53 31,53 31,47 43,47" fill={leaf} /> : null}
          {/* Step 8+: Left arm rising */}
          {s >= 8 ? (
            <G>
              <Polygon
                points={`31,53 31,${s >= 12 ? 32 : 39} 35,${s >= 12 ? 29 : 36} 35,53`}
                fill={leafHi}
              />
              <Polygon
                points={`35,53 35,${s >= 12 ? 29 : 36} 39,${s >= 12 ? 32 : 39} 39,53`}
                fill={leaf}
              />
            </G>
          ) : null}
          {/* Step 10: Right arm elbow */}
          {s >= 10 ? <Polygon points="57,46 69,46 69,40 57,40" fill={leafLo} /> : null}
          {/* Step 11+: Right arm rising */}
          {s >= 11 ? (
            <G>
              <Polygon
                points={`61,46 61,${s >= 12 ? 28 : 34} 65,${s >= 12 ? 25 : 31} 65,46`}
                fill={leafHi}
              />
              <Polygon
                points={`65,46 65,${s >= 12 ? 25 : 31} 69,${s >= 12 ? 28 : 34} 69,46`}
                fill={leaf}
              />
            </G>
          ) : null}
          {/* Step 13+: Center crown desert flower */}
          {s >= 13 ? (
            <G>
              <Polygon points="50,10 56,17 50,22 44,17" fill={bloom} />
              <Polygon points="50,10 50,22 44,17" fill={bloomHi} />
            </G>
          ) : null}
          {/* Step 14+: Left arm flower */}
          {s >= 14 ? <Polygon points="35,23 39,28 35,32 31,28" fill={bloomHi} /> : null}
          {/* Step 15+: Right arm flower */}
          {s >= 15 ? <Polygon points="65,19 69,24 65,28 61,24" fill={bloom} /> : null}
          {/* Step 16: Golden desert sun-sparkle */}
          {s >= 16 ? (
            <G>
              <Polygon points="50,4 53,8 50,11 47,8" fill="#FCE09B" />
              <Polygon points="24,25 27,28 24,31 21,28" fill={bloomHi} />
            </G>
          ) : null}
        </G>
      );
    }

    // Canyon Agave (Rosette fanning blade by blade + tall bloom spire)
    return (
      <G>
        {s >= 1 ? <Polygon points="50,62 53,73 47,73" fill={leafHi} /> : null}
        {s >= 2 ? <Polygon points="50,54 55,73 45,73" fill={leaf} /> : null}
        {s >= 3 ? <Polygon points="50,72 34,54 44,72" fill={leafHi} /> : null}
        {s >= 4 ? <Polygon points="50,72 66,54 56,72" fill={leaf} /> : null}
        {s >= 5 ? <Polygon points="50,72 26,48 39,71" fill={leafLo} /> : null}
        {s >= 6 ? <Polygon points="50,72 74,48 61,71" fill={leaf} /> : null}
        {s >= 7 ? <Polygon points="50,72 20,56 36,72" fill={leafLo} /> : null}
        {s >= 8 ? <Polygon points="50,72 80,56 64,72" fill={leafLo} /> : null}
        {s >= 9 ? (
          <G>
            <Polygon points="50,36 42,70 50,72" fill={leafHi} />
            <Polygon points="50,36 58,70 50,72" fill={leaf} />
          </G>
        ) : null}
        {s >= 10 ? (
          <G>
            <Polygon points="50,71 32,39 45,65" fill={leafHi} />
            <Polygon points="50,71 68,39 55,65" fill={leaf} />
          </G>
        ) : null}
        {s >= 11 ? <Polygon points="48.5,58 51.5,58 51,26 49,26" fill={stem} /> : null}
        {s >= 12 ? <Polygon points="49,38 51,38 50.8,17 49.2,17" fill={bloom} /> : null}
        {s >= 13 ? (
          <G>
            <Polygon points="50,24 56,30 50,35 44,30" fill={bloom} />
            <Polygon points="50,24 50,35 44,30" fill={bloomHi} />
          </G>
        ) : null}
        {s >= 14 ? (
          <G>
            <Polygon points="38,32 43,36 38,40 33,36" fill={bloomHi} />
            <Polygon points="62,32 67,36 62,40 57,36" fill={bloom} />
          </G>
        ) : null}
        {s >= 15 ? (
          <G>
            <Polygon points="50,12 56,19 50,25 44,19" fill={bloomHi} />
            <Polygon points="50,12 56,19 50,25" fill={bloom} />
          </G>
        ) : null}
        {s >= 16 ? (
          <G>
            <Polygon points="50,5 53,9 50,13 47,9" fill="#FCE09B" />
            <Polygon points="28,28 31,31 28,34 25,31" fill={bloomHi} />
            <Polygon points="72,28 75,31 72,34 69,31" fill={bloom} />
          </G>
        ) : null}
      </G>
    );
  };

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Animated watering droplet */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 6,
          zIndex: 4,
          opacity: dropOpacity,
          transform: [{ translateY: dropY }],
        }}
      >
        <Svg width={18} height={22} viewBox="0 0 18 22">
          <Polygon points="9,1 16,13 9,21 2,13" fill="#3CC2DF" />
          <Polygon points="9,1 9,21 2,13" fill="#7CE0F4" />
        </Svg>
      </Animated.View>

      <Animated.View style={{ transform: [{ scale: springScale }] }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          {/* Radiant diamond aura ONLY when fully grown (step 16) */}
          {s >= MAX_GROWTH_STEPS ? (
            <Polygon points="50,4 86,38 50,72 14,38" fill={bloomHi} opacity={0.22} />
          ) : null}

          {/* Sequential 0..16 Botanical Growth */}
          {renderBotanicalGrowth()}

          {/* Soft ground contact shadow */}
          <Polygon points="26,95 74,95 80,98 20,98" fill="rgba(20, 18, 28, 0.14)" />

          {/* Faceted Soil Mound (darkens slightly when watered!) */}
          <Polygon points="28,73 50,68 72,73 66,76 34,76" fill={s > 0 ? '#4D382A' : '#7D6654'} />
          <Polygon points="50,68 72,73 66,76 50,75" fill={s > 0 ? '#3C2A1F' : '#665242'} />

          {/* Monument-Valley Faceted Planter Pot */}
          <Polygon points="23,71 77,71 75,76 25,76" fill={pot.rim} />
          <Polygon points="50,71 77,71 75,76 50,76" fill={pot.mid} />
          <Polygon points="26,76 42,76 44,95 33,95" fill={pot.light} />
          <Polygon points="42,76 60,76 58,95 44,95" fill={pot.mid} />
          <Polygon points="60,76 74,76 67,95 58,95" fill={pot.dark} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Avocation-inspired faceted Dew Carafe that fills drop-by-drop from real habit check-ins today.
 */
function AvocationDewCarafe({
  dropsCollected,
  dropsGoal,
  ratio,
  pulseKey,
}: {
  dropsCollected: number;
  dropsGoal: number;
  ratio: number;
  pulseKey: number;
}) {
  const { palette } = useWorldTheme();
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(1, ratio));
  const liquidTop = 104 - clamped * 76;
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
          tension: 220,
          friction: 14,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
    prevKey.current = pulseKey;
  }, [pulseKey, pulse]);

  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Animated.View style={{ transform: [{ scale: pulse }] }}>
        <Svg width={86} height={116} viewBox="0 0 86 116">
          <Defs>
            <ClipPath id={`dewCarafe-${uid}`}>
              <Polygon points="31,14 55,14 57,28 70,50 66,102 52,108 34,108 20,102 16,50 29,28" />
            </ClipPath>
          </Defs>

          <Polygon
            points="31,14 55,14 57,28 70,50 66,102 52,108 34,108 20,102 16,50 29,28"
            fill={palette.isDark ? 'rgba(30,44,62,0.72)' : 'rgba(255,255,255,0.72)'}
            stroke={palette.isDark ? 'rgba(130,198,218,0.45)' : 'rgba(31,150,181,0.38)'}
            strokeWidth={2}
          />
          <Polygon
            points="31,14 40,14 34,108 20,102 16,50 29,28"
            fill={palette.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.46)'}
          />
          <Polygon
            points="49,14 55,14 57,28 70,50 66,102 52,108"
            fill={palette.isDark ? 'rgba(0,0,0,0.22)' : 'rgba(20,70,88,0.06)'}
          />

          {clamped > 0 ? (
            <>
              <Polygon
                clipPath={`url(#dewCarafe-${uid})`}
                points={`0,${liquidTop} 30,${liquidTop - 3} 56,${liquidTop + 3} 86,${liquidTop - 2} 86,118 0,118`}
                fill={clamped >= 1 ? '#29B28B' : '#26A2BD'}
              />
              <Polygon
                clipPath={`url(#dewCarafe-${uid})`}
                points={`0,${liquidTop} 30,${liquidTop - 3} 36,114 0,114`}
                fill={clamped >= 1 ? '#4DD4AA' : '#55C8E0'}
              />
              <Polygon
                clipPath={`url(#dewCarafe-${uid})`}
                points={`54,${liquidTop + 2} 86,${liquidTop - 2} 86,114 52,114`}
                fill={clamped >= 1 ? '#1C8566' : '#187B94'}
              />
              <Polygon
                clipPath={`url(#dewCarafe-${uid})`}
                points={`16,${liquidTop} 43,${liquidTop - 4} 70,${liquidTop} 43,${liquidTop + 3}`}
                fill="rgba(255,255,255,0.34)"
              />
            </>
          ) : null}

          <Polygon points="29,8 57,8 55,15 31,15" fill="#D9835E" />
          <Polygon points="43,8 57,8 55,15 43,15" fill="#B5603E" />

          {clamped >= 1 ? <Polygon points="43,36 48,44 43,51 38,44" fill="#FCE09B" /> : null}
        </Svg>
      </Animated.View>
      <View style={{ alignItems: 'center' }}>
        <Text
          style={{ fontFamily: MONO_FONT, fontWeight: '800', fontSize: 13, color: palette.ink }}
        >
          {dropsCollected}/{dropsGoal}
        </Text>
        <Text
          style={{
            fontFamily: SANS_FONT,
            fontWeight: '700',
            fontSize: 10,
            color: palette.inkMuted,
            letterSpacing: 0.6,
          }}
        >
          DEW DROPS
        </Text>
      </View>
    </View>
  );
}

const SKY_GRADIENTS: Record<
  ConservatorySkyPhase,
  { light: [string, string]; dark: [string, string]; beamOpacity: number }
> = {
  mist: { light: ['#EEF3EE', '#E4ECE5'], dark: ['#141D1B', '#1B2825'], beamOpacity: 0.06 },
  dawn: { light: ['#F4EFE4', '#E8F0E7'], dark: ['#162121', '#1E2E2B'], beamOpacity: 0.14 },
  sunlit: { light: ['#FBF3E1', '#E4F2E8'], dark: ['#192824', '#233A31'], beamOpacity: 0.22 },
  golden: { light: ['#FDF0D5', '#E5F4E4'], dark: ['#1E2F26', '#2B4234'], beamOpacity: 0.3 },
  radiant: { light: ['#FEF2CC', '#DCF4E3'], dark: ['#21362B', '#2F4D3A'], beamOpacity: 0.42 },
};

const CATEGORY_TABS: { id: 'all' | PlantCategory; label: string }[] = [
  { id: 'all', label: 'All (16)' },
  { id: 'tree', label: 'Trees' },
  { id: 'flower', label: 'Flowers' },
  { id: 'foliage', label: 'Plants & Desert' },
];

export function LivingHabitConservatory({
  conservatory,
  selectedHabitId,
  onSelectHabit,
  onWaterHabit,
  onUndoHabit,
  onChangeSpecies,
  onPlantFirst,
  onLoadStarters,
  waterPulseKey,
  plantPulseMap,
}: {
  conservatory: ConservatoryState;
  selectedHabitId: string | null;
  onSelectHabit: (habitId: string) => void;
  onWaterHabit: (plant: HabitPlantState) => void;
  onUndoHabit: (plant: HabitPlantState) => void;
  onChangeSpecies: (habitId: string, species: PlantSpeciesId) => void;
  onPlantFirst: () => void;
  onLoadStarters: () => void;
  waterPulseKey: number;
  plantPulseMap: Record<string, number>;
}) {
  const { palette } = useWorldTheme();
  const { playSound } = useRebootFX();
  const { width } = useWindowDimensions();
  const uid = useId().replace(/:/g, '');
  const isWide = width >= 820;
  const isCompact = width < 560;

  const [speciesPickerOpen, setSpeciesPickerOpen] = useState(false);
  const [speciesCat, setSpeciesCat] = useState<'all' | PlantCategory>('all');

  const selectedPlant =
    conservatory.plants.find((p) => p.habit.id === selectedHabitId) ??
    conservatory.plants[0] ??
    null;

  const visibleSpecies = useMemo(
    () =>
      speciesCat === 'all'
        ? PLANT_SPECIES_LIST
        : PLANT_SPECIES_LIST.filter((s) => s.category === speciesCat),
    [speciesCat],
  );

  const skyCfg = SKY_GRADIENTS[conservatory.skyPhase];
  const [skyTop, skyBottom] = palette.isDark ? skyCfg.dark : skyCfg.light;

  return (
    <TactileCard
      variant="hero"
      style={{
        overflow: 'hidden',
        backgroundColor: palette.isDark ? '#14201B' : '#FBF8F1',
      }}
    >
      {/* DYNAMIC LOW-POLY GREENHOUSE STAGE (Preserving the serene sunlit conservatory backdrop!) */}
      <View
        style={{
          position: 'relative',
          overflow: 'hidden',
          paddingHorizontal: isCompact ? 14 : 24,
          paddingTop: isCompact ? 18 : 22,
          paddingBottom: 16,
          backgroundColor: skyBottom,
        }}
      >
        <View style={{ position: 'absolute', inset: 0 }} pointerEvents="none">
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 800 280"
            preserveAspectRatio="xMidYMid slice"
          >
            <Defs>
              <SvgGradient id={`consSky-${uid}`} x1="0" y1="0" x2="0.2" y2="1">
                <Stop offset="0%" stopColor={skyTop} />
                <Stop offset="100%" stopColor={skyBottom} />
              </SvgGradient>
            </Defs>
            <Rect x="0" y="0" width="800" height="280" fill={`url(#consSky-${uid})`} />

            <Path
              d="M 110 280 L 110 115 A 145 105 0 0 1 400 115 L 400 280 Z"
              fill={palette.isDark ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.45)'}
            />
            <Path
              d="M 430 280 L 430 135 A 115 88 0 0 1 660 135 L 660 280 Z"
              fill={palette.isDark ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.32)'}
            />

            <Polygon
              points="180,0 320,0 210,280 70,280"
              fill={palette.isDark ? '#F5C45E' : '#FFE8A3'}
              opacity={skyCfg.beamOpacity}
            />
            <Polygon
              points="410,0 530,0 420,280 300,280"
              fill={palette.isDark ? '#66D49B' : '#FFF3C4'}
              opacity={skyCfg.beamOpacity * 0.8}
            />

            <Polygon
              points="0,226 800,226 800,280 0,280"
              fill={palette.isDark ? '#1B2923' : '#EFE7D8'}
            />
            <Polygon
              points="0,226 800,226 800,234 0,234"
              fill={palette.isDark ? 'rgba(255,255,255,0.06)' : '#FAF5EB'}
            />
          </Svg>
        </View>

        {/* Top status row */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 8,
          }}
        >
          <View style={{ flex: 1, minWidth: 210 }}>
            <Text
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: '800',
                fontSize: isCompact ? 20 : 23,
                color: palette.ink,
                letterSpacing: -0.5,
              }}
            >
              {conservatory.headline}
            </Text>
            <Text
              style={{
                fontFamily: SERIF_FONT,
                fontStyle: 'italic',
                fontSize: 13.5,
                color: palette.inkSoft,
                marginTop: 2,
              }}
            >
              {conservatory.subline}
            </Text>
          </View>
        </View>

        {/* MAIN INTERACTIVE BENCH: POTTED PLANT SHELF + AVOCATION DEW CARAFE */}
        {conservatory.plants.length === 0 ? (
          <View
            style={{ paddingVertical: 22, paddingHorizontal: 16, alignItems: 'center', gap: 14 }}
          >
            <LowPolyPlantSpecimen
              species={PLANT_SPECIES_LIST[0]}
              growthStep={0}
              size={108}
              instant
            />
            <View
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}
            >
              <TactileButton
                label="Plant First Habit"
                icon="leaf"
                tone="green"
                size="sm"
                onPress={onPlantFirst}
              />
              <TactileButton
                label="Load Starter Pack"
                icon="sparkles"
                tone="surface"
                size="sm"
                onPress={onLoadStarters}
              />
            </View>
          </View>
        ) : (
          <View
            style={{
              flexDirection: isWide ? 'row' : 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              paddingTop: 6,
            }}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                flexGrow: 1,
                alignItems: 'flex-end',
                justifyContent: conservatory.plants.length <= 4 ? 'space-around' : 'flex-start',
                gap: isCompact ? 10 : 18,
                paddingHorizontal: 4,
                paddingBottom: 4,
              }}
              style={{ width: '100%', flex: isWide ? 1 : undefined }}
            >
              {conservatory.plants.map((plant) => {
                const isSelected = selectedPlant?.habit.id === plant.habit.id;
                return (
                  <Pressable
                    key={plant.habit.id}
                    onPress={() => {
                      playSound('tap');
                      onSelectHabit(plant.habit.id);
                    }}
                    style={[
                      {
                        alignItems: 'center',
                        paddingHorizontal: 10,
                        paddingTop: 2,
                        paddingBottom: 8,
                        borderRadius: 18,
                        minWidth: 108,
                        backgroundColor: isSelected
                          ? palette.isDark
                            ? 'rgba(255,255,255,0.08)'
                            : 'rgba(255,255,255,0.68)'
                          : 'transparent',
                        borderWidth: 1.5,
                        borderColor: isSelected
                          ? `${plant.habit.color || palette.green}66`
                          : 'transparent',
                      },
                      Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                    ]}
                  >
                    <LowPolyPlantSpecimen
                      species={plant.species}
                      growthStep={plant.growthStep}
                      size={isCompact ? 92 : 106}
                      animateKey={plantPulseMap[plant.habit.id] ?? 0}
                    />
                    <Text
                      style={{
                        fontFamily: DISPLAY_FONT,
                        fontWeight: '800',
                        fontSize: 12,
                        color: palette.ink,
                        marginTop: 2,
                        maxWidth: 108,
                        textAlign: 'center',
                      }}
                      numberOfLines={1}
                    >
                      {plant.habit.name}
                    </Text>
                    <View
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}
                    >
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 99,
                          backgroundColor: plant.wateredToday
                            ? palette.green
                            : plant.partiallyWateredToday
                              ? palette.cyan
                              : palette.inkMuted,
                        }}
                      />
                      <Text
                        style={{
                          fontFamily: MONO_FONT,
                          fontWeight: '700',
                          fontSize: 10,
                          color: plant.wateredToday ? palette.green : palette.inkMuted,
                        }}
                      >
                        {plant.growthStep}/{MAX_GROWTH_STEPS} · {plant.growthShortLabel}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View
              style={{
                paddingVertical: 10,
                paddingHorizontal: 16,
                borderRadius: 22,
                backgroundColor: palette.isDark
                  ? 'rgba(16, 22, 34, 0.55)'
                  : 'rgba(255, 255, 255, 0.64)',
                borderWidth: 1,
                borderColor: palette.border,
                alignItems: 'center',
                minWidth: 124,
              }}
            >
              <AvocationDewCarafe
                dropsCollected={conservatory.dailyDropsCollected}
                dropsGoal={conservatory.dailyDropsGoal}
                ratio={conservatory.dewBottleRatio}
                pulseKey={waterPulseKey}
              />
            </View>
          </View>
        )}
      </View>

      {/* SELECTED BOTANICAL SPECIMEN INSPECTOR STRIP */}
      {selectedPlant ? (
        <View
          style={{
            paddingHorizontal: isCompact ? 16 : 24,
            paddingVertical: 16,
            borderTopWidth: 1,
            borderTopColor: palette.border,
            backgroundColor: palette.surface,
            gap: 12,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <View style={{ flex: 1, minWidth: 200, gap: 3 }}>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
              >
                <Text
                  style={{
                    fontFamily: DISPLAY_FONT,
                    fontWeight: '800',
                    fontSize: 16,
                    color: palette.ink,
                  }}
                >
                  {selectedPlant.habit.name}
                </Text>
                <Text
                  style={{
                    fontFamily: SANS_FONT,
                    fontWeight: '700',
                    fontSize: 12,
                    color: palette.inkMuted,
                  }}
                >
                  {selectedPlant.species.name}
                </Text>
                <View
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                    borderRadius: 99,
                    backgroundColor:
                      selectedPlant.growthStep >= MAX_GROWTH_STEPS
                        ? palette.greenSoft
                        : palette.cyanSoft,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: MONO_FONT,
                      fontWeight: '800',
                      fontSize: 10,
                      color:
                        selectedPlant.growthStep >= MAX_GROWTH_STEPS ? palette.green : palette.cyan,
                    }}
                  >
                    {selectedPlant.growthStep}/{MAX_GROWTH_STEPS} · {selectedPlant.growthShortLabel}
                  </Text>
                </View>
              </View>

              <Text
                style={{
                  fontFamily: SANS_FONT,
                  fontWeight: '600',
                  fontSize: 12,
                  color: palette.inkSoft,
                }}
              >
                {selectedPlant.todayCount}/{selectedPlant.todayTarget}{' '}
                {selectedPlant.habit.unit ?? 'today'}
                {selectedPlant.streak > 0 ? ` · ${selectedPlant.streak}d streak` : ''}
              </Text>

              {/* Subtle 16-step botanical growth bar */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 2.5,
                  marginTop: 4,
                  maxWidth: 260,
                }}
              >
                {Array.from({ length: MAX_GROWTH_STEPS }, (_, idx) => {
                  const filled = selectedPlant.growthStep >= idx + 1;
                  return (
                    <View
                      key={idx}
                      style={{
                        height: 4,
                        flex: 1,
                        borderRadius: 99,
                        backgroundColor: filled
                          ? selectedPlant.habit.color || palette.green
                          : palette.surfaceSubtle,
                      }}
                    />
                  );
                })}
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <TactileButton
                label="Plants (16)"
                icon="flower-outline"
                tone="surface"
                size="sm"
                onPress={() => setSpeciesPickerOpen((v) => !v)}
              />
              {selectedPlant.todayCount > 0 ? (
                <TactileButton
                  icon="arrow-undo"
                  tone="surface"
                  size="sm"
                  onPress={() => onUndoHabit(selectedPlant)}
                />
              ) : null}
              <TactileButton
                label={
                  selectedPlant.wateredToday
                    ? 'Fully Grown'
                    : selectedPlant.todayTarget > 1
                      ? `Water +1 (${selectedPlant.todayCount}/${selectedPlant.todayTarget})`
                      : 'Grow Today'
                }
                icon={selectedPlant.wateredToday ? 'checkmark' : 'water'}
                customColor={selectedPlant.habit.color || palette.green}
                size="sm"
                onPress={() => onWaterHabit(selectedPlant)}
              />
            </View>
          </View>

          {/* 16-VARIETY BOTANICAL PICKER DRAWER (with Shuffle Random!) */}
          {speciesPickerOpen ? (
            <View
              style={{
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: palette.border,
                gap: 10,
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
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {CATEGORY_TABS.map((tab) => {
                    const active = speciesCat === tab.id;
                    return (
                      <Pressable
                        key={tab.id}
                        onPress={() => {
                          playSound('tap');
                          setSpeciesCat(tab.id);
                        }}
                        style={[
                          {
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 999,
                            backgroundColor: active ? palette.green : palette.surfaceSubtle,
                          },
                          Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                        ]}
                      >
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '800',
                            fontSize: 11,
                            color: active ? pickOnFillInk(palette.green) : palette.inkSoft,
                          }}
                        >
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <TactileButton
                  label="Randomize"
                  icon="shuffle"
                  tone="surface"
                  size="sm"
                  onPress={() => {
                    const randomPick = pickRandomSpecies([selectedPlant.species.id]);
                    onChangeSpecies(selectedPlant.habit.id, randomPick);
                  }}
                />
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {visibleSpecies.map((sp) => {
                  const active = selectedPlant.species.id === sp.id;
                  return (
                    <Pressable
                      key={sp.id}
                      onPress={() => {
                        playSound('tap');
                        onChangeSpecies(selectedPlant.habit.id, sp.id);
                      }}
                      style={[
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          paddingVertical: 6,
                          paddingHorizontal: 10,
                          borderRadius: 14,
                          backgroundColor: active ? palette.greenSoft : palette.surfaceSubtle,
                          borderWidth: 1.5,
                          borderColor: active ? palette.green : 'transparent',
                        },
                        Platform.OS === 'web' ? { cursor: 'pointer' } : null,
                      ]}
                    >
                      <LowPolyPlantSpecimen species={sp} growthStep={16} size={38} instant />
                      <View>
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '800',
                            fontSize: 12,
                            color: active ? palette.green : palette.ink,
                          }}
                        >
                          {sp.name}
                        </Text>
                        <Text
                          style={{
                            fontFamily: SANS_FONT,
                            fontWeight: '600',
                            fontSize: 10,
                            color: palette.inkMuted,
                            textTransform: 'capitalize',
                          }}
                        >
                          {sp.category === 'foliage' ? 'Plant' : sp.category}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </TactileCard>
  );
}
