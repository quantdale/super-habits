import { View } from 'react-native';
import { Button } from '@/core/ui/Button';
import {
  SettingsFields,
  SettingsGroup,
  SettingsRow,
  SettingsSectionHeading,
} from './SettingsSharedUi';
import { NumberStepperField } from '@/core/ui/NumberStepperField';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { ValidationError } from '@/core/ui/ValidationError';
import { POMODORO_SECTION_KEY, SECTION_COLORS } from '@/constants/sectionColors';
import type { PomodoroSettings } from '@/features/pomodoro/pomodoro.domain';
import { buildPomodoroForm, formatPomodoroSummary, type PomodoroFormState } from './settingsShared';

type SettingsPomodoroSectionProps = {
  pomodoroSettings: PomodoroSettings;
  pomodoroForm: PomodoroFormState;
  pomodoroLoading: boolean;
  pomodoroSaving: boolean;
  pomodoroError: string | null;
  onFieldChange: (field: keyof PomodoroFormState, value: string) => void;
  onSave: () => void;
  onRevert: () => void;
};

export function SettingsPomodoroSection({
  pomodoroSettings,
  pomodoroForm,
  pomodoroLoading,
  pomodoroSaving,
  pomodoroError,
  onFieldChange,
  onSave,
  onRevert,
}: SettingsPomodoroSectionProps) {
  const saved = buildPomodoroForm(pomodoroSettings);
  const changed = (Object.keys(saved) as (keyof typeof saved)[]).some(
    (field) => pomodoroForm[field] !== saved[field],
  );

  return (
    <ScreenSection>
      <SettingsSectionHeading
        title="Focus defaults"
        accentColor={SECTION_COLORS[POMODORO_SECTION_KEY]}
      />
      <SettingsGroup accentColor={SECTION_COLORS[POMODORO_SECTION_KEY]}>
        <SettingsRow
          first
          label="Saved timer sequence"
          value={
            pomodoroLoading
              ? 'Loading saved timer defaults...'
              : formatPomodoroSummary(pomodoroSettings)
          }
          explanation="Used when a new focus session starts. The Android and iOS apps can also alert you when the timer ends; browsers do not."
          last
        />

        <SettingsFields>
          <NumberStepperField
            label="Focus minutes"
            value={pomodoroForm.focusMinutes}
            onChange={(value) => {
              onFieldChange('focusMinutes', value);
            }}
            min={1}
            max={120}
            accentColor={SECTION_COLORS[POMODORO_SECTION_KEY]}
          />
          <NumberStepperField
            label="Short break minutes"
            value={pomodoroForm.shortBreakMinutes}
            onChange={(value) => {
              onFieldChange('shortBreakMinutes', value);
            }}
            min={1}
            max={60}
            accentColor={SECTION_COLORS[POMODORO_SECTION_KEY]}
          />
          <NumberStepperField
            label="Long break minutes"
            value={pomodoroForm.longBreakMinutes}
            onChange={(value) => {
              onFieldChange('longBreakMinutes', value);
            }}
            min={1}
            max={120}
            accentColor={SECTION_COLORS[POMODORO_SECTION_KEY]}
          />
          <NumberStepperField
            label="Focus sessions before long break"
            value={pomodoroForm.sessionsBeforeLongBreak}
            onChange={(value) => {
              onFieldChange('sessionsBeforeLongBreak', value);
            }}
            min={2}
            max={10}
            accentColor={SECTION_COLORS[POMODORO_SECTION_KEY]}
          />
        </SettingsFields>

        <ValidationError message={pomodoroError} />

        {/* One primary action per state (§4.5): the save is the section's loud
            control and spans the row; Revert is a quiet full-width ghost under
            it. Two half-width buttons clipped their labels at 360/390. */}
        <View className="mt-2 gap-2">
          <Button
            label={pomodoroSaving ? 'Saving...' : 'Save timer defaults'}
            onPress={onSave}
            disabled={pomodoroLoading || pomodoroSaving}
            color={SECTION_COLORS[POMODORO_SECTION_KEY]}
            fullWidth
          />
          {changed ? (
            <Button
              label="Revert"
              variant="ghost"
              onPress={onRevert}
              disabled={pomodoroLoading || pomodoroSaving}
              fullWidth
            />
          ) : null}
        </View>
      </SettingsGroup>
    </ScreenSection>
  );
}
