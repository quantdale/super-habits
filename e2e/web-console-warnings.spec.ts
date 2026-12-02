import { test, expect } from './fixtures';
import { goToTab } from './helpers/navigation';
import { seedFixture } from './helpers/seed';

/**
 * Production web-boot console contract.
 *
 * A production boot must not reach APIs that only exist on native: those calls
 * still succeed, but they emit a console warning that every user sees in
 * DevTools on every boot even though nothing is broken.
 *
 *  1. `expo-notifications` auto-registers a process-wide device-push-token
 *     listener as an import side effect (`DevicePushTokenAutoRegistration.fx`).
 *     On web its `PushTokenManager` is a warning-only stub that reports
 *     "Listening to push token changes is not yet fully supported on web",
 *     and `setNotificationHandler` hits the same stub family for notification
 *     handling. Neither can have any effect in a browser, so a web bundle must
 *     not import the native notifications module as a value at all.
 *  2. React Native's `Animated` on web is react-native-web's JS implementation
 *     with no native animated module, so `useNativeDriver: true` warns
 *     ("`useNativeDriver` is not supported because the native animated module
 *     is missing") and falls back to JS-based animation on every boot.
 *
 * The fix is behavioural — do not call the native-only API off native and pass
 * the driver flag that matches the platform — not a console patch or a LogBox
 * ignore list. This asserts the real console of the shipped web export, so a
 * reintroduced native-only call fails here instead of quietly warning in
 * production.
 */
const FORBIDDEN_CONSOLE_TEXTS = [
  'Listening to push token changes is not yet fully supported',
  'Notifications handling is not yet fully supported',
  '`useNativeDriver` is not supported because the native animated module is missing',
] as const;

test('a clean web boot emits no native-only notifications/animation warnings', async ({ page }) => {
  const consoleMessages: string[] = [];
  page.on('console', (message) => consoleMessages.push(`[${message.type()}] ${message.text()}`));
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));

  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.dbReady === 'true', null, {
    timeout: 30_000,
  });
  // The warnings are emitted by the first Animated call and by the module
  // imports themselves, i.e. before the database is ready. This bounded
  // settle only lets already-emitted console events flush through CDP; it
  // asserts nothing on its own and no animation is awaited here.
  await page.waitForTimeout(250);

  const emitted = [...consoleMessages, ...pageErrors];
  const offenders = FORBIDDEN_CONSOLE_TEXTS.flatMap((text) => {
    const match = emitted.find((message) => message.includes(text));
    return match ? [`${text} => ${match}`] : [];
  });

  expect(
    offenders,
    `the web boot console contains native-only API warnings:\n${offenders.join('\n')}\n\nfull console:\n${emitted.join('\n')}`,
  ).toEqual([]);
});

/**
 * The same contract once swipeable rows render. react-native-gesture-handler's
 * `Swipeable` defaults `useNativeAnimations` to true, so the first To Do row
 * (or Workout routine card) used to log the `useNativeDriver` warning even
 * after the boot was clean. Only the first warning is ever printed per page,
 * so the boot test above cannot see it.
 */
test('rendering swipeable To Do rows and routine cards emits no native-driver warning', async ({
  page,
}) => {
  await seedFixture(page, 'TYPICAL');
  const consoleMessages: string[] = [];
  page.on('console', (message) => consoleMessages.push(`[${message.type()}] ${message.text()}`));
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.documentElement.dataset.dbReady === 'true', null, {
    timeout: 30_000,
  });
  await goToTab(page, 'todos');
  await expect(page.getByRole('button', { name: /^Edit task: / }).first()).toBeVisible();
  await goToTab(page, 'workout');
  await expect(page.getByText('Routine 2 — Lower body', { exact: true }).first()).toBeVisible();
  // Same bounded flush as the boot test; it asserts nothing on its own.
  await page.waitForTimeout(250);

  const emitted = [...consoleMessages, ...pageErrors];
  const offenders = FORBIDDEN_CONSOLE_TEXTS.flatMap((text) => {
    const match = emitted.find((message) => message.includes(text));
    return match ? [`${text} => ${match}`] : [];
  });

  expect(
    offenders,
    `rendering swipeable rows logged native-only API warnings:\n${offenders.join('\n')}\n\nfull console:\n${emitted.join('\n')}`,
  ).toEqual([]);
});
