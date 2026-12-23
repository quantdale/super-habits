import { Text } from '@/core/ui/Text';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { useAppTheme } from '@/core/providers/themeContext';
import { size } from '@/core/theme/designTokens';
import {
  applyServiceWorkerUpdate,
  onServiceWorkerUpdateApplied,
  onServiceWorkerUpdateAvailable,
} from '@/core/pwa/registerServiceWorker';
import { useConfirmationDialog } from '@/core/ui/useConfirmationDialog';
import { useTightText } from '@/core/ui/useTextScale';
import { waitForPendingLocalWork } from '@/lib/pendingLocalWork';
import {
  allowUnloadWithUnsavedDrafts,
  getUnsavedDraftRevision,
  hasUnsavedDrafts,
} from '@/core/ui/unsavedDrafts';

/**
 * Safety net for a lost activation (audit AREA 9 F4): if the applied event
 * never arrives after SKIP_WAITING, recover with a plain reload instead of
 * leaving the button disabled on "Updating…" forever.
 */
const FALLBACK_RELOAD_MS = 10_000;

/**
 * Upper bound on waiting for in-flight/queued database writes before a
 * reload. A write still pending after this never gets a silent reload: the
 * banner stays and offers a retry instead.
 */
const WRITE_FLUSH_TIMEOUT_MS = 5_000;

type ApplyPhase = 'ready' | 'working' | 'blocked';
type BlockedReason = 'saving' | 'draft';

/**
 * Non-blocking "Update available" banner for the PWA. Appears when a new
 * service worker is waiting; applying it activates the worker and reloads the
 * page once the update takes control. The reload fires only in the tab that
 * pressed Refresh (registerServiceWorker gates the applied event on its
 * applyRequested flag), so first-visit claims and bystander tabs never
 * auto-reload. Native platforms never render it.
 *
 * Local work comes first. A form holding unsaved input (see
 * core/ui/unsavedDrafts.ts) makes Refresh ask before discarding it, and every
 * reload waits for in-flight and queued database writes to settle
 * (lib/pendingLocalWork.ts). If they do not settle in time the page is
 * kept and the banner offers a retry.
 *
 * Stacks above the Command Center launcher (zIndex 80 in
 * CommandCenterProvider) so the launcher never intercepts presses on this
 * banner's actions while an update is pending.
 */
