import { describe, expect, it } from 'vitest';
import { toSettingsTarget } from '@/core/providers/navigationContext';

describe('toSettingsTarget', () => {
  it('accepts the groups another screen links to', () => {
    for (const target of ['reminders', 'focus', 'workout', 'nutrition']) {
      expect(toSettingsTarget(target)).toBe(target);
    }
  });

  it('opens at the top for a press event or anything unknown', () => {
    const pressEvent = { type: 'click', nativeEvent: {}, target: { id: 'nutrition' } };
    for (const value of [undefined, null, pressEvent, 'toString', 'about', 0]) {
      expect(toSettingsTarget(value)).toBeNull();
    }
  });
});
