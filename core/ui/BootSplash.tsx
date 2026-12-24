import React from 'react';
import { Image, Text, View } from 'react-native';
import { STUDIO_TYPE } from '@/reboot/theme';
import { STUDIO_ART } from '@/reboot/assets';

export function BootSplash() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#FBF8F2',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
      }}
    >
      <View
        style={{
          width: 108,
          height: 108,
          borderRadius: 32,
          overflow: 'hidden',
        }}
      >
        <Image
          source={STUDIO_ART.companionPip}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      </View>
      <Text style={[STUDIO_TYPE.title, { color: '#1C1A24' }]}>Super Habits</Text>
      <Text style={[STUDIO_TYPE.label, { color: '#5B5768' }]}>Opening your day…</Text>
    </View>
  );
}