export function UpdateAvailableBanner() {
  const { tokens } = useAppTheme();
  const tight = useTightText();
  const { confirm, confirmationDialog } = useConfirmationDialog();
  const [updateReady, setUpdateReady] = useState(false);
  const [phase, setPhase] = useState<ApplyPhase>('ready');
  const [blockedReason, setBlockedReason] = useState<BlockedReason>('saving');
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** SKIP_WAITING was sent (or there was nothing to activate): only a reload is left. */
  const activationRequestedRef = useRef(false);
  /**
   * Draft revision the user chose "Update anyway" for; null when nothing was
   * confirmed. Input changed after the confirmation is asked about again.
   */
  const discardConfirmedRevisionRef = useRef<number | null>(null);
  const workingRef = useRef(false);

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const block = useCallback((reason: BlockedReason) => {
    workingRef.current = false;
    setBlockedReason(reason);
    setPhase('blocked');
  }, []);

  /** Reload only once pending writes landed and no unconfirmed draft would be lost. */
  const reloadWhenSafe = useCallback(async () => {
    const settled = await waitForPendingLocalWork(WRITE_FLUSH_TIMEOUT_MS);
    if (!settled) {
      block('saving');
      return;
    }
    if (hasUnsavedDrafts() && discardConfirmedRevisionRef.current !== getUnsavedDraftRevision()) {
      block('draft');
      return;
    }
    allowUnloadWithUnsavedDrafts();
    window.location.reload();
  }, [block]);

  useEffect(() => {
    const unsubscribeAvailable = onServiceWorkerUpdateAvailable(() => setUpdateReady(true));
    const unsubscribeApplied = onServiceWorkerUpdateApplied(() => {
      // Gated: this tab requested the update and the new worker now controls
      // it — reload to load fresh assets once local writes have landed.
      clearFallbackTimer();
      void reloadWhenSafe();
    });
    return () => {
      unsubscribeAvailable();
      unsubscribeApplied();
      clearFallbackTimer();
    };
  }, [clearFallbackTimer, reloadWhenSafe]);

  const handleApply = async () => {
    if (workingRef.current) return;
    workingRef.current = true;
    if (hasUnsavedDrafts()) {
      const revision = getUnsavedDraftRevision();
      const confirmed = await confirm({
        title: 'Discard unsaved changes?',
        message:
          'You have unsaved changes in a form. Updating reloads the app, and they will be lost.',
        confirmLabel: 'Update anyway',
        cancelLabel: 'Keep editing',
        confirmVariant: 'danger',
      });
      if (!confirmed) {
        workingRef.current = false;
        return;
      }
      discardConfirmedRevisionRef.current = revision;
    } else {
      discardConfirmedRevisionRef.current = null;
    }
    setPhase('working');

    if (activationRequestedRef.current) {
      await reloadWhenSafe();
      return;
    }
    // Flush BEFORE activation: SKIP_WAITING leads straight to the reload, and
    // the reload would drop a write whose COMMIT has not reached SQLite yet.
    const settled = await waitForPendingLocalWork(WRITE_FLUSH_TIMEOUT_MS);
    if (!settled) {
      block('saving');
      return;
    }
    activationRequestedRef.current = true;
    const hasWaiting = applyServiceWorkerUpdate();
    if (!hasWaiting) {
      // Nothing to activate (another tab applied it, or the worker went
      // redundant): a plain reload lets the browser promote the newest
      // worker instead of posting SKIP_WAITING into the void.
      await reloadWhenSafe();
      return;
    }
    fallbackTimerRef.current = setTimeout(() => {
      fallbackTimerRef.current = null;
      void reloadWhenSafe();
    }, FALLBACK_RELOAD_MS);
  };

  if (!updateReady) return confirmationDialog;

  return (
    <>
      <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0 z-[90] px-3 pb-3">
        <View
          className="flex-row items-center gap-3 px-4 py-3"
          style={{
            flexWrap: tight ? 'wrap' : 'nowrap',
            justifyContent: 'flex-end',
            // §5.7 depth: 2px ring + solid lip edge — no blur shadow.
            borderRadius: 20,
            borderWidth: 2,
            borderColor: tokens.border,
            borderBottomWidth: 4,
            borderBottomColor: tokens.borderStrong,
            backgroundColor: tokens.surface,
          }}
        >
          <View
            className="h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${tokens.accent}16` }}
          >
            <MaterialIcons name="system-update" size={18} color={tokens.accent} />
          </View>
          <View className="flex-1" style={tight ? { flexBasis: '65%' } : null}>
            <Text variant="bodyMd" style={{ color: tokens.text }}>
              Update available
            </Text>
            {phase === 'blocked' ? (
              <Text variant="caption" tone="muted" accessibilityRole="alert">
                {blockedReason === 'saving'
                  ? 'Your latest changes are still saving.'
                  : 'You have unsaved changes.'}
              </Text>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              phase === 'working'
                ? 'Updating app'
                : phase === 'blocked'
                  ? 'Retry app update'
                  : 'Apply app update'
            }
            disabled={phase === 'working'}
            className="items-center justify-center rounded-full px-4 py-2"
            style={{ minHeight: size.webTouchTargetMin, backgroundColor: tokens.accent }}
            onPress={() => void handleApply()}
          >
            <Text variant="label" style={{ color: tokens.textOnAccent }}>
              {phase === 'working' ? 'Updating…' : phase === 'blocked' ? 'Retry' : 'Refresh'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss update banner"
            className="items-center justify-center rounded-full"
            style={{
              width: size.webTouchTargetMin,
              height: size.webTouchTargetMin,
              backgroundColor: tokens.surfaceElevated,
            }}
            onPress={() => setUpdateReady(false)}
          >
            <MaterialIcons name="close" size={18} color={tokens.iconMuted} />
          </Pressable>
        </View>
      </View>
      {confirmationDialog}
    </>
  );
}
