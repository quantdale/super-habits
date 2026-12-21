/**
 * Quarantine-register parity guard.
 *
 * Standing rule it guards (docs/testing/known-gaps.md): "Any skipped or
 * quarantined test is added to this register, with its reason. Weakening an
 * assertion is never an acceptable resolution."
 *
 * Root cause it guards against: V2-era `@sync` journeys
 * (new-phone-v2, new-phone-v2-settings-failures, portable-owner-recovery,
 * command-center-v2-ask) rode the dist-sync lane gate for weeks with no
 * register entry, and e2e/README.md still described CG-4/CG-5 as quarantined
 * months after they closed — because nothing compared gate sites to the
 * register.
 *
 * Rule, in BOTH directions:
 *   1. every gate site (e2e spec or Vitest test file) that contains a real
 *      `test.fixme(` / `test.skip(` / `describe.skipIf(` / `it.skipIf(` /
 *      `it.fails(` call must be named by a STRUCTURED register entry — one that
 *      carries a `**Gate site:**` line naming the file — not merely mentioned
 *      somewhere in the prose;
 *   2. every structured register entry must name a file that actually contains
 *      a gate call, so a register entry cannot outlive the gate it describes.
 *
 * Only spec/test files are scanned — helpers such as e2e/helpers/journey.ts
 * implement the quarantine mechanism itself.
 *
 * Exit 1 with the mismatched stems on any failure. Wired into `qa:fast` and the
 * CI `quality` job.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const defaultRoot = process.cwd();

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'case',
  'throw',
  'in',
  'of',
  'typeof',
  'void',
  'delete',
  'new',
  'else',
  'do',
  'yield',
  'await',
]);

const REGEX_PRECEDING_PUNCT = new Set([
  '(',
  '[',
  '{',
  ',',
  ';',
  ':',
  '=',
  '!',
  '?',
  '&',
  '|',
  '^',
  '~',
  '+',
  '-',
  '*',
  '%',
  '<',
  '>',
]);

/**
 * Determine whether a `/` at index `slashIndex` starts a RegExp literal rather
 * than a division operator, based on the immediately preceding non-whitespace
 * token in the emitted code output.
 */
function canStartRegex(emittedCode) {
  let j = emittedCode.length - 1;
  while (j >= 0 && /\s/.test(emittedCode[j])) j -= 1;
  if (j < 0) return true;
  const prev = emittedCode[j];
  if (REGEX_PRECEDING_PUNCT.has(prev)) return true;
  if (/[A-Za-z0-9_$]/.test(prev)) {
    let start = j;
    while (start > 0 && /[A-Za-z0-9_$]/.test(emittedCode[start - 1])) start -= 1;
    const word = emittedCode.slice(start, j + 1);
    return REGEX_PRECEDING_KEYWORDS.has(word);
  }
  return false;
}

/**
 * Single-pass lexer for JS/TS source.
 *
 * `stripStrings: false` (default, used by `stripComments`) strips line and
 * block comments while preserving string and regex literals verbatim so
 * comment/quote delimiters inside strings or regexes (e.g.
 * `'**' + '/*.supabase.co/' + '**'` or `/["']/g`) never corrupt lexer state.
 *
 * `stripStrings: true` (used by `findGateFiles`) also blanks out string and
 * template-text bodies while keeping `${}` template expressions intact, so
 * string literals mentioning gate-call syntax never trigger false positives.
 */
