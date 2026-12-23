import { MaterialIcons } from '@expo/vector-icons';
import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { BooleanSwitch as Switch } from '@/core/ui/BooleanSwitch';
import { useAppTheme } from '@/core/providers/themeContext';
import { readableAccent } from '@/core/theme/contrast';
import { useAppBootstrapState } from '@/core/providers/appBootstrapContext';

import { Button } from '@/core/ui/Button';
import { ValidationError } from '@/core/ui/ValidationError';
import { exportPortableBackup } from '@/core/portable/portableExport';
import {
  confirmPortableImport,
  describePortableCounts,
  preparePortableImport,
} from '@/core/portable/portableImport';
import {
  isNativePortablePlatform,
  pickPortableFileNative,
  readPickedPortableFileWeb,
  savePortableFileNative,
  savePortableFileOnWeb,
} from '@/core/portable/portableFileIo';
import type { PortableBackupFile, PortableImportPreview } from '@/core/portable/portable.types';
import {
  describeLastPortableExport,
  readLastPortableExportAt,
  recordPortableExport,
} from '@/core/portable/portableExportHistory';
import { nowIso } from '@/lib/time';
import { inspectLocalAccountDataState } from '@/core/auth/account.data';
import { isDeviceEmptyForPortableImport } from '@/core/backup/backupRestore';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { SettingsGroup, SettingsRow, SettingsSectionHeading } from './SettingsSharedUi';

const PORTABLE_ACCENT = '#0f766e';

