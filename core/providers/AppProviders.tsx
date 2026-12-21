import { type PropsWithChildren, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppState, Modal, Platform, Text, View } from 'react-native';
import { getDatabase, initializeDatabase } from '@/core/db/client';
import { installSimulationDataBridge } from '@/core/simulation/dataBridge';
import { accountCoordinator } from '@/core/auth/accountCoordinator';
import type { AccountActionResult, AccountState } from '@/core/auth/account.types';
import { registerServiceWorker } from '@/core/pwa/registerServiceWorker';
import { syncEngine } from '@/core/sync/sync.engine';
import {
  dismissCurrentRestorePrompt,
  getRestorePreview,
  restoreFromRemoteBackup,
} from '@/core/sync/restore.coordinator';
import { runBackupMaintenance } from '@/core/backup/backupCheckpoint';
import { applyPendingThemeApplication } from '@/core/backup/backupSettings';
import {
  describeDbBootstrapProblem,
  describeDbLockContention,
  type BootstrapProblem,
} from '@/core/providers/bootstrapErrorMessage';
import { withLocalDbTimeout } from '@/core/providers/localDbPhase';
import { acquirePageDbOwnership, type DbOwnership } from '@/core/storage/dbOwnership';
import { downloadRawDatabase } from '@/core/portable/rawDatabaseRecovery';
import { StorageSafetyHost } from '@/core/storage/StorageSafetyHost';
import { withRemoteTimeout } from '@/core/providers/remotePhase';
import {
  createPreviewAdoptionGuard,
  type PreviewAdoptionGuard,
} from '@/core/providers/previewAdoption';
import { resolveRestorePromptOutcome } from '@/core/providers/restorePromptFlow';
import type { RestorePreview } from '@/core/sync/restore.types';
import { InAppNoticeProvider } from '@/core/providers/InAppNoticeProvider';
import { DayRolloverProvider } from '@/core/providers/DayRolloverProvider';
import {
  isRemoteEnabled,
  startSupabaseAutoRefresh,
  stopSupabaseAutoRefresh,
  supabase,
} from '@/lib/supabase';
import { ThemeProvider } from '@/core/providers/ThemeProvider';
import { useAppTheme } from '@/core/providers/themeContext';
import { AppBootstrapStateContext } from '@/core/providers/appBootstrapContext';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { HabitReminderHost } from '@/core/notifications/HabitReminderHost';
import { WorkoutReminderHost } from '@/core/notifications/WorkoutReminderHost';
import { PomodoroCommandBridgeProvider } from '@/features/pomodoro/pomodoroCommandBridge';
// Bootstrap post-hydrate stage: one-time promotion of pre-v20 device-local
// Pomodoro session metadata into the durable columns (see the pipeline call site).
import { migrateLegacySessionMeta } from '@/features/pomodoro/pomodoro.sessionMeta';
import { reconcilePomodoroActiveTimerAtBoot } from '@/features/pomodoro/pomodoro.data';
import { recoverPendingLinkedActions } from '@/core/linked-actions/linkedActions.recovery';
import { pruneSettledLinkedActionHistory } from '@/core/linked-actions/linkedActions.data';

