import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { BooleanSwitch as Switch } from '@/core/ui/BooleanSwitch';
import { size } from '@/core/theme/designTokens';
import { getNotificationPermissionState, requestTodoReminderPermission } from '@/lib/notifications';
import {
  getTodoRemindersEnabled,
  setTodoRemindersEnabled,
} from '@/core/notifications/notificationPreferences';
import { normalizeTimeOfDayInput } from '@/core/notifications/reminderPlanning';
import { reconcileTodoReminders } from '@/core/notifications/todoReminderScheduler';
import { reconcileWorkoutDayReminder } from '@/core/notifications/workoutReminderScheduler';
import {
  getWorkoutPreferences,
  saveWorkoutPreferences,
  type WorkoutPreferences,
} from '@/features/workout/workout.data';
import {
  SettingsGroup,
  SettingsRow,
  SettingsSectionHeading,
  SettingsStatusPill,
} from './SettingsSharedUi';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { ValidationError } from '@/core/ui/ValidationError';
import { POMODORO_SECTION_KEY, SECTION_COLORS } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { enqueueBackupSettingsRecord } from '@/core/sync/syncedMutation';
import { readableAccent, tintOver } from '@/core/theme/contrast';

const ACCENT = SECTION_COLORS[POMODORO_SECTION_KEY];

/**
 * Notification preferences for core modules (Todo due-date reminders and
 * Workout-day reminders). Scheduling is native-only and degrades cleanly on web.
 */
