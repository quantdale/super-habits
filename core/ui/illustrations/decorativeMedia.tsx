import React, { useState } from 'react';
import { Image, Platform, View } from 'react-native';
import {
  DECORATIVE_ILLUSTRATIONS,
  type DecorativeIllustrationSlug,
} from './decorativeMedia.constants';

export function DecorativeIllustration({
  slug,
  size = 88,
}: {
  slug: DecorativeIllustrationSlug;
  size?: number;
}) {
  const [failedSlug, setFailedSlug] = useState<DecorativeIllustrationSlug | null>(null);
  const meta = DECORATIVE_ILLUSTRATIONS[slug];
  if (Platform.OS !== 'web' || failedSlug === slug) return null;
  return (
    <View
      className="overflow-hidden rounded-2xl"
      style={{ width: size, height: size, backgroundColor: '#FFFFFF' }}
    >
      <Image
        source={{ uri: meta.uri }}
        accessibilityLabel={meta.alt}
        resizeMode="contain"
        onError={() => setFailedSlug(slug)}
        style={{ width: size, height: size }}
      />
    </View>
  );
}
