import * as THREE from 'three';
import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import type { AssetByteReader } from '@/reboot/workout/studio3d/collisionModel';
import { HAND_GRIP_IDS, type HandGripId } from '@/reboot/workout/studio3d/FormaSkinnedRig';
import type { EquipmentTrackFrameState } from '@/reboot/workout/studio3d/equipmentInteraction';
import {
  SHANIM_ACTIVE_BONES,
  type DecodedShanimClip,
  type EvaluatedShanimFrame,
  type ShanimActiveBoneName,
  type ShanimDecodedEquipTrack,
  type ShanimEquipmentBinding,
  type ShanimManifest,
  type ShanimManifestExerciseEntry,
} from '@/reboot/workout/studio3d/skinnedClips/types';

export const SHANIM_HEADER_BYTES = 32;
export const SHANIM_VERSION = 1;
export const SHANIM_FLAG_HAS_ROOT_TRANSLATION = 1 << 0;
export const SHANIM_FLAG_LOOP_CLOSED = 1 << 1;
export const SHANIM_FLAG_IS_TREADMILL = 1 << 2;

const SHANIM_MAGIC_0 = 0x53; // 'S'
const SHANIM_MAGIC_1 = 0x48; // 'H'
const SHANIM_MAGIC_2 = 0x41; // 'A'
const SHANIM_MAGIC_3 = 0x4e; // 'N'

const DEFAULT_STUDIO3D_BASE = '/studio3d';
const MAX_CACHED_PACKS = 8;
const MAX_CACHED_CLIPS = 64;

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function wrap01(v: number): number {
  const w = v % 1;
  return w < 0 ? w + 1 : w;
}

/**
 * Encodes a unit quaternion `(x, y, z, w)` into a 32-bit `10-10-10-2` smallest-three integer.
 * Exposed for round-trip unit tests and deterministic tooling verification.
 */
export function encodeSmallestThreeQuat(x: number, y: number, z: number, w: number): number {
  const len = Math.hypot(x, y, z, w);
  let q0 = len > 1e-8 ? x / len : 0;
  let q1 = len > 1e-8 ? y / len : 0;
  let q2 = len > 1e-8 ? z / len : 0;
  let q3 = len > 1e-8 ? w / len : 1;

  const comps = [q0, q1, q2, q3];
  let largestIdx = 0;
  let largestAbs = Math.abs(comps[0]);
  for (let i = 1; i < 4; i++) {
    const a = Math.abs(comps[i]);
    if (a > largestAbs) {
      largestAbs = a;
      largestIdx = i;
    }
  }
  if (comps[largestIdx] < 0) {
    q0 = -q0;
    q1 = -q1;
    q2 = -q2;
    q3 = -q3;
  }

  const normalized = [q0, q1, q2, q3];
  const packedComps: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (i === largestIdx) continue;
    const scaled = (normalized[i] * Math.SQRT2 * 0.5 + 0.5) * 1023;
    const clamped = Math.max(0, Math.min(1023, Math.round(scaled)));
    packedComps.push(clamped);
  }

  return (
    (((largestIdx & 0x3) << 30) |
      ((packedComps[0] & 0x3ff) << 20) |
      ((packedComps[1] & 0x3ff) << 10) |
      (packedComps[2] & 0x3ff)) >>>
    0
  );
}

/**
 * Decodes a 32-bit `10-10-10-2` smallest-three quaternion into `[x, y, z, w]`.
 */
export function decodeSmallestThreeQuat(
  packed: number,
  out: [number, number, number, number] = [0, 0, 0, 1],
): [number, number, number, number] {
  const largestIdx = (packed >>> 30) & 0x3;
  const c0 = (packed >>> 20) & 0x3ff;
  const c1 = (packed >>> 10) & 0x3ff;
  const c2 = packed & 0x3ff;

  const v0 = ((c0 / 1023) * 2 - 1) * Math.SQRT1_2;
  const v1 = ((c1 / 1023) * 2 - 1) * Math.SQRT1_2;
  const v2 = ((c2 / 1023) * 2 - 1) * Math.SQRT1_2;
  const largest = Math.sqrt(Math.max(0, 1 - v0 * v0 - v1 * v1 - v2 * v2));

  const vals = [v0, v1, v2];
  let vi = 0;
  for (let i = 0; i < 4; i++) {
    out[i] = i === largestIdx ? largest : vals[vi++];
  }

  const invLen = 1 / (Math.hypot(out[0], out[1], out[2], out[3]) || 1);
  out[0] *= invLen;
  out[1] *= invLen;
  out[2] *= invLen;
  out[3] *= invLen;
  return out;
}

