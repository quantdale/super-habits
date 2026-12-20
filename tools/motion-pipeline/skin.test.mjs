import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { createSkinProbe, scanClip } from './skin.mjs';
import { crossing, indexFaces } from './skinIntersections.mjs';

const { Vector3 } = createRequire(import.meta.url)('three');

test('a refitted face pair crosses once, not on contact or separation', () => {
  const flat = [new Vector3(-2, -1, 0), new Vector3(2, -1, 0), new Vector3(0, 1, 0)];
  const upright = [new Vector3(0, -1, 2), new Vector3(0, 1, 2), new Vector3(0, 0, 4)];
  const visit = indexFaces([
    { vertices: flat, label: 'flat' },
    { vertices: upright, label: 'upright' },
  ]);
  function points() {
    const hits = [];
    visit((a, b, point) => {
      assert.deepEqual([a, b].sort(), ['flat', 'upright']);
      hits.push(point.toArray());
    });
    return hits;
  }
  assert.deepEqual(points(), []);
  for (const v of upright) v.z -= 2;
  assert.deepEqual(points(), []); // edge on the plane
  for (const v of upright) v.z -= 1;
  assert.deepEqual(points(), [[0, 0, 0]]);
  assert.deepEqual(crossing(upright, flat).toArray(), [0, 0, 0]);
  assert.equal(
    crossing(
      flat,
      flat.map((v) => v.clone()),
    ),
    null,
  );
  for (const v of upright) v.y += 1.5;
  assert.deepEqual(points(), []); // only the cut endpoints touch
});

test('shipped V2 cycles and a reversible hand through head defect', async (t) => {
  const probe = await createSkinProbe();
  const { rig, inspect } = probe;
  t.after(() => rig.dispose());
  assert.throws(() => scanClip(probe, 'missing_clip'), /No packed clip/);
  assert.throws(() => scanClip(probe, 'bodyweight_squat', 0.5), /Invalid sample count/);

  const squat = scanClip(probe, 'bodyweight_squat');
  const plank = scanClip(probe, 'bear_plank_hold', 2);
  assert.equal(squat.samples, 96);
  assert.equal(plank.samples, 192);
  assert.equal(squat.lowest.planeY, 0);
  assert.equal(plank.lowest.planeY, 0.024);
  assert.notEqual(squat.clipSha256, plank.clipSha256);
  assert.ok(Number.isFinite(plank.lowest.clearanceMm));
  assert.equal(plank.crossings['hand_l:head'], undefined);

  const before = inspect();
  const hand = rig.getBone('hand_l');
  const saved = hand.position.clone();
  const target = rig.getBone('head').getWorldPosition(new Vector3()).addScalar(0.03);
  hand.position.copy(hand.parent.worldToLocal(target));
  const hit = inspect().hits.get('hand_l:head');
  hand.position.copy(saved);
  assert.deepEqual(inspect(), before);
  assert.ok(hit?.count > 0);
  assert.deepEqual(hit.faces.map((face) => face.bone).sort(), ['hand_l', 'head']);
  assert.ok(hit.pointM.every(Number.isFinite));
  t.diagnostic(`hand_l:head triangle pairs: 0 → ${hit.count} → 0`);
});
