// Realm 10: the Ember Quarter. An old hill town at the last hour of light: grey tiles, dark timber, towers on crags, four founders looking out of the cliff.
import * as THREE from 'three';
import * as K from './kit.js';
import { City, clutter } from './city.js';
import { CLUTTER } from './street.js';
import { smoke } from './festival.js';
import { birds } from './life.js';
import { sweep } from './east.js';
import { stoneHead } from './stone.js';
import { EXTRA } from './extras.js';
import { rockGeo, blockGeo, limbGeo, xf, clean } from './geo.js';
import { fbm, ridged, smooth, lerp, clamp, TAU, V } from '../core/util.js';
import { G } from '../core/shaderlib.js';

const D = Math.hypot, LOW = 14, MID = 19, GATE = 26, TOP = 30;
const rd = (x, z, x0, x1, z0, z1) => Math.max(x0 - x, x - x1, z0 - z, z - z1);
/** Crags: x, z, radius, top. */
const CRAG = [[43, -36, 17, 41], [88, -4, 24, 42], [-100, -44, 19, 40], [132, -104, 22, 62], [-22, -112, 14, 27]];
/** Flights: centre x, foot z, head z, width, foot y, head y. All climb towards -z except the first, which leaves the terrace. */
const FLIGHT = [[6.5, 78, 106, 9, LOW, TOP], [31, 69, 58, 15, LOW, MID], [46, 34, 22, 13, MID, GATE], [50, 8, -20, 6, GATE, 41]];
const CLIFF = -178;

function height(x, z) {
  const r = D(x - 5, z + 20); let h = LOW + (fbm(x * .03, z * .03, 3, 41) - .5) * 1.2 * smooth(60, 100, r);
  h += smooth(128, 300, r) * 90 * (.25 + ridged(x * .008, z * .008, 5, 47)) * (z > 90 ? .8 : 1);
  { const e = (fbm(x * .035, 3.1, 4, 53) - .5) * 26, d = CLIFF + e * .5 - z, w = smooth(-215, -165, x) * smooth(150, 75, x); h = lerp(h, 88 + (fbm(x * .05, z * .05, 4, 7) - .5) * 20 + (ridged(x * .03, z * .03, 4, 8) - .5) * 9, smooth(-3, 9, d) * w); }
  h = lerp(MID, h, smooth(-.4, 1.4, rd(x, z, 6, 72, 12, 58))); h = lerp(GATE, h, smooth(-.4, 1.4, rd(x, z, 33, 66, -18, 22)));
  for (const [cx, cz, R, y] of CRAG) { const d = D(x - cx, z - cz); if (d > R + 20) continue; const a = Math.atan2(z - cz, x - cx), n = (fbm(Math.cos(a) * 1.7 + cx, Math.sin(a) * 1.7 + cz, 4, 31) - .5) * 9; h = lerp(Math.max(h, y + (fbm(x * .1, z * .1, 2, 3) - .5) * .4), h, smooth(R + n * .3, R + 4.5 + n * .5, d)); }
  h = lerp(20, h, smooth(-.4, 1.4, rd(x, z, -44, -19, 78, 104)));
  h = lerp(TOP, h, smooth(-.4, 1.4, rd(x, z, -18, 19, 106, 134)));
  for (const [cx, z0, z1, w, y0, y1] of FLIGHT) { const s = Math.abs(x - cx), a = Math.min(z0, z1) - 1, b = Math.max(z0, z1) + 1; if (s > w / 2 + 1 || z < a || z > b) continue; h = lerp(lerp(y0, y1, clamp((z - z0) / (z1 - z0))) - .35, h, smooth(w / 2 - .2, w / 2 + 1, s)); }
  return h;
}
const paved = (x, z) => rd(x, z, 6, 72, 12, 58) < 0 || rd(x, z, 33, 66, -18, 22) < 0 || rd(x, z, -18, 19, 106, 134) < 0 || rd(x, z, -18, 72, 57, 100) < 0 || FLIGHT.some(f => Math.abs(x - f[0]) < f[3] / 2 + 1 && z > Math.min(f[1], f[2]) && z < Math.max(f[1], f[2]));
const street = (x, z) => Math.min(Math.abs(x + 24 + Math.sin(z * .04) * 5), Math.abs(x + 62 - Math.sin(z * .05) * 5), Math.abs(z - 64), Math.abs(z - 18), Math.abs(z + 30), Math.abs(z + 78), Math.abs(z + 124));

export const district = {
  id: 10, name: 'The Ember Quarter', place: 'The Ember Quarter', style: 'ash', film: true, look: 'RONIN', seed: 1010, radius: 168, size: 480, cap: 300, rockCol: 0xa4b4b8, layers: ['grass', 'dirt', 'crag', 'slabs'], scale3: .30,
  start: [-.9, 108.6, 0], music: 'temple', flowers: [0xe8d8b0, 0xd88a5a, 0xe8b0c0, 0xd8c070, 0xf0e0d0],
  grass: { base: 0x3c4a22, tip: 0x86884a, dry: 0xb8a468, h: .36, flower: .01, flowerCol: 0xe8c8a0, mask: (x, z) => paved(x, z) ? 0 : smooth(3.2, 5.5, street(x, z)) },
  atmos: { zenith: 0x7c8cae, horizon: 0xffc07a, cloudLit: 0xffc894, cloudDark: 0x7a6c76, cov: .5, sunCol: 0xffcf98, sunGlow: 1.25, sunI: 5.6, az: -2.2, el: .2, soft: true, photo: true, ambI: 1.15, amb: 0xb0c0e4, ground: 0x86786a, envI: .95, fog: .0011, fogY: 12, fogK: .035, fogTint: 0xd4c6b4, exp: .74, sat: .96, lift: [.006, .006, .008], gain: [1, .98, 1.05] },
  weather: { leaves: 7, leafCol: [.95, .48, .56, 1], motes: 7, moteCol: [2, 1, .4, .8], embers: 3 },
  folk: 10, folkAt: (x, z) => paved(x, z) && rd(x, z, -18, 19, 76, 134) > 0 && z > 10 && Math.abs(x - 6.5) > 7,
  height,
  splat: (x, z, h, sl) => { const n = fbm(x * .08, z * .08, 3, 3), rock = smooth(.75, 1.15, sl + (n - .5) * .3); let pave = paved(x, z) ? 1 : smooth(4.2, 2.8, street(x, z)) * (D(x + 20, z + 20) < 130 ? 1 : 0), dirt = Math.max(smooth(.52, .7, n) * smooth(150, 118, D(x - 5, z + 20)), pave ? 0 : smooth(7, 4, street(x, z)) * .8); pave *= 1 - rock; dirt *= (1 - rock) * (1 - pave * .94); return [Math.max(0, 1 - rock - dirt - pave), dirt, rock, pave]; },
  build(L) { build(L); },
};

