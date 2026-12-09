import { describe, expect, it, vi } from 'vitest';
import {
  emitSectionRefresh,
  registerActiveSectionRefresh,
} from '@/core/notifications/sectionRefreshBus';

describe('sectionRefreshBus', () => {
  it('invokes active subscribers when their section or overview is refreshed', () => {
    const overviewRefresh = vi.fn();
    const habitsRefresh = vi.fn();
    const todosRefresh = vi.fn();

    const unsubOverview = registerActiveSectionRefresh({
      section: 'overview',
      isActive: true,
      onRefresh: overviewRefresh,
    });
    const unsubHabits = registerActiveSectionRefresh({
      section: 'habits',
      isActive: true,
      onRefresh: habitsRefresh,
    });
    const unsubTodos = registerActiveSectionRefresh({
      section: 'todos',
      isActive: true,
      onRefresh: todosRefresh,
    });

    try {
      emitSectionRefresh(['habits']);
      expect(habitsRefresh).toHaveBeenCalledTimes(1);
      expect(overviewRefresh).toHaveBeenCalledTimes(1);
      expect(todosRefresh).not.toHaveBeenCalled();
    } finally {
      unsubOverview();
      unsubHabits();
      unsubTodos();
    }
  });

  it('does not subscribe or refresh inactive sections in the background', () => {
    const hiddenOverviewRefresh = vi.fn();
    const activeWorkoutRefresh = vi.fn();

    const unsubOverview = registerActiveSectionRefresh({
      section: 'overview',
      isActive: false,
      onRefresh: hiddenOverviewRefresh,
    });
    const unsubWorkout = registerActiveSectionRefresh({
      section: 'workout',
      isActive: true,
      onRefresh: activeWorkoutRefresh,
    });

    try {
      emitSectionRefresh(['workout']);
      expect(activeWorkoutRefresh).toHaveBeenCalledTimes(1);
      expect(hiddenOverviewRefresh).not.toHaveBeenCalled();
    } finally {
      unsubOverview();
      unsubWorkout();
    }
  });
});
