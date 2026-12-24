import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import { EXERCISE_LIBRARY, MUSCLE_LABELS } from '@/reboot/workout/exerciseLibrary';
import type { MuscleZoneId } from '@/reboot/workout/exerciseTypes';
import {
  buildStudioEquipment,
  evaluateExerciseAnimation,
} from '@/reboot/workout/studio3d/animations';
import {
  buildMannequin,
  LIMB_PARTS,
  TRUNK_PARTS,
  type BodyPart,
} from '@/reboot/workout/studio3d/mannequin';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import { createSolids, distanceOutside, placeSolid } from '../harness/exerciseClipping';

/** How hollow a solid may be, in metres. Tapered six-sided parts twist by up to 1.5 cm. */
const DENT = 0.02;
/** How far a joint may lie outside its solid, and skin or clothes outside all of them. */
const JOINT_SLACK = 0.03;
const SKIN_SLACK = 0.05;

/** Whatever model `buildMannequin` returns has to pass these. */
describe('mannequin model', () => {
  const equipment = buildStudioEquipment(false);
  const mannequin = buildMannequin();
  const solids = createSolids(mannequin);
  const solidMeshes = new Set<THREE.Object3D>(solids.map((s) => s.mesh));

  /** Poses the model in a spread of exercises and points in the rep. */
  const inSamplePoses = (look: (rig: ReturnType<typeof solveRig>, where: string) => void) => {
    for (let i = 0; i < EXERCISE_LIBRARY.length; i += Math.ceil(EXERCISE_LIBRARY.length / 24)) {
      for (const cycle of [0, 0.25, 0.5]) {
        const { pose } = evaluateExerciseAnimation(EXERCISE_LIBRARY[i], 0, equipment, cycle);
        const rig = solveRig(pose);
        mannequin.applyRig(rig);
        mannequin.root.updateMatrixWorld(true);
        solids.forEach(placeSolid);
        look(rig, `${EXERCISE_LIBRARY[i].animId} @${cycle}`);
      }
    }
  };
  const outside = (point: THREE.Vector3, among = solids) =>
    Math.min(...among.map((solid) => distanceOutside(solid, point)));

  it('has a convex solid for every body part', () => {
    const wanted = [...TRUNK_PARTS, ...LIMB_PARTS.flatMap((p) => [`${p}L`, `${p}R`] as const)];
    const missing = wanted.filter((part) => !solids.some((s) => s.name === part));
    assert.deepEqual(missing, []);

    const dented = new Set<string>();
    const point = new THREE.Vector3();
    inSamplePoses(() => {
      for (const solid of solids) {
        const { position } = solid.mesh.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i).applyMatrix4(solid.mesh.matrixWorld);
          if (distanceOutside(solid, point) > DENT) dented.add(solid.name);
        }
      }
    });
    assert.deepEqual([...dented], []);
  });

  it('moves with the skeleton in every kind of exercise', () => {
    const problems: string[] = [];
    inSamplePoses((rig, where) => {
      const expect = (part: BodyPart, joint: THREE.Vector3) => {
        const gap = outside(
          joint,
          solids.filter((s) => s.name === part),
        );
        if (gap > JOINT_SLACK)
          problems.push(`${where}: ${part} is ${(gap * 100).toFixed(0)} cm off`);
      };
      expect('pelvis', rig.pelvis);
      expect('chest', rig.ribcage);
      expect('head', rig.head);
      for (const side of ['L', 'R'] as const) {
        const { shoulder, elbow, hand, hip, knee, ankle, sole } = rig[side];
        expect(`shoulder${side}`, shoulder);
        expect(`elbow${side}`, elbow);
        expect(`hand${side}`, hand);
        expect(`hip${side}`, hip);
        expect(`knee${side}`, knee);
        expect(`shoe${side}`, ankle);
        expect(`shoe${side}`, sole);
      }
    });
    assert.deepEqual(problems, []);
  });

  // Mark hair and loose cloth with `mesh.userData.loose = true` to leave them out.
  it('keeps the visible body inside its solids, so the overlap check sees all of it', () => {
    let worst = { gap: 0, where: '' };
    const point = new THREE.Vector3();
    inSamplePoses((_, where) => {
      mannequin.root.traverseVisible((o) => {
        if (!(o instanceof THREE.Mesh) || solidMeshes.has(o) || o.userData.loose === true) return;
        const mesh = o as THREE.Mesh;
        for (let i = 0; i < mesh.geometry.attributes.position.count; i += 7) {
          const gap = outside(mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld));
          if (gap > worst.gap) worst = { gap, where: `${where} ${mesh.name}` };
        }
      });
    });
    assert.ok(
      worst.gap <= SKIN_SLACK,
      `${(worst.gap * 100).toFixed(1)} cm outside: ${worst.where}`,
    );
  });

  it('shows every working muscle, and nothing when highlights are off', () => {
    const colors = () => {
      const seen: unknown[] = [];
      mannequin.root.traverseVisible((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const mesh = o as THREE.Mesh;
        for (const m of [mesh.material].flat()) {
          seen.push((m as THREE.MeshStandardMaterial).color.getHex());
        }
        if (mesh.geometry.hasAttribute('color')) {
          seen.push(...mesh.geometry.getAttribute('color').array);
        }
      });
      return seen.join();
    };
    mannequin.setActiveMuscles([], [], 0);
    const resting = colors();
    for (const muscle of Object.keys(MUSCLE_LABELS) as MuscleZoneId[]) {
      mannequin.setActiveMuscles([muscle], [], 1);
      const primary = colors();
      mannequin.setActiveMuscles([], [muscle], 1);
      const secondary = colors();
      assert.equal(new Set([resting, primary, secondary]).size, 3, `${muscle} does not show`);
      mannequin.setActiveMuscles([muscle], [], 1, false);
      assert.equal(colors(), resting, `${muscle} shows while highlights are off`);
    }
  });
});
