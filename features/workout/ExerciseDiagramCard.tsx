import React, { useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Text } from '@/core/ui/Text';
import { useAppTheme } from '@/core/providers/themeContext';
import { getExerciseMedia } from './exerciseMediaRegistry';

type Props = {
  catalogExerciseId: string | null | undefined;
  exerciseName: string;
  accentColor: string;
  compact?: boolean;
};

/**
 * Lazy-loaded two-pose exercise diagram card with honest offline / unillustrated
 * fallback (M2 Task 5.3). Never renders a broken image or issues 404 requests;
 * falls back cleanly to category icon + concise technique guidance when offline
 * before first cache hit, pending diagram backfill, or custom/unillustrated.
 */
export function ExerciseDiagramCard({
  catalogExerciseId,
  exerciseName,
  accentColor,
  compact = false,
}: Props) {
  const { tokens } = useAppTheme();
  const media = getExerciseMedia(catalogExerciseId);
  const [failedUri, setFailedUri] = useState<string | null>(null);

  const imageUri = media?.uri ?? null;
  const imageFailed = imageUri !== null && failedUri === imageUri;
  const canShowImage = Platform.OS === 'web' && imageUri !== null && !imageFailed;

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
          className="overflow-hidden rounded-xl border"
          style={{
            borderColor: tokens.border,
            backgroundColor: '#FFFFFF',
            height: compact ? 132 : 180,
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
          className="flex-row items-center gap-2 rounded-xl border px-3 py-2"
          style={{
            borderColor: tokens.border,
            backgroundColor: tokens.surfaceSunken,
          }}
        >
          <MaterialIcons name="fitness-center" size={18} color={accentColor} />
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
        <View className="mt-2 gap-1">
          {media.techniqueCues.slice(0, compact ? 2 : 3).map((cue, index) => (
            <Text key={index} className="text-xs leading-4" style={{ color: tokens.textMuted }}>
              • {cue}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}
