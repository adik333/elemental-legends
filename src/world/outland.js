// The country beyond the story: every realm stretches out to a far ring of mountains, with trails, villages, camps and sights worth the walk.
import * as THREE from 'three';
import { fbm, ridged, smooth, lerp, clamp, polyDist, segDist, TAU, V, rng } from '../core/util.js';
import * as K from './kit.js';
import { pagoda, stall, lanternPost, lanternLine, bunting, stoneLantern, moonGate } from './east.js';
import { rockGeo, limbGeo, xf, clean } from './geo.js';

const D = Math.hypot;
export const WIDE = 330;
/** Low hills where the old border stood, real mountains far behind them. */
export const rim = (x, z, r0, r1, h, s) => { const d = D(x, z); if (d < r0) return 0; const q = .35 + .9 * ridged(x * .011, z * .011, 5, s), near = smooth(r0, r1, d) * h * .2 * q * (1 - .7 * smooth(255, 320, d)), far = smooth(292, 440, d) * h * 1.35 * q * (d > 520 ? lerp(1, .55, smooth(520, 880, d)) : 1); return near + far; };

/** Places of each realm: kind, angle in degrees (90 = behind the start), distance. */
const at = (k, a, r, o = {}) => ({ k, x: Math.round(Math.cos(a * Math.PI / 180) * r), z: Math.round(Math.sin(a * Math.PI / 180) * r), r: { village: 21, camp: 17, beacon: 12, stones: 21, giant: 14 }[k], ...o });
export const WILD = {
  1: { trees: [['broad', 200, 0x9be23e], ['pine', 120, 0x34a05a], ['ancient', 26, 0x74d234]], bush: [0x6fd040, false], from: [[0, 146], [66, -20], [-66, 30], [0, -128]], at: [at('village', 118, 236), at('beacon', 48, 226), at('camp', 196, 232), at('stones', 250, 226), at('giant', 318, 238)] },
  2: { trees: [['broad', 220, 0xffa92e], ['pine', 110, 0x5cb45a]], bush: [0xd8c83a, false], from: [[0, 150], [100, -30], [-120, 8], [0, -128]], at: [at('village', 60, 240), at('camp', 138, 228), at('stones', 200, 236), at('beacon', 268, 232), at('giant', 336, 230)] },
  3: { trees: [['pine', 240, 0x2c9478]], bush: [0x4fae7a, true], from: [[0, 150]], at: [at('village', 58, 226), at('beacon', 122, 238), at('camp', 176, 222), at('giant', 234, 240), at('stones', 350, 222)] },
  4: { sea: true, trees: [['palm', 90, 0x66d83c]], bush: [0x4fdc5a, true], from: [], at: [at('village', 62, 228), at('giant', 128, 238), at('camp', 184, 224), at('stones', 238, 232), at('beacon', 330, 236)] },
  5: { trees: [['pine', 170, 0xd8a03c], ['broad', 60, 0xff8a3a]], bush: [0xd0862a, false], rock: 'rockDark', from: [[0, 152], [120, -20], [-120, -20]], at: [at('village', 118, 240), at('stones', 42, 236), at('camp', 188, 230), at('giant', 262, 240), at('beacon', 334, 232)] },
  6: { trees: [['broad', 190, 0xffa0d0], ['pine', 60, 0x9a6ad0]], bush: [0xe07ab8, false], rock: 'rockDark', from: [[0, 150], [110, 0], [-110, 0], [0, -110]], at: [at('stones', 60, 236), at('village', 132, 238), at('camp', 200, 232), at('beacon', 270, 236), at('giant', 340, 236)] },
};

