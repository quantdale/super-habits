import { getDatabase } from '@/core/db/client';
import { withSQLiteTransaction } from '@/core/db/transactions';
import type * as SQLite from 'expo-sqlite';
import { claimOwnerBindingOnFirstContent } from '@/core/auth/account.data';
import { getHabitTargetForDate, parseHabitRuleHistory } from '@/features/habits/habits.domain';
import { createId } from '@/lib/id';
import { nowIso, timestampToLocalDateKey, toDateKey } from '@/lib/time';
import type { SyncRecord } from '@/core/sync/sync.engine';
import { runBackupMutation } from '@/core/sync/syncedMutation';
import {
  type LinkedActionEventRecord,
  type LinkedActionEventRow,
  type LinkedActionExecutionRecord,
  type LinkedActionExecutionRow,
  type LinkedActionEffectType,
  type LinkedActionFeature,
  type LinkedActionRuleDefinition,
  type LinkedActionRuleRow,
  type SaveLinkedActionRuleForSourceInput,
  type LinkedActionSourceEntityType,
  type LinkedActionSourceAction,
  type LinkedActionTargetEntityType,
  type LinkedActionTriggerType,
  buildLinkedActionEventRow,
  buildLinkedActionExecutionRow,
  buildLinkedActionRuleRow,
  isSupportedLinkedActionRule,
  normalizeLinkedActionEventRow,
  normalizeLinkedActionExecutionRow,
  normalizeLinkedActionRuleRow,
  serializeLinkedActionEffectPayload,
} from '@/core/linked-actions/linkedActions.types';

/**
 * Wrap a rule write (or set of rule writes) and its durable backup intents in
 * one SQLite transaction. Rule configuration is recoverable user state, so
 * every created/updated/tombstoned rule row enqueues a `linked_action_rules`
 * outbox record in the same transaction the row lands in. The canonical
 * `runBackupMutation` owns transaction-time owner resolution and publication.
 */
async function runWithBackupIntents<T>(
  db: SQLite.SQLiteDatabase,
  collect: (transactionDb: SQLite.SQLiteDatabase, intents: SyncRecord[]) => Promise<T>,
): Promise<T> {
  const outcome = await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const intents: SyncRecord[] = [];
      const value = await collect(transactionDb, intents);
      for (const intent of intents) enqueue(intent);
      return { changed: intents.length > 0, value };
    },
  });
  return outcome.value;
}

function ruleIntent(
  id: string,
  operation: 'create' | 'update' | 'delete',
  updatedAt: string,
): SyncRecord {
  return { entity: 'linked_action_rules', id, updatedAt, operation };
}

async function insertLinkedActionRuleRow(
  db: Awaited<ReturnType<typeof getDatabase>>,
  row: LinkedActionRuleRow,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO linked_action_rules (
       id,
       status,
       direction_policy,
       bidirectional_group_id,
       source_feature,
       source_entity_type,
       source_entity_id,
       trigger_type,
       target_feature,
       target_entity_type,
       target_entity_id,
       effect_type,
       effect_payload,
       created_at,
       updated_at,
       deleted_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.status,
      row.direction_policy,
      row.bidirectional_group_id,
      row.source_feature,
      row.source_entity_type,
      row.source_entity_id,
      row.trigger_type,
      row.target_feature,
      row.target_entity_type,
      row.target_entity_id,
      row.effect_type,
      row.effect_payload,
      row.created_at,
      row.updated_at,
      row.deleted_at,
    ],
  );
  // A linked-action rule is meaningful user content: it durably claims the
  // dataset for the current anonymous owner.
  await claimOwnerBindingOnFirstContent(db);
}

async function updateLinkedActionRuleRow(
  db: Awaited<ReturnType<typeof getDatabase>>,
  row: LinkedActionRuleRow,
): Promise<void> {
  await db.runAsync(
    `UPDATE linked_action_rules
     SET status = ?,
         direction_policy = ?,
         bidirectional_group_id = ?,
         source_feature = ?,
         source_entity_type = ?,
         source_entity_id = ?,
         trigger_type = ?,
         target_feature = ?,
         target_entity_type = ?,
         target_entity_id = ?,
         effect_type = ?,
         effect_payload = ?,
         updated_at = ?,
         deleted_at = ?
     WHERE id = ?`,
    [
      row.status,
      row.direction_policy,
      row.bidirectional_group_id,
      row.source_feature,
      row.source_entity_type,
      row.source_entity_id,
      row.trigger_type,
      row.target_feature,
      row.target_entity_type,
      row.target_entity_id,
      row.effect_type,
      row.effect_payload,
      row.updated_at,
      row.deleted_at,
      row.id,
    ],
  );
}

export async function listMatchingLinkedActionRules(
  source: Pick<LinkedActionSourceAction, 'feature' | 'entityType' | 'entityId' | 'triggerType'>,
  options?: { createdNotAfter?: string },
): Promise<LinkedActionRuleDefinition[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<LinkedActionRuleRow>(
    `SELECT *
     FROM linked_action_rules
     WHERE deleted_at IS NULL
       AND status = 'active'
       AND source_feature = ?
       AND source_entity_type = ?
       AND trigger_type = ?
       AND (source_entity_id = ? OR source_entity_id IS NULL)
       AND (? IS NULL OR created_at <= ?)
     ORDER BY created_at ASC`,
    [
      source.feature,
      source.entityType,
      source.triggerType,
      source.entityId,
      options?.createdNotAfter ?? null,
      options?.createdNotAfter ?? null,
    ],
  );
  return rows.map(normalizeLinkedActionRuleRow);
}

export async function listLinkedActionRulesForSourceEntity(input: {
  feature: LinkedActionFeature;
  entityType: LinkedActionSourceEntityType;
  entityId: string;
}): Promise<LinkedActionRuleDefinition[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<LinkedActionRuleRow>(
    `SELECT *
     FROM linked_action_rules
     WHERE deleted_at IS NULL
       AND source_feature = ?
       AND source_entity_type = ?
       AND source_entity_id = ?
     ORDER BY created_at DESC`,
    [input.feature, input.entityType, input.entityId],
  );
  return rows.map(normalizeLinkedActionRuleRow);
}