export function AppProviders({ children }: PropsWithChildren) {
  const [dbError, setDbError] = useState<BootstrapProblem | null>(null);
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0);
  const [authBootstrapReady, setAuthBootstrapReady] = useState(false);
  const [syncHydrated, setSyncHydrated] = useState(false);
  const [accountState, setAccountState] = useState<AccountState>({
    status: 'remote_unavailable',
    email: null,
    isAnonymous: null,
    hasOwnerBinding: false,
    hasUserData: false,
    pendingOutboxCount: 0,
    canProtect: false,
    canRecoverExisting: false,
    canRecoverOwner: false,
    canRecoverImportedOwner: false,
    message: 'Account status is loading.',
    resendAvailableAt: null,
  });
  const [restorePreview, setRestorePreview] = useState<RestorePreview | null>(null);
  const [showRestorePrompt, setShowRestorePrompt] = useState(false);
  const [restorePromptBusy, setRestorePromptBusy] = useState(false);
  const [restorePromptError, setRestorePromptError] = useState<string | null>(null);

  /**
   * Monotonic token for account-state tasks. Any newer task (refresh,
   * protection/recovery action, bootstrap retry) invalidates older tasks'
   * settlements so a hung remote phase that finally settles can never
   * overwrite fresher account state (stale-async overwrite class).
   */
  const accountTaskSeqRef = useRef(0);
  /**
   * Cross-tab database ownership (CORR-A-03): held for the app's session and
   * REUSED across bootstrap retries — re-probing while holding our own lock
   * would report ourselves as a competing tab. The claim itself is page-scoped
   * (CORR-A-05, `acquirePageDbOwnership`) so a shell reset that remounts this
   * provider reuses it instead of racing its own asynchronously-released lock.
   */
  const dbOwnershipRef = useRef<DbOwnership | null>(null);
  // Deliberately NO release on unmount (CORR-A-05): `release()` only resolves
  // the lock callback, and the browser frees the Web Lock asynchronously — so
  // unmount-then-remount (browser back/forward resetting the shell) probed
  // against this page's own dying hold and reported `contended`, showing the
  // fatal "already open in another tab" gate for a lock no other tab held.
  // The claim is per page load and dies with the document, which is also
  // safer: the lock is never handed over while this tab is still writing.
  useEffect(
    () => () => {
      dbOwnershipRef.current = null;
    },
    [],
  );
  const beginAccountTask = useCallback(() => ++accountTaskSeqRef.current, []);
  const applyAccountStateIfCurrent = useCallback((taskId: number, state: AccountState) => {
    if (taskId === accountTaskSeqRef.current) setAccountState(state);
  }, []);
  const awaitAccountTask = useCallback(
    async (
      taskId: number,
      task: Promise<AccountState>,
      label: string,
    ): Promise<AccountState | null> => {
      try {
        const state = await task;
        return taskId === accountTaskSeqRef.current ? state : null;
      } catch (e) {
        console.error(`[auth] ${label} settled with an error`, e);
        return null;
      }
    },
    [],
  );

  /**
   * Monotonic adoption authority for restore-preview state (F-03). A preview
   * read may outlive its bounded await; backup maintenance and post-flush
   * cycles may obtain a newer preview. Only the newest preview task may adopt,
   * so a slow older preview can never overwrite newer restore-prompt state.
   */
  const previewGuard = useMemo<PreviewAdoptionGuard>(() => createPreviewAdoptionGuard(), []);
  const beginPreviewTask = useCallback(() => previewGuard.begin(), [previewGuard]);
  const isCurrentPreview = useCallback((id: number) => previewGuard.isCurrent(id), [previewGuard]);

  useEffect(() => {
    registerServiceWorker();
    let cancelled = false;

    const bootstrap = async () => {
      try {
        // CORR-A-03: claim the per-origin database writer role BEFORE the
        // OPFS open. A second tab's open does not fail — it stalls behind the
        // first tab's write lock, so contention must be detected up front and
        // answered with recovery UX instead of a 30-second silent hang. Where
        // Web Locks is unavailable this degrades to the bounded-open path.
        if (dbOwnershipRef.current?.status !== 'acquired') {
          const ownership = await acquirePageDbOwnership();
          dbOwnershipRef.current = ownership;
          if (ownership.status === 'contended') {
            if (!cancelled) {
              setDbError(describeDbLockContention());
            }
            return;
          }
        }
        // Bounded (AUD-WS04-P1): `initializeDatabase()` can STALL rather than
        // reject on web when another tab holds the origin-wide OPFS write lock
        // (or a WASM worker wedges). Unbounded, that left the startup gate on
        // "Preparing local workspace" forever with no retry affordance, because
        // the gate only offers "Try again" when `dbError` is set. Every remote
        // phase was already bounded by `withRemoteTimeout`; this closes the one
        // unbounded phase left in bootstrap. The task keeps running — only the
        // await is bounded — and a later success is still adopted.
        await withLocalDbTimeout(initializeDatabase(), 'local database');
        // F3 (adversarial review): retryBootstrap clears dbError at tap time,
        // but the superseded run's late timeout rejection can re-set it before
        // its cleanup flips `cancelled`. The success path must clear any stale
        // error or the gate sticks on "Unable to start" while the database is
        // actually open.
        if (!cancelled) setDbError(null);
        // Web only: expose a boot-readiness marker so test harnesses (and
        // future boot-gated code) can observe that the schema is fully
        // migrated. The shell renders before initializeDatabase() completes,
        // so a fixed-sleep wait races migrations under load.
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
          document.documentElement.dataset.dbReady = 'true';
          // Hermetic simulation build only (AUD-SH19-A/B): publish the typed,
          // allowlisted data-layer bridge after the schema is ready, so
          // simulation API legs call the REAL `*.data.ts` functions on this
          // singleton connection instead of replaying hand-written SQL. Every
          // other build inlines the flag as absent and installs nothing.
          installSimulationDataBridge();
          // Build identity marker. `AUD-SH05-A` requires the two-build upgrade
          // proof to use two REAL exports whose application content differs, not
          // one export copied twice. The build that produces `dist-shell-b/` sets
          // EXPO_PUBLIC_SHELL_BUILD_ID, which Metro inlines here as a string
          // literal — so the built JavaScript genuinely changes and the generated
          // shell revision changes with it. Ordinary builds carry no marker.
          const shellBuildId = process.env.EXPO_PUBLIC_SHELL_BUILD_ID;
          if (shellBuildId) {
            document.documentElement.dataset.shellBuild = shellBuildId;
          }
        }
      } catch (e) {
        console.error('[db] initializeDatabase failed', e);
        if (!cancelled) {
          setDbError(
            describeDbBootstrapProblem(e, Platform.OS, typeof SharedArrayBuffer !== 'undefined'),
          );
        }
        return;
      }

      // Durable sync hydration must precede any revision allocation or flush:
      // `syncEngine.hydrate()` restores the persisted max revision so a new
      // local write cannot allocate a low revision that loses to the durable
      // guard (`excluded.revision > sync_outbox.revision`). Bounded with
      // `withLocalDbTimeout` so a stalled local read cannot wedge startup (S14).
      await withLocalDbTimeout(syncEngine.hydrate(), 'sync hydration').catch((e) => {
        console.error('[sync] hydrate failed', e);
      });
      if (!cancelled) setSyncHydrated(true);
      // F4 (adversarial review): an abandoned run (superseded by a retry) must
      // not keep executing side-effectful pipeline stages — and must never
      // claim a fresh account-task token the live run then sees as stale.
      if (cancelled) return;

      // Promote pre-migration-20 device-local Pomodoro session notes and
      // associations into the durable `pomodoro_sessions` columns. Best-effort
      // and idempotent: the AsyncStorage keys are retired only after a
      // successful pass, so a failure leaves local use available and retries
      // on the next launch. Runs after hydrate so its outbox intents allocate
      // against the restored durable revision.
      try {
        await withLocalDbTimeout(migrateLegacySessionMeta(), 'legacy pomodoro metadata');
      } catch (e) {
        console.error('[pomodoro] legacy session metadata promotion failed', e);
      }
      if (cancelled) return;

      // Option A boot-time Focus timer reconciliation (RA-FOC-01): completes
      // genuinely expired running sessions exactly once and clears invalid
      // intents without waiting for FocusObservatoryScreen / RebootSessionProvider to mount.
      try {
        await withLocalDbTimeout(
          reconcilePomodoroActiveTimerAtBoot(),
          'pomodoro boot reconciliation',
        );
      } catch (e) {
        console.error('[pomodoro] boot active-timer reconciliation failed', e);
      }
      if (cancelled) return;

      // Linked-action crash recovery: replay durable source events whose
      // dispatch never ran (crash between the source commit — which now
      // persists the event row — and the post-commit dispatch, or a mid-effect
      // crash). Runs after hydrate for the same reason as above: replayed
      // effects enqueue outbox intents that must allocate against the
      // restored durable revision. Best-effort and exactly-once by the
      // engine's guards; a failure retries on the next launch.
      try {
        const recovery = await withLocalDbTimeout(
          recoverPendingLinkedActions(),
          'linked-action recovery',
        );
        if (recovery.failedEvents > 0) {
          console.warn('[linked-actions] startup recovery had failures', recovery);
        }
        // RA-HAB-03: prune settled linked-action events/executions older than 30 days.
        await withLocalDbTimeout(pruneSettledLinkedActionHistory(30), 'linked-action pruning');
      } catch (e) {
        console.error('[linked-actions] startup recovery failed', e);
      }

      try {
        // A hung network must never wedge the startup gate: bound each
        // remote wait so local use stays available. The settled result is
        // adopted only while its task is still the newest account task, so
        // a late settlement can never overwrite newer state.
        if (cancelled) return;
        const taskId = beginAccountTask();
        const coordinatorTask = accountCoordinator.bootstrap();
        void awaitAccountTask(taskId, coordinatorTask, 'account bootstrap').then((state) => {
          if (!cancelled && state) applyAccountStateIfCurrent(taskId, state);
        });
        const nextAccountState = await withRemoteTimeout(coordinatorTask, 'account bootstrap');
        if (!cancelled) applyAccountStateIfCurrent(taskId, nextAccountState);
      } catch (e) {
        console.error('[auth] account bootstrap failed', e);
        if (!cancelled) {
          setAccountState((current) => ({
            ...current,
            status: 'error',
            message: 'Account status is temporarily unavailable. Local use remains available.',
          }));
        }
      }
      if (!cancelled) {
        setAuthBootstrapReady(true);
      }

      try {
        if (cancelled) return;
        const taskId = beginAccountTask();
        const coordinatorTask = accountCoordinator.refresh();
        void awaitAccountTask(taskId, coordinatorTask, 'account refresh after sync hydrate').then(
          (state) => {
            if (!cancelled && state) applyAccountStateIfCurrent(taskId, state);
          },
        );
        const nextAccountState = await withRemoteTimeout(coordinatorTask, 'account refresh');
        if (!cancelled) applyAccountStateIfCurrent(taskId, nextAccountState);
      } catch (e) {
        console.error('[auth] account refresh failed after sync hydrate', e);
      }

      try {
        const previewTaskId = beginPreviewTask();
        const previewTask = getRestorePreview();
        void previewTask
          .then((preview) => {
            if (cancelled || !isCurrentPreview(previewTaskId)) return;
            setRestorePreview(preview);
            setShowRestorePrompt(preview.startupPromptEligible);
          })
          .catch(() => undefined);
        const preview = await withRemoteTimeout(previewTask, 'restore preview');
        if (cancelled || !isCurrentPreview(previewTaskId)) return;
        setRestorePreview(preview);
        setShowRestorePrompt(preview.startupPromptEligible);
      } catch (e) {
        console.error('[restore] getRestorePreview failed during bootstrap', e);
      }

      // Backup Completeness V2: backfill existing local state and publish a
      // completeness checkpoint once the owner is established and the queue
      // drains. Best-effort; never blocks bootstrap. The restore preview is
      // only re-read when this cycle actually captured a manifest (the common
      // no-op cycle leaves remote state and pending counts untouched, so a
      // second full preview would just repeat ~dozens of local scans and
      // remote meta requests for identical data).
      try {
        if (cancelled) return;
        const maintenance = await runBackupMaintenance({ skipFlush: true });
        if (!cancelled && maintenance.capturedManifest) {
          const refreshedPreviewId = beginPreviewTask();
          const refreshedPreview = await getRestorePreview();
          if (!cancelled && isCurrentPreview(refreshedPreviewId)) {
            setRestorePreview(refreshedPreview);
          }
        }
      } catch (e) {
        console.error('[backup] maintenance failed during bootstrap', e);
      }

      // Durable cross-store settings recovery: a restore may have committed
      // the domain import but been interrupted before its theme settings were
      // applied to AsyncStorage. Retry the staged application until it
      // succeeds; the marker is cleared only on success.
      try {
        if (cancelled) return;
        await applyPendingThemeApplication();
      } catch (e) {
        console.error('[backup] pending theme application failed during bootstrap', e);
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [
    applyAccountStateIfCurrent,
    awaitAccountTask,
    beginAccountTask,
    beginPreviewTask,
    isCurrentPreview,
    bootstrapAttempt,
  ]);

  const retryBootstrap = useCallback(() => {
    setDbError(null);
    setSyncHydrated(false);
    setAuthBootstrapReady(false);
    setBootstrapAttempt((attempt) => attempt + 1);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void startSupabaseAutoRefresh().catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void startSupabaseAutoRefresh().catch(() => undefined);
      } else {
        void stopSupabaseAutoRefresh().catch(() => undefined);
      }
    });
    return () => {
      subscription.remove();
      void stopSupabaseAutoRefresh().catch(() => undefined);
    };
  }, []);

  const refreshAccountState = useCallback(async () => {
    const taskId = beginAccountTask();
    const nextAccountState = await withRemoteTimeout(
      accountCoordinator.refresh(),
      'account refresh',
    );
    if (nextAccountState) applyAccountStateIfCurrent(taskId, nextAccountState);
  }, [applyAccountStateIfCurrent, beginAccountTask]);

  const runAccountAction = useCallback(
    async (action: () => Promise<AccountActionResult>): Promise<AccountActionResult> => {
      try {
        const result = await action();
        await refreshAccountState();
        return result;
      } catch {
        await refreshAccountState().catch(() => undefined);
        return {
          ok: false,
          status: 'error',
          message: 'We could not complete that account action. Your local data was not changed.',
        };
      }
    },
    [refreshAccountState],
  );

  const protectAccount = useCallback(
    (email: string) => runAccountAction(() => accountCoordinator.protect(email)),
    [runAccountAction],
  );
  const verifyAccountProtection = useCallback(
    (token: string) => runAccountAction(() => accountCoordinator.verifyProtection(token)),
    [runAccountAction],
  );
  const resendAccountProtection = useCallback(
    () => runAccountAction(() => accountCoordinator.resendProtection()),
    [runAccountAction],
  );
  const requestAccountRecovery = useCallback(
    (email: string) => runAccountAction(() => accountCoordinator.requestRecovery(email)),
    [runAccountAction],
  );
  const verifyAccountRecovery = useCallback(
    (token: string) => runAccountAction(() => accountCoordinator.verifyRecovery(token)),
    [runAccountAction],
  );
  const resendAccountRecovery = useCallback(
    () => runAccountAction(() => accountCoordinator.resendRecovery()),
    [runAccountAction],
  );

  useEffect(() => {
    if (!authBootstrapReady || !supabase) return;
    const { data } = supabase.auth.onAuthStateChange(() => {
      // Supabase documents that auth callbacks should not perform additional
      // auth calls synchronously; reconcile on the next task instead.
      setTimeout(() => {
        void refreshAccountState().catch(() => undefined);
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [authBootstrapReady, refreshAccountState]);

  // Readiness is tracked by ref so account transitions don't tear down and
  // rebuild the flush subscriptions below (each rebuild fired one
  // backoff-bypassing flush via NetInfo's immediate emit). A transition into
  // full readiness kicks exactly one flush instead.
  const remoteFlushReadyRef = useRef(false);
  // Core readiness gates every event-driven flush: the durable outbox must be
  // hydrated before any push. Account STATUS deliberately does not gate the
  // reconnect/visibility path — degraded statuses pause pushes inside the
  // adapter's ownership preflight (which re-verifies per push and keeps the
  // queue intact), so a transiently degraded status can never silently pin
  // pending work while the network is actually usable.
  const flushCoreReadyRef = useRef(false);
  const flushTriggerRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    flushCoreReadyRef.current = authBootstrapReady && syncHydrated;
    const statusReady = ['anonymous_ready', 'protected', 'protection_pending'].includes(
      accountState.status,
    );
    const wasReady = remoteFlushReadyRef.current;
    remoteFlushReadyRef.current = flushCoreReadyRef.current && statusReady;
    if (remoteFlushReadyRef.current && !wasReady) flushTriggerRef.current?.();
  }, [accountState.status, authBootstrapReady, syncHydrated]);

  useEffect(() => {
    // Local-only builds (no Supabase client, the shipped default) have no
    // remote to push to: every flush would fail by design ("Supabase is not
    // configured; keeping the outbox intact"), log a console error each time
    // the tab is hidden or the network reconnects, and count as a sync
    // failure. Do not start the flush loop at all; the outbox stays intact
    // locally for a build that re-enables cloud accounts.
    if (!isRemoteEnabled() || !supabase) return;

    const flush = () => {
      if (!flushCoreReadyRef.current) return;
      void (async () => {
        try {
          await syncEngine.flush();
        } catch (e) {
          console.error('[sync] flush failed', e);
          return;
        }
        // After a successful push, run the backup maintenance cycle: it
        // checks whether a new completeness checkpoint is due and publishes
        // it only after the queue fully drains. Best-effort. The flush just
        // happened, so the cycle must not flush again (that would double
        // the sync-failure accounting while the backend is down). The
        // restore preview is re-read only when that cycle captured a
        // manifest — a no-op cycle leaves remote state and pending counts
        // untouched, so a second full preview would just repeat local scans
        // and remote meta requests for identical data.
        try {
          const maintenance = await runBackupMaintenance({ skipFlush: true });
          if (!maintenance.capturedManifest) return;
          const postFlushPreviewId = beginPreviewTask();
          const refreshedPreview = await getRestorePreview();
          if (isCurrentPreview(postFlushPreviewId)) {
            setRestorePreview(refreshedPreview);
          }
        } catch (e) {
          console.error('[backup] post-flush maintenance failed', e);
        }
      })();
    };
    flushTriggerRef.current = flush;

    // The fixed interval respects backoff — no point hammering a backend
    // that just failed. Visibility/reconnect are rarer, event-driven signals
    // where an opportunistic retry (bypassing backoff) is worth it.
    const intervalId = setInterval(() => {
      if (syncEngine.shouldAttemptFlush()) flush();
    }, 30_000);

    let removeVisibilityListener: (() => void) | undefined;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const onVisibilityChange = () => {
        if (document.visibilityState === 'hidden') flush();
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      removeVisibilityListener = () =>
        document.removeEventListener('visibilitychange', onVisibilityChange);
    }

    const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      if (state.isConnected) flush();
    });
    return () => {
      clearInterval(intervalId);
      removeVisibilityListener?.();
      unsubscribeNetInfo();
      flushTriggerRef.current = null;
    };
  }, [beginPreviewTask, isCurrentPreview]);

  const handleDismissRestorePrompt = async () => {
    try {
      await dismissCurrentRestorePrompt(restorePreview?.freshnessSignature ?? null);
      setRestorePreview((current) =>
        current
          ? {
              ...current,
              dismissedForCurrentBackup: true,
              startupPromptEligible: false,
            }
          : current,
      );
      setShowRestorePrompt(false);
      setRestorePromptError(null);
    } catch (e) {
      console.error('[restore] dismissCurrentRestorePrompt failed', e);
      setRestorePromptError('Unable to save this dismissal right now.');
    }
  };

  const handleRestoreFromPrompt = async () => {
    setRestorePromptBusy(true);
    setRestorePromptError(null);
    let result: Awaited<ReturnType<typeof restoreFromRemoteBackup>>;
    try {
      result = await restoreFromRemoteBackup();
    } catch (e) {
      console.error('[restore] restoreFromRemoteBackup failed', e);
      setShowRestorePrompt(true);
      setRestorePromptError('Restore failed. Your local data was left unchanged.');
      setRestorePromptBusy(false);
      return;
    }

    try {
      let nextPreview: RestorePreview | null = null;
      try {
        nextPreview = await getRestorePreview();
        setRestorePreview(nextPreview);
      } catch (previewError) {
        console.warn('[restore] post-restore preview refresh failed', previewError);
      }
      if (result.status === 'restored') {
        // Restore already committed — never claim local data was left unchanged.
        setShowRestorePrompt(false);
        setRestorePromptError(null);
        return;
      }
      const outcome = resolveRestorePromptOutcome({
        result,
        nextPreview: nextPreview ?? result.preview,
      });
      setShowRestorePrompt(!outcome.dismissPrompt);
      setRestorePromptError(outcome.errorMessage);
    } finally {
      setRestorePromptBusy(false);
    }
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <PomodoroCommandBridgeProvider>
          <InAppNoticeProvider>
            <DayRolloverProvider>
              <AppBootstrapStateContext.Provider
                value={{
                  authBootstrapReady,
                  accountState,
                  refreshAccountState,
                  protectAccount,
                  verifyAccountProtection,
                  resendAccountProtection,
                  requestAccountRecovery,
                  verifyAccountRecovery,
                  resendAccountRecovery,
                }}
              >
                <BootstrapGate
                  dbError={dbError}
                  syncHydrated={syncHydrated}
                  authBootstrapReady={authBootstrapReady}
                  onRetryDbBootstrap={retryBootstrap}
                >
                  {children}
                  <HabitReminderHost />
                  <WorkoutReminderHost />
                  <StorageSafetyHost getDatabase={getDatabase} />
                  <RestorePrompt
                    preview={restorePreview}
                    visible={showRestorePrompt}
                    busy={restorePromptBusy}
                    errorMessage={restorePromptError}
                    onDismiss={handleDismissRestorePrompt}
                    onRestore={handleRestoreFromPrompt}
                  />
                </BootstrapGate>
              </AppBootstrapStateContext.Provider>
            </DayRolloverProvider>
          </InAppNoticeProvider>
        </PomodoroCommandBridgeProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function BootstrapGate({
  dbError,
  // Intentionally unused (name-prefixed per lint convention): kept in the
  // gate's contract so the decision NOT to gate on local sync hydration stays
  // explicit (see the comment below).
  syncHydrated: _syncHydrated,
  authBootstrapReady,
  onRetryDbBootstrap,
  children,
}: PropsWithChildren<{
  dbError: BootstrapProblem | null;
  syncHydrated: boolean;
  authBootstrapReady: boolean;
  onRetryDbBootstrap: () => void;
}>) {
  const { tokens } = useAppTheme();
  const [downloading, setDownloading] = useState(false);
  const downloadingRef = useRef(false);
  const [downloadFailed, setDownloadFailed] = useState(false);

  const readSnapshot = dbError?.kind === 'SCHEMA_NEWER' ? dbError.readRecoverySnapshot : undefined;
  async function handleRecoveryDownload() {
    if (!readSnapshot || downloadingRef.current) return;
    downloadingRef.current = true;
    setDownloading(true);
    setDownloadFailed(false);
    try {
      await downloadRawDatabase(readSnapshot);
    } catch {
      setDownloadFailed(true);
    } finally {
      downloadingRef.current = false;
      setDownloading(false);
    }
  }

  // Gate on remote bootstrap (bounded by withRemoteTimeout) rather than
  // pure local syncHydrated: the original 7b3724f/93c651b baseline that
  // passed e2e used authBootstrapReady, and local-first is already
  // ensured via hydrate-before-remote ordering plus withRemoteTimeout.
  if (!dbError && authBootstrapReady) return children;
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tokens.background,
        padding: 32,
      }}
    >
      <Text
        style={{
          marginBottom: 8,
          textAlign: 'center',
          fontSize: 18,
          fontWeight: '600',
          color: tokens.text,
        }}
      >
        {dbError ? 'Unable to start' : 'Preparing local workspace'}
      </Text>
      <Text style={{ textAlign: 'center', fontSize: 14, color: tokens.textMuted }}>
        {dbError?.message ?? 'Opening your local workspace.'}
      </Text>
      {readSnapshot ? (
        <View className="mt-4 items-center gap-2">
          <Button
            label="Download raw database file"
            disabled={downloading}
            onPress={handleRecoveryDownload}
          />
          <Text style={{ textAlign: 'center', color: tokens.textMuted }}>
            Keep this SQLite copy private. It cannot be imported from Settings.
          </Text>
          {downloadFailed ? (
            <Text accessibilityRole="alert" style={{ color: tokens.text }}>
              Download failed. Keep your browser storage, then try again or open a newer build.
            </Text>
          ) : null}
        </View>
      ) : dbError && dbError.kind !== 'SCHEMA_NEWER' ? (
        <View style={{ marginTop: 16 }}>
          <Button label="Try again" onPress={onRetryDbBootstrap} />
        </View>
      ) : null}
    </View>
  );
}

