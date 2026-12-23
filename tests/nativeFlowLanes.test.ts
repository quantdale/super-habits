import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  UNMOUNTED_TAG,
  flowId,
  listFlowFiles,
  parseFlowTags,
  parseUnmountedReason,
  resolveExpectedFlows,
} from '../scripts/native-flow-coverage.mjs';

const flowsDir = join(process.cwd(), '.maestro', 'flows');
const flows = listFlowFiles(flowsDir).map((path) => {
  const source = readFileSync(path, 'utf8');
  return { id: flowId(path), path, source, tags: parseFlowTags(source) };
});
const unmounted = flows.filter((flow) => flow.tags.includes(UNMOUNTED_TAG));
const unmountedIds = unmounted.map((flow) => flow.id).sort();

describe('native flows without a screen in the live app', () => {
  it('say why, and carry no tag that a lane selects', () => {
    expect(unmounted.length).toBeGreaterThan(0);
    for (const flow of unmounted) {
      expect(parseUnmountedReason(flow.source), flow.id).toBeTruthy();
      expect(flow.tags, flow.id).toEqual(['native', UNMOUNTED_TAG]);
    }
  });

  it.each([null, 'native', 'smoke', 'persistence', 'lifecycle'])(
    'are named as excluded, with the reason, when the tag is %s',
    (tag) => {
      const { flows: expected, excluded, errors } = resolveExpectedFlows({ flowsDir, tag });
      expect(errors).toEqual([]);
      expect(expected.length).toBeGreaterThan(0);
      expect(expected.filter((flow) => unmountedIds.includes(flow.id))).toEqual([]);
      expect(excluded.map((flow) => flow.id).sort()).toEqual(unmountedIds);
      expect(excluded.every((flow) => flow.reason)).toBe(true);
    },
  );

  it('still run when asked for by file', () => {
    const [first] = unmounted;
    const result = resolveExpectedFlows({ flowsDir, flow: first.path });
    expect(result.flows.map((flow) => flow.id)).toEqual([first.id]);
  });

  it('are not in the EAS lists', () => {
    const workflow = readFileSync(join(process.cwd(), '.eas/workflows/native-e2e.yml'), 'utf8');
    const listed = [...workflow.matchAll(/\.maestro\/flows\/([\w-]+)\.yaml/g)].map((m) => m[1]);
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.filter((id) => unmountedIds.includes(id))).toEqual([]);
  });
});
