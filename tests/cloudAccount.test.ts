import { describe, expect, it } from 'vitest';
import {
  CLOUD_ACCOUNT_FLAG,
  isCloudAccountEnabled,
  readPublicBooleanFlag,
} from '@/lib/cloudAccount';

describe('cloud account flag: local-only is the shipped default', () => {
  it('names the single env variable that re-enables cloud accounts', () => {
    expect(CLOUD_ACCOUNT_FLAG).toBe('EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED');
  });

  it('is local-only when the flag is absent', () => {
    expect(isCloudAccountEnabled(undefined)).toBe(false);
  });

  it('is local-only when the flag is empty or unrecognized', () => {
    for (const value of ['', '   ', '0', 'false', 'off', 'no', 'maybe', 'enabled']) {
      expect(isCloudAccountEnabled(value), `value=${JSON.stringify(value)}`).toBe(false);
    }
  });

  it('re-enables cloud accounts only for an explicit truthy opt-in', () => {
    for (const value of ['1', 'true', 'TRUE', 'yes', 'on', ' On ']) {
      expect(isCloudAccountEnabled(value), `value=${JSON.stringify(value)}`).toBe(true);
    }
  });

  it('shares one truthiness rule with the other public flags', () => {
    expect(readPublicBooleanFlag(undefined)).toBe(false);
    expect(readPublicBooleanFlag(' true ')).toBe(true);
    expect(readPublicBooleanFlag('false')).toBe(false);
  });
});