export async function replaceLinkedActionRulesForSourceEntity(input: {
  feature: LinkedActionFeature;
  entityType: LinkedActionSourceEntityType;
  entityId: string;
  rules: SaveLinkedActionRuleForSourceInput[];
  db?: Awaited<ReturnType<typeof getDatabase>>;
  enqueue?: (record: SyncRecord) => void;
}): Promise<void> {
  const db = input.db ?? (await getDatabase());
  const apply = async (
    transactionDb: Awaited<ReturnType<typeof getDatabase>>,
    intents: SyncRecord[] | null,
  ): Promise<void> => {
    const pushIntent = (intent: SyncRecord): void => {
      if (input.enqueue) input.enqueue(intent);
      else intents?.push(intent);
    };
    const existingRows = await transactionDb.getAllAsync<LinkedActionRuleRow>(
      `SELECT *
       FROM linked_action_rules
       WHERE deleted_at IS NULL
         AND source_feature = ?
         AND source_entity_type = ?
         AND source_entity_id = ?`,
      [input.feature, input.entityType, input.entityId],
    );
    const existingById = new Map(
      existingRows.map((row) => [row.id, normalizeLinkedActionRuleRow(row)]),
    );
    const keptRuleIds = new Set<string>();
    const now = nowIso();

    for (const ruleInput of input.rules) {
      const source = {
        feature: input.feature,
        entityType: input.entityType,
        entityId: input.entityId,
        triggerType: ruleInput.triggerType,
      };
      const existingRule = ruleInput.existingRuleId
        ? existingById.get(ruleInput.existingRuleId)
        : undefined;

      if (existingRule) {
        if (existingRule.isUnsupported) {
          throw new Error(
            'Unsupported linked action rules must be removed or replaced before saving.',
          );
        }

        const updatedRule: LinkedActionRuleDefinition = {
          id: existingRule.id,
          status: ruleInput.status ?? existingRule.status,
          directionPolicy: ruleInput.directionPolicy ?? existingRule.directionPolicy,
          bidirectionalGroupId: ruleInput.bidirectionalGroupId ?? existingRule.bidirectionalGroupId,
          source,
          target: ruleInput.target,
          isUnsupported: false,
          unsupportedReason: null,
          rawTargetFeature: ruleInput.target.feature,
          rawTargetEntityType: ruleInput.target.entityType,
          rawEffectType: ruleInput.target.effect.type,
          createdAt: existingRule.createdAt,
          updatedAt: now,
          deletedAt: null,
        };
        await updateLinkedActionRuleRow(transactionDb, buildLinkedActionRuleRow(updatedRule));
        pushIntent(ruleIntent(existingRule.id, 'update', now));
        keptRuleIds.add(existingRule.id);
        continue;
      }

      const createdRule: LinkedActionRuleDefinition = {
        id: createId('link'),
        status: ruleInput.status ?? 'active',
        directionPolicy: ruleInput.directionPolicy ?? 'one_way',
        bidirectionalGroupId: ruleInput.bidirectionalGroupId ?? null,
        source,
        target: ruleInput.target,
        isUnsupported: false,
        unsupportedReason: null,
        rawTargetFeature: ruleInput.target.feature,
        rawTargetEntityType: ruleInput.target.entityType,
        rawEffectType: ruleInput.target.effect.type,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await insertLinkedActionRuleRow(transactionDb, buildLinkedActionRuleRow(createdRule));
      pushIntent(ruleIntent(createdRule.id, 'create', now));
      keptRuleIds.add(createdRule.id);
    }

    for (const existingRow of existingRows) {
      if (keptRuleIds.has(existingRow.id)) {
        continue;
      }
      await transactionDb.runAsync(
        `UPDATE linked_action_rules
         SET deleted_at = ?, updated_at = ?
         WHERE id = ?
           AND deleted_at IS NULL`,
        [now, now, existingRow.id],
      );
      pushIntent(ruleIntent(existingRow.id, 'delete', now));
    }
  };

  if (input.enqueue) {
    await apply(db, null);
    return;
  }
  await runWithBackupIntents(db, async (transactionDb, intents) => {
    await apply(transactionDb, intents);
  });
}

export async function deleteLinkedActionRulesForTargetEntity(input: {
  feature: LinkedActionFeature;
  entityType: LinkedActionTargetEntityType;
  entityId: string;
  deletedAt?: string;
  db?: Awaited<ReturnType<typeof getDatabase>>;
  enqueue?: (record: SyncRecord) => void;
}): Promise<void> {
  const db = input.db ?? (await getDatabase());
  const now = input.deletedAt ?? nowIso();
  const apply = async (
    transactionDb: Awaited<ReturnType<typeof getDatabase>>,
    intents: SyncRecord[] | null,
  ): Promise<void> => {
    await transactionDb.runAsync(
      `UPDATE linked_action_rules
       SET deleted_at = ?, updated_at = ?
       WHERE deleted_at IS NULL
         AND target_feature = ?
         AND target_entity_type = ?
         AND target_entity_id = ?`,
      [now, now, input.feature, input.entityType, input.entityId],
    );
    const rows = await transactionDb.getAllAsync<{ id: string }>(
      `SELECT id
       FROM linked_action_rules
       WHERE target_feature = ?
         AND target_entity_type = ?
         AND target_entity_id = ?`,
      [input.feature, input.entityType, input.entityId],
    );
    for (const row of rows) {
      if (input.enqueue) input.enqueue(ruleIntent(row.id, 'delete', now));
      else intents?.push(ruleIntent(row.id, 'delete', now));
    }
  };

  if (input.enqueue) {
    await apply(db, null);
    return;
  }
  await runWithBackupIntents(db, async (transactionDb, intents) => {
    await apply(transactionDb, intents);
  });
}

export async function getLinkedActionEvent(
  eventId: string,
): Promise<LinkedActionEventRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<LinkedActionEventRow>(
    `SELECT *
     FROM linked_action_events
     WHERE id = ?`,
    [eventId],
  );
  return row ? normalizeLinkedActionEventRow(row) : null;
}

