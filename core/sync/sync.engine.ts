import { SupabaseSyncAdapter } from '@/core/sync/supabase.adapter';
import { SqliteSyncPersistence } from '@/core/sync/syncPersistence';
import { SyncPushPartialFailureError } from '@/core/sync/syncErrors';
import {
  applyOutboxFailure,
  blockedOutboxKeys,
  clearOutboxAttempt,
  classifyOutboxFailure as classifyFailure,
  describeBlockedOutbox,
  outboxAttemptKey,
  repairLegacyBlockedEntries,
  type OutboxAttemptLedger,
  type OutboxFailureClass,
  type OutboxPersistentFailureClass,
} from '@/core/sync/outboxAttempts';

export type SyncRecord = {
  entity: string;
  id: string;
  updatedAt: string;
  operation: 'create' | 'update' | 'delete';
  /** Auth owner captured when this durable sync intent was created. */
  ownerUserId?: string | null;
  /** Internal durable ordering metadata. Adapters never receive this field. */
  revision?: number;
};

export type PreparedSyncRecord = SyncRecord & { revision: number };

export interface SyncAdapter {
  push(records: SyncRecord[]): Promise<void>;
  pull(since: string | null): Promise<SyncRecord[]>;
}

export class NoopSyncAdapter implements SyncAdapter {
  push(_records: SyncRecord[]) {
    return Promise.resolve();
  }

  pull(_since: string | null) {
    return Promise.resolve<SyncRecord[]>([]);
  }
}

export { SyncPushPartialFailureError };

export type SyncStatus = {
  lastSuccessAt: string | null;
  consecutiveFailures: number;
  lastErrorMessage: string | null;
  nextRetryAt: string | null;
  /** Entities whose outbox records can never push, with the reason. */
  blockedEntities: BlockedOutboxSummary[];
};

export type BlockedOutboxSummary = {
  entity: string;
  id: string;
  class: OutboxPersistentFailureClass;
  reason: string;
  at: string;
};

export const INITIAL_SYNC_STATUS: SyncStatus = {
  lastSuccessAt: null,
  consecutiveFailures: 0,
  lastErrorMessage: null,
  nextRetryAt: null,
  blockedEntities: [],
};

/** Durable storage for the outbox/status so a killed process doesn't lose pending records. */
export interface SyncPersistence {
  loadOutbox(): Promise<SyncRecord[]>;
  /**
   * Highest durable outbox revision, used to recover the in-memory revision
   * floor when `loadOutbox()` fails during hydrate. Optional so simple test
   * adapters keep working; without it a failed hydrate leaves the floor at 0
   * (the pre-fix behavior).
   */
  loadOutboxMaxRevision?(): Promise<number>;
  /** Legacy snapshot API retained for simple test/adaptor implementations. */
  saveOutbox(records: SyncRecord[]): Promise<void>;
  /** Preferred row-level API used by the SQLite outbox. */
  upsertOutbox?(record: SyncRecord, revision: number): Promise<void>;
  /** Remove only the exact revisions that were successfully pushed. */
  removeOutbox?(records: SyncRecord[]): Promise<void>;
  loadStatus(): Promise<SyncStatus | null>;
  saveStatus(status: SyncStatus): Promise<void>;
  /**
   * Durable per-record attempt ledger for the terminal outbox classification
   * (`core/sync/outboxAttempts.ts`). Optional so simple test adapters and
   * `NoopSyncPersistence` need not implement it: without these the engine
   * retries every record forever, which is the pre-change behavior.
   */
  loadAttemptLedger?(): Promise<OutboxAttemptLedger>;
  saveAttemptLedger?(ledger: OutboxAttemptLedger): Promise<void>;
}

export class NoopSyncPersistence implements SyncPersistence {
  loadOutbox() {
    return Promise.resolve<SyncRecord[]>([]);
  }
  async saveOutbox(_records: SyncRecord[]) {}
  async upsertOutbox(_record: SyncRecord, _revision: number) {}
  async removeOutbox(_records: SyncRecord[]) {}
  loadStatus() {
    return Promise.resolve<SyncStatus | null>(null);
  }
  async saveStatus(_status: SyncStatus) {}
}

// Delay before the next retry, keyed by consecutive-failure count. Caps at
// the last entry so a persistently-broken backend settles into a steady
// retry cadence instead of hammering it every 30s forever.
const BACKOFF_SCHEDULE_MS = [30_000, 60_000, 5 * 60_000, 15 * 60_000, 30 * 60_000];