function lexSource(source, { stripStrings = false } = {}) {
  let out = '';
  // Stack of modes: 'code' | 'single' | 'double' | 'template' | 'expr'.
  // '${' inside a template pushes 'expr' (scanned as code); '}' pops it.
  // Each expr frame owns a brace depth so nested templates cannot corrupt it.
  const stack = ['code'];
  const exprDepths = [];
  let i = 0;
  const top = () => stack[stack.length - 1];
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1] ?? '';
    const mode = top();
    if (mode === 'code' || mode === 'expr') {
      if (ch === '/' && next === '/') {
        while (i < source.length && source[i] !== '\n') i += 1;
        continue;
      }
      if (ch === '/' && next === '*') {
        i += 2;
        while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
        i += 2;
        continue;
      }
      if (ch === '/' && canStartRegex(out)) {
        // Consume RegExp literal through closing `/` (respecting escapes and
        // `[...]` character classes, never crossing a newline).
        out += ch;
        i += 1;
        let inCharClass = false;
        while (i < source.length && source[i] !== '\n') {
          const rch = source[i];
          if (rch === '\\' && i + 1 < source.length && source[i + 1] !== '\n') {
            out += rch + source[i + 1];
            i += 2;
            continue;
          }
          if (rch === '[') inCharClass = true;
          else if (rch === ']') inCharClass = false;
          out += rch;
          i += 1;
          if (rch === '/' && !inCharClass) break;
        }
        continue;
      }
      if (ch === "'") {
        stack.push('single');
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '"') {
        stack.push('double');
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '`') {
        stack.push('template');
        out += ch;
        i += 1;
        continue;
      }
      if (mode === 'expr' && ch === '{') exprDepths[exprDepths.length - 1] += 1;
      if (mode === 'expr' && ch === '}') {
        if (exprDepths[exprDepths.length - 1] === 0) {
          stack.pop();
          exprDepths.pop();
          out += ch;
          i += 1;
          continue;
        }
        exprDepths[exprDepths.length - 1] -= 1;
      }
      out += ch;
      i += 1;
      continue;
    }
    if (mode === 'template') {
      if (ch === '\\') {
        if (!stripStrings) out += ch + next;
        i += 2;
        continue;
      }
      if (ch === '`') {
        stack.pop();
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '$' && next === '{') {
        stack.push('expr');
        exprDepths.push(0);
        out += ch + next;
        i += 2;
        continue;
      }
      if (!stripStrings) out += ch;
      i += 1;
      continue;
    }
    // single / double string modes.
    if (ch === '\\') {
      if (!stripStrings) out += ch + next;
      i += 2;
      continue;
    }
    if ((mode === 'single' && ch === "'") || (mode === 'double' && ch === '"')) {
      stack.pop();
      out += ch;
      i += 1;
      continue;
    }
    if (!stripStrings) out += ch;
    i += 1;
  }
  return out;
}

/**
 * Strip line and block comments so doc mentions of a gate do not count as
 * gate sites. Exported for the unit test.
 */
export function stripComments(source) {
  return lexSource(source, { stripStrings: false });
}

/**
 * Gate calls this guard recognizes: Playwright quarantine/skip/todo mechanisms
 * (`test.fixme`, `test.skip`, `test.todo`, `test.describe.skip`,
 * `test.describe.fixme`) and Vitest equivalents (`describe.skip`,
 * `describe.skipIf`, `it.skip`, `it.skipIf`, `it.todo`, `it.fails`, `xit`,
 * `xdescribe`). Negative lookbehind prevents false positives on identifiers
 * like `process.exit(` or `wait.skip(`.
 */
