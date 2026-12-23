import { Text } from '@/core/ui/Text';
import { View } from 'react-native';
import {
  useMotionPreference,
  setMotionPreference,
  useReducedMotion,
  type MotionPreference,
} from '@/core/theme/motion';
import { useAppTheme } from '@/core/providers/themeContext';
import { BooleanSwitch } from '@/core/ui/BooleanSwitch';
import { PillChip } from '@/core/ui/PillChip';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { spacing } from '@/core/theme/designTokens';
import { REWARD_COLORS } from '@/constants/sectionColors';
import {
  emitRewardFeedback,
  setRewardFeedbackPreferences,
  useRewardFeedbackPreferences,
} from '@/lib/rewardFeedback';
import { SettingsGroup, SettingsRow, SettingsSectionHeading } from './SettingsSharedUi';

const MOTION_OPTIONS: { value: MotionPreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'reduced', label: 'Reduced' },
  { value: 'full', label: 'Full' },
];

const MOTION_DESCRIPTIONS: Record<MotionPreference, string> = {
  system: 'Follow your device Reduce Motion setting automatically.',
  reduced: 'Minimize animation everywhere in SuperHabits.',
  full: 'Allow all motion and transitions.',
};

/**
 * Settings → Accessibility (Playful Momentum §7: bold group titles, rows in
 * `depth.flat` groups, no narration paragraphs).
 *
 * Motion persists exclusively through `setMotionPreference` (it writes
 * AsyncStorage itself) and is read through a subscription, because a reload with
 * Settings open mounts this section before the stored value has loaded.
 *
 * Haptics and Reward sounds are plain on/off settings, so each is one
 * `role="switch"` like the reminders. Turning one on plays a preview of it.
 */
export function SettingsAccessibilitySection() {
  const { tokens } = useAppTheme();
  const preference = useMotionPreference();
  const reducedMotionActive = useReducedMotion();
  const rewardFeedback = useRewardFeedbackPreferences();
  const switchTrack = { true: REWARD_COLORS.accent, false: tokens.surfaceElevated };
  const effectiveMotion =
    preference === 'system' ? (reducedMotionActive ? 'reduced' : 'full') : preference;

  return (
    <>
      <ScreenSection>
        <SettingsSectionHeading
          eyebrow="Accessibility & feedback"
          title="Motion"
          accentColor={tokens.textMuted}
        />
        <SettingsGroup>
          <View style={{ paddingBottom: spacing.md }}>
            <Text variant="bodyMd" className="font-bold">
              Reduce motion
            </Text>
            <View className="mt-2 flex-row flex-wrap">
              {MOTION_OPTIONS.map((option) => (
                <PillChip
                  key={option.value}
                  label={option.label}
                  active={preference === option.value}
                  color={tokens.text}
                  onPress={() => setMotionPreference(option.value)}
                />
              ))}
            </View>
          </View>

          {/* SUR-08: one row states the effective motion; the old
              `Current selection` + `Active behavior` pair narrated the same
              preference twice. Nothing in the app depends on animations
              playing, so the guarantee sits in Details. */}
          <SettingsRow
            label="Effective motion"
            value={
              effectiveMotion === 'reduced'
                ? 'Animations are minimized right now; state changes stay instant.'
                : 'Animations play at full motion right now.'
            }
            explanation={`Motion setting: ${MOTION_DESCRIPTIONS[preference]} Nothing in the app depends on animations playing.`}
            statusLabel={effectiveMotion}
            accentColor={tokens.textMuted}
            last
          />
        </SettingsGroup>
      </ScreenSection>

      <ScreenSection>
        <SettingsSectionHeading title="Reward feedback" accentColor={REWARD_COLORS.accent} />
        <SettingsGroup accentColor={REWARD_COLORS.accent}>
          <SettingsRow
            label="Haptics"
            value={
              rewardFeedback.haptics
                ? 'Vibration feedback is on for completions and milestones.'
                : 'Vibration feedback is off. Rewards are visual only.'
            }
            explanation="A routine check-off gets a light tap; quests, streak milestones, a complete day, a badge or a level get the stronger pattern."
            control={
              <BooleanSwitch
                accessibilityLabel="Haptics"
                value={rewardFeedback.haptics}
                onValueChange={(enabled) => {
                  setRewardFeedbackPreferences({ haptics: enabled });
                  if (enabled) emitRewardFeedback('light');
                }}
                trackColor={switchTrack}
              />
            }
            first
          />
          <SettingsRow
            label="Reward sounds"
            value={
              rewardFeedback.sound
                ? 'Quest and level rewards play a short tone.'
                : 'All reward sounds are off.'
            }
            explanation="Check-offs stay silent; only quest, streak, day, badge and level rewards play a tone."
            control={
              <BooleanSwitch
                accessibilityLabel="Reward sounds"
                value={rewardFeedback.sound}
                onValueChange={(enabled) => {
                  setRewardFeedbackPreferences({ sound: enabled });
                  if (enabled) emitRewardFeedback('success');
                }}
                trackColor={switchTrack}
              />
            }
            last
          />
        </SettingsGroup>
      </ScreenSection>
    </>
  );
}