export async function createLinkedActionEvent(
  event: LinkedActionEventRecord,
): Promise<LinkedActionEventRecord> {
  const row = buildLinkedActionEventRow(event, nowIso());
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO linked_action_events (
       id,
       chain_id,
       root_event_id,
       parent_event_id,
       chain_depth,
       origin_kind,
       origin_rule_id,
       origin_event_id,
       source_feature,
       source_entity_type,
       source_entity_id,
       trigger_type,
       source_record_id,
       source_date_key,
       source_label,
       occurred_at,
       payload,
       created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT DO NOTHING`,
    [
      row.id,
      row.chain_id,
      row.root_event_id,
      row.parent_event_id,
      row.chain_depth,
      row.origin_kind,
      row.origin_rule_id,
      row.origin_event_id,
      row.source_feature,
      row.source_entity_type,
      row.source_entity_id,
      row.trigger_type,
      row.source_record_id,
      row.source_date_key,
      row.source_label,
      row.occurred_at,
      row.payload,
      row.created_at,
    ],
  );
  const persisted = await db.getFirstAsync<LinkedActionEventRow>(
    `SELECT * FROM linked_action_events WHERE id = ?`,
    [event.eventId],
  );
  if (!persisted) {
    throw new Error(`Linked action event ${event.eventId} was not persisted.`);
  }
  return normalizeLinkedActionEventRow(persisted);
}

/**
 * Persist a linked-action source event inside the CALLER's SQLite transaction.
 *
 * This is the durable dispatch-handoff primitive: source mutations (todo
 * completion, habit threshold crossing, notification completion) write the
 * event row in the SAME transaction as the authoritative row write, then
 * dispatch `processSourceAction` after commit. If the process dies between the
 * two durable boundaries, the event row survives with the full normalized
 * payload and the startup recovery sweep can replay the dispatch exactly once
 * (the engine reads the persisted event by id and its guards/claim leases make
 * replays idempotent). Events are local operational state outside the backup
 * scope, so no outbox intent is required.
 */
export async function insertLinkedActionEventInTransaction(
  transactionDb: SQLite.SQLiteDatabase,
  event: LinkedActionEventRecord,
  createdAt: string,
): Promise<void> {
  const row = buildLinkedActionEventRow(event, createdAt);
  await transactionDb.runAsync(
    `INSERT INTO linked_action_events (
       id,
       chain_id,
       root_event_id,
       parent_event_id,
       chain_depth,
       origin_kind,
       origin_rule_id,
       origin_event_id,
       source_feature,
       source_entity_type,
       source_entity_id,
       trigger_type,
       source_record_id,
       source_date_key,
       source_label,
       occurred_at,
       payload,
       created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT DO NOTHING`,
    [
      row.id,
      row.chain_id,
      row.root_event_id,
      row.parent_event_id,
      row.chain_depth,
      row.origin_kind,
      row.origin_rule_id,
      row.origin_event_id,
      row.source_feature,
      row.source_entity_type,
      row.source_entity_id,
      row.trigger_type,
      row.source_record_id,
      row.source_date_key,
      row.source_label,
      row.occurred_at,
      row.payload,
      row.created_at,
    ],
  );
}

/**
 * Atomically persist a `linked_action_events` row inside the caller's source
 * write transaction ONLY when at least one active rule matches (preserving the
 * RA-HAB-03 zero-event guard while ensuring crash recovery via
 * `recoverPendingLinkedActions` never drops the linked effect).
 */
export async function persistLinkedActionEventIfRuleMatchesInTransaction(
  transactionDb: SQLite.SQLiteDatabase,
  input: {
    eventId?: string;
    feature: LinkedActionFeature;
    entityType: LinkedActionSourceEntityType;
    entityId: string | null;
    triggerType: LinkedActionTriggerType;
    sourceRecordId: string | null;
    sourceDateKey: string | null;
    occurredAt: string;
    label: string | null;
    payload?: Record<string, unknown>;
  },
): Promise<string | null> {
  const match = await transactionDb.getFirstAsync<{ id: string }>(
    `SELECT id
     FROM linked_action_rules
     WHERE deleted_at IS NULL
       AND status = 'active'
       AND source_feature = ?
       AND source_entity_type = ?
       AND trigger_type = ?
       AND (source_entity_id IS NULL OR source_entity_id = ?)
     LIMIT 1`,
    [input.feature, input.entityType, input.triggerType, input.entityId ?? ''],
  );
  if (!match) return null;

  const eventId = input.eventId ?? createId('levt');
  const chainId = createId('lchain');
  const recordedAt = nowIso();
  const event: LinkedActionEventRecord = {
    eventId,
    feature: input.feature,
    entityType: input.entityType,
    entityId: input.entityId,
    triggerType: input.triggerType,
    sourceRecordId: input.sourceRecordId,
    sourceDateKey: input.sourceDateKey,
    occurredAt: input.occurredAt,
    recordedAt,
    label: input.label,
    payload: input.payload ?? {},
    origin: {
      originKind: 'user',
      originRuleId: null,
      originEventId: null,
    },
    chain: {
      chainId,
      rootEventId: eventId,
      parentEventId: null,
      depth: 0,
    },
  };
  await insertLinkedActionEventInTransaction(transactionDb, event, recordedAt);
  return eventId;
}

/**
 * List durable linked-action events still awaiting dispatch for startup
 * recovery: created inside the lookback window and still owing work to at
 * least one rule.
 *
 * Completion is decided at RULE granularity, mirroring the engine's durable
 * unit (`UNIQUE(rule_id, source_event_id)`): an event is pending while some
 * eligible rule has no terminal (`applied`/`skipped`) execution for it. A
 * crash after rule A finished but before rule B did therefore keeps the
 * event pending until rule B settles — rule A's terminal execution does not
 * consume its siblings. Rule eligibility mirrors
 * `listMatchingLinkedActionRules` (active, not deleted, matching the source
 * signature) and adds the historical bound: only rules recorded at or before
 * the event row existed may act on it, so rules authored after a historical
 * event never gain retroactive effects and events with no applicable rules
 * are never re-swept.
 *
 * Events are local operational state, so this is deliberately a plain read
 * with no sync involvement. The correlated per-rule lookup resolves through
 * the `idx_linked_action_executions_source_rule (rule_id, source_event_id)`
 * unique index, keeping each probe an index seek rather than a scan.
 */
export async function listPendingRecoveryLinkedActionEvents(
  cutoffIso: string,
): Promise<LinkedActionEventRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<LinkedActionEventRow>(
    `SELECT e.*
     FROM linked_action_events AS e
     WHERE e.occurred_at >= ?
       AND (CASE WHEN json_valid(e.payload) = 1 THEN json_extract(e.payload, '$._cancelledReason') ELSE NULL END) IS NULL
       AND EXISTS (
         SELECT 1
         FROM linked_action_rules AS r
         WHERE r.deleted_at IS NULL
           AND r.status = 'active'
           AND r.created_at <= e.created_at
           AND r.source_feature = e.source_feature
           AND r.source_entity_type = e.source_entity_type
           AND r.trigger_type = e.trigger_type
           AND (r.source_entity_id = e.source_entity_id OR r.source_entity_id IS NULL)
           AND NOT EXISTS (
             SELECT 1
             FROM linked_action_executions AS x
             WHERE x.source_event_id = e.id
               AND x.rule_id = r.id
               AND x.status IN ('applied', 'skipped', 'duplicate', 'reversed')
           )
       )
     ORDER BY e.occurred_at ASC`,
    [cutoffIso],
  );
  return rows.map(normalizeLinkedActionEventRow);
}

export async function getLinkedActionExecutionByRuleAndSourceEvent(
  ruleId: string,
  sourceEventId: string,
): Promise<LinkedActionExecutionRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<LinkedActionExecutionRow>(
    `SELECT *
     FROM linked_action_executions
     WHERE rule_id = ?
       AND source_event_id = ?`,
    [ruleId, sourceEventId],
  );
  return row ? normalizeLinkedActionExecutionRow(row) : null;
}

export async function getLinkedActionExecutionByChainFingerprint(
  chainId: string,
  ruleId: string,
  effectFingerprint: string,
): Promise<LinkedActionExecutionRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<LinkedActionExecutionRow>(
    `SELECT *
     FROM linked_action_executions
     WHERE chain_id = ?
       AND rule_id = ?
       AND effect_fingerprint = ?`,
    [chainId, ruleId, effectFingerprint],
  );
  return row ? normalizeLinkedActionExecutionRow(row) : null;
}

/**
 * Effects that MINT A NEW ROW on every application. They are not idempotent by
 * target state (unlike `todo.complete` or `habit.ensure_daily_target`), so a
 * second fire of the same rule for the same source entity on the same local
 * day would produce a second calorie entry / focus session / workout log —
 * once-per-day effects that reward XP twice when they double-apply.
 */
const SINGLE_PRODUCED_ROW_EFFECT_TYPES = ['calorie.log', 'pomodoro.log', 'workout.log'] as const;

/** True only for the effects that mint a fresh row on every application. */
export function isSingleProducedRowEffectType(effectType: string): boolean {
  return (SINGLE_PRODUCED_ROW_EFFECT_TYPES as readonly string[]).includes(effectType);
}

/**
 * Prior execution of the SAME rule for the same source entity, trigger and
 * local day — scoped to one effect type.
 *
 * The effect type must be part of the lookup: a rule can be re-authored in
 * place (the editor keeps `existingRuleId`), so its durable identity outlives
 * its effect type. Without the scope, a `pomodoro.log` receipt left on disk by
 * the previous effect made a later `todo.complete` rule report a duplicate and
 * skip the completion entirely.
 */
export async function getAppliedProducedRowExecution(
  ruleId: string,
  effectType: LinkedActionEffectType,
  sourceFeature: LinkedActionFeature,
  sourceEntityType: LinkedActionSourceEntityType,
  sourceEntityId: string,
  triggerType: LinkedActionTriggerType,
  sourceDateKey: string,
): Promise<LinkedActionExecutionRecord | null> {
  if (!isSingleProducedRowEffectType(effectType)) {
    return null;
  }

  const db = await getDatabase();
  const row = await db.getFirstAsync<LinkedActionExecutionRow>(
    `SELECT e.*
     FROM linked_action_executions e
     INNER JOIN linked_action_events ev
       ON ev.id = e.source_event_id
     WHERE e.rule_id = ?
       AND e.effect_type = ?
       AND e.status IN ('planned', 'running', 'applied', 'skipped', 'failed')
       AND NOT (
         e.status = 'skipped'
         AND (
           COALESCE(e.error_message, '') LIKE 'source_%'
           OR (CASE WHEN json_valid(ev.payload) = 1 THEN json_extract(ev.payload, '$._cancelledReason') ELSE NULL END) IS NOT NULL
         )
       )
       AND ev.source_feature = ?
       AND ev.source_entity_type = ?
       AND ev.source_entity_id = ?
       AND ev.trigger_type = ?
       AND ev.source_date_key = ?
     ORDER BY e.created_at DESC
     LIMIT 1`,
    [
      ruleId,
      effectType,
      sourceFeature,
      sourceEntityType,
      sourceEntityId,
      triggerType,
      sourceDateKey,
    ],
  );
  return row ? normalizeLinkedActionExecutionRow(row) : null;
}

export async function getAppliedHabitIncrementExecution(
  ruleId: string,
  sourceFeature: LinkedActionFeature,
  sourceEntityType: LinkedActionSourceEntityType,
  sourceEntityId: string,
  triggerType: LinkedActionTriggerType,
  sourceDateKey: string,
  sourceRecordId?: string | null,
): Promise<LinkedActionExecutionRecord | null> {
  const db = await getDatabase();
  const scopeByRecord =
    Boolean(sourceRecordId) &&
    (triggerType === 'pomodoro.focus_completed' ||
      triggerType === 'workout.completed' ||
      triggerType === 'calorie.entry_logged');
  const row = await db.getFirstAsync<LinkedActionExecutionRow>(
    `SELECT e.*
     FROM linked_action_executions e
     INNER JOIN linked_action_events ev
       ON ev.id = e.source_event_id
     WHERE e.rule_id = ?
       AND e.effect_type = 'habit.increment'
       AND e.status IN ('planned', 'running', 'applied', 'skipped', 'failed')
       AND NOT (
         e.status = 'skipped'
         AND (
           COALESCE(e.error_message, '') LIKE 'source_%'
           OR (CASE WHEN json_valid(ev.payload) = 1 THEN json_extract(ev.payload, '$._cancelledReason') ELSE NULL END) IS NOT NULL
         )
       )
       AND ev.source_feature = ?
       AND ev.source_entity_type = ?
       AND ev.source_entity_id = ?
       AND ev.trigger_type = ?
       AND ev.source_date_key = ?
       ${scopeByRecord ? 'AND ev.source_record_id = ?' : ''}
     ORDER BY e.created_at DESC
     LIMIT 1`,
    scopeByRecord
      ? [
          ruleId,
          sourceFeature,
          sourceEntityType,
          sourceEntityId,
          triggerType,
          sourceDateKey,
          sourceRecordId!,
        ]
      : [ruleId, sourceFeature, sourceEntityType, sourceEntityId, triggerType, sourceDateKey],
  );
  return row ? normalizeLinkedActionExecutionRow(row) : null;
}

export async function createLinkedActionExecution(
  execution: Omit<LinkedActionExecutionRecord, 'id' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  },
): Promise<LinkedActionExecutionRecord> {
  const now = nowIso();
  const record: LinkedActionExecutionRecord = {
    id: execution.id ?? createId('lexec'),
    ruleId: execution.ruleId,
    sourceEventId: execution.sourceEventId,
    chainId: execution.chainId,
    rootEventId: execution.rootEventId,
    originRuleId: execution.originRuleId,
    effectType: execution.effectType,
    effectFingerprint: execution.effectFingerprint,
    status: execution.status,
    targetFeature: execution.targetFeature,
    targetEntityType: execution.targetEntityType,
    targetEntityId: execution.targetEntityId,
    producedEntityType: execution.producedEntityType,
    producedEntityId: execution.producedEntityId,
    noticePayload: execution.noticePayload,
    errorMessage: execution.errorMessage,
    createdAt: now,
    updatedAt: now,
  };

  const row = buildLinkedActionExecutionRow(record);
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO linked_action_executions (
       id,
       rule_id,
       source_event_id,
       chain_id,
       root_event_id,
       origin_rule_id,
       effect_type,
       effect_fingerprint,
       status,
       target_feature,
       target_entity_type,
       target_entity_id,
       produced_entity_type,
       produced_entity_id,
       notice_payload,
       error_message,
       created_at,
       updated_at
     )
     SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
     WHERE EXISTS (
       SELECT 1
       FROM linked_action_events AS ev
       WHERE ev.id = ?
         AND (CASE WHEN json_valid(ev.payload) = 1 THEN json_extract(ev.payload, '$._cancelledReason') ELSE NULL END) IS NULL
     )
     ON CONFLICT DO NOTHING`,
    [
      row.id,
      row.rule_id,
      row.source_event_id,
      row.chain_id,
      row.root_event_id,
      row.origin_rule_id,
      row.effect_type,
      row.effect_fingerprint,
      row.status,
      row.target_feature,
      row.target_entity_type,
      row.target_entity_id,
      row.produced_entity_type,
      row.produced_entity_id,
      row.notice_payload,
      row.error_message,
      row.created_at,
      row.updated_at,
      row.source_event_id,
    ],
  );
  const persisted =
    (await db.getFirstAsync<LinkedActionExecutionRow>(
      `SELECT * FROM linked_action_executions WHERE id = ?`,
      [record.id],
    )) ??
    (await db.getFirstAsync<LinkedActionExecutionRow>(
      `SELECT *
       FROM linked_action_executions
       WHERE rule_id = ? AND source_event_id = ?`,
      [record.ruleId, record.sourceEventId],
    )) ??
    (await db.getFirstAsync<LinkedActionExecutionRow>(
      `SELECT *
       FROM linked_action_executions
       WHERE chain_id = ? AND rule_id = ? AND effect_fingerprint = ?`,
      [record.chainId, record.ruleId, record.effectFingerprint],
    ));
  if (!persisted) {
    const latestEvent = await db.getFirstAsync<{ cancelled_reason: string | null }>(
      `SELECT CASE WHEN json_valid(payload) = 1 THEN json_extract(payload, '$._cancelledReason') ELSE NULL END AS cancelled_reason
       FROM linked_action_events
       WHERE id = ?`,
      [record.sourceEventId],
    );
    if (!latestEvent || latestEvent.cancelled_reason) {
      return {
        ...record,
        status: 'skipped',
        errorMessage: latestEvent?.cancelled_reason ?? 'source_cancelled',
      };
    }
    throw new Error(`Linked action execution ${record.id} was not persisted.`);
  }
  return normalizeLinkedActionExecutionRow(persisted);
}

export async function updateLinkedActionExecution(
  id: string,
  updates: Partial<
    Pick<
      LinkedActionExecutionRecord,
      'status' | 'producedEntityType' | 'producedEntityId' | 'noticePayload' | 'errorMessage'
    >
  >,
): Promise<void> {
  const db = await getDatabase();
  await updateLinkedActionExecutionInDatabase(db, id, updates);
}

export async function updateLinkedActionExecutionInTransaction(
  db: SQLite.SQLiteDatabase,
  id: string,
  updates: Partial<
    Pick<
      LinkedActionExecutionRecord,
      'status' | 'producedEntityType' | 'producedEntityId' | 'noticePayload' | 'errorMessage'
    >
  >,
): Promise<void> {
  await updateLinkedActionExecutionInDatabase(db, id, updates);
}

/**
 * Atomically mark a claimed (`running`) execution `applied` inside the caller's
 * effect transaction and merge reversal metadata (`appliedDelta`, `creditedDateKey`)
 * into `notice_payload` JSON so crash recovery / reversal never has to guess
 * the contribution or credited day if the process exits before post-commit
 * notice enrichment.
 *
 * Returns `true` ONLY when this call transitioned `status = 'running' -> 'applied'`.
 * When cancellation/settlement already marked the execution `'skipped'` or deleted
 * it, returns `false` so the caller aborts without mutating target progress.
 */
export async function markLinkedActionExecutionAppliedInTransaction(
  db: SQLite.SQLiteDatabase,
  executionId: string,
  metadata?: {
    appliedDelta?: number;
    creditedDateKey?: string;
  },
): Promise<boolean> {
  const eventRow = await db.getFirstAsync<LinkedActionEventRow>(
    `SELECT ev.*
     FROM linked_action_events AS ev
     INNER JOIN linked_action_executions AS x
       ON x.source_event_id = ev.id
     WHERE x.id = ?`,
    [executionId],
  );
  if (!eventRow) return false;
  const event = normalizeLinkedActionEventRow(eventRow);
  if (
    typeof event.payload?._cancelledReason === 'string' &&
    event.payload._cancelledReason.length > 0
  ) {
    return false;
  }
  if (!(await isLinkedActionEventSourceLiveForDispatchInTransaction(db, event))) {
    return false;
  }

  const fields: string[] = ['updated_at = ?', "status = 'applied'", 'error_message = NULL'];
  const values: (string | number | null)[] = [nowIso()];

  const jsonSetPairs: string[] = [];
  if (
    typeof metadata?.appliedDelta === 'number' &&
    Number.isFinite(metadata.appliedDelta) &&
    metadata.appliedDelta > 0
  ) {
    jsonSetPairs.push("'$.appliedDelta'", '?');
    values.push(metadata.appliedDelta);
  }
  if (typeof metadata?.creditedDateKey === 'string' && metadata.creditedDateKey.length > 0) {
    jsonSetPairs.push("'$.creditedDateKey'", '?');
    values.push(metadata.creditedDateKey);
  }
  if (jsonSetPairs.length > 0) {
    fields.push(
      `notice_payload = json_set(CASE WHEN notice_payload IS NOT NULL AND json_valid(notice_payload) = 1 AND json_type(notice_payload) = 'object' THEN notice_payload ELSE '{}' END, ${jsonSetPairs.join(', ')})`,
    );
  }

  values.push(executionId);
  const result = await db.runAsync(
    `UPDATE linked_action_executions
     SET ${fields.join(', ')}
     WHERE id = ?
       AND status = 'running'
       AND EXISTS (
         SELECT 1
         FROM linked_action_events AS ev
         WHERE ev.id = linked_action_executions.source_event_id
           AND (CASE WHEN json_valid(ev.payload) = 1 THEN json_extract(ev.payload, '$._cancelledReason') ELSE NULL END) IS NULL
       )`,
    values,
  );
  return (result?.changes ?? 0) === 1;
}

async function updateLinkedActionExecutionInDatabase(
  db: SQLite.SQLiteDatabase,
  id: string,
  updates: Partial<
    Pick<
      LinkedActionExecutionRecord,
      'status' | 'producedEntityType' | 'producedEntityId' | 'noticePayload' | 'errorMessage'
    >
  >,
): Promise<void> {
  const fields: string[] = ['updated_at = ?'];
  const values: (string | null)[] = [nowIso()];

  if (updates.status !== undefined) {
    fields.push('status = ?');
    values.push(updates.status);
  }
  if (updates.producedEntityType !== undefined) {
    fields.push('produced_entity_type = ?');
    values.push(updates.producedEntityType);
  }
  if (updates.producedEntityId !== undefined) {
    fields.push('produced_entity_id = ?');
    values.push(updates.producedEntityId);
  }
  if (updates.noticePayload !== undefined) {
    fields.push('notice_payload = ?');
    values.push(updates.noticePayload ? JSON.stringify(updates.noticePayload) : null);
  }
  if (updates.errorMessage !== undefined) {
    fields.push('error_message = ?');
    values.push(updates.errorMessage);
  }

  values.push(id);
  const result = await db.runAsync(
    `UPDATE linked_action_executions
     SET ${fields.join(', ')}
     WHERE id = ?`,
    values,
  );
  if (result.changes !== 1) {
    throw new Error(`Linked action execution ${id} was not found while finalizing.`);
  }
}

/** Claim a planned/failed execution, or reclaim a stale interrupted runner. */
export async function claimLinkedActionExecution(
  id: string,
  staleBefore: string,
): Promise<boolean> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `UPDATE linked_action_executions
     SET status = 'running', updated_at = ?, error_message = NULL
     WHERE id = ?
       AND (
         status IN ('planned', 'failed')
         OR (status = 'running' AND updated_at <= ?)
       )
       AND EXISTS (
         SELECT 1
         FROM linked_action_events AS ev
         WHERE ev.id = linked_action_executions.source_event_id
           AND (CASE WHEN json_valid(ev.payload) = 1 THEN json_extract(ev.payload, '$._cancelledReason') ELSE NULL END) IS NULL
       )`,
    [nowIso(), id, staleBefore],
  );
  return result.changes === 1;
}

