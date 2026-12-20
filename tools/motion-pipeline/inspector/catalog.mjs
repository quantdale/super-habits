import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createShanimClipStore } from '../../../reboot/workout/studio3d/clipLoader.ts';
import { loadCollisionModel } from '../../../reboot/workout/studio3d/collisionModel.ts';
import { auditSkinnedClipKinematics } from '../../../reboot/workout/studio3d/skinnedClips/fkEvaluator.ts';

import { EXERCISE_LIBRARY } from '../../../reboot/workout/exerciseLibrary.ts';
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const digest = (...parts) =>
  parts.reduce((h, p) => h.update(p), createHash('sha256')).digest('hex');
const read = (file) => readFileSync(new URL(file, import.meta.url));
export function snapshot() {
  const paths = [
    'manifest.json',
    'forma_skinned_v2.glb',
    ...['arms', 'back', 'cardio', 'chest', 'core', 'legs', 'mobility', 'shoulders'].map(
      (p) => `packs/${p}.shanim`,
    ),
  ];
  return new Map(paths.map((p) => ['/studio3d/' + p, read('../../../public/studio3d/' + p)]));
}
function reference(animId, video) {
  const path = join(homedir(), '.cache', 'superhabits-motion', 'poses', `${animId}_bundle.json`);
  if (!existsSync(path)) return null;
  const bundle = json(path);
  const start = bundle.cycleFrames?.[0]?.t;
  if (
    bundle.animId !== animId ||
    bundle.selectedVideoFile !== video ||
    !Number.isFinite(start) ||
    !(bundle.durationSec > 0)
  )
    return null;
  return { start, length: bundle.durationSec };
}
function skinIndex(files, path) {
  if (!path) return new Map();
  const report = json(path);
  if (
    report.glbSha256 !== digest(files.get('/studio3d/forma_skinned_v2.glb')) ||
    report.manifestSha256 !== digest(files.get('/studio3d/manifest.json'))
  ) {
    throw new Error('Stale skin scan: regenerate with the current GLB and manifest');
  }
  return new Map(report.clips.map((clip) => [clip.animId, clip]));
}

function skinMarkers(scan, bytes) {
  if (!scan) return [];
  if (scan.clipSha256 !== digest(bytes)) throw new Error('Stale skin scan: ' + scan.animId);
  return [
    {
      label: `Lowest vertex · ${scan.lowest.clearanceMm.toFixed(1)} mm from nominal plane`,
      cycle: scan.lowest.cycle,
    },
    ...Object.entries(scan.crossings)
      .sort(([, a], [, b]) => b.peak.count - a.peak.count)
      .map(([pair, hit]) => ({
        label: `${pair} · ${hit.peak.count} pairs · ${hit.samples}/${scan.samples} samples`,
        cycle: hit.peak.cycle,
      })),
  ];
}

export async function catalog(files, renderRevision, local = false, scanPath) {
  const scans = skinIndex(files, scanPath);
  const reader = async (path) => files.get(path);
  const store = createShanimClipStore(reader);
  const manifest = await store.loadManifest();
  const model = await loadCollisionModel(reader);
  const specs = Object.values(JSON.parse(read('../exercise_specs.json')).exercises);
  const rows = read('../../../docs/workout-studio/migration-ledger-256.md')
    .toString()
    .split('\n')
    .filter((line) => /^\|\s*\d+\s*\|/.test(line))
    .map((line) => line.split('|').map((v) => v.trim().replaceAll('`', '')));
  const history = new Map(rows.map((row) => [row[3], row]));
  if (
    new Set(specs.map((s) => s.animId)).size !== specs.length ||
    specs.length !== Object.keys(manifest.exercises).length
  )
    throw Error('Spec/manifest coverage mismatch');
  const rig = digest(files.get('/studio3d/forma_skinned_v2.glb'), renderRevision);
  const result = [];
  const names = new Map(EXERCISE_LIBRARY.map((ex) => [ex.animId, ex.name]));
  if (names.size !== specs.length) throw Error('Runtime catalog size mismatch');
  for (const s of specs) {
    const { id, animId, bodyPart, equipment, movementFamily } = s;
    const name = names.get(animId);
    if (!name) throw Error('Missing runtime exercise ' + animId);
    const entry = manifest.exercises[animId];
    const { status, sourceLane, durationSec, cycleUnit, byteOffset, byteLength, packId } = entry;
    const clip = await store.loadClip(animId);
    if (Boolean(clip) !== (status !== 'RETAINED_V1'))
      throw Error('Clip status mismatch: ' + animId);
    const bytes = clip
      ? files
          .get('/studio3d/' + manifest.packs[packId])
          .subarray(byteOffset, byteOffset + byteLength)
      : Buffer.alloc(0);
    if (bytes.length !== byteLength) throw Error('Truncated ' + animId);
    const old = history.get(animId);
    // The migration ledger only printed blockers for rejected clips. M6's external
    // qa_gate_report.json also recorded this warning on the rejected Halo candidate.
    const omittedWarning =
      animId === 'kettlebell_halo' ? '; reference_correlation(phase_corr_r=0.622 < 0.75)' : '';
    const video = entry.videoFile?.split(/[\\/]/).pop() || s.videoNames[0];
    const audit = clip ? auditSkinnedClipKinematics(clip, model, 192) : null;
    const { selfCollision: c } = audit ?? {};
    result.push({
      id,
      animId,
      name,
      bodyPart,
      equipment,
      movementFamily,
      owner: `motion-${bodyPart}`,
      reviewer: `review-${bodyPart}`,
      status,
      sourceLane,
      durationSec,
      cycleUnit,
      video,
      window: local ? reference(animId, video) : null,
      revision: digest(rig, JSON.stringify(entry), bytes),
      clipSha256: clip ? digest(bytes) : null,
      frames: clip?.frameCount ?? null,
      phases: clip?.phaseScrub ?? null,
      skin: skinMarkers(scans.get(animId), bytes),
      legacy: old?.[11] ?? 'Not assessed',
      finding: (old?.[16] ?? 'No historical evidence') + omittedWarning,
      audit: audit
        ? {
            passed: audit.passed,
            issues: audit.issues,
            floor: audit.minFloorClearanceCm,
            angle: audit.minJointInteriorDeg,
            loop: audit.loopPelvisGapCm,
            forbidden: c.maxForbiddenPenetrationCm,
            compression: c.maxContactSquashCm,
            pair: c.worstPair,
            cycle: c.worstCycle01,
          }
        : null,
    });
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}