function resolveBoneNames(boneCount: number, boneMask: number): ShanimActiveBoneName[] {
  if (boneCount > SHANIM_ACTIVE_BONES.length) {
    throw new Error(`Invalid .shanim boneCount ${boneCount} (max ${SHANIM_ACTIVE_BONES.length})`);
  }
  if (boneMask === 0 || boneCount === SHANIM_ACTIVE_BONES.length) {
    return SHANIM_ACTIVE_BONES.slice(0, boneCount);
  }
  const selected: ShanimActiveBoneName[] = [];
  for (let i = 0; i < SHANIM_ACTIVE_BONES.length; i++) {
    if (((boneMask >>> i) & 1) !== 0) {
      selected.push(SHANIM_ACTIVE_BONES[i]);
    }
  }
  if (selected.length !== boneCount) {
    return SHANIM_ACTIVE_BONES.slice(0, boneCount);
  }
  return selected;
}

function equipTrackByteSize(kind: ShanimEquipmentBinding['trackKind']): number {
  switch (kind) {
    case 'transform6':
      return 10; // 3 * int16 (6B) + uint32 quat (4B)
    case 'scalarDof1':
      return 2; // 1 * int16
    case 'point3':
      return 6; // 3 * int16
    case 'none':
    default:
      return 0;
  }
}

/**
 * Pure TypeScript `DataView` decoder for `.shanim` v1-Compact binary clips.
 * Appends a closing wrap sample at `t = durationSec` matching frame `0` (shortest-arc checked)
 * so `THREE.AnimationMixer` loops seamlessly across `[0, durationSec]`.
 */