/**
 * Atomically claim an `applied` execution for reversal inside the caller's
 * SQLite transaction. Returns `true` ONLY when this call transitioned
 * `status: 'applied' -> 'reversed'`. Any concurrent or duplicate reversal sees
 * `changes === 0` and must abort without mutating target progress.
 */
export async function claimLinkedActionExecutionReversalInTransaction(
  db: SQLite.SQLiteDatabase,
  executionId: string,
): Promise<boolean> {
  const result = await db.runAsync(
    `UPDATE linked_action_executions
     SET status = 'reversed',
         error_message = NULL,
         updated_at = ?
     WHERE id = ?
       AND status = 'applied'`,
    [nowIso(), executionId],
  );
  return result?.changes === 1;
}

/**
 * Cancel/settle any pending linked-action events and non-terminal executions
 * for a deleted, reopened, or source-key-updated source record inside the
 * caller's SQLite transaction. Preserves events that hold terminal receipts
 * (`applied`, `skipped`, `duplicate`, `reversed`) so post-commit reversal
 * reconciliation can still reverse `applied` effects while ensuring unapplied
 * events never replay at startup.
 */
export async function settlePendingLinkedActionEventsForSourceInTransaction(
  transactionDb: SQLite.SQLiteDatabase,
  input: {
    feature: LinkedActionFeature;
    entityType: LinkedActionSourceEntityType;
    sourceRecordId?: string | null;
    entityId?: string | null;
    sourceDateKey?: string | null;
    reason?: string;
    updatedAt?: string;
  },
): Promise<void> {
  const clauses: string[] = [`source_feature = ?`, `source_entity_type = ?`];
  const params: (string | number | null)[] = [input.feature, input.entityType];

  if (input.sourceRecordId) {
    clauses.push(`source_record_id = ?`);
    params.push(input.sourceRecordId);
  } else if (input.entityId) {
    clauses.push(`source_entity_id = ?`);
    params.push(input.entityId);
    if (input.sourceDateKey) {
      clauses.push(`source_date_key = ?`);
      params.push(input.sourceDateKey);
    }
  } else {
    return;
  }

  const eventFilterSql = clauses.join(' AND ');
  const updatedAt = input.updatedAt ?? nowIso();
  const reason = input.reason ?? 'source_cancelled';

  await transactionDb.runAsync(
    `UPDATE linked_action_executions
     SET status = 'skipped',
         error_message = ?,
         updated_at = ?
     WHERE status IN ('planned', 'running', 'failed')
       AND source_event_id IN (
         SELECT id FROM linked_action_events WHERE ${eventFilterSql}
       )
       AND EXISTS (
         SELECT 1
         FROM linked_action_executions AS terminal
         WHERE terminal.source_event_id = linked_action_executions.source_event_id
           AND terminal.status IN ('applied', 'skipped', 'duplicate', 'reversed')
       )`,
    [reason, updatedAt, ...params],
  );

  await transactionDb.runAsync(
    `DELETE FROM linked_action_executions
     WHERE status IN ('planned', 'running', 'failed')
       AND source_event_id IN (
         SELECT id FROM linked_action_events WHERE ${eventFilterSql}
       )
       AND NOT EXISTS (
         SELECT 1
         FROM linked_action_executions AS terminal
         WHERE terminal.source_event_id = linked_action_executions.source_event_id
           AND terminal.status IN ('applied', 'skipped', 'duplicate', 'reversed')
       )`,
    params,
  );

  // Retain ALL matching events as cancelled tombstones instead of deleting
  // them, so an in-flight post-commit `processSourceAction` cannot recreate a
  // deleted pending event with an uncancelled payload. `listPendingRecoveryLinkedActionEvents`
  // ignores events with `$._cancelledReason`, and `pruneSettledLinkedActionHistory`
  // cleans them up after retention.
  await transactionDb.runAsync(
    `UPDATE linked_action_events
     SET payload = json_set(
       CASE WHEN json_valid(payload) = 1 AND json_type(payload) = 'object' THEN payload ELSE '{}' END,
       '$._cancelledReason',
       ?
     )
     WHERE ${eventFilterSql}`,
    [reason, ...params],
  );

  // For events that already hold terminal receipts (e.g. an already-applied
  // sibling rule), pre-settle all remaining matching rules that have not yet
  // created executions so an in-flight engine loop sees explicit skipped
  // receipts alongside the surviving terminal receipt.
  const survivingTerminalEventRows =
    (await transactionDb.getAllAsync<LinkedActionEventRow>(
      `SELECT *
       FROM linked_action_events
       WHERE ${eventFilterSql}
         AND EXISTS (
           SELECT 1
           FROM linked_action_executions AS x
           WHERE x.source_event_id = linked_action_events.id
             AND x.status IN ('applied', 'skipped', 'duplicate', 'reversed')
         )`,
      params,
    )) ?? [];
  for (const eventRow of survivingTerminalEventRows) {
    await insertSkippedExecutionsForUnsettledRulesInTransaction(
      transactionDb,
      normalizeLinkedActionEventRow(eventRow),
      reason,
      updatedAt,
    );
  }
}

