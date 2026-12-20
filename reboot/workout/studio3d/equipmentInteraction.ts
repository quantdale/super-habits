import * as THREE from 'three';
import type { EquipmentCategory } from '@/reboot/workout/exerciseTypes';
import type { EquipmentSet, LazyStationKey } from '@/reboot/workout/studio3d/equipment';
import {
  positionBandBetween,
  positionBarBetween,
  positionBattleRopes,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  positionCrossoverCables,
  positionLandmineTo,
  positionRingsAt,
  positionSeatedMachineArms,
  positionSegmentBetween,
  positionSkiErgCables,
  toTowerLocal,
  updateLinePoints,
} from '@/reboot/workout/studio3d/poseHelpers';

export type Vec3Tuple = readonly [number, number, number];
export type QuatTuple = readonly [number, number, number, number];

export type SupportRegion =
  'feet' | 'pelvis' | 'thorax' | 'head' | 'hands' | 'forearms' | 'knees' | 'ankles';

export type GripProfileId =
  | 'pronated_bar'
  | 'supinated_bar'
  | 'neutral_grip'
  | 'hook_grip'
  | 'goblet_cup'
  | 'flat_plank'
  | 'open_reach'
  | 'fist';

export type EquipmentStationKind =
  'support_surface' | 'coupled_bar_or_weight' | 'bodyweight_prop' | 'machine_cable_conditioning';

export type EquipmentStationId =
  // 10 Support Surfaces (+ benchRack companion)
  | 'floorMat'
  | 'flatBench'
  | 'benchRack'
  | 'inclineBench'
  | 'declineBench'
  | 'preacherBench'
  | 'plyoBox'
  | 'studioWall'
  | 'calfBlock'
  | 'romanChair'
  | 'captainsChair'
  // 9 Rigid Coupled Bars & Hand-Held Free Weights (with L/R pairs)
  | 'barbell'
  | 'ezBar'
  | 'trapBar'
  | 'pullupRig'
  | 'landmine'
  | 'dumbbellL'
  | 'dumbbellR'
  | 'kettlebell'
  | 'kettlebellR'
  | 'weightPlate'
  | 'medicineBall'
  // 7 Bodyweight / Suspension / Floor Props
  | 'dipBars'
  | 'gymRings'
  | 'nordicAnchor'
  | 'abWheel'
  | 'swissBall'
  | 'foamRoller'
  | 'prowlerSled'
  // 18+ Articulated Machines, Cables & Conditioning
  | 'smithRack'
  | 'legPress'
  | 'hackSquat'
  | 'pecDeck'
  | 'legExtMachine'
  | 'legCurlStation'
  | 'seatedMachine'
  | 'hipMachine'
  | 'seatedCalf'
  | 'treadmill'
  | 'bike'
  | 'assaultBike'
  | 'rower'
  | 'skiErg'
  | 'battleRopes'
  | 'jumpRope'
  | 'cableTower'
  | 'cableCrossover'
  | 'resistanceBand';

export type SupportSurfaceSpec = {
  id: string;
  shape: 'plane' | 'box' | 'cylinder';
  /** Center of the supporting face/volume in station local coordinates */
  center: Vec3Tuple;
  /** Outward surface normal in station local space (at rest) */
  normal: Vec3Tuple;
  /** Euler XYZ orientation (radians) matching equipment*.ts */
  eulerXYZ?: Vec3Tuple;
  /** Box size [width, thickness, depth] or cylinder [diameter, length, diameter] */
  size: Vec3Tuple;
  supportRegions: readonly SupportRegion[];
  /** Optional station mode in which this surface is active */
  modeFilter?: string;
};

export type GripSocketSpec = {
  id: string;
  hand: 'L' | 'R' | 'both' | 'either';
  localPos: Vec3Tuple;
  /** Handle bar/cylinder local axis unit vector */
  gripAxis: Vec3Tuple;
  defaultProfile: GripProfileId;
  couplingMode: 'rigid_weld' | 'hinge_follow' | 'cable_tension' | 'world_fixed';
  /** Optional sub-object / attachment part name (e.g. 'cableVGrip', 'tBarHandle') */
  attachedPart?: string;
  /** Radius of the gripped handle cylinder in meters */
  handleRadius: number;
};

export type MechanicalDofSpec = {
  id: string;
  jointType: 'slide' | 'hinge' | 'universal' | 'free';
  partName: string;
  /** Joint pivot/anchor in station local coordinates */
  anchor: Vec3Tuple;
  /** Slide unit vector or hinge rotation axis */
  axis: Vec3Tuple;
  /** [min, max] in meters (slide) or radians (hinge) */
  range: readonly [number, number];
  defaultVal: number;
};

export type EquipmentColliderSpec = {
  id: string;
  shape: 'box' | 'cylinder' | 'capsule' | 'sphere' | 'plane';
  center: Vec3Tuple;
  eulerXYZ?: Vec3Tuple;
  /** Half-extents [hx, hy, hz] for box */
  halfExtents?: Vec3Tuple;
  /** Radius in meters for cylinder / capsule / sphere */
  radius?: number;
  /** Half-length along local +Y (before eulerXYZ) for cylinder / capsule */
  halfLength?: number;
  contactPolicy: 'forbidden' | 'contact_allowed';
  allowedRegions?: readonly SupportRegion[];
  /** Maximum allowed pad compression in meters for `contact_allowed` pairs (default 0.010 m) */
  maxCompressionMeters?: number;
  /** Optional articulated part name if collider moves with a DOF */
  attachedPart?: string;
  /** Optional station mode in which this collider is active (e.g. 'lat_pulldown', 'cable_row') */
  modeFilter?: string;
};

export type CableAnchorSpec = {
  id: string;
  label: string;
  localPos: Vec3Tuple;
  maxTravelMeters?: number;
};

export type SegmentClearanceRule = {
  /** Minimum distance in meters from any cable/band/rope segment to non-grip body capsules */
  minBodyCapsuleClearanceMeters: number;
  /** Regions naturally adjacent to the grip/attachment that are exempt from clearance penalty */
  exemptRegions: readonly SupportRegion[];
  maxSegments: number;
};

export type EquipmentInteractionSpec = {
  id: EquipmentStationId;
  label: string;
  kind: EquipmentStationKind;
  categories: readonly EquipmentCategory[];
  lazyKey?: LazyStationKey;
  modes?: readonly string[];
  defaultPose?: {
    position: Vec3Tuple;
    eulerXYZ: Vec3Tuple;
  };
  supportSurfaces?: readonly SupportSurfaceSpec[];
  gripSockets?: readonly GripSocketSpec[];
  dofs?: readonly MechanicalDofSpec[];
  colliders: readonly EquipmentColliderSpec[];
  cableAnchors?: readonly CableAnchorSpec[];
  segmentClearanceRule?: SegmentClearanceRule;
};

/**
 * Runtime / `.shanim` track frame state for a single active equipment station.
 * Supports both rigid 6-DOF transforms (`transform6`) and single-DOF mechanical values (`scalarDof1`),
 * plus station-specific modes and dynamic cable/rope/band endpoints.
 */
export type EquipmentTrackFrameState = {
  stationId: EquipmentStationId;
  mode?: string;
  /** World-space root transform override (default [0,0,0] / identity quat) */
  rootTransform?: {
    pos: Vec3Tuple;
    quat?: QuatTuple;
    eulerXYZ?: Vec3Tuple;
  };
  /** 6-DOF pose for rigid free weights or articulated end-effectors */
  transform6?: {
    pos: Vec3Tuple;
    quat: QuatTuple;
    targetPart?: string;
  };
  /** Scalar DOFs keyed by MechanicalDofSpec.id (e.g. 'sled_slide', 'arm_hinge', 'crank_phase') */
  scalarDofs?: Record<string, number>;
  /** Cable Tower swappable attachment selection */
  cableAttachment?: 'cableHandle' | 'cableDHandle' | 'cableVGrip' | 'cableRope' | 'ankle_strap';
  cablePulleyId?: 'topPulley' | 'midPulley' | 'lowPulley' | 'floorPulley';
  /** World-space target points for cables, straps, bands, or jump/battle ropes */
  worldPoints?: readonly Vec3Tuple[];
  /** Cable crossover / SkiErg / gymRings dual hand points in world space */
  handTargetL?: Vec3Tuple;
  handTargetR?: Vec3Tuple;
  /** Treadmill normalized belt cycle (0..1) or battle rope wave phase (radians) */
  cyclePhase?: number;
  /** Seated machine mode or legExtMachine lap pad / smith safety pins toggle */
  showLapPad?: boolean;
  showSafetyPins?: boolean;
  showPlates?: boolean;
  showLatThighPad?: boolean;
  showCableFootPlate?: boolean;
  showTBarHandle?: boolean;
};

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _qA = new THREE.Quaternion();

function vec3(t: Vec3Tuple): THREE.Vector3 {
  return new THREE.Vector3(t[0], t[1], t[2]);
}

function applyRootTransform(
  obj: THREE.Object3D,
  rootTransform?: EquipmentTrackFrameState['rootTransform'],
) {
  if (!rootTransform) return;
  obj.position.set(rootTransform.pos[0], rootTransform.pos[1], rootTransform.pos[2]);
  if (rootTransform.quat) {
    obj.quaternion.set(
      rootTransform.quat[0],
      rootTransform.quat[1],
      rootTransform.quat[2],
      rootTransform.quat[3],
    );
  } else if (rootTransform.eulerXYZ) {
    obj.rotation.set(
      rootTransform.eulerXYZ[0],
      rootTransform.eulerXYZ[1],
      rootTransform.eulerXYZ[2],
    );
  }
}

function applyBaseTransform(
  obj: THREE.Object3D,
  rootTransform?: EquipmentTrackFrameState['rootTransform'],
  defaultPose?: EquipmentInteractionSpec['defaultPose'],
) {
  if (rootTransform) {
    applyRootTransform(obj, rootTransform);
    return;
  }
  if (defaultPose) {
    obj.position.set(defaultPose.position[0], defaultPose.position[1], defaultPose.position[2]);
    obj.rotation.set(defaultPose.eulerXYZ[0], defaultPose.eulerXYZ[1], defaultPose.eulerXYZ[2]);
  }
}

/**
 * Unified interaction specifications for all 44+ gym stations across all 21 EquipmentCategory values.
 * Coordinates and dimensions match `equipment.ts`, `equipmentMachines.ts`, and `equipmentProps.ts` 1:1.
 */
