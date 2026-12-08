import type { getDatabase } from '@/core/db/client';
import type { BaseEntity, DailyPlan, Goal, Project } from '@/core/db/types';

/**
 * Isolated, side-effect-free historical compatibility helpers for retired
 * planning tables (`projects`, `goals`, `daily_plans`, `weekly_reviews`) and
 * legacy backup settings shapes (`weeklyReviewReminder`).
 *
 * Kept strictly for Scope 2–10 backup/portable restore compatibility without
 * coupling `core/backup/` or `core/portable/` to deleted feature modules.
 */

/** Persisted weekly review row (matches SQLite schema). */
export type WeeklyReview = BaseEntity & {
  week_key: string;
  week_start_date: string;
  week_end_date: string;
  next_week_start_date: string;
  completed_at: string | null;
  status: 'draft' | 'completed';
  summary_payload: string;
  plan_payload: string;
  reflection: string;
};

/** Weekday follows the JS `Date.getDay()` convention: 0=Sunday … 6=Saturday. */
export type WeeklyReviewWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface WeeklyReviewReminderPreference {
  enabled: boolean;
  weekday: WeeklyReviewWeekday;
  /** 0–23 local wall-clock hour. */
  hour: number;
  /** 0–59 local wall-clock minute. */
  minute: number;
}

export const WEEKLY_REVIEW_REMINDER_STORAGE_KEY =
  'superhabits.notifications.weekly-review-reminder';

export const DEFAULT_WEEKLY_REVIEW_REMINDER: WeeklyReviewReminderPreference = {
  enabled: false,
  weekday: 0,
  hour: 18,
  minute: 0,
};

export function isValidWeekday(value: unknown): value is WeeklyReviewWeekday {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6;
}

export function isValidWallClock(hour: unknown, minute: unknown): hour is number {
  return (
    typeof hour === 'number' &&
    Number.isInteger(hour) &&
    hour >= 0 &&
    hour <= 23 &&
    typeof minute === 'number' &&
    Number.isInteger(minute) &&
    minute >= 0 &&
    minute <= 59
  );
}

export function encodeWeeklyReviewReminderPreference(
  preference: WeeklyReviewReminderPreference,
): string {
  return JSON.stringify(preference);
}

/** The recoverable-payload shape carried inside backup settings snapshots. */
export interface RecoverableWeeklyReviewReminder {
  enabled: boolean;
  weekday: WeeklyReviewWeekday;
  hour: number;
  minute: number;
}

export function normalizeRecoverableWeeklyReviewReminder(
  value: unknown,
): RecoverableWeeklyReviewReminder | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  const weekday = candidate.weekday;
  const hour = candidate.hour;
  const minute = candidate.minute;
  if (!isValidWeekday(weekday) || typeof minute !== 'number' || !isValidWallClock(hour, minute)) {
    return null;
  }
  return {
    enabled: candidate.enabled === true,
    weekday,
    hour,
    minute,
  };
}

export function decodeWeeklyReviewReminderPreference(
  raw: string | null,
): WeeklyReviewReminderPreference {
  if (!raw) return { ...DEFAULT_WEEKLY_REVIEW_REMINDER };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return { ...DEFAULT_WEEKLY_REVIEW_REMINDER };
    }
    const obj = parsed as Record<string, unknown>;
    const weekday = obj.weekday;
    const hour = obj.hour;
    const minute = obj.minute;
    if (
      !isValidWeekday(weekday) ||
      typeof hour !== 'number' ||
      typeof minute !== 'number' ||
      !isValidWallClock(hour, minute)
    ) {
      return { ...DEFAULT_WEEKLY_REVIEW_REMINDER };
    }
    return {
      enabled: obj.enabled === true,
      weekday,
      hour,
      minute,
    };
  } catch {
    return { ...DEFAULT_WEEKLY_REVIEW_REMINDER };
  }
}

type Db = Awaited<ReturnType<typeof getDatabase>>;

/** Restore-only import for historical projects rows. */
export async function applyRemoteProjects(db: Db, rows: Project[]): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO projects (
         id,
         name,
         description,
         color,
         status,
         target_date,
         sort_order,
         created_at,
         updated_at,
         deleted_at,
         completed_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.name,
        row.description,
        row.color,
        row.status,
        row.target_date,
        row.sort_order,
        row.created_at,
        row.updated_at,
        row.deleted_at,
        row.completed_at ?? null,
      ],
    );
  }
}

/** Restore-only import for historical goals rows. */
export async function applyRemoteGoals(db: Db, rows: Goal[]): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO goals (
         id,
         project_id,
         title,
         description,
         horizon,
         target_date,
         status,
         progress_percent,
         created_at,
         updated_at,
         deleted_at,
         completed_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.project_id,
        row.title,
        row.description,
        row.horizon,
        row.target_date,
        row.status,
        row.progress_percent,
        row.created_at,
        row.updated_at,
        row.deleted_at,
        row.completed_at ?? null,
      ],
    );
  }
}

/** Restore-only import for historical daily_plans rows. */
export async function applyRemoteDailyPlans(db: Db, rows: DailyPlan[]): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO daily_plans (
         id,
         date_key,
         intention,
         top_todo_ids,
         top_todo_titles,
         focus_target_minutes,
         notes,
         reflection,
         energy_score,
         status,
         created_at,
         updated_at,
         deleted_at,
         completed_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.date_key,
        row.intention,
        row.top_todo_ids,
        row.top_todo_titles ?? null,
        row.focus_target_minutes,
        row.notes,
        row.reflection,
        row.energy_score,
        row.status,
        row.created_at,
        row.updated_at,
        row.deleted_at,
        row.completed_at ?? null,
      ],
    );
  }
}

/** Restore-only import for historical weekly_reviews rows. */
export async function applyRemoteWeeklyReviews(db: Db, reviews: WeeklyReview[]): Promise<void> {
  for (const review of reviews) {
    await db.runAsync(
      `INSERT OR REPLACE INTO weekly_reviews
         (id, week_key, week_start_date, week_end_date, next_week_start_date,
          completed_at, status, summary_payload, plan_payload, reflection,
          created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        review.id,
        review.week_key,
        review.week_start_date,
        review.week_end_date,
        review.next_week_start_date,
        review.completed_at,
        review.status,
        review.summary_payload,
        review.plan_payload,
        review.reflection,
        review.created_at,
        review.updated_at,
        review.deleted_at,
      ],
    );
  }
}