export function decodeShanimClip(
  rawBytes: ArrayBuffer | Uint8Array,
  animId: MovementAnimId,
  manifestEntry?: ShanimManifestExerciseEntry,
): DecodedShanimClip {
  const bytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
  if (bytes.byteLength < SHANIM_HEADER_BYTES) {
    throw new Error(`Invalid .shanim clip "${animId}": buffer smaller than 32-byte header`);
  }

  if (
    bytes[0] !== SHANIM_MAGIC_0 ||
    bytes[1] !== SHANIM_MAGIC_1 ||
    bytes[2] !== SHANIM_MAGIC_2 ||
    bytes[3] !== SHANIM_MAGIC_3
  ) {
    throw new Error(`Invalid .shanim clip "${animId}": bad magic header`);
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint16(4, true);
  if (version !== SHANIM_VERSION) {
    throw new Error(`Unsupported .shanim version ${version} on "${animId}"`);
  }

  const flags = view.getUint16(6, true);
  const frameCount = view.getUint16(8, true);
  const durationMs = view.getUint16(10, true);
  const boneCount = view.getUint8(12);
  const equipTrackCount = view.getUint8(13);

  if (frameCount < 1) {
    throw new Error(`Invalid .shanim clip "${animId}": frameCount must be >= 1`);
  }

  const phaseBounds: [number, number, number, number] = [
    view.getUint8(14) / 255,
    view.getUint8(15) / 255,
    view.getUint8(16) / 255,
    view.getUint8(17) / 255,
  ];
  const phaseScrub: [number, number, number, number] = [
    view.getUint8(18) / 255,
    view.getUint8(19) / 255,
    view.getUint8(20) / 255,
    view.getUint8(21) / 255,
  ];
  const boneMask = view.getUint32(22, true);

  const boneNames = resolveBoneNames(boneCount, boneMask);
  const equipmentBindings = manifestEntry?.equipmentBindings ?? [];
  const dynamicBindings = equipmentBindings.filter((b) => b.trackKind !== 'none');

  if (equipTrackCount > 0 && dynamicBindings.length !== equipTrackCount) {
    throw new Error(
      `.shanim clip "${animId}" equipTrackCount (${equipTrackCount}) does not match manifest dynamic bindings (${dynamicBindings.length})`,
    );
  }

  let equipStrideBytes = 0;
  for (const b of dynamicBindings) {
    equipStrideBytes += equipTrackByteSize(b.trackKind);
  }

  const frameStride = 6 + boneCount * 4 + 1 + 2 + equipStrideBytes;
  const expectedSize = SHANIM_HEADER_BYTES + frameCount * frameStride;
  if (bytes.byteLength < expectedSize) {
    throw new Error(
      `.shanim clip "${animId}" truncated: expected ${expectedSize} bytes, got ${bytes.byteLength}`,
    );
  }

  const durationSec = manifestEntry?.durationSec ?? Math.max(0.05, durationMs / 1000);
  const keyCount = frameCount + 1;
  const times = new Float32Array(keyCount);
  for (let i = 0; i <= frameCount; i++) {
    times[i] = (i / frameCount) * durationSec;
  }

  const pelvisPositions = new Float32Array(keyCount * 3);
  const boneQuats = boneNames.map(() => new Float32Array(keyCount * 4));
  const contraction01 = new Uint8Array(frameCount);
  const gripIdL = new Uint8Array(frameCount);
  const gripIdR = new Uint8Array(frameCount);

  const equipTracks: ShanimDecodedEquipTrack[] = dynamicBindings.map((binding) => {
    if (binding.trackKind === 'transform6') {
      return {
        kind: 'transform6',
        binding,
        positions: new Float32Array(frameCount * 3),
        quaternions: new Float32Array(frameCount * 4),
      };
    }
    if (binding.trackKind === 'scalarDof1') {
      return {
        kind: 'scalarDof1',
        binding,
        values: new Float32Array(frameCount),
      };
    }
    return {
      kind: 'point3',
      binding,
      points: new Float32Array(frameCount * 3),
    };
  });

  const qTmp: [number, number, number, number] = [0, 0, 0, 1];
  let offset = SHANIM_HEADER_BYTES;

  for (let f = 0; f < frameCount; f++) {
    const pOff = f * 3;
    pelvisPositions[pOff] = view.getInt16(offset, true) * 0.0001;
    pelvisPositions[pOff + 1] = view.getInt16(offset + 2, true) * 0.0001;
    pelvisPositions[pOff + 2] = view.getInt16(offset + 4, true) * 0.0001;
    offset += 6;

    const qOff = f * 4;
    for (let b = 0; b < boneCount; b++) {
      const packed = view.getUint32(offset, true);
      offset += 4;
      decodeSmallestThreeQuat(packed, qTmp);
      const arr = boneQuats[b];
      if (f > 0) {
        const prevOff = (f - 1) * 4;
        const dot =
          arr[prevOff] * qTmp[0] +
          arr[prevOff + 1] * qTmp[1] +
          arr[prevOff + 2] * qTmp[2] +
          arr[prevOff + 3] * qTmp[3];
        if (dot < 0) {
          qTmp[0] = -qTmp[0];
          qTmp[1] = -qTmp[1];
          qTmp[2] = -qTmp[2];
          qTmp[3] = -qTmp[3];
        }
      }
      arr[qOff] = qTmp[0];
      arr[qOff + 1] = qTmp[1];
      arr[qOff + 2] = qTmp[2];
      arr[qOff + 3] = qTmp[3];
    }

    contraction01[f] = view.getUint8(offset);
    gripIdL[f] = view.getUint8(offset + 1);
    gripIdR[f] = view.getUint8(offset + 2);
    offset += 3;

    for (const track of equipTracks) {
      if (track.kind === 'transform6') {
        const epOff = f * 3;
        track.positions[epOff] = view.getInt16(offset, true) * 0.0001;
        track.positions[epOff + 1] = view.getInt16(offset + 2, true) * 0.0001;
        track.positions[epOff + 2] = view.getInt16(offset + 4, true) * 0.0001;
        const packed = view.getUint32(offset + 6, true);
        offset += 10;
        decodeSmallestThreeQuat(packed, qTmp);
        const eqOff = f * 4;
        if (f > 0) {
          const prevOff = (f - 1) * 4;
          const dot =
            track.quaternions[prevOff] * qTmp[0] +
            track.quaternions[prevOff + 1] * qTmp[1] +
            track.quaternions[prevOff + 2] * qTmp[2] +
            track.quaternions[prevOff + 3] * qTmp[3];
          if (dot < 0) {
            qTmp[0] = -qTmp[0];
            qTmp[1] = -qTmp[1];
            qTmp[2] = -qTmp[2];
            qTmp[3] = -qTmp[3];
          }
        }
        track.quaternions[eqOff] = qTmp[0];
        track.quaternions[eqOff + 1] = qTmp[1];
        track.quaternions[eqOff + 2] = qTmp[2];
        track.quaternions[eqOff + 3] = qTmp[3];
      } else if (track.kind === 'scalarDof1') {
        const scale = track.binding.scale ?? 0.001;
        track.values[f] = view.getInt16(offset, true) * scale;
        offset += 2;
      } else {
        const ptOff = f * 3;
        track.points[ptOff] = view.getInt16(offset, true) * 0.0001;
        track.points[ptOff + 1] = view.getInt16(offset + 2, true) * 0.0001;
        track.points[ptOff + 2] = view.getInt16(offset + 4, true) * 0.0001;
        offset += 6;
      }
    }
  }

  // Append wrap frame `frameCount` at `t = durationSec` duplicating frame 0 (shortest-arc checked)
  const wrapPosOff = frameCount * 3;
  pelvisPositions[wrapPosOff] = pelvisPositions[0];
  pelvisPositions[wrapPosOff + 1] = pelvisPositions[1];
  pelvisPositions[wrapPosOff + 2] = pelvisPositions[2];

  const wrapQOff = frameCount * 4;
  const lastQOff = (frameCount - 1) * 4;
  for (let b = 0; b < boneCount; b++) {
    const arr = boneQuats[b];
    const dot =
      arr[lastQOff] * arr[0] +
      arr[lastQOff + 1] * arr[1] +
      arr[lastQOff + 2] * arr[2] +
      arr[lastQOff + 3] * arr[3];
    const sign = dot < 0 ? -1 : 1;
    arr[wrapQOff] = arr[0] * sign;
    arr[wrapQOff + 1] = arr[1] * sign;
    arr[wrapQOff + 2] = arr[2] * sign;
    arr[wrapQOff + 3] = arr[3] * sign;
  }

  const positions: Record<string, Float32Array> = { pelvis: pelvisPositions };
  const rotations: Record<string, Float32Array> = {};
  const tracks: THREE.KeyframeTrack[] = [
    new THREE.VectorKeyframeTrack('pelvis.position', times, pelvisPositions),
  ];

  for (let b = 0; b < boneCount; b++) {
    const bName = boneNames[b];
    const qArr = boneQuats[b];
    rotations[bName] = qArr;
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bName}.quaternion`, times, qArr));
  }

  const threeClip = new THREE.AnimationClip(animId, durationSec, tracks);
  const surfaceType =
    manifestEntry?.surfaceSpec?.type ??
    ((flags & SHANIM_FLAG_IS_TREADMILL) !== 0 ? 'treadmill' : 'mat');
  const surfaceY = manifestEntry?.surfaceSpec?.y ?? 0;

  return {
    animId,
    version,
    flags,
    durationSec,
    frameCount,
    source: manifestEntry?.sourceLane ?? 'shanim_v1_compact',
    license: 'Apache-2.0 / CC0-1.0',
    surfaceType,
    surfaceY,
    beltTravelPerCycle: manifestEntry?.beltTravelPerCycle ?? 0,
    cycleUnit: manifestEntry?.cycleUnit ?? 'bilateral_rep',
    boneNames,
    phaseBounds,
    phaseScrub,
    contraction01,
    gripIdL,
    gripIdR,
    equipmentBindings,
    equipTracks,
    times: Array.from(times),
    positions,
    rotations,
    threeClip,
  };
}

function gripIdToName(id: number): HandGripId | null {
  if (id === 255 || id >= HAND_GRIP_IDS.length) return null;
  return HAND_GRIP_IDS[id] ?? null;
}

function buildBaseEquipmentState(binding: ShanimEquipmentBinding): EquipmentTrackFrameState {
  const state: EquipmentTrackFrameState = {
    stationId: binding.stationId,
  };
  if (binding.mode !== undefined) state.mode = binding.mode;
  if (binding.rootTransform !== undefined) state.rootTransform = binding.rootTransform;
  if (binding.cableAttachment !== undefined) state.cableAttachment = binding.cableAttachment;
  if (binding.cablePulleyId !== undefined) state.cablePulleyId = binding.cablePulleyId;
  if (binding.showLapPad !== undefined) state.showLapPad = binding.showLapPad;
  if (binding.showSafetyPins !== undefined) state.showSafetyPins = binding.showSafetyPins;
  if (binding.showPlates !== undefined) state.showPlates = binding.showPlates;
  if (binding.showLatThighPad !== undefined) state.showLatThighPad = binding.showLatThighPad;
  if (binding.showCableFootPlate !== undefined) {
    state.showCableFootPlate = binding.showCableFootPlate;
  }
  if (binding.showTBarHandle !== undefined) state.showTBarHandle = binding.showTBarHandle;
  return state;
}

function extractGripSocketPosition(
  mat: THREE.Matrix4 | null | undefined,
): [number, number, number] | null {
  if (!mat) return null;
  const e = mat.elements;
  return [e[12], e[13], e[14]];
}

/**
 * Evaluates phase index, muscle contraction, bilateral grip profiles, and synchronized
 * `EquipmentTrackFrameState[]` for a `DecodedShanimClip` at normalized `cycle01 ∈ [0, 1)`.
 */
export function evaluateShanimFrame(
  clip: DecodedShanimClip,
  cycle01: number,
  gripMatrixL?: THREE.Matrix4 | null,
  gripMatrixR?: THREE.Matrix4 | null,
): EvaluatedShanimFrame {
  const t = wrap01(cycle01);

  let phaseIndex: 0 | 1 | 2 | 3 = 3;
  if (t < clip.phaseBounds[0]) phaseIndex = 0;
  else if (t < clip.phaseBounds[1]) phaseIndex = 1;
  else if (t < clip.phaseBounds[2]) phaseIndex = 2;

  const n = clip.frameCount;
  const fFloat = t * n;
  const idx0 = Math.floor(fFloat) % n;
  const idx1 = (idx0 + 1) % n;
  const alpha = fFloat - Math.floor(fFloat);

  const c0 = clip.contraction01[idx0] / 255;
  const c1 = clip.contraction01[idx1] / 255;
  const contraction01 = clamp01(c0 + (c1 - c0) * alpha);

  const gripL = gripIdToName(clip.gripIdL[idx0]);
  const gripR = gripIdToName(clip.gripIdR[idx0]);

  const stateByStation = new Map<string, EquipmentTrackFrameState>();
  const equipmentStates: EquipmentTrackFrameState[] = [];

  const getOrCreateState = (binding: ShanimEquipmentBinding): EquipmentTrackFrameState => {
    const existing = stateByStation.get(binding.stationId);
    if (existing) return existing;
    const created = buildBaseEquipmentState(binding);
    if (binding.stationId === 'treadmill') {
      created.cyclePhase = t;
    }
    stateByStation.set(binding.stationId, created);
    equipmentStates.push(created);
    return created;
  };

  for (const binding of clip.equipmentBindings) {
    if (binding.trackKind === 'none') {
      getOrCreateState(binding);
    }
  }

  for (const track of clip.equipTracks) {
    const binding = track.binding;
    const state = getOrCreateState(binding);

    if (track.kind === 'transform6') {
      const o0 = idx0 * 3;
      const o1 = idx1 * 3;
      const pos: [number, number, number] = [
        track.positions[o0] + (track.positions[o1] - track.positions[o0]) * alpha,
        track.positions[o0 + 1] + (track.positions[o1 + 1] - track.positions[o0 + 1]) * alpha,
        track.positions[o0 + 2] + (track.positions[o1 + 2] - track.positions[o0 + 2]) * alpha,
      ];
      const q0Off = idx0 * 4;
      const q1Off = idx1 * 4;
      _qA.set(
        track.quaternions[q0Off],
        track.quaternions[q0Off + 1],
        track.quaternions[q0Off + 2],
        track.quaternions[q0Off + 3],
      );
      _qB.set(
        track.quaternions[q1Off],
        track.quaternions[q1Off + 1],
        track.quaternions[q1Off + 2],
        track.quaternions[q1Off + 3],
      );
      _qOut.slerpQuaternions(_qA, _qB, alpha);
      state.transform6 = {
        pos,
        quat: [_qOut.x, _qOut.y, _qOut.z, _qOut.w],
        targetPart: binding.targetPart,
      };
    } else if (track.kind === 'scalarDof1') {
      const v = track.values[idx0] + (track.values[idx1] - track.values[idx0]) * alpha;
      if (binding.targetField === 'cyclePhase') {
        state.cyclePhase = v;
      } else {
        const dofId = binding.dofId ?? 'dof';
        state.scalarDofs = {
          ...(state.scalarDofs ?? {}),
          [dofId]: v,
        };
      }
    } else if (track.kind === 'point3') {
      const o0 = idx0 * 3;
      const o1 = idx1 * 3;
      const pt: [number, number, number] = [
        track.points[o0] + (track.points[o1] - track.points[o0]) * alpha,
        track.points[o0 + 1] + (track.points[o1 + 1] - track.points[o0 + 1]) * alpha,
        track.points[o0 + 2] + (track.points[o1 + 2] - track.points[o0 + 2]) * alpha,
      ];
      if (binding.targetField === 'handTargetL') {
        state.handTargetL = pt;
      } else if (binding.targetField === 'handTargetR') {
        state.handTargetR = pt;
      } else {
        state.worldPoints = [pt];
      }
    }
  }

  for (const binding of clip.equipmentBindings) {
    const mode = binding.handTargetsFromGripSockets;
    if (!mode) continue;
    const state = getOrCreateState(binding);
    if ((mode === true || mode === 'both' || mode === 'L') && !state.handTargetL) {
      const ptL = extractGripSocketPosition(gripMatrixL);
      if (ptL) state.handTargetL = ptL;
    }
    if ((mode === true || mode === 'both' || mode === 'R') && !state.handTargetR) {
      const ptR = extractGripSocketPosition(gripMatrixR);
      if (ptR) state.handTargetR = ptR;
    }
  }

  return {
    cycle01: t,
    phaseIndex,
    contraction01,
    gripL,
    gripR,
    equipmentStates,
  };
}

function lruGet<K, V>(map: Map<K, V>, key: K): V | undefined {
  const val = map.get(key);
  if (val === undefined) return undefined;
  map.delete(key);
  map.set(key, val);
  return val;
}

function lruSet<K, V>(map: Map<K, V>, key: K, val: V, maxSize: number): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxSize) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) {
      map.delete(oldest);
    }
  }
  map.set(key, val);
}

const defaultBrowserReader: AssetByteReader = async (assetPath: string) => {
  if (typeof fetch !== 'function') {
    throw new Error(`Fetch unavailable for asset ${assetPath}`);
  }
  const res = await fetch(assetPath);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading ${assetPath}`);
  }
  return res.arrayBuffer();
};

