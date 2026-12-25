/** Geometry helpers shared by the venue builder. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Box-project world-space UVs so one tile covers `size` metres on any surface. */
export function worldUV(g: THREE.BufferGeometry, size: number): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  const p = geo.attributes.position as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(b, a).cross(c.clone().sub(a));
    const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const X = p.getX(i + k), Y = p.getY(i + k), Z = p.getZ(i + k);
      const [u, v] = y >= x && y >= z ? [Z, X] : x >= z ? [Z, Y] : [X, Y];
      uv[(i + k) * 2] = u / size; uv[(i + k) * 2 + 1] = v / size;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Bake a flat vertex colour, optionally darkening toward the bottom for painted-in occlusion. */
export function paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, aoLow = 1, y0 = 0, y1 = 1): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const p = g.attributes.position as THREE.BufferAttribute;
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0 || 1)));
    const k = aoLow + (1 - aoLow) * t;
    out[i * 3] = c.r * k; out[i * 3 + 1] = c.g * k; out[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

/** Keep only the attributes we use so everything can be merged. */
export function strip(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
  geo.morphAttributes = {};
  return geo;
}

export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!list.length) return null;
  const m = mergeGeometries(list, false);
  for (const g of list) g.dispose();
  return m;
}

/** Inverted-hull ink outline with normals smoothed across hard edges, so corners stay closed. */
export function inkHull(g: THREE.BufferGeometry, width: number): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute;
  const key = (i: number) => `${Math.round(p.getX(i) * 200)},${Math.round(p.getY(i) * 200)},${Math.round(p.getZ(i) * 200)}`;
  const sum = new Map<string, Set<string>>();
  const acc = new Map<string, THREE.Vector3>();
  for (let i = 0; i < p.count; i++) {
    const k = key(i), nk = `${n.getX(i).toFixed(1)},${n.getY(i).toFixed(1)},${n.getZ(i).toFixed(1)}`;
    let s = sum.get(k);
    if (!s) { sum.set(k, (s = new Set())); acc.set(k, new THREE.Vector3()); }
    if (s.has(nk)) continue;
    s.add(nk);
    const v = acc.get(k)!;
    v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i);
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = acc.get(key(i))!, l = v.length() || 1;
    const k = width * Math.min(1.6, Math.sqrt(sum.get(key(i))!.size));
    out[i * 3] = p.getX(i) + (v.x / l) * k; out[i * 3 + 1] = p.getY(i) + (v.y / l) * k; out[i * 3 + 2] = p.getZ(i) + (v.z / l) * k;
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(out, 3));
  return o;
}

export interface PathPoint { x: number; z: number; nx: number; nz: number; s: number }

/**
 * Rounded stadium outline, open on the camera side. Runs from the near end of the
 * -z stand, around the far side, to the near end of the +z stand.
 * nx/nz point outward, away from the pitch.
 */
export function bowlPath(offset: number, nearX: number, step = 1): PathPoint[] {
  const hx = 18.9, hz = 25.6, r = 5 + offset;
  const X = hx + offset, Z = hz + offset;
  const pts: [number, number, number, number][] = [];
  const line = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let i = 0; i < n; i++) pts.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, nx, nz]);
  };
  const arc = (cx: number, cz: number, a0: number, a1: number) => {
    const n = Math.max(4, Math.round((r * Math.abs(a1 - a0)) / step));
    for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  };
  line(nearX, -Z, -X + r, -Z, 0, -1);
  arc(-X + r, -Z + r, -Math.PI / 2, -Math.PI);
  line(-X, -Z + r, -X, Z - r, -1, 0);
  arc(-X + r, Z - r, Math.PI, Math.PI / 2);
  line(-X + r, Z, nearX, Z, 0, 1);
  pts.push([nearX, Z, 0, 1]);
  let s = 0;
  return pts.map(([x, z, nx, nz], i) => {
    if (i) s += Math.hypot(x - pts[i - 1]![0], z - pts[i - 1]![1]);
    return { x, z, nx, nz, s };
  });
}

/** Sweep a vertical-plane profile (offset, height) between consecutive bowl paths. */
export function sweep(from: { off: number; y: number }, to: { off: number; y: number }, nearX: number, tile: number): THREE.BufferGeometry {
  const a = bowlPath(from.off, nearX);
  const d = to.off - from.off;
  const pos: number[] = [], uv: number[] = [];
  const len = Math.hypot(d, to.y - from.y);
  for (let i = 0; i + 1 < a.length; i++) {
    const p = a[i]!, q = a[i + 1]!;
    const A = [p.x, from.y, p.z], B = [q.x, from.y, q.z];
    const C = [q.x + q.nx * d, to.y, q.z + q.nz * d], D = [p.x + p.nx * d, to.y, p.z + p.nz * d];
    pos.push(...A, ...C, ...B, ...A, ...D, ...C);
    const s0 = p.s / tile, s1 = q.s / tile, v0 = (from.y * 0.7 + from.off) / tile, v1 = v0 + len / tile;
    uv.push(s0, v0, s1, v1, s1, v0, s0, v0, s0, v1, s1, v1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
