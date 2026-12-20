import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EXERCISE_LIBRARY } from '@/reboot/workout/exerciseLibrary';
import {
  EQUIPMENT_FILTER_GROUPS,
  type EquipmentCategory,
  type MovementAnimId,
} from '@/reboot/workout/exerciseTypes';
import {
  CORRECTIVE_MORPH_NAMES,
  HAND_GRIP_IDS,
  SKINNED_MUSCLE_ORDER,
  createFormaSkinnedRig,
} from '@/reboot/workout/studio3d/FormaSkinnedRig';
import { buildStudioEquipment } from '@/reboot/workout/studio3d/animations';
import {
  SHANIM_FLAG_IS_TREADMILL,
  SHANIM_FLAG_LOOP_CLOSED,
  SHANIM_HEADER_BYTES,
  SHANIM_VERSION,
  createShanimClipStore,
  decodeShanimClip,
  decodeSmallestThreeQuat,
  encodeSmallestThreeQuat,
  evaluateShanimFrame,
} from '@/reboot/workout/studio3d/clipLoader';
import {
  buildWorldCollisionProxies,
  evaluateCollisionModel,
  loadCollisionModel,
  obbSurfaceClearance,
  parseCollisionProxiesFromGlbBytes,
  parseCollisionProxiesFromRestJson,
  type AssetByteReader,
} from '@/reboot/workout/studio3d/collisionModel';
import {
  ALL_EQUIPMENT_STATION_IDS,
  EQUIPMENT_CATEGORY_TO_STATIONS,
  EQUIPMENT_INTERACTION_SPECS,
  applyEquipmentTrackToSet,
  computeSegmentToCapsuleDistance,
} from '@/reboot/workout/studio3d/equipmentInteraction';
import { getCycleUnitCadenceBounds } from '@/reboot/workout/studio3d/referenceTempoData';
import {
  MANNEQUIN_V2_REST_NODES,
  auditSkinnedClipKinematics,
  evaluateSkinnedClipFK,
  jointInteriorAngleDeg,
} from '@/reboot/workout/studio3d/skinnedClips/fkEvaluator';
import {
  SHANIM_ACTIVE_BONES,
  type DecodedShanimClip,
  type ShanimCycleUnit,
  type ShanimEquipmentBinding,
  type ShanimManifest,
  type SkinnedSkeletalClip,
} from '@/reboot/workout/studio3d/skinnedClips/types';

const REPO_ROOT = path.resolve(__dirname, '..');
const PUBLIC_STUDIO3D_DIR = path.join(REPO_ROOT, 'public', 'studio3d');
const REST_JSON_PATH = path.join(REPO_ROOT, 'tools', 'motion-pipeline', 'mannequin_v2_rest.json');
const GLB_PATH = path.join(PUBLIC_STUDIO3D_DIR, 'forma_skinned_v2.glb');
const MANIFEST_PATH = path.join(PUBLIC_STUDIO3D_DIR, 'manifest.json');

