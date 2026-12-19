import esbuild from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const scratchTmp =
  'C:/Users/palac/.gemini/antigravity/scratch/teamwork_tmp/a514c22a-0642-4dc6-8635-06efb91a1678';
fs.mkdirSync(scratchTmp, { recursive: true });

const entryTs = path.join(scratchTmp, '_dump_baseline_entry.ts');
const outCjs = path.join(scratchTmp, '_dump_baseline.cjs');
const outJson = path.join(scratchTmp, 'baseline_5_poses.json');

fs.writeFileSync(
  entryTs,
  `
import * as fs from 'node:fs';
import { buildStudioEquipment } from '@/reboot/workout/studio3d/equipment';
import { buildFormaRig } from '@/reboot/workout/studio3d/mannequin';
import { evaluateExerciseAnimation } from '@/reboot/workout/studio3d/animations';
import { REFERENCE_REP_DURATION_SEC } from '@/reboot/workout/studio3d/referenceTempoData';
import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';

const TARGETS: MovementAnimId[] = [
  'cardio_run',
  'mountain_climber',
  'burpee',
  'worlds_greatest_stretch',
  'flat_barbell_bench',
];

const eq = buildStudioEquipment(false);
eq.ensureAllBuilt();
const rig = buildFormaRig(false);

const SAMPLES = 96;
const v3 = (p: { x: number; y: number; z: number }) => [
  Number(p.x.toFixed(5)),
  Number(p.y.toFixed(5)),
  Number(p.z.toFixed(5)),
];

const result: Record<string, unknown> = {};
for (const animId of TARGETS) {
  const frames = [];
  for (let i = 0; i < SAMPLES; i++) {
    const c = i / SAMPLES;
    eq.hideAll();
    const out = evaluateExerciseAnimation(animId, 0, eq, c);
    const s = rig.updatePose(out.pose);
    frames.push({
      cycle01: c,
      pelvis: v3(s.pelvis),
      spineMid: v3(s.spineMid),
      ribcage: v3(s.ribcage),
      neck: v3(s.neck),
      head: v3(s.head),
      shoulderL: v3(s.shoulderL),
      shoulderR: v3(s.shoulderR),
      elbowL: v3(s.elbowL),
      elbowR: v3(s.elbowR),
      handL: v3(s.handL),
      handR: v3(s.handR),
      hipL: v3(s.hipL),
      hipR: v3(s.hipR),
      kneeL: v3(s.kneeL),
      kneeR: v3(s.kneeR),
      footL: v3(s.footL),
      footR: v3(s.footR),
      handPostureL: out.pose.handPostureL ?? 'grip',
      handPostureR: out.pose.handPostureR ?? 'grip',
    });
  }
  result[animId] = {
    durationSec: REFERENCE_REP_DURATION_SEC[animId],
    frames,
  };
}

fs.writeFileSync(${JSON.stringify(outJson)}, JSON.stringify(result, null, 2));
console.log('Wrote baseline 5 poses ->', ${JSON.stringify(outJson)});
`,
);

await esbuild.build({
  entryPoints: [entryTs],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: outCjs,
  alias: { '@': repoRoot },
  logLevel: 'silent',
});

execFileSync(process.execPath, [outCjs], { stdio: 'inherit' });
