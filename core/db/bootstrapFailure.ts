export type ReadRecoverySnapshot = () => Promise<Uint8Array>;

export class SchemaNewerError extends Error {
  constructor(
    readonly storedVersion: number,
    readonly supportedVersion: number,
    readonly readRecoverySnapshot?: ReadRecoverySnapshot,
  ) {
    super(
      `Database schema ${storedVersion} is newer than the supported schema ${supportedVersion}.`,
    );
    this.name = 'SchemaNewerError';
  }
}

export class MigrationFailedError extends Error {
  constructor(cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause), { cause });
    this.name = 'MigrationFailedError';
  }
}