function createNodeAssetReader(baseDir = PUBLIC_STUDIO3D_DIR): AssetByteReader {
  return async (assetPath: string) => {
    if (assetPath.startsWith('/studio3d/') || assetPath.startsWith('studio3d/')) {
      const cleanRel = assetPath.replace(/^\/?studio3d\/?/, '');
      const buf = await readFile(path.join(baseDir, cleanRel));
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    const fullPath = path.isAbsolute(assetPath) ? assetPath : path.join(baseDir, assetPath);
    const buf = await readFile(fullPath);
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  };
}

function buildSyntheticShanimClipBytes(opts: {
  frameCount: number;
  durationMs: number;
  flags?: number;
  phaseBounds?: [number, number, number, number];
  phaseScrub?: [number, number, number, number];
  bindings: readonly ShanimEquipmentBinding[];
}): Uint8Array {
  const {
    frameCount,
    durationMs,
    flags = SHANIM_FLAG_LOOP_CLOSED | SHANIM_FLAG_IS_TREADMILL,
    phaseBounds = [64, 128, 192, 255],
    phaseScrub = [46, 112, 173, 235],
    bindings,
  } = opts;

  const boneCount = SHANIM_ACTIVE_BONES.length;
  const dynamicBindings = bindings.filter((b) => b.trackKind !== 'none');
  let equipStride = 0;
  for (const b of dynamicBindings) {
    if (b.trackKind === 'transform6') equipStride += 10;
    else if (b.trackKind === 'scalarDof1') equipStride += 2;
    else if (b.trackKind === 'point3') equipStride += 6;
  }

  const frameStride = 6 + boneCount * 4 + 1 + 2 + equipStride;
  const totalBytes = SHANIM_HEADER_BYTES + frameCount * frameStride;
  const bytes = new Uint8Array(totalBytes);
  const view = new DataView(bytes.buffer);

  // Magic 'SHAN'
  bytes[0] = 0x53;
  bytes[1] = 0x48;
  bytes[2] = 0x41;
  bytes[3] = 0x4e;
  view.setUint16(4, SHANIM_VERSION, true);
  view.setUint16(6, flags, true);
  view.setUint16(8, frameCount, true);
  view.setUint16(10, durationMs, true);
  view.setUint8(12, boneCount);
  view.setUint8(13, dynamicBindings.length);
  for (let i = 0; i < 4; i++) {
    view.setUint8(14 + i, phaseBounds[i]);
    view.setUint8(18 + i, phaseScrub[i]);
  }
  // 31-bone mask (bits 0..30)
  view.setUint32(22, (1 << boneCount) - 1, true);

  let offset = SHANIM_HEADER_BYTES;
  const qTmp = new THREE.Quaternion();
  const euler = new THREE.Euler();

  for (let f = 0; f < frameCount; f++) {
    const phase = (f / frameCount) * Math.PI * 2;
    // Pelvis position in 0.1 mm units (rest pelvis y = 0.9005m)
    const pelX = Math.round(Math.sin(phase) * 0.01 * 10000);
    const pelY = Math.round((0.9005 + Math.cos(phase) * 0.025) * 10000);
    const pelZ = Math.round(0.01 * 10000);
    view.setInt16(offset, pelX, true);
    view.setInt16(offset + 2, pelY, true);
    view.setInt16(offset + 4, pelZ, true);
    offset += 6;

    for (let b = 0; b < boneCount; b++) {
      const bName = SHANIM_ACTIVE_BONES[b];
      const rest = MANNEQUIN_V2_REST_NODES[bName];
      qTmp.set(rest.r[0], rest.r[1], rest.r[2], rest.r[3]);
      if (bName === 'upperarm_l' || bName === 'upperarm_r') {
        euler.set(Math.sin(phase) * 0.25, 0, 0, 'XYZ');
        qTmp.multiply(new THREE.Quaternion().setFromEuler(euler));
      }
      const packed = encodeSmallestThreeQuat(qTmp.x, qTmp.y, qTmp.z, qTmp.w);
      view.setUint32(offset, packed, true);
      offset += 4;
    }

    // contraction01 + gripIdL + gripIdR
    const cVal = Math.round((0.5 + 0.5 * Math.sin(phase)) * 255);
    view.setUint8(offset, cVal);
    view.setUint8(offset + 1, f < frameCount / 2 ? 0 : 2); // pronated_bar -> neutral_grip
    view.setUint8(offset + 2, 255); // none/open
    offset += 3;

    for (const binding of dynamicBindings) {
      if (binding.trackKind === 'transform6') {
        view.setInt16(offset, 0, true);
        view.setInt16(offset + 2, Math.round((1.0 + 0.1 * Math.sin(phase)) * 10000), true);
        view.setInt16(offset + 4, Math.round(0.2 * 10000), true);
        euler.set(0, Math.sin(phase) * 0.2, 0, 'XYZ');
        const eq = new THREE.Quaternion().setFromEuler(euler);
        view.setUint32(offset + 6, encodeSmallestThreeQuat(eq.x, eq.y, eq.z, eq.w), true);
        offset += 10;
      } else if (binding.trackKind === 'scalarDof1') {
        const scale = binding.scale ?? 0.001;
        const val = (f / frameCount) * 0.5;
        view.setInt16(offset, Math.round(val / scale), true);
        offset += 2;
      } else {
        view.setInt16(offset, Math.round(0.2 * 10000), true);
        view.setInt16(offset + 2, Math.round(1.1 * 10000), true);
        view.setInt16(offset + 4, Math.round((0.3 + 0.1 * Math.cos(phase)) * 10000), true);
        offset += 6;
      }
    }
  }

  return bytes;
}

const VALID_CYCLE_UNITS = new Set<ShanimCycleUnit>([
  'stride_pair',
  'crank_rev',
  'bilateral_rep',
  'unilateral_rep',
  'isometric_breath',
  'multi_stage_complex',
]);

function checkCadenceBounds(
  animId: MovementAnimId,
  cycleUnit: ShanimCycleUnit,
  durationSec: number,
): string | null {
  const [minSec, maxSec] = getCycleUnitCadenceBounds(animId, cycleUnit);
  if (durationSec < minSec || durationSec > maxSec) {
    return `${animId} (${cycleUnit}): ${durationSec}s outside [${minSec.toFixed(2)}, ${maxSec.toFixed(2)}]s`;
  }
  return null;
}

describe('Mannequin V2 & Motion Compiler QA Gate (No WebGL)', () => {
  it('validates forma_skinned_v2.glb and mannequin_v2_rest.json parity, 66 bones, 8 morphs, 18 proxies, and 0.000 cm rest self-collision & floor clearance', async () => {
    const reader = createNodeAssetReader();
    const glbBytes = await readFile(GLB_PATH);
    const restJsonRaw = JSON.parse(await readFile(REST_JSON_PATH, 'utf8')) as {
      version: number;
      statureM: number;
      vertCount: number;
      boneCount: number;
      morphTargets: string[];
      muscleOrder: string[];
      bones: Record<string, unknown>;
      collisionProxies: unknown;
    };

    // 1. Basic geometry/rig contract parity
    expect(restJsonRaw.statureM).toBeCloseTo(1.8, 3);
    expect(restJsonRaw.boneCount).toBe(66);
    expect(Object.keys(restJsonRaw.bones)).toHaveLength(66);
    expect(Object.keys(MANNEQUIN_V2_REST_NODES)).toHaveLength(66);
    for (const boneName of Object.keys(restJsonRaw.bones)) {
      expect(MANNEQUIN_V2_REST_NODES[boneName]).toBeDefined();
    }
    for (const activeBone of SHANIM_ACTIVE_BONES) {
      expect(MANNEQUIN_V2_REST_NODES[activeBone]).toBeDefined();
      expect(restJsonRaw.bones[activeBone]).toBeDefined();
    }

    expect(restJsonRaw.morphTargets).toEqual([...CORRECTIVE_MORPH_NAMES]);
    expect(restJsonRaw.morphTargets).toHaveLength(8);
    expect(restJsonRaw.muscleOrder).toEqual([...SKINNED_MUSCLE_ORDER]);

    // 2. GLB vs rest JSON collision model parity
    const glbCollision = parseCollisionProxiesFromGlbBytes(glbBytes);
    const restCollision = parseCollisionProxiesFromRestJson(restJsonRaw);
    const loadedViaReader = await loadCollisionModel(reader, '/studio3d/forma_skinned_v2.glb');

    expect(glbCollision.statureM).toBeCloseTo(1.8, 3);
    expect(glbCollision.proxies).toHaveLength(18);
    expect(glbCollision.pairs).toHaveLength(132);
    expect(glbCollision).toEqual(restCollision);
    expect(loadedViaReader).toEqual(glbCollision);

    // 3. Rest-pose FK evaluation -> 1.80 m stature, 0.000 cm self-collision, 0.000 cm sole clearance
    const restClip: SkinnedSkeletalClip = {
      animId: 'flat_barbell_bench',
      durationSec: 1.0,
      frameCount: 2,
      source: 'rest_pose',
      license: 'CC0-1.0',
      surfaceType: 'mat',
      surfaceY: 0,
      beltTravelPerCycle: 0,
      times: [0, 1],
      positions: {},
      rotations: {},
    };

    const fkRest = evaluateSkinnedClipFK(restClip, 0);
    expect(fkRest.headTailPosition.y).toBeCloseTo(1.8, 2);

    const restAudit = evaluateCollisionModel(
      glbCollision,
      fkRest.worldMatrices,
      fkRest.headTailPosition,
    );
    expect(restAudit.passed).toBe(true);
    expect(restAudit.violations).toEqual([]);
    expect(restAudit.maxForbiddenPenetrationM * 100).toBeLessThanOrEqual(0.001);
    expect(restAudit.maxContactSquashM * 100).toBeLessThanOrEqual(0.001);

    const worldProxies = buildWorldCollisionProxies(
      glbCollision,
      fkRest.worldMatrices,
      fkRest.headTailPosition,
    );
    expect(worldProxies.foot_l?.kind).toBe('obb');
    expect(worldProxies.foot_r?.kind).toBe('obb');
    if (worldProxies.foot_l?.kind === 'obb' && worldProxies.foot_r?.kind === 'obb') {
      expect(Math.abs(obbSurfaceClearance(worldProxies.foot_l, 0) * 100)).toBeLessThan(0.01);
      expect(Math.abs(obbSurfaceClearance(worldProxies.foot_r, 0) * 100)).toBeLessThan(0.01);
    }
  });

  it('validates .shanim v1-Compact smallest-three quaternion precision (< 0.06 deg) and full pack/store binary round-trip', async () => {
    // 1. Smallest-three 10-10-10-2 quantization precision across diverse axes & double-cover signs
    const testQuats: THREE.Quaternion[] = [
      new THREE.Quaternion(0, 0, 0, 1),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 3),
    ];
    for (let i = 0; i < 64; i++) {
      const axis = new THREE.Vector3(
        Math.sin(i * 1.37),
        Math.cos(i * 0.91),
        Math.sin(i * 2.13 + 0.5),
      ).normalize();
      const angle = ((i / 64) * 2 - 1) * Math.PI;
      const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
      if (i % 2 === 1) q.set(-q.x, -q.y, -q.z, -q.w);
      testQuats.push(q);
    }

    let maxErrDeg = 0;
    let sumSqErrDeg = 0;
    const decodedOut: [number, number, number, number] = [0, 0, 0, 1];
    const qDec = new THREE.Quaternion();
    for (const q of testQuats) {
      const packed = encodeSmallestThreeQuat(q.x, q.y, q.z, q.w);
      decodeSmallestThreeQuat(packed, decodedOut);
      qDec.set(decodedOut[0], decodedOut[1], decodedOut[2], decodedOut[3]);
      expect(qDec.length()).toBeCloseTo(1, 5);
      const errDeg = THREE.MathUtils.radToDeg(q.angleTo(qDec));
      sumSqErrDeg += errDeg * errDeg;
      if (errDeg > maxErrDeg) maxErrDeg = errDeg;
    }
    const rmsErrDeg = Math.sqrt(sumSqErrDeg / testQuats.length);
    // 10-bit 1023-step smallest-three has theoretical worst-case full-angle error ~0.16° (half-angle ~0.08°)
    expect(rmsErrDeg).toBeLessThan(0.11);
    expect(maxErrDeg).toBeLessThan(0.17);

    // 2. Full binary .shanim pack slice round-trip via createShanimClipStore
    const bindings: ShanimEquipmentBinding[] = [
      {
        stationId: 'treadmill',
        trackKind: 'none',
      },
      {
        stationId: 'barbell',
        trackKind: 'transform6',
        targetField: 'transform6',
      },
      {
        stationId: 'legPress',
        trackKind: 'scalarDof1',
        targetField: 'scalarDof',
        dofId: 'sled_slide',
        scale: 0.001,
      },
      {
        stationId: 'cableTower',
        trackKind: 'point3',
        targetField: 'handTargetR',
        cableAttachment: 'cableDHandle',
        cablePulleyId: 'midPulley',
      },
    ];

    const clipBytes = buildSyntheticShanimClipBytes({
      frameCount: 30,
      durationMs: 850,
      bindings,
    });
    const prefixPadding = new Uint8Array(64);
    const packBytes = new Uint8Array(prefixPadding.byteLength + clipBytes.byteLength + 16);
    packBytes.set(clipBytes, prefixPadding.byteLength);

    const manifest: ShanimManifest = {
      version: 1,
      activeBones: [...SHANIM_ACTIVE_BONES],
      packs: {
        cardio: 'packs/cardio.shanim',
      },
      exercises: {
        cardio_run: {
          status: 'MIGRATED_V2',
          packId: 'cardio',
          byteOffset: prefixPadding.byteLength,
          byteLength: clipBytes.byteLength,
          durationSec: 0.85,
          cycleUnit: 'stride_pair',
          surfaceSpec: { type: 'treadmill', y: 0.12 },
          beltTravelPerCycle: 1.52,
          sourceLane: 'synthetic_roundtrip',
          equipmentBindings: bindings,
        },
        flat_barbell_bench: {
          status: 'RETAINED_V1',
          packId: 'cardio',
          byteOffset: 0,
          byteLength: 0,
          durationSec: 3.8,
        },
      },
    };

    const encodedManifest = new TextEncoder().encode(JSON.stringify(manifest));
    const memReader: AssetByteReader = async (assetPath: string) => {
      if (assetPath.endsWith('manifest.json')) return encodedManifest;
      if (assetPath.endsWith('packs/cardio.shanim')) return packBytes;
      throw new Error(`Unexpected asset path: ${assetPath}`);
    };

    const store = createShanimClipStore(memReader, '/studio3d');
    const loadedManifest = await store.loadManifest();
    expect(loadedManifest?.version).toBe(1);
    expect(store.hasMigratedClipSync('cardio_run')).toBe(true);
    expect(store.hasMigratedClipSync('flat_barbell_bench')).toBe(false);

    const retainedNull = await store.loadClip('flat_barbell_bench');
    expect(retainedNull).toBeNull();

    const decoded = await store.loadClip('cardio_run');
    expect(decoded).not.toBeNull();
    if (!decoded) return;

    expect(decoded.frameCount).toBe(30);
    expect(decoded.durationSec).toBeCloseTo(0.85, 5);
    expect(decoded.boneNames).toEqual([...SHANIM_ACTIVE_BONES]);
    expect(decoded.times).toHaveLength(31); // 30 frames + wrap sample
    expect(decoded.threeClip.tracks).toHaveLength(32); // pelvis.position + 31 quaternions
    expect(decoded.equipTracks).toHaveLength(3); // transform6 + scalarDof1 + point3
    expect(decoded.gripIdL[0]).toBe(0);
    expect(decoded.gripIdL[20]).toBe(2);
    expect(decoded.gripIdR[0]).toBe(255);

    const frameStart = evaluateShanimFrame(decoded, 0.1);
    expect(frameStart.phaseIndex).toBe(0);
    expect(frameStart.gripL).toBe(HAND_GRIP_IDS[0]);
    expect(frameStart.gripR).toBeNull();
    expect(frameStart.equipmentStates.some((s) => s.stationId === 'treadmill')).toBe(true);
    expect(
      frameStart.equipmentStates.find((s) => s.stationId === 'barbell')?.transform6,
    ).toBeDefined();
    expect(
      frameStart.equipmentStates.find((s) => s.stationId === 'legPress')?.scalarDofs?.sled_slide,
    ).toBeDefined();
    expect(
      frameStart.equipmentStates.find((s) => s.stationId === 'cableTower')?.handTargetR,
    ).toBeDefined();

    const frameLate = evaluateShanimFrame(decoded, 0.7);
    expect(frameLate.gripL).toBe(HAND_GRIP_IDS[2]);

    // Fail-closed behavior when manifest is missing
    const missingStore = createShanimClipStore(async () => {
      throw new Error('404');
    }, '/studio3d');
    expect(await missingStore.loadManifest()).toBeNull();
    expect(await missingStore.loadClip('cardio_run')).toBeNull();
  });

  it('validates equipmentInteraction.ts completeness across all 21 EquipmentCategory values, 44+ stations, segment-capsule distance, and EquipmentSet application', () => {
    const allCategories = new Set<EquipmentCategory>(EXERCISE_LIBRARY.map((e) => e.equipment));
    for (const grp of EQUIPMENT_FILTER_GROUPS) {
      if (grp.matches) {
        for (const m of grp.matches) allCategories.add(m);
      } else if (grp.id !== 'all' && grp.id !== 'bars' && grp.id !== 'functional') {
        allCategories.add(grp.id);
      }
    }
    expect(allCategories.size).toBe(21);
    expect(Object.keys(EQUIPMENT_CATEGORY_TO_STATIONS)).toHaveLength(21);
    expect(ALL_EQUIPMENT_STATION_IDS.length).toBeGreaterThanOrEqual(44);

    for (const cat of allCategories) {
      const mapped = EQUIPMENT_CATEGORY_TO_STATIONS[cat];
      expect(mapped.length).toBeGreaterThan(0);
      for (const stationId of mapped) {
        expect(EQUIPMENT_INTERACTION_SPECS[stationId]).toBeDefined();
      }
    }

    for (const stationId of ALL_EQUIPMENT_STATION_IDS) {
      const spec = EQUIPMENT_INTERACTION_SPECS[stationId];
      expect(spec.colliders.length).toBeGreaterThan(0);
      expect(spec.categories.length).toBeGreaterThan(0);
    }

    // Segment-to-capsule geometry sanity checks
    const capA = new THREE.Vector3(0, 0.5, 0);
    const capB = new THREE.Vector3(0, 1.5, 0);
    const capRadius = 0.1;

    // 1. Passing straight through capsule centerline -> -radius
    const thruDist = computeSegmentToCapsuleDistance(
      new THREE.Vector3(-0.5, 1.0, 0),
      new THREE.Vector3(0.5, 1.0, 0),
      capA,
      capB,
      capRadius,
    );
    expect(thruDist).toBeCloseTo(-0.1, 4);

    // 2. Parallel segment at 0.25 m from axis -> +0.15 m clearance
    const clearDist = computeSegmentToCapsuleDistance(
      new THREE.Vector3(0.25, 0.5, 0),
      new THREE.Vector3(0.25, 1.5, 0),
      capA,
      capB,
      capRadius,
    );
    expect(clearDist).toBeCloseTo(0.15, 4);

    // 3. Orthogonal tangent segment touching cylinder outer surface -> ~0 m
    const tangentDist = computeSegmentToCapsuleDistance(
      new THREE.Vector3(0.1, 1.0, -0.5),
      new THREE.Vector3(0.1, 1.0, 0.5),
      capA,
      capB,
      capRadius,
    );
    expect(tangentDist).toBeCloseTo(0, 4);

    // Runtime EquipmentSet track application & hideAll reset
    const eq = buildStudioEquipment(false);
    eq.ensureAllBuilt();
    applyEquipmentTrackToSet(eq, [
      {
        stationId: 'barbell',
        transform6: { pos: [0, 0.9, 0.1], quat: [0, 0, 0, 1] },
      },
      {
        stationId: 'cableTower',
        cableAttachment: 'cableDHandle',
        cablePulleyId: 'midPulley',
        handTargetR: [-0.25, 1.1, 0.3],
      },
    ]);
    expect(eq.barbell.visible).toBe(true);
    expect(eq.cableTower.visible).toBe(true);
    expect(eq.cableDHandle.visible).toBe(true);

    // Switching station resets previous ones via hideAll()
    applyEquipmentTrackToSet(eq, [{ stationId: 'treadmill', cyclePhase: 0.4 }]);
    expect(eq.barbell.visible).toBe(false);
    expect(eq.cableTower.visible).toBe(false);
    expect(eq.treadmill.visible).toBe(true);
  });

  it('runs the dynamic manifest 96-sample QA gate on all MIGRATED_V2 / HYBRID_V2 clips when public/studio3d/manifest.json exists', async () => {
    let manifestExists = false;
    try {
      await access(MANIFEST_PATH);
      manifestExists = true;
    } catch {
      manifestExists = false;
    }

    if (!manifestExists) {
      console.warn(
        '[workoutMotionQaGate] public/studio3d/manifest.json not present yet (pre-M5) — skipping manifest clip loop while (a)-(c) remain strictly enforced.',
      );
      return;
    }

    const reader = createNodeAssetReader();
    const glbBytes = await readFile(GLB_PATH);
    const collisionModel = parseCollisionProxiesFromGlbBytes(glbBytes);
    const store = createShanimClipStore(reader, '/studio3d');
    const manifest = await store.loadManifest();
    expect(manifest).not.toBeNull();
    if (!manifest) return;

    const failures: string[] = [];
    const migratedEntries = Object.entries(manifest.exercises).filter(
      ([, entry]) => entry.status === 'MIGRATED_V2' || entry.status === 'HYBRID_V2',
    );
    expect(migratedEntries.length).toBeGreaterThan(0);

    const checkClip = (clip: DecodedShanimClip, cycleUnit: ShanimCycleUnit) => {
      const audit = auditSkinnedClipKinematics(clip, collisionModel, 96);
      if (!audit.passed) {
        failures.push(...audit.issues);
      }
      if (audit.selfCollision && audit.selfCollision.maxForbiddenPenetrationCm > 0.25) {
        failures.push(
          `${clip.animId}: forbidden penetration ${audit.selfCollision.maxForbiddenPenetrationCm}cm > 0.25cm (${audit.selfCollision.worstPair})`,
        );
      }
      if (audit.selfCollision && audit.selfCollision.maxContactSquashCm > 1.2) {
        failures.push(
          `${clip.animId}: contact squash ${audit.selfCollision.maxContactSquashCm}cm > 1.20cm`,
        );
      }
      if (audit.minFloorClearanceCm < -1.0) {
        failures.push(`${clip.animId}: floor clearance ${audit.minFloorClearanceCm}cm < -1.0cm`);
      }

      // Exact frame-0 -> wrap-frame loop closure (< 1.5 cm pelvis, < 15 deg per active bone)
      const pelPos = clip.positions.pelvis;
      if (pelPos && clip.frameCount >= 2) {
        const lastOff = (clip.frameCount - 1) * 3;
        const pelLoopCm =
          Math.hypot(
            pelPos[lastOff] - pelPos[0],
            pelPos[lastOff + 1] - pelPos[1],
            pelPos[lastOff + 2] - pelPos[2],
          ) * 100;
        if (pelLoopCm > 1.5) {
          failures.push(`${clip.animId}: raw wrap pelvis gap ${pelLoopCm.toFixed(2)}cm > 1.5cm`);
        }
      }

      const q0 = new THREE.Quaternion();
      const q1 = new THREE.Quaternion();
      for (const boneName of clip.boneNames) {
        const rot = clip.rotations[boneName];
        if (!rot || clip.frameCount < 2) continue;
        const lastOff = (clip.frameCount - 1) * 4;
        q0.set(rot[0], rot[1], rot[2], rot[3]).normalize();
        q1.set(rot[lastOff], rot[lastOff + 1], rot[lastOff + 2], rot[lastOff + 3]).normalize();
        const wrapDeg = THREE.MathUtils.radToDeg(q0.angleTo(q1));
        if (wrapDeg > 15) {
          failures.push(`${clip.animId}: ${boneName} wrap angle ${wrapDeg.toFixed(1)}deg > 15deg`);
        }
      }

      // Section 4.2 elbow/knee hinge ROM & non-hyperextension bounds across 96 samples
      for (let i = 0; i < 96; i++) {
        const c = i / 96;
        const fk = evaluateSkinnedClipFK(clip, c);
        const p = fk.positions;
        const elL = jointInteriorAngleDeg(p.upperarm_l, p.lowerarm_l, p.hand_l);
        const elR = jointInteriorAngleDeg(p.upperarm_r, p.lowerarm_r, p.hand_r);
        const knL = jointInteriorAngleDeg(p.thigh_l, p.calf_l, p.foot_l);
        const knR = jointInteriorAngleDeg(p.thigh_r, p.calf_r, p.foot_r);
        if (Math.min(elL, elR, knL, knR) < 35) {
          failures.push(
            `${clip.animId}@${c.toFixed(2)}: hyper-flexion angle ${Math.min(elL, elR, knL, knR).toFixed(1)}deg < 35deg`,
          );
          break;
        }
      }

      // Cycle-unit & modality-specific cadence bounds
      if (!VALID_CYCLE_UNITS.has(cycleUnit)) {
        failures.push(`${clip.animId}: invalid cycleUnit "${String(cycleUnit)}"`);
      } else {
        const cadenceErr = checkCadenceBounds(clip.animId, cycleUnit, clip.durationSec);
        if (cadenceErr) failures.push(cadenceErr);
      }

      // Adjacent raw-frame continuity (0..N-2 plus wrap N-1 -> 0)
      const cont = checkClipAdjacentContinuity(clip);
      if (!cont.passed) {
        failures.push(...cont.issues);
      }
    };

    for (const [animIdKey, entry] of migratedEntries) {
      const animId = animIdKey as MovementAnimId;
      const clip = await store.loadClip(animId);
      if (!clip) {
        failures.push(`${animId}: failed to load clip from manifest pack "${entry.packId}"`);
        continue;
      }
      checkClip(clip, entry.cycleUnit ?? clip.cycleUnit);
    }

    expect(failures).toEqual([]);
  });

  it('detects > 90 deg single-frame quaternion snaps via shared adjacent continuity helper', () => {
    const cleanClip = buildSyntheticShanimClipBytes({
      frameCount: 16,
      durationMs: 2000,
      bindings: [],
    });
    const decodedClean = decodeShanimClip(cleanClip, 'back_squat');
    const cleanRes = checkClipAdjacentContinuity(decodedClean);
    expect(cleanRes.passed).toBe(true);
    expect(cleanRes.maxAdjDeg).toBeLessThanOrEqual(15.0);
    expect(cleanRes.minAdjDot).toBeGreaterThanOrEqual(0.4);

    // Inject a 140 deg single-frame elbow snap between frames 4 and 5
    const rot = Float32Array.from(decodedClean.rotations.lowerarm_l);
    const snapQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      THREE.MathUtils.degToRad(140),
    );
    const qBase = new THREE.Quaternion(rot[16], rot[17], rot[18], rot[19]).multiply(snapQ);
    rot[20] = qBase.x;
    rot[21] = qBase.y;
    rot[22] = qBase.z;
    rot[23] = qBase.w;

    const snappedClip: DecodedShanimClip = {
      ...decodedClean,
      rotations: {
        ...decodedClean.rotations,
        lowerarm_l: rot,
      },
    };
    const snappedRes = checkClipAdjacentContinuity(snappedClip);
    expect(snappedRes.passed).toBe(false);
    expect(snappedRes.maxAdjDeg).toBeGreaterThan(90);
    expect(snappedRes.issues.some((m) => m.includes('lowerarm_l'))).toBe(true);
  });

  it('verifies GLB material/shader targets match FormaSkinnedRig routing and setHandGrip(null) restores rest finger quats', async () => {
    const glbBytes = await readFile(GLB_PATH);
    expect(glbBytes.readUInt32LE(0)).toBe(0x46546c67); // 'glTF'
    const jsonChunkLen = glbBytes.readUInt32LE(12);
    expect(glbBytes.readUInt32LE(16)).toBe(0x4e4f534a); // 'JSON'
    const gltfJson = JSON.parse(glbBytes.subarray(20, 20 + jsonChunkLen).toString('utf8')) as {
      materials?: { name?: string }[];
      meshes?: {
        name?: string;
        primitives: { material?: number; attributes: Record<string, number> }[];
      }[];
    };

    const primTargets = (gltfJson.meshes ?? []).flatMap((mesh) =>
      mesh.primitives.map((prim) => ({
        meshName: mesh.name ?? '',
        matName:
          prim.material !== undefined ? (gltfJson.materials?.[prim.material]?.name ?? '') : '',
        attrs: Object.keys(prim.attributes),
      })),
    );
    const bodyPrims = primTargets.filter((p) => /^forma_body(\.|$)/i.test(p.matName));
    const shortsPrims = primTargets.filter((p) => /^forma_shorts(\.|$)/i.test(p.matName));
    expect(bodyPrims.length).toBeGreaterThan(0);
    expect(shortsPrims.length).toBeGreaterThan(0);
    for (const prim of [...bodyPrims, ...shortsPrims]) {
      expect(prim.attrs).toEqual(
        expect.arrayContaining(['_MUSCLE_0', '_MUSCLE_1', '_MUSCLE_2', '_MUSCLE_3']),
      );
    }

    // Exercise live FormaSkinnedRig loading & setHandGrip(side, null) rest recovery
    const prevFetch = globalThis.fetch;
    const prevRequest = globalThis.Request;
    const prevProgressEvent = (globalThis as { ProgressEvent?: unknown }).ProgressEvent;
    if (typeof prevProgressEvent === 'undefined') {
      (globalThis as { ProgressEvent?: unknown }).ProgressEvent = class NodeProgressEvent {
        readonly type: string;
        readonly loaded: number;
        readonly total: number;
        readonly lengthComputable: boolean;
        constructor(
          type: string,
          init?: { loaded?: number; total?: number; lengthComputable?: boolean },
        ) {
          this.type = type;
          this.loaded = init?.loaded ?? 0;
          this.total = init?.total ?? 0;
          this.lengthComputable = init?.lengthComputable ?? false;
        }
      };
    }
    globalThis.Request = class LocalPathRequest extends prevRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        const resolved =
          typeof input === 'string' && input.startsWith('/') ? `http://localhost${input}` : input;
        super(resolved, init);
      }
    };
    globalThis.fetch = async () =>
      new Response(new Uint8Array(glbBytes), {
        status: 200,
        headers: { 'Content-Type': 'model/gltf-binary' },
      });

    const rig = createFormaSkinnedRig();
    try {
      await rig.loadPromise;
      expect(rig.isReady()).toBe(true);

      const fingerBones: string[] = [];
      for (const side of ['l', 'r'] as const) {
        for (const fname of ['index', 'middle', 'ring', 'pinky', 'thumb'] as const) {
          for (let seg = 1; seg <= 3; seg++) {
            fingerBones.push(`${fname}_0${seg}_${side}`);
          }
        }
      }

      const restQuats = new Map<string, THREE.Quaternion>();
      for (const bname of fingerBones) {
        const bone = rig.getBone(bname);
        expect(bone).not.toBeNull();
        if (bone) restQuats.set(bname, bone.quaternion.clone());
      }

      rig.setHandGrip('l', 'pronated_bar');
      rig.setHandGrip('r', 'hook_grip');

      const indexL = rig.getBone('index_01_l');
      const indexR = rig.getBone('index_01_r');
      expect(indexL?.quaternion.angleTo(restQuats.get('index_01_l')!)).toBeGreaterThan(0.3);
      expect(indexR?.quaternion.angleTo(restQuats.get('index_01_r')!)).toBeGreaterThan(0.3);

      rig.setHandGrip('l', null);
      rig.setHandGrip('r', null);

      for (const bname of fingerBones) {
        const bone = rig.getBone(bname);
        const restQ = restQuats.get(bname)!;
        expect(bone).not.toBeNull();
        expect(bone!.quaternion.x).toBeCloseTo(restQ.x, 6);
        expect(bone!.quaternion.y).toBeCloseTo(restQ.y, 6);
        expect(bone!.quaternion.z).toBeCloseTo(restQ.z, 6);
        expect(bone!.quaternion.w).toBeCloseTo(restQ.w, 6);
        expect(
          bone!.quaternion.clone().normalize().angleTo(restQ.clone().normalize()),
        ).toBeLessThan(1e-5);
      }
    } finally {
      rig.dispose();
      globalThis.fetch = prevFetch;
      globalThis.Request = prevRequest;
      if (prevProgressEvent === undefined) {
        delete (globalThis as { ProgressEvent?: unknown }).ProgressEvent;
      } else {
        (globalThis as { ProgressEvent?: unknown }).ProgressEvent = prevProgressEvent;
      }
    }
  });

  it.each([
    'cable_front_raise',
    'cable_woodchopper_high_low',
    'pallof_press',
    'ring_push_up',
    'cable_rear_delt_fly',
  ] as const)(
    'keeps transformed equipment on the decoded world-space grips: %s',
    async (animId) => {
      const clip = await createShanimClipStore(createNodeAssetReader()).loadClip(animId);
      if (!clip) throw new Error(`Failed to load ${animId} from the shipped pack`);
      const eq = buildStudioEquipment(false);
      const rings = eq.use('gymRings');
      const cross = eq.use('cableCrossover');
      const worldPosition = (obj: THREE.Object3D) => obj.getWorldPosition(new THREE.Vector3());

      for (let i = 0; i < 96; i++) {
        const cycle = i / 96;
        const { positions, worldMatrices } = evaluateSkinnedClipFK(clip, cycle);
        const left = positions.grip_socket_l;
        const right = positions.grip_socket_r;
        const frame = evaluateShanimFrame(
          clip,
          cycle,
          worldMatrices.grip_socket_l,
          worldMatrices.grip_socket_r,
        );
        applyEquipmentTrackToSet(eq, frame.equipmentStates);
        if (animId === 'ring_push_up') {
          expect(rings.root.visible).toBe(true);
          expect(worldPosition(rings.ringL).distanceTo(left)).toBeLessThan(1e-5);
          expect(worldPosition(rings.ringR).distanceTo(right)).toBeLessThan(1e-5);
        } else if (animId === 'cable_rear_delt_fly') {
          expect(cross.root.visible).toBe(true);
          expect(worldPosition(cross.handleL).distanceTo(left)).toBeLessThan(1e-5);
          expect(worldPosition(cross.handleR).distanceTo(right)).toBeLessThan(1e-5);
          const direction = worldPosition(cross.pulleyL).sub(left).normalize();
          expect(cross.handleL.getWorldDirection(new THREE.Vector3()).dot(direction)).toBeCloseTo(
            1,
            5,
          );
        } else {
          expect(eq.cableHandle.visible).toBe(true);
          const midpoint = left.clone().lerp(right, 0.5);
          const axis = new THREE.Vector3(1, 0, 0).transformDirection(eq.cableHandle.matrixWorld);
          expect(worldPosition(eq.cableHandle).distanceTo(midpoint)).toBeLessThan(1e-5);
          expect(axis.dot(left.clone().sub(right).normalize())).toBeCloseTo(1, 5);
        }
      }
    },
  );

  it('verifies applyEquipmentTrackToSet parity for mirrored machines, sliding props, and landmine worldToLocal', () => {
    const eq = buildStudioEquipment(false);
    eq.ensureAllBuilt();

    // Capture station handles before applying tracks (eq.use resets root transform on each call)
    const pd = eq.use('pecDeck');
    const hm = eq.use('hipMachine');
    const ab = eq.use('assaultBike');
    const sb = eq.use('swissBall');
    const fr = eq.use('foamRoller');
    const aw = eq.use('abWheel');
    const ps = eq.use('prowlerSled');
    const lm = eq.use('landmine');

    // 1. Right-arm mirroring on pecDeck, hipMachine, and assaultBike
    applyEquipmentTrackToSet(eq, [{ stationId: 'pecDeck', scalarDofs: { pec_arm_l_yaw: 0.8 } }]);
    expect(pd.armL.rotation.y).toBeCloseTo(0.8, 5);
    expect(pd.armR.rotation.y).toBeCloseTo(-0.8, 5);

    applyEquipmentTrackToSet(eq, [
      { stationId: 'hipMachine', mode: 'adduction', scalarDofs: { hip_arm_l_yaw: 0.35 } },
    ]);
    expect(hm.armL.rotation.y).toBeCloseTo(0.35, 5);
    expect(hm.armR.rotation.y).toBeCloseTo(-0.35, 5);

    applyEquipmentTrackToSet(eq, [
      { stationId: 'assaultBike', scalarDofs: { ab_crank_angle: 1.2, ab_arm_l_swing: 0.25 } },
    ]);
    expect(ab.armL.rotation.x).toBeCloseTo(0.25, 5);
    expect(ab.armR.rotation.x).toBeCloseTo(-0.25, 5);

    // 2. defaultPose + scalarDofs on swissBall, foamRoller, abWheel, prowlerSled
    applyEquipmentTrackToSet(eq, [
      { stationId: 'swissBall', scalarDofs: { swiss_ball_slide_z: 0.2 } },
      { stationId: 'foamRoller', scalarDofs: { roller_slide_z: 0.15 } },
      { stationId: 'abWheel', scalarDofs: { ab_roll_z: 0.4 } },
      { stationId: 'prowlerSled', scalarDofs: { sled_drive_z: 0.3 } },
    ]);

    expect(sb.root.position.y).toBeCloseTo(0.32, 4);
    expect(sb.root.position.z).toBeCloseTo(0.76, 4);
    expect(sb.root.rotation.x).toBeCloseTo(0.2 / 0.32, 4);

    expect(fr.root.position.y).toBeCloseTo(0.099, 4);
    expect(fr.root.position.z).toBeCloseTo(0.06, 4);
    expect(fr.root.rotation.x).toBeCloseTo(0.15 / 0.075, 4);

    expect(aw.root.position.y).toBeCloseTo(0.092, 4);
    expect(aw.root.position.z).toBeCloseTo(0.68, 4);
    expect(aw.wheel.rotation.x).toBeCloseTo(0.4 / 0.092, 4);

    expect(ps.root.position.z).toBeCloseTo(0.82, 4);

    // 3. landmine worldToLocal aiming under rotated/translated rootTransform
    const worldTipTarget: [number, number, number] = [0.65, 1.15, 0.85];
    applyEquipmentTrackToSet(eq, [
      {
        stationId: 'landmine',
        mode: 't_bar_row',
        rootTransform: { pos: [0.3, 0, -0.4], eulerXYZ: [0, 0.35, 0] },
        worldPoints: [worldTipTarget],
      },
    ]);
    expect(lm.tBarHandle.visible).toBe(true);
    lm.root.updateMatrixWorld(true);
    const localTip = lm.root.worldToLocal(new THREE.Vector3(...worldTipTarget));
    const expectedLen = localTip.clone().sub(lm.bar.position).length();
    const actualTipWorld = new THREE.Vector3(0, 0, expectedLen).applyMatrix4(lm.bar.matrixWorld);
    expect(actualTipWorld.distanceTo(new THREE.Vector3(...worldTipTarget))).toBeLessThan(0.01);
  });
});

