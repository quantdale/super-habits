import { relative } from 'node:path';

/**
 * Token-efficient node:test reporter:
 * - Prints one compact summary line when all tests pass.
 * - Prints full failure diagnostics (file, test name, error diff/stack) ONLY on failure.
 */
export default async function* compactReporter(source) {
  const startedAt = Date.now();
  const label = process.env.SUPER_HABITS_TEST_TIER || 'tests';
  const files = new Set();
  const failures = [];
  let passed = 0;
  let failed = 0;
  let skipped = 0;

  for await (const event of source) {
    if (event.type === 'test:pass') {
      const data = event.data;
      if (data.file) files.add(data.file);
      // Count leaf tests only (skip synthetic suite/file wrappers).
      if (data.details?.type !== 'suite') {
        if (data.skip !== undefined && data.skip !== false) {
          skipped += 1;
        } else {
          passed += 1;
        }
      }
    } else if (event.type === 'test:fail') {
      const data = event.data;
      if (data.file) files.add(data.file);
      if (data.details?.type !== 'suite') {
        failed += 1;
        failures.push(data);
      } else if (
        data.details?.error &&
        !data.details.error.failureType?.includes('subtestsFailed')
      ) {
        failed += 1;
        failures.push(data);
      }
    }
  }

  const elapsedMs = Date.now() - startedAt;
  const fileCount = files.size;
  const skipPart = skipped > 0 ? `, ${skipped} skipped` : '';

  if (failures.length > 0) {
    const lines = [];
    for (const item of failures) {
      const relFile = item.file
        ? relative(process.cwd(), item.file).replace(/\\/g, '/')
        : '<unknown>';
      const err = item.details?.error;
      const cause = err?.cause ?? err;
      lines.push(`\nFAIL ${relFile} > ${item.name}`);
      if (cause) {
        const firstLine = cause.message ? String(cause.message).split('\n')[0] : '';
        if (firstLine) lines.push(`  ${cause.name || 'Error'}: ${firstLine}`);
        if ('expected' in cause && 'actual' in cause) {
          lines.push(`  expected: ${JSON.stringify(cause.expected)}`);
          lines.push(`  actual:   ${JSON.stringify(cause.actual)}`);
        }
        if (cause.stack) {
          const stackLines = String(cause.stack)
            .split('\n')
            .filter((line) => /^\s+at\s/.test(line))
            .slice(0, 5)
            .map((line) => `  ${line.trim()}`);
          lines.push(...stackLines);
        }
      }
    }
    lines.push(
      `\nFAIL  ${label}  ${failed} failed, ${passed} passed${skipPart} (${fileCount} file${fileCount === 1 ? '' : 's'}) in ${elapsedMs}ms\n`,
    );
    yield lines.join('\n');
    return;
  }

  yield `PASS  ${label}  ${passed} tests${skipPart} (${fileCount} file${fileCount === 1 ? '' : 's'}) in ${elapsedMs}ms\n`;
}
