import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { indexFaces } from './skinIntersections.mjs';

const require = createRequire(import.meta.url);
require('tsx/cjs');
const { Vector3 } = require('three');
const { GLTFLoader } = require('three/examples/jsm/loaders/GLTFLoader.js');
const { createFormaSkinnedRig } = require('../../reboot/workout/studio3d/FormaSkinnedRig.ts');
const {
  decodeShanimClip,
  evaluateShanimFrame,
} = require('../../reboot/workout/studio3d/clipLoader.ts');
const assets = new URL('../../public/studio3d/', import.meta.url);
const manifestBytes = readFileSync(new URL('manifest.json', assets));
const manifest = JSON.parse(manifestBytes);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Attribution only: never exclude pairs by joint name or weight.
function dominantBone(mesh, indices) {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const sums = new Map();
  for (const i of indices) {
    for (let j = 0; j < 4; j++) {
      const bone = skinIndex.getComponent(i, j);
      sums.set(bone, (sums.get(bone) ?? 0) + skinWeight.getComponent(i, j));
    }
  }
  const [best] = [...sums].sort((a, b) => b[1] - a[1])[0];
  return mesh.skeleton.bones[best].name;
}

export async function createSkinProbe() {
  // Redirect only the rig's synchronous load call to the local shipped bytes.
  const glb = readFileSync(new URL('forma_skinned_v2.glb', assets));
  const load = GLTFLoader.prototype.load;
  let rig;
  try {
    GLTFLoader.prototype.load = function (url, onLoad, _progress, onError) {
      if (url !== '/studio3d/forma_skinned_v2.glb') throw new Error(`Unexpected GLB: ${url}`);
      this.parse(Uint8Array.from(glb).buffer, '', onLoad, onError);
    };
    rig = createFormaSkinnedRig();
  } finally {
    GLTFLoader.prototype.load = load;
  }
  await rig.loadPromise;
  if (!rig.isReady()) throw new Error('Forma skinned rig did not load');

  const parts = [];
  const faces = [];
  rig.root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const { index, attributes } = mesh.geometry;
    const vertices = Array.from({ length: attributes.position.count }, (_, i) =>
      new Vector3().fromBufferAttribute(attributes.position, i),
    );
    parts.push({ mesh, vertices });
    for (let i = 0; i < index.count; i += 3) {
      const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      faces.push({
        vertices: ids.map((id) => vertices[id]),
        label: { mesh: mesh.name, triangle: i / 3, bone: dominantBone(mesh, ids) },
      });
    }
  });
  const findCrossings = indexFaces(faces);
  function inspect() {
    rig.root.updateMatrixWorld(true);
    let lowest = { y: Infinity };
    for (const { mesh, vertices } of parts) {
      for (let i = 0; i < vertices.length; i++) {
        const v = mesh.getVertexPosition(i, vertices[i]).applyMatrix4(mesh.matrixWorld);
        if (!Number.isFinite(v.lengthSq())) throw new Error(`Invalid ${mesh.name} vertex ${i}`);
        if (v.y < lowest.y) lowest = { y: v.y, mesh: mesh.name, vertex: i };
      }
    }
    const hits = new Map();
    findCrossings((a, b, point) => {
      const key = [a.bone, b.bone].sort().join(':');
      if (!hits.has(key)) hits.set(key, { count: 0, faces: [a, b], pointM: point.toArray() });
      hits.get(key).count++;
    });
    return { lowest, hits };
  }
  return { rig, inspect, triangles: faces.length, glbSha256: sha256(glb) };
}

export function scanClip({ rig, inspect }, animId, substeps = 1) {
  const entry = manifest.exercises[animId];
  if (!entry?.byteLength || entry.status === 'RETAINED_V1')
    throw new Error(`No packed clip: ${animId}`);
  const { packId, byteOffset, byteLength } = entry;
  const pack = readFileSync(new URL(manifest.packs[packId], assets));
  const bytes = pack.subarray(byteOffset, byteOffset + byteLength);
  if (bytes.length !== byteLength) throw new Error(`Truncated clip: ${animId}`);
  const clip = decodeShanimClip(bytes, animId, entry);
  for (const bone of clip.boneNames) {
    if (!rig.getBone(bone)) throw new Error(`Missing rig bone: ${bone}`);
  }
  const samples = clip.frameCount * substeps;
  if (!Number.isSafeInteger(substeps) || substeps < 1 || !Number.isSafeInteger(samples)) {
    throw new Error('Invalid sample count');
  }
  rig.setThreeClip(clip.threeClip);
  const groups = new Map();
  let lowest,
    samplesWithCrossings = 0;
  for (let sample = 0; sample < samples; sample++) {
    const cycle = sample / samples;
    rig.setCycle01(cycle);
    const frame = evaluateShanimFrame(
      clip,
      cycle,
      rig.getGripSocketMatrix('l'),
      rig.getGripSocketMatrix('r'),
    );
    rig.setHandGrip('l', frame.gripL);
    rig.setHandGrip('r', frame.gripR);
    const { hits, lowest: min } = inspect();
    if (!lowest || min.y < lowest.y) lowest = { ...min, cycle };
    if (hits.size) samplesWithCrossings++;
    for (const [key, hit] of hits) {
      if (!groups.has(key)) groups.set(key, { samples: 0, peak: null });
      const group = groups.get(key);
      group.samples++;
      if (!group.peak || group.peak.count < hit.count) group.peak = { cycle, ...hit };
    }
  }
  const planeY = ['mat', 'treadmill'].includes(clip.surfaceType) ? clip.surfaceY : 0;
  return {
    animId,
    packId,
    clipSha256: sha256(bytes),
    samples,
    samplesWithCrossings,
    lowest: { ...lowest, planeY, clearanceMm: (lowest.y - planeY) * 1000 },
    crossings: Object.fromEntries(groups),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { substeps: { type: 'string', default: '1' } },
  });
  const substeps = Number(values.substeps);
  if (!positionals.length || !Number.isSafeInteger(substeps) || substeps < 1) {
    throw new Error('Usage: node tools/motion-pipeline/skin.mjs [--substeps N] animId ...');
  }
  const probe = await createSkinProbe();
  try {
    const { glbSha256, triangles } = probe;
    const restCrossings = Object.fromEntries(probe.inspect().hits);
    const clips = positionals.map((id) => scanClip(probe, id, substeps));
    console.log(
      JSON.stringify(
        {
          glbSha256,
          manifestSha256: sha256(manifestBytes),
          triangles,
          restCrossings,
          substeps,
          clips,
        },
        null,
        2,
      ),
    );
  } finally {
    probe.rig.dispose();
  }
}
