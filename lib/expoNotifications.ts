/**
 * The one value import of `expo-notifications` in the app.
 *
 * Native builds get the real module. Web builds resolve
 * `expoNotifications.web.ts` instead (Metro platform extension): importing the
 * real package runs `DevicePushTokenAutoRegistration.fx` as a side effect,
 * which registers a push-token listener whose web stub logs "Listening to push
 * token changes is not yet fully supported on web" on every boot. Nothing in
 * the package works in a browser, and every caller already returns early on
 * web, so the web bundle must not load it at all.
 */
export * from 'expo-notifications';