export function SettingsPortableSection({ onRestored }: { onRestored: () => void }) {
  const { tokens } = useAppTheme();
  const { refreshAccountState } = useAppBootstrapState();
  const [exporting, setExporting] = useState(false);
  const [includeAiConversations, setIncludeAiConversations] = useState(false);
  const [importing, setImporting] = useState(false);
  const [validating, setValidating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PortableImportPreview | null>(null);
  const [pendingFile, setPendingFile] = useState<PortableBackupFile | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [deviceEmpty, setDeviceEmpty] = useState<boolean | null>(null);
  // undefined until read, so "no export" never flashes before a real date.
  const [lastExportAt, setLastExportAt] = useState<string | null | undefined>(undefined);
  const [storagePersisted, setStoragePersisted] = useState<
    'granted' | 'best_effort' | 'unsupported'
  >('unsupported');
  const webFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (
      Platform.OS !== 'web' ||
      typeof navigator === 'undefined' ||
      !navigator.storage?.persisted
    ) {
      return;
    }
    let cancelled = false;
    void navigator.storage
      .persisted()
      .then((persisted) => {
        if (!cancelled) setStoragePersisted(persisted ? 'granted' : 'best_effort');
      })
      .catch(() => {
        if (!cancelled) setStoragePersisted('unsupported');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRequestPersistentStorage = useCallback(async () => {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return;
    }
    try {
      const granted = await navigator.storage.persist();
      setStoragePersisted(granted ? 'granted' : 'best_effort');
    } catch {
      setStoragePersisted('best_effort');
    }
  }, []);

  // Portable import is the OFFLINE path: its eligibility is the semantic
  // device emptiness used by the import gate itself (all user tables +
  // outbox), NOT the cloud-restore eligibility — portable import must work
  // on devices without Supabase or remote rows. Unowned synthetic settings
  // intents do not count (RA-BKP-01): a preference change on a local-only
  // build must never disable import. The authoritative gate is re-checked
  // inside the import transaction.
  useEffect(() => {
    let cancelled = false;
    void inspectLocalAccountDataState()
      .then((local) => {
        if (!cancelled) setDeviceEmpty(isDeviceEmptyForPortableImport(local));
      })
      .catch(() => {
        if (!cancelled) setDeviceEmpty(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void readLastPortableExportAt().then((at) => {
      if (!cancelled) setLastExportAt(at);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const lastExport = describeLastPortableExport(lastExportAt ?? null, new Date(nowIso()));

  // While the emptiness probe is loading, allow the attempt: the pipeline
  // re-checks before any write.
  const importDisabled = exporting || importing || validating || deviceEmpty === false;

  const handleExport = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    setError(null);
    setMessage(null);
    try {
      const result = await exportPortableBackup({ includeAiConversations });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (isNativePortablePlatform()) {
        await savePortableFileNative(result.fileName, result.json);
        setMessage(`Backup exported: ${result.fileName}.`);
      } else {
        savePortableFileOnWeb(result.fileName, result.json);
        setMessage(
          `Backup exported: ${result.fileName} (${(result.byteLength / 1024).toFixed(1)} KB).`,
        );
      }
      const exportedAt = nowIso();
      setLastExportAt(exportedAt);
      await recordPortableExport(exportedAt);
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : 'Export failed. Your data was not changed.',
      );
    } finally {
      setExporting(false);
    }
  }, [exporting, includeAiConversations]);

  const runImportPreparation = useCallback(async (fileName: string, text: string) => {
    setValidating(true);
    setError(null);
    setMessage(null);
    try {
      const outcome = await preparePortableImport({ fileName, text });
      if (outcome.status === 'rejected') {
        setError(outcome.message);
        setPreview(null);
        setPendingFile(null);
        setSelectedFileName(null);
        return;
      }
      setSelectedFileName(fileName);
      setPreview(outcome.preview);
      setPendingFile(outcome.file);
    } catch (prepareError) {
      setError(
        prepareError instanceof Error
          ? prepareError.message
          : 'The file could not be read. Nothing was changed.',
      );
      setPreview(null);
      setPendingFile(null);
      setSelectedFileName(null);
    } finally {
      setValidating(false);
    }
  }, []);

  // A new pick REPLACES the armed file: an unreadable selection must disarm the
  // previous preview, otherwise Import would still restore the earlier file
  // while the error message describes the file the user just chose.
  const discardPendingImport = useCallback(() => {
    setPreview(null);
    setPendingFile(null);
    setSelectedFileName(null);
  }, []);

  const handlePickWeb = useCallback(
    async (file: File) => {
      discardPendingImport();
      const read = await readPickedPortableFileWeb(file);
      if ('error' in read) {
        setError(read.error);
        return;
      }
      await runImportPreparation(read.name, read.text);
    },
    [discardPendingImport, runImportPreparation],
  );

  const handlePickNative = useCallback(async () => {
    if (importing || validating) return;
    setError(null);
    setMessage(null);
    try {
      const picked = await pickPortableFileNative();
      if (picked === null) return; // user cancelled the picker, keep the preview
      discardPendingImport();
      if ('error' in picked) {
        setError(picked.error);
        return;
      }
      await runImportPreparation(picked.name, picked.text);
    } catch (pickError) {
      discardPendingImport();
      setError(pickError instanceof Error ? pickError.message : 'The file could not be selected.');
    }
  }, [discardPendingImport, importing, validating, runImportPreparation]);

  const handleCancelImport = useCallback(() => {
    setPreview(null);
    setPendingFile(null);
    setSelectedFileName(null);
    setError(null);
  }, []);

  const handleConfirmImport = useCallback(async () => {
    if (!preview || !pendingFile || importing) return;
    setImporting(true);
    setError(null);
    setMessage(null);
    try {
      // `pendingFile` is the fully validated file from the prepare step;
      // confirm revalidates emptiness + owner inside the transaction, so a
      // double activation can never import twice.
      const outcome = await confirmPortableImport({ file: pendingFile });
      if (outcome.status === 'restored') {
        onRestored();
        const total = Object.values(outcome.importedCounts).reduce(
          (sum, count) => sum + (count ?? 0),
          0,
        );
        setMessage(`Import complete. ${total.toLocaleString()} records were restored.`);
        setPreview(null);
        setPendingFile(null);
        setSelectedFileName(null);
        // The import changes the local dataset shape (user data + possible
        // import-origin fingerprint), so the account card must re-decide
        // immediately — an imported owner-backed dataset must expose
        // source-account recovery instead of a stale pre-import state.
        void refreshAccountState().catch(() => undefined);
      } else {
        setError(outcome.message);
      }
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : 'Import failed. Your local data was left unchanged.',
      );
    } finally {
      setImporting(false);
    }
  }, [preview, pendingFile, importing, onRestored, refreshAccountState]);

  return (
    <ScreenSection>
      <SettingsSectionHeading title="Portable data" accentColor={PORTABLE_ACCENT} />
      <SettingsGroup accentColor={PORTABLE_ACCENT}>
        <SettingsRow
          first
          last
          label="File backup"
          value="Save a copy, or restore one on an empty device."
          explanation="Works offline and without an account. Import fills an empty device only; it never merges with or replaces existing data."
        />
        {lastExport ? (
          <Text
            variant="bodyMd"
            className="mt-2"
            testID="portable-last-export"
            tone={lastExport.stale ? undefined : 'muted'}
            style={lastExport.stale ? { color: tokens.warningText } : undefined}
          >
            {lastExport.text}
          </Text>
        ) : lastExportAt === null ? (
          <Text variant="bodyMd" tone="muted" className="mt-2">
            No export recorded on this device yet.
          </Text>
        ) : null}

        <View
          className="mt-3 flex-row gap-2 rounded-xl px-3 py-2"
          style={{ backgroundColor: tokens.warningBackground }}
        >
          <MaterialIcons name="lock-open" size={18} color={tokens.warningText} />
          <Text variant="caption" className="flex-1" style={{ color: tokens.warningText }}>
            The file is not encrypted: anyone who has it can read your data. Store it somewhere you
            trust.
          </Text>
        </View>

        <ValidationError message={error} />
        {message ? (
          <View className="mt-2">
            <Text variant="caption" accessibilityRole="alert" style={{ color: tokens.accent }}>
              {message}
            </Text>
          </View>
        ) : null}

        <View className="mt-4 gap-2">
          <View className="flex-row items-center justify-between gap-3">
            <View className="min-w-0 flex-1">
              <Text variant="bodyMd" className="font-semibold" style={{ color: tokens.text }}>
                Include AI conversation history
              </Text>
              <Text variant="caption" tone="muted">
                Off by default. API keys and provider settings are never included.
              </Text>
            </View>
            <Switch
              value={includeAiConversations}
              onValueChange={setIncludeAiConversations}
              accessibilityLabel="Include AI conversation history (API keys are never included)"
              trackColor={{ false: tokens.border, true: PORTABLE_ACCENT }}
            />
          </View>
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={exporting ? 'Exporting...' : 'Export data'}
              onPress={() => void handleExport()}
              disabled={exporting}
              color={PORTABLE_ACCENT}
            />
            <Button
              label={validating ? 'Reading file...' : importing ? 'Importing...' : 'Import data'}
              onPress={() => {
                if (Platform.OS === 'web') {
                  webFileInputRef.current?.click();
                } else {
                  void handlePickNative();
                }
              }}
              disabled={importDisabled}
              variant="ghost"
            />
          </View>
          {deviceEmpty === false ? (
            <Text variant="caption" tone="muted">
              Import is available only on an empty device. This device contains local data, so
              portable import is paused here.
            </Text>
          ) : null}
          {Platform.OS === 'web' && storagePersisted !== 'unsupported' ? (
            <View className="mt-2 border-t pt-3" style={{ borderColor: tokens.border }}>
              <Text variant="caption" tone="muted">
                {storagePersisted === 'granted'
                  ? 'This browser keeps your data until you clear it.'
                  : 'This browser may clear saved data if the device runs low on space.'}
              </Text>
              {storagePersisted === 'best_effort' ? (
                <View className="mt-2 self-start">
                  <Button
                    label="Ask the browser to keep it"
                    variant="ghost"
                    color={readableAccent(tokens.button, tokens.surface)}
                    size="sm"
                    onPress={() => void handleRequestPersistentStorage()}
                  />
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {Platform.OS === 'web' ? (
          <input
            ref={webFileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handlePickWeb(file);
              event.target.value = '';
            }}
          />
        ) : null}

        {preview ? (
          <View
            className="mt-4 rounded-2xl border px-4 py-3"
            style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
          >
            <Text variant="bodyMd" className="font-bold">
              Portable Super Habits backup
            </Text>
            <Text variant="caption" tone="muted" className="mt-1">
              {selectedFileName ?? 'Selected file'}
            </Text>
            {preview.exportedAt ? (
              <Text variant="caption" tone="muted" className="mt-1">
                Created: {new Date(preview.exportedAt).toLocaleString()}
              </Text>
            ) : null}

            <View className="mt-3">
              <Text variant="bodyMd" className="font-bold">
                Contains
              </Text>
              {describePortableCounts(preview.counts).map(({ label, count }) => (
                <Text key={label} variant="caption" tone="muted" className="mt-1">
                  {label}: {count.toLocaleString()}
                </Text>
              ))}
              {preview.aiConversationCount && preview.aiConversationCount > 0 ? (
                <Text variant="caption" tone="muted" className="mt-1">
                  AI conversations: {preview.aiConversationCount.toLocaleString()}
                </Text>
              ) : null}
              <Text variant="caption" tone="muted" className="mt-1">
                Settings: {preview.settingsIncluded ? 'included' : 'not included'}
              </Text>
              <Text variant="caption" tone="muted" className="mt-1">
                Integrity: {preview.integrityVerified ? 'Verified' : 'Failed'}
              </Text>
            </View>

            <View className="mt-3">
              <Text variant="bodyMd" className="font-bold">
                Account compatibility
              </Text>
              <Text variant="caption" tone="muted" className="mt-1">
                {preview.ownerMessage}
              </Text>
              {preview.disclosures.map((disclosure) => (
                <Text key={disclosure} variant="caption" tone="muted" className="mt-1">
                  {disclosure}
                </Text>
              ))}
            </View>

            {preview.warnings.map((warning) => (
              <Text
                key={warning}
                variant="caption"
                className="mt-2"
                style={{ color: tokens.warningText }}
              >
                {warning}
              </Text>
            ))}

            <View className="mt-4 gap-2">
              <Button
                label={importing ? 'Importing...' : 'Import'}
                onPress={() => void handleConfirmImport()}
                disabled={importing}
                color={PORTABLE_ACCENT}
              />
              <Button
                label="Cancel"
                onPress={handleCancelImport}
                disabled={importing}
                variant="ghost"
              />
            </View>
          </View>
        ) : null}
      </SettingsGroup>
    </ScreenSection>
  );
}
