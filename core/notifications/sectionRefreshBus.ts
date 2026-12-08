import { useEffect } from 'react';
import type { AppSection } from '@/core/providers/navigationContext';

type SectionRefreshListener = (sections: readonly AppSection[]) => void;

const listeners = new Set<SectionRefreshListener>();

/**
 * Broadcast that one or more sections have committed data changes (including
 * cross-module Linked Actions effects) so active mounted tabs (including Today
 * when active) refresh immediately without waiting for a tab switch or
 * foreground cycle. Inactive sections stay idle while hidden and refresh on
 * activation via `useActiveForegroundRefresh`.
 */
export function emitSectionRefresh(sections: readonly AppSection[]): void {
  if (sections.length === 0) return;
  const unique = [...new Set<AppSection>([...sections, 'overview'])];
  for (const listener of listeners) {
    try {
      listener(unique);
    } catch {
      // Listener errors must never break the emitting write path.
    }
  }
}

export function subscribeSectionRefresh(listener: SectionRefreshListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Subscribe a section screen to `emitSectionRefresh` only while `isActive` is
 * true. Hidden inactive tabs stay mounted inside `SectionContainer` (`opacity: 0`,
 * `aria-hidden`, `inert`); refreshing them in the background wastes SQLite I/O
 * and mutates hidden DOM (for example, flipping Today's Workout tile to "Done"
 * before the user leaves `WorkoutSessionScreen`). Inactive tabs refresh on
 * activation through `useActiveForegroundRefresh`.
 */
export function registerActiveSectionRefresh(input: {
  section: AppSection;
  isActive: boolean;
  onRefresh: () => void | Promise<unknown>;
}): () => void {
  if (!input.isActive) return () => {};
  return subscribeSectionRefresh((sections) => {
    if (sections.includes(input.section)) {
      void input.onRefresh();
    }
  });
}

export function useSectionRefresh(
  section: AppSection,
  onRefresh: () => void | Promise<unknown>,
  isActive: boolean,
): void {
  useEffect(() => {
    return registerActiveSectionRefresh({ section, isActive, onRefresh });
  }, [section, onRefresh, isActive]);
}
