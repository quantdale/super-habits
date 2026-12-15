import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  PLANT_SPECIES_BY_ID,
  TASK_STRUCTURES_BY_ID,
  pickRandomSpecies,
  type PlantSpeciesId,
  type TaskStructureId,
} from '@/reboot/progression/livingWorlds';

const SPECIES_STORAGE_KEY = 'superhabits.v5.habitSpecies';
const STRUCTURE_STORAGE_KEY = 'superhabits.v5.taskStructureMode';

function parseHabitSpeciesMap(raw: string | null): Record<string, PlantSpeciesId> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const valid: Record<string, PlantSpeciesId> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string' && v in PLANT_SPECIES_BY_ID) {
        valid[k] = v as PlantSpeciesId;
      }
    }
    return valid;
  } catch {
    return {};
  }
}

export function readHabitSpeciesPrefs(): Record<string, PlantSpeciesId> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return {};
  try {
    return parseHabitSpeciesMap(window.localStorage.getItem(SPECIES_STORAGE_KEY));
  } catch {
    return {};
  }
}

export async function loadHabitSpeciesPrefsAsync(): Promise<Record<string, PlantSpeciesId>> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return readHabitSpeciesPrefs();
  }
  try {
    const raw = await AsyncStorage.getItem(SPECIES_STORAGE_KEY);
    return parseHabitSpeciesMap(raw);
  } catch {
    return {};
  }
}

export function writeHabitSpeciesPrefs(prefs: Record<string, PlantSpeciesId>): void {
  const serialized = JSON.stringify(prefs);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SPECIES_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota or private-mode errors
    }
    return;
  }
  void AsyncStorage.setItem(SPECIES_STORAGE_KEY, serialized).catch(() => {});
}

export function readTaskStructureMode(): 'auto' | TaskStructureId {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(STRUCTURE_STORAGE_KEY);
    if (raw && raw in TASK_STRUCTURES_BY_ID) return raw as TaskStructureId;
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
}

export async function loadTaskStructureModeAsync(): Promise<'auto' | TaskStructureId> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return readTaskStructureMode();
  }
  try {
    const raw = await AsyncStorage.getItem(STRUCTURE_STORAGE_KEY);
    if (raw && raw in TASK_STRUCTURES_BY_ID) return raw as TaskStructureId;
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
}

export function writeTaskStructureMode(mode: 'auto' | TaskStructureId): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STRUCTURE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota or private-mode errors
    }
    return;
  }
  void AsyncStorage.setItem(STRUCTURE_STORAGE_KEY, mode).catch(() => {});
}

/**
 * Ensures every active habit has a persistent random species assigned by default
 * (preferring unused species first so the conservatory shelf looks richly varied).
 */
export function ensureRandomSpeciesForHabits(
  habitIds: string[],
  current: Record<string, PlantSpeciesId>,
): { next: Record<string, PlantSpeciesId>; changed: boolean } {
  let changed = false;
  const next: Record<string, PlantSpeciesId> = { ...current };
  const used: PlantSpeciesId[] = Object.values(next);

  for (const id of habitIds) {
    if (!next[id] || !(next[id] in PLANT_SPECIES_BY_ID)) {
      const picked = pickRandomSpecies(used);
      next[id] = picked;
      used.push(picked);
      changed = true;
    }
  }
  return { next, changed };
}
