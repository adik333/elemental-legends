// Procedural geometry: faceted rocks, weathered blocks, trees, foliage, crystals.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from '../../vendor/addons/BufferGeometryUtils.js';
import { rng, noise3, TAU, lerp } from '../core/util.js';

const strip = g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
export const clean = g => { g = strip(g); return g.index ? g.toNonIndexed() : g; };
export const merge = list => mergeGeometries(list.map(clean), false);
export const xf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)));

/** Chiselled boulder: a sphere cut by random planes, then roughened. Unit radius. */
export function rockGeo(seed = 1, detail = 3, cuts = 14, rough = .07, squash = 1) {
  const r = rng(seed * 7919 + 13); let g = strip(new THREE.IcosahedronGeometry(1, detail)); g = mergeVertices(g, 1e-4);
  const planes = Array.from({ length: cuts }, () => { const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(); return [v, r.range(.55, .92)]; });
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); for (const [n, d] of planes) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k); }
    const n = noise3(v.x * 2.4, v.y * 2.4, v.z * 2.4, seed) - .5, n2 = noise3(v.x * 7, v.y * 7, v.z * 7, seed + 3) - .5; v.multiplyScalar(1 + n * rough * 3 + n2 * rough); p.setXYZ(i, v.x, v.y * squash, v.z);
  }
  g.computeVertexNormals(); return g;
}
/** Jagged stone spike pointing up, base at y=0, height 1. */
export function spikeGeo(seed = 1, sides = 6) {
  const r = rng(seed * 31 + 5), g = strip(new THREE.CylinderGeometry(.03, .34, 1, sides, 7, false)), p = g.attributes.position; g.translate(0, .5, 0);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise3(x * 5, y * 4, z * 5, seed) - .5; p.setXYZ(i, x * (1 + n * .7) + Math.sin(y * 2.4 + seed) * .07 * y, y, z * (1 + n * .7) + n * .06); }
  const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
/** Weathered masonry block with chipped edges. */
export function blockGeo(w, h, d, wear = .05, seed = 1) {
  const s = .85, a = Math.min(10, Math.max(1, Math.round(w / s))), b = Math.min(10, Math.max(1, Math.round(h / s))), c = Math.min(10, Math.max(1, Math.round(d / s)));
  const g = strip(new THREE.BoxGeometry(w, h, d, a, b, c)), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ex = Math.abs(x) > w / 2 - 1e-3, ey = Math.abs(y) > h / 2 - 1e-3, ez = Math.abs(z) > d / 2 - 1e-3, e = ex + ey + ez;
    const n = noise3(x * 1.3 + seed, y * 1.3, z * 1.3 + seed * 2, 5) - .5, k = wear * (e >= 2 ? 1.6 : .7) * (n + (e >= 2 ? .55 : 0)); if (ex) x -= Math.sign(x) * k; if (ey) y -= Math.sign(y) * k * .8; if (ez) z -= Math.sign(z) * k; p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}
export function crystalGeo(seed = 1, n = 6) {
  const r = rng(seed + 90), L = []; for (let i = 0; i < n; i++) { const h = i ? r.range(.35, .8) : 1.1, w = h * .16; const a = strip(new THREE.CylinderGeometry(w * .75, w, h * .75, 6, 1)); a.translate(0, h * .375, 0); const b = strip(new THREE.ConeGeometry(w * .75, h * .28, 6, 1)); b.translate(0, h * .75 + h * .14, 0); const g = merge([a, b]); xf(g, i ? r.range(-.2, .2) : 0, 0, i ? r.range(-.2, .2) : 0, i ? r.range(-.7, .7) : 0, r() * TAU, i ? r.range(-.7, .7) : 0); L.push(g); }
  const g = merge(L); g.computeVertexNormals(); return g;
}
/** Tube swept along points with per-point radii. */
export function limbGeo(pts, radii, sides = 7, bumps = .12, seed = 1) {
  const P = [], I = [], up = new THREE.Vector3(0, 1, .01), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  pts.forEach((p, i) => {
    t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(); a.crossVectors(Math.abs(t.y) > .95 ? new THREE.Vector3(1, 0, 0) : up, t).normalize(); b.crossVectors(t, a);
    for (let s = 0; s <= sides; s++) { const an = (s % sides) / sides * TAU, k = radii[i] * (1 + (noise3(Math.cos(an) * 2, i * .9, Math.sin(an) * 2, seed) - .5) * bumps * 4), c = Math.cos(an) * k, q = Math.sin(an) * k; P.push(p.x + a.x * c + b.x * q, p.y + a.y * c + b.y * q, p.z + a.z * c + b.z * q); }
  });
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < sides; s++) { const k = i * (sides + 1) + s, m = k + sides + 1; I.push(k, k + 1, m, k + 1, m + 1, m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function card(cx, cy, cz, size, nx, ny, nz, roll, center, uvO, out) {
  const n = new THREE.Vector3(nx, ny, nz).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), r = new THREE.Quaternion().setFromAxisAngle(n, roll);
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    const p = new THREE.Vector3((u - .5) * size, (v - .5) * size, 0).applyQuaternion(q).applyQuaternion(r).add(new THREE.Vector3(cx, cy, cz)); out.p.push(p.x, p.y, p.z);
    const nn = p.clone().sub(center).normalize(); out.n.push(nn.x, nn.y, nn.z); out.uv.push((u + uvO[0]) / 2, (v + uvO[1]) / 2);
  }
}
const leavesFrom = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); return g; };