export const GATE_CALL_PATTERNS = [
  /(?<![.\w$])test\.fixme\s*\(/,
  /(?<![.\w$])test\.skip\s*\(/,
  /(?<![.\w$])test\.todo\s*\(/,
  /(?<![.\w$])test\.describe\.skip\s*\(/,
  /(?<![.\w$])test\.describe\.fixme\s*\(/,
  /(?<![.\w$])describe\.skip\s*\(/,
  /(?<![.\w$])describe\.skipIf\s*\(/,
  /(?<![.\w$])it\.skip\s*\(/,
  /(?<![.\w$])it\.skipIf\s*\(/,
  /(?<![.\w$])it\.todo\s*\(/,
  /(?<![.\w$])it\.fails\s*\(/,
  /(?<![.\w$])xit\s*\(/,
  /(?<![.\w$])xdescribe\s*\(/,
];

/**
 * Return the sorted filename stems of files whose comment- and string-stripped
 * source contains a real gate call.
 * Exported for the unit test. `files` is a Map of path -> source text.
 */
export function findGateFiles(files) {
  const stems = [];
  for (const [file, source] of files) {
    if (!isScannableFile(file)) continue;
    const code = lexSource(source, { stripStrings: true });
    if (GATE_CALL_PATTERNS.some((pattern) => pattern.test(code))) {
      stems.push(stemOf(file));
    }
  }
  return stems.sort();
}

/**
 * Files this guard scans:
 * - Playwright spec files under `e2e/`
 * - Vitest test files under `tests/`
 * - Colocated Vitest test files under `core/.../__tests__/`
 * - Simulation runner spec files under `simulation/runner/specs/`
 *
 * There is deliberately no self-exclusion list: `findGateFiles` strips string
 * literal contents as well as comments, so unit tests holding gate syntax
 * inside fixture strings never trigger false positives.
 */
export function isScannableFile(file) {
  return (
    /(^|[\\/])e2e[\\/].*\.spec\.ts$/.test(file) ||
    /(^|[\\/])tests[\\/].*\.test\.ts$/.test(file) ||
    /(^|[\\/])core[\\/](?:.*[\\/])?__tests__[\\/].*\.test\.ts$/.test(file) ||
    /(^|[\\/])simulation[\\/]runner[\\/]specs[\\/].*\.spec\.ts$/.test(file)
  );
}

/** `foo/bar/baz.spec.ts` -> `baz` (the stem a register entry must name). */
function stemOf(file) {
  return basename(file).replace(/\.(spec|test)\.ts$/, '');
}

/**
 * Parse the register's STRUCTURED entries: one per `**Gate site:**` line, each
 * naming the file its gate lives in (the owning heading is carried for
 * reporting). Prose mentions without that line are not registrations — the
 * incidental-mention case (`recoverable-account-v1` appearing in prose while its
 * real gate entry names the file) is exactly what this separates.
 *
 * A single register heading may own several gate sites (one lane, several
 * files), so every `**Gate site:**` line in a heading yields its own record.
 *
 * Exported for the unit test.
 */
export function parseRegisterEntries(registerText) {
  const entries = [];
  const normalized = registerText.replace(/\r\n/g, '\n');
  const blocks = normalized.split(/\n(?=###\s)/);
  for (const block of blocks) {
    const heading = /^###\s+(.+)$/m.exec(block);
    if (!heading) continue;
    const gateSites = [...block.matchAll(/\*\*Gate site:\*\*\s*(.+)/gi)].map(
      (match) => match[1].trim().replace(/`/g, '').split(/\s+/)[0],
    );
    for (const gateSitePath of gateSites) {
      entries.push({
        heading: heading[1].trim(),
        gateSitePath,
        stem: stemOf(gateSitePath),
        block,
      });
    }
  }
  return entries;
}

/**
 * Return the sorted subset of `stems` with no structured register entry naming
 * that stem's file as a gate site.
 * Exported for the unit test.
 */
export function findUnregistered(stems, registerEntries) {
  const registered = new Set(
    registerEntries.map((entry) => entry.stem).filter((stem) => stem.length > 0),
  );
  return stems.filter((stem) => !registered.has(stem)).sort();
}

/**
 * Return the structured register entries whose named gate site contains no gate
 * call — the reverse direction, so a register entry cannot outlive its gate.
 * `activeGateFilesOrStems` must be the files (or stems) that actually contain
 * gate calls (output of `findGateFiles`), never the full list of scannable
 * files. Exported for the unit test.
 */
export function findStaleEntries(registerEntries, activeGateFilesOrStems) {
  const gateStems = new Set(activeGateFilesOrStems.map((file) => stemOf(file)));
  return registerEntries.filter((entry) => entry.stem.length > 0 && !gateStems.has(entry.stem));
}

function collectFiles(dir, files = [], extensions) {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collectFiles(full, files, extensions);
    else if (extensions.some((extension) => entry.endsWith(extension))) files.push(full);
  }
  return files;
}

export function runQuarantineRegisterParity(root = defaultRoot) {
  const registerPath = join(root, 'docs', 'testing', 'known-gaps.md');
  const candidateFiles = [
    ...collectFiles(join(root, 'e2e'), [], ['.spec.ts']),
    ...collectFiles(join(root, 'tests'), [], ['.test.ts']),
    ...collectFiles(join(root, 'core'), [], ['.test.ts']),
    ...collectFiles(join(root, 'simulation', 'runner', 'specs'), [], ['.spec.ts']),
  ].filter((file) => isScannableFile(file));

  const sources = new Map(candidateFiles.map((file) => [file, readFileSync(file, 'utf8')]));
  const gateStems = findGateFiles(sources);
  const registerText = readFileSync(registerPath, 'utf8');
  const registerEntries = parseRegisterEntries(registerText);

  const unregistered = findUnregistered(gateStems, registerEntries);
  const stale = findStaleEntries(registerEntries, gateStems);

  if (unregistered.length > 0) {
    console.error(
      `quarantine-register-parity: ${unregistered.length} gate file(s) missing a structured entry in docs/testing/known-gaps.md:`,
    );
    for (const stem of unregistered) console.error(`  - ${stem}`);
    console.error(
      'Add a register entry for each with a `**Gate site:**` line naming the file (standing rule), instead of weakening the gate.',
    );
    return 1;
  }

  if (stale.length > 0) {
    console.error(
      `quarantine-register-parity: ${stale.length} register entr(ies) name a gate site with no gate call:`,
    );
    for (const entry of stale) console.error(`  - ${entry.heading} -> ${entry.gateSitePath}`);
    console.error('Re-point the entry at the file that carries the gate, or remove the entry.');
    return 1;
  }

  console.log(
    `quarantine-register-parity: OK — ${gateStems.length} gate file(s) registered [${gateStems.join(', ')}]; ` +
      `${registerEntries.length} structured entr(ies), none stale`,
  );
  return 0;
}

const scriptPath = fileURLToPath(import.meta.url);
const isMain =
  Boolean(process.argv[1]) &&
  pathToFileURL(resolve(process.argv[1])).href === pathToFileURL(resolve(scriptPath)).href;
if (isMain) {
  process.exitCode = runQuarantineRegisterParity();
}