function normalizeJoin(base: string, rel: string): string {
  const b = base.replace(/\/+$/, '');
  const r = rel.replace(/^\/+/, '');
  return `${b}/${r}`;
}

export type ShanimClipStore = {
  loadManifest: () => Promise<ShanimManifest | null>;
  getManifestSync: () => ShanimManifest | null;
  hasMigratedClipSync: (animId: MovementAnimId) => boolean;
  loadClip: (animId: MovementAnimId) => Promise<DecodedShanimClip | null>;
  getClipSync: (animId: MovementAnimId) => DecodedShanimClip | null;
  clearCaches: () => void;
};

/**
 * Creates a `.shanim` manifest + lazy pack + LRU clip store using an injectable `AssetByteReader`.
 * Fails closed to `null` (zero console noise, zero throws) when `manifest.json` does not exist
 * or when an exercise is unmigrated / `RETAINED_V1`.
 */
export function createShanimClipStore(
  reader: AssetByteReader = defaultBrowserReader,
  basePath = DEFAULT_STUDIO3D_BASE,
): ShanimClipStore {
  let manifestLoaded = false;
  let manifestCache: ShanimManifest | null = null;
  let manifestPromise: Promise<ShanimManifest | null> | null = null;

  const packPromises = new Map<string, Promise<Uint8Array | null>>();
  const packCache = new Map<string, Uint8Array>();
  const clipPromises = new Map<MovementAnimId, Promise<DecodedShanimClip | null>>();
  const clipCache = new Map<MovementAnimId, DecodedShanimClip>();

  const loadManifest = async (): Promise<ShanimManifest | null> => {
    if (manifestLoaded) return manifestCache;
    if (!manifestPromise) {
      manifestPromise = (async () => {
        try {
          const raw = await reader(normalizeJoin(basePath, 'manifest.json'));
          const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
          const text = new TextDecoder('utf-8').decode(bytes);
          const parsed = JSON.parse(text) as Partial<ShanimManifest> | null;
          if (
            !parsed ||
            typeof parsed !== 'object' ||
            typeof parsed.packs !== 'object' ||
            parsed.packs === null ||
            typeof parsed.exercises !== 'object' ||
            parsed.exercises === null
          ) {
            manifestCache = null;
          } else {
            manifestCache = parsed as ShanimManifest;
          }
        } catch {
          manifestCache = null;
        } finally {
          manifestLoaded = true;
        }
        return manifestCache;
      })();
    }
    return manifestPromise;
  };

  const loadPackBytes = async (packRelPath: string): Promise<Uint8Array | null> => {
    const cached = lruGet(packCache, packRelPath);
    if (cached) return cached;

    const inflight = packPromises.get(packRelPath);
    if (inflight) return inflight;

    const p = (async () => {
      try {
        const assetUrl = packRelPath.startsWith('/')
          ? packRelPath
          : normalizeJoin(basePath, packRelPath);
        const raw = await reader(assetUrl);
        const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
        lruSet(packCache, packRelPath, bytes, MAX_CACHED_PACKS);
        return bytes;
      } catch {
        return null;
      } finally {
        packPromises.delete(packRelPath);
      }
    })();

    packPromises.set(packRelPath, p);
    return p;
  };

  const hasMigratedClipSync = (animId: MovementAnimId): boolean => {
    const entry = manifestCache?.exercises[animId];
    return Boolean(entry && entry.status !== 'RETAINED_V1' && entry.byteLength > 0);
  };

  const getClipSync = (animId: MovementAnimId): DecodedShanimClip | null => {
    return lruGet(clipCache, animId) ?? null;
  };

  const loadClip = async (animId: MovementAnimId): Promise<DecodedShanimClip | null> => {
    const cached = lruGet(clipCache, animId);
    if (cached) return cached;

    const inflight = clipPromises.get(animId);
    if (inflight) return inflight;

    const p = (async () => {
      try {
        const manifest = await loadManifest();
        if (!manifest) return null;

        const entry = manifest.exercises[animId];
        if (!entry || entry.status === 'RETAINED_V1' || entry.byteLength <= 0) {
          return null;
        }

        const packRelPath = manifest.packs[entry.packId];
        if (!packRelPath) return null;

        const packBytes = await loadPackBytes(packRelPath);
        if (!packBytes) return null;

        const end = entry.byteOffset + entry.byteLength;
        if (entry.byteOffset < 0 || end > packBytes.byteLength) {
          return null;
        }

        const clipSlice = packBytes.subarray(entry.byteOffset, end);
        const decoded = decodeShanimClip(clipSlice, animId, entry);
        lruSet(clipCache, animId, decoded, MAX_CACHED_CLIPS);
        return decoded;
      } catch {
        return null;
      } finally {
        clipPromises.delete(animId);
      }
    })();

    clipPromises.set(animId, p);
    return p;
  };

  const clearCaches = () => {
    manifestLoaded = false;
    manifestCache = null;
    manifestPromise = null;
    packPromises.clear();
    packCache.clear();
    clipPromises.clear();
    clipCache.clear();
  };

  return {
    loadManifest,
    getManifestSync: () => manifestCache,
    hasMigratedClipSync,
    loadClip,
    getClipSync,
    clearCaches,
  };
}

const defaultStore = createShanimClipStore();

export function loadShanimManifest(): Promise<ShanimManifest | null> {
  return defaultStore.loadManifest();
}

export function getShanimManifestSync(): ShanimManifest | null {
  return defaultStore.getManifestSync();
}

export function hasMigratedShanimClipSync(animId: MovementAnimId): boolean {
  return defaultStore.hasMigratedClipSync(animId);
}

export function loadShanimClip(animId: MovementAnimId): Promise<DecodedShanimClip | null> {
  return defaultStore.loadClip(animId);
}

export function getShanimClipSync(animId: MovementAnimId): DecodedShanimClip | null {
  return defaultStore.getClipSync(animId);
}