// ---- timber architecture --------------------------------------------------
const bx = (w, h, d, x = 0, y = 0, z = 0, ry = 0) => xf(clean(new THREE.BoxGeometry(w, h, d)), x, y + h / 2, z, 0, ry);
/** Sloped tile skirt between an upper wall w x d and its eave. */
const skirt = (w, d, over, h, o = {}) => { const a = w / 2, b = d / 2, A = a + over, B = b + over; return sweep([[[-A, B], [A, B], [-a, b], [a, b]], [[A, B], [A, -B], [a, b], [a, -b]], [[A, -B], [-A, -B], [a, -b], [-a, -b]], [[-A, -B], [-A, B], [-a, -b], [-a, b]]], h, { curl: .42, nu: 12, nt: 4, ribs: .36, ...o }); };
const lay = (q, t, r, y, x = 0, z = 0, ry = 0) => { const T = g => xf(g, x, y, z, 0, ry); q.add(t.roof, T(r.tiles)); q.add(t.eave, T(r.under)); for (const g of r.ridge) q.add(t.ridge, T(g)); };
/** Hip-and-gable roof: a tiled skirt with a steep gabled crown, ridge along x. */
function irimoya(q, t, w, d, y, over, ribs = .36) {
  const gw = w * .64, gd = d * .62, h1 = (d + over * 2 - gd) * .5 * .52, h2 = gd * .5 * .86; lay(q, t, skirt(gw, gd, (w - gw) / 2 + over, h1, { ribs, curl: .55 }), y); const e = gw / 2 + .5, z = gd / 2 + .12, yy = y + h1 - .06;
  const g = sweep([[[-e, z], [e, z], [-e, 0], [e, 0]], [[e, -z], [-e, -z], [e, 0], [-e, 0]]], h2, { curl: .12, nu: 6, nt: 4, ribs }); lay(q, t, g, yy);
  q.add(t.ridge, limbGeo([V(-e - .5, yy + h2 + .55, 0), V(-e - .1, yy + h2 + .16, 0), V(0, yy + h2 + .1, 0), V(e + .1, yy + h2 + .16, 0), V(e + .5, yy + h2 + .55, 0)], [.08, .2, .2, .2, .08], 6, 0)); q.add(t.ridge, bx(gw + .9, .34, .3, 0, yy + h2 - .05, 0));
  for (const s of [-1, 1]) { const X = s * (gw / 2 - .1), P = [[gd / 2, 0], [0, h2 * .93], [-gd / 2, 0]], v = []; const f = (a, b, c) => { for (const p of s > 0 ? [a, b, c] : [a, c, b]) v.push(X, yy + p[1], p[0]); }; f(P[0], P[2], P[1]); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.computeVertexNormals(); q.add('woodDim', b); for (const k of [-1, 1]) q.add(t.post, limbGeo([V(X + s * .55, yy - .1, k * gd * .52), V(X + s * .55, yy + h2 * .46, k * gd * .24), V(X + s * .55, yy + h2 - .1, 0)], [.13, .13, .13], 4, 0)); for (let i = -2; i <= 2; i++) q.add(t.post, bx(.1, h2 * (.9 - Math.abs(i) * .28), .14, X + s * .06, yy, i * gd * .12)); q.add(t.band, xf(rockGeo(3, 1, 4, .02), X + s * .6, yy + h2 - .35, 0, 0, 0, 0, .1, .3, .22)); }
  return yy + h2;
}
/** One storey: plaster bays between posts, boarded foot, latticed windows. Deterministic from the seed of q. */
function storey(q, t, w, d, y, h, o = {}) {
  q.add(t.wall, bx(w - .26, h, d - .26, 0, y, 0)); const sides = [[w, d / 2, 0], [d, w / 2, Math.PI / 2], [w, d / 2, Math.PI], [d, w / 2, -Math.PI / 2]];
  sides.forEach(([len, off, ry], si) => {
    const n = Math.max(2, Math.round(len / 1.9)), b = len / n, at = (g, u) => { xf(g, u, y, off); return xf(g, 0, 0, 0, 0, ry); }; const P = (k, W, H, T, u, yy, zz = 0) => q.add(k, at(bx(W, H, T, 0, yy, zz), u));
    for (let i = 0; i <= n; i++) P(t.post, .24, h, .24, -len / 2 + i * b, 0); P(t.post, len, .2, .2, 0, 0); P(t.post, len, .16, .2, 0, h * .34); P(t.post, len, .22, .26, 0, h - .22); P(t.post, len, .12, .18, 0, h * .78);
    for (let i = 0; i < n; i++) { const u = -len / 2 + (i + .5) * b, r = q.r(), door = o.open && si === 0 && Math.abs(i - (n - 1) / 2) < n * .32; if (door) { P('inkWood', b - .24, h * .74, .1, u, .1, -.02); continue; } if (!o.bare) P('woodDim', b - .24, h * .34, .08, u, 0, -.02); if (r < .62 || o.glass) { const W = Math.min(1.4, b * .74), y0 = h * .38, H = h * .38; if (r < (o.lit ?? .2)) K.window_ && (q._win ||= new Map(), q._win.has(0xd06a24) || q._win.set(0xd06a24, []), q._win.get(0xd06a24).push(at(bx(W, H, .06, 0, y0, -.02), u))); else P('inkWood', W, H, .08, u, y0, -.03); P(t.post, W + .16, .09, .16, u, y0 - .05); P(t.post, W + .16, .09, .16, u, y0 + H); const m = 7; for (let j = 0; j <= m; j++) P(t.post, .05, H, .07, u - W / 2 + j / m * W, y0, .05); P(t.post, W, .05, .07, u, y0 + H * .5, .05); } }
    // bracket blocks carry the eave
    for (let i = 0; i <= n; i++) { const u = -len / 2 + i * b; P(t.post, .3, .2, .7, u, h - .04, .2); P(t.post, .9, .16, .2, u, h + .1, .3); }
  });
}
/** Walkway with a light railing round a storey. */
function gallery(q, t, w, d, y, out = .95) { const W = w + out * 2, H = d + out * 2; q.add(t.post, bx(W, .16, H, 0, y - .1, 0)); for (const [len, off, ry] of [[W, H / 2, 0], [H, W / 2, Math.PI / 2], [W, H / 2, Math.PI], [H, W / 2, -Math.PI / 2]]) { const P = (w, h, T, u, yy) => { const g = bx(w, h, T, u, y + yy, off - .08); q.add(t.post, xf(g, 0, 0, 0, 0, ry)); }; P(len, .1, .1, 0, .84); P(len, .06, .07, 0, .55); P(len, .06, .07, 0, .28); const n = Math.round(len / 1.5); for (let i = 0; i <= n; i++) P(.12, i % n ? .84 : 1.05, .12, -len / 2 + i / n * len, 0); } }
/** Town house of n storeys; ground floor open to the street when o.open. */
function house(w, d, n, o = {}) {
  return (q, t) => {
    let y = .55; q.add('stoneAsh', blockGeo(w + 1.5, 2.2, d + 1.5, .05, 3).translate(0, -.55, 0)); let W = w, H = d; for (let f = 0; f < n; f++) { const h = f ? 2.7 : 3.1, last = f === n - 1; storey(q, t, W, H, y, h, { open: !f && o.open, lit: o.lit }); if (f) gallery(q, t, W, H, y + .05); y += h; const nw = W - 1.5, nh = H - 1.5; if (last) { y = irimoya(q, t, W, H, y + .12, 1.5); } else { lay(q, t, skirt(nw, nh, .75 + 1.55, 1.15), y + .06); y += 1.1; W = nw; H = nh; } }
    if (o.open) { for (let i = 0; i < 6; i++) q.add(['clothRust', 'clothInk', 'clothAsh'][i % 3], xf(clean(new THREE.PlaneGeometry(.9, .8, 3, 2)), (i - 2.5) * w * .1, 3.05, d / 2 + .2)); for (const s of [-1, 1]) K.lantern(q, s * w * .42, 2.9, d / 2 + 1.3, .95, 0xff5a1e); q.add(t.post, bx(w * .7, .12, 1.2, 0, 1.1, d / 2 + .9)); for (const s of [-1, 0, 1]) q.add(t.post, bx(.14, 1.2, .14, s * w * .33, 0, d / 2 + 1.35)); }
    q.solid(0, -1.5, 0, w + 1.4, 2.1, d + 1.4); q.solid(0, 0, 0, w, 3.6 + (n - 1) * 3.6, d);
  };
}
const far = (w, d, n) => (q, t) => { let y = .5, W = w, H = d; q.add('stoneAsh', bx(w + 1.4, 2, d + 1.4, 0, -1.5, 0)); for (let f = 0; f < n; f++) { const h = f ? 2.7 : 3.1; q.add(t.wall, bx(W - .2, h * .44, H - .2, 0, y + h * .36, 0)); q.add(t.post, bx(W, h * .36, H, 0, y, 0)); q.add(t.post, bx(W, h * .2, H, 0, y + h * .8, 0)); for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) { q.add(t.post, bx(.26, h, .26, W * (i / 4 - .5), y, s * H / 2)); q.add('inkWood', bx(W * .13, h * .36, .1, W * ((i % 4) / 4 - .375), y + h * .4, s * H / 2)); } y += h; const last = f === n - 1, over = 1.5, hip = last ? K.hipRoof(W, H, H * .55, { over, ribs: 0, nu: 4, nt: 2, curl: .4 }) : null, r = last ? { ...hip, ridge: [hip.ridge] } : skirt(W - 1.5, H - 1.5, 2.3, 1.15, { ribs: 0, nu: 4, nt: 2 }); lay(q, t, r, y); y += 1.1; W -= 1.5; H -= 1.5; } };
/** Square five-storey tower with a ringed bronze spire, r is half the first storey. */
function pagoda(r, n, lite) {
  return (q, t) => {
    let y = 1.3; q.add('stoneAsh', bx(r * 2 + 3.4, 3.4, r * 2 + 3.4, 0, -2.1, 0)); q.solid(0, -2, 0, r * 2 + 3.4, 3.3, r * 2 + 3.4);
    for (let f = 0; f < n; f++) { const k = lerp(1, .62, f / (n - 1)), w = r * 2 * k, h = f ? 2.7 : 3.8, last = f === n - 1, nk = lerp(1, .62, (f + 1) / (n - 1)) * r * 2, over = 2.5 * lerp(1, .84, f / (n - 1)); if (lite) { q.add(t.wall, bx(w, h * .5, w, 0, y + h * .34, 0)); q.add(t.post, bx(w + .1, h * .36, w + .1, 0, y, 0)); q.add(t.post, bx(w + .5, h * .22, w + .5, 0, y + h * .8, 0)); q.add(t.post, bx(w + 1.7, .5, w + 1.7, 0, y + .3, 0)); } else { storey(q, t, w, w, y, h, { lit: .14 }); if (f) gallery(q, t, w, w, y + .1, .85); } y += h; for (let i = 0; i < (lite ? 0 : 2); i++) q.add(t.post, bx(w + 1 + i * 1.2, .18, w + 1 + i * 1.2, 0, y + .02 + i * .2, 0)); const o = lite ? { ribs: 0, nu: 4, nt: 2 } : { ribs: .4 };
      if (last) { const hp = K.hipRoof(w, w, r * .95, { over, point: 1, curl: .6, ...o }); lay(q, t, { ...hp, ridge: [hp.ridge] }, y + .3); y += .3 + r * .95; } else { lay(q, t, skirt(nk, nk, (w - nk) / 2 + over, 1.5, { curl: .62, ...o }), y + .25); y += 1.35; } }
    const S = [[0, 0], [.55, 0], [.6, .5], [.3, .7], [.16, .9]]; for (let i = 0; i < 9; i++) S.push([.1, 1.2 + i * .5], [.52 - i * .035, 1.28 + i * .5], [.52 - i * .035, 1.38 + i * .5], [.1, 1.46 + i * .5]); S.push([.1, 5.9], [.22, 6.3], [.05, 6.9], [0, 7.6]); q.add(t.band, xf(clean(new THREE.LatheGeometry(S.map(p => new THREE.Vector2(...p)), lite ? 5 : 10)), 0, y - .2, 0, 0, 0, 0, r / 4.6)); q.solid(0, 0, 0, r * 2, y - 2, r * 2);
  };
}
/** The keep: four wide storeys, a curved porch and the quarter's torn colours. */
function keep(q, t) {
  let W = 25, H = 19, y = 2.6; q.add('stoneAsh', blockGeo(W + 4, 6, H + 4, .08, 5).translate(0, -.4, 0)); q.solid(0, -4, 0, W + 4, 6.6, H + 4);
  for (let f = 0; f < 4; f++) { const h = f ? 3.7 : 4.8; storey(q, t, W, H, y, h, { open: !f, lit: .16 }); gallery(q, t, W, H, y + .1, 1.5); q.solid(0, y, 0, W, h + 2, H); y += h; for (let i = 0; i < 2; i++) q.add(t.post, bx(W + 1.2 + i * 1.5, .26, H + 1.2 + i * 1.5, 0, y + i * .26, 0)); const nw = W - 2.6, nh = H - 2.4; if (f === 3) { y = irimoya(q, t, W, H, y + .4, 2.8, .46); q.add(t.band, limbGeo([V(-W * .33 - 1, y + 2, 0), V(-W * .33 - .5, y + 1.1, 0), V(-W * .33, y, 0)], [.06, .28, .3], 6, 0)); q.add(t.band, limbGeo([V(W * .33 + 1, y + 2, 0), V(W * .33 + .5, y + 1.1, 0), V(W * .33, y, 0)], [.06, .28, .3], 6, 0)); } else { lay(q, t, skirt(nw, nh, 1.3 + 2.9, 2, { ribs: .46, curl: .7 }), y + .35); y += 2; W = nw; H = nh; } }
  // porch: four tall posts and a swelling gable
  const z = 19 / 2 + 5.2, top = 11.4; for (const s of [-1, 1]) for (const k of [0, 1]) { q.add(t.post, xf(new THREE.CylinderGeometry(.42, .46, top + 6, 12), s * 5.2, top / 2 - 3, z - k * 4.4)); q.add(t.band, xf(new THREE.CylinderGeometry(.5, .5, .5, 12), s * 5.2, top - 1.4, z - k * 4.4)); q.add('stoneAsh', xf(new THREE.CylinderGeometry(.8, .95, 1, 10), s * 5.2, -2.2, z - k * 4.4)); } q.add(t.post, bx(12.6, .7, .6, 0, top - .9, z)); q.add(t.post, bx(12, .5, .5, 0, top - 2.6, z));
  const prof = u => { const a = Math.abs(u); return 2.7 * Math.exp(-((a / .42) ** 2)) + .6 * smooth(.72, 1, a); }, P = [], U = [], I = [], UI = [], n = 30; for (const [list, dy] of [[P, 0], [U, -.34]]) for (let j = 0; j <= 1; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; list.push(u * 8.2, top + .1 + prof(u) + dy, z + 1.9 - j * 7); } for (let i = 0; i < n; i++) { const a = i, b = i + 1, c = a + n + 1, d = c + 1; I.push(a, b, c, b, d, c); UI.push(a, c, b, b, c, d); } for (const [p, ix, k] of [[P, I, t.roof], [U, UI, t.eave]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); q.add(k, clean(g)); }
  const lip = (zz, r, dy, k) => { const p = []; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; p.push(V(u * 8.2, top + .1 + prof(u) + dy, zz)); } q.add(k, limbGeo(p, p.map(() => r), 6, 0)); }; lip(z + 1.9, .2, .05, t.ridge); lip(z + 1.95, .17, -.3, t.band); for (let i = 0; i < 38; i++) { const u = (i + .5) / 19 - 1, Y = top + .16 + prof(u); q.add(t.roof, limbGeo([V(u * 8.2, Y, z + 1.9), V(u * 8.2, Y, z - 5)], [.09, .09], 4, 0)); }
}

