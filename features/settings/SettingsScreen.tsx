import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { MODULE_TILES } from '@/constants/sectionColors';
import { useAppBootstrapState } from '@/core/providers/appBootstrapContext';
import { useAppTheme } from '@/core/providers/themeContext';
import { getRestorePreview, restoreFromRemoteBackup } from '@/core/sync/restore.coordinator';
import type { RestorePreview } from '@/core/sync/restore.types';
import { syncEngine } from '@/core/sync/sync.engine';
import { describeRestoredCounts } from '@/core/backup/backupRestore';
import { resolveBackupGenerationConflictKeepLocal } from '@/core/backup/backupConflictResolution';
import { Screen } from '@/core/ui/Screen';
import { SectionErrorBoundary } from '@/core/ui/SectionErrorBoundary';
import { spacing, radius, size } from '@/core/theme/designTokens';
import { DEFAULT_GOAL, getCalorieGoal, setCalorieGoal } from '@/features/calories/calories.data';
import type { CalorieGoal } from '@/features/calories/types';
import { getPomodoroSettings, savePomodoroSettings } from '@/features/pomodoro/pomodoro.data';
import { DEFAULT_SETTINGS, type PomodoroSettings } from '@/features/pomodoro/pomodoro.domain';
import { validateCalorieGoal, validatePomodoroSettings } from '@/lib/validation';
import { maybeLoadRestorePreviewForSettings } from '@/features/settings/settingsRestorePreview';
import { SettingsAccessibilitySection } from '@/features/settings/SettingsAccessibilitySection';
import { SettingsAppearanceSection } from '@/features/settings/SettingsAppearanceSection';
import { SettingsAboutSection } from '@/features/settings/SettingsAboutSection';
import { SettingsBackupSection } from '@/features/settings/SettingsBackupSection';
import { SettingsLocalOnlyBackupSection } from '@/features/settings/SettingsLocalOnlyBackupSection';
import { isCloudAccountEnabled } from '@/lib/cloudAccount';
import { SettingsPortableSection } from '@/features/settings/SettingsPortableSection';
import { SettingsCaloriesSection } from '@/features/settings/SettingsCaloriesSection';
import { SettingsDeveloperSection } from '@/features/settings/SettingsDeveloperSection';
import { SettingsPomodoroSection } from '@/features/settings/SettingsPomodoroSection';
import { SettingsNotificationsSection } from '@/features/settings/SettingsNotificationsSection';
import { SettingsWorkoutSection } from '@/features/settings/SettingsWorkoutSection';
import { SettingsAssistantSection } from '@/features/assistant/SettingsAssistantSection';
import {
  buildCalorieGoalForm,
  buildPomodoroForm,
  describeOutboxStatus,
  type CalorieGoalFormState,
  type OutboxSummary,
  type PomodoroFormState,
} from '@/features/settings/settingsShared';

type SettingsScreenProps = {
  visible: boolean;
  onRequestClose: () => void;
  onOpenAssistant?: () => void;
};

/**
 * Momentum Mosaic Settings modal organized into 5 clear groups:
 *   1. Appearance & Themes (System / Light / Dark segmented selector + 2-column 14-theme swatches)
 *   2. Interaction & Accessibility (motion, haptics/sounds, reminders, focus, workout, nutrition)
 *   3. AI Assistant (optional BYOM provider profiles, keys, and models)
 *   4. Portable Data & Backup (local-only / optional cloud status + Portable Backup v3)
 *   5. Privacy & App Info (local-first privacy statement, version, dev diagnostics when `__DEV__`)
 */