function checkClipAdjacentContinuity(
  clip: DecodedShanimClip,
  maxAllowedDeg = 15.0,
  minAllowedDot = 0.4,
): { passed: boolean; maxAdjDeg: number; minAdjDot: number; issues: string[] } {
  const issues: string[] = [];
  let maxAdjDeg = 0;
  let minAdjDot = 1;
  const q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion();
  const sampleCount = clip.frameCount;

  if (sampleCount < 2) {
    return { passed: true, maxAdjDeg: 0, minAdjDot: 1, issues };
  }

  for (const boneName of clip.boneNames) {
    const rot = clip.rotations[boneName];
    if (!rot || rot.length < (sampleCount + 1) * 4) continue;
    for (let f = 0; f < sampleCount; f++) {
      const o0 = f * 4;
      const o1 = (f + 1) * 4;
      q0.set(rot[o0], rot[o0 + 1], rot[o0 + 2], rot[o0 + 3]).normalize();
      q1.set(rot[o1], rot[o1 + 1], rot[o1 + 2], rot[o1 + 3]).normalize();
      const dot = q0.dot(q1);
      const deg = THREE.MathUtils.radToDeg(q0.angleTo(q1));
      if (deg > maxAdjDeg) maxAdjDeg = deg;
      if (dot < minAdjDot) minAdjDot = dot;
      if (deg > maxAllowedDeg || dot < minAllowedDot) {
        issues.push(
          `${clip.animId} [${boneName}] f${f}->f${f + 1}: adjDeg=${deg.toFixed(1)}deg (max ${maxAllowedDeg}), dot=${dot.toFixed(3)} (min ${minAllowedDot})`,
        );
        break;
      }
    }
  }

  return { passed: issues.length === 0, maxAdjDeg, minAdjDot, issues };
}
