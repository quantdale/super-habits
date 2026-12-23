import React, { act, createElement, type ComponentType, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkoutReminderHost } from '@/core/notifications/WorkoutReminderHost';
import { SettingsNotificationsSection } from '@/features/settings/SettingsNotificationsSection';
import { fakeContainer, type ReactDomClient } from './integration/helpers/rebootStoreHost';

/**
 * The real scheduler, its app-wide host and the Settings section, over a native schedule kept
 * in memory. `failRead` makes reading the stored reminder or the weekly plan fail.
 */
const mocks = vi.hoisted(() => ({
  failRead: null as 'preferences' | 'plan' | null,
  /** Preference reads that still succeed before `failRead` takes effect. */
  readsLeft: 0,
  stored: {},
  scheduled: [] as string[],
  foreground: null as null | (() => unknown),
  toggle: null as null | { value: boolean; onValueChange: (value: boolean) => void },
  error: null as string | null,
}));

const passThrough = vi.hoisted(
  () =>
    ({ children }: { children?: unknown }) =>
      children ?? null,
);
const nothing = vi.hoisted(() => () => null);

vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
  View: passThrough,
  Pressable: nothing,
  TextInput: nothing,
}));
vi.mock('@/core/ui/Text', () => ({ Text: nothing }));
vi.mock('@/core/ui/ScreenSection', () => ({ ScreenSection: passThrough }));
vi.mock('@/core/ui/ValidationError', () => ({
  ValidationError: ({ message }: { message: string | null }) => {
    mocks.error = message;
    return null;
  },
}));
vi.mock('@/core/ui/BooleanSwitch', () => ({
  BooleanSwitch: (props: NonNullable<typeof mocks.toggle> & { accessibilityLabel: string }) => {
    if (props.accessibilityLabel === 'Workout-day reminder') mocks.toggle = props;
    return null;
  },
}));
vi.mock('@/features/settings/SettingsSharedUi', () => ({
  SettingsGroup: passThrough,
  SettingsRow: nothing,
  SettingsSectionHeading: nothing,
}));
vi.mock('@/core/providers/themeContext', () => ({
  useAppTheme: () => ({ tokens: { surfaceElevated: '#FFFFFF' } }),
}));
vi.mock('@/core/providers/appBootstrapContext', () => ({
  useAppBootstrapState: () => ({ authBootstrapReady: true }),
}));
vi.mock('@/core/providers/dayRolloverContext', () => ({ useDayRolloverGeneration: () => 0 }));
vi.mock('@/lib/useForegroundRefresh', () => ({
  useForegroundRefresh: (refresh: () => unknown) => {
    mocks.foreground = refresh;
  },
}));
vi.mock('@/core/sync/syncedMutation', () => ({ enqueueBackupSettingsRecord: async () => {} }));
vi.mock('@/core/notifications/notificationPreferences', () => ({
  getTodoRemindersEnabled: async () => false,
  setTodoRemindersEnabled: async () => {},
}));
vi.mock('@/core/notifications/todoReminderScheduler', () => ({
  reconcileTodoReminders: async () => ({ status: 'reconciled', scheduled: 0, cancelled: 0 }),
}));
vi.mock('@/lib/notifications', () => ({
  getNotificationPermissionState: async () => 'granted',
  requestTodoReminderPermission: async () => 'granted',
  listScheduledNotifications: async () => mocks.scheduled.map((identifier) => ({ identifier })),
  cancelScheduledNotification: async (identifier: string) => {
    mocks.scheduled = mocks.scheduled.filter((item) => item !== identifier);
  },
  scheduleWorkoutDayReminderNotification: async ({ identifier }: { identifier: string }) => {
    mocks.scheduled.push(identifier);
    return identifier;
  },
}));
vi.mock('@/features/workout/workout.data', () => {
  const defaults = { effortScale: 'off', goalWeight: null, workoutReminder: null };
  const readFails = () => mocks.failRead === 'preferences' && mocks.readsLeft-- <= 0;
  return {
    // As in the app: this read hides a failure behind the defaults, the next one does not.
    getWorkoutPreferences: async () => (readFails() ? defaults : mocks.stored),
    readWorkoutPreferences: async () => {
      if (readFails()) throw new Error('injected read failure');
      return mocks.stored;
    },
    saveWorkoutPreferences: async (next: Record<string, unknown>) => {
      mocks.stored = next;
    },
    resolveWorkoutScheduleForDate: async () => {
      if (mocks.failRead === 'plan') throw new Error('injected read failure');
      return { planKind: 'workout', routineId: 'routine_push' };
    },
  };
});

const reminder = (enabled: boolean) => ({
  effortScale: 'rir',
  goalWeight: null,
  workoutReminder: { enabled, time: { hour: 18, minute: 30 } },
});
const unhandled = vi.fn();
let unmount: () => Promise<void>;

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 10)));

async function mount(component: ComponentType) {
  const { createRoot } = await vi.importActual<ReactDomClient>('react-dom/client');
  const root = createRoot(fakeContainer());
  await act(async () => root.render(createElement(component) as ReactNode));
  await settle();
  unmount = () => act(async () => root.unmount());
}

beforeEach(() => {
  vi.stubGlobal('window', { event: undefined, HTMLIFrameElement: class {} });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // Vitest compiles the section's JSX to `React.createElement`.
  vi.stubGlobal('React', React);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  process.on('unhandledRejection', unhandled);
  unhandled.mockReset();
  Object.assign(mocks, {
    failRead: null,
    readsLeft: 0,
    stored: reminder(true),
    scheduled: ['superhabits.workout-day:2020-01-01'],
    toggle: null,
    error: null,
  });
});

afterEach(async () => {
  await unmount();
  process.off('unhandledRejection', unhandled);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the app-wide workout reminder', () => {
  it.each(['preferences', 'plan'] as const)(
    'keeps what is scheduled when the %s cannot be read, and tries again later',
    async (failRead) => {
      mocks.failRead = failRead;
      await mount(WorkoutReminderHost);
      expect(mocks.scheduled).toEqual(['superhabits.workout-day:2020-01-01']);
      expect(unhandled).not.toHaveBeenCalled();

      mocks.failRead = null;
      await act(async () => mocks.foreground!());
      await settle();
      expect(mocks.scheduled).not.toContain('superhabits.workout-day:2020-01-01');
      expect(mocks.scheduled.length).toBeGreaterThanOrEqual(13);
    },
  );
});

describe('the workout reminder in Settings', () => {
  it.each([true, false])(
    'says the choice (%s) is saved but not applied when scheduling cannot read it',
    async (enabled) => {
      mocks.stored = reminder(!enabled);
      await mount(SettingsNotificationsSection);
      expect(mocks.toggle!.value).toBe(!enabled);

      // The read before the save succeeds; the one before scheduling does not.
      Object.assign(mocks, { failRead: 'preferences', readsLeft: 1 });
      await act(async () => mocks.toggle!.onValueChange(enabled));
      await settle();
      expect(mocks.stored).toEqual(reminder(enabled));
      expect(mocks.toggle!.value).toBe(enabled);
      expect(mocks.error).toBe(
        'Your choice is saved, but the scheduled reminders could not be updated. Reopen the app to try again.',
      );
      expect(mocks.scheduled).toEqual(['superhabits.workout-day:2020-01-01']);
    },
  );
});
