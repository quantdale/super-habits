import { describe, expect, it } from 'vitest';
import { resolveTheme } from '@/core/providers/themeContext';

describe('Settings appearance', () => {
  it('follows the active studio until the user chooses a mode', () => {
    expect(resolveTheme('studio', 'dark', 'light')).toBe('light');
    expect(resolveTheme('studio', 'light', 'dark')).toBe('dark');
  });

  it('respects an explicit choice over both studio and device', () => {
    expect(resolveTheme('dark', 'light', 'light')).toBe('dark');
    expect(resolveTheme('light', 'dark', 'dark')).toBe('light');
  });

  it('follows the device in system mode and defaults to light when unknown', () => {
    expect(resolveTheme('system', 'dark', 'light')).toBe('dark');
    expect(resolveTheme('system', 'unspecified', 'dark')).toBe('light');
    expect(resolveTheme('system', null, 'dark')).toBe('light');
  });
});
