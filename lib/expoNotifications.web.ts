/**
 * Web stand-in for `expoNotifications.ts` (see there for why).
 *
 * Exposes only what `lib/notifications.ts` and `app/_layout.tsx` use, with
 * the real module's types. The enums come from the package's side-effect-free
 * type modules. `setNotificationHandler` is a no-op (there is nothing to handle
 * in a browser); every other function rejects or throws, because callers
 * already return early on web and reaching one is a bug that should be loud.
 */
import type * as Native from 'expo-notifications';

export type { NotificationResponse } from 'expo-notifications';
export { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
export { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';

function unavailable(name: string): Error {
  return new Error(`expo-notifications.${name} is not available on web`);
}

function rejecting(name: string) {
  return () => Promise.reject(unavailable(name));
}

export const setNotificationHandler: typeof Native.setNotificationHandler = () => {};

export const getPermissionsAsync = rejecting(
  'getPermissionsAsync',
) as typeof Native.getPermissionsAsync;
export const requestPermissionsAsync = rejecting(
  'requestPermissionsAsync',
) as typeof Native.requestPermissionsAsync;
export const scheduleNotificationAsync = rejecting(
  'scheduleNotificationAsync',
) as typeof Native.scheduleNotificationAsync;
export const cancelScheduledNotificationAsync = rejecting(
  'cancelScheduledNotificationAsync',
) as typeof Native.cancelScheduledNotificationAsync;
export const getAllScheduledNotificationsAsync = rejecting(
  'getAllScheduledNotificationsAsync',
) as typeof Native.getAllScheduledNotificationsAsync;
export const setNotificationCategoryAsync = rejecting(
  'setNotificationCategoryAsync',
) as typeof Native.setNotificationCategoryAsync;
export const setNotificationChannelAsync = rejecting(
  'setNotificationChannelAsync',
) as typeof Native.setNotificationChannelAsync;

export const addNotificationResponseReceivedListener: typeof Native.addNotificationResponseReceivedListener =
  () => {
    throw unavailable('addNotificationResponseReceivedListener');
  };
export const getLastNotificationResponse: typeof Native.getLastNotificationResponse = () => {
  throw unavailable('getLastNotificationResponse');
};
export const clearLastNotificationResponse: typeof Native.clearLastNotificationResponse = () => {
  throw unavailable('clearLastNotificationResponse');
};
