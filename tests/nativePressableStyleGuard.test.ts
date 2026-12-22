import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * On Android and iOS, NativeWind's css-interop copies a component's `style` with an object
 * spread, so `style={({ pressed }) => ...}` arrives as `{}` and the control loses its layout.
 * `cssInterop={false}` hands the function to React Native untouched. Web is unaffected either
 * way, so only this guard or a device run notices.
 */
const root = process.cwd();

function resolveImport(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/')
    ? join(root, specifier.slice(2))
    : specifier.startsWith('.')
      ? resolve(dirname(from), specifier)
      : null;
  if (!base) return null;
  const file = ['.native.tsx', '.native.ts', '.tsx', '.ts', '/index.tsx', '/index.ts', '']
    .map((suffix) => base + suffix)
    .find((path) => existsSync(path) && statSync(path).isFile());
  return file && /\.tsx?$/.test(file) ? file : null;
}

/** Every module reachable from the routes in `app/`. */
function mountedModules(): Map<string, ts.SourceFile> {
  const seen = new Map<string, ts.SourceFile>();
  const queue = readdirSync(join(root, 'app')).map((name) => join(root, 'app', name));
  while (queue.length > 0) {
    const file = queue.pop() as string;
    if (seen.has(file) || !/\.tsx?$/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    seen.set(file, ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
    for (const { fileName } of ts.preProcessFile(text, true, true).importedFiles) {
      const next = resolveImport(file, fileName);
      if (next) queue.push(next);
    }
  }
  return seen;
}

function lostStyles(source: ts.SourceFile): number[] {
  const lines: number[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxAttributes(node)) {
      const attribute = (name: string) =>
        node.properties.find(
          (entry): entry is ts.JsxAttribute =>
            ts.isJsxAttribute(entry) && entry.name.getText(source) === name,
        );
      const value = attribute('style')?.initializer;
      const style = value && ts.isJsxExpression(value) ? value.expression : undefined;
      const isFunction = style && (ts.isArrowFunction(style) || ts.isFunctionExpression(style));
      const optedOut = attribute('cssInterop')?.initializer?.getText(source) === '{false}';
      // Opting out also drops `className`, so the two cannot be combined.
      if (isFunction && (!optedOut || attribute('className'))) {
        lines.push(source.getLineAndCharacterOfPosition(style.getStart(source)).line + 1);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return lines;
}

describe('function-valued styles on mounted screens', () => {
  const modules = mountedModules();

  it('reaches the live shell from app/', () => {
    expect(modules.has(join(root, 'reboot', 'shell', 'RebootAppShell.tsx'))).toBe(true);
    expect(modules.size).toBeGreaterThan(200);
  });

  it('opts every one out of css-interop', () => {
    const offenders = [...modules].flatMap(([file, source]) =>
      lostStyles(source).map((line) => `${relative(root, file).replaceAll('\\', '/')}:${line}`),
    );
    expect(offenders).toEqual([]);
  });
});