// ---- cloth with the quarter's sign ----------------------------------------
let signs;
/** Painted once: a flame of three tongues inside a broken ring. Left half plain white linen, right half the torn brown colours. */
function signTex() {
  if (signs) return signs; const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'), R = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(77);
  const flame = (x, y, s, col) => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = col; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 92, -1.2, 4.1); g.stroke(); for (const [r, k] of [[0, 1], [-.72, .72], [.72, .72]]) { g.save(); g.rotate(r); g.scale(k, k); g.beginPath(); g.moveTo(0, 44); g.bezierCurveTo(-46, 20, -24, -20, 4, -78); g.bezierCurveTo(8, -36, 44, -10, 0, 44); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 62, 9, 0, 7); g.fill(); g.restore(); };
  const weave = (x, w, base) => { g.fillStyle = base; g.fillRect(x, 0, w, 1024); for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,236,200' : '30,14,6'},${R() * .07})`; g.fillRect(x + R() * w, R() * 1024, 1 + R() * 3, 6 + R() * 40); } for (let i = 0; i < 26; i++) { const q = x + R() * w, y = R() * 1024, r = 20 + R() * 90, gr = g.createRadialGradient(q, y, 0, q, y, r); gr.addColorStop(0, 'rgba(50,26,12,.18)'); gr.addColorStop(1, 'rgba(50,26,12,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, 1024); } };
  weave(0, 384, '#cdbd9c'); weave(384, 640, '#6b3220'); flame(192, 210, 1.15, '#7e2a1c'); flame(192, 520, 1.15, '#7e2a1c'); g.fillStyle = '#7e2a1c'; g.fillRect(40, 700, 304, 14); g.fillRect(40, 730, 304, 6); flame(704, 400, 2.3, '#c9a67c'); g.strokeStyle = '#c9a67c'; g.lineWidth = 10; g.strokeRect(410, 26, 588, 1300);
  g.globalCompositeOperation = 'destination-out'; const tear = (x, w, y, a, n) => { g.beginPath(); g.moveTo(x, 1030); g.lineTo(x, y); for (let i = 1; i <= n; i++) g.lineTo(x + i / n * w, y + (R() - .3) * a * (i % 2 ? 1 : -.4)); g.lineTo(x + w, 1030); g.fill(); }; tear(384, 640, 900, 170, 18); tear(0, 384, 1000, 26, 12); for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(430 + R() * 540, 640 + R() * 300, 6 + R() * 12, 14 + R() * 34, R(), 0, 7); g.fill(); }
  signs = new THREE.CanvasTexture(c); signs.colorSpace = THREE.SRGBColorSpace; signs.anisotropy = 8; signs.userData = { keep: true }; return signs;
}
/** list: [x, y top, z, ry, w, h, torn] */
function hangings(L, list) {
  const P = [], U = [], N = 10; for (const [x, y, z, ry, w, h, torn] of list) { const c = Math.cos(ry), s = Math.sin(ry), u0 = torn ? .375 : 0, u1 = torn ? 1 : .375, at = (i, j) => { const a = (i / 4 - .5) * w, b = j / N; return [[x + a * c, y - b * h, z - a * s], [lerp(u0 + .004, u1 - .004, i / 4), 1 - b], [b, i / 4]]; }; for (let j = 0; j < N; j++) for (let i = 0; i < 4; i++) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { const q = at(i + a, j + b); P.push(...q[0], s * q[2][0], c * q[2][0]); U.push(...q[1]); } }
  const g = new THREE.BufferGeometry(), n = P.length / 5, p = new Float32Array(n * 3), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set(P.slice(i * 5, i * 5 + 3), i * 3); k.set(P.slice(i * 5 + 3, i * 5 + 5), i * 2); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aOut', new THREE.BufferAttribute(k, 2)); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: signTex(), side: THREE.DoubleSide, alphaTest: .5, roughness: .92 }); m.onBeforeCompile = s => { s.uniforms.uTime = G.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOut;uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat wv=sin(uTime*1.7+position.y*.8+position.x*.3)*.5+sin(uTime*2.9+position.y*1.7)*.22;transformed.xz+=aOut*wv*.34;'); }; const M = new THREE.Mesh(g, m); M.castShadow = M.receiveShadow = true; M.frustumCulled = false; L.group.add(M);
}

