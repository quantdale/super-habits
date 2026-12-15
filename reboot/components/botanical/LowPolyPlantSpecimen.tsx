import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import {
  resolveCultivarPalette,
  type CultivarPalette,
  type CultivarTier,
  type PlantSpeciesId,
  type PlantSpeciesMeta,
} from '@/reboot/progression/botanicalCatalog';
import { CeramicPlanterSvg } from '@/reboot/components/botanical/CeramicPlanterSvg';
import { renderTreeSpecies } from '@/reboot/components/botanical/species/treeSpecies';
import { renderFlowerSpecies } from '@/reboot/components/botanical/species/flowerSpecies';
import { renderTropicalSpecies } from '@/reboot/components/botanical/species/tropicalSpecies';
import { renderSculpturalSpecies } from '@/reboot/components/botanical/species/sculpturalSpecies';

export type LowPolyPlantSpecimenProps = {
  species: PlantSpeciesMeta;
  /** Sequential 0..20 growth step (0 = empty vessel, 20 = Conservatory Maturity). */
  growthStep: number;
  cultivarTier?: CultivarTier;
  size?: number;
  /** Increment to trigger a gentle spring pop + falling faceted water droplet. */
  animateKey?: number;
  /** Skip step-by-step growth catch-up animation (for thumbnails, previews, and shelf slots). */
  instant?: boolean;
  /** Disable spring pop, water droplet, and step-by-step catch-up animations. */
  reduceMotion?: boolean;
  accessibilityLabel?: string;
};

type SpecimenRenderArgs = {
  step: number;
  palette: CultivarPalette;
  cultivarTier: CultivarTier;
  isThumb: boolean;
  isHero: boolean;
};

type StepAnimationState = {
  speciesId: PlantSpeciesId;
  step: number;
};

const MAX_GROWTH_STEP = 20;

function clampGrowthStep(step: number): number {
  if (!Number.isFinite(step)) return 0;
  return Math.max(0, Math.min(MAX_GROWTH_STEP, Math.round(step)));
}

function renderWingSpecimen(speciesId: PlantSpeciesId, args: SpecimenRenderArgs): React.ReactNode {
  switch (speciesId) {
    // Wing A — Trees (8)
    case 'maple':
    case 'sakura':
    case 'pine':
    case 'bonsai':
    case 'citrus':
    case 'olive':
    case 'wisteria':
    case 'ginkgo':
      return renderTreeSpecies(speciesId, args);

    // Wing B — Flowers (8)
    case 'sunflower':
    case 'tulip':
    case 'lotus':
    case 'orchid':
    case 'marigold':
    case 'lavender':
    case 'protea':
    case 'hydrangea':
      return renderFlowerSpecies(speciesId, args);

    // Wing C — Tropical (4)
    case 'monstera':
    case 'fern':
    case 'birdOfParadise':
    case 'bamboo':
      return renderTropicalSpecies(speciesId, args);

    // Wing D — Sculptural (4)
    case 'cactus':
    case 'agave':
    case 'jade':
    case 'baobab':
      return renderSculpturalSpecies(speciesId, args);
  }
}

/**
 * Unified flat-shaded low-poly botanical specimen renderer for Super Habits'
 * Living Botanical Conservatory (`viewBox="0 0 120 120"`).
 *
 * Composes one of 3 sculpted ceramic vessel geometries with one of 24 bespoke
 * 20-stage species renderers, shifted through 4 cultivar palettes with
 * automatic thumbnail/hero LOD, step-by-step growth catch-up, and tactile
 * watering animation.
 */
