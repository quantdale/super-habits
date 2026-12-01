import { Platform } from 'react-native';

/**
 * `useNativeDriver` value for every `Animated` call.
 *
 * react-native-web has no native animated module: `useNativeDriver: true`
 * warns on every boot ("`useNativeDriver` is not supported because the native
 * animated module is missing") and then runs the JS driver anyway. Passing
 * false on web is the same animation without the warning; native keeps the
 * native driver.
 */
export const USE_NATIVE_DRIVER = Platform.OS !== 'web';
