import React, { useEffect, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BodyPartCategory, ExerciseDemoEntry } from '@/reboot/workout/exerciseLibrary';
import { cachedStill, requestStill } from '@/reboot/workout/studio3d/exerciseStills';
import { useWorldTheme } from '@/reboot/theme';
import type { StudioIconName } from '@/reboot/components/TactileKit';

const BODY_PART_ICON: Partial<Record<BodyPartCategory, StudioIconName>> = {
  cardio: 'pulse-outline',
  mobility: 'body-outline',
};

/**
 * Small picture of an exercise, drawn from the same 3D figure as the live demo. Where 3D is not
 * available, and for exercises the user named, it is an icon.
 */
export function ExerciseThumb({
  exercise,
  size = 52,
  background,
}: {
  exercise: ExerciseDemoEntry | null;
  size?: number;
  background?: string;
}) {
  const { palette } = useWorldTheme();
  const [, redraw] = useState(0);
  const picture = exercise && Platform.OS === 'web' ? cachedStill(exercise.id) : null;
  const missing = Platform.OS === 'web' && exercise !== null && picture === null;

  useEffect(() => {
    if (!missing || !exercise) return undefined;
    return requestStill(exercise, () => redraw((count) => count + 1));
  }, [missing, exercise]);

  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: 16,
        flexShrink: 0,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: background ?? palette.clay,
      }}
    >
      {picture ? (
        <Image
          source={{ uri: picture }}
          accessibilityIgnoresInvertColors
          style={{ width: size - 2, height: size - 2 }}
        />
      ) : missing ? null : (
        <Ionicons
          name={(exercise && BODY_PART_ICON[exercise.bodyPart]) || 'barbell-outline'}
          size={Math.round(size * 0.44)}
          color={palette.claySoft}
        />
      )}
    </View>
  );
}