/** Wrap a realm: more ground, trails to the new places, level sites for them. */
export function widen(def) {
  const W = WILD[def.id]; if (!W) return def; const H = def.height, S = def.splat, mask = def.grass?.mask, low = (def.water ?? def.lava ?? -4) + 2.4; def.radius = WIDE - 6; def.wide = true; const T = W.trails = [];
  for (const p of W.at) { let y = 0; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? p.r * .7 : 0; y += H(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r) / 9; } p.y = Math.max(low, W.sea ? low + .6 : y); if (!W.from.length) continue; const s = W.from.slice().sort((a, b) => D(a[0] - p.x, a[1] - p.z) - D(b[0] - p.x, b[1] - p.z))[0], L = D(p.x - s[0], p.z - s[1]), n = Math.max(3, Math.round(L / 28)), nx = -(p.z - s[1]) / L, nz = (p.x - s[0]) / L, ys = Math.max(low, H(...s)), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(t * Math.PI) * 26 * Math.sin(t * 5 + p.x), x = lerp(s[0], p.x, t) + nx * w, z = lerp(s[1], p.z, t) + nz * w, g = lerp(ys, p.y, t); pts.push([x, z, i && i < n ? Math.max(low, lerp(g, H(x, z), .3)) : g]); } T.push(pts); }
  const box = T.map(p => { const b = [1e9, -1e9, 1e9, -1e9]; for (const [x, z] of p) { b[0] = Math.min(b[0], x - 16); b[1] = Math.max(b[1], x + 16); b[2] = Math.min(b[2], z - 16); b[3] = Math.max(b[3], z + 16); } return b; });
  const near = (x, z) => { let b = 1e9, y = 0; for (let k = 0; k < T.length; k++) { const q = box[k]; if (x < q[0] || x > q[1] || z < q[2] || z > q[3]) continue; const P = T[k]; for (let i = 0; i < P.length - 1; i++) { const [d, t] = segDist(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (d < b) { b = d; y = lerp(P[i][2], P[i + 1][2], t * t * (3 - 2 * t)); } } } near.y = y; return b; };
  W.dist = near; def.height = (x, z) => { let h = H(x, z); const d = D(x, z); if (d < 96 || d > 330) return h; const t = near(x, z); if (t < 14) h = lerp(near.y, h, smooth(2.8, 13, t)); for (const p of W.at) { const q = D(x - p.x, z - p.z); if (q < p.r + 34) h = lerp(p.y, h, smooth(p.r, p.r + (W.sea ? 26 : 18), q + (fbm(x * .08, z * .08, 2, 9) - .5) * 5)); } return h; };
  def.splat = (x, z, h, sl) => { const s = S(x, z, h, sl), d = D(x, z); if (d < 100 || d > 330) return s; let k = smooth(3.4, 1.5, near(x, z) + (fbm(x * .4, z * .4, 2, 3) - .5) * 2.4); for (const p of W.at) { const q = D(x - p.x, z - p.z); if (q < p.r) k = Math.max(k, smooth(p.r * .8, p.r * .35, q + (fbm(x * .2, z * .2, 2, 4) - .5) * 8) * .8); } return k > .01 ? [s[0] * (1 - k), lerp(s[1], 1, k), s[2] * (1 - k), s[3] * (1 - k)] : s; };
  def.site = (x, z) => D(x, z) > 100 && (near(x, z) < 4 || W.at.some(p => D(p.x - x, p.z - z) < p.r + 3));
  if (def.grass) def.grass = { ...def.grass, mask: (x, z) => (mask ? D(x, z) > 176 && def.id > 4 ? 1 : mask(x, z) : 1) * (D(x, z) > 100 ? smooth(2, 4.5, near(x, z)) : 1) };
  return def;
}

