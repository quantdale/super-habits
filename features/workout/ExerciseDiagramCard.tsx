import React, { useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { MODULE_TILES } from '@/constants/sectionColors';
import { getExerciseMedia } from './exerciseMediaRegistry';

/** Warm cream card face so dark anatomical line drawings stay crisp in Dark Momentum Mosaic mode. */
const DIAGRAM_CREAM_BG = '#F5F0E6';
const DIAGRAM_CREAM_BORDER_DARK = 'rgba(255, 201, 175, 0.28)';
const DIAGRAM_CREAM_BORDER_LIGHT = 'rgba(70, 48, 40, 0.14)';

type Props = {
  catalogExerciseId: string | null | undefined;
  exerciseName: string;
  accentColor: string;
  compact?: boolean;
};

/**
 * Lazy-loaded two-pose exercise diagram card with honest offline / unillustrated
 * fallback (M2 Task 5.3). Never renders a broken image or issues 404 requests;
 * renders the 36 WebP anatomical diagrams inside a warm cream (`#F5F0E6`) rounded
 * card frame with subtle border so line work stays legible in Dark Momentum Mosaic
 * mode, and falls back cleanly to a peach-accented icon + concise technique cues
 * when offline before first cache hit, on native without bundled assets, or for
 * unillustrated/custom exercises.
 */
export function ExerciseDiagramCard({
  catalogExerciseId,
  exerciseName,
  accentColor,
  compact = false,
}: Props) {
  const { tokens, resolvedTheme } = useAppTheme();
  const media = getExerciseMedia(catalogExerciseId);
  const [failedUri, setFailedUri] = useState<string | null>(null);

  const imageUri = media?.uri ?? null;
  const imageFailed = imageUri !== null && failedUri === imageUri;
  const isRemoteOrWeb =
    imageUri !== null && (Platform.OS === 'web' || /^https?:\/\//i.test(imageUri));
  const canShowImage = isRemoteOrWeb && !imageFailed;
  const diagramBorderColor =
    resolvedTheme === 'dark' ? DIAGRAM_CREAM_BORDER_DARK : DIAGRAM_CREAM_BORDER_LIGHT;

  return (
    <View
      className="rounded-2xl border p-3"
      style={{
        borderColor: tokens.border,
        backgroundColor: tokens.surfaceElevated,
      }}
    >
      {canShowImage ? (
        <View
          className="overflow-hidden rounded-[14px] border p-2"
          style={{
            borderColor: diagramBorderColor,
            backgroundColor: DIAGRAM_CREAM_BG,
            height: compact ? 140 : 188,
          }}
        >
          <Image
            source={{ uri: imageUri }}
            accessibilityLabel={media!.alt}
            resizeMode="contain"
            onError={() => setFailedUri(imageUri)}
            style={{ width: '100%', height: '100%' }}
          />
        </View>
      ) : (
        <View
          className="flex-row items-center gap-2.5 rounded-xl border px-3 py-2.5"
          style={{
            borderColor: tokens.border,
            backgroundColor: tokens.surfaceSunken,
          }}
        >
          <View
            className="h-8 w-8 items-center justify-center rounded-lg"
            style={{ backgroundColor: MODULE_TILES.workout.tile }}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            <MaterialIcons name="fitness-center" size={16} color={MODULE_TILES.workout.ink} />
          </View>
          <Text className="min-w-0 flex-1 text-xs" style={{ color: tokens.textMuted }}>
            {imageFailed
              ? 'Diagram unavailable offline — showing form cues below.'
              : media
                ? `${exerciseName} · form cues`
                : `${exerciseName} · text guidance only`}
          </Text>
        </View>
      )}
      {media && media.techniqueCues.length > 0 ? (
        <View className="mt-2.5 gap-1.5">
          {media.techniqueCues.slice(0, compact ? 2 : 3).map((cue, index) => (
            <View key={index} className="flex-row items-start gap-2">
              <View
                className="mt-1.5 h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              <Text
                className="min-w-0 flex-1 text-xs leading-4"
                style={{ color: tokens.textMuted }}
              >
                {cue}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
