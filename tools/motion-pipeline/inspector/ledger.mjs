// Read the private fidelity report, emit only historical QA and exercise-level summaries.
import { readFileSync } from 'node:fs';
import { catalog, snapshot } from './catalog.mjs';

const { exercises } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const rows = await catalog(snapshot(), 'historical');
const lines = [
  'animId,owner,reviewQueue,referenceFile,sourceStartSec,sourceEndSec,status,packedSha256,proxy192,m6Correlation,triage,visual,independent,ownerAcceptance',
];
const sampled = new Set([
  'cardio_run',
  'mountain_climber',
  'burpee',
  'jump_rope',
  'ring_push_up',
  'cable_rear_delt_fly',
  'cable_front_raise',
  'bar_muscle_up',
  'leg_press',
  'turkish_get_up',
  'worlds_greatest_stretch',
]);
for (const r of rows) {
  const e = exercises[r.animId];
  if (
    !e ||
    (r.audit
      ? e.clipSource !== 'shipped' || e.clipSha256 !== r.clipSha256
      : e.clipSource !== 'rejected_candidate')
  )
    throw new Error('Stale report: ' + r.animId);
  const [start, end] = e.window?.timeRangeSec ?? [];
  const values = [
    r.animId,
    r.owner,
    r.reviewer,
    r.video,
    start,
    end,
    r.status,
    r.clipSha256,
    r.audit ? (r.audit.passed ? 'pass' : 'fail') : 'not_packed',
    e.legacyR,
    e.disposition,
    sampled.has(r.animId) ? 'sampled_only' : 'pending',
    'pending',
    'pending',
  ];
  if (values.some((v) => /[\n\r,"]/u.test(String(v))))
    throw new Error('Unexpected CSV delimiter: ' + r.animId);
  lines.push(values.join(','));
}
process.stdout.write(lines.join('\n') + '\n');