function backoffDelayMs(consecutiveFailures: number): number {
  const index = Math.min(Math.max(consecutiveFailures, 1) - 1, BACKOFF_SCHEDULE_MS.length - 1);
  return BACKOFF_SCHEDULE_MS[index];
}

function dedupeKey(record: SyncRecord): string {
  return `${record.entity}:${record.id}`;
}

/** True when the record is in the terminal state in the given ledger. */
function isBlockedIn(
  ledger: OutboxAttemptLedger,
  record: Pick<SyncRecord, 'entity' | 'id'>,
): boolean {
  return ledger[`${record.entity}:${record.id}`]?.blocked != null;
}

/**
 * Classify a push failure for the terminal outbox state. Split out so the
 * engine's flush path stays a readable requeue decision.
 */
function classifyOutboxFailure(error: unknown): OutboxFailureClass {
  return classifyFailure(error);
}

export class SyncEngine {
  constructor(
    private readonly adapter: SyncAdapter = new NoopSyncAdapter(),
    private readonly persistence: SyncPersistence = new NoopSyncPersistence(),
  ) {}

  private queue: SyncRecord[] = [];
  /**
   * `entity:id` → index into `queue`, so `replaceOrAppend` is O(1) instead of a
   * linear scan per row. Startup hydrate replays EVERY durable outbox row
   * through `replaceOrAppend`, which made cold start O(N^2) (RA-DATA-01:
   * ~31 s at 40k rows, before first paint).
   *
   * Maintained by every mutation of `queue`; never read outside this class.
   */
  private readonly queueIndex = new Map<string, number>();
  private readonly revisions = new Map<string, number>();
  private nextRevision = 0;
  private status: SyncStatus = { ...INITIAL_SYNC_STATUS };
  private attemptLedger: OutboxAttemptLedger = {};
  private flushing: Promise<void> | null = null;
  private persistenceTail: Promise<void> = Promise.resolve();

  /**
   * Durable per-record attempt ledger, loaded with the outbox so a terminal
   * verdict survives a restart. A record that was blocked before the process
   * died stays blocked instead of retrying from zero forever.
   */
  getAttemptLedger(): OutboxAttemptLedger {
    return { ...this.attemptLedger };
  }

  /** Outbox keys currently in the terminal state (can never push). */
  getBlockedKeys(): string[] {
    return blockedOutboxKeys(this.attemptLedger);
  }

  /** True when this record reached the terminal state and is not retried. */
  isBlocked(record: Pick<SyncRecord, 'entity' | 'id'>): boolean {
    return this.attemptLedger[outboxAttemptKey(record)]?.blocked != null;
  }