async function insertSkippedExecutionsForUnsettledRulesInTransaction(
  transactionDb: SQLite.SQLiteDatabase,
  event: LinkedActionEventRecord,
  reason: string,
  now: string,
): Promise<void> {
  const ruleRows =
    (await transactionDb.getAllAsync<LinkedActionRuleRow>(
      `SELECT *
       FROM linked_action_rules
       WHERE deleted_at IS NULL
         AND status = 'active'
         AND source_feature = ?
         AND source_entity_type = ?
         AND trigger_type = ?
         AND (source_entity_id = ? OR source_entity_id IS NULL)
         AND created_at <= ?
       ORDER BY created_at ASC`,
      [event.feature, event.entityType, event.triggerType, event.entityId, event.recordedAt],
    )) ?? [];

  for (const ruleRow of ruleRows) {
    const rule = normalizeLinkedActionRuleRow(ruleRow);
    if (!isSupportedLinkedActionRule(rule)) continue;
    const existing = await transactionDb.getFirstAsync<{ id: string }>(
      `SELECT id
       FROM linked_action_executions
       WHERE rule_id = ?
         AND source_event_id = ?`,
      [rule.id, event.eventId],
    );
    if (existing) continue;

    const effectFingerprint = [
      rule.id,
      rule.target.feature,
      rule.target.entityType,
      rule.target.entityId ?? 'none',
      rule.target.effect.type,
      serializeLinkedActionEffectPayload(rule.target.effect),
    ].join('|');
    const row = buildLinkedActionExecutionRow({
      id: createId('lexec'),
      ruleId: rule.id,
      sourceEventId: event.eventId,
      chainId: event.chain.chainId,
      rootEventId: event.chain.rootEventId,
      originRuleId: event.origin.originRuleId,
      effectType: rule.target.effect.type,
      effectFingerprint,
      status: 'skipped',
      targetFeature: rule.target.feature,
      targetEntityType: rule.target.entityType,
      targetEntityId: rule.target.entityId,
      producedEntityType: null,
      producedEntityId: null,
      noticePayload: null,
      errorMessage: reason,
      createdAt: now,
      updatedAt: now,
    });

    await transactionDb.runAsync(
      `INSERT INTO linked_action_executions (
         id,
         rule_id,
         source_event_id,
         chain_id,
         root_event_id,
         origin_rule_id,
         effect_type,
         effect_fingerprint,
         status,
         target_feature,
         target_entity_type,
         target_entity_id,
         produced_entity_type,
         produced_entity_id,
         notice_payload,
         error_message,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
      [
        row.id,
        row.rule_id,
        row.source_event_id,
        row.chain_id,
        row.root_event_id,
        row.origin_rule_id,
        row.effect_type,
        row.effect_fingerprint,
        row.status,
        row.target_feature,
        row.target_entity_type,
        row.target_entity_id,
        row.produced_entity_type,
        row.produced_entity_id,
        row.notice_payload,
        row.error_message,
        row.created_at,
        row.updated_at,
      ],
    );
  }
}

function resolveEventSourceRecordId(event: LinkedActionEventRecord): string | null {
  if (event.sourceRecordId) return event.sourceRecordId;
  const payloadSourceRecordId = event.payload?.sourceRecordId;
  return typeof payloadSourceRecordId === 'string' && payloadSourceRecordId.length > 0
    ? payloadSourceRecordId
    : null;
}

function safeTimestampToDateKey(timestamp: string, fallback?: string): string | null {
  const parsed = new Date(timestamp);
  if (!Number.isNaN(parsed.getTime())) {
    return timestampToLocalDateKey(timestamp);
  }
  return fallback ?? null;
}

export async function isLinkedActionEventSourceLiveInTransaction(
  db: SQLite.SQLiteDatabase,
  event: LinkedActionEventRecord,
): Promise<boolean> {
  const sourceRecordId = resolveEventSourceRecordId(event);

  switch (event.triggerType) {
    case 'calorie.entry_logged': {
      if (!sourceRecordId) return true;
      const row = await db.getFirstAsync<{ consumed_on: string; meal_type: string }>(
        `SELECT consumed_on, meal_type
         FROM calorie_entries
         WHERE id = ?
           AND deleted_at IS NULL`,
        [sourceRecordId],
      );
      if (!row) return false;
      const expectedDateKey = event.sourceDateKey ?? safeTimestampToDateKey(event.occurredAt);
      if (expectedDateKey && row.consumed_on !== expectedDateKey) return false;
      const payloadMealType =
        typeof event.payload?.mealType === 'string' && event.payload.mealType.length > 0
          ? event.payload.mealType
          : null;
      const expectedMealType =
        payloadMealType ??
        (event.entityId && ['breakfast', 'lunch', 'dinner', 'snack'].includes(event.entityId)
          ? event.entityId
          : null);
      if (expectedMealType && row.meal_type !== expectedMealType) return false;
      return true;
    }
    case 'workout.completed': {
      if (!sourceRecordId) return true;
      // workout_logs is hard-deleted (no deleted_at column; deleteWorkoutLog
      // removes the row directly).
      const row = await db.getFirstAsync<{ id: string; routine_id: string }>(
        `SELECT id, routine_id
         FROM workout_logs
         WHERE id = ?`,
        [sourceRecordId],
      );
      if (!row) return false;
      if (event.entityId && row.routine_id !== event.entityId) return false;
      return true;
    }
    case 'todo.completed': {
      const todoId = event.entityId ?? sourceRecordId;
      if (!todoId) return false;
      const row = await db.getFirstAsync<{ id: string }>(
        `SELECT id
         FROM todos
         WHERE id = ?
           AND deleted_at IS NULL
           AND completed = 1`,
        [todoId],
      );
      return Boolean(row);
    }
    case 'habit.completed_for_day': {
      const habitId = event.entityId;
      const dateKey = event.sourceDateKey ?? safeTimestampToDateKey(event.occurredAt);
      if (!habitId || !dateKey) return false;
      const habit = await db.getFirstAsync<{
        id: string;
        target_per_day: number;
        created_at: string;
        rule_history: string | null;
      }>(
        `SELECT id, target_per_day, created_at, rule_history
         FROM habits
         WHERE id = ?
           AND deleted_at IS NULL`,
        [habitId],
      );
      if (!habit) return false;
      const fallbackCreationDate = safeTimestampToDateKey(habit.created_at) ?? toDateKey();
      const targetPerDay = getHabitTargetForDate(
        parseHabitRuleHistory(habit.rule_history),
        dateKey,
        habit.target_per_day,
        fallbackCreationDate,
      );
      if (targetPerDay <= 0) return false;
      const completion = await db.getFirstAsync<{ count: number }>(
        `SELECT count
         FROM habit_completions
         WHERE habit_id = ?
           AND date_key = ?`,
        [habitId, dateKey],
      );
      return (completion?.count ?? 0) >= targetPerDay;
    }
    case 'habit.progress_incremented': {
      if (!event.entityId) return false;
      const habit = await db.getFirstAsync<{ id: string }>(
        `SELECT id
         FROM habits
         WHERE id = ?
           AND deleted_at IS NULL`,
        [event.entityId],
      );
      if (!habit) return false;
      const dateKey = event.sourceDateKey ?? safeTimestampToDateKey(event.occurredAt);
      if (!dateKey) return true;
      const completion = await db.getFirstAsync<{ count: number }>(
        `SELECT count
         FROM habit_completions
         WHERE habit_id = ?
           AND date_key = ?`,
        [event.entityId, dateKey],
      );
      return (completion?.count ?? 0) > 0;
    }
    case 'pomodoro.focus_completed': {
      if (!sourceRecordId) return true;
      const row = await db.getFirstAsync<{ id: string }>(
        `SELECT id
         FROM pomodoro_sessions
         WHERE id = ?`,
        [sourceRecordId],
      );
      return Boolean(row);
    }
    default:
      return true;
  }
}

/**
 * Dispatch-time and atomic in-transaction source liveness check.
 *
 * For record-backed triggers (`calorie.entry_logged`, `workout.completed`,
 * `pomodoro.focus_completed`), performs the full canonical record check
 * (existence, non-deletion, date/meal/routine match). For entity-backed
 * triggers (`todo.completed`, `habit.*`), validates that the source entity
 * still exists and is not deleted (reopen / below-target cancellation is
 * enforced atomically via the retained `$._cancelledReason` tombstone on the
 * persisted event row).
 */
export async function isLinkedActionEventSourceLiveForDispatchInTransaction(
  db: SQLite.SQLiteDatabase,
  event: LinkedActionEventRecord,
): Promise<boolean> {
  switch (event.triggerType) {
    case 'calorie.entry_logged':
    case 'workout.completed':
    case 'pomodoro.focus_completed':
      return isLinkedActionEventSourceLiveInTransaction(db, event);
    case 'todo.completed': {
      const todoId = event.entityId ?? resolveEventSourceRecordId(event);
      if (!todoId) return false;
      const row = await db.getFirstAsync<{ id: string }>(
        `SELECT id
         FROM todos
         WHERE id = ?
           AND deleted_at IS NULL`,
        [todoId],
      );
      return Boolean(row);
    }
    case 'habit.completed_for_day':
    case 'habit.progress_incremented': {
      if (!event.entityId) return false;
      const row = await db.getFirstAsync<{ id: string }>(
        `SELECT id
         FROM habits
         WHERE id = ?
           AND deleted_at IS NULL`,
        [event.entityId],
      );
      return Boolean(row);
    }
    default:
      return true;
  }
}

export async function isLinkedActionEventSourceLiveForDispatch(
  event: LinkedActionEventRecord,
): Promise<boolean> {
  const db = await getDatabase();
  return isLinkedActionEventSourceLiveForDispatchInTransaction(db, event);
}

/**
 * Defense-in-depth source liveness check before replaying a pending event on
 * startup. Returns `false` if the originating record was deleted, moved,
 * reopened, or dropped below target so `recoverPendingLinkedActions` skips and
 * settles the stale event instead of crediting deleted/undone work.
 */
export async function isLinkedActionEventSourceLive(
  event: LinkedActionEventRecord,
): Promise<boolean> {
  const db = await getDatabase();
  return isLinkedActionEventSourceLiveInTransaction(db, event);
}

/**
 * Cleanly settle an invalid/cancelled pending event discovered during startup
 * recovery. Removes unapplied events outright when they hold no terminal
 * receipts, or settles remaining unfinished rules to `skipped` when terminal
 * receipts (such as an `applied` sibling rule awaiting reversal) must remain.
 */
export async function settleCancelledLinkedActionEvent(
  event: LinkedActionEventRecord,
  reason = 'source_deleted',
): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  await withSQLiteTransaction(db, async (transactionDb) => {
    const terminal = await transactionDb.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n
       FROM linked_action_executions
       WHERE source_event_id = ?
         AND status IN ('applied', 'skipped', 'duplicate', 'reversed')`,
      [event.eventId],
    );

    if ((terminal?.n ?? 0) === 0) {
      await transactionDb.runAsync(
        `DELETE FROM linked_action_executions
         WHERE source_event_id = ?
           AND status IN ('planned', 'running', 'failed')`,
        [event.eventId],
      );
      await transactionDb.runAsync(
        `UPDATE linked_action_events
         SET payload = json_set(
           CASE WHEN json_valid(payload) = 1 AND json_type(payload) = 'object' THEN payload ELSE '{}' END,
           '$._cancelledReason',
           ?
         )
         WHERE id = ?`,
        [reason, event.eventId],
      );
      return;
    }

    await transactionDb.runAsync(
      `UPDATE linked_action_executions
       SET status = 'skipped',
           error_message = ?,
           updated_at = ?
       WHERE source_event_id = ?
         AND status IN ('planned', 'running', 'failed')`,
      [reason, now, event.eventId],
    );

    await transactionDb.runAsync(
      `UPDATE linked_action_events
       SET payload = json_set(
         CASE WHEN json_valid(payload) = 1 AND json_type(payload) = 'object' THEN payload ELSE '{}' END,
         '$._cancelledReason',
         ?
       )
       WHERE id = ?`,
      [reason, event.eventId],
    );

    await insertSkippedExecutionsForUnsettledRulesInTransaction(transactionDb, event, reason, now);
  });
}

