import { describe, expect, it } from 'vitest';
import {
  CLOUD_ACCOUNT_FLAG,
  isCloudAccountEnabled,
  isLocalOnlyMode,
  readPublicBooleanFlag,
} from '@/lib/cloudAccount';

type FlagEnv = { [CLOUD_ACCOUNT_FLAG]?: string | undefined };

function env(value?: string): FlagEnv {
  return value === undefined ? {} : { [CLOUD_ACCOUNT_FLAG]: value };
}

describe('cloud account flag — local-only is the shipped default', () => {
  it('names the single env variable that re-enables cloud accounts', () => {
    expect(CLOUD_ACCOUNT_FLAG).toBe('EXPO_PUBLIC_CLOUD_ACCOUNT_ENABLED');
  });

  it('is local-only when the flag is absent (no opt-in in an ordinary build)', () => {
    // Production ships local-only: an unset flag must never create an account.
    expect(isCloudAccountEnabled(env())).toBe(false);
    expect(isLocalOnlyMode(env())).toBe(true);
    // The real process environment carries no flag in ordinary builds either.
    expect(isCloudAccountEnabled({})).toBe(false);
  });

  it('is local-only when the flag is empty or unrecognized', () => {
    for (const value of ['', '   ', '0', 'false', 'off', 'no', 'maybe', 'enabled']) {
      expect(isCloudAccountEnabled(env(value)), `value=${JSON.stringify(value)}`).toBe(false);
      expect(isLocalOnlyMode(env(value)), `value=${JSON.stringify(value)}`).toBe(true);
    }
  });

  it('re-enables cloud accounts only for an explicit truthy opt-in', () => {
    for (const value of ['1', 'true', 'TRUE', 'yes', 'on', ' On ']) {
      expect(isCloudAccountEnabled(env(value)), `value=${JSON.stringify(value)}`).toBe(true);
      expect(isLocalOnlyMode(env(value)), `value=${JSON.stringify(value)}`).toBe(false);
    }
  });

  it('shares one truthiness rule with the other public flags', () => {
    expect(readPublicBooleanFlag(undefined)).toBe(false);
    expect(readPublicBooleanFlag(' true ')).toBe(true);
    expect(readPublicBooleanFlag('false')).toBe(false);
  });
});
