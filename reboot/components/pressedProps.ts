import { Platform } from 'react-native';

/** Web drops `accessibilityState.selected`; a toggle button needs `aria-pressed` there. */
export function pressedProps(pressed: boolean): object {
  return Platform.OS === 'web' ? { 'aria-pressed': pressed } : {};
}