function RestorePrompt({
  preview,
  visible,
  busy,
  errorMessage,
  onDismiss,
  onRestore,
}: {
  preview: RestorePreview | null;
  visible: boolean;
  busy: boolean;
  errorMessage: string | null;
  onDismiss: () => void;
  onRestore: () => void;
}) {
  const { tokens } = useAppTheme();

  if (!visible || !preview) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onDismiss}
      // Names RN-Web's own `role="dialog"` container (see core/ui/dialogA11y).
      aria-label="Restore backup"
    >
      <View
        accessibilityViewIsModal
        style={{
          flex: 1,
          justifyContent: 'center',
          padding: 24,
          backgroundColor: 'rgba(15, 23, 42, 0.55)',
        }}
      >
        <Card
          accentColor="#475569"
          variant="header"
          headerTitle="Restore backup"
          headerSubtitle="A remote backup is available and this device is still empty for user data."
          className="mb-0"
        >
          <View className="gap-3">
            <Text style={{ color: tokens.text, fontSize: 14, lineHeight: 20 }}>
              Restoring now imports your backed-up todos, habits, and calorie entries. The
              disclosure below names everything this restore path does NOT import.
            </Text>
            {preview.latestRestorableBackupAt ? (
              <Text style={{ color: tokens.textMuted, fontSize: 13 }}>
                Latest restorable backup:{' '}
                {new Date(preview.latestRestorableBackupAt).toLocaleString()}
              </Text>
            ) : null}
            {preview.disclosures.map((item) => (
              <Text key={item} style={{ color: tokens.textMuted, fontSize: 13, lineHeight: 18 }}>
                {item}
              </Text>
            ))}
            {errorMessage ? (
              <Text style={{ color: '#b91c1c', fontSize: 13, lineHeight: 18 }}>{errorMessage}</Text>
            ) : null}
            <View className="gap-2">
              <Button
                label={busy ? 'Restoring...' : 'Restore backup'}
                onPress={onRestore}
                disabled={busy}
                color="#475569"
              />
              <Button label="Not now" onPress={onDismiss} variant="ghost" disabled={busy} />
            </View>
          </View>
        </Card>
      </View>
    </Modal>
  );
}
