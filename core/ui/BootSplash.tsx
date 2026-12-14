import React from 'react';
import { Image, Text, View } from 'react-native';
import { DISPLAY_FONT, SERIF_FONT } from '@/reboot/theme';
import { STUDIO_ART } from '@/reboot/assets';

export function BootSplash() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#F6F2EA',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
      }}
    >
      <View
        style={{
          width: 96,
          height: 96,
          borderRadius: 28,
          overflow: 'hidden',
          borderWidth: 2.5,
          borderColor: '#FF4F38',
          backgroundColor: '#FAF8F4',
        }}
      >
        <Image source={STUDIO_ART.companionPip} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      </View>
      <Text
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 32,
          fontWeight: '800',
          color: '#171520',
          letterSpacing: -0.8,
        }}
      >
        Super Habits
      </Text>
      <Text style={{ fontFamily: SERIF_FONT, fontStyle: 'italic', fontSize: 15, color: '#6E6A80' }}>
        Preparing your sunlit studio…
      </Text>
    </View>
  );
}
