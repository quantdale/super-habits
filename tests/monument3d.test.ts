import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  buildMonumentScene,
  buildStructureScene,
  type MaterialTone,
} from '@/reboot/components/monument3d/builders';
import { ALL_MONUMENTS, type MonumentId } from '@/reboot/progression/almanacCatalog';
import { TASK_STRUCTURES, type TaskStructureId } from '@/reboot/progression/livingWorlds';

const ALL_MONUMENT_IDS: MonumentId[] = ALL_MONUMENTS.map((m) => m.id);
const ALL_LEGACY_STRUCTURE_IDS: TaskStructureId[] = TASK_STRUCTURES.map((s) => s.id);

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

function assertFiniteTransforms(root: THREE.Object3D, label: string): void {
  root.traverse((obj) => {
    expect(Number.isFinite(obj.position.x), `${label} position.x finite`).toBe(true);
    expect(Number.isFinite(obj.position.y), `${label} position.y finite`).toBe(true);
    expect(Number.isFinite(obj.position.z), `${label} position.z finite`).toBe(true);
    expect(Number.isFinite(obj.rotation.x), `${label} rotation.x finite`).toBe(true);
    expect(Number.isFinite(obj.rotation.y), `${label} rotation.y finite`).toBe(true);
    expect(Number.isFinite(obj.rotation.z), `${label} rotation.z finite`).toBe(true);
    expect(Number.isFinite(obj.scale.x), `${label} scale.x finite`).toBe(true);
    expect(Number.isFinite(obj.scale.y), `${label} scale.y finite`).toBe(true);
    expect(Number.isFinite(obj.scale.z), `${label} scale.z finite`).toBe(true);
  });
}

describe('Architectural Almanac 3D Monuments (All 53 Builders)', () => {
  it('covers all 53 unique calendar and festival monument IDs', () => {
    expect(ALL_MONUMENT_IDS).toHaveLength(53);
    expect(new Set(ALL_MONUMENT_IDS).size).toBe(53);
  });

  it.each(ALL_MONUMENT_IDS)(
    'builds %s with 16 stages, 4 embellishments, finite geometry, compact bounds, and stable animation',
    (monumentId) => {
      const built = buildMonumentScene(monumentId);

      expect(built.stageGroups).toHaveLength(16);
      expect(built.embellishmentGroups).toHaveLength(4);
      expect(built.islandGroup.children.length, `${monumentId} island non-empty`).toBeGreaterThan(
        0,
      );
      expect(
        built.blueprintGroup.children.length,
        `${monumentId} blueprint non-empty`,
      ).toBeGreaterThan(0);

      for (let i = 0; i < 16; i++) {
        expect(
          built.stageGroups[i].children.length,
          `${monumentId} stage ${i + 1} has geometry`,
        ).toBeGreaterThan(0);
      }
      for (let i = 0; i < 4; i++) {
        expect(
          built.embellishmentGroups[i].children.length,
          `${monumentId} embellishment ${i + 1} has geometry`,
        ).toBeGreaterThan(0);
      }

      const { meshCount, triCount } = assertFiniteGeometry(built.root, monumentId);
      expect(meshCount, `${monumentId} meshCount >= 55`).toBeGreaterThanOrEqual(55);
      expect(triCount, `${monumentId} triCount > 1200`).toBeGreaterThan(1200);

      // Verify compact bounding footprint (no exploded or collapsed geometry)
      built.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(built.root);
      const size = box.getSize(new THREE.Vector3());
      expect(size.x, `${monumentId} size.x`).toBeGreaterThanOrEqual(4);
      expect(size.x, `${monumentId} size.x`).toBeLessThanOrEqual(13);
      expect(size.y, `${monumentId} size.y`).toBeGreaterThanOrEqual(3.5);
      expect(size.y, `${monumentId} size.y`).toBeLessThanOrEqual(11.5);
      expect(size.z, `${monumentId} size.z`).toBeGreaterThanOrEqual(4);
      expect(size.z, `${monumentId} size.z`).toBeLessThanOrEqual(13);

      // Verify kinetic animation light thresholds & NaN-free transforms
      const unlitStates: readonly [number, number][] = [
        [0, 0],
        [4, 0],
        [7, 0],
        [7, 1],
      ];
      const litStates: readonly [number, number][] = [
        [16, 2],
        [16, 3],
        [16, 4],
      ];
      const sampleTimes = [0, 0.75, 2.4, 5.1];

      for (const [stage, tier] of unlitStates) {
        for (const t of sampleTimes) {
          built.animate(t, stage, tier);
          expect(Number.isFinite(built.hearthLight.intensity)).toBe(true);
          expect(
            built.hearthLight.intensity,
            `${monumentId} unlit (stage=${stage}, tier=${tier}, t=${t})`,
          ).toBe(0);
        }
      }

      for (const [stage, tier] of litStates) {
        for (const t of sampleTimes) {
          built.animate(t, stage, tier);
          expect(Number.isFinite(built.hearthLight.intensity)).toBe(true);
          expect(
            built.hearthLight.intensity,
            `${monumentId} lit > 0 (stage=${stage}, tier=${tier}, t=${t})`,
          ).toBeGreaterThan(0);
          expect(
            built.hearthLight.intensity,
            `${monumentId} lit <= 2.0 (stage=${stage}, tier=${tier}, t=${t})`,
          ).toBeLessThanOrEqual(2.0);
        }
      }

      assertFiniteTransforms(built.root, monumentId);
    },
  );
});

describe('Legacy 7-Structure Sculptural Builders', () => {
  it.each(ALL_LEGACY_STRUCTURE_IDS)(
    'builds legacy %s with 6 tiers, finite geometry, compact footprint, and stable animation',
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
      expect(built.blueprintGroup.children.length).toBeGreaterThanOrEqual(2);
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

  it('handles empty and partial material tone arrays cleanly across all 7 legacy worlds', () => {
    for (const id of ALL_LEGACY_STRUCTURE_IDS) {
      expect(buildStructureScene(id, []).tierGroups).toHaveLength(6);
      expect(buildStructureScene(id, ['terracotta']).tierGroups).toHaveLength(6);
    }
  });
});