export function SettingsScreen({ visible, onRequestClose, onOpenAssistant }: SettingsScreenProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const { mode, resolvedTheme, themeId, setMode, setTheme, tokens } = useAppTheme();
  const {
    authBootstrapReady,
    accountState,
    protectAccount,
    verifyAccountProtection,
    resendAccountProtection,
    requestAccountRecovery,
    verifyAccountRecovery,
    resendAccountRecovery,
  } = useAppBootstrapState();
  const cloudAccountEnabled = isCloudAccountEnabled();
  const [outboxSummary, setOutboxSummary] = useState<OutboxSummary>(() =>
    describeOutboxStatus(syncEngine.getPendingCount(), syncEngine.getStatus()),
  );
  const [restorePreview, setRestorePreview] = useState<RestorePreview | null>(null);
  const [restoreLoading, setRestoreLoading] = useState(true);
  const [restoreRunning, setRestoreRunning] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [resolvingBackupConflict, setResolvingBackupConflict] = useState(false);
  const [backupConflictError, setBackupConflictError] = useState<string | null>(null);
  const [restoredCounts, setRestoredCounts] = useState<{ entity: string; count: number }[] | null>(
    null,
  );
  const [pomodoroSettings, setPomodoroSettingsState] = useState<PomodoroSettings>(DEFAULT_SETTINGS);
  const [pomodoroForm, setPomodoroForm] = useState<PomodoroFormState>(
    buildPomodoroForm(DEFAULT_SETTINGS),
  );
  const [pomodoroLoading, setPomodoroLoading] = useState(true);
  const [pomodoroSaving, setPomodoroSaving] = useState(false);
  const [pomodoroError, setPomodoroError] = useState<string | null>(null);
  const [calorieGoal, setCalorieGoalState] = useState<CalorieGoal>(DEFAULT_GOAL);
  const [calorieGoalForm, setCalorieGoalForm] = useState<CalorieGoalFormState>(
    buildCalorieGoalForm(DEFAULT_GOAL),
  );
  const [calorieGoalLoading, setCalorieGoalLoading] = useState(true);
  const [calorieGoalSaving, setCalorieGoalSaving] = useState(false);
  const [calorieGoalError, setCalorieGoalError] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      setOutboxSummary(describeOutboxStatus(syncEngine.getPendingCount(), syncEngine.getStatus()));
    };
    refresh();
    const intervalId = setInterval(refresh, 5_000);
    return () => clearInterval(intervalId);
  }, []);

  const loadRestorePreview = useCallback(async (options?: { preserveError?: boolean }) => {
    setRestoreLoading(true);
    try {
      const preview = await getRestorePreview();
      setRestorePreview(preview);
      if (!options?.preserveError) {
        setRestoreError(null);
      }
    } catch (err) {
      console.error('[SettingsScreen] getRestorePreview failed', err);
      setRestoreError('Unable to load backup status right now.');
    } finally {
      setRestoreLoading(false);
    }
  }, []);

  const handleResolveBackupConflict = useCallback(async () => {
    setResolvingBackupConflict(true);
    setBackupConflictError(null);
    try {
      await resolveBackupGenerationConflictKeepLocal();
      await loadRestorePreview();
      setOutboxSummary(describeOutboxStatus(syncEngine.getPendingCount(), syncEngine.getStatus()));
    } catch (err) {
      console.error('[SettingsScreen] backup conflict resolution failed', err);
      setBackupConflictError(
        err instanceof Error ? err.message : 'Unable to resolve the backup conflict right now.',
      );
    } finally {
      setResolvingBackupConflict(false);
    }
  }, [loadRestorePreview]);

  const loadPomodoroDefaults = useCallback(async () => {
    setPomodoroLoading(true);
    try {
      const nextSettings = await getPomodoroSettings();
      setPomodoroSettingsState(nextSettings);
      setPomodoroForm(buildPomodoroForm(nextSettings));
      setPomodoroError(null);
    } catch (err) {
      console.error('[SettingsScreen] getPomodoroSettings failed', err);
      setPomodoroError('Unable to load timer defaults right now.');
    } finally {
      setPomodoroLoading(false);
    }
  }, []);

  const loadCalorieDefaults = useCallback(async () => {
    setCalorieGoalLoading(true);
    try {
      const nextGoal = await getCalorieGoal();
      setCalorieGoalState(nextGoal);
      setCalorieGoalForm(buildCalorieGoalForm(nextGoal));
      setCalorieGoalError(null);
    } catch (err) {
      console.error('[SettingsScreen] getCalorieGoal failed', err);
      setCalorieGoalError('Unable to load nutrition defaults right now.');
    } finally {
      setCalorieGoalLoading(false);
    }
  }, []);

  const reloadRestoredDefaults = useCallback(() => {
    void loadPomodoroDefaults();
    void loadCalorieDefaults();
  }, [loadPomodoroDefaults, loadCalorieDefaults]);

  useEffect(() => {
    if (!visible) return;
    void Promise.resolve().then(() => {
      void maybeLoadRestorePreviewForSettings({
        authBootstrapReady,
        loadRestorePreview,
        onAuthBootstrapping: () => {
          setRestoreLoading(true);
          setRestoreError(null);
        },
      });
      void loadPomodoroDefaults();
      void loadCalorieDefaults();
    });
  }, [
    visible,
    authBootstrapReady,
    accountState.status,
    accountState.canRecoverExisting,
    accountState.canRecoverOwner,
    loadCalorieDefaults,
    loadPomodoroDefaults,
    loadRestorePreview,
  ]);

  const handleRestore = async () => {
    setRestoreRunning(true);
    setRestoreError(null);
    setRestoredCounts(null);
    try {
      const result = await restoreFromRemoteBackup();
      if (result.status === 'blocked') {
        setRestoreError(result.preview.eligibility.message);
      } else if (result.status === 'invalid') {
        setRestoreError(
          `${result.message}${
            result.diagnostics.length > 0 ? ` (${result.diagnostics.slice(0, 3).join('; ')})` : ''
          }`,
        );
      } else {
        setRestoredCounts(
          describeRestoredCounts(result.importedCounts).map(({ entity, count }) => ({
            entity,
            count,
          })),
        );
        reloadRestoredDefaults();
      }
      await loadRestorePreview({ preserveError: true });
    } catch (err) {
      console.error('[SettingsScreen] restoreFromRemoteBackup failed', err);
      setRestoreError('Restore failed. Your current local data was left unchanged.');
    } finally {
      setRestoreRunning(false);
    }
  };

  const handleSavePomodoroDefaults = async () => {
    const nextError = validatePomodoroSettings(
      pomodoroForm.focusMinutes,
      pomodoroForm.shortBreakMinutes,
      pomodoroForm.longBreakMinutes,
      pomodoroForm.sessionsBeforeLongBreak,
    );
    if (nextError) {
      setPomodoroError(nextError);
      return;
    }

    const nextSettings: PomodoroSettings = {
      focusMinutes: Number(pomodoroForm.focusMinutes.trim()),
      shortBreakMinutes: Number(pomodoroForm.shortBreakMinutes.trim()),
      longBreakMinutes: Number(pomodoroForm.longBreakMinutes.trim()),
      sessionsBeforeLongBreak: Number(pomodoroForm.sessionsBeforeLongBreak.trim()),
    };

    setPomodoroSaving(true);
    try {
      await savePomodoroSettings(nextSettings);
      setPomodoroSettingsState(nextSettings);
      setPomodoroForm(buildPomodoroForm(nextSettings));
      setPomodoroError(null);
    } catch (err) {
      console.error('[SettingsScreen] savePomodoroSettings failed', err);
      setPomodoroError('Unable to save timer defaults right now.');
    } finally {
      setPomodoroSaving(false);
    }
  };

  const handleSaveCalorieGoal = async () => {
    const nextError = validateCalorieGoal(
      calorieGoalForm.calories,
      calorieGoalForm.protein,
      calorieGoalForm.carbs,
      calorieGoalForm.fats,
    );
    if (nextError) {
      setCalorieGoalError(nextError);
      return;
    }

    const nextGoal: CalorieGoal = {
      calories: Number(calorieGoalForm.calories.trim()),
      protein: Number(calorieGoalForm.protein.trim()),
      carbs: Number(calorieGoalForm.carbs.trim()),
      fats: Number(calorieGoalForm.fats.trim()),
    };

    setCalorieGoalSaving(true);
    try {
      await setCalorieGoal(nextGoal);
      setCalorieGoalState(nextGoal);
      setCalorieGoalForm(buildCalorieGoalForm(nextGoal));
      setCalorieGoalError(null);
    } catch (err) {
      console.error('[SettingsScreen] setCalorieGoal failed', err);
      setCalorieGoalError('Unable to save nutrition defaults right now.');
    } finally {
      setCalorieGoalSaving(false);
    }
  };

  const handlePomodoroFieldChange = (field: keyof PomodoroFormState, value: string) => {
    setPomodoroError(null);
    setPomodoroForm((current) => ({ ...current, [field]: value }));
  };

  const handlePomodoroRevert = () => {
    setPomodoroError(null);
    setPomodoroForm(buildPomodoroForm(pomodoroSettings));
  };

  const handleCalorieFieldChange = (field: keyof CalorieGoalFormState, value: string) => {
    setCalorieGoalError(null);
    setCalorieGoalForm((current) => ({ ...current, [field]: value }));
  };

  const handleCalorieRevert = () => {
    setCalorieGoalError(null);
    setCalorieGoalForm(buildCalorieGoalForm(calorieGoal));
  };

  const mainSections = (
    <View style={{ flex: isWide ? 1 : undefined, minWidth: 0 }}>
      {/* 1. Appearance & Themes */}
      <SettingsAppearanceSection
        mode={mode}
        resolvedTheme={resolvedTheme}
        themeId={themeId}
        onSelectMode={setMode}
        onSelectTheme={setTheme}
      />

      {/* 2. Interaction & Accessibility */}
      <SettingsAccessibilitySection />
      <SettingsNotificationsSection />
      <SettingsPomodoroSection
        pomodoroSettings={pomodoroSettings}
        pomodoroForm={pomodoroForm}
        pomodoroLoading={pomodoroLoading}
        pomodoroSaving={pomodoroSaving}
        pomodoroError={pomodoroError}
        onFieldChange={handlePomodoroFieldChange}
        onSave={handleSavePomodoroDefaults}
        onRevert={handlePomodoroRevert}
      />
      <SettingsWorkoutSection />
      <SettingsCaloriesSection
        calorieGoal={calorieGoal}
        calorieGoalForm={calorieGoalForm}
        calorieGoalLoading={calorieGoalLoading}
        calorieGoalSaving={calorieGoalSaving}
        calorieGoalError={calorieGoalError}
        onFieldChange={handleCalorieFieldChange}
        onSave={handleSaveCalorieGoal}
        onRevert={handleCalorieRevert}
      />

      {/* 3. AI Assistant */}
      <SectionErrorBoundary label="Assistant">
        <SettingsAssistantSection
          onOpenAssistant={
            onOpenAssistant
              ? () => {
                  onRequestClose();
                  onOpenAssistant();
                }
              : undefined
          }
        />
      </SectionErrorBoundary>

      {/* 4. Portable Data & Backup */}
      {cloudAccountEnabled ? (
        <SettingsBackupSection
          outboxSummary={outboxSummary}
          restorePreview={restorePreview}
          restoreLoading={restoreLoading}
          restoreRunning={restoreRunning}
          restoreError={restoreError}
          restoredCounts={restoredCounts}
          onRestore={handleRestore}
          onResolveBackupConflict={handleResolveBackupConflict}
          resolvingBackupConflict={resolvingBackupConflict}
          backupConflictError={backupConflictError}
          accountState={accountState}
          onProtectAccount={protectAccount}
          onVerifyAccountProtection={verifyAccountProtection}
          onResendAccountProtection={resendAccountProtection}
          onRequestAccountRecovery={requestAccountRecovery}
          onVerifyAccountRecovery={verifyAccountRecovery}
          onResendAccountRecovery={resendAccountRecovery}
        />
      ) : (
        <SettingsLocalOnlyBackupSection />
      )}
      <SectionErrorBoundary label="Portable backup">
        <SettingsPortableSection onRestored={reloadRestoredDefaults} />
      </SectionErrorBoundary>
    </View>
  );

  const infoSections = (
    <View style={isWide ? { width: 340, flexShrink: 0, gap: spacing.lg } : { gap: spacing.lg }}>
      {/* 5. Privacy & App Info */}
      <SettingsAboutSection />
      {__DEV__ ? <SettingsDeveloperSection /> : null}
    </View>
  );

  return (
    <Screen scroll>
      {/* Momentum Mosaic page header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: spacing.md,
          marginBottom: spacing.xl,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <View className="flex-row items-center" style={{ gap: spacing.xs + 2 }}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no"
              aria-hidden
              style={{
                width: 8,
                height: 8,
                borderRadius: radius.full,
                backgroundColor: MODULE_TILES.assistant.tile,
              }}
            />
            <Text
              variant="label"
              tone="muted"
              style={{ textTransform: 'uppercase', letterSpacing: 0.9 }}
            >
              Personal / Settings
            </Text>
          </View>
          <Text variant="titleLg" className="mt-1">
            Settings
          </Text>
          <Text variant="bodyMd" tone="muted" className="mt-0.5">
            Make this space yours.
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close settings"
          className="flex-row items-center"
          style={{
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: tokens.border,
            backgroundColor: tokens.surface,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            minHeight: size.touchTargetMin,
            gap: spacing.xs,
          }}
          onPress={onRequestClose}
        >
          <MaterialIcons name="arrow-back" size={18} color={tokens.textMuted} />
          <Text variant="bodyMd" className="font-bold">
            Back
          </Text>
        </Pressable>
      </View>

      {isWide ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xl }}>
          {mainSections}
          {infoSections}
        </View>
      ) : (
        <>
          {mainSections}
          {infoSections}
        </>
      )}
    </Screen>
  );
}
