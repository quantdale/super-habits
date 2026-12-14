import React from 'react';
import { Image, Text, View } from 'react-native';
import { WORLD_ART } from '@/reboot/assets';
import { DISPLAY_FONT } from '@/reboot/theme';

export function BootSplash() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#FFF8EE',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
      }}
    >
      <View
        style={{
          width: 112,
          height: 112,
          borderRadius: 36,
          overflow: 'hidden',
          borderWidth: 4,
          borderColor: '#FF613C',
          borderBottomWidth: 8,
          borderBottomColor: '#D94321',
        }}
      >
        <Image source={WORLD_ART.mascotPip} style={{ width: '100%', height: '100%' }} />
      </View>
      <Text
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 32,
          fontWeight: '700',
          color: '#1F1830',
        }}
      >
        super habits<Text style={{ color: '#FF613C' }}>.</Text>
      </Text>
      <Text style={{ fontSize: 14, fontWeight: '800', color: '#867B9E' }}>
        Warming up your sunlit sanctuary…
      </Text>
    </View>
  );
}