export function SettingsNotificationsSection() {
  const { tokens } = useAppTheme();
  const accentText = readableAccent(ACCENT, tintOver(tokens.surfaceElevated, ACCENT, 0.18), 7);

  const enqueueReminderPrefBackup = useCallback(() => {
    void enqueueBackupSettingsRecord().catch((error: unknown) =>
      console.warn('[backup] settings enqueue after reminder pref change failed', error),
    );
  }, []);

  const [todoRemindersEnabled, setTodoRemindersEnabledState] = useState(false);
  const [workoutReminderEnabled, setWorkoutReminderEnabled] = useState(false);
  const [workoutReminderTimeInput, setWorkoutReminderTimeInput] = useState('07:00');
  const [workoutPreferences, setWorkoutPreferences] = useState<WorkoutPreferences | null>(null);
  const [permissionLabel, setPermissionLabel] = useState('Checking…');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [enabled, permission, workout] = await Promise.all([
        getTodoRemindersEnabled(),
        getNotificationPermissionState(),
        getWorkoutPreferences(),
      ]);
      setTodoRemindersEnabledState(enabled);
      setWorkoutPreferences(workout);
      setWorkoutReminderEnabled(workout.workoutReminder?.enabled ?? false);
      setWorkoutReminderTimeInput(
        `${String(workout.workoutReminder?.time.hour ?? 7).padStart(2, '0')}:${String(workout.workoutReminder?.time.minute ?? 0).padStart(2, '0')}`,
      );
      setPermissionLabel(
        permission === 'granted'
          ? 'Allowed'
          : permission === 'denied'
            ? 'Blocked in system settings'
            : permission === 'not_determined'
              ? 'Not requested yet'
              : 'Web — native reminders unavailable',
      );
      setError(null);
    } catch (err) {
      console.error('[SettingsNotificationsSection] load failed', err);
      setError('Unable to load notification preferences right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const handleToggleTodoReminders = async (enabled: boolean) => {
    setSaving(true);
    setError(null);
    setSavedNote(null);
    try {
      if (enabled) {
        const permission = await requestTodoReminderPermission();
        if (permission !== 'granted') {
          setError(
            permission === 'denied'
              ? 'Notifications are blocked. Enable them in system settings, then turn reminders on again.'
              : 'Native reminders are available on Android and iOS only.',
          );
          return;
        }
      }
      await setTodoRemindersEnabled(enabled);
      setTodoRemindersEnabledState(enabled);
      enqueueReminderPrefBackup();
      const reconcile = await reconcileTodoReminders();
      if (!enabled) {
        setSavedNote(
          reconcile.status === 'reconciled' && reconcile.cancelled > 0
            ? `Todo reminders off. ${reconcile.cancelled} scheduled reminder(s) cancelled.`
            : 'Todo reminders off.',
        );
      } else if (reconcile.status === 'permission_denied') {
        setSavedNote('Todo reminders on, but notification access is blocked in system settings.');
      } else if (reconcile.status === 'unsupported') {
        setSavedNote('Todo reminders on. Native reminders are unavailable on this platform.');
      } else if (reconcile.status === 'failed') {
        setError('Todo reminders turned on, but scheduling failed. Try toggling off and on.');
      } else {
        setSavedNote(
          reconcile.scheduled > 0
            ? `Todo reminders on. ${reconcile.scheduled} reminder(s) scheduled.`
            : 'Todo reminders on.',
        );
      }
    } catch (err) {
      console.error('[SettingsNotificationsSection] toggle failed', err);
      setError('Unable to update the todo reminders toggle right now.');
    } finally {
      setSaving(false);
    }
  };

  const reconcileWorkoutReminder = async (enabled: boolean, rawTime: string) => {
    const normalized = normalizeTimeOfDayInput(rawTime);
    if (enabled && !normalized) {
      setError('Enter a valid time as HH:mm (24-hour), e.g. 07:00.');
      return;
    }
    // Always merge against latest persisted preferences so changes made in
    // SettingsWorkoutSection during the same visit are never overwritten.
    const current = await getWorkoutPreferences();
    const [hour, minute] = normalized
      ? (normalized.split(':').map(Number) as [number, number])
      : [current.workoutReminder?.time.hour ?? 7, current.workoutReminder?.time.minute ?? 0];
    const next: WorkoutPreferences = {
      ...current,
      workoutReminder: { enabled, time: { hour, minute } },
    };
    await saveWorkoutPreferences(next);
    setWorkoutPreferences(next);
    setWorkoutReminderEnabled(enabled);
    setWorkoutReminderTimeInput(
      `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    );
    enqueueReminderPrefBackup();
    const result = await reconcileWorkoutDayReminder();
    if (result.status === 'permission_denied') {
      setError('Notification access is blocked in system settings.');
    } else if (result.status === 'unsupported') {
      setSavedNote(
        enabled
          ? 'Workout-day reminder saved locally. Native reminders are unavailable here.'
          : 'Workout-day reminders off.',
      );
    } else if (!enabled) {
      setSavedNote('Workout-day reminders off.');
    } else {
      setSavedNote(
        result.scheduled > 0
          ? `Workout-day reminders on. ${result.scheduled} upcoming reminder(s) scheduled.`
          : 'Workout-day reminders on. No upcoming training days are in the scheduling window.',
      );
    }
  };

  const handleToggleWorkoutReminder = async (enabled: boolean) => {
    setSaving(true);
    setError(null);
    setSavedNote(null);
    try {
      if (enabled && Platform.OS !== 'web') {
        const permission = await requestTodoReminderPermission();
        if (permission !== 'granted') {
          setError(
            permission === 'denied'
              ? 'Notifications are blocked. Enable them in system settings, then turn the workout reminder on again.'
              : 'Native reminders are available on Android and iOS only.',
          );
          return;
        }
      }
      await reconcileWorkoutReminder(enabled, workoutReminderTimeInput);
    } catch (err) {
      console.error('[SettingsNotificationsSection] workout reminder toggle failed', err);
      setError('Unable to update the workout-day reminder right now.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWorkoutReminderTime = async () => {
    setSaving(true);
    setError(null);
    setSavedNote(null);
    try {
      await reconcileWorkoutReminder(workoutReminderEnabled, workoutReminderTimeInput);
    } catch (err) {
      console.error('[SettingsNotificationsSection] workout reminder time save failed', err);
      setError('Unable to save the workout-day reminder time right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenSection>
      <SettingsSectionHeading eyebrow="Module Defaults" title="Reminders" accentColor={ACCENT} />
      <SettingsGroup accentColor={ACCENT}>
        <SettingsRow
          first
          label="System notification permission"
          value={loading ? 'Checking notification access...' : `System status: ${permissionLabel}`}
          explanation="Permission is granted or denied by the operating system. Reminders below only fire while it is allowed; web does not schedule native notifications."
          statusLabel={loading ? 'Loading' : permissionLabel === 'Allowed' ? 'On' : 'Check'}
          statusTone={loading ? 'neutral' : permissionLabel === 'Allowed' ? 'accent' : 'warning'}
          accentColor={ACCENT}
        />

        <View className="flex-row items-center justify-between pt-3">
          <View className="min-w-0 flex-1 pr-3">
            <Text variant="bodyMd" className="font-bold">
              Todo due-date reminders
            </Text>
            <Text variant="caption" tone="muted">
              Notify when a todo with a due date comes due. Completing or deleting a todo cancels
              its reminder.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Todo due-date reminders"
            value={todoRemindersEnabled}
            disabled={loading || saving}
            onValueChange={(value) => void handleToggleTodoReminders(value)}
            trackColor={{ true: ACCENT, false: tokens.surfaceElevated }}
          />
        </View>

        <View className="border-t pt-3" style={{ borderColor: tokens.border }}>
          <Text variant="bodyMd" className="font-bold">
            Workout-day reminder
          </Text>
          <Text variant="caption" tone="muted">
            Optional reminders follow your weekly plan and date overrides. Rest days never schedule
            a reminder.
          </Text>
          <Text variant="caption" tone="muted">
            {Platform.OS === 'web'
              ? 'Saved locally, but browser notification delivery is unavailable here.'
              : 'Native apps schedule upcoming training days; notification access is controlled by the system.'}
          </Text>
          <View className="mt-2 flex-row items-center justify-between">
            <Switch
              accessibilityLabel="Workout-day reminder"
              value={workoutReminderEnabled}
              disabled={loading || saving || workoutPreferences === null}
              onValueChange={(value) => void handleToggleWorkoutReminder(value)}
              trackColor={{ true: ACCENT, false: tokens.surfaceElevated }}
            />
            <SettingsStatusPill
              label={workoutReminderEnabled ? 'On' : 'Off'}
              tone={workoutReminderEnabled ? 'accent' : 'neutral'}
              accentColor={ACCENT}
            />
          </View>
          <View className="mt-2 flex-row items-center gap-2">
            <TextInput
              accessibilityLabel="Workout reminder time"
              className="w-24 rounded-xl border px-3 py-2 text-sm"
              style={{
                minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : undefined,
                borderColor: tokens.border,
                backgroundColor: tokens.surfaceElevated,
                color: tokens.text,
              }}
              value={workoutReminderTimeInput}
              placeholder="07:00"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              editable={!loading && !saving && workoutPreferences !== null}
              onChangeText={(value) => {
                setError(null);
                setSavedNote(null);
                setWorkoutReminderTimeInput(value);
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save workout reminder time"
              className="justify-center rounded-full px-4 py-2"
              style={{
                backgroundColor: `${ACCENT}18`,
                opacity: loading || saving ? 0.5 : 1,
                minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : undefined,
              }}
              disabled={loading || saving || workoutPreferences === null}
              onPress={() => void handleSaveWorkoutReminderTime()}
            >
              <Text variant="bodyMd" className="font-bold" style={{ color: accentText }}>
                {saving ? 'Saving…' : 'Save'}
              </Text>
            </Pressable>
          </View>
        </View>

        <ValidationError message={error} />
        {savedNote ? (
          <Text className="mt-2 text-sm" style={{ color: tokens.textMuted }}>
            {savedNote}
          </Text>
        ) : null}
      </SettingsGroup>
    </ScreenSection>
  );
}
