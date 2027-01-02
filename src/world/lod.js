// Crowds of trees, rocks and bushes: full detail nearby, light copies far away, nothing behind the camera.
import * as THREE from 'three';

/** Fewer leaf cards, each a little larger, so the crown keeps its outline and density. */
export function thinCards(g, keep = 3) {
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; if (g.index || P.count % 6) return g; const n = P.count / 6, k = Math.sqrt(keep) * .92, p = [], q = [], u = [];
  for (let i = 0; i < n; i += keep) { let x = 0, y = 0, z = 0; for (const j of [0, 2]) { x += P.getX(i * 6 + j) / 2; y += P.getY(i * 6 + j) / 2; z += P.getZ(i * 6 + j) / 2; } for (let j = i * 6; j < i * 6 + 6; j++) { p.push(x + (P.getX(j) - x) * k, y + (P.getY(j) - y) * k, z + (P.getZ(j) - z) * k); q.push(N.getX(j), N.getY(j), N.getZ(j)); u.push(U.getX(j), U.getY(j)); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return o;
}
/** Vertex clustering: merges everything that shares a cell. Good enough for things a few pixels wide. */
export function cluster(g, cell) {
  const P = g.attributes.position, N = g.attributes.normal, T = g.userData.mapped && g.attributes.uv, ix = g.index, map = new Map(), c = [], id = i => { const k = Math.round(P.getX(i) / cell) + ',' + Math.round(P.getY(i) / cell) + ',' + Math.round(P.getZ(i) / cell) + (T ? ',' + Math.round(T.getX(i) * 7) + ',' + Math.round(T.getY(i) * 7) : ''); let v = map.get(k); if (v === undefined) { map.set(k, v = c.length); c.push([0, 0, 0, 0, 0, 0, 0, 0, 0]); } const q = c[v]; q[0] += P.getX(i); q[1] += P.getY(i); q[2] += P.getZ(i); q[3] += N.getX(i); q[4] += N.getY(i); q[5] += N.getZ(i); q[6]++; if (T) { q[7] += T.getX(i); q[8] += T.getY(i); } return v; };
  const n = ix ? ix.count : P.count, I = [], seen = new Set(); for (let i = 0; i < n; i += 3) { const [a, b, d] = [0, 1, 2].map(k => id(ix ? ix.getX(i + k) : i + k)); if (a === b || b === d || a === d) continue; const s = [a, b, d].sort((x, y) => x - y).join(); if (seen.has(s)) continue; seen.add(s); I.push(a, b, d); }
  const p = new Float32Array(c.length * 3), q = new Float32Array(c.length * 3); c.forEach((v, i) => { p.set([v[0] / v[6], v[1] / v[6], v[2] / v[6]], i * 3); const l = Math.hypot(v[3], v[4], v[5]) || 1; q.set([v[3] / l, v[4] / l, v[5] / l], i * 3); }); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(q, 3)); if (T) o.setAttribute('uv', new THREE.Float32BufferAttribute(c.flatMap(v => [v[7] / v[6], v[8] / v[6]]), 2)); o.setIndex(I); return o;
}
const lite = new WeakMap(), far = (g, kind) => { let f = lite.get(g); if (!f) lite.set(g, f = kind === 'leaf' ? thinCards(g) : cluster(g, kind)); return f; };

export class Flock {
  /** parts: [{ geo, mat, kind: 'leaf' | cell size, shadow, receive }] share the same list of matrices. o: near, max */
  constructor(L, parts, list, o = {}) {
    this.L = L; this.n = list.length; this.src = new Float32Array(this.n * 16); this.x = new Float32Array(this.n * 4); this.lod = new Uint8Array(this.n); const s = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion();
    list.forEach((m, i) => { m.toArray(this.src, i * 16); m.decompose(p, q, s); this.x.set([p.x, p.y, p.z, (o.r || 1) * Math.max(s.x, s.y, s.z)], i * 4); }); this.near = o.near || 50; this.max = o.max || 1e9; this.sets = [[], []];
    for (const a of parts) for (const f of [0, 1]) { const m = new THREE.InstancedMesh(f ? far(a.geo, a.kind) : a.geo, a.mat, this.n); m.frustumCulled = false; m.castShadow = !f && a.shadow !== false; m.receiveShadow = a.receive !== false; m.matrixAutoUpdate = false; m.count = 0; if (f) m.userData.noFar = false; L.group.add(m); this.sets[f].push(m); }
  }
  /** c: camera position, f: view direction, cs: cosine of the widened half angle, k: detail factor */
  sort(c, f, cs, k) {
    const n = [0, 0], S = this.src, X = this.x, R = this.near * k; for (let i = 0; i < this.n; i++) {
      const j = i * 4, dx = X[j] - c.x, dy = X[j + 1] - c.y, dz = X[j + 2] - c.z, r = X[j + 3], d = Math.hypot(dx, dy, dz); if (d > this.max * k) continue; const l = d < R * (this.lod[i] ? .92 : 1) ? 0 : 1; this.lod[i] = l;
      if (l && d > r * 2 && dx * f.x + dy * f.y + dz * f.z < cs * d - r * 1.5) continue; for (const m of this.sets[l]) { const a = m.instanceMatrix.array, o = n[l] * 16; for (let t = 0; t < 16; t++) a[o + t] = S[i * 16 + t]; } n[l]++;
    }
    for (const l of [0, 1]) for (const m of this.sets[l]) { m.count = n[l]; m.visible = n[l] > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n[l] * 16); m.instanceMatrix.needsUpdate = true; }
  }
}
/** Re-sorts every flock when the camera has moved or turned enough to matter. */
export class Flocks {
  constructor(L) { this.L = L; this.list = []; this.p = new THREE.Vector3(1e9, 0, 0); this.f = new THREE.Vector3(); this.d = new THREE.Vector3(); this.k = 0; }
  add(parts, list, o) { this.list.push(new Flock(this.L, parts, list, o)); this.k = 0; }
  update() {
    const C = this.L.game.camera; if (!C || !this.list.length) return; const d = C.getWorldDirection(this.d), k = this.L.q.grass >= 1.5 ? 1.5 : this.L.q.grass >= .9 ? 1 : this.L.q.grass >= .5 ? .75 : .5, zoom = Math.max(.4, Math.min(1.4, 62 / C.fov)); if (this.k === k * zoom && this.p.distanceToSquared(C.position) < 4 && this.f.dot(d) > .985) return;
    this.k = k * zoom; this.p.copy(C.position); this.f.copy(d); const h = Math.tan(C.fov * Math.PI / 360), a = Math.atan(h * Math.hypot(1, C.aspect)) + .24, cs = Math.cos(Math.min(a, 3)); for (const q of this.list) q.sort(C.position, d, cs, this.k);
  }
}
