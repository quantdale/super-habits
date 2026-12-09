import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { size } from '@/core/theme/designTokens';
import { SECTION_COLORS } from '@/constants/sectionColors';
import { useAppTheme } from '@/core/providers/themeContext';
import { readableAccent, tintOver } from '@/core/theme/contrast';
import type { WorkoutEffortScale } from '@/core/db/types';
import { enqueueBackupSettingsRecord } from '@/core/sync/syncedMutation';
import {
  getWorkoutPreferences,
  saveWorkoutPreferences,
  type WorkoutPreferences,
} from '@/features/workout/workout.data';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { ValidationError } from '@/core/ui/ValidationError';
import { SettingsGroup, SettingsSectionHeading } from './SettingsSharedUi';

const ACCENT = SECTION_COLORS.workout;

/**
 * Settings → Module Defaults → Workout defaults.
 * Hosts the Workout set effort scale (`Off` / `RIR` / `RPE`), relocated out of
 * Notifications.
 */
export function SettingsWorkoutSection() {
  const { tokens } = useAppTheme();
  const accentText = readableAccent(ACCENT, tintOver(tokens.surfaceElevated, ACCENT, 0.18), 7);
  const [effortScale, setEffortScale] = useState<WorkoutEffortScale>('off');
  const [workoutPreferences, setWorkoutPreferences] = useState<WorkoutPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const prefs = await getWorkoutPreferences();
      setWorkoutPreferences(prefs);
      setEffortScale(prefs.effortScale);
      setError(null);
    } catch (err) {
      console.error('[SettingsWorkoutSection] load failed', err);
      setError('Unable to load workout defaults right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const handleChangeEffortScale = async (nextScale: WorkoutEffortScale) => {
    setSaving(true);
    setError(null);
    setSavedNote(null);
    try {
      // Always merge against latest persisted preferences so changes made in
      // SettingsNotificationsSection during the same visit are never overwritten.
      const current = await getWorkoutPreferences();
      const next: WorkoutPreferences = { ...current, effortScale: nextScale };
      await saveWorkoutPreferences(next);
      setWorkoutPreferences(next);
      setEffortScale(nextScale);
      void enqueueBackupSettingsRecord().catch((err: unknown) =>
        console.warn('[backup] settings enqueue after effort scale change failed', err),
      );
      setSavedNote(
        nextScale === 'off'
          ? 'Set effort scale turned off.'
          : `Set effort scale set to ${nextScale.toUpperCase()}.`,
      );
    } catch (err) {
      console.error('[SettingsWorkoutSection] effort scale save failed', err);
      setError('Unable to save the effort scale right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenSection>
      <SettingsSectionHeading
        eyebrow="Workout defaults"
        title="Training preferences"
        accentColor={ACCENT}
      />
      <SettingsGroup accentColor={ACCENT}>
        <View>
          <Text variant="bodyMd" className="font-bold">
            Set effort scale
          </Text>
          <Text variant="caption" tone="muted">
            Choose an optional scale to record with each guided set. Historical entries keep their
            scale.
          </Text>
          <View className="mt-2 flex-row flex-wrap gap-2">
            {(['off', 'rir', 'rpe'] as WorkoutEffortScale[]).map((scale) => {
              const active = effortScale === scale;
              return (
                <Pressable
                  key={scale}
                  accessibilityRole="button"
                  accessibilityLabel={`Set effort scale ${scale.toUpperCase()}`}
                  accessibilityState={{ selected: active }}
                  disabled={loading || saving || workoutPreferences === null}
                  onPress={() => void handleChangeEffortScale(scale)}
                  className="justify-center rounded-xl border px-3 py-2"
                  style={{
                    minHeight: Platform.OS === 'web' ? size.webTouchTargetMin : undefined,
                    borderColor: active ? ACCENT : tokens.border,
                    backgroundColor: active ? `${ACCENT}18` : tokens.surfaceElevated,
                  }}
                >
                  <Text
                    variant="bodyMd"
                    className="font-bold"
                    style={{ color: active ? accentText : tokens.textMuted }}
                  >
                    {scale === 'off' ? 'Off' : scale.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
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
