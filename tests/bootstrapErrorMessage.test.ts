import { describe, expect, it } from 'vitest';
import { MigrationFailedError, SchemaNewerError } from '@/core/db/bootstrapFailure';
import {
  describeDbBootstrapProblem,
  describeDbLockContention,
  getDbBootstrapErrorMessage,
} from '../core/providers/bootstrapErrorMessage';

// ERR-002: the old web copy advised "site data cleared", which on a
// local-first app destroys the user's OPFS SQLite database.

describe('getDbBootstrapErrorMessage', () => {
  it('returns the restart message on native', () => {
    const message = getDbBootstrapErrorMessage({
      platformOs: 'android',
      hasSharedArrayBuffer: false,
    });
    expect(message).toMatch(/restart the app/i);
  });

  it('identifies an unsupported browser when SharedArrayBuffer is missing', () => {
    const message = getDbBootstrapErrorMessage({
      platformOs: 'web',
      hasSharedArrayBuffer: false,
    });
    expect(message).toMatch(/browser does not support/i);
    expect(message).toMatch(/Chrome, Edge, or Firefox/);
  });

  it('only claims lock contention when the ownership probe finds a lock', () => {
    expect(describeDbLockContention()).toMatchObject({
      kind: 'LOCK_HELD',
      message: expect.stringMatching(/another tab/i),
    });
    const problem = describeDbBootstrapProblem(new Error('open failed'), 'web', true);
    expect(problem.kind).toBe('STORAGE_ERROR');
    expect(problem.message).not.toMatch(/another tab/i);
  });

  it('provides a download capability for newer schemas without trying to read eagerly', () => {
    const read = async () => {
      throw new Error('must be requested');
    };
    const problem = describeDbBootstrapProblem(new SchemaNewerError(28, 27, read), 'web', true);
    expect(problem).toMatchObject({ kind: 'SCHEMA_NEWER', readRecoverySnapshot: read });
    expect(problem.message).toMatch(/newer version/i);
  });

  it('distinguishes a failed upgrade from a storage error that interrupted it', () => {
    const migration = describeDbBootstrapProblem(
      new MigrationFailedError(new Error('query failed')),
      'web',
      true,
    );
    expect(migration.kind).toBe('MIGRATION_FAILED');
    expect(migration.message).toMatch(/upgrade could not finish/);
    const quota = describeDbBootstrapProblem(
      new MigrationFailedError({ name: 'QuotaExceededError' }),
      'web',
      true,
    );
    expect(quota.kind).toBe('STORAGE_ERROR');
    expect(quota.message).toMatch(/storage is full/);
  });

  it('never advises clearing site data in any branch', () => {
    const messages = [
      getDbBootstrapErrorMessage({ platformOs: 'web', hasSharedArrayBuffer: true }),
      getDbBootstrapErrorMessage({ platformOs: 'web', hasSharedArrayBuffer: false }),
      getDbBootstrapErrorMessage({ platformOs: 'ios', hasSharedArrayBuffer: false }),
    ];
    for (const message of messages) {
      expect(message.toLowerCase()).not.toContain('clear');
      expect(message.toLowerCase()).not.toContain('site data');
    }
  });
});
