import { useEffect } from 'react';
import type { AppSection } from '@/core/providers/navigationContext';

type SectionRefreshListener = (sections: readonly AppSection[]) => void;

const listeners = new Set<SectionRefreshListener>();

/**
 * Broadcast that one or more sections have committed data changes (including
 * cross-module Linked Actions effects) so Today and mounted tabs refresh
 * immediately without waiting for a manual tab switch or foreground cycle.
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

export function useSectionRefresh(
  section: AppSection,
  onRefresh: () => void | Promise<unknown>,
): void {
  useEffect(() => {
    return subscribeSectionRefresh((sections) => {
      if (sections.includes(section)) {
        void onRefresh();
      }
    });
  }, [section, onRefresh]);
}