/**
 * RA-HAB-03: Prune settled linked-action events and executions older than
 * `retentionDays` (default 30) using Migration 28's `idx_linked_action_events_occurred_at`.
 * Never touches `linked_action_rules` or any in-flight (`planned`/`running`/`failed`) rows.
 */
export async function pruneSettledLinkedActionHistory(
  retentionDays = 30,
  nowMs: number = Date.now(),
): Promise<{ deletedEvents: number; deletedExecutions: number }> {
  const db = await getDatabase();
  const cutoffIso = new Date(
    nowMs - Math.max(1, retentionDays) * 24 * 60 * 60 * 1000,
  ).toISOString();
  const execResult = await db.runAsync(
    `DELETE FROM linked_action_executions
     WHERE status IN ('applied', 'skipped', 'duplicate', 'reversed')
       AND source_event_id IN (
         SELECT id FROM linked_action_events WHERE occurred_at < ?
       )`,
    [cutoffIso],
  );
  const eventResult = await db.runAsync(
    `DELETE FROM linked_action_events
     WHERE occurred_at < ?
       AND id NOT IN (
         SELECT source_event_id FROM linked_action_executions
         WHERE status IN ('planned', 'running', 'failed')
       )`,
    [cutoffIso],
  );
  return {
    deletedEvents: eventResult.changes,
    deletedExecutions: execResult.changes,
  };
}