  /** Loads the persisted outbox/status. Call once during app bootstrap, before the first flush. */
  async hydrate(): Promise<void> {
    let outbox: SyncRecord[];
    let status: SyncStatus | null;
    let ledger: OutboxAttemptLedger;
    try {
      [outbox, status, ledger] = await Promise.all([
        this.persistence.loadOutbox(),
        this.persistence.loadStatus(),
        this.persistence.loadAttemptLedger?.() ?? Promise.resolve<OutboxAttemptLedger>({}),
      ]);
    } catch (error) {
      // A failed hydrate must never leave the revision floor at 0: durable rows
      // keep high revisions, so every new intent would allocate a lower one
      // and silently lose the `excluded.revision > sync_outbox.revision`
      // upsert guard — leaving stale records that exact-revision removal can
      // never delete (checkpoint starvation / stranded hard deletes). Recover
      // the floor from the durable table; if THAT secondary read also fails
      // (S20), fall back to a high monotonic epoch floor (`Date.now()`) rather
      // than 0 so future allocations still strictly beat prior sequential rows.
      let floor: number;
      if (this.persistence.loadOutboxMaxRevision) {
        try {
          floor = Number(await this.persistence.loadOutboxMaxRevision()) || 0;
        } catch {
          floor = Date.now();
        }
      } else {
        floor = Date.now();
      }
      this.nextRevision = Math.max(this.nextRevision, floor);
      throw error;
    }
    for (const record of outbox) {
      const revision = record.revision ?? ++this.nextRevision;
      this.nextRevision = Math.max(this.nextRevision, revision);
      this.replaceOrAppend(record, revision);
    }
    if (status) this.status = { ...status, blockedEntities: status.blockedEntities ?? [] };
    if (ledger) {
      const pendingRevisions = new Map(
        outbox.map((record) => [dedupeKey(record), record.revision]),
      );
      const currentLedger = Object.fromEntries(
        Object.entries(ledger).filter(
          ([key, entry]) =>
            pendingRevisions.has(key) &&
            (entry.revision === undefined || entry.revision === pendingRevisions.get(key)),
        ),
      );
      // AUD-SH03-C: a durable ledger written by the pre-fix accounting may hold
      // verdicts that transient noise produced. Repair them into a bounded
      // re-probe (never a silent drop, never an unbounded retry) and persist the
      // repaired ledger so the repair happens once per entry.
      const repaired = repairLegacyBlockedEntries(currentLedger, new Date().toISOString());
      this.attemptLedger = repaired.ledger;
      if (
        repaired.reprobedKeys.length > 0 ||
        Object.keys(currentLedger).length !== Object.keys(ledger).length
      ) {
        this.persistAttemptLedger();
      }
    }
    this.refreshBlockedEntities();
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  /** Records waiting to push — includes any still queued from an in-flight flush's requeue. */
  getPendingCount(): number {
    return this.queue.length;
  }

  /**
   * True once enough time has passed since the last failure to retry.
   * Fixed-interval callers should check this before calling flush(); event-driven
   * callers (visibility/reconnect) may bypass it for an opportunistic retry.
   */
  shouldAttemptFlush(): boolean {
    if (!this.status.nextRetryAt) return true;
    return Date.now() >= new Date(this.status.nextRetryAt).getTime();
  }

  private bareRecord(record: SyncRecord): SyncRecord {
    const { revision: _revision, ...bare } = record;
    return bare;
  }

  private replaceOrAppend(record: SyncRecord, revision: number): void {
    const bareRecord = this.bareRecord(record);
    const key = dedupeKey(bareRecord);
    const currentRevision = this.revisions.get(key);
    if (currentRevision !== undefined && currentRevision > revision) {
      return;
    }
    const existingIndex = this.queueIndex.get(key);
    if (existingIndex === undefined) {
      this.queueIndex.set(key, this.queue.length);
      this.queue.push(bareRecord);
    } else {
      this.queue[existingIndex] = bareRecord;
    }
    this.revisions.set(key, revision);
  }

  /** Rebuild `queueIndex` after any whole-array replacement of `queue`. */
  private reindexQueue(): void {
    this.queueIndex.clear();
    for (let index = 0; index < this.queue.length; index += 1) {
      this.queueIndex.set(dedupeKey(this.queue[index]), index);
    }
  }

  /** Allocate a monotonic durable revision before a local transaction commits. */
  prepare(record: SyncRecord): PreparedSyncRecord {
    return { ...this.bareRecord(record), revision: ++this.nextRevision };
  }

  private schedulePersistence(operation: () => Promise<void>): void {
    void this.chainPersistence(operation).catch((error: unknown) => {
      console.error('[sync] failed to persist durable state', error);
    });
  }

  private chainPersistence(operation: () => Promise<void>): Promise<void> {
    const next = this.persistenceTail.then(operation, operation);
    this.persistenceTail = next;
    return next;
  }

  private async persistRecord(
    record: SyncRecord,
    revision: number,
    snapshot: SyncRecord[],
  ): Promise<void> {
    if (this.persistence.upsertOutbox) {
      await this.persistence.upsertOutbox(this.bareRecord(record), revision);
      return;
    }
    await this.persistence.saveOutbox(snapshot);
  }

  private async persistRemoval(records: SyncRecord[]): Promise<void> {
    if (records.length === 0) return;
    if (this.persistence.removeOutbox) {
      await this.chainPersistence(() => this.persistence.removeOutbox!(records));
      return;
    }
    const snapshot = this.queue.map((queued) => this.bareRecord(queued));
    await this.chainPersistence(() => this.persistence.saveOutbox(snapshot));
  }

  /**
   * Enqueue a record after its local SQLite transaction has already persisted
   * the matching outbox row. This updates process-local signals without
   * issuing a second asynchronous snapshot write.
   */
  enqueuePrepared(record: PreparedSyncRecord, options?: { durablyPersisted?: boolean }): void {
    const key = dedupeKey(record);
    const previousRevision = this.revisions.get(key);
    if (previousRevision !== undefined && previousRevision > record.revision) return;
    this.replaceOrAppend(record, record.revision);
    if (previousRevision !== undefined && previousRevision < record.revision) {
      const ledger = clearOutboxAttempt(this.attemptLedger, record);
      if (ledger !== this.attemptLedger) {
        this.attemptLedger = ledger;
        this.persistAttemptLedger();
        this.refreshBlockedEntities();
      }
    }
    if (options?.durablyPersisted) return;
    const revision = record.revision;
    const snapshot = this.queue.map((queued) => this.bareRecord(queued));
    this.schedulePersistence(() => this.persistRecord(record, revision, snapshot));
  }

  /** Idempotent per (entity,id): a later enqueue replaces an earlier still-pending one. */
  enqueue(record: SyncRecord): PreparedSyncRecord {
    const prepared = this.prepare(record);
    this.enqueuePrepared(prepared);
    return prepared;
  }

  /**
   * Drop in-memory records whose durable outbox rows were deleted by the
   * CALLER's own committed transaction (portable import removing the previous
   * device's unowned synthetic settings intents, RA-BKP-01).
   *
   * Deliberately NOT `remove()`: that path re-persists the removal, which would
   * race this import's transaction. Durable state stays authoritative — the
   * next hydrate re-reads the table — so this only keeps process-local signals
   * (pending count, flush batch) from advertising rows that no longer exist.
   */
  forgetDurablyDeleted(records: SyncRecord[]): void {
    if (records.length === 0) return;
    const keys = new Set(records.map(dedupeKey));
    this.queue = this.queue.filter((queued) => !keys.has(dedupeKey(queued)));
    this.reindexQueue();
    for (const key of keys) this.revisions.delete(key);
  }

  /** Concurrent callers (interval + visibility + NetInfo) share the same in-flight push instead of racing. */
  async flush(): Promise<void> {
    if (this.flushing) return this.flushing;
    const run = this.doFlush().finally(() => {
      this.flushing = null;
    });
    this.flushing = run;
    return run;
  }

  private async doFlush(): Promise<void> {
    if (this.queue.length === 0) return;
    const snapshot = this.queue.map((record) => this.bareRecord(record));
    const snapshotWithRevisions = snapshot.map((record) => ({
      ...record,
      revision: this.revisions.get(dedupeKey(record)) ?? 0,
    }));
    this.queue = [];
    this.reindexQueue();
    // Select the batch synchronously before yielding. This preserves the
    // enqueue-during-flush boundary: a record added after flush() starts stays
    // in the next batch even if the first enqueue's durable write is pending.
    const persistenceAtSelection = this.persistenceTail;
    try {
      await persistenceAtSelection;
    } catch (error) {
      // Restore the snapshot ahead of anything enqueued while the persistence
      // tail was pending — but if an enqueue for the same (entity,id) landed
      // in this.queue during the await, keep that NEWER record instead of
      // stacking a duplicate older entry behind it.
      const currentKeys = new Set(this.queue.map(dedupeKey));
      this.queue = [
        ...snapshot.filter((record) => !currentKeys.has(dedupeKey(record))),
        ...this.queue,
      ];
      this.reindexQueue();
      this.recordFailure(error);
      throw error;
    }
    // Never pass this to `push` — adapters may mutate the batch array; recovery must
    // still restore the original records.
    const preservedForRetry = [...snapshot];
    try {
      await this.adapter.push(snapshot);
      await this.persistRemoval(snapshotWithRevisions);
      // A record that pushed clears its attempt streak, so a future failure
      // must earn its own bound instead of inheriting old attempts.
      let ledger = this.attemptLedger;
      for (const record of snapshot) ledger = clearOutboxAttempt(ledger, record);
      this.attemptLedger = ledger;
      this.persistAttemptLedger();
      this.refreshBlockedEntities();
      this.recordSuccess();
    } catch (error) {
      const failedRecords =
        error instanceof SyncPushPartialFailureError ? error.failedRecords : preservedForRetry;
      const failedKeys = new Set(failedRecords.map(dedupeKey));
      const succeeded = snapshotWithRevisions.filter(
        (record) => !failedKeys.has(dedupeKey(record)),
      );
      if (error instanceof SyncPushPartialFailureError) {
        try {
          await this.persistRemoval(succeeded);
        } catch (persistenceError) {
          const currentKeys = new Set(this.queue.map(dedupeKey));
          const retryAll = snapshot.filter((record) => !currentKeys.has(dedupeKey(record)));
          this.queue = [...retryAll, ...this.queue];
          this.reindexQueue();
          this.recordFailure(persistenceError);
          throw persistenceError;
        }
      }
      const currentFailures = snapshotWithRevisions.filter((record) => {
        const key = dedupeKey(record);
        return failedKeys.has(key) && this.revisions.get(key) === record.revision;
      });
      // Anything not reported as failed succeeded and should stay dropped;
      // only the actually-failed records go back, ahead of anything enqueued
      // while this flush was in flight. Records that reached the TERMINAL state
      // (a persistent failure past the attempt bound) are NOT requeued: they
      // can never push, and requeueing them is what froze the completeness
      // checkpoint forever.
      // AUD-SH03-B: each record is classified from ITS OWN error. The audited
      // defect classified the adapter's single JOINED message for every failed
      // record, so one entity's missing table made an independently-transient
      // entity look permanently broken — and both were blocked.
      const nowIso = new Date().toISOString();
      let ledger = this.attemptLedger;
      for (const record of succeeded) ledger = clearOutboxAttempt(ledger, record);
      const newlyBlocked: string[] = [];
      let lastFailureClass: OutboxFailureClass = 'transient';
      for (const failed of currentFailures) {
        const recordError =
          error instanceof SyncPushPartialFailureError
            ? error.failureFor(failed)
            : error instanceof Error
              ? error
              : new Error(String(error));
        const failureClass = classifyOutboxFailure(recordError);
        lastFailureClass = failureClass;
        const applied = applyOutboxFailure(ledger, failed, failureClass, nowIso);
        const key = outboxAttemptKey(failed);
        ledger = applied.ledger;
        ledger[key] = { ...ledger[key], revision: failed.revision };
        if (applied.blockedNow) newlyBlocked.push(key);
      }
      const currentKeys = new Set(this.queue.map(dedupeKey));
      const retryRecords = currentFailures.filter(
        (record) => !currentKeys.has(dedupeKey(record)) && !isBlockedIn(ledger, record),
      );
      this.queue = [...retryRecords.map((record) => this.bareRecord(record)), ...this.queue];
      this.reindexQueue();
      this.attemptLedger = ledger;
      this.persistAttemptLedger();
      this.refreshBlockedEntities();
      if (newlyBlocked.length > 0) {
        console.warn(
          `[sync] ${newlyBlocked.length} outbox record(s) can never push and are now blocked (${lastFailureClass}): ${newlyBlocked.join(', ')}. They stay out of the retry queue and are reported in backup status.`,
        );
      }
      this.recordFailure(error);
      throw error;
    }
    await this.persistenceTail;
  }

  private persistAttemptLedger(): void {
    const saveAttemptLedger = this.persistence.saveAttemptLedger?.bind(this.persistence);
    if (!saveAttemptLedger) return;
    const snapshot = { ...this.attemptLedger };
    // `schedulePersistence` is the existing fire-and-forget convention: a
    // ledger write must never fail a flush, but a lost write only costs the
    // terminal verdict (the record simply retries).
    this.schedulePersistence(() => saveAttemptLedger(snapshot));
  }

  /** Recompute the user-facing blocked summary from the ledger. */
  private refreshBlockedEntities(): void {
    const blocked = describeBlockedOutbox(this.attemptLedger);
    this.status = { ...this.status, blockedEntities: blocked };
  }

  private recordSuccess(): void {
    this.status = {
      ...this.status,
      lastSuccessAt: new Date().toISOString(),
      consecutiveFailures: 0,
      lastErrorMessage: null,
      nextRetryAt: null,
    };
    this.schedulePersistence(() => this.persistence.saveStatus(this.status));
  }

  private recordFailure(error: unknown): void {
    const consecutiveFailures = this.status.consecutiveFailures + 1;
    const nextRetryAt = new Date(Date.now() + backoffDelayMs(consecutiveFailures)).toISOString();
    this.status = {
      ...this.status,
      consecutiveFailures,
      lastErrorMessage: error instanceof Error ? error.message : String(error),
      nextRetryAt,
    };
    this.schedulePersistence(() => this.persistence.saveStatus(this.status));
  }
}

export const syncEngine = new SyncEngine(new SupabaseSyncAdapter(), new SqliteSyncPersistence());
