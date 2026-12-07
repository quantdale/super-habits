import {
  MigrationFailedError,
  SchemaNewerError,
  type ReadRecoverySnapshot,
} from '@/core/db/bootstrapFailure';
import { getDbBootstrapTimeoutMessage, isLocalDbPhaseTimeout } from '@/core/providers/localDbPhase';
import { getDbOwnedByOtherTabMessage } from '@/core/storage/dbOwnership';
import { describeStorageBootstrapFailure } from '@/core/storage/storageSafety';

type BootstrapProblem =
  | { kind: 'LOCK_HELD' | 'MIGRATION_FAILED' | 'STORAGE_ERROR'; message: string }
  | { kind: 'SCHEMA_NEWER'; message: string; readRecoverySnapshot?: ReadRecoverySnapshot };

export type { BootstrapProblem };

export function describeDbLockContention(): BootstrapProblem {
  return { kind: 'LOCK_HELD', message: getDbOwnedByOtherTabMessage() };
}

export function describeDbBootstrapProblem(
  error: unknown,
  platformOs: string,
  hasSharedArrayBuffer: boolean,
): BootstrapProblem {
  if (error instanceof SchemaNewerError) {
    return {
      kind: 'SCHEMA_NEWER',
      message:
        'A newer version of super-habits saved this database. Open a newer version of the app to use your data.',
      readRecoverySnapshot: error.readRecoverySnapshot,
    };
  }
  const migration = error instanceof MigrationFailedError;
  const storageMessage = describeStorageBootstrapFailure(migration ? error.cause : error);
  if (storageMessage) return { kind: 'STORAGE_ERROR', message: storageMessage };
  if (migration) {
    return {
      kind: 'MIGRATION_FAILED',
      message:
        'The local database upgrade could not finish. Keep your data on this device and try again.',
    };
  }
  return {
    kind: 'STORAGE_ERROR',
    message: isLocalDbPhaseTimeout(error)
      ? getDbBootstrapTimeoutMessage({ platformOs })
      : getDbBootstrapErrorMessage({ platformOs, hasSharedArrayBuffer }),
  };
}

/** Unknown open errors do not prove there is a lock or that data is intact. */
export function getDbBootstrapErrorMessage(input: {
  platformOs: string;
  hasSharedArrayBuffer: boolean;
}): string {
  if (input.platformOs !== 'web') {
    return 'Database failed to initialize. Please restart the app.';
  }

  if (!input.hasSharedArrayBuffer) {
    return (
      'This browser does not support the features super-habits needs to store data. ' +
      'Please use a recent version of Chrome, Edge, or Firefox.'
    );
  }

  return 'super-habits could not open its local database. Keep your browser storage and try again.';
}
