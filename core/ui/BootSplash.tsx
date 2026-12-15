import React from 'react';
import { Image, Text, View } from 'react-native';
import { DISPLAY_FONT, SERIF_FONT } from '@/reboot/theme';
import { STUDIO_ART } from '@/reboot/assets';

export function BootSplash() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#F5F0E6',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
      }}
    >
      <View
        style={{
          width: 108,
          height: 108,
          borderRadius: 26,
          overflow: 'hidden',
          borderWidth: 2,
          borderColor: 'rgba(28, 26, 36, 0.14)',
          borderBottomWidth: 5,
          borderBottomColor: '#D9D0BF',
          backgroundColor: '#F5F0E6',
        }}
      >
        <Image
          source={STUDIO_ART.companionPip}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      </View>
      <Text
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 32,
          fontWeight: '800',
          color: '#1C1A24',
          letterSpacing: -0.8,
        }}
      >
        Super Habits
      </Text>
      <Text style={{ fontFamily: SERIF_FONT, fontStyle: 'italic', fontSize: 15, color: '#645F74' }}>
        Unfolding your sunlit valley…
      </Text>
    </View>
  );
}