export type AppliedExecutionWithEvent = {
  execution: LinkedActionExecutionRecord;
  event: LinkedActionEventRecord;
};

/**
 * Find all currently-applied (un-reversed) executions triggered by a source
 * record or entity on a given local date so undo, edit, or deletion can
 * reconcile attributable linked effects deterministically.
 */
export async function listAppliedExecutionsForSource(input: {
  feature: LinkedActionFeature;
  entityType: LinkedActionSourceEntityType;
  entityId?: string | null;
  sourceRecordId?: string | null;
  sourceDateKey?: string | null;
  sourceEventId?: string | null;
  excludeEventId?: string | null;
}): Promise<AppliedExecutionWithEvent[]> {
  const db = await getDatabase();
  const clauses: string[] = [
    `e.source_feature = ?`,
    `e.source_entity_type = ?`,
    `x.status = 'applied'`,
  ];
  const params: (string | number | null)[] = [input.feature, input.entityType];

  if (input.sourceEventId) {
    clauses.push(`e.id = ?`);
    params.push(input.sourceEventId);
  } else if (input.sourceRecordId) {
    clauses.push(`e.source_record_id = ?`);
    params.push(input.sourceRecordId);
  } else if (input.entityId) {
    clauses.push(`e.source_entity_id = ?`);
    params.push(input.entityId);
    if (input.sourceDateKey) {
      clauses.push(`e.source_date_key = ?`);
      params.push(input.sourceDateKey);
    }
  } else {
    return [];
  }

  if (input.excludeEventId) {
    clauses.push(`e.id != ?`);
    params.push(input.excludeEventId);
  }

  const rows = await db.getAllAsync<
    LinkedActionExecutionRow & {
      evt_id: string;
      evt_source_feature: string;
      evt_source_entity_type: string;
      evt_source_entity_id: string | null;
      evt_trigger_type: string;
      evt_source_record_id: string | null;
      evt_source_date_key: string | null;
      evt_occurred_at: string;
      evt_source_label: string | null;
      evt_payload: string;
      evt_origin_kind: string;
      evt_origin_rule_id: string | null;
      evt_origin_event_id: string | null;
      evt_chain_id: string;
      evt_root_event_id: string;
      evt_parent_event_id: string | null;
      evt_chain_depth: number;
      evt_created_at: string;
    }
  >(
    `SELECT x.*,
            e.id AS evt_id,
            e.source_feature AS evt_source_feature,
            e.source_entity_type AS evt_source_entity_type,
            e.source_entity_id AS evt_source_entity_id,
            e.trigger_type AS evt_trigger_type,
            e.source_record_id AS evt_source_record_id,
            e.source_date_key AS evt_source_date_key,
            e.occurred_at AS evt_occurred_at,
            e.source_label AS evt_source_label,
            e.payload AS evt_payload,
            e.origin_kind AS evt_origin_kind,
            e.origin_rule_id AS evt_origin_rule_id,
            e.origin_event_id AS evt_origin_event_id,
            e.chain_id AS evt_chain_id,
            e.root_event_id AS evt_root_event_id,
            e.parent_event_id AS evt_parent_event_id,
            e.chain_depth AS evt_chain_depth,
            e.created_at AS evt_created_at
     FROM linked_action_executions x
     INNER JOIN linked_action_events e ON e.id = x.source_event_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY x.created_at DESC`,
    params,
  );

  return rows.map((row) => ({
    execution: normalizeLinkedActionExecutionRow(row),
    event: normalizeLinkedActionEventRow({
      id: row.evt_id,
      source_feature: row.evt_source_feature,
      source_entity_type: row.evt_source_entity_type,
      source_entity_id: row.evt_source_entity_id,
      trigger_type: row.evt_trigger_type,
      source_record_id: row.evt_source_record_id,
      source_date_key: row.evt_source_date_key,
      occurred_at: row.evt_occurred_at,
      source_label: row.evt_source_label,
      payload: row.evt_payload,
      origin_kind: row.evt_origin_kind,
      origin_rule_id: row.evt_origin_rule_id,
      origin_event_id: row.evt_origin_event_id,
      chain_id: row.evt_chain_id,
      root_event_id: row.evt_root_event_id,
      parent_event_id: row.evt_parent_event_id,
      chain_depth: row.evt_chain_depth,
      created_at: row.evt_created_at,
    }),
  }));
}