// ---- building ------------------------------------------------------------
const tent = (L, x, z, ry, s = 1, k = 'cloth') => { const y = L.h(x, z) - .1, g = clean(new THREE.CylinderGeometry(.16, 2.3, 3.1, 9, 5, false)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), t = .5 - p.getY(i) / 3.1, sag = 1 - .16 * Math.sin(t * Math.PI) + .05 * Math.cos(a * 9) * t; p.setX(i, p.getX(i) * sag); p.setZ(i, p.getZ(i) * sag); } g.computeVertexNormals(); L.add(k, xf(g, x, y + 1.55 * s, z, 0, ry, 0, s)); for (let i = 0; i < 4; i++) { const a = ry + i / 4 * TAU + .4; L.add('woodDark', limbGeo([V(x + Math.cos(a) * .9 * s, y + 1.9 * s, z + Math.sin(a) * .9 * s), V(x - Math.cos(a) * .35 * s, y + 3.8 * s, z - Math.sin(a) * .35 * s)], [.06, .04], 5)); } L.cyl(x, z, 1.9 * s, y, y + 2.6 * s, 'wood'); };
const MAKE = {
  village(L, p, fire) {
    const n = 6, dark = fire ? { mat: 'brickDark' } : {}; for (let i = 0; i < n; i++) { const a = p.a + .55 + i / n * (TAU - .7), r = p.r - 5.5 + (i % 2) * 1.5; K.house(L, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, -a - Math.PI / 2, 7.4 + (i % 3) * .8, 6 + (i % 2) * .8, { thatch: i % 3 === 1, h: i % 4 === 2 ? 5.4 : undefined }); }
    K.well(L, p.x, p.z); stall(L, p.x + Math.cos(p.a + 1.3) * 7, p.z + Math.sin(p.a + 1.3) * 7, -p.a - 2.8); stall(L, p.x + Math.cos(p.a - 1.5) * 7.4, p.z + Math.sin(p.a - 1.5) * 7.4, -p.a, ['clothGold', 'clothTeal']); K.cart(L, p.x + Math.cos(p.a + 2.6) * 8, p.z + Math.sin(p.a + 2.6) * 8, p.a); for (let i = 0; i < 4; i++) { const a = p.a + .3 + i * TAU / 4; lanternPost(L, p.x + Math.cos(a) * 6, p.z + Math.sin(a) * 6, -a); }
    K.arch(L, p.x + Math.cos(p.a) * p.r, p.z + Math.sin(p.a) * p.r, -p.a + Math.PI / 2, 5, 5.4, dark); const q = i => { const a = p.a + .3 + i * TAU / 4; return [p.x + Math.cos(a) * 6, p.y + 3.6, p.z + Math.sin(a) * 6]; }; lanternLine(L, q(0), q(2), 7); bunting(L, q(1), q(3), 14); K.breakable(L, p.x + 3, p.z - 9, 'barrel'); K.breakable(L, p.x + 4, p.z - 8.4, 'crate');
  },
  camp(L, p) {
    for (let i = 0; i < 6; i++) { const a = p.a + .7 + i / 6 * (TAU - 1.1); tent(L, p.x + Math.cos(a) * 10.5, p.z + Math.sin(a) * 10.5, a, 1 + (i % 3) * .16, i % 2 ? 'cloth' : 'clothBlue'); }
    for (let i = 0; i < 110; i++) { const a = p.a + .24 + i / 110 * (TAU - .48), r = 16 + Math.sin(i * 2.3) * .16, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = L.h(x, z), h = 3 + (i * 7 % 5) * .16; L.add('woodDark', limbGeo([V(x, y - .5, z), V(x + Math.cos(a) * .1, y + h, z + Math.sin(a) * .1), V(x + Math.cos(a) * .14, y + h + .7, z + Math.sin(a) * .14)], [.3, .26, .02], 6)); if (i % 5 === 2) L.cyl(x, z, 1.15, y - 1, y + h, 'wood'); }
    K.brazier(L, p.x, p.z, { s: 1.8 }); for (const s of [-1, 1]) { const a = p.a + s * .27; K.banner(L, p.x + Math.cos(a) * 15.4, L.h(p.x, p.z) + 6.2, p.z + Math.sin(a) * 15.4, -p.a + Math.PI / 2, 1.8, 5); } for (const [dx, dz, k] of [[4, 5, 'crate'], [5, 4.4, 'crate'], [-5, 4, 'barrel'], [-4, -6, 'barrel'], [5.4, -5, 'crate']]) K.breakable(L, p.x + dx, p.z + dz, k);
  },
  beacon(L, p, fire) {
    pagoda(L, p.x, L.h(p.x, p.z) - .3, p.z, 5.4, 26, { window: K.window_, ...(fire ? { mat: 'brickDark' } : {}) }); L.cyl(p.x, p.z, 5.2, p.y - 2, p.y + 24); for (let i = 0; i < 4; i++) { const a = p.a + Math.PI / 4 + i * Math.PI / 2; stoneLantern(L, p.x + Math.cos(a) * 9, p.z + Math.sin(a) * 9, 1.2); } moonGate(L, p.x + Math.cos(p.a) * 11, p.z + Math.sin(p.a) * 11, -p.a + Math.PI / 2, 2.6);
    const X = p.x + Math.cos(p.a) * 7.4, Z = p.z + Math.sin(p.a) * 7.4, y = L.h(X, Z); L.add('smooth', xf(clean(new THREE.CylinderGeometry(.7, .95, 1, 10)), X, y + .4, Z)); L.add('metal', xf(clean(new THREE.CylinderGeometry(1, .5, .45, 14)), X, y + 1.1, Z)); L.cyl(X, Z, .9, y - 1, y + 1.3); p.bowl = V(X, y + 1.4, Z); p.top = V(p.x, p.y + 29.5, p.z);
  },
  stones(L, p, fire) {
    const C = [0xff7a2a, 0x4fc3ff, 0xd0a050, 0xd8fff2, 0xa07aff]; p.pts = []; for (let i = 0; i < 5; i++) { const a = p.a + i / 5 * TAU, x = p.x + Math.cos(a) * 16, z = p.z + Math.sin(a) * 16, y = L.h(x, z); L.add(fire ? 'rockDark' : 'rock', xf(rockGeo(i + 31, 3, 12), x, y + 2.3, z, .05, a, .06 * (i % 2 ? 1 : -1), 1.15, 3.4, .8)); L.cyl(x, z, 1, y - 1, y + 5.4); const m = new THREE.Mesh(new THREE.TorusGeometry(.62, .09, 8, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(C[i]).multiplyScalar(.35) })); m.position.set(x - Math.cos(a) * 1.25, y + 2.5, z - Math.sin(a) * 1.25); m.lookAt(p.x, y + 2.5, p.z); L.group.add(m); p.pts.push({ x: x - Math.cos(a) * 1.6, y, z: z - Math.sin(a) * 1.6, m, c: C[i] }); }
    K.shrine(L, p.x, p.z, 0xffe0a0);
  },
  giant(L, p, fire) { K.statue(L, p.x, p.z, -p.a + Math.PI / 2, 5.2, { pose: p.x > 0 ? 'sword' : 'orb', orb: 0x7fd0ff, ...(fire ? { mat: 'smoothDark', base: 'brickDark' } : {}) }); for (const s of [-1, 1]) { const a = p.a + s * .8; K.brazier(L, p.x + Math.cos(a) * 11, p.z + Math.sin(a) * 11, { s: 1.3 }); K.column(L, p.x + Math.cos(p.a + s * 2.1) * 12, p.z + Math.sin(p.a + s * 2.1) * 12, 7, .7, { broken: s > 0 }); } for (let i = 0; i < 3; i++) K.breakable(L, p.x + Math.cos(p.a + 2 + i * .3) * 10, p.z + Math.sin(p.a + 2 + i * .3) * 10, 'urn'); p.read = V(p.x + Math.cos(p.a) * 9.4, p.y, p.z + Math.sin(p.a) * 9.4); },
};
/** Dress the new country once the realm itself stands. */
export function outland(L) {
  const id = L.def.id, W = WILD[id]; if (!W) return; const keep = L.r; L.r = rng(8800 + id); const fire = id === 5 || id === 6, low = L.water ? L.water.y + .7 : L.def.lava !== undefined ? L.def.lava + 1 : -6;
  for (const p of W.at) { p.a = Math.atan2(-p.z, -p.x); if (W.sea) p.a += 0; MAKE[p.k](L, p, fire); }
  const free = (x, z, m = 5) => { const d = D(x, z); return d > 168 && d < 322 && W.dist(x, z) > m && L.h(x, z) > low && W.at.every(p => D(p.x - x, p.z - z) > p.r + 5); };
  W.trees.forEach(([k, n, c], i) => { const far = k === 'pine'; L.trees(k, L.scatter(n, (x, z) => free(x, z, k === 'ancient' ? 9 : 5.5) ? far ? .8 : fbm(x * .025, z * .025, 3, 8 + i) > .47 ? 1 : .1 : 0, 322, k === 'ancient' ? 15 : 5), c); });
  L.bushes(L.scatter(170, (x, z) => free(x, z, 3.4) ? 1 : 0, 316), W.bush[0], W.bush[1]); L.rocks(L.scatter(150, (x, z) => free(x, z, 4.6) || D(x, z) > 170 && L.h(x, z) > low - 4 && L.h(x, z) < low + .6 ? 1 : 0, 322), W.rock || 'rock', [.5, 4.2]);
  if (W.sea) for (const p of W.at) { const l = D(p.x, p.z), n = 7; for (let i = 0; i < n; i++) { const t = lerp(.62, .9, i / (n - 1)), x = p.x * t + Math.sin(i * 2.4) * 5, z = p.z * t + Math.cos(i * 1.9) * 5; L.rocks([[x, z, 2.6 + (i % 3) * .5]], 'rock'); } }
  // signposts where the trails leave the story's own paths
  for (const t of W.trails) { const [x, z] = t[1], a = Math.atan2(t[2][1] - z, t[2][0] - x), nx = x - Math.sin(a) * 3.4, nz = z + Math.cos(a) * 3.4, y = L.h(nx, nz); L.add('woodDark', limbGeo([V(nx, y - .4, nz), V(nx, y + 2.5, nz)], [.11, .09], 7)); L.box('wood', nx + Math.cos(a) * .5, y + 1.75, nz + Math.sin(a) * .5, 1.5, .42, .09, -a, { col: false }); lanternPost(L, x + Math.sin(a) * 3.6, z - Math.cos(a) * 3.6, -a); }
  L.wild = W.at; L.r = keep;
}
