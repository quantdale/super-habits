import { appMetaKeys, getAppMetaJson, setAppMetaJson } from '@/core/db/appMeta';
import { getDatabase } from '@/core/db/client';
import { withSQLiteTransaction } from '@/core/db/transactions';
import type { AiConversation, AiMessage } from '@/core/db/types';
import { createId } from '@/lib/id';
import { nowIso } from '@/lib/time';
import { parseValidatedCardsJson, type AssistantCard } from './cardSchemas';

/**
 * Local-only SQLite persistence for optional BYOM AI Assistant conversations
 * (Migration 29: `ai_conversations`, `ai_messages`).
 *
 * - Never triggers cloud sync.
 * - Individual delete and clear-all perform truthful hard `DELETE`.
 * - Optionally included in portable backups ONLY when explicitly opted in by the user.
 */

export async function listConversations(): Promise<AiConversation[]> {
  const db = await getDatabase();
  return db.getAllAsync<AiConversation>(
    'SELECT id, title, created_at, updated_at FROM ai_conversations ORDER BY updated_at DESC, id DESC',
  );
}

export async function createConversation(title = 'New conversation'): Promise<AiConversation> {
  const db = await getDatabase();
  const id = createId('aiconv');
  const now = nowIso();
  const cleanTitle = title.trim().slice(0, 120) || 'New conversation';
  await withSQLiteTransaction(db, async (tx) => {
    await tx.runAsync(
      'INSERT INTO ai_conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)',
      [id, cleanTitle, now, now],
    );
  });
  return { id, title: cleanTitle, created_at: now, updated_at: now };
}

export async function updateConversationTitle(id: string, title: string): Promise<void> {
  const db = await getDatabase();
  const cleanTitle = title.trim().slice(0, 120) || 'Conversation';
  const now = nowIso();
  await withSQLiteTransaction(db, async (tx) => {
    await tx.runAsync('UPDATE ai_conversations SET title = ?, updated_at = ? WHERE id = ?', [
      cleanTitle,
      now,
      id,
    ]);
  });
}

export async function getConversationMessages(conversationId: string): Promise<AiMessage[]> {
  const db = await getDatabase();
  return db.getAllAsync<AiMessage>(
    'SELECT id, conversation_id, role, content, cards_json, created_at FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC, id ASC',
    [conversationId],
  );
}

/**
 * Fetch only the most recent `limit` messages for bounded model context (S23),
 * returned in chronological order (`created_at ASC, id ASC`).
 */
export async function getRecentConversationMessages(
  conversationId: string,
  limit: number,
): Promise<AiMessage[]> {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const db = await getDatabase();
  const rows = await db.getAllAsync<AiMessage>(
    'SELECT id, conversation_id, role, content, cards_json, created_at FROM ai_messages WHERE conversation_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    [conversationId, safeLimit],
  );
  return rows.reverse();
}

export async function getConversationMessageById(messageId: string): Promise<AiMessage | null> {
  const db = await getDatabase();
  return db.getFirstAsync<AiMessage>(
    'SELECT id, conversation_id, role, content, cards_json, created_at FROM ai_messages WHERE id = ?',
    [messageId],
  );
}

export async function appendConversationMessage(input: {
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  cardsJson?: string | null;
}): Promise<AiMessage | null> {
  const db = await getDatabase();
  const id = createId('aimsg');
  const now = nowIso();
  const cardsJson = input.cardsJson ?? null;
  return withSQLiteTransaction(db, async (tx) => {
    // Verify and touch the parent conversation inside the same transaction
    // before inserting into `ai_messages` (which has no SQL foreign key), so a
    // concurrent delete + abort never leaves an orphan message row.
    const updated = await tx.runAsync('UPDATE ai_conversations SET updated_at = ? WHERE id = ?', [
      now,
      input.conversationId,
    ]);
    if (!updated || updated.changes !== 1) {
      return null;
    }
    await tx.runAsync(
      'INSERT INTO ai_messages (id, conversation_id, role, content, cards_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, input.conversationId, input.role, input.content, cardsJson, now],
    );
    return {
      id,
      conversation_id: input.conversationId,
      role: input.role,
      content: input.content,
      cards_json: cardsJson,
      created_at: now,
    };
  });
}

export async function updateMessageCardsJson(
  messageId: string,
  cardsJson: string | null,
): Promise<void> {
  const db = await getDatabase();
  await withSQLiteTransaction(db, async (tx) => {
    await tx.runAsync('UPDATE ai_messages SET cards_json = ? WHERE id = ?', [cardsJson, messageId]);
  });
}

/**
 * Atomically reads, updates one card, and writes `cards_json` inside a single
 * serialized SQLite transaction so concurrent confirmations or Undo taps on
 * sibling cards in the same message never clobber each other.
 */
export async function updateCardInConversationMessage(
  messageId: string,
  cardId: string,
  updater: (card: AssistantCard) => AssistantCard,
): Promise<{ conversationId: string; serialized: string } | null> {
  const db = await getDatabase();
  return withSQLiteTransaction(db, async (tx) => {
    const row = await tx.getFirstAsync<Pick<AiMessage, 'id' | 'conversation_id' | 'cards_json'>>(
      'SELECT id, conversation_id, cards_json FROM ai_messages WHERE id = ?',
      [messageId],
    );
    if (!row) return null;
    const currentCards = parseValidatedCardsJson(row.cards_json);
    const nextCards = currentCards.map((c) => (c.id === cardId ? updater(c) : c));
    const serialized = JSON.stringify(nextCards);
    await tx.runAsync('UPDATE ai_messages SET cards_json = ? WHERE id = ?', [
      serialized,
      messageId,
    ]);
    return { conversationId: row.conversation_id, serialized };
  });
}

export async function deleteConversation(conversationId: string): Promise<void> {
  const db = await getDatabase();
  await withSQLiteTransaction(db, async (tx) => {
    await tx.runAsync('DELETE FROM ai_messages WHERE conversation_id = ?', [conversationId]);
    await tx.runAsync('DELETE FROM ai_conversations WHERE id = ?', [conversationId]);
  });
}

export async function clearAllConversations(): Promise<void> {
  const db = await getDatabase();
  await withSQLiteTransaction(db, async (tx) => {
    await tx.runAsync('DELETE FROM ai_messages');
    await tx.runAsync('DELETE FROM ai_conversations');
  });
}

export async function readAssistantProfilesMeta(): Promise<unknown> {
  const db = await getDatabase();
  return getAppMetaJson<unknown>(db, appMetaKeys.assistantProfiles);
}

export async function writeAssistantProfilesMeta(payload: unknown): Promise<void> {
  const db = await getDatabase();
  await setAppMetaJson(db, appMetaKeys.assistantProfiles, payload);
}