/**
 * Find todos that are currently pending (`completed = 0`) or deleted yet still
 * have an `applied` reversible linked-action execution within the recovery
 * lookback window. Covers a crash between todo reopen/delete commit and
 * post-commit reversal reconciliation.
 */
export async function listReopenedTodoIdsWithAppliedReversibleExecutions(
  cutoffIso: string,
): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ entity_id: string }>(
    `SELECT DISTINCT ev.source_entity_id AS entity_id
       FROM linked_action_executions e
       INNER JOIN linked_action_events ev ON ev.id = e.source_event_id
       INNER JOIN todos t ON t.id = ev.source_entity_id
      WHERE ev.source_feature = 'todos'
        AND ev.source_entity_type = 'todo'
        AND ev.source_entity_id IS NOT NULL
        AND e.status = 'applied'
        AND e.effect_type IN ('habit.increment', 'habit.ensure_daily_target')
        AND ev.created_at >= ?
        AND (t.completed = 0 OR t.deleted_at IS NOT NULL)`,
    [cutoffIso],
  );
  return rows.map((row) => row.entity_id);
}

export type StaleAppliedReversibleSourceEvent = {
  eventId: string;
  feature: LinkedActionFeature;
  entityType: LinkedActionSourceEntityType;
  entityId: string | null;
  sourceDateKey: string | null;
  sourceRecordId: string | null;
};

/**
 * Find `calorie.entry_logged`, `workout.completed`, and
 * `habit.completed_for_day` events that still hold an `applied` reversible
 * execution (`habit.increment` / `habit.ensure_daily_target`) inside the
 * lookback window whose originating source record was soft-deleted, moved
 * across days/meal types, hard-deleted, or dropped below daily target.
 */
export async function listStaleAppliedReversibleSourceEvents(
  cutoffIso: string,
): Promise<StaleAppliedReversibleSourceEvent[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<LinkedActionEventRow>(
    `SELECT ev.*
     FROM linked_action_events ev
     WHERE ev.created_at >= ?
       AND (
         (ev.source_feature = 'calories' AND ev.source_entity_type = 'calorie_log' AND ev.trigger_type = 'calorie.entry_logged')
         OR
         (ev.source_feature = 'workout' AND ev.source_entity_type = 'workout_routine' AND ev.trigger_type = 'workout.completed')
         OR
         (ev.source_feature = 'habits' AND ev.source_entity_type = 'habit' AND ev.trigger_type = 'habit.completed_for_day')
       )
       AND EXISTS (
         SELECT 1
         FROM linked_action_executions e
         WHERE e.source_event_id = ev.id
           AND e.status = 'applied'
           AND e.effect_type IN ('habit.increment', 'habit.ensure_daily_target')
       )
     ORDER BY ev.created_at ASC`,
    [cutoffIso],
  );

  const stale: StaleAppliedReversibleSourceEvent[] = [];
  for (const row of rows) {
    const event = normalizeLinkedActionEventRow(row);
    const sourceRecordId = resolveEventSourceRecordId(event);
    if (event.triggerType !== 'habit.completed_for_day' && !sourceRecordId) continue;
    if (event.triggerType === 'habit.completed_for_day' && !event.entityId) continue;
    if (!(await isLinkedActionEventSourceLive(event))) {
      stale.push({
        eventId: event.eventId,
        feature: event.feature,
        entityType: event.entityType,
        entityId: event.entityId,
        sourceDateKey: event.sourceDateKey,
        sourceRecordId,
      });
    }
  }
  return stale;
}

/**
 * Restore-only import for linked-action rule configuration. Plain INSERT OR
 * REPLACE preserving ids, status, direction, effect payloads, tombstones, and
 * timestamps. Rules are inert after restore: they fire only for FUTURE source
 * events — import never dispatches anything.
 */
export async function applyRemoteLinkedActionRules(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: LinkedActionRuleRow[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO linked_action_rules (
         id,
         status,
         direction_policy,
         bidirectional_group_id,
         source_feature,
         source_entity_type,
         source_entity_id,
         trigger_type,
         target_feature,
         target_entity_type,
         target_entity_id,
         effect_type,
         effect_payload,
         created_at,
         updated_at,
         deleted_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.status,
        row.direction_policy,
        row.bidirectional_group_id,
        row.source_feature,
        row.source_entity_type,
        row.source_entity_id,
        row.trigger_type,
        row.target_feature,
        row.target_entity_type,
        row.target_entity_id,
        row.effect_type,
        row.effect_payload,
        row.created_at,
        row.updated_at,
        row.deleted_at,
      ],
    );
  }
}
