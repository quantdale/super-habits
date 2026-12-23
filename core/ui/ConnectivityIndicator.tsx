import { Text } from '@/core/ui/Text';
import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { useAppTheme } from '@/core/providers/themeContext';

/**
 * Offline/online connectivity indicator. Renders nothing while online;
 * takes its own thin strip above the page whenever the device loses connectivity,
 * so it never covers navigation.
 */
export function ConnectivityIndicator() {
  const { tokens } = useAppTheme();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      setOffline(!state.isConnected);
    });
    void NetInfo.fetch().then((state) => setOffline(!state.isConnected));
    return () => unsubscribe();
  }, []);

  if (!offline) return null;

  return (
    <View pointerEvents="none" className="items-center px-3 pt-2">
      <View
        className="flex-row items-center gap-1.5 rounded-full border px-3 py-1.5"
        style={{
          borderColor: tokens.border,
          backgroundColor: tokens.warningBackground,
        }}
      >
        <Ionicons name="cloud-offline-outline" size={14} color={tokens.warningText} />
        <Text variant="caption" style={{ flexShrink: 1, color: tokens.warningText }}>
          Offline — changes stay on this device
        </Text>
      </View>
    </View>
  );
}
