import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildStructureScene, type MaterialTone } from '@/reboot/components/monument3d/builders';
import { TASK_STRUCTURES, type TaskStructureId } from '@/reboot/progression/livingWorlds';

const ALL_STRUCTURE_IDS: TaskStructureId[] = TASK_STRUCTURES.map((s) => s.id);

function assertFiniteGeometry(
  root: THREE.Object3D,
  label: string,
): { meshCount: number; triCount: number } {
  let meshCount = 0;
  let triCount = 0;
  let nonFiniteVertices = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount += 1;
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
      expect(pos, `${label} mesh has position attribute`).toBeDefined();
      if (!pos) return;
      expect(pos.count, `${label} mesh has vertices`).toBeGreaterThan(0);
      for (let i = 0; i < pos.count; i++) {
        if (
          !Number.isFinite(pos.getX(i)) ||
          !Number.isFinite(pos.getY(i)) ||
          !Number.isFinite(pos.getZ(i))
        ) {
          nonFiniteVertices += 1;
        }
      }
      const idx = obj.geometry.index;
      triCount += idx ? idx.count / 3 : pos.count / 3;
    }
  });
  expect(nonFiniteVertices, `${label} all vertices finite`).toBe(0);
  return { meshCount, triCount };
}

describe('Tasks 3D Monument sculptural builders', () => {
  it.each(ALL_STRUCTURE_IDS)(
    'builds %s with 6 detailed tiers, finite geometry, compact footprint, and stable animation',
    (structureId) => {
      const tones: MaterialTone[] = [
        'terracotta',
        'cobalt',
        'jade',
        'terracotta',
        'cobalt',
        'jade',
      ];
      const built = buildStructureScene(structureId, tones);

      expect(built.tierGroups).toHaveLength(6);
      expect(built.lanternMeshes).toHaveLength(8);
      expect(built.islandGroup.children.length).toBeGreaterThan(0);
      expect(built.blueprintGroup.children.length).toBeGreaterThan(0);
      expect(built.raysGroup.children.length).toBeGreaterThan(0);
      expect(built.crownGroup.children.length).toBeGreaterThan(0);

      for (let i = 0; i < 6; i++) {
        expect(
          built.tierGroups[i].children.length,
          `${structureId} tier ${i + 1} has geometry`,
        ).toBeGreaterThan(0);
      }

      const { meshCount, triCount } = assertFiniteGeometry(built.root, structureId);
      expect(meshCount).toBeGreaterThanOrEqual(45);
      expect(triCount).toBeGreaterThan(900);
      expect(built.blueprintGroup.children.length).toBeGreaterThanOrEqual(2);

      // Verify bounding footprint stays compact (no exploded geometry)
      built.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(built.root);
      const size = box.getSize(new THREE.Vector3());
      expect(size.x).toBeGreaterThan(3);
      expect(size.x).toBeLessThan(14);
      expect(size.y).toBeGreaterThan(3.5);
      expect(size.y).toBeLessThan(12);

      // Verify kinetic animations across progression counts without NaNs or light blowouts
      for (const builtCount of [0, 3, 5, 6]) {
        for (const t of [0, 0.75, 2.4, 5.1]) {
          built.animate(t, builtCount);
          expect(Number.isFinite(built.hearthLight.intensity)).toBe(true);
          if (builtCount < 3) {
            expect(built.hearthLight.intensity).toBe(0);
          } else {
            expect(built.hearthLight.intensity).toBeGreaterThan(0);
            expect(built.hearthLight.intensity).toBeLessThanOrEqual(2.0);
          }
        }
      }
    },
  );

  it('handles empty and partial material tone arrays cleanly across all 7 worlds', () => {
    for (const id of ALL_STRUCTURE_IDS) {
      const empty = buildStructureScene(id, []);
      expect(empty.tierGroups).toHaveLength(6);
      const single = buildStructureScene(id, ['terracotta']);
      expect(single.tierGroups).toHaveLength(6);
    }
  });
});
