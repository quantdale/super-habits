import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SURFACE_PATH = path.resolve(__dirname, '../features/assistant/AssistantSurface.tsx');

describe('Assistant starter suggestions prefill-only contract (Momentum Mosaic M4)', () => {
  const source = fs.readFileSync(SURFACE_PATH, 'utf8');

  it('exposes the 6 owner-approved starter suggestions', () => {
    for (const starter of [
      'Plan my day',
      'Log a meal',
      'Create a workout',
      'Review my progress',
      'Organize my pending tasks',
      'Estimate calories and macros',
    ]) {
      expect(source).toContain(`'${starter}'`);
    }
  });

  it('wires starter chips exclusively to handleSelectStarter (prefill + focus, never auto-send)', () => {
    expect(source).toContain('onPress={() => handleSelectStarter(prompt)}');
    expect(source).not.toMatch(/STARTER_SUGGESTIONS[\s\S]{0,400}sendText\(/);

    const handlerMatch = source.match(
      /const handleSelectStarter\s*=\s*\([^)]*\)\s*=>\s*\{[\s\S]*?\n\s*\};/,
    );
    expect(handlerMatch, 'handleSelectStarter definition must exist').not.toBeNull();
    const handlerBody = handlerMatch![0];
    expect(handlerBody).toContain('setDraft(prompt)');
    expect(handlerBody).toContain('focus()');
    expect(handlerBody).not.toContain('sendText');
    expect(handlerBody).not.toContain('sendMessage');
    expect(handlerBody).not.toContain('fetch(');
  });
});