export const EQUIPMENT_INTERACTION_SPECS: Record<EquipmentStationId, EquipmentInteractionSpec> = {
  // =========================================================================
  // A. SUPPORT SURFACES (10 + benchRack companion)
  // =========================================================================
  floorMat: {
    id: 'floorMat',
    label: 'Beveled Ribbed Exercise Floor Mat',
    kind: 'support_surface',
    categories: ['bodyweight'],
    defaultPose: { position: [0, 0.012, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'mat_top',
        shape: 'box',
        center: [0, 0.012, 0],
        normal: [0, 1, 0],
        size: [0.84, 0.024, 1.94],
        supportRegions: ['feet', 'hands', 'forearms', 'knees', 'pelvis', 'thorax', 'head'],
      },
    ],
    colliders: [
      {
        id: 'mat_slab',
        shape: 'box',
        center: [0, 0, 0],
        halfExtents: [0.42, 0.012, 0.97],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet', 'hands', 'forearms', 'knees', 'pelvis', 'thorax', 'head'],
      },
    ],
  },

  flatBench: {
    id: 'flatBench',
    label: 'Commercial Flat Bench',
    kind: 'support_surface',
    categories: ['barbell', 'dumbbells', 'bodyweight', 'ez-bar', 'kettlebell'],
    modes: ['standard', 'elevated'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'bench_pad_top',
        shape: 'box',
        center: [0, 0.44, -0.02],
        normal: [0, 1, 0],
        size: [0.32, 0.084, 1.22],
        supportRegions: ['pelvis', 'thorax', 'head', 'hands', 'forearms', 'feet'],
        modeFilter: 'standard',
      },
      {
        id: 'bench_pad_top_elevated',
        shape: 'box',
        center: [0, 0.68, -0.02],
        normal: [0, 1, 0],
        size: [0.32, 0.084, 1.22],
        supportRegions: ['pelvis', 'thorax', 'head', 'hands', 'forearms'],
        modeFilter: 'elevated',
      },
    ],
    gripSockets: [
      {
        id: 'bench_dragon_flag_edge_l',
        hand: 'L',
        localPos: [0.155, 0.415, -0.56],
        gripAxis: [0, 0, -1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.024,
      },
      {
        id: 'bench_dragon_flag_edge_r',
        hand: 'R',
        localPos: [-0.155, 0.415, -0.56],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.024,
      },
    ],
    dofs: [
      {
        id: 'elevation_riser',
        jointType: 'slide',
        partName: 'flatBench',
        anchor: [0, 0, 0],
        axis: [0, 1, 0],
        range: [0, 0.24],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'fb_pad_box',
        shape: 'box',
        center: [0, 0.398, -0.02],
        halfExtents: [0.16, 0.042, 0.61],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis', 'thorax', 'head', 'hands', 'forearms', 'feet'],
      },
      {
        id: 'fb_spine_frame',
        shape: 'box',
        center: [0, 0.326, -0.02],
        halfExtents: [0.041, 0.034, 0.53],
        contactPolicy: 'forbidden',
      },
      {
        id: 'fb_front_leg',
        shape: 'box',
        center: [0, 0.175, 0.42],
        halfExtents: [0.21, 0.175, 0.037],
        contactPolicy: 'forbidden',
      },
      {
        id: 'fb_rear_leg',
        shape: 'box',
        center: [0, 0.175, -0.46],
        halfExtents: [0.21, 0.175, 0.037],
        contactPolicy: 'forbidden',
      },
    ],
  },

  benchRack: {
    id: 'benchRack',
    label: 'Olympic Bench Press Rack Uprights',
    kind: 'support_surface',
    categories: ['barbell'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    colliders: [
      {
        id: 'rack_upright_l',
        shape: 'box',
        center: [0.54, 0.68, -0.46],
        eulerXYZ: [0.06, 0, 0],
        halfExtents: [0.034, 0.68, 0.034],
        contactPolicy: 'forbidden',
      },
      {
        id: 'rack_upright_r',
        shape: 'box',
        center: [-0.54, 0.68, -0.46],
        eulerXYZ: [0.06, 0, 0],
        halfExtents: [0.034, 0.68, 0.034],
        contactPolicy: 'forbidden',
      },
      {
        id: 'rack_base_cross',
        shape: 'box',
        center: [0, 0.045, -0.56],
        halfExtents: [0.57, 0.027, 0.032],
        contactPolicy: 'forbidden',
      },
    ],
  },

  inclineBench: {
    id: 'inclineBench',
    label: 'Adjustable Incline / Upright Bench',
    kind: 'support_surface',
    categories: ['barbell', 'dumbbells', 'bodyweight'],
    modes: ['incline', 'upright'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'ib_seat_pad',
        shape: 'box',
        center: [0, 0.439, 0.24],
        normal: [0, 0.984, -0.179],
        eulerXYZ: [-0.18, 0, 0],
        size: [0.32, 0.078, 0.36],
        supportRegions: ['pelvis'],
      },
      {
        id: 'ib_back_incline',
        shape: 'box',
        center: [0, 0.68, -0.22],
        normal: [0, 0.814, 0.581],
        eulerXYZ: [0.62, 0, 0],
        size: [0.32, 0.08, 0.84],
        supportRegions: ['thorax', 'head'],
        modeFilter: 'incline',
      },
      {
        id: 'ib_back_upright',
        shape: 'box',
        center: [0, 0.78, -0.075],
        normal: [0, 0.258, 0.966],
        eulerXYZ: [1.31, 0, 0],
        size: [0.32, 0.08, 0.84],
        supportRegions: ['thorax', 'head'],
        modeFilter: 'upright',
      },
    ],
    dofs: [
      {
        id: 'backrest_angle',
        jointType: 'hinge',
        partName: 'ibBack',
        anchor: [0, 0.44, 0.04],
        axis: [1, 0, 0],
        range: [0.62, 1.31],
        defaultVal: 0.62,
      },
    ],
    colliders: [
      {
        id: 'ib_seat_col',
        shape: 'box',
        center: [0, 0.4, 0.24],
        eulerXYZ: [-0.18, 0, 0],
        halfExtents: [0.16, 0.039, 0.18],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
      },
      {
        id: 'ib_back_col',
        shape: 'box',
        center: [0, 0.68, -0.22],
        eulerXYZ: [0.62, 0, 0],
        halfExtents: [0.16, 0.04, 0.42],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['thorax', 'head'],
        attachedPart: 'ibBack',
      },
      {
        id: 'ib_base_beam',
        shape: 'box',
        center: [0, 0.032, 0],
        halfExtents: [0.23, 0.028, 0.53],
        contactPolicy: 'forbidden',
      },
    ],
  },

  declineBench: {
    id: 'declineBench',
    label: 'Decline Bench with Knee & Ankle Rollers',
    kind: 'support_surface',
    categories: ['barbell', 'dumbbells', 'ez-bar', 'bodyweight'],
    lazyKey: 'declineBench',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'db_pad',
        shape: 'box',
        center: [0, 0.48, -0.04],
        normal: [0, 0.961, -0.276],
        eulerXYZ: [-0.28, 0, 0],
        size: [0.32, 0.082, 1.18],
        supportRegions: ['pelvis', 'thorax', 'head'],
      },
      {
        id: 'db_knee_roller',
        shape: 'cylinder',
        center: [0, 0.65, 0.56],
        normal: [0, 1, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        size: [0.1, 0.46, 0.1],
        supportRegions: ['knees'],
      },
      {
        id: 'db_ankle_roller',
        shape: 'cylinder',
        center: [0, 0.4, 0.72],
        normal: [0, 0, -1],
        eulerXYZ: [0, 0, Math.PI / 2],
        size: [0.1, 0.46, 0.1],
        supportRegions: ['ankles', 'feet'],
      },
    ],
    colliders: [
      {
        id: 'db_pad_col',
        shape: 'box',
        center: [0, 0.48, -0.04],
        eulerXYZ: [-0.28, 0, 0],
        halfExtents: [0.16, 0.041, 0.59],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis', 'thorax', 'head'],
      },
      {
        id: 'db_knee_roller_col',
        shape: 'capsule',
        center: [0, 0.65, 0.56],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.05,
        halfLength: 0.23,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['knees'],
      },
      {
        id: 'db_ankle_roller_col',
        shape: 'capsule',
        center: [0, 0.4, 0.72],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.05,
        halfLength: 0.23,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['ankles', 'feet'],
      },
    ],
  },

  preacherBench: {
    id: 'preacherBench',
    label: 'Preacher Curl Bench (41° Arm Pad)',
    kind: 'support_surface',
    categories: ['ez-bar', 'barbell', 'dumbbells'],
    lazyKey: 'preacherBench',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'pb_seat',
        shape: 'box',
        center: [0, 0.506, -0.22],
        normal: [0, 1, 0],
        size: [0.32, 0.072, 0.28],
        supportRegions: ['pelvis'],
      },
      {
        id: 'pb_arm_pad',
        shape: 'box',
        center: [0, 0.868, 0.195],
        normal: [0, Math.cos(0.72), Math.sin(0.72)],
        eulerXYZ: [0.72, 0, 0],
        size: [0.54, 0.082, 0.36],
        supportRegions: ['forearms', 'thorax'],
      },
    ],
    colliders: [
      {
        id: 'pb_seat_col',
        shape: 'box',
        center: [0, 0.47, -0.22],
        halfExtents: [0.16, 0.036, 0.14],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
      },
      {
        id: 'pb_arm_pad_col',
        shape: 'box',
        center: [0, 0.868, 0.195],
        eulerXYZ: [0.72, 0, 0],
        halfExtents: [0.27, 0.041, 0.18],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['forearms', 'thorax'],
      },
      {
        id: 'pb_cradle_l',
        shape: 'box',
        center: [0.29, 0.3, 0.44],
        halfExtents: [0.021, 0.26, 0.021],
        contactPolicy: 'forbidden',
      },
      {
        id: 'pb_cradle_r',
        shape: 'box',
        center: [-0.29, 0.3, 0.44],
        halfExtents: [0.021, 0.26, 0.021],
        contactPolicy: 'forbidden',
      },
    ],
  },

  plyoBox: {
    id: 'plyoBox',
    label: 'Chamfered 3-in-1 Hardwood Plyo Box',
    kind: 'support_surface',
    categories: ['plyo box', 'bodyweight'],
    lazyKey: 'plyoBox',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'plyo_top',
        shape: 'box',
        center: [0, 0.51, 0],
        normal: [0, 1, 0],
        size: [0.62, 0.012, 0.52],
        supportRegions: ['feet', 'hands'],
      },
    ],
    colliders: [
      {
        id: 'plyo_body_col',
        shape: 'box',
        center: [0, 0.255, 0],
        halfExtents: [0.31, 0.255, 0.26],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet', 'hands'],
      },
    ],
  },

  studioWall: {
    id: 'studioWall',
    label: 'Architectural Studio Wall Panel',
    kind: 'support_surface',
    categories: ['bodyweight'],
    lazyKey: 'studioWall',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'wall_front_face',
        shape: 'plane',
        center: [0, 1.16, -0.395],
        normal: [0, 0, 1],
        size: [1.54, 2.32, 0.09],
        supportRegions: ['thorax', 'pelvis', 'head', 'hands', 'forearms', 'feet'],
      },
    ],
    colliders: [
      {
        id: 'wall_slab',
        shape: 'box',
        center: [0, 1.16, -0.44],
        halfExtents: [0.77, 1.16, 0.045],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['thorax', 'pelvis', 'head', 'hands', 'forearms', 'feet'],
      },
    ],
  },

  calfBlock: {
    id: 'calfBlock',
    label: 'Chamfered Hardwood Calf Raise Block',
    kind: 'support_surface',
    categories: ['bodyweight', 'dumbbells', 'barbell'],
    defaultPose: { position: [0, 0.066, 0.06], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'calf_block_top',
        shape: 'box',
        center: [0, 0.074, 0],
        normal: [0, 1, 0],
        size: [0.56, 0.016, 0.27],
        supportRegions: ['feet'],
      },
    ],
    colliders: [
      {
        id: 'calf_block_col',
        shape: 'box',
        center: [0, 0, 0],
        halfExtents: [0.28, 0.074, 0.135],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet'],
      },
    ],
  },

  romanChair: {
    id: 'romanChair',
    label: '45° Roman Chair / Back Extension & GHD Station',
    kind: 'support_surface',
    categories: ['bodyweight'],
    lazyKey: 'romanChair',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'rc_hip_pad_l',
        shape: 'box',
        center: [0.14, 0.74, 0.2],
        normal: [0, Math.cos(0.72), -Math.sin(0.72)],
        eulerXYZ: [-0.72, 0, 0],
        size: [0.2, 0.085, 0.28],
        supportRegions: ['pelvis'],
      },
      {
        id: 'rc_hip_pad_r',
        shape: 'box',
        center: [-0.14, 0.74, 0.2],
        normal: [0, Math.cos(0.72), -Math.sin(0.72)],
        eulerXYZ: [-0.72, 0, 0],
        size: [0.2, 0.085, 0.28],
        supportRegions: ['pelvis'],
      },
      {
        id: 'rc_footplate',
        shape: 'box',
        center: [0, 0.14, -0.46],
        normal: [0, Math.cos(0.72), Math.sin(0.72)],
        eulerXYZ: [0.72, 0, 0],
        size: [0.46, 0.032, 0.28],
        supportRegions: ['feet'],
      },
      {
        id: 'rc_ankle_roller',
        shape: 'cylinder',
        center: [0, 0.34, -0.4],
        normal: [0, -1, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        size: [0.104, 0.48, 0.104],
        supportRegions: ['ankles'],
      },
    ],
    gripSockets: [
      {
        id: 'rc_handle_l',
        hand: 'L',
        localPos: [0.294, 0.66, 0.32],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.018,
      },
      {
        id: 'rc_handle_r',
        hand: 'R',
        localPos: [-0.294, 0.66, 0.32],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.018,
      },
    ],
    colliders: [
      {
        id: 'rc_hip_pads_col',
        shape: 'box',
        center: [0, 0.74, 0.2],
        eulerXYZ: [-0.72, 0, 0],
        halfExtents: [0.24, 0.043, 0.14],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
      },
      {
        id: 'rc_footplate_col',
        shape: 'box',
        center: [0, 0.14, -0.46],
        eulerXYZ: [0.72, 0, 0],
        halfExtents: [0.23, 0.016, 0.14],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet'],
      },
      {
        id: 'rc_ankle_roller_col',
        shape: 'capsule',
        center: [0, 0.34, -0.4],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.052,
        halfLength: 0.24,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['ankles'],
      },
      {
        id: 'rc_base_col',
        shape: 'box',
        center: [0, 0.026, 0],
        halfExtents: [0.34, 0.025, 0.59],
        contactPolicy: 'forbidden',
      },
    ],
  },

  captainsChair: {
    id: 'captainsChair',
    label: "Captain's Chair / Vertical Knee Raise Tower",
    kind: 'support_surface',
    categories: ['bodyweight'],
    lazyKey: 'captainsChair',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'cc_armpad_l',
        shape: 'box',
        center: [0.31, 1.428, 0.04],
        normal: [0, 1, 0],
        size: [0.13, 0.075, 0.44],
        supportRegions: ['forearms'],
      },
      {
        id: 'cc_armpad_r',
        shape: 'box',
        center: [-0.31, 1.428, 0.04],
        normal: [0, 1, 0],
        size: [0.13, 0.075, 0.44],
        supportRegions: ['forearms'],
      },
      {
        id: 'cc_backpad',
        shape: 'box',
        center: [0, 1.38, -0.12],
        normal: [0, 0, 1],
        eulerXYZ: [Math.PI / 2, 0, 0],
        size: [0.36, 0.08, 0.62],
        supportRegions: ['thorax', 'pelvis'],
      },
    ],
    gripSockets: [
      {
        id: 'cc_grip_l',
        hand: 'L',
        localPos: [0.31, 1.48, 0.26],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.019,
      },
      {
        id: 'cc_grip_r',
        hand: 'R',
        localPos: [-0.31, 1.48, 0.26],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.019,
      },
    ],
    colliders: [
      {
        id: 'cc_armpad_l_col',
        shape: 'box',
        center: [0.31, 1.39, 0.04],
        halfExtents: [0.065, 0.038, 0.22],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['forearms'],
      },
      {
        id: 'cc_armpad_r_col',
        shape: 'box',
        center: [-0.31, 1.39, 0.04],
        halfExtents: [0.065, 0.038, 0.22],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['forearms'],
      },
      {
        id: 'cc_backpad_col',
        shape: 'box',
        center: [0, 1.38, -0.16],
        halfExtents: [0.18, 0.31, 0.04],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['thorax', 'pelvis'],
      },
      {
        id: 'cc_upright_l',
        shape: 'box',
        center: [0.31, 0.8, -0.24],
        halfExtents: [0.034, 0.78, 0.034],
        contactPolicy: 'forbidden',
      },
      {
        id: 'cc_upright_r',
        shape: 'box',
        center: [-0.31, 0.8, -0.24],
        halfExtents: [0.034, 0.78, 0.034],
        contactPolicy: 'forbidden',
      },
    ],
  },

  // =========================================================================
  // B. RIGID COUPLED BARS & HAND-HELD FREE WEIGHTS (9 categories / 11 nodes)
  // =========================================================================
  barbell: {
    id: 'barbell',
    label: 'Calibrated Olympic Barbell',
    kind: 'coupled_bar_or_weight',
    categories: ['barbell'],
    gripSockets: [
      {
        id: 'bb_grip_l',
        hand: 'L',
        localPos: [0.34, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'rigid_weld',
        handleRadius: 0.0172,
      },
      {
        id: 'bb_grip_r',
        hand: 'R',
        localPos: [-0.34, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'rigid_weld',
        handleRadius: 0.0172,
      },
    ],
    dofs: [
      {
        id: 'barbell_6dof',
        jointType: 'free',
        partName: 'barbell',
        anchor: [0, 0, 0],
        axis: [1, 0, 0],
        range: [-3, 3],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'bb_shaft',
        shape: 'capsule',
        center: [0, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.0172,
        halfLength: 0.62,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands', 'thorax', 'pelvis'],
      },
      {
        id: 'bb_plate_l',
        shape: 'cylinder',
        center: [0.7, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.205,
        halfLength: 0.095,
        contactPolicy: 'forbidden',
      },
      {
        id: 'bb_plate_r',
        shape: 'cylinder',
        center: [-0.7, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.205,
        halfLength: 0.095,
        contactPolicy: 'forbidden',
      },
    ],
  },

  ezBar: {
    id: 'ezBar',
    label: 'Cambered EZ-Curl Bar',
    kind: 'coupled_bar_or_weight',
    categories: ['ez-bar'],
    lazyKey: 'ezBar',
    gripSockets: [
      {
        id: 'ez_grip_l',
        hand: 'L',
        localPos: [0.22, 0.036, 0.018],
        gripAxis: [0.92, -0.35, -0.17],
        defaultProfile: 'supinated_bar',
        couplingMode: 'rigid_weld',
        handleRadius: 0.0155,
      },
      {
        id: 'ez_grip_r',
        hand: 'R',
        localPos: [-0.22, 0.036, 0.018],
        gripAxis: [0.92, 0.35, 0.17],
        defaultProfile: 'supinated_bar',
        couplingMode: 'rigid_weld',
        handleRadius: 0.0155,
      },
    ],
    dofs: [
      {
        id: 'ezbar_6dof',
        jointType: 'free',
        partName: 'ezBar',
        anchor: [0, 0, 0],
        axis: [1, 0, 0],
        range: [-3, 3],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'ez_shaft',
        shape: 'capsule',
        center: [0, 0.01, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.025,
        halfLength: 0.48,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
      {
        id: 'ez_plate_l',
        shape: 'cylinder',
        center: [0.545, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.145,
        halfLength: 0.065,
        contactPolicy: 'forbidden',
      },
      {
        id: 'ez_plate_r',
        shape: 'cylinder',
        center: [-0.545, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.145,
        halfLength: 0.065,
        contactPolicy: 'forbidden',
      },
    ],
  },

  trapBar: {
    id: 'trapBar',
    label: 'Open-Center Hex / Trap Bar',
    kind: 'coupled_bar_or_weight',
    categories: ['trap bar'],
    lazyKey: 'trapBar',
    gripSockets: [
      {
        id: 'trap_handle_l',
        hand: 'L',
        localPos: [0.34, 0.085, 0],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'rigid_weld',
        handleRadius: 0.017,
      },
      {
        id: 'trap_handle_r',
        hand: 'R',
        localPos: [-0.34, 0.085, 0],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'rigid_weld',
        handleRadius: 0.017,
      },
    ],
    dofs: [
      {
        id: 'trapbar_6dof',
        jointType: 'free',
        partName: 'trapBar',
        anchor: [0, 0, 0],
        axis: [1, 0, 0],
        range: [-3, 3],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'trap_rail_front',
        shape: 'capsule',
        center: [0, 0, 0.32],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.018,
        halfLength: 0.22,
        contactPolicy: 'forbidden',
      },
      {
        id: 'trap_rail_rear',
        shape: 'capsule',
        center: [0, 0, -0.32],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.018,
        halfLength: 0.22,
        contactPolicy: 'forbidden',
      },
      {
        id: 'trap_plate_l',
        shape: 'cylinder',
        center: [0.47, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.205,
        halfLength: 0.085,
        contactPolicy: 'forbidden',
      },
      {
        id: 'trap_plate_r',
        shape: 'cylinder',
        center: [-0.47, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.205,
        halfLength: 0.085,
        contactPolicy: 'forbidden',
      },
    ],
  },

  pullupRig: {
    id: 'pullupRig',
    label: 'Commercial Power-Rack Pull-Up Gantry',
    kind: 'coupled_bar_or_weight',
    categories: ['pull-up bar', 'bodyweight'],
    modes: ['straight_bar', 'neutral_horns'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'pullup_main_l',
        hand: 'L',
        localPos: [0.34, 2.22, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'world_fixed',
        handleRadius: 0.024,
      },
      {
        id: 'pullup_main_r',
        hand: 'R',
        localPos: [-0.34, 2.22, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'world_fixed',
        handleRadius: 0.024,
      },
      {
        id: 'pullup_horn_l',
        hand: 'L',
        localPos: [0.22, 2.22, 0.13],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.022,
      },
      {
        id: 'pullup_horn_r',
        hand: 'R',
        localPos: [-0.22, 2.22, 0.13],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.022,
      },
    ],
    colliders: [
      {
        id: 'pullup_top_bar',
        shape: 'capsule',
        center: [0, 2.22, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.024,
        halfLength: 0.68,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
      {
        id: 'pullup_upright_l',
        shape: 'box',
        center: [0.66, 1.17, 0],
        halfExtents: [0.04, 1.17, 0.04],
        contactPolicy: 'forbidden',
      },
      {
        id: 'pullup_upright_r',
        shape: 'box',
        center: [-0.66, 1.17, 0],
        halfExtents: [0.04, 1.17, 0.04],
        contactPolicy: 'forbidden',
      },
    ],
  },

  landmine: {
    id: 'landmine',
    label: 'Floor Landmine Swivel Post + Pivoting Barbell',
    kind: 'coupled_bar_or_weight',
    categories: ['landmine'],
    lazyKey: 'landmine',
    modes: ['standard', 't_bar_row'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'lm_tip_sleeve',
        hand: 'either',
        localPos: [0, 0, 1.57],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'bar',
        handleRadius: 0.026,
      },
      {
        id: 'lm_tbar_l',
        hand: 'L',
        localPos: [0.105, 0.115, 1.22],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'tBarHandle',
        handleRadius: 0.017,
      },
      {
        id: 'lm_tbar_r',
        hand: 'R',
        localPos: [-0.105, 0.115, 1.22],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'tBarHandle',
        handleRadius: 0.017,
      },
    ],
    dofs: [
      {
        id: 'landmine_pitch',
        jointType: 'hinge',
        partName: 'bar',
        anchor: [0, 0.08, -0.78],
        axis: [1, 0, 0],
        range: [-1.25, 0.05],
        defaultVal: -0.35,
      },
      {
        id: 'landmine_yaw',
        jointType: 'hinge',
        partName: 'bar',
        anchor: [0, 0.08, -0.78],
        axis: [0, 1, 0],
        range: [-1.1, 1.1],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'lm_anchor_base',
        shape: 'box',
        center: [0, 0.02, -0.78],
        halfExtents: [0.16, 0.02, 0.16],
        contactPolicy: 'forbidden',
      },
      {
        id: 'lm_bar_shaft',
        shape: 'capsule',
        center: [0, 0, 0.81],
        eulerXYZ: [Math.PI / 2, 0, 0],
        radius: 0.02,
        halfLength: 0.78,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
        attachedPart: 'bar',
      },
      {
        id: 'lm_plate',
        shape: 'cylinder',
        center: [0, 0, 1.44],
        eulerXYZ: [Math.PI / 2, 0, 0],
        radius: 0.18,
        halfLength: 0.024,
        contactPolicy: 'forbidden',
        attachedPart: 'bar',
      },
    ],
  },

  dumbbellL: {
    id: 'dumbbellL',
    label: 'Rubber-Coated Hex Dumbbell (Left)',
    kind: 'coupled_bar_or_weight',
    categories: ['dumbbells'],
    gripSockets: [
      {
        id: 'db_l_grip',
        hand: 'L',
        localPos: [0, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'rigid_weld',
        handleRadius: 0.0205,
      },
    ],
    dofs: [
      {
        id: 'dumbbell_l_6dof',
        jointType: 'free',
        partName: 'dumbbellL',
        anchor: [0, 0, 0],
        axis: [1, 0, 0],
        range: [-3, 3],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'db_l_shaft',
        shape: 'capsule',
        center: [0, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.0205,
        halfLength: 0.094,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
      {
        id: 'db_l_head_pos',
        shape: 'cylinder',
        center: [0.112, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.074,
        halfLength: 0.042,
        contactPolicy: 'forbidden',
      },
      {
        id: 'db_l_head_neg',
        shape: 'cylinder',
        center: [-0.112, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.074,
        halfLength: 0.042,
        contactPolicy: 'forbidden',
      },
    ],
  },

  dumbbellR: {
    id: 'dumbbellR',
    label: 'Rubber-Coated Hex Dumbbell (Right)',
    kind: 'coupled_bar_or_weight',
    categories: ['dumbbells'],
    gripSockets: [
      {
        id: 'db_r_grip',
        hand: 'R',
        localPos: [0, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'rigid_weld',
        handleRadius: 0.0205,
      },
    ],
    dofs: [
      {
        id: 'dumbbell_r_6dof',
        jointType: 'free',
        partName: 'dumbbellR',
        anchor: [0, 0, 0],
        axis: [1, 0, 0],
        range: [-3, 3],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'db_r_shaft',
        shape: 'capsule',
        center: [0, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.0205,
        halfLength: 0.094,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
      {
        id: 'db_r_head_pos',
        shape: 'cylinder',
        center: [0.112, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.074,
        halfLength: 0.042,
        contactPolicy: 'forbidden',
      },
      {
        id: 'db_r_head_neg',
        shape: 'cylinder',
        center: [-0.112, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.074,
        halfLength: 0.042,
        contactPolicy: 'forbidden',
      },
    ],
  },

  kettlebell: {
    id: 'kettlebell',
    label: 'Competition Cast-Iron Kettlebell (Primary)',
    kind: 'coupled_bar_or_weight',
    categories: ['kettlebell'],
    modes: ['swing', 'rack_dorsal', 'goblet', 'bottoms_up'],
    gripSockets: [
      {
        id: 'kb_handle_top',
        hand: 'either',
        localPos: [0, 0.05, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'hook_grip',
        couplingMode: 'rigid_weld',
        handleRadius: 0.016,
      },
    ],
    dofs: [
      {
        id: 'kettlebell_6dof',
        jointType: 'free',
        partName: 'kettlebell',
        anchor: [0, 0, 0],
        axis: [1, 0, 0],
        range: [-3, 3],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'kb_handle_arc',
        shape: 'capsule',
        center: [0, 0.05, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.016,
        halfLength: 0.066,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
      {
        id: 'kb_cannonball',
        shape: 'sphere',
        center: [0, -0.115, 0],
        radius: 0.122,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['forearms'],
      },
    ],
  },

  kettlebellR: {
    id: 'kettlebellR',
    label: 'Competition Cast-Iron Kettlebell (Secondary / Gorilla Row)',
    kind: 'coupled_bar_or_weight',
    categories: ['kettlebell'],
    lazyKey: 'kettlebellR',
    gripSockets: [
      {
        id: 'kbr_handle_top',
        hand: 'R',
        localPos: [0, 0.05, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'hook_grip',
        couplingMode: 'rigid_weld',
        handleRadius: 0.016,
      },
    ],
    dofs: [
      {
        id: 'kettlebell_r_6dof',
        jointType: 'free',
        partName: 'kettlebellR',
        anchor: [0, 0, 0],
        axis: [1, 0, 0],
        range: [-3, 3],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'kbr_handle_arc',
        shape: 'capsule',
        center: [0, 0.05, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.016,
        halfLength: 0.066,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
      {
        id: 'kbr_cannonball',
        shape: 'sphere',
        center: [0, -0.115, 0],
        radius: 0.122,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['forearms'],
      },
    ],
  },

  weightPlate: {
    id: 'weightPlate',
    label: '20kg Rubber Grip Weight Plate',
    kind: 'coupled_bar_or_weight',
    categories: ['barbell', 'bodyweight'],
    lazyKey: 'weightPlate',
    gripSockets: [
      {
        id: 'plate_rim_l',
        hand: 'L',
        localPos: [0.165, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'rigid_weld',
        handleRadius: 0.022,
      },
      {
        id: 'plate_rim_r',
        hand: 'R',
        localPos: [-0.165, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'rigid_weld',
        handleRadius: 0.022,
      },
    ],
    dofs: [
      {
        id: 'plate_6dof',
        jointType: 'free',
        partName: 'weightPlate',
        anchor: [0, 0, 0],
        axis: [0, 0, 1],
        range: [-3, 3],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'plate_disc',
        shape: 'cylinder',
        center: [0, 0, 0],
        eulerXYZ: [Math.PI / 2, 0, 0],
        radius: 0.195,
        halfLength: 0.022,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
    ],
  },

  medicineBall: {
    id: 'medicineBall',
    label: 'Textured Slam / Medicine Ball',
    kind: 'coupled_bar_or_weight',
    categories: ['medicine ball'],
    lazyKey: 'medicineBall',
    gripSockets: [
      {
        id: 'medball_side_l',
        hand: 'L',
        localPos: [0.145, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'goblet_cup',
        couplingMode: 'rigid_weld',
        handleRadius: 0.03,
      },
      {
        id: 'medball_side_r',
        hand: 'R',
        localPos: [-0.145, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'goblet_cup',
        couplingMode: 'rigid_weld',
        handleRadius: 0.03,
      },
    ],
    dofs: [
      {
        id: 'medball_6dof',
        jointType: 'free',
        partName: 'medicineBall',
        anchor: [0, 0, 0],
        axis: [0, 1, 0],
        range: [-3, 3],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'medball_sphere',
        shape: 'sphere',
        center: [0, 0, 0],
        radius: 0.145,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
    ],
  },

  // =========================================================================
  // C. BODYWEIGHT / SUSPENSION / FLOOR PROPS (7)
  // =========================================================================
  dipBars: {
    id: 'dipBars',
    label: 'Commercial Parallel Dip Station',
    kind: 'bodyweight_prop',
    categories: ['dip bars', 'bodyweight'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'dip_rail_l',
        hand: 'L',
        localPos: [0.3, 1.14, 0.04],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.025,
      },
      {
        id: 'dip_rail_r',
        hand: 'R',
        localPos: [-0.3, 1.14, 0.04],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.025,
      },
    ],
    colliders: [
      {
        id: 'dip_bar_l',
        shape: 'capsule',
        center: [0.3, 1.14, 0],
        eulerXYZ: [Math.PI / 2, 0, 0],
        radius: 0.025,
        halfLength: 0.46,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands', 'forearms'],
      },
      {
        id: 'dip_bar_r',
        shape: 'capsule',
        center: [-0.3, 1.14, 0],
        eulerXYZ: [Math.PI / 2, 0, 0],
        radius: 0.025,
        halfLength: 0.46,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands', 'forearms'],
      },
      {
        id: 'dip_rear_cross',
        shape: 'box',
        center: [0, 0.09, -0.39],
        halfExtents: [0.35, 0.09, 0.034],
        contactPolicy: 'forbidden',
      },
    ],
  },

  gymRings: {
    id: 'gymRings',
    label: 'Overhead Gymnastic Rings / Suspension Trainer',
    kind: 'bodyweight_prop',
    categories: ['rings'],
    lazyKey: 'gymRings',
    modes: ['hand_hang', 'foot_suspension'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'ring_grip_l',
        hand: 'L',
        localPos: [0, 0, 0],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'ringL',
        handleRadius: 0.016,
      },
      {
        id: 'ring_grip_r',
        hand: 'R',
        localPos: [0, 0, 0],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'ringR',
        handleRadius: 0.016,
      },
    ],
    dofs: [
      {
        id: 'ring_pendulum_l_x',
        jointType: 'hinge',
        partName: 'ringL',
        anchor: [0.32, 2.34, 0],
        axis: [1, 0, 0],
        range: [-0.95, 0.95],
        defaultVal: 0,
      },
      {
        id: 'ring_pendulum_r_x',
        jointType: 'hinge',
        partName: 'ringR',
        anchor: [-0.32, 2.34, 0],
        axis: [1, 0, 0],
        range: [-0.95, 0.95],
        defaultVal: 0,
      },
    ],
    cableAnchors: [
      { id: 'strap_top_l', label: 'Left Gantry Anchor', localPos: [0.32, 2.34, 0] },
      { id: 'strap_top_r', label: 'Right Gantry Anchor', localPos: [-0.32, 2.34, 0] },
    ],
    segmentClearanceRule: {
      minBodyCapsuleClearanceMeters: 0.025,
      exemptRegions: ['hands', 'forearms', 'feet'],
      maxSegments: 2,
    },
    colliders: [
      {
        id: 'rings_upright_l',
        shape: 'box',
        center: [0.66, 1.19, 0],
        halfExtents: [0.038, 1.19, 0.038],
        contactPolicy: 'forbidden',
      },
      {
        id: 'rings_upright_r',
        shape: 'box',
        center: [-0.66, 1.19, 0],
        halfExtents: [0.038, 1.19, 0.038],
        contactPolicy: 'forbidden',
      },
      {
        id: 'ring_l_col',
        shape: 'cylinder',
        center: [0, 0.105, 0],
        eulerXYZ: [Math.PI / 2, 0, 0],
        radius: 0.121,
        halfLength: 0.016,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands', 'feet'],
        attachedPart: 'ringL',
      },
      {
        id: 'ring_r_col',
        shape: 'cylinder',
        center: [0, 0.105, 0],
        eulerXYZ: [Math.PI / 2, 0, 0],
        radius: 0.121,
        halfLength: 0.016,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands', 'feet'],
        attachedPart: 'ringR',
      },
    ],
  },

  nordicAnchor: {
    id: 'nordicAnchor',
    label: 'Floor-Mounted Nordic Hamstring Ankle Anchor',
    kind: 'bodyweight_prop',
    categories: ['bodyweight'],
    lazyKey: 'nordicAnchor',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'nordic_roller_pad',
        shape: 'cylinder',
        center: [0, 0.225, -0.56],
        normal: [0, -1, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        size: [0.096, 0.42, 0.096],
        supportRegions: ['ankles', 'feet'],
      },
    ],
    colliders: [
      {
        id: 'nordic_roller_col',
        shape: 'capsule',
        center: [0, 0.225, -0.56],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.048,
        halfLength: 0.21,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['ankles', 'feet'],
      },
      {
        id: 'nordic_base_col',
        shape: 'box',
        center: [0, 0.016, -0.58],
        halfExtents: [0.28, 0.016, 0.12],
        contactPolicy: 'forbidden',
      },
    ],
  },

  abWheel: {
    id: 'abWheel',
    label: 'Dual-Wheel Commercial Ab Roller',
    kind: 'bodyweight_prop',
    categories: ['ab wheel'],
    lazyKey: 'abWheel',
    defaultPose: { position: [0, 0.092, 0.28], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'ab_handle_l',
        hand: 'L',
        localPos: [0.12, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'rigid_weld',
        handleRadius: 0.019,
      },
      {
        id: 'ab_handle_r',
        hand: 'R',
        localPos: [-0.12, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'rigid_weld',
        handleRadius: 0.019,
      },
    ],
    dofs: [
      {
        id: 'ab_roll_z',
        jointType: 'slide',
        partName: 'root',
        anchor: [0, 0.092, 0],
        axis: [0, 0, 1],
        range: [0.15, 0.95],
        defaultVal: 0.28,
      },
      {
        id: 'ab_wheel_spin',
        jointType: 'hinge',
        partName: 'wheel',
        anchor: [0, 0, 0],
        axis: [1, 0, 0],
        range: [-12, 12],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'ab_wheel_tire',
        shape: 'cylinder',
        center: [0, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.092,
        halfLength: 0.04,
        contactPolicy: 'forbidden',
        attachedPart: 'wheel',
      },
      {
        id: 'ab_axle',
        shape: 'capsule',
        center: [0, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.019,
        halfLength: 0.17,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
    ],
  },

  swissBall: {
    id: 'swissBall',
    label: '65cm Studio Stability / Swiss Ball',
    kind: 'bodyweight_prop',
    categories: ['stability ball'],
    lazyKey: 'swissBall',
    defaultPose: { position: [0, 0.32, 0.56], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'swiss_ball_top',
        shape: 'cylinder',
        center: [0, 0.32, 0],
        normal: [0, 1, 0],
        size: [0.64, 0.64, 0.64],
        supportRegions: ['forearms', 'feet', 'ankles', 'pelvis', 'thorax'],
      },
    ],
    dofs: [
      {
        id: 'swiss_ball_slide_z',
        jointType: 'slide',
        partName: 'root',
        anchor: [0, 0.32, 0],
        axis: [0, 0, 1],
        range: [-1.1, 1.1],
        defaultVal: 0.56,
      },
    ],
    colliders: [
      {
        id: 'swiss_ball_sphere',
        shape: 'sphere',
        center: [0, 0, 0],
        radius: 0.32,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['forearms', 'hands', 'feet', 'ankles', 'pelvis', 'thorax'],
      },
    ],
  },

  foamRoller: {
    id: 'foamRoller',
    label: 'High-Density Mobility Foam Roller',
    kind: 'bodyweight_prop',
    categories: ['foam roller'],
    lazyKey: 'foamRoller',
    defaultPose: { position: [0, 0.099, -0.09], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'roller_top',
        shape: 'cylinder',
        center: [0, 0.075, 0],
        normal: [0, 1, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        size: [0.15, 0.48, 0.15],
        supportRegions: ['thorax', 'pelvis', 'knees', 'ankles'],
      },
    ],
    dofs: [
      {
        id: 'roller_slide_z',
        jointType: 'slide',
        partName: 'root',
        anchor: [0, 0.099, 0],
        axis: [0, 0, 1],
        range: [-0.8, 0.8],
        defaultVal: -0.09,
      },
    ],
    colliders: [
      {
        id: 'roller_cyl',
        shape: 'capsule',
        center: [0, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.075,
        halfLength: 0.24,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['thorax', 'pelvis', 'knees', 'ankles'],
      },
    ],
  },

  prowlerSled: {
    id: 'prowlerSled',
    label: 'Heavy Weighted Prowler Push Sled',
    kind: 'bodyweight_prop',
    categories: ['sled'],
    lazyKey: 'prowlerSled',
    defaultPose: { position: [0, 0, 0.52], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'sled_pole_l',
        hand: 'L',
        localPos: [0.26, 0.82, -0.34],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        handleRadius: 0.026,
      },
      {
        id: 'sled_pole_r',
        hand: 'R',
        localPos: [-0.26, 0.82, -0.34],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        handleRadius: 0.026,
      },
    ],
    dofs: [
      {
        id: 'sled_drive_z',
        jointType: 'slide',
        partName: 'root',
        anchor: [0, 0, 0.52],
        axis: [0, 0, 1],
        range: [-0.2, 0.5],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'sled_ski_l',
        shape: 'box',
        center: [0.26, 0.016, 0],
        halfExtents: [0.045, 0.016, 0.46],
        contactPolicy: 'forbidden',
      },
      {
        id: 'sled_ski_r',
        shape: 'box',
        center: [-0.26, 0.016, 0],
        halfExtents: [0.045, 0.016, 0.46],
        contactPolicy: 'forbidden',
      },
      {
        id: 'sled_pole_l_col',
        shape: 'capsule',
        center: [0.26, 0.5, -0.34],
        radius: 0.026,
        halfLength: 0.48,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
      {
        id: 'sled_pole_r_col',
        shape: 'capsule',
        center: [-0.26, 0.5, -0.34],
        radius: 0.026,
        halfLength: 0.48,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
    ],
  },

  // =========================================================================
  // D. ARTICULATED MACHINES, CABLES & CONDITIONING (19)
  // =========================================================================
  smithRack: {
    id: 'smithRack',
    label: 'Commercial Smith Machine / Half Power Rack',
    kind: 'machine_cable_conditioning',
    categories: ['machine', 'barbell', 'bodyweight'],
    lazyKey: 'smithRack',
    modes: ['standard', 'rack_pull', 'inverted_row'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'smith_bar_l',
        hand: 'L',
        localPos: [0.34, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'hinge_follow',
        attachedPart: 'bar',
        handleRadius: 0.0182,
      },
      {
        id: 'smith_bar_r',
        hand: 'R',
        localPos: [-0.34, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'hinge_follow',
        attachedPart: 'bar',
        handleRadius: 0.0182,
      },
    ],
    dofs: [
      {
        id: 'smith_bar_slide_y',
        jointType: 'slide',
        partName: 'bar',
        anchor: [0, 0, 0.04],
        axis: [0, 1, 0],
        range: [0.35, 2.05],
        defaultVal: 1.2,
      },
    ],
    colliders: [
      {
        id: 'smith_bar_shaft',
        shape: 'capsule',
        center: [0, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.0182,
        halfLength: 0.69,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands', 'thorax'],
        attachedPart: 'bar',
      },
      {
        id: 'smith_upright_l',
        shape: 'box',
        center: [0.66, 1.12, -0.06],
        halfExtents: [0.038, 1.11, 0.038],
        contactPolicy: 'forbidden',
      },
      {
        id: 'smith_upright_r',
        shape: 'box',
        center: [-0.66, 1.12, -0.06],
        halfExtents: [0.038, 1.11, 0.038],
        contactPolicy: 'forbidden',
      },
    ],
  },

  legPress: {
    id: 'legPress',
    label: '45° Linear Carriage Leg Press Machine',
    kind: 'machine_cable_conditioning',
    categories: ['machine'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'lp_seat',
        shape: 'box',
        center: [0, 0.24, 0.04],
        normal: [0, 1, 0],
        size: [0.42, 0.08, 0.32],
        supportRegions: ['pelvis'],
      },
      {
        id: 'lp_backrest',
        shape: 'box',
        center: [0, 0.42, -0.36],
        normal: [0, Math.cos(0.72), Math.sin(0.72)],
        eulerXYZ: [0.72, 0, 0],
        size: [0.42, 0.08, 0.78],
        supportRegions: ['thorax', 'head'],
      },
      {
        id: 'lp_footplate',
        shape: 'box',
        center: [0, 0, 0],
        normal: [0, -Math.cos(0.78), -Math.sin(0.78)],
        eulerXYZ: [-0.78, 0, 0],
        size: [0.64, 0.46, 0.065],
        supportRegions: ['feet'],
      },
    ],
    gripSockets: [
      {
        id: 'lp_handle_l',
        hand: 'L',
        localPos: [0.28, 0.33, 0.04],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.017,
      },
      {
        id: 'lp_handle_r',
        hand: 'R',
        localPos: [-0.28, 0.33, 0.04],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.017,
      },
    ],
    dofs: [
      {
        id: 'sled_slide',
        jointType: 'slide',
        partName: 'legPressSled',
        anchor: [0, 0.595, 0.412],
        axis: [0, Math.cos(0.78), Math.sin(0.78)],
        range: [-0.08, 0.48],
        defaultVal: 0.28,
      },
    ],
    colliders: [
      {
        id: 'lp_seat_col',
        shape: 'box',
        center: [0, 0.2, 0.04],
        halfExtents: [0.21, 0.04, 0.16],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
        maxCompressionMeters: 0.01,
      },
      {
        id: 'lp_back_col',
        shape: 'box',
        center: [0, 0.42, -0.36],
        eulerXYZ: [0.72, 0, 0],
        halfExtents: [0.21, 0.04, 0.39],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis', 'thorax', 'head'],
        maxCompressionMeters: 0.01,
      },
      {
        id: 'lp_sled_plate_col',
        shape: 'box',
        center: [0, 0, 0],
        eulerXYZ: [-0.78, 0, 0],
        halfExtents: [0.32, 0.23, 0.033],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet'],
        maxCompressionMeters: 0.01,
        attachedPart: 'legPressSled',
      },
    ],
  },

  hackSquat: {
    id: 'hackSquat',
    label: '45° Linear Hack Squat Machine',
    kind: 'machine_cable_conditioning',
    categories: ['machine'],
    lazyKey: 'hackSquat',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'hs_footplate',
        shape: 'box',
        center: [0, 0.25, 0.68],
        normal: [0, Math.cos(0.72), -Math.sin(0.72)],
        eulerXYZ: [0.72, 0, 0],
        size: [0.76, 0.56, 0.056],
        supportRegions: ['feet'],
      },
      {
        id: 'hs_backrest',
        shape: 'box',
        center: [0, 0, 0],
        normal: [0, Math.sin(0.92), Math.cos(0.92)],
        eulerXYZ: [0.92, 0, 0],
        size: [0.42, 0.085, 0.76],
        supportRegions: ['thorax', 'pelvis'],
      },
    ],
    gripSockets: [
      {
        id: 'hs_handle_l',
        hand: 'L',
        localPos: [0.22, 0.28, 0.17],
        gripAxis: [0, 0.52, 0.85],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'sled',
        handleRadius: 0.017,
      },
      {
        id: 'hs_handle_r',
        hand: 'R',
        localPos: [-0.22, 0.28, 0.17],
        gripAxis: [0, 0.52, 0.85],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'sled',
        handleRadius: 0.017,
      },
    ],
    dofs: [
      {
        id: 'hack_sled_slide',
        jointType: 'slide',
        partName: 'sled',
        anchor: [0, 0.88, -0.14],
        axis: [0, Math.cos(0.66), -Math.sin(0.66)],
        range: [-0.45, 0.35],
        defaultVal: 0.12,
      },
    ],
    colliders: [
      {
        id: 'hs_footplate_col',
        shape: 'box',
        center: [0, 0.25, 0.68],
        eulerXYZ: [0.72, 0, 0],
        halfExtents: [0.38, 0.28, 0.028],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet'],
      },
      {
        id: 'hs_backpad_col',
        shape: 'box',
        center: [0, 0, 0],
        eulerXYZ: [0.92, 0, 0],
        halfExtents: [0.21, 0.043, 0.38],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['thorax', 'pelvis'],
        attachedPart: 'sled',
      },
    ],
  },

  pecDeck: {
    id: 'pecDeck',
    label: 'Commercial Pec Deck / Rear Delt Fly Machine',
    kind: 'machine_cable_conditioning',
    categories: ['machine'],
    lazyKey: 'pecDeck',
    modes: ['pec_fly', 'reverse_delt'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'pd_seat',
        shape: 'box',
        center: [0, 0.498, 0.16],
        normal: [0, 1, 0],
        size: [0.36, 0.075, 0.34],
        supportRegions: ['pelvis'],
      },
      {
        id: 'pd_backpad',
        shape: 'box',
        center: [0, 0.92, 0.059],
        normal: [0, 0, 1],
        eulerXYZ: [Math.PI / 2, 0, 0],
        size: [0.3, 0.078, 0.72],
        supportRegions: ['thorax'],
      },
    ],
    gripSockets: [
      {
        id: 'pd_grip_l',
        hand: 'L',
        localPos: [0, -0.84, 0.44],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'armL',
        handleRadius: 0.023,
      },
      {
        id: 'pd_grip_r',
        hand: 'R',
        localPos: [0, -0.84, 0.44],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'armR',
        handleRadius: 0.023,
      },
    ],
    dofs: [
      {
        id: 'pec_arm_l_yaw',
        jointType: 'hinge',
        partName: 'armL',
        anchor: [0.26, 1.82, 0.16],
        axis: [0, 1, 0],
        range: [-0.35, 3.1],
        defaultVal: 0.5,
      },
      {
        id: 'pec_arm_r_yaw',
        jointType: 'hinge',
        partName: 'armR',
        anchor: [-0.26, 1.82, 0.16],
        axis: [0, 1, 0],
        range: [-3.1, 0.35],
        defaultVal: -0.5,
      },
    ],
    colliders: [
      {
        id: 'pd_seat_col',
        shape: 'box',
        center: [0, 0.46, 0.16],
        halfExtents: [0.18, 0.038, 0.17],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
        maxCompressionMeters: 0.01,
      },
      {
        id: 'pd_backpad_col',
        shape: 'box',
        center: [0, 0.92, 0.02],
        halfExtents: [0.15, 0.36, 0.039],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['thorax'],
        maxCompressionMeters: 0.01,
      },
      {
        id: 'pd_tower_col',
        shape: 'box',
        center: [0, 0.96, -0.52],
        halfExtents: [0.28, 0.94, 0.12],
        contactPolicy: 'forbidden',
      },
    ],
  },

  legExtMachine: {
    id: 'legExtMachine',
    label: 'Seated Leg Extension / Seated Leg Curl Machine',
    kind: 'machine_cable_conditioning',
    categories: ['machine'],
    lazyKey: 'legExtMachine',
    modes: ['extension', 'seated_curl'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'lem_seat',
        shape: 'box',
        center: [0, 0.54, 0.02],
        normal: [0, 1, 0],
        size: [0.42, 0.08, 0.46],
        supportRegions: ['pelvis'],
      },
      {
        id: 'lem_backrest',
        shape: 'box',
        center: [0, 0.84, -0.26],
        normal: [0, Math.cos(1.34), Math.sin(1.34)],
        eulerXYZ: [1.34, 0, 0],
        size: [0.38, 0.08, 0.66],
        supportRegions: ['thorax'],
      },
      {
        id: 'lem_lap_pad',
        shape: 'cylinder',
        center: [0, 0.72, 0.18],
        normal: [0, -1, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        size: [0.104, 0.44, 0.104],
        supportRegions: ['knees'],
        modeFilter: 'seated_curl',
      },
    ],
    gripSockets: [
      {
        id: 'lem_grip_l',
        hand: 'L',
        localPos: [0.26, 0.54, 0.04],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.017,
      },
      {
        id: 'lem_grip_r',
        hand: 'R',
        localPos: [-0.26, 0.54, 0.04],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.017,
      },
    ],
    dofs: [
      {
        id: 'lem_arm_hinge',
        jointType: 'hinge',
        partName: 'arm',
        anchor: [0, 0.52, 0.25],
        axis: [1, 0, 0],
        range: [-1.85, 0.65],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'lem_seat_col',
        shape: 'box',
        center: [0, 0.5, 0.02],
        halfExtents: [0.21, 0.04, 0.23],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
      },
      {
        id: 'lem_roller_col',
        shape: 'capsule',
        center: [0, -0.295, 0.04],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.05,
        halfLength: 0.23,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['ankles'],
        attachedPart: 'arm',
      },
      {
        id: 'lem_stack_col',
        shape: 'box',
        center: [-0.44, 0.72, -0.06],
        halfExtents: [0.11, 0.69, 0.22],
        contactPolicy: 'forbidden',
      },
    ],
  },

  legCurlStation: {
    id: 'legCurlStation',
    label: 'Pivoting Lying Leg-Curl Lever Station',
    kind: 'machine_cable_conditioning',
    categories: ['machine'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'lc_roller',
        shape: 'cylinder',
        center: [0, 0.048, -0.34],
        normal: [0, 1, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        size: [0.092, 0.38, 0.092],
        supportRegions: ['ankles'],
      },
    ],
    dofs: [
      {
        id: 'leg_curl_hinge',
        jointType: 'hinge',
        partName: 'legCurlArm',
        anchor: [0, 0.54, -0.44],
        axis: [1, 0, 0],
        range: [0, 1.9],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'lc_roller_col',
        shape: 'capsule',
        center: [0, 0.048, -0.34],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.046,
        halfLength: 0.19,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['ankles'],
        attachedPart: 'legCurlArm',
      },
    ],
  },

  seatedMachine: {
    id: 'seatedMachine',
    label: 'Converging Press / Chest-Supported Row Machine',
    kind: 'machine_cable_conditioning',
    categories: ['machine'],
    lazyKey: 'seatedMachine',
    modes: ['chest_press', 'shoulder_press', 'row'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'sm_seat',
        shape: 'box',
        center: [0, 0.508, 0.04],
        normal: [0, 1, 0],
        size: [0.36, 0.075, 0.34],
        supportRegions: ['pelvis'],
      },
      {
        id: 'sm_backpad',
        shape: 'box',
        center: [0, 0.9, -0.13],
        normal: [0, 0.09, 0.996],
        eulerXYZ: [1.48, 0, 0],
        size: [0.32, 0.08, 0.7],
        supportRegions: ['thorax'],
        modeFilter: 'chest_press',
      },
      {
        id: 'sm_chestpad',
        shape: 'box',
        center: [0, 0.94, 0.24],
        normal: [0, 0.15, -0.989],
        eulerXYZ: [-1.42, 0, 0],
        size: [0.28, 0.08, 0.44],
        supportRegions: ['thorax'],
        modeFilter: 'row',
      },
    ],
    gripSockets: [
      {
        id: 'sm_arm_l',
        hand: 'L',
        localPos: [0, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'hinge_follow',
        attachedPart: 'armL',
        handleRadius: 0.019,
      },
      {
        id: 'sm_arm_r',
        hand: 'R',
        localPos: [0, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'hinge_follow',
        attachedPart: 'armR',
        handleRadius: 0.019,
      },
    ],
    dofs: [
      {
        id: 'sm_press_cam_l',
        jointType: 'hinge',
        partName: 'armL',
        anchor: [0.48, 1.72, -0.04],
        axis: [1, 0, 0],
        range: [-0.95, 0.85],
        defaultVal: 0,
      },
      {
        id: 'sm_press_cam_r',
        jointType: 'hinge',
        partName: 'armR',
        anchor: [-0.48, 1.72, -0.04],
        axis: [1, 0, 0],
        range: [-0.95, 0.85],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'sm_seat_col',
        shape: 'box',
        center: [0, 0.47, 0.04],
        halfExtents: [0.18, 0.038, 0.17],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
      },
      {
        id: 'sm_stack_col',
        shape: 'box',
        center: [0, 0.9, -0.48],
        halfExtents: [0.23, 0.88, 0.12],
        contactPolicy: 'forbidden',
      },
    ],
  },

  hipMachine: {
    id: 'hipMachine',
    label: 'Seated Hip Abductor / Adductor Machine',
    kind: 'machine_cable_conditioning',
    categories: ['machine'],
    lazyKey: 'hipMachine',
    modes: ['abduction', 'adduction'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'hm_seat',
        shape: 'box',
        center: [0, 0.519, -0.2],
        normal: [0, 1, 0],
        size: [0.44, 0.078, 0.42],
        supportRegions: ['pelvis'],
      },
      {
        id: 'hm_backrest',
        shape: 'box',
        center: [0, 0.82, -0.46],
        normal: [0, Math.cos(1.32), Math.sin(1.32)],
        eulerXYZ: [1.32, 0, 0],
        size: [0.38, 0.078, 0.64],
        supportRegions: ['thorax'],
      },
    ],
    gripSockets: [
      {
        id: 'hm_grip_l',
        hand: 'L',
        localPos: [0.28, 0.54, -0.14],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.016,
      },
      {
        id: 'hm_grip_r',
        hand: 'R',
        localPos: [-0.28, 0.54, -0.14],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'world_fixed',
        handleRadius: 0.016,
      },
    ],
    dofs: [
      {
        id: 'hip_arm_l_yaw',
        jointType: 'hinge',
        partName: 'armL',
        anchor: [0.12, 0.44, -0.06],
        axis: [0, 1, 0],
        range: [0, 0.95],
        defaultVal: 0.1,
      },
      {
        id: 'hip_arm_r_yaw',
        jointType: 'hinge',
        partName: 'armR',
        anchor: [-0.12, 0.44, -0.06],
        axis: [0, 1, 0],
        range: [-0.95, 0],
        defaultVal: -0.1,
      },
    ],
    colliders: [
      {
        id: 'hm_seat_col',
        shape: 'box',
        center: [0, 0.48, -0.2],
        halfExtents: [0.22, 0.039, 0.21],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
      },
      {
        id: 'hm_stack_col',
        shape: 'box',
        center: [0, 0.45, 0.66],
        halfExtents: [0.23, 0.43, 0.12],
        contactPolicy: 'forbidden',
      },
    ],
  },

  seatedCalf: {
    id: 'seatedCalf',
    label: 'Commercial Seated Calf Raise Machine',
    kind: 'machine_cable_conditioning',
    categories: ['machine'],
    lazyKey: 'seatedCalf',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'sc_seat',
        shape: 'box',
        center: [0, 0.508, -0.26],
        normal: [0, 1, 0],
        size: [0.36, 0.075, 0.32],
        supportRegions: ['pelvis'],
      },
      {
        id: 'sc_toe_block',
        shape: 'box',
        center: [0, 0.183, 0.24],
        normal: [0, 1, 0],
        size: [0.46, 0.016, 0.14],
        supportRegions: ['feet'],
      },
    ],
    gripSockets: [
      {
        id: 'sc_knee_crossbar_l',
        hand: 'L',
        localPos: [0.21, 0.28, -0.34],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'hinge_follow',
        attachedPart: 'arm',
        handleRadius: 0.022,
      },
      {
        id: 'sc_knee_crossbar_r',
        hand: 'R',
        localPos: [-0.21, 0.28, -0.34],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'hinge_follow',
        attachedPart: 'arm',
        handleRadius: 0.022,
      },
    ],
    dofs: [
      {
        id: 'seated_calf_hinge',
        jointType: 'hinge',
        partName: 'arm',
        anchor: [0, 0.36, 0.52],
        axis: [1, 0, 0],
        range: [0, 0.55],
        defaultVal: 0.12,
      },
    ],
    colliders: [
      {
        id: 'sc_seat_col',
        shape: 'box',
        center: [0, 0.47, -0.26],
        halfExtents: [0.18, 0.038, 0.16],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
      },
      {
        id: 'sc_toeblock_col',
        shape: 'box',
        center: [0, 0.1, 0.24],
        halfExtents: [0.23, 0.075, 0.07],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet'],
      },
    ],
  },

  treadmill: {
    id: 'treadmill',
    label: 'Commercial Motorized Treadmill',
    kind: 'machine_cable_conditioning',
    categories: ['cardio'],
    modes: ['flat_run', 'incline_walk'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'tm_belt_flat',
        shape: 'box',
        center: [0, 0.111, 0.02],
        normal: [0, 1, 0],
        size: [0.64, 0.11, 1.62],
        supportRegions: ['feet'],
        modeFilter: 'flat_run',
      },
      {
        id: 'tm_belt_incline',
        shape: 'box',
        center: [0, 0.216, 0.02],
        normal: [0, Math.cos(0.13), -Math.sin(0.13)],
        eulerXYZ: [-0.13, 0, 0],
        size: [0.64, 0.11, 1.62],
        supportRegions: ['feet'],
        modeFilter: 'incline_walk',
      },
    ],
    gripSockets: [
      {
        id: 'tm_front_bar',
        hand: 'both',
        localPos: [0, 0.9, 0.49],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'world_fixed',
        handleRadius: 0.016,
      },
    ],
    dofs: [
      {
        id: 'tm_incline_pitch',
        jointType: 'hinge',
        partName: 'treadmill',
        anchor: [0, 0.105, 0],
        axis: [1, 0, 0],
        range: [-0.16, 0],
        defaultVal: 0,
      },
      {
        id: 'tm_belt_phase',
        jointType: 'slide',
        partName: 'treadmillStripes',
        anchor: [0, 0.114, 0],
        axis: [0, 0, -1],
        range: [0, 1.52],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'tm_deck_col',
        shape: 'box',
        center: [0, 0.056, 0.02],
        halfExtents: [0.39, 0.055, 0.81],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet'],
      },
      {
        id: 'tm_upright_l',
        shape: 'box',
        center: [0.35, 0.51, 0.68],
        eulerXYZ: [-0.14, 0, 0],
        halfExtents: [0.029, 0.47, 0.036],
        contactPolicy: 'forbidden',
      },
      {
        id: 'tm_upright_r',
        shape: 'box',
        center: [-0.35, 0.51, 0.68],
        eulerXYZ: [-0.14, 0, 0],
        halfExtents: [0.029, 0.47, 0.036],
        contactPolicy: 'forbidden',
      },
      {
        id: 'tm_console_col',
        shape: 'box',
        center: [0, 0.97, 0.62],
        eulerXYZ: [0.38, 0, 0],
        halfExtents: [0.38, 0.065, 0.125],
        contactPolicy: 'forbidden',
      },
    ],
  },

  bike: {
    id: 'bike',
    label: 'Commercial Spin Bike',
    kind: 'machine_cable_conditioning',
    categories: ['cardio'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'bike_saddle',
        shape: 'box',
        center: [0, 0.785, -0.27],
        normal: [0, 1, 0],
        size: [0.19, 0.06, 0.28],
        supportRegions: ['pelvis'],
      },
    ],
    gripSockets: [
      {
        id: 'bike_bar_l',
        hand: 'L',
        localPos: [0.22, 1.0, 0.36],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'world_fixed',
        handleRadius: 0.019,
      },
      {
        id: 'bike_bar_r',
        hand: 'R',
        localPos: [-0.22, 1.0, 0.36],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'world_fixed',
        handleRadius: 0.019,
      },
    ],
    dofs: [
      {
        id: 'bike_crank_angle',
        jointType: 'hinge',
        partName: 'bikeCranks',
        anchor: [0, 0.32, 0.06],
        axis: [1, 0, 0],
        range: [-Math.PI * 2, Math.PI * 2],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'bike_saddle_col',
        shape: 'box',
        center: [0, 0.755, -0.27],
        halfExtents: [0.095, 0.032, 0.14],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
      },
      {
        id: 'bike_flywheel_col',
        shape: 'cylinder',
        center: [0, 0.34, 0.44],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.245,
        halfLength: 0.037,
        contactPolicy: 'forbidden',
      },
    ],
  },

  assaultBike: {
    id: 'assaultBike',
    label: 'Assault Air Bike',
    kind: 'machine_cable_conditioning',
    categories: ['cardio'],
    lazyKey: 'assaultBike',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'ab_saddle',
        shape: 'box',
        center: [0, 0.806, -0.29],
        normal: [0, 1, 0],
        size: [0.196, 0.064, 0.284],
        supportRegions: ['pelvis'],
      },
    ],
    gripSockets: [
      {
        id: 'ab_arm_l',
        hand: 'L',
        localPos: [0, 0.72, -0.14],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'armL',
        handleRadius: 0.022,
      },
      {
        id: 'ab_arm_r',
        hand: 'R',
        localPos: [0, 0.72, -0.14],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'hinge_follow',
        attachedPart: 'armR',
        handleRadius: 0.022,
      },
    ],
    dofs: [
      {
        id: 'ab_crank_angle',
        jointType: 'hinge',
        partName: 'cranks',
        anchor: [0, 0.32, 0.04],
        axis: [1, 0, 0],
        range: [-Math.PI * 2, Math.PI * 2],
        defaultVal: 0,
      },
      {
        id: 'ab_arm_l_swing',
        jointType: 'hinge',
        partName: 'armL',
        anchor: [0.25, 0.44, 0.44],
        axis: [1, 0, 0],
        range: [-0.35, 0.35],
        defaultVal: 0,
      },
      {
        id: 'ab_arm_r_swing',
        jointType: 'hinge',
        partName: 'armR',
        anchor: [-0.25, 0.44, 0.44],
        axis: [1, 0, 0],
        range: [-0.35, 0.35],
        defaultVal: 0,
      },
    ],
    colliders: [
      {
        id: 'ab_saddle_col',
        shape: 'box',
        center: [0, 0.77, -0.29],
        halfExtents: [0.098, 0.032, 0.142],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
      },
      {
        id: 'ab_fan_col',
        shape: 'cylinder',
        center: [0, 0.44, 0.44],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.3,
        halfLength: 0.063,
        contactPolicy: 'forbidden',
      },
    ],
  },

  rower: {
    id: 'rower',
    label: 'Concept-Style Rowing Ergometer',
    kind: 'machine_cable_conditioning',
    categories: ['cardio'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'rw_seat',
        shape: 'box',
        center: [0, 0.383, 0],
        normal: [0, 1, 0],
        size: [0.28, 0.056, 0.24],
        supportRegions: ['pelvis'],
      },
      {
        id: 'rw_foot_stretcher',
        shape: 'box',
        center: [0, 0.3, 0.58],
        normal: [0, Math.cos(0.65), -Math.sin(0.65)],
        eulerXYZ: [0.65, 0, 0],
        size: [0.38, 0.22, 0.028],
        supportRegions: ['feet'],
      },
    ],
    gripSockets: [
      {
        id: 'rw_handle_l',
        hand: 'L',
        localPos: [0.16, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'cable_tension',
        attachedPart: 'rowerHandle',
        handleRadius: 0.017,
      },
      {
        id: 'rw_handle_r',
        hand: 'R',
        localPos: [-0.16, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'cable_tension',
        attachedPart: 'rowerHandle',
        handleRadius: 0.017,
      },
    ],
    dofs: [
      {
        id: 'rower_seat_slide',
        jointType: 'slide',
        partName: 'rowerSeat',
        anchor: [0, 0.355, 0],
        axis: [0, 0, 1],
        range: [-0.55, 0.25],
        defaultVal: -0.2,
      },
    ],
    cableAnchors: [{ id: 'rw_pulley', label: 'Flywheel Pulley', localPos: [0, 0.56, 0.72] }],
    segmentClearanceRule: {
      minBodyCapsuleClearanceMeters: 0.02,
      exemptRegions: ['hands'],
      maxSegments: 1,
    },
    colliders: [
      {
        id: 'rw_rail_col',
        shape: 'box',
        center: [0, 0.28, -0.04],
        halfExtents: [0.06, 0.036, 0.83],
        contactPolicy: 'forbidden',
      },
      {
        id: 'rw_seat_col',
        shape: 'box',
        center: [0, 0.355, 0],
        halfExtents: [0.14, 0.028, 0.12],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['pelvis'],
        attachedPart: 'rowerSeat',
      },
      {
        id: 'rw_flywheel_col',
        shape: 'cylinder',
        center: [0, 0.44, 0.84],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.245,
        halfLength: 0.072,
        contactPolicy: 'forbidden',
      },
    ],
  },

  skiErg: {
    id: 'skiErg',
    label: 'Concept-Style SkiErg Tower',
    kind: 'machine_cable_conditioning',
    categories: ['cardio'],
    lazyKey: 'skiErg',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'ski_deck',
        shape: 'box',
        center: [0, 0.058, -0.02],
        normal: [0, 1, 0],
        size: [0.58, 0.012, 1.06],
        supportRegions: ['feet'],
      },
    ],
    gripSockets: [
      {
        id: 'ski_handle_l',
        hand: 'L',
        localPos: [0, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        attachedPart: 'handleL',
        handleRadius: 0.017,
      },
      {
        id: 'ski_handle_r',
        hand: 'R',
        localPos: [0, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        attachedPart: 'handleR',
        handleRadius: 0.017,
      },
    ],
    cableAnchors: [
      { id: 'ski_pulley_l', label: 'Left Top Sheave', localPos: [0.2, 2.04, 0.7] },
      { id: 'ski_pulley_r', label: 'Right Top Sheave', localPos: [-0.2, 2.04, 0.7] },
    ],
    segmentClearanceRule: {
      minBodyCapsuleClearanceMeters: 0.02,
      exemptRegions: ['hands', 'forearms'],
      maxSegments: 2,
    },
    colliders: [
      {
        id: 'ski_deck_col',
        shape: 'box',
        center: [0, 0.024, 0.15],
        halfExtents: [0.35, 0.024, 0.73],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet'],
      },
      {
        id: 'ski_col_l',
        shape: 'box',
        center: [0.22, 1.06, 0.8],
        halfExtents: [0.031, 1.04, 0.038],
        contactPolicy: 'forbidden',
      },
      {
        id: 'ski_col_r',
        shape: 'box',
        center: [-0.22, 1.06, 0.8],
        halfExtents: [0.031, 1.04, 0.038],
        contactPolicy: 'forbidden',
      },
    ],
  },

  battleRopes: {
    id: 'battleRopes',
    label: 'Heavy Conditioning Battle Ropes',
    kind: 'machine_cable_conditioning',
    categories: ['battle ropes', 'cardio'],
    lazyKey: 'battleRopes',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'br_grip_l',
        hand: 'L',
        localPos: [0.24, 0.88, 0.18],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        handleRadius: 0.022,
      },
      {
        id: 'br_grip_r',
        hand: 'R',
        localPos: [-0.24, 0.88, 0.18],
        gripAxis: [0, 0, 1],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        handleRadius: 0.022,
      },
    ],
    cableAnchors: [
      { id: 'br_anchor_l', label: 'Left Anchor Post', localPos: [0.04, 0.14, 1.48] },
      { id: 'br_anchor_r', label: 'Right Anchor Post', localPos: [-0.04, 0.14, 1.48] },
    ],
    segmentClearanceRule: {
      minBodyCapsuleClearanceMeters: 0.03,
      exemptRegions: ['hands'],
      maxSegments: 24,
    },
    colliders: [
      {
        id: 'br_anchor_post',
        shape: 'cylinder',
        center: [0, 0.19, 1.48],
        radius: 0.052,
        halfLength: 0.17,
        contactPolicy: 'forbidden',
      },
    ],
  },

  jumpRope: {
    id: 'jumpRope',
    label: 'Speed Jump Rope',
    kind: 'machine_cable_conditioning',
    categories: ['cardio'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'jr_handle_l',
        hand: 'L',
        localPos: [0, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'rigid_weld',
        attachedPart: 'jumpRopeHandleL',
        handleRadius: 0.015,
      },
      {
        id: 'jr_handle_r',
        hand: 'R',
        localPos: [0, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'rigid_weld',
        attachedPart: 'jumpRopeHandleR',
        handleRadius: 0.015,
      },
    ],
    segmentClearanceRule: {
      minBodyCapsuleClearanceMeters: 0.02,
      exemptRegions: ['hands'],
      maxSegments: 18,
    },
    colliders: [
      {
        id: 'jr_handle_l_col',
        shape: 'capsule',
        center: [0, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.015,
        halfLength: 0.073,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
        attachedPart: 'jumpRopeHandleL',
      },
      {
        id: 'jr_handle_r_col',
        shape: 'capsule',
        center: [0, 0, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.015,
        halfLength: 0.073,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
        attachedPart: 'jumpRopeHandleR',
      },
    ],
  },

  cableTower: {
    id: 'cableTower',
    label: 'Commercial Cable Tower + 4 Swappable Attachments',
    kind: 'machine_cable_conditioning',
    categories: ['cable'],
    modes: ['cableHandle', 'cableDHandle', 'cableVGrip', 'cableRope', 'ankle_strap'],
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    supportSurfaces: [
      {
        id: 'ct_lat_thigh_pad',
        shape: 'cylinder',
        center: [0, 0.63, 0.25],
        normal: [0, -1, 0],
        eulerXYZ: [0, 0, Math.PI / 2],
        size: [0.104, 0.48, 0.104],
        supportRegions: ['knees'],
        modeFilter: 'lat_pulldown',
      },
      {
        id: 'ct_footplate_l',
        shape: 'box',
        center: [0.155, 0.227, 0.605],
        normal: [0, Math.sin(0.42), -Math.cos(0.42)],
        eulerXYZ: [0.42, 0, 0],
        size: [0.145, 0.3, 0.026],
        supportRegions: ['feet'],
        modeFilter: 'cable_row',
      },
      {
        id: 'ct_footplate_r',
        shape: 'box',
        center: [-0.155, 0.227, 0.605],
        normal: [0, Math.sin(0.42), -Math.cos(0.42)],
        eulerXYZ: [0.42, 0, 0],
        size: [0.145, 0.3, 0.026],
        supportRegions: ['feet'],
        modeFilter: 'cable_row',
      },
    ],
    gripSockets: [
      {
        id: 'ct_lat_bar_l',
        hand: 'L',
        localPos: [0.3, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'cable_tension',
        attachedPart: 'cableHandle',
        handleRadius: 0.018,
      },
      {
        id: 'ct_lat_bar_r',
        hand: 'R',
        localPos: [-0.3, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'pronated_bar',
        couplingMode: 'cable_tension',
        attachedPart: 'cableHandle',
        handleRadius: 0.018,
      },
      {
        id: 'ct_d_handle',
        hand: 'either',
        localPos: [0, 0, 0],
        gripAxis: [1, 0, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        attachedPart: 'cableDHandle',
        handleRadius: 0.0145,
      },
      {
        id: 'ct_vgrip_l',
        hand: 'L',
        localPos: [0.095, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        attachedPart: 'cableVGrip',
        handleRadius: 0.016,
      },
      {
        id: 'ct_vgrip_r',
        hand: 'R',
        localPos: [-0.095, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        attachedPart: 'cableVGrip',
        handleRadius: 0.016,
      },
      {
        id: 'ct_rope_l',
        hand: 'L',
        localPos: [0.14, -0.25, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        attachedPart: 'cableRope',
        handleRadius: 0.014,
      },
      {
        id: 'ct_rope_r',
        hand: 'R',
        localPos: [-0.14, -0.25, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        attachedPart: 'cableRope',
        handleRadius: 0.014,
      },
    ],
    dofs: [
      {
        id: 'weight_stack_y',
        jointType: 'slide',
        partName: 'cableStack',
        anchor: [0, 0.36, 1.08],
        axis: [0, 1, 0],
        range: [0, 0.9],
        defaultVal: 0,
      },
    ],
    cableAnchors: [
      { id: 'topPulley', label: 'Overhead Lat Pulley', localPos: [0, 2.06, 0.76] },
      { id: 'midPulley', label: 'Chest/Face Mid Pulley', localPos: [0, 1.46, 0.98] },
      { id: 'lowPulley', label: 'Low Pulley', localPos: [0, 0.72, 0.98] },
      { id: 'floorPulley', label: 'Floor Curl/Row Pulley', localPos: [0, 0.2, 0.98] },
    ],
    segmentClearanceRule: {
      minBodyCapsuleClearanceMeters: 0.025,
      exemptRegions: ['hands', 'forearms', 'ankles'],
      maxSegments: 2,
    },
    colliders: [
      {
        id: 'ct_upright_l',
        shape: 'box',
        center: [0.34, 1.09, 1.08],
        halfExtents: [0.031, 1.09, 0.031],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
      {
        id: 'ct_upright_r',
        shape: 'box',
        center: [-0.34, 1.09, 1.08],
        halfExtents: [0.031, 1.09, 0.031],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands'],
      },
      {
        id: 'ct_base',
        shape: 'box',
        center: [0, 0.034, 1.08],
        halfExtents: [0.4, 0.033, 0.24],
        contactPolicy: 'forbidden',
      },
      {
        id: 'ct_stack_col',
        shape: 'box',
        center: [0, 0, 0],
        halfExtents: [0.19, 0.16, 0.07],
        contactPolicy: 'forbidden',
        attachedPart: 'cableStack',
      },
      {
        id: 'lat_pad',
        shape: 'capsule',
        center: [0, 0.63, 0.25],
        eulerXYZ: [0, 0, Math.PI / 2],
        radius: 0.052,
        halfLength: 0.19,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['knees'],
        maxCompressionMeters: 0.01,
        attachedPart: 'latThighPad',
        modeFilter: 'lat_pulldown',
      },
      {
        id: 'ct_lat_boom',
        shape: 'box',
        center: [0, 0.63, 0.39],
        halfExtents: [0.027, 0.024, 0.15],
        contactPolicy: 'forbidden',
        attachedPart: 'latThighPad',
        modeFilter: 'lat_pulldown',
      },
      {
        id: 'ct_lat_post',
        shape: 'box',
        center: [0, 0.3175, 0.52],
        halfExtents: [0.026, 0.3175, 0.026],
        contactPolicy: 'forbidden',
        attachedPart: 'latThighPad',
        modeFilter: 'lat_pulldown',
      },
      {
        id: 'ct_lat_base',
        shape: 'box',
        center: [0, 0.022, 0.79],
        halfExtents: [0.03, 0.021, 0.29],
        contactPolicy: 'forbidden',
        attachedPart: 'latThighPad',
        modeFilter: 'lat_pulldown',
      },
      {
        id: 'foot_plate_l',
        shape: 'box',
        center: [0.155, 0.22, 0.62],
        eulerXYZ: [0.42, 0, 0],
        halfExtents: [0.0725, 0.15, 0.013],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet'],
        maxCompressionMeters: 0.01,
        attachedPart: 'cableFootPlate',
        modeFilter: 'cable_row',
      },
      {
        id: 'foot_plate_r',
        shape: 'box',
        center: [-0.155, 0.22, 0.62],
        eulerXYZ: [0.42, 0, 0],
        halfExtents: [0.0725, 0.15, 0.013],
        contactPolicy: 'contact_allowed',
        allowedRegions: ['feet'],
        maxCompressionMeters: 0.01,
        attachedPart: 'cableFootPlate',
        modeFilter: 'cable_row',
      },
      {
        id: 'ct_fp_cross',
        shape: 'box',
        center: [0, 0.08, 0.59],
        halfExtents: [0.18, 0.023, 0.025],
        contactPolicy: 'forbidden',
        attachedPart: 'cableFootPlate',
        modeFilter: 'cable_row',
      },
      {
        id: 'ct_fp_base',
        shape: 'box',
        center: [0, 0.04, 0.82],
        halfExtents: [0.0375, 0.026, 0.25],
        contactPolicy: 'forbidden',
        attachedPart: 'cableFootPlate',
        modeFilter: 'cable_row',
      },
    ],
  },

  cableCrossover: {
    id: 'cableCrossover',
    label: 'Dual-Column Cable Crossover / Functional Trainer',
    kind: 'machine_cable_conditioning',
    categories: ['cable'],
    lazyKey: 'cableCrossover',
    defaultPose: { position: [0, 0, 0], eulerXYZ: [0, 0, 0] },
    gripSockets: [
      {
        id: 'ccx_handle_l',
        hand: 'L',
        localPos: [0, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        attachedPart: 'handleL',
        handleRadius: 0.016,
      },
      {
        id: 'ccx_handle_r',
        hand: 'R',
        localPos: [0, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        attachedPart: 'handleR',
        handleRadius: 0.016,
      },
    ],
    dofs: [
      {
        id: 'pulley_height_l',
        jointType: 'slide',
        partName: 'pulleyL',
        anchor: [1.04, 0, -0.06],
        axis: [0, 1, 0],
        range: [0.22, 2.02],
        defaultVal: 1.72,
      },
      {
        id: 'pulley_height_r',
        jointType: 'slide',
        partName: 'pulleyR',
        anchor: [-1.04, 0, -0.06],
        axis: [0, 1, 0],
        range: [0.22, 2.02],
        defaultVal: 1.72,
      },
    ],
    cableAnchors: [
      { id: 'ccx_pulley_l', label: 'Left Trolley Sheave', localPos: [1.04, 1.72, -0.06] },
      { id: 'ccx_pulley_r', label: 'Right Trolley Sheave', localPos: [-1.04, 1.72, -0.06] },
    ],
    segmentClearanceRule: {
      minBodyCapsuleClearanceMeters: 0.025,
      exemptRegions: ['hands', 'forearms'],
      maxSegments: 2,
    },
    colliders: [
      {
        id: 'ccx_col_l',
        shape: 'box',
        center: [1.08, 1.12, -0.18],
        halfExtents: [0.038, 1.12, 0.038],
        contactPolicy: 'forbidden',
      },
      {
        id: 'ccx_col_r',
        shape: 'box',
        center: [-1.08, 1.12, -0.18],
        halfExtents: [0.038, 1.12, 0.038],
        contactPolicy: 'forbidden',
      },
      {
        id: 'ccx_arch',
        shape: 'box',
        center: [0, 2.22, -0.18],
        halfExtents: [1.15, 0.038, 0.04],
        contactPolicy: 'forbidden',
      },
    ],
  },

  resistanceBand: {
    id: 'resistanceBand',
    label: 'Dynamic Elastic Resistance Band (4-Segment Span)',
    kind: 'machine_cable_conditioning',
    categories: ['bands'],
    lazyKey: 'resistanceBand',
    modes: ['hand_span', 'thigh_loop'],
    gripSockets: [
      {
        id: 'band_grip_l',
        hand: 'L',
        localPos: [0.22, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        handleRadius: 0.011,
      },
      {
        id: 'band_grip_r',
        hand: 'R',
        localPos: [-0.22, 0, 0],
        gripAxis: [0, 1, 0],
        defaultProfile: 'neutral_grip',
        couplingMode: 'cable_tension',
        handleRadius: 0.011,
      },
    ],
    segmentClearanceRule: {
      minBodyCapsuleClearanceMeters: 0.02,
      exemptRegions: ['hands', 'knees'],
      maxSegments: 4,
    },
    colliders: [
      {
        id: 'band_seg_proxy',
        shape: 'capsule',
        center: [0, 0, 0],
        radius: 0.011,
        halfLength: 0.25,
        contactPolicy: 'contact_allowed',
        allowedRegions: ['hands', 'knees'],
      },
    ],
  },
};

export const ALL_EQUIPMENT_STATION_IDS = Object.keys(
  EQUIPMENT_INTERACTION_SPECS,
) as readonly EquipmentStationId[];

/**
 * Maps every one of the 21 `EquipmentCategory` values to its primary physical interaction stations.
 */
export const EQUIPMENT_CATEGORY_TO_STATIONS: Record<
  EquipmentCategory,
  readonly EquipmentStationId[]
> = {
  barbell: ['barbell', 'flatBench', 'benchRack', 'inclineBench', 'declineBench', 'weightPlate'],
  dumbbells: ['dumbbellL', 'dumbbellR', 'flatBench', 'inclineBench', 'declineBench'],
  bodyweight: [
    'floorMat',
    'flatBench',
    'studioWall',
    'calfBlock',
    'romanChair',
    'captainsChair',
    'nordicAnchor',
  ],
  cable: ['cableTower', 'cableCrossover'],
  machine: [
    'smithRack',
    'legPress',
    'hackSquat',
    'pecDeck',
    'legExtMachine',
    'legCurlStation',
    'seatedMachine',
    'hipMachine',
    'seatedCalf',
  ],
  kettlebell: ['kettlebell', 'kettlebellR'],
  'pull-up bar': ['pullupRig'],
  'dip bars': ['dipBars'],
  cardio: ['treadmill', 'bike', 'assaultBike', 'rower', 'skiErg', 'jumpRope', 'battleRopes'],
  'ez-bar': ['ezBar', 'preacherBench', 'flatBench', 'declineBench'],
  'trap bar': ['trapBar'],
  landmine: ['landmine'],
  bands: ['resistanceBand'],
  rings: ['gymRings'],
  'plyo box': ['plyoBox'],
  'medicine ball': ['medicineBall'],
  'stability ball': ['swissBall'],
  'ab wheel': ['abWheel'],
  'battle ropes': ['battleRopes'],
  sled: ['prowlerSled'],
  'foam roller': ['foamRoller'],
};

function applyTransform6(
  obj: THREE.Object3D,
  t6: NonNullable<EquipmentTrackFrameState['transform6']>,
) {
  obj.position.set(t6.pos[0], t6.pos[1], t6.pos[2]);
  obj.quaternion.set(t6.quat[0], t6.quat[1], t6.quat[2], t6.quat[3]);
}

/**
 * Applies a single station's `EquipmentTrackFrameState` to `EquipmentSet`.
 * Activates the station (eager or via `eq.use(...)`), configures modes, and drives DOFs.
 */
export function applySingleEquipmentState(
  eq: EquipmentSet,
  spec: EquipmentInteractionSpec,
  state: EquipmentTrackFrameState,
  options?: { cycle01?: number },
): void {
  const dof = (key: string, fallback = 0): number => state.scalarDofs?.[key] ?? fallback;

  switch (spec.id) {
    case 'floorMat':
      eq.floorMat.visible = true;
      applyBaseTransform(eq.floorMat, state.rootTransform, spec.defaultPose);
      break;
    case 'flatBench':
      eq.flatBench.visible = true;
      applyRootTransform(eq.flatBench, state.rootTransform);
      if (state.mode === 'elevated') {
        eq.setFlatBenchElevated(true);
      }
      break;
    case 'benchRack':
      eq.benchRack.visible = true;
      applyRootTransform(eq.benchRack, state.rootTransform);
      break;
    case 'inclineBench':
      eq.inclineBench.visible = true;
      applyRootTransform(eq.inclineBench, state.rootTransform);
      if (state.mode === 'upright' || state.mode === 'incline') {
        eq.setInclineBenchAngle(state.mode);
      }
      break;
    case 'calfBlock':
      eq.calfBlock.visible = true;
      applyBaseTransform(eq.calfBlock, state.rootTransform, spec.defaultPose);
      break;
    case 'barbell':
      eq.barbell.visible = true;
      if (state.transform6) applyTransform6(eq.barbell, state.transform6);
      else if (state.handTargetL && state.handTargetR) {
        positionBarBetween(eq.barbell, vec3(state.handTargetR), vec3(state.handTargetL));
      } else {
        applyRootTransform(eq.barbell, state.rootTransform);
      }
      break;
    case 'dumbbellL':
      eq.dumbbellL.visible = true;
      if (state.transform6) applyTransform6(eq.dumbbellL, state.transform6);
      else applyRootTransform(eq.dumbbellL, state.rootTransform);
      break;
    case 'dumbbellR':
      eq.dumbbellR.visible = true;
      if (state.transform6) applyTransform6(eq.dumbbellR, state.transform6);
      else applyRootTransform(eq.dumbbellR, state.rootTransform);
      break;
    case 'kettlebell':
      eq.kettlebell.visible = true;
      if (state.transform6) applyTransform6(eq.kettlebell, state.transform6);
      else applyRootTransform(eq.kettlebell, state.rootTransform);
      break;
    case 'pullupRig':
      eq.pullupRig.visible = true;
      applyRootTransform(eq.pullupRig, state.rootTransform);
      break;
    case 'dipBars':
      eq.dipBars.visible = true;
      applyRootTransform(eq.dipBars, state.rootTransform);
      break;
    case 'legCurlStation':
      eq.legCurlStation.visible = true;
      applyRootTransform(eq.legCurlStation, state.rootTransform);
      eq.legCurlArm.rotation.x = dof('leg_curl_hinge', 0);
      break;
    case 'legPress': {
      eq.legPress.visible = true;
      applyRootTransform(eq.legPress, state.rootTransform);
      const slideT = dof('sled_slide', 0.28);
      eq.legPressSled.position.set(
        0,
        0.595 + slideT * Math.cos(0.78),
        0.412 + slideT * Math.sin(0.78),
      );
      break;
    }
    case 'treadmill': {
      eq.treadmill.visible = true;
      applyRootTransform(eq.treadmill, state.rootTransform);
      if (state.mode === 'incline_walk') {
        eq.treadmill.position.y = state.rootTransform?.pos[1] ?? 0.105;
        eq.treadmill.rotation.x = dof('tm_incline_pitch', -0.13);
      }
      const cyc = state.cyclePhase ?? 0;
      const travel = state.mode === 'incline_walk' ? 0.95 : 1.52;
      eq.treadmillStripes.forEach((s, idx) => {
        s.position.z = ((((-0.6 + idx * 0.38 - cyc * travel) % 1.52) + 1.52) % 1.52) - 0.72;
      });
      break;
    }
    case 'bike': {
      eq.bike.visible = true;
      applyRootTransform(eq.bike, state.rootTransform);
      const ph = dof('bike_crank_angle', (state.cyclePhase ?? 0) * Math.PI * 2);
      eq.bikeWheel.rotation.x = ph * 2;
      eq.bikeCranks.rotation.x = -ph;
      eq.bikePedalL.rotation.x = ph;
      eq.bikePedalR.rotation.x = ph;
      break;
    }
    case 'rower': {
      eq.rower.visible = true;
      applyRootTransform(eq.rower, state.rootTransform);
      eq.rowerSeat.position.z = dof('rower_seat_slide', -0.2);
      if (state.handTargetL && state.handTargetR) {
        const hL = vec3(state.handTargetL);
        const hR = vec3(state.handTargetR);
        positionBarBetween(eq.rowerHandle, hR, hL);
        updateLinePoints(eq.rowerChain, [
          new THREE.Vector3(0, 0.56, 0.72),
          new THREE.Vector3(0, hL.y, hL.z + 0.02),
        ]);
      }
      break;
    }
    case 'jumpRope': {
      eq.jumpRopeLine.visible = true;
      eq.jumpRopeHandleL.visible = true;
      eq.jumpRopeHandleR.visible = true;
      const hL = state.handTargetL ? vec3(state.handTargetL) : new THREE.Vector3(0.32, 0.94, 0.16);
      const hR = state.handTargetR ? vec3(state.handTargetR) : new THREE.Vector3(-0.32, 0.94, 0.16);
      eq.jumpRopeHandleL.position.copy(hL);
      eq.jumpRopeHandleL.rotation.set(0, -0.18, -0.18);
      eq.jumpRopeHandleR.position.copy(hR);
      eq.jumpRopeHandleR.rotation.set(0, Math.PI + 0.18, 0.18);
      if (state.worldPoints && state.worldPoints.length >= 2) {
        updateLinePoints(eq.jumpRopeLine, state.worldPoints.map(vec3));
      } else {
        const phase01 =
          state.cyclePhase ??
          options?.cycle01 ??
          THREE.MathUtils.clamp(((hL.y + hR.y) * 0.5 - 0.9) / 0.12, 0, 1);
        const ropeAng = phase01 * Math.PI * 2 - Math.PI / 2;
        const midY = (hL.y + hR.y) * 0.5;
        const radius = Math.max(0.45, midY - 0.02);
        const ropePts: THREE.Vector3[] = [];
        const steps = 18;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const arch = Math.sin(u * Math.PI);
          const p = new THREE.Vector3().lerpVectors(hR, hL, u);
          p.y = Math.max(0.02, p.y + Math.sin(ropeAng) * arch * radius);
          p.z += Math.cos(ropeAng) * arch * radius;
          ropePts.push(p);
        }
        updateLinePoints(eq.jumpRopeLine, ropePts);
      }
      break;
    }
    case 'cableTower': {
      eq.cableTower.visible = true;
      applyBaseTransform(eq.cableTower, state.rootTransform, spec.defaultPose);
      eq.cableStack.position.y = 0.36 + dof('weight_stack_y', 0);
      if (state.showLatThighPad) eq.latThighPad.visible = true;
      if (state.showCableFootPlate) eq.cableFootPlate.visible = true;
      const pulleyMap = {
        topPulley: new THREE.Vector3(0, 2.06, 0.76),
        midPulley: new THREE.Vector3(0, 1.46, 0.98),
        lowPulley: new THREE.Vector3(0, 0.72, 0.98),
        floorPulley: new THREE.Vector3(0, 0.2, 0.98),
      };
      const att = state.cableAttachment ?? 'cableHandle';
      const pulleyLocal =
        pulleyMap[state.cablePulleyId ?? (att === 'ankle_strap' ? 'lowPulley' : 'topPulley')];
      if (att === 'cableDHandle' && state.handTargetR) {
        positionCableDHandle(eq, pulleyLocal, toTowerLocal(eq, vec3(state.handTargetR)));
      } else if (att === 'cableDHandle' && state.handTargetL) {
        positionCableDHandle(eq, pulleyLocal, toTowerLocal(eq, vec3(state.handTargetL)));
      } else if (att === 'cableRope' && state.handTargetL && state.handTargetR) {
        const hL = toTowerLocal(eq, vec3(state.handTargetL));
        const hR = toTowerLocal(eq, vec3(state.handTargetR));
        const swivel = _vA.lerpVectors(hL, hR, 0.5).add(new THREE.Vector3(0, 0.14, 0));
        positionCableRope(eq, swivel.clone(), hL, hR);
        positionCableStrands(eq.cableStrands, [pulleyLocal, swivel]);
      } else if (att === 'cableVGrip' && state.handTargetL && state.handTargetR) {
        eq.cableVGrip.visible = true;
        const mid = _vA.lerpVectors(
          toTowerLocal(eq, vec3(state.handTargetL)),
          toTowerLocal(eq, vec3(state.handTargetR)),
          0.5,
        );
        eq.cableVGrip.position.copy(mid);
        positionCableStrands(eq.cableStrands, [pulleyLocal, mid.clone()]);
      } else if (att === 'cableHandle' && state.handTargetL && state.handTargetR) {
        eq.cableHandle.visible = true;
        const hL = toTowerLocal(eq, vec3(state.handTargetL));
        const hR = toTowerLocal(eq, vec3(state.handTargetR));
        positionBarBetween(eq.cableHandle, hR, hL);
        positionCableStrands(eq.cableStrands, [pulleyLocal, eq.cableHandle.position]);
      } else if (att === 'ankle_strap') {
        const targetWorld = state.worldPoints?.[0] ?? state.handTargetR ?? state.handTargetL;
        if (targetWorld) {
          positionCableStrands(eq.cableStrands, [pulleyLocal, toTowerLocal(eq, vec3(targetWorld))]);
        } else {
          const stackPull = dof('weight_stack_y', 0);
          const ankleFallback = new THREE.Vector3(
            -0.14,
            0.12 + stackPull * 0.55,
            0.44 - stackPull * 1.15,
          );
          positionCableStrands(eq.cableStrands, [pulleyLocal, ankleFallback]);
        }
      }
      break;
    }
    case 'declineBench':
    case 'preacherBench':
    case 'plyoBox':
    case 'studioWall':
    case 'romanChair':
    case 'captainsChair':
    case 'nordicAnchor':
    case 'ezBar':
    case 'trapBar':
    case 'kettlebellR':
    case 'medicineBall':
    case 'weightPlate': {
      const station = eq.use(spec.id);
      if (state.transform6) applyTransform6(station.root, state.transform6);
      else applyBaseTransform(station.root, state.rootTransform, spec.defaultPose);
      break;
    }
    case 'foamRoller': {
      const fr = eq.use('foamRoller');
      applyBaseTransform(fr.root, state.rootTransform, spec.defaultPose);
      if (state.transform6) {
        applyTransform6(fr.root, state.transform6);
      } else {
        const dz = dof('roller_slide_z', 0);
        if (dz !== 0) {
          fr.root.translateZ(dz);
          fr.root.rotation.x += dz / 0.075;
        }
      }
      break;
    }
    case 'swissBall': {
      const sb = eq.use('swissBall');
      applyBaseTransform(sb.root, state.rootTransform, spec.defaultPose);
      if (state.transform6) {
        applyTransform6(sb.root, state.transform6);
      } else {
        const dz = dof('swiss_ball_slide_z', 0);
        if (dz !== 0) {
          sb.root.translateZ(dz);
          sb.root.rotation.x += dz / 0.32;
        }
      }
      break;
    }
    case 'prowlerSled': {
      const ps = eq.use('prowlerSled');
      applyBaseTransform(ps.root, state.rootTransform, spec.defaultPose);
      if (state.transform6) {
        applyTransform6(ps.root, state.transform6);
      } else {
        const dz = dof('sled_drive_z', 0);
        if (dz !== 0) {
          ps.root.translateZ(dz);
        }
      }
      break;
    }
    case 'landmine': {
      const lm = eq.use('landmine');
      applyBaseTransform(lm.root, state.rootTransform, spec.defaultPose);
      lm.tBarHandle.visible = Boolean(state.showTBarHandle || state.mode === 't_bar_row');
      if (state.worldPoints && state.worldPoints.length >= 1) {
        lm.root.updateMatrixWorld(true);
        const localTip = lm.root.worldToLocal(vec3(state.worldPoints[0]));
        positionLandmineTo(lm, localTip);
      } else {
        const pitch = dof('landmine_pitch', -0.35);
        const yaw = dof('landmine_yaw', 0);
        lm.bar.rotation.set(pitch, yaw, 0);
      }
      break;
    }
    case 'abWheel': {
      const aw = eq.use('abWheel');
      applyBaseTransform(aw.root, state.rootTransform, spec.defaultPose);
      if (state.transform6) {
        applyTransform6(aw.root, state.transform6);
      } else {
        const dz = dof('ab_roll_z', 0);
        if (dz !== 0) {
          aw.root.translateZ(dz);
        }
        aw.wheel.rotation.x = dof('ab_wheel_spin', dz / 0.092);
      }
      break;
    }
    case 'gymRings': {
      const rings = eq.use('gymRings');
      applyRootTransform(rings.root, state.rootTransform);
      if (state.handTargetL && state.handTargetR) {
        positionRingsAt(
          rings,
          rings.root.worldToLocal(vec3(state.handTargetL)),
          rings.root.worldToLocal(vec3(state.handTargetR)),
        );
      }
      break;
    }
    case 'smithRack': {
      const smith = eq.use('smithRack');
      applyRootTransform(smith.root, state.rootTransform);
      smith.bar.position.y = dof('smith_bar_slide_y', 1.2);
      if (state.showSafetyPins !== undefined) smith.safetyPins.visible = state.showSafetyPins;
      if (state.showPlates !== undefined) smith.plates.visible = state.showPlates;
      break;
    }
    case 'hackSquat': {
      const hack = eq.use('hackSquat');
      applyRootTransform(hack.root, state.rootTransform);
      const t = dof('hack_sled_slide', 0);
      hack.sled.position.set(0, 0.88 + t * Math.cos(0.66), -0.14 - t * Math.sin(0.66));
      break;
    }
    case 'pecDeck': {
      const pd = eq.use('pecDeck');
      applyBaseTransform(pd.root, state.rootTransform, spec.defaultPose);
      const armL = dof('pec_arm_l_yaw', 0.5);
      pd.armL.rotation.y = armL;
      pd.armR.rotation.y = dof('pec_arm_r_yaw', -armL);
      break;
    }
    case 'legExtMachine': {
      const legM = eq.use('legExtMachine');
      applyRootTransform(legM.root, state.rootTransform);
      legM.lapPad.visible = Boolean(state.showLapPad || state.mode === 'seated_curl');
      legM.arm.rotation.x = dof('lem_arm_hinge', 0);
      break;
    }
    case 'seatedMachine': {
      const mach = eq.use('seatedMachine');
      applyRootTransform(mach.root, state.rootTransform);
      const mode =
        (state.mode as 'chest_press' | 'shoulder_press' | 'row' | undefined) ?? 'chest_press';
      mach.backPad.visible = mode !== 'row';
      mach.chestPad.visible = mode === 'row';
      if (state.handTargetL && state.handTargetR) {
        positionSeatedMachineArms(mach, vec3(state.handTargetL), vec3(state.handTargetR), mode);
      }
      break;
    }
    case 'hipMachine': {
      const hipM = eq.use('hipMachine');
      applyBaseTransform(hipM.root, state.rootTransform, spec.defaultPose);
      if (state.mode === 'abduction' || state.mode === 'adduction') {
        hipM.setMode(state.mode);
      }
      const armL = dof('hip_arm_l_yaw', 0.1);
      hipM.armL.rotation.y = armL;
      hipM.armR.rotation.y = dof('hip_arm_r_yaw', -armL);
      break;
    }
    case 'seatedCalf': {
      const calf = eq.use('seatedCalf');
      applyBaseTransform(calf.root, state.rootTransform, spec.defaultPose);
      calf.arm.rotation.x = dof('seated_calf_hinge', 0.12);
      break;
    }
    case 'assaultBike': {
      const ab = eq.use('assaultBike');
      applyBaseTransform(ab.root, state.rootTransform, spec.defaultPose);
      const ph = dof('ab_crank_angle', (state.cyclePhase ?? 0) * Math.PI * 2);
      ab.fan.rotation.x = ph * 3;
      ab.cranks.rotation.x = -ph;
      ab.pedalL.rotation.x = ph;
      ab.pedalR.rotation.x = ph;
      const armL = dof('ab_arm_l_swing', Math.sin(ph) * 0.22);
      ab.armL.rotation.x = armL;
      ab.armR.rotation.x = dof('ab_arm_r_swing', -armL);
      break;
    }
    case 'skiErg': {
      const ski = eq.use('skiErg');
      applyRootTransform(ski.root, state.rootTransform);
      if (state.handTargetL && state.handTargetR) {
        positionSkiErgCables(ski, vec3(state.handTargetL), vec3(state.handTargetR));
      }
      break;
    }
    case 'battleRopes': {
      const ropes = eq.use('battleRopes');
      applyRootTransform(ropes.root, state.rootTransform);
      if (state.handTargetL && state.handTargetR) {
        positionBattleRopes(
          ropes,
          vec3(state.handTargetL),
          vec3(state.handTargetR),
          state.cyclePhase ?? 0,
        );
      }
      break;
    }
    case 'cableCrossover': {
      const cross = eq.use('cableCrossover');
      applyRootTransform(cross.root, state.rootTransform);
      const pulleyY = dof('pulley_height_l', 1.72);
      if (state.handTargetL && state.handTargetR) {
        positionCrossoverCables(
          cross,
          pulleyY,
          cross.root.worldToLocal(vec3(state.handTargetL)),
          cross.root.worldToLocal(vec3(state.handTargetR)),
        );
      }
      break;
    }
    case 'resistanceBand': {
      const band = eq.use('resistanceBand');
      applyRootTransform(band.root, state.rootTransform);
      if (state.worldPoints && state.worldPoints.length >= 2) {
        positionBandBetween(band, state.worldPoints.map(vec3));
      } else if (state.handTargetL && state.handTargetR) {
        positionBandBetween(band, [vec3(state.handTargetR), vec3(state.handTargetL)]);
      }
      break;
    }
  }
}

/**
 * Applies a complete frame's `.shanim` EquipmentTrack states onto `EquipmentSet`.
 * Always resets via `eq.hideAll()` first unless `options.skipHideAll` is explicitly set.
 */
export function applyEquipmentTrackToSet(
  eq: EquipmentSet,
  tracks: readonly EquipmentTrackFrameState[],
  options?: { skipHideAll?: boolean; cycle01?: number },
): void {
  if (!options?.skipHideAll) {
    eq.hideAll();
  }
  for (const frameState of tracks) {
    const spec = EQUIPMENT_INTERACTION_SPECS[frameState.stationId];
    applySingleEquipmentState(eq, spec, frameState, options);
  }
  eq.root.updateMatrixWorld(true);
}

/**
 * Helper validating segment-to-body capsule clearance against a station's `SegmentClearanceRule`.
 * Computes exact 3D segment-to-segment distance for cable/band/rope collision QA.
 */
export function computeSegmentToCapsuleDistance(
  segA: THREE.Vector3,
  segB: THREE.Vector3,
  capA: THREE.Vector3,
  capB: THREE.Vector3,
  capRadius: number,
): number {
  const u = _vA.subVectors(segB, segA);
  const v = _vB.subVectors(capB, capA);
  const w = _vC.subVectors(segA, capA);
  const a = u.dot(u);
  const b = u.dot(v);
  const c = v.dot(v);
  const d = u.dot(w);
  const e = v.dot(w);
  const D = a * c - b * b;
  const EPS = 1e-7;
  let sN = 0;
  let sD = D;
  let tN = 0;
  let tD = D;
  if (D < EPS) {
    sN = 0;
    sD = 1;
    tN = e;
    tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0) {
      sN = 0;
      tN = e;
      tD = c;
    } else if (sN > sD) {
      sN = sD;
      tN = e + b;
      tD = c;
    }
  }
  if (tN < 0) {
    tN = 0;
    if (-d < 0) sN = 0;
    else if (-d > a) sN = sD;
    else {
      sN = -d;
      sD = a;
    }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0) sN = 0;
    else if (-d + b > a) sN = sD;
    else {
      sN = -d + b;
      sD = a;
    }
  }
  const sc = Math.abs(sN) < EPS ? 0 : sN / sD;
  const tc = Math.abs(tN) < EPS ? 0 : tN / tD;
  const centerDist = w.addScaledVector(u, sc).addScaledVector(v, -tc).length();
  return centerDist - capRadius;
}

/** Suppresses unused warning if quaternion helper is referenced in downstream adapters */
export function makeQuatFromEulerXYZ(eulerXYZ: Vec3Tuple): QuatTuple {
  _qA.setFromEuler(new THREE.Euler(eulerXYZ[0], eulerXYZ[1], eulerXYZ[2], 'XYZ'));
  return [_qA.x, _qA.y, _qA.z, _qA.w];
}

// Re-export pose helper utilities cleanly for downstream M4 motion compiler consumers
export { positionSegmentBetween };
