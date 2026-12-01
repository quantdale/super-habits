/**
 * Cloud-account gate — the ONE place that decides whether this build may talk
 * to Supabase at all.
 *
 * ## Why
 *
 * Production 2026-12-01 decision: SuperHabits ships LOCAL-ONLY. The Supabase
 * project stays paused, so every boot tried an anonymous sign-in against a
 * backend that cannot answer: `ERR_CONNECTION_CLOSED` on `/auth/v1/signup`,
 * `TypeError: Failed to fetch` from `signInAnonymously`, and "Remote unavailable"
 * in Settings — noise for a user who never asked for a cloud account.
 *
 * ## The contract
 *
 * - The flag is `EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED`. It is OPT-IN: absent (the
 *   default in every ordinary build) means local-only, so a paused backend is
 *   silent by construction rather than by remembering to set a variable.
 * - Local-only means NO Supabase client at all: `lib/supabase.ts` does not
 *   construct one, so no auth/PostgREST request can be issued by any caller —
 *   boot, write-path session reads, restore previews, backup maintenance, or
 *   the command parser. Skipping only the anonymous sign-in would leave those
 *   (silently failing) callers in place.
 * - Local use continues unchanged: SQLite, the durable outbox, portable
 *   export/import, and every feature.
 * - Flipping the flag to `1`/`true`/`yes`/`on` restores the full cloud path;
 *   the account, backup, restore and sync code is untouched behind it.
 *
 * Deliberately a pure module (no React, no DB, no network) so the flag can be
 * unit-tested and reasoned about without booting the app.
 */

/** Env variable name baked into every build that opts into cloud accounts. */
export const CLOUD_ACCOUNT_FLAG = 'EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED';

/**
 * Truthiness for public flags (matches the existing `readBooleanFlag` shape in
 * `features/command/commandConfig.ts` so one build cannot mean two things).
 */
export function readPublicBooleanFlag(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on';
}

/**
 * Read the flag from the build-time environment.
 *
 * Deliberately a STATIC member access (`process.env.EXPO_PUBLIC_…`) so Expo /
 * Metro inlines it into the bundle: a computed lookup would leave `process.env`
 * empty at runtime in a web export, silently forcing cloud accounts ON.
 */
export function readCloudAccountFlag(): string | undefined {
  return process.env.EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED;
}

/**
 * True when this build may use cloud accounts (anonymous backup, protect,
 * recover, remote restore, remote sync).
 *
 * Default is FALSE — local-only — because the shipped product is local-only.
 */
export function isCloudAccountEnabled(raw: string | undefined = readCloudAccountFlag()): boolean {
  return readPublicBooleanFlag(raw);
}

/** True when this build is in local-only mode (no Supabase client at all). */
export function isLocalOnlyMode(raw: string | undefined = readCloudAccountFlag()): boolean {
  return !isCloudAccountEnabled(raw);
}