/** Returns { trunk, leaves } for kind: ancient | broad | pine | dead */
export function treeGeo(kind, seed) {
  const r = rng(seed * 101 + 7), parts = [], out = { p: [], n: [], uv: [] }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  if (kind === 'bamboo') {
    const n = 9; for (let i = 0; i < n; i++) { const a = r() * TAU, R = Math.sqrt(r()) * 1.5, H = r.range(7, 12), lean = r.range(.03, .16), bx = Math.cos(a) * R, bz = Math.sin(a) * R, pts = [], rad = [], seg = 6, w = r.range(.055, .09); for (let k = 0; k <= seg; k++) { const t = k / seg; for (const [d, q] of [[0, 1], [.02, 1.28], [.04, 1]]) { const tt = Math.min(1, t + d * .35); pts.push(V(bx + Math.cos(a) * lean * H * tt * tt, H * tt - .2, bz + Math.sin(a) * lean * H * tt * tt)); rad.push(w * q * (1 - .55 * tt)); if (k === seg) break; } } parts.push(limbGeo(pts, rad, 4, 0, i));
      for (let k = 0; k < 9; k++) { const t = r.range(.42, 1), c = V(bx + Math.cos(a) * lean * H * t * t, H * t, bz + Math.sin(a) * lean * H * t * t), b = r() * TAU, S = r.range(1.0, 1.7); card(c.x + Math.cos(b) * S * .42, c.y - S * .12, c.z + Math.sin(b) * S * .42, S, Math.cos(b) * .4, 1, Math.sin(b) * .4, -Math.PI / 2 - b + r.range(-.3, .3), V(c.x, c.y - 1.4, c.z), [1, r() < .5 ? 0 : 1], out); } }
  } else if (kind === 'palm') {
    const H = r.range(6.5, 9.5), la = r() * TAU, ln = r.range(1, 2.4), pts = [], rad = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(V(Math.cos(la) * ln * t * t, H * t - .3, Math.sin(la) * ln * t * t)); rad.push((.27 - .12 * t + .22 * Math.exp(-t * 9)) * (i % 2 ? 1.1 : .95)); } parts.push(limbGeo(pts, rad, 8, .04, seed)); const top = pts[12];
    for (let i = 0; i < 4; i++) { const g = strip(new THREE.IcosahedronGeometry(.17, 1)); g.translate(top.x + Math.cos(i * 1.6) * .26, top.y - .24, top.z + Math.sin(i * 1.6) * .26); parts.push(g); }
    for (let f = 0; f < 13; f++) { const a = f / 13 * TAU + r() * .3, L = r.range(2.8, 3.7), up = f % 2 ? .75 : .28, sg = 5, W = 1.0, at = t => V(top.x + Math.cos(a) * L * t, top.y + L * (up * t - (.75 + up * .55) * t * t), top.z + Math.sin(a) * L * t), sx = -Math.sin(a), sz = Math.cos(a); for (let k = 0; k < sg; k++) { const A = at(k / sg), B = at((k + 1) / sg); for (const s of [-1, 1]) { const q = (P, t, e) => { const w = W * e * Math.sin(Math.PI * Math.min(1, .12 + t * .88)) ** .6; return [P.x + sx * s * w, P.y - w * .42, P.z + sz * s * w, .5 + s * e * .46, .04 + t * .92]; }, a0 = q(A, k / sg, 0), a1 = q(A, k / sg, 1), b0 = q(B, (k + 1) / sg, 0), b1 = q(B, (k + 1) / sg, 1); for (const p of s > 0 ? [a0, b0, a1, a1, b0, b1] : [a0, a1, b0, a1, b1, b0]) { out.p.push(p[0], p[1], p[2]); const nn = V(p[0] - top.x, 1.6, p[2] - top.z).normalize(); out.n.push(nn.x, nn.y, nn.z); out.uv.push((p[3] + 1) / 2, (p[4] + (f % 2)) / 2); } } } }
  } else if (kind === 'pine') {
    const H = r.range(13, 18), pts = [], rad = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(V(Math.sin(t * 2 + seed) * .25, H * t, Math.cos(t * 2.4) * .2)); rad.push(lerp(.42, .04, t) * (i === 0 ? 1.6 : 1)); } parts.push(limbGeo(pts, rad, 8, .1, seed));
    const cen = V(0, -H * .1, 0), LV = 24; for (let l = 0; l < LV; l++) { const t = l / (LV - 1), y = H * (.13 + .87 * t), R = lerp(3.7, .4, t ** .85) * r.range(.8, 1.14), n = 8 - (t * 4 | 0); for (let k = 0; k < n; k++) { const a = k / n * TAU + l * 1.3 + r() * .5, L = R * r.range(.85, 1.1), sz = Math.min(2.1, .55 + L * .62); for (const [d, dr] of R > 1.5 ? [[.30, .10], [.72, .30]] : [[.45, .16]]) card(Math.cos(a + d * .2) * L * d, y - L * dr, Math.sin(a + d * .2) * L * d, sz * (d > .5 ? 1 : 1.1), Math.cos(a) * .55, 1, Math.sin(a) * .55, -Math.PI / 2 - a + r.range(-.4, .4), cen, [1, r() < .5 ? 0 : 1], out); } if (l === LV - 1) for (let k = 0; k < 3; k++) card(0, H * 1.02, 0, 1.3, Math.cos(k * 1.05), .1, Math.sin(k * 1.05), 0, cen, [1, 0], out); }
  } else {
    const big = kind === 'ancient', dead = kind === 'dead', H = big ? r.range(15, 21) : dead ? r.range(6, 9) : r.range(7, 10), R0 = big ? 1.25 : dead ? .36 : .4, bloom = kind === 'sakura';
    const pts = [], rad = [], lx = r.range(-1.4, 1.4), lz = r.range(-1.4, 1.4); for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(V(lx * t * t + Math.sin(t * 5 + seed) * .22, H * .72 * t - .4, lz * t * t + Math.cos(t * 4 + seed) * .22)); rad.push(R0 * (lerp(1, .32, t) + .85 * Math.exp(-t * 12))); } parts.push(limbGeo(pts, rad, big ? 14 : 8, big ? .22 : .16, seed));
    if (big) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r() * .5, q = []; for (let k = 0; k <= 5; k++) { const t = k / 5; q.push(V(Math.cos(a + t * .5) * (.5 + t * 3.6), 1.5 * (1 - t) ** 2 - .35 * t, Math.sin(a + t * .5) * (.5 + t * 3.6))); } parts.push(limbGeo(q, [.55, .48, .38, .28, .18, .08], 7, .2, seed + i)); }
    const nb = big ? 10 : bloom ? 9 : 7; for (let i = 0; i < nb; i++) {
      const t0 = lerp(.42, 1, i / (nb - 1)), base = pts[Math.min(10, Math.round(t0 * 10))], a = i * 2.4 + r() * .8, L = (big ? 7 : dead ? 3 : bloom ? 4.3 : 3.4) * lerp(1.1, .55, i / nb) * r.range(.85, 1.2), up = bloom ? r.range(.16, .6) : r.range(.35, .8), q = []; for (let k = 0; k <= 4; k++) { const t = k / 4; q.push(V(base.x + Math.cos(a + t * .4) * L * t, base.y + L * up * t + (dead ? Math.sin(t * 5) * .3 : -L * .16 * t * t), base.z + Math.sin(a + t * .4) * L * t)); } const br = R0 * lerp(.36, .2, i / nb); parts.push(limbGeo(q, [br, br * .75, br * .5, br * .32, br * .1], 6, .12, seed + i * 3));
      if (dead) { for (let s = 0; s < 3; s++) { const b = q[2 + (s % 2)], a2 = a + r.range(-1.2, 1.2), l = r.range(.7, 1.5); parts.push(limbGeo([b, V(b.x + Math.cos(a2) * l * .5, b.y + l * .5, b.z + Math.sin(a2) * l * .5), V(b.x + Math.cos(a2) * l, b.y + l * .7, b.z + Math.sin(a2) * l)], [.06, .04, .01], 4)); } continue; }
      // twigs fork off the bough; every fork carries its own small puff of leaves, shaded as part of the whole crown
      const crown = V(lx * .8, H * (big ? .70 : .66), lz * .8), nt = big ? 6 : bloom ? 7 : 5; for (let f = 0; f < nt; f++) {
        const at = q[Math.min(4, 1 + Math.ceil(f / nt * 3.2))], a2 = a + (f % 2 ? 1 : -1) * r.range(.25, 1.25), l = f === nt - 1 ? .2 : L * r.range(.22, .42), e = V(at.x + Math.cos(a2) * l, at.y + l * r.range(.15, .8), at.z + Math.sin(a2) * l); if (l > .5) parts.push(limbGeo([at, V((at.x + e.x) / 2, (at.y + e.y) / 2 + l * .08, (at.z + e.z) / 2), e], [br * .34, br * .22, br * .08], 4, 0, f));
        const S = (big ? 2.7 : bloom ? 1.5 : 1.55) * r.range(.8, 1.2), n = big ? 13 : bloom ? 10 : 11, c = V(e.x, e.y + S * .12, e.z), hub = V(c.x, c.y - S * .5, c.z).lerp(crown, .35); for (let k = 0; k < n; k++) { const d = V(r() * 2 - 1, r() * 1.7 - .7, r() * 2 - 1).normalize(), z = S * r.range(.7, 1.05); card(c.x + d.x * S * .52, c.y + d.y * S * .40, c.z + d.z * S * .52, z, d.x + r.range(-.6, .6), d.y + .45, d.z + r.range(-.6, .6), r() * TAU, hub, [bloom && r() < .5 ? 1 : 0, r() < .5 ? 0 : 1], out); }
      }
    }
  }
  return { trunk: merge(parts), leaves: out.p.length ? leavesFrom(out) : null };
}
export function bushGeo(seed, fern) {
  const r = rng(seed + 400), o = { p: [], n: [], uv: [] }; for (let i = 0; i < (fern ? 8 : 12); i++) { const a = i / (fern ? 8 : 12) * TAU + r() * .4; if (fern) card(Math.cos(a) * .48, .32, Math.sin(a) * .48, 1.15, Math.cos(a) * -.55, 1, Math.sin(a) * -.55, -Math.PI / 2 - a, new THREE.Vector3(0, -.6, 0), [1, 0], o); else { const d = [r() * 2 - 1, r() * .8, r() * 2 - 1]; card(d[0] * .55, .45 + d[1] * .45, d[2] * .55, 1.05, d[0], d[1] + .5, d[2], r() * TAU, new THREE.Vector3(0, -.2, 0), [0, i % 2], o); } }
  return leavesFrom(o);
}
/** 2x2 atlas: left column broadleaf clusters, right column needle sprays. Painted with canvas. */
export function leafTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rng(5), H = S / 2;
  x.fillStyle = 'rgba(200,220,170,0)'; x.fillRect(0, 0, S, S);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 300; i++) { const a = r() * TAU, d = Math.pow(r(), .62) * H * .42, px = H / 2 + Math.cos(a) * d, py = H * row + H / 2 + Math.sin(a) * d, L = r.range(40, 70), v = r.range(.86, 1.06) * (.66 + .34 * i / 300); x.save(); x.translate(px, py); x.rotate(a + r.range(-.8, .8)); x.scale(1, .5); const g = x.createLinearGradient(-L / 2, 0, L / 2, 0); g.addColorStop(0, `rgb(${206 * v},${222 * v},${176 * v})`); g.addColorStop(1, `rgb(${246 * v},${252 * v},${214 * v})`); x.fillStyle = g; x.beginPath(); x.moveTo(-L / 2, 0); x.quadraticCurveTo(0, -L * .55, L / 2, 0); x.quadraticCurveTo(0, L * .55, -L / 2, 0); x.fill(); x.strokeStyle = `rgba(120,150,90,.55)`; x.lineWidth = 2; x.beginPath(); x.moveTo(-L / 2, 0); x.lineTo(L / 2, 0); x.stroke(); x.restore(); }
    // Conifer spray: a stem with side twigs, each needle with its own angle, length and tone so no pattern repeats.
    const ox = H * 1.5, oy = H * row + H * .97, tw = []; tw.push([0, 0, 0, H * .92, 1]); for (let i = 0; i < 22; i++) { const t = .06 + i / 22 * .84, sd = i % 2 ? 1 : -1; tw.push([0, t * H * .9, sd * r.range(.72, 1.05), H * .5 * (1 - t * .72) * r.range(.8, 1.1), .8]); }
    x.lineCap = 'round'; for (const pass of [0, 1]) for (const [bx, by, a, L, w] of tw) {
      const sx = Math.sin(a), cy = Math.cos(a), bend = r.range(-.12, .12) * L; if (pass) { x.strokeStyle = 'rgb(150,124,92)'; x.lineWidth = 4 * w; x.beginPath(); x.moveTo(ox + bx, oy - by); x.quadraticCurveTo(ox + bx + sx * L * .5 + cy * bend, oy - by - cy * L * .5 + sx * bend, ox + bx + sx * L, oy - by - cy * L); x.stroke(); }
      const n = L * (pass ? .75 : .95) | 0; for (let k = 0; k < n; k++) { const t = r(), e = 4 * t * (1 - t) * bend * .5, px = ox + bx + sx * L * t + cy * e, py = oy - by - cy * L * t + sx * e, na = a + (r() < .5 ? -1 : 1) * r.range(.25, 1.15), l = H * r.range(.045, .085) * (1 - t * .35), v = (pass ? r.range(.85, 1.15) : r.range(.6, .78)) * (.82 + .3 * t); x.strokeStyle = `rgb(${190 * v},${216 * v},${170 * v})`; x.lineWidth = r.range(2.2, 3.8); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.sin(na) * l * .6, py - Math.cos(na) * l * .6, px + Math.sin(na * .8 + a * .2) * l, py - Math.cos(na * .8 + a * .2) * l); x.stroke(); }
    }
  }
  // Mips are averaged by coverage and re-scaled so crowns keep their colour and density at every distance.
  let src = new Uint8ClampedArray(x.getImageData(0, 0, S, S).data); for (let i = 0; i < src.length; i += 4) if (src[i + 3] < 8) { src[i] = 208; src[i + 1] = 222; src[i + 2] = 178; src[i + 3] = 0; }
  const flip = (d, n) => { const o = new Uint8Array(d.length), w = n * 4; for (let y = 0; y < n; y++) o.set(d.subarray(y * w, y * w + w), (n - 1 - y) * w); return o; }, cover = (a, k) => { let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] * k > 107) n++; return n / (a.length / 4); }, want = cover(src, 1), mips = [{ data: flip(src, S), width: S, height: S }];
  for (let n = S / 2; n >= 1; n /= 2) { const o = new Uint8ClampedArray(n * n * 4), w = n * 8; for (let y = 0; y < n; y++) for (let q = 0; q < n; q++) { const k = (y * n + q) * 4, a = y * 2 * w + q * 8; let A = 0, W = 0, R = 0, G = 0, B = 0; for (const j of [a, a + 4, a + w, a + w + 4]) { const al = src[j + 3], v = al + 1; A += al; W += v; R += src[j] * v; G += src[j + 1] * v; B += src[j + 2] * v; } o[k] = R / W; o[k + 1] = G / W; o[k + 2] = B / W; o[k + 3] = A / 4; } src = o; let lo = .5, hi = 6; for (let i = 0; i < 9; i++) { const k = (lo + hi) / 2; cover(o, k) < want ? lo = k : hi = k; } const e = flip(o, n); for (let i = 3; i < e.length; i += 4) e[i] = Math.min(255, e[i] * hi); mips.push({ data: e, width: n, height: n }); }
  const t = new THREE.DataTexture(mips[0].data, S, S); t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