export function LowPolyPlantSpecimen({
  species,
  growthStep,
  cultivarTier = 'classic',
  size = 104,
  animateKey = 0,
  instant = false,
  reduceMotion = false,
  accessibilityLabel,
}: LowPolyPlantSpecimenProps) {
  const targetStep = clampGrowthStep(growthStep);
  const skipStepAnimation = instant || reduceMotion;

  const [animState, setAnimState] = useState<StepAnimationState>(() => ({
    speciesId: species.id,
    step: targetStep,
  }));

  const displayStep =
    skipStepAnimation || animState.speciesId !== species.id ? targetStep : animState.step;

  useEffect(() => {
    if (skipStepAnimation) return;
    if (animState.speciesId === species.id && animState.step === targetStep) return;

    const fromStep = animState.speciesId === species.id ? animState.step : targetStep;
    const diff = Math.abs(targetStep - fromStep);
    const delayMs = diff === 0 ? 0 : diff > 8 ? 50 : diff > 3 ? 84 : 120;

    const timer = setTimeout(() => {
      setAnimState((current) => {
        if (current.speciesId !== species.id) {
          return { speciesId: species.id, step: targetStep };
        }
        if (current.step === targetStep) return current;
        return {
          speciesId: species.id,
          step: current.step < targetStep ? current.step + 1 : current.step - 1,
        };
      });
    }, delayMs);

    return () => clearTimeout(timer);
  }, [animState.speciesId, animState.step, species.id, targetStep, skipStepAnimation]);

  const [springScale] = useState(() => new Animated.Value(1));
  const [dropY] = useState(() => new Animated.Value(0));
  const [dropOpacity] = useState(() => new Animated.Value(0));
  const prevAnimateKeyRef = useRef(animateKey);

  useEffect(() => {
    if (reduceMotion) {
      prevAnimateKeyRef.current = animateKey;
      springScale.setValue(1);
      dropOpacity.setValue(0);
      return;
    }

    if (animateKey > prevAnimateKeyRef.current) {
      const useNativeDriver = Platform.OS !== 'web';
      const travelDistance = Math.max(16, Math.round(size * 0.22));
      dropY.setValue(-14);
      dropOpacity.setValue(1);

      Animated.parallel([
        Animated.sequence([
          Animated.spring(springScale, {
            toValue: 1.07,
            tension: 310,
            friction: 10,
            useNativeDriver,
          }),
          Animated.spring(springScale, {
            toValue: 1,
            tension: 210,
            friction: 14,
            useNativeDriver,
          }),
        ]),
        Animated.timing(dropY, {
          toValue: travelDistance,
          duration: 440,
          easing: Easing.in(Easing.quad),
          useNativeDriver,
        }),
        Animated.sequence([
          Animated.delay(220),
          Animated.timing(dropOpacity, {
            toValue: 0,
            duration: 220,
            useNativeDriver,
          }),
        ]),
      ]).start();
    }

    prevAnimateKeyRef.current = animateKey;
  }, [animateKey, reduceMotion, size, springScale, dropY, dropOpacity]);

  const palette = useMemo(
    () => resolveCultivarPalette(species, cultivarTier),
    [species, cultivarTier],
  );

  const isThumb = size <= 56;
  const isHero = size > 135;

  const dropletWidth = isThumb ? 12 : isHero ? 20 : 16;
  const dropletHeight = Math.round(dropletWidth * 1.25);
  const isGoldDroplet = cultivarTier === 'golden' || cultivarTier === 'royal';
  const dropRightFill = isGoldDroplet ? '#E6A825' : '#2EB5D6';
  const dropLeftFill = isGoldDroplet ? '#FFE17D' : '#7CE4F7';
  const dropGlintFill = isGoldDroplet ? '#FFF8D6' : '#FCE09B';

  return (
    <View
      accessible={Boolean(accessibilityLabel)}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      {/* Faceted cyan/gold watering droplet on growth pulse */}
      {!instant && !reduceMotion ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: Math.max(4, Math.round(size * 0.05)),
            zIndex: 4,
            opacity: dropOpacity,
            transform: [{ translateY: dropY }],
          }}
        >
          <Svg width={dropletWidth} height={dropletHeight} viewBox="0 0 18 22">
            <Polygon points="9,1 16,13 9,21 2,13" fill={dropRightFill} />
            <Polygon points="9,1 9,21 2,13" fill={dropLeftFill} />
            <Polygon points="9,4.5 11.4,11.5 9,15 6.8,11.5" fill={dropGlintFill} opacity={0.85} />
          </Svg>
        </Animated.View>
      ) : null}

      <Animated.View style={{ transform: [{ scale: springScale }] }}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <CeramicPlanterSvg
            shape={species.vesselShape}
            tone={species.potTone}
            cultivarTier={cultivarTier}
            isMoist={displayStep > 0}
            isThumb={isThumb}
            isHero={isHero}
            isWaterBasin={species.id === 'lotus'}
          />
          {renderWingSpecimen(species.id, {
            step: displayStep,
            palette,
            cultivarTier,
            isThumb,
            isHero,
          })}
        </Svg>
      </Animated.View>
    </View>
  );
}
