/**
 * SQLite `app_meta` persistence layer for Architectural Almanac sealed monument
 * stamps and Conservatory visual preferences.
 *
 * Local-only operational/visual state — stored under `local_only` app_meta keys,
 * never synced, and never imported by pure domain files.
 */

import { appMetaKeys, getAppMetaJsonOrDefault, setAppMetaJson } from '@/core/db/appMeta';
import { getDatabase } from '@/core/db/client';

export type MonumentStampRecord = {
  monumentId: string;
  dateKey: string;
  year: number;
  isFestival: boolean;
  completionRatio: number;
  embellishmentTier: number;
  earnedAt: string;
};

export type ConservatoryUserPrefs = {
  preferredNextSpeciesId?: string | null;
  festivalOverrideByDate?: Record<string, string>;
  /** What each plant after the first 24 was planted as, since the choice can change later. */
  speciesByPlantNumber?: Record<string, string>;
};

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function normalizeStampRecord(value: unknown): MonumentStampRecord | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;

  if (typeof candidate.monumentId !== 'string' || candidate.monumentId.trim().length === 0) {
    return null;
  }
  if (typeof candidate.dateKey !== 'string' || !DATE_KEY_PATTERN.test(candidate.dateKey)) {
    return null;
  }
  if (typeof candidate.year !== 'number' || !Number.isInteger(candidate.year)) {
    return null;
  }
  if (typeof candidate.isFestival !== 'boolean') {
    return null;
  }
  if (
    typeof candidate.completionRatio !== 'number' ||
    !Number.isFinite(candidate.completionRatio)
  ) {
    return null;
  }
  if (
    typeof candidate.embellishmentTier !== 'number' ||
    !Number.isFinite(candidate.embellishmentTier)
  ) {
    return null;
  }
  if (typeof candidate.earnedAt !== 'string' || candidate.earnedAt.trim().length === 0) {
    return null;
  }

  return {
    monumentId: candidate.monumentId.trim(),
    dateKey: candidate.dateKey,
    year: candidate.year,
    isFestival: candidate.isFestival,
    completionRatio: Math.max(0, Math.min(1, candidate.completionRatio)),
    embellishmentTier: Math.max(0, Math.min(4, Math.trunc(candidate.embellishmentTier))),
    earnedAt: candidate.earnedAt,
  };
}

function normalizeStampList(value: unknown): MonumentStampRecord[] | null {
  if (!Array.isArray(value)) return null;
  const result: MonumentStampRecord[] = [];
  for (const entry of value) {
    const normalized = normalizeStampRecord(entry);
    if (normalized) {
      result.push(normalized);
    }
  }
  return result;
}

function normalizeConservatoryPrefs(value: unknown): ConservatoryUserPrefs | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  const prefs: ConservatoryUserPrefs = {};

  if (candidate.preferredNextSpeciesId === null) {
    prefs.preferredNextSpeciesId = null;
  } else if (
    typeof candidate.preferredNextSpeciesId === 'string' &&
    candidate.preferredNextSpeciesId.trim().length > 0
  ) {
    prefs.preferredNextSpeciesId = candidate.preferredNextSpeciesId.trim();
  }

  if (
    candidate.festivalOverrideByDate &&
    typeof candidate.festivalOverrideByDate === 'object' &&
    !Array.isArray(candidate.festivalOverrideByDate)
  ) {
    const cleanOverrides: Record<string, string> = {};
    for (const [dateKey, monumentId] of Object.entries(
      candidate.festivalOverrideByDate as Record<string, unknown>,
    )) {
      if (
        DATE_KEY_PATTERN.test(dateKey) &&
        typeof monumentId === 'string' &&
        monumentId.trim().length > 0
      ) {
        cleanOverrides[dateKey] = monumentId.trim();
      }
    }
    if (Object.keys(cleanOverrides).length > 0) {
      prefs.festivalOverrideByDate = cleanOverrides;
    }
  }

  const planted = Object.entries(candidate.speciesByPlantNumber ?? {}).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
  if (planted.length > 0) prefs.speciesByPlantNumber = Object.fromEntries(planted);

  return prefs;
}

export async function readSealedMonumentStamps(): Promise<MonumentStampRecord[]> {
  const db = await getDatabase();
  return getAppMetaJsonOrDefault<MonumentStampRecord[]>(
    db,
    appMetaKeys.almanacMonumentStamps,
    [],
    normalizeStampList,
  );
}

export async function saveSealedMonumentStamps(stamps: MonumentStampRecord[]): Promise<void> {
  const db = await getDatabase();
  const sanitized = normalizeStampList(stamps) ?? [];
  await setAppMetaJson(db, appMetaKeys.almanacMonumentStamps, sanitized);
}

export async function readConservatoryPrefs(): Promise<ConservatoryUserPrefs> {
  const db = await getDatabase();
  return getAppMetaJsonOrDefault<ConservatoryUserPrefs>(
    db,
    appMetaKeys.conservatoryPrefs,
    {},
    normalizeConservatoryPrefs,
  );
}

export async function saveConservatoryPrefs(prefs: ConservatoryUserPrefs): Promise<void> {
  const db = await getDatabase();
  const sanitized = normalizeConservatoryPrefs(prefs) ?? {};
  await setAppMetaJson(db, appMetaKeys.conservatoryPrefs, sanitized);
}
