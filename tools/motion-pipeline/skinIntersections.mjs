import { createRequire } from 'node:module';

const { Box3, Plane, Vector3 } = createRequire(import.meta.url)('three');
const EPS_M = 1e-6;

// Cut a triangle by a plane. Require a proper crossing, not contact along a
// face, edge or vertex. The minority-sign vertex connects to both cut points.
function cut([a, b, c], plane, p, q) {
  const x = plane.distanceToPoint(a);
  const y = plane.distanceToPoint(b);
  const z = plane.distanceToPoint(c);
  if (Math.min(x, y, z) >= -EPS_M || Math.max(x, y, z) <= EPS_M) return false;
  if (x < 0 === y < 0) {
    p.lerpVectors(c, a, z / (z - x));
    q.lerpVectors(c, b, z / (z - y));
  } else if (x < 0 === z < 0) {
    p.lerpVectors(b, a, y / (y - x));
    q.lerpVectors(b, c, y / (y - z));
  } else {
    p.lerpVectors(a, b, x / (x - y));
    q.lerpVectors(a, c, x / (x - z));
  }
  return true;
}

const plane = new Plane();
const p = new Vector3(),
  q = new Vector3(),
  r = new Vector3(),
  s = new Vector3();
const axis = new Vector3();

// The two cuts lie on the same line. Return a point inside their common
// segment, not a penetration depth (an open surface has no defined inside).
export function crossing(a, b) {
  if (a.some((v) => b.includes(v))) return null;
  if (!cut(a, plane.setFromCoplanarPoints(...b), p, q)) return null;
  if (!cut(b, plane.setFromCoplanarPoints(...a), r, s)) return null;
  axis.subVectors(q, p).normalize();
  const x = r.dot(axis),
    y = s.dot(axis);
  const low = Math.max(p.dot(axis), Math.min(x, y));
  const high = Math.min(q.dot(axis), Math.max(x, y));
  if (high - low <= EPS_M) return null;
  return p.clone().addScaledVector(axis, (low + high) / 2 - p.dot(axis));
}

// Partition once in rest space, then refit all boxes to each posed mesh.
function build(faces) {
  if (faces.length === 1) return faces[0];
  const box = new Box3();
  for (const face of faces) box.expandByPoint(face.center);
  const size = box.getSize(new Vector3());
  const dim = size.x > size.y && size.x > size.z ? 'x' : size.y > size.z ? 'y' : 'z';
  faces.sort((a, b) => a.center[dim] - b.center[dim]);
  const mid = faces.length >> 1;
  return { box, left: build(faces.slice(0, mid)), right: build(faces.slice(mid)) };
}

function refit(node) {
  if (node.vertices) return node.box.setFromPoints(node.vertices);
  return node.box.copy(refit(node.left)).union(refit(node.right));
}

function visit(a, b, onHit) {
  if (!a.box.intersectsBox(b.box)) return;
  if (a === b) {
    if (a.vertices) return;
    visit(a.left, a.left, onHit);
    visit(a.right, a.right, onHit);
    visit(a.left, a.right, onHit);
  } else if (a.vertices && b.vertices) {
    const point = crossing(a.vertices, b.vertices);
    if (point) onHit(a.label, b.label, point);
  } else if (a.vertices) {
    visit(a, b.left, onHit);
    visit(a, b.right, onHit);
  } else {
    // Alternate which tree is split, so both bounds tighten together.
    visit(b, a.left, onHit);
    visit(b, a.right, onHit);
  }
}

export function indexFaces(faces) {
  if (!faces.length) throw new Error('No skinned triangles');
  const root = build(
    faces.map(({ vertices, label }) => {
      const box = new Box3().setFromPoints(vertices);
      return { box, vertices, label, center: box.getCenter(new Vector3()) };
    }),
  );
  return (onHit) => {
    refit(root);
    visit(root, root, onHit);
  };
}