// ---- stone and timber of the public ways ----------------------------------
/** Masonry face from a to b: courses of rough blocks with a flat coping. */
function masonry(L, a, b, y0, y1, th = 2.2) {
  const len = D(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.max(1, Math.round(len / 9)); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); L.box('wallAsh', x, y0 - 1.5, z, len / n + .02, y1 - y0 + 1.5, th, ry, { wear: .03 }); }
  const m = Math.round(len / 1.9); for (let i = 0; i < m; i++) { const t = (i + .5) / m; L.add('stoneAsh', xf(blockGeo(len / m + .012, .34, th + .5, .022, i + 1), lerp(a[0], b[0], t), y1 + .02, lerp(a[1], b[1], t), 0, ry)); }
}
const finial = (r, h) => clean(new THREE.LatheGeometry([[0, 0], [r * 1.12, 0], [r * 1.14, h * .28], [r * 1.02, h * .32], [r * 1.02, h * .42], [r * .72, h * .5], [r * .98, h * .62], [r * 1.02, h * .72], [r * .8, h * .84], [r * .26, h * .95], [0, h * 1.04]].map(p => new THREE.Vector2(...p)), 18));
/** Heavy lacquered railing with bronze caps; pts are [x, y, z]. */
function rail(L, pts, s = 1) {
  const t = K.styleOf(L); pts.forEach(([x, y, z], i) => { L.add('lacquer', xf(new THREE.CylinderGeometry(.19 * s, .2 * s, 1.15 * s, 16), x, y + .575 * s, z)); L.add(t.band, xf(finial(.19 * s, .52 * s), x, y + 1.13 * s, z)); L.cyl(x, z, .24 * s, y - .5, y + 1.3 * s, 'wood'); const q = pts[i + 1]; if (!q || q[3]) return; const len = D(q[0] - x, q[2] - z), a = V(x, y, z), b = V(q[0], q[1], q[2]), at = (u, h) => a.clone().lerp(b, u).add(V(0, h * s, 0)); for (const [h, r] of [[.94, .085], [.56, .06], [.2, .06]]) L.add('lacquer', limbGeo([at(0, h), at(.5, h), at(1, h)], [r * s, r * s, r * s], 8, 0)); const n = Math.max(2, Math.round(len / (1.1 * s))); for (let k = 1; k < n; k++) L.add('lacquer', xf(bx(.1 * s, .9 * s, .1 * s), ...at(k / n, 0).toArray(), 0, -Math.atan2(q[2] - z, q[0] - x))); const m = Math.max(1, Math.round(Math.abs(q[1] - y) / .8)); for (let k = 0; k < m; k++) { const c = at((k + .5) / m, 0); L.solid(c.x, c.y - .4, c.z, len / m, 1.4 * s, .22, -Math.atan2(q[2] - z, q[0] - x), 'wood'); } });
}
function flight(L, [cx, z0, z1, w, y0, y1]) {
  const n = Math.round(Math.abs(y1 - y0) / .3), dir = Math.sign(z1 - z0), run = Math.abs(z1 - z0) / n; for (let i = 0; i < n; i++) L.box('stoneAsh', cx, lerp(y0, y1, (i + 1) / n) - .9, z0 + dir * (i + .5) * run, w, .9, run + .1, 0, { wear: .025 });
  const len = D(z1 - z0, y1 - y0), a = Math.atan2(y1 - y0, Math.abs(z1 - z0)); for (const s of [-1, 1]) { L.add('stoneAsh', xf(blockGeo(.9, .9, len + .6, .04, 2), cx + s * (w / 2 + .4), (y0 + y1) / 2 + .2, (z0 + z1) / 2, dir < 0 ? a : -a)); for (let i = 0; i < 6; i++) { const t = (i + .5) / 6; L.solid(cx + s * (w / 2 + .4), lerp(y0, y1, t) - 1.5, lerp(z0, z1, t), .9, 2.3, Math.abs(z1 - z0) / 6); } }
}
/** Arched timber bridge on trestles. */
function bridge(L, a, b, y, rise, w = 4.4) {
  const len = D(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.round(len / .5), t = K.styleOf(L), P = u => [lerp(a[0], b[0], u), y + Math.sin(u * Math.PI) * rise, lerp(a[1], b[1], u)]; for (let i = 0; i < n; i++) { const [x, Y, z] = P((i + .5) / n); L.add('woodDim', xf(blockGeo(len / n - .03, .14, w, .01, i), x, Y, z, 0, ry, Math.cos((i + .5) / n * Math.PI) * Math.PI * rise / len)); if (i % 2 === 0) L.solid(x, Y - .5, z, len / n * 2.2, .58, w, ry, 'wood'); }
  const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len; for (const s of [-1, 1]) { const g = []; for (let i = 0; i <= 16; i++) { const [x, Y, z] = P(i / 16); g.push(V(x + nx * s * w * .44, Y - .5, z + nz * s * w * .44)); } L.add(t.post, limbGeo(g, g.map(() => .34), 6, 0)); } K.railing(L, a[0], a[1], b[0], b[1], y + .1, w, rise);
  for (const u of [.24, .5, .76]) { const [x, Y, z] = P(u), g = L.h(x, z); for (const s of [-1, 1]) { L.add(t.post, limbGeo([V(x + nx * s * (w * .5 + 1.2), g - 1, z + nz * s * (w * .5 + 1.2)), V(x + nx * s * w * .42, Y - .5, z + nz * s * w * .42)], [.36, .28], 8, 0)); } for (let h = g + 4; h < Y - 2; h += 5) L.add(t.post, bx(.34, .34, w + 1.6, x, h, z, ry)); }
}

/** Skin of a crag: split by upright cracks, stepped by ledges, leaning out a little under the turf. */
function crag(L, cx, cz, R, top, seed) {
  const N = 190, M = 26, P = [], I = [], pt = (i, j) => { const a = i / N * TAU, v = j / M, c = Math.cos(a), s = Math.sin(a), n = (fbm(c * 1.7 + cx, s * 1.7 + cz, 4, 31) - .5) * 9, r0 = R + n * .3, u = a * R, foot = L.h(cx + c * (r0 + 9), cz + s * (r0 + 9)) - 3, y = lerp(top - .1, Math.min(foot, top - 4), v ** .9), cu = u / 4.4 + fbm(u * .10, v * 2.2, 2, seed) * 2.6, cell = Math.floor(cu), h = k => { const q = Math.sin(k * 127.1 + seed * 31.7) * 43758.5; return q - Math.floor(q); }, led = h(cell + Math.floor(v * 4.2 + h(cell) * 2) * 57), crack = smooth(.72, 1, Math.abs(((cu % 1) + 1) % 1 - .5) * 2);
    const out = v < .001 ? -1.2 : 1.6 + led * 3.3 + v * 3.4 + (ridged(u * .09, v * 1.8 + seed, 4, seed) - .5) * 3.4 + (fbm(u * .5, y * .5, 3, seed) - .5) * 1.1 - crack * 1.6; return [cx + c * (r0 + out), y + (v < .001 ? .25 : 0), cz + s * (r0 + out)]; };
  for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) P.push(...pt(i, j)); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N, x = P[a * 3], z = P[a * 3 + 2]; if (rd(x, z, 46, 54, -24, 10) < .6) continue; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g.toNonIndexed();
}
/** Rock skin over the founders' cliff: the ground mesh is too coarse for a wall that steep. */
function wall(L) {
  const N = 330, M = 30, P = [], I = [], x0 = -196, x1 = 124, hh = k => { const q = Math.sin(k * 127.1 + 91.7) * 43758.5; return q - Math.floor(q); };
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const x = lerp(x0, x1, i / N), v = j / M, e = (fbm(x * .035, 3.1, 4, 53) - .5) * 13, zt = CLIFF + e - 9.5, zb = CLIFF + e + 5, top = L.h(x, zt - 1.5), foot = L.h(x, zb + 4) - 3, y = lerp(top + .1, Math.min(foot, top - 1), v ** .95), cu = x / 8.5 + fbm(x * .05, v * 2.4, 2, 5) * 2.6, c = Math.floor(cu), led = hh(c + Math.floor(v * 5 + hh(c) * 2) * 57), crack = smooth(.74, 1, Math.abs(((cu % 1) + 1) % 1 - .5) * 2);
    const out = v < .001 ? -2.5 : led * 4.2 + (ridged(x * .05, v * 3 + 2, 4, 21) - .5) * 6 + (fbm(x * .3, y * .3, 3, 9) - .5) * 1.6 - crack * 2.6; P.push(x, y, lerp(zt, zb, Math.min(1, v * 1.15)) + 1.5 + out);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, c = a + N + 1; if (P[a * 3 + 1] - P[(M * (N + 1) + i) * 3 + 1] < 9 && j < 2) continue; I.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g.toNonIndexed();
}
/** Scanned barrels, crates, baskets and jars stacked by the stalls and along the walls. */
function wares(L, S) {
  if (!EXTRA.props) return; const M = { barrel: [], crate: [], basket: [], vase: [] }, q = new THREE.Quaternion(), e = new THREE.Euler(), put = (k, x, z, s, y = 0, ry = S() * TAU) => M[k].push(new THREE.Matrix4().compose(V(x, L.ground(x, z, L.h(x, z) + 1.5, 2).h + y, z), q.setFromEuler(e.set(0, ry, 0)), V(s, s, s)));
  for (const [x, z] of [[4.6, 70], [4.4, 80.5], [38.6, 66.4], [39.4, 84], [8.6, 48.6], [30.2, 48.2], [43.6, 27], [60.5, 54.6], [15.2, 60.2], [47.4, 60.4], [-16, 128], [16.6, 126]]) {
    put('barrel', x, z, S.range(1, 1.15)); L.cyl(x, z, .42, L.h(x, z) - .2, L.h(x, z) + 1, 'wood'); put('barrel', x + S.range(.75, .9), z + S.range(-.3, .3), S.range(.95, 1.1)); const a = S() * TAU, r = S.range(-.3, .3), cx = x - .2, cz = z + 1.15; put('crate', cx, cz, 1.25, 0, Math.PI / 2 + r); if (S() < .6) put('crate', cx + .06, cz, 1.2, .55, Math.PI / 2 - r);
    for (let i = 0; i < 2; i++) put('basket', x + .9 + S.range(0, .5), z + .9 + i * .6, S.range(2, 2.8)); for (let i = 0; i < 2; i++) put('vase', x - .75 + S.range(-.2, .1), z - .55 + i * .45, S.range(1.2, 1.9)); if (a < 2) put('vase', cx + .9, cz + .3, 1.5);
  }
  for (const k in M) if (EXTRA.props[k]?.length) L.flocks.add(EXTRA.props[k].map(({ geo, mat }) => ({ geo, mat, kind: { barrel: .09, crate: .1, basket: .03, vase: .05 }[k] })), M[k], { near: 20, max: 120, r: 1 });
}
function build(L) {
  const S = L.r, C = new City(L); clutter(C); const T = [['a', 9, 7, 2], ['b', 11, 8, 2], ['c', 8, 6.5, 1], ['d', 12, 8, 3], ['e', 14, 7.5, 2]]; for (const [k, w, d, n] of T) { C.type('h:' + k, 'ash', house(w, d, n), far(w, d, n), 11); C.type('o:' + k, 'ash', house(w, d, n, { open: 1, lit: .34 }), far(w, d, n), 23); }
  C.type('pagoda', 'ash', pagoda(4.6, 5), pagoda(4.6, 5, 1)); C.type('keep', 'ash', keep); C.type('stall', 'ash', q => K.stall(q, 0, 0, 0, ['clothAsh', 'clothRust'])); C.type('stall2', 'ash', q => K.stall(q, 0, 0, 0, ['clothAsh', 'clothInk']));
  // ---- levels held by masonry
  const M = (x0, z0, x1, z1, a, b, t) => masonry(L, [x0, z0], [x1, z1], a, b, t);
  M(-19, 106.4, 1.4, 106.4, LOW, TOP); M(11.6, 106.4, 20, 106.4, LOW, TOP); M(19.4, 106, 19.4, 135, LOW, TOP); M(-18.4, 106, -18.4, 135, LOW, TOP);
  M(5.4, 58.4, 22.6, 58.4, LOW, MID); M(39.4, 58.4, 73, 58.4, LOW, MID); M(5.8, 12, 5.8, 59, LOW, MID); M(5.4, 12, 33, 12, LOW, MID); M(32.6, 22.4, 38.8, 22.4, MID, GATE); M(53.2, 22.4, 67, 22.4, MID, GATE); M(32.8, -18, 32.8, 23, LOW, GATE); M(66.4, 10, 66.4, 23, MID, GATE);
  M(-45, 104.4, -18, 104.4, LOW, 20); M(-45, 77.6, -18, 77.6, LOW, 20); M(-18.6, 77, -18.6, 105, LOW, 20); M(-44.4, 77, -44.4, 105, LOW, 20);
  FLIGHT.forEach(f => flight(L, f));
  // ---- railings
  const top = TOP + .2; rail(L, [[-18, top, 106.3], [-11.6, top, 106.3], [-5, top, 106.3], [1.5, top, 106.3]], .74); rail(L, [[11.5, top, 106.3], [19.2, top, 106.3], [19.2, top, 114], [19.2, top, 122], [19.2, top, 130]], 1.05); rail(L, [[-18.2, top, 107.6], [-18.2, top, 115], [-18.2, top, 123], [-18.2, top, 131]], 1.05);
  for (const x of [1.5, 11.5]) rail(L, [0, 1, 2, 3, 4, 5].map(i => [x, lerp(TOP, LOW, i / 5) + .55, lerp(105.4, 78, i / 5)]), .9);
  const mid = MID + .2; rail(L, [[6, mid, 58.3], [12, mid, 58.3], [18, mid, 58.3], [22.4, mid, 58.3]], .85); rail(L, [39.6, 46, 52, 58, 64, 70].map(x => [x, mid, 58.3]), .85); rail(L, [14, 20, 26, 32, 38, 44, 50, 56].map(z => [5.9, mid, z]), .85); const g1 = GATE + .2; rail(L, [[33, g1, 22.3], [38.6, g1, 22.3]], .85); rail(L, [[53.4, g1, 22.3], [59, g1, 22.3], [66, g1, 22.3]], .85);
  // ---- buildings that make the picture
  const P = (k, x, z, ry, o = {}) => C.put(k, x, z, ry, { big: 1.5, ...o }); P('h:d', -31, 90, .5, { s: 1.12, y: 20, big: 2 }); P('o:b', 22, 40, -.18, { y: MID, big: 2.4, s: 1.12 }); P('h:c', 11.5, 31, Math.PI / 2, { y: MID }); P('o:a', 63, 48, -.55, { y: MID, big: 2, s: 1.1 }); P('h:b', 63, 33, -1.2, { y: MID }); P('o:c', -9, 92, .2, { y: LOW, big: 2 }); P('h:a', -9, 66, .4, { y: LOW, big: 2 }); P('o:e', 50, 82, -1.1, { y: LOW, big: 2 }); P('h:a', 30.5, 2, .2, { y: LOW }); P('h:a', 34, -28, .35, { y: 41, s: .9 }); P('h:c', 52, -46, -.3, { y: 41 });
  C.put('pagoda', 42, -37, -.2, { y: 41.6, big: 3, s: 1.06 }); C.put('pagoda', -100, -44, .5, { y: 40.5, big: 2 }); C.put('pagoda', 132, -104, -.5, { y: 62.4, big: 1.4, s: .9 }); C.put('pagoda', -22, -112, .2, { y: 27.4, big: 1.4, s: .8 }); C.put('keep', 88, -3, -.62, { y: 42.4, big: 4 });
  for (const [x, z, k] of [[-78, -196, 'h:d'], [6, -194, 'pagoda'], [-128, -200, 'h:b'], [-30, -206, 'h:e']]) C.put(k, x, z, .2, { y: L.h(x, z) - .5, big: 1 });
  K.arch(L, 46, 19.6, 0, 8, 6.4, { y: GATE - .2, pw: 1.6 }); bridge(L, [56, -33], [70, -18], 41.6, 2.6); bridge(L, [-3, 58], [6.4, 50], 19.1, .9, 3.4); bridge(L, [-45, 92], [-60, 92], 20.2, 1.4, 3.2);
  // ---- the town below
  const used = [[-31, 90, 20], [-7, 90, 15], [-9, 66, 14], [50, 82, 19], [30.5, 2, 13]], ok = (x, z, w) => { const h = L.h(x, z); return Math.abs(h - LOW) < 2.4 && [[w, w], [-w, w], [w, -w], [-w, -w]].every(([a, b]) => Math.abs(L.h(x + a * .6, z + b * .6) - h) < 1.5) && used.every(u => D(u[0] - x, u[1] - z) > (u[2] + w) * .56) && street(x, z) > w * .36 && rd(x, z, 8, 40, 60, 104) > w * .55; };
  for (let i = 0; i < 1500 && used.length < 120; i++) { const x = S.range(-112, 112), z = S.range(-158, 100), k = T[S() * 5 | 0], w = k[1] + 2.4; if (!ok(x, z, w)) continue; const lane = Math.min(Math.abs(x + 24 + Math.sin(z * .04) * 5), Math.abs(x + 62 - Math.sin(z * .05) * 5)) < 15; used.push([x, z, w]); C.put((S() < .3 ? 'o:' : 'h:') + k[0], x, z, (lane ? Math.PI / 2 : 0) + (S() < .5 ? Math.PI : 0) + S.range(-.07, .07), { sy: S.range(.95, 1.1), tint: [0xffffff, 0xe4dcd4, 0xd0d4dc, 0xf0e0d0][S() * 4 | 0] }); }
  // ---- market on the lower square
  for (const [x, z, r, k] of [[-3, 78, 1.2, 'stall'], [-2, 72.5, 1.35, 'stall2'], [-3.4, 83.5, 1.3, 'stall2'], [12, 62.4, 0, 'stall'], [18, 62.4, 0, 'stall2'], [44, 62.6, 0, 'stall'], [41, 72, -1.3, 'stall'], [41.5, 78, -1.2, 'stall2']]) C.put(k, x, z, r, { y: LOW }); const KS = Object.keys(CLUTTER).filter(k => k !== 'pots'); for (let i = 0; i < 46; i++) { const u = [[8, 20, 60.4, 61.4], [3.5, 6, 66, 88], [37, 41, 66, 90], [10, 34, 47, 49.5], [42, 60, 25, 27], [52, 62, 54, 56], [-4, 3, 96, 100]][i % 7], x = S.range(u[0], u[1]), z = S.range(u[2], u[3]); if (L.near(x, z, 1).length) continue; C.put('p:' + KS[S() * KS.length | 0], x, z, S() * TAU, { y: L.h(x, z) }); } for (const [x, z, k] of [[6.4, 75, 'crate'], [7, 76.2, 'barrel'], [6.2, 81, 'crate'], [36.5, 70, 'barrel'], [37, 71.4, 'crate'], [14, 50, 'barrel'], [57, 53, 'crate'], [24, 62, 'crate']]) K.breakable(L, x, z, k); K.cart(L, 30, 88, .7); wares(L, S); K.well(L, 57, 70);
  for (const [x, z, s] of [[22.6, 69.6, 1], [39.4, 69.6, 1], [22.2, 56.4, .9], [39.8, 56.4, .9], [38.4, 34.6, .95], [53.6, 34.6, .95], [38, 20.4, .9], [54, 20.4, .9], [.4, 76.6, 1], [12.6, 76.6, 1], [-15, 109.5, 1.1], [16.4, 130, 1]]) K.stoneLantern(L, x, z, s, { col: 0xff7a2a });
  // ---- lights on cords, white pennants
  const RED = [0xff4a18, 0xff5a1e, 0xff3c14], line = (a, b, n) => { K.lanternLine(L, a, b, n, RED); for (const p of [a, b]) { const g = L.h(p[0], p[2]); if (p[1] - g < 8 && p[1] > g) { L.add('lacquer', xf(new THREE.CylinderGeometry(.08, .1, p[1] - g + .3, 8), p[0], (p[1] + g) / 2, p[2])); L.cyl(p[0], p[2], .14, g, p[1], 'wood'); } } };
  line([5, 19.6, 84], [24, 19.8, 70.6], 9); line([24, 19.8, 70.6], [42, 19.8, 76], 9); line([28, 24.2, 46], [44, 24.4, 37], 8); line([44, 24.4, 37], [60, 24.2, 42], 8); line([10, 24, 47], [20.5, 24, 56.6], 6); line([36.5, 31, 18], [56, 31, 18], 9); line([-10, 19, 82], [3, 19.4, 66], 7); line([41.5, 24.6, 56.4], [58, 24.4, 54], 8); line([-22, 19, 60], [-24, 19, 22], 12);
  const flags = [[21, 21.4, 71.5, .1], [41, 21.4, 70, -.3], [12.5, 21, 76, .3], [39, 27.4, 37, -.2], [54, 27.4, 36.4, -.3], [27.5, 26.6, 56, 0], [36, 33.4, 21, -.1], [-16, 21, 60, .3], [45, 21.2, 90, -.5]], H = []; for (const [x, y, z, r] of flags) { const g = L.h(x, z); L.add('woodDim', xf(new THREE.CylinderGeometry(.05, .07, y - g + .5, 7), x, (y + g) / 2, z)); L.add('woodDim', bx(1.3, .06, .06, x + Math.cos(r) * .6, y, z - Math.sin(r) * .6, r)); L.cyl(x, z, .12, g, y, 'wood'); H.push([x + Math.cos(r) * .66, y, z - Math.sin(r) * .66, r, 1.1, 5]); }
  { const c = Math.cos(-.62), s = Math.sin(-.62), at = (u, v) => [88 + u * c + v * s, -3 - u * s + v * c], [x, z] = at(0, 15); H.push([x, 51.6, z, -.62, 6, 10.5, 1]); for (const u of [-8, 8]) { const [a, b] = at(u, 12.2); K.lantern(L, a, 49, b, 1.8, 0xff5a1e); } } hangings(L, H);
  // ---- four founders
  L.add('rockAsh', wall(L));
  [[-112, 52, 0, .25], [-74, 62, 1, .12], [-37, 54, 2, 0], [-5, 52, 3, -.1]].forEach(([x, y, i, ry]) => stoneHead(i).forEach(([k, g]) => { const f = CLIFF + (fbm(x * .035, 3.1, 4, 53) - .5) * 13 + 2; L.add(k, xf(g.clone(), x, y, f, .04, ry, 0, i === 1 ? 168 : 146)); }));
  // the bright half of the sky behind the viewer: lifts faces that the low sun leaves in shade
  { const f = new THREE.DirectionalLight(0xffc8a4, 1.15); f.position.set(-60, 55, 90); f.target.position.set(0, 0, 0); f.layers.enableAll(); L.group.add(f, f.target); }
  // crags wear real rock, not only ground
  CRAG.forEach(([cx, cz, R, y], i) => { L.add('rockAsh', crag(L, cx, cz, R, y, i * 7 + 3)); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + S() * .5, r = R + 6.5 + S() * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, s = S.range(1.2, 3); if (y - L.h(x, z) > 6 && !paved(x, z) && !L.near(x, z, 2).length) L.add('rockAsh', xf(rockGeo(k % 7 + 2, 3, 15), x, L.h(x, z) + s * .2, z, S(), S() * TAU, 0, s, s * .8, s)); } });
  // ---- cherry, pine and brush
  const free = (x, z, r) => !paved(x, z) && street(x, z) > 2.6 && !L.near(x, z, r).length, cherry = [[-5.3, 107.4, .8], [-15.6, 111, 1.15], [-22.5, 101, 1.05], [23.5, 101, .95], [28.5, 96, .85], [8.6, 52, .7], [39, 30, .62], [58, 25, .7], [61, 17.5, .75], [62.5, 62.5, .8], [46, 54, .6], [31, -26, .7], [30, -40, .7], [70, 14, .9], [75, 20, .8], [-20, 72, .9], [66, 76, .95], [64, 92, 1]]; L.trees('sakura', cherry, 0xf7a8c0); L.trees('sakura', L.scatter(34, (x, z) => free(x, z, 2) && L.h(x, z) < 60 ? .8 : 0, 150, 8), 0xf0a0ba, [.55, .95]);
  L.trees('pine', L.scatter(120, (x, z) => free(x, z, 2) && L.h(x, z) > 18 ? 1 : 0, 300, 6), 0x38482c, [.6, 1.1]); L.trees('broad', L.scatter(560, (x, z) => free(x, z, 2) && L.h(x, z) > 20 ? clamp(Math.sin(x * .061 + 2) * Math.sin(z * .053 + x * .021) * 1.5 + .45, .04, 1) : 0, 300, 3.6), 0x56682e, [.9, 1.7]); L.bushes(L.scatter(220, (x, z) => free(x, z, .6) ? 1 : 0, 160), 0x6e7a3a, false, [.6, 1.3]); { const e = []; for (const [cx, cz, R, y] of CRAG) for (let k = 0; k < R * 3.2; k++) { const a = S() * TAU, r = R + S.range(-3.4, .6), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (Math.abs(L.h(x, z) - y) < 1.5 && !paved(x, z)) e.push([x, z]); } L.bushes(e, 0x66722f, false, [.9, 1.9]); } L.rocks(L.scatter(70, (x, z) => free(x, z, 1) ? 1 : 0, 165), 'rockAsh', [.4, 2]);
  { const s = []; for (const u of used) if (S() < .14) s.push([u[0], L.h(u[0], u[1]) + 10, u[1]]); if (!L.def.film) smoke(L, s); } L.group.add(birds(16, { c: [-30, 70, -60], col: 0x40343a, tip: 0x201820 }));
  C.finish(); L.city = C; L.arena = { x: 24, z: 82, r: 15, y: LOW };
}
