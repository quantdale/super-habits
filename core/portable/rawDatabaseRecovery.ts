import type { ReadRecoverySnapshot } from '@/core/db/bootstrapFailure';
import { downloadBlobOnWeb } from '@/core/portable/portableFileIo';
import { withLocalDbTimeout } from '@/core/providers/localDbPhase';

/** Local binary recovery only — not a Portable Backup JSON file. */
export async function downloadRawDatabase(readSnapshot: ReadRecoverySnapshot): Promise<void> {
  const bytes = await withLocalDbTimeout(readSnapshot(), 'database recovery');
  if (!bytes?.byteLength) throw new Error('The database snapshot was empty.');
  downloadBlobOnWeb(
    'superhabits-recovery.db',
    new Blob([new Uint8Array(bytes)], {
      type: 'application/vnd.sqlite3',
    }),
  );
}
