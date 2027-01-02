// Eastern-fantasy building parts: sweeping tiled roofs, tiered towers, lacquered gates, lanterns, bamboo and carved stone.
import { lampMat } from './street.js';
import * as THREE from 'three';
import { limbGeo, blockGeo, xf, merge, clean } from './geo.js';
import { TAU, V, lerp } from '../core/util.js';

const lathe = (pts, seg = 14) => clean(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg));
/** Material names a realm builds with. */
export const STYLE = {
  vale: { col: 'woodRed', roof: 'roofTeal', ridge: 'gold', post: 'woodRed', wall: 'plaster', eave: 'woodRed', band: 'gold', banner: 'clothTeal', lamp: 0xffb050 },
  earth: { roof: 'roofGreen', ridge: 'gold', post: 'woodDark', wall: 'plaster', eave: 'wood', band: 'gold', banner: 'clothGold', lamp: 0xffa640 },
  air: { roof: 'roofBlue', ridge: 'gold', post: 'woodOrange', wall: 'plaster', eave: 'woodOrange', col: 'woodOrange', band: 'gold', banner: 'clothGold', lamp: 0xffd070 },
  water: { col: 'plaster', roof: 'roofDeep', ridge: 'silver', post: 'woodBlue', wall: 'plasterBlue', eave: 'woodBlue', band: 'silver', banner: 'clothBlue', lamp: 0x9fe8ff },
  fire: { col: 'woodBlack', roof: 'roofRed', ridge: 'gold', post: 'woodBlack', wall: 'plasterRose', eave: 'woodBlack', band: 'gold', banner: 'cloth', lamp: 0xff7a30 },
  light: { col: 'marble', roof: 'roofDawn', ridge: 'gold', post: 'marbleTrim', wall: 'marble', eave: 'gold', band: 'gold', banner: 'clothDawn', lamp: 0xffc860 },
  dark: { col: 'obsidian', roof: 'roofVoid', ridge: 'darkMetal', post: 'obsidian', wall: 'obsidian', eave: 'darkMetal', band: 'darkMetal', banner: 'clothVoid', lamp: 0xa24cff },
  ash: { col: 'woodAsh', roof: 'roofAsh', ridge: 'ridgeAsh', post: 'woodAsh', wall: 'plasterAged', eave: 'woodDim', band: 'bronze', banner: 'clothRust', lamp: 0xff6a24 },
  crown: { roof: 'roofGold', ridge: 'gold', post: 'woodRed', wall: 'plaster', eave: 'woodRed', band: 'gold', banner: 'clothPink', lamp: 0xffc060 },
};
export const styleOf = L => STYLE[L.def.style || 'vale'];

/** sides: [eaveA, eaveB, ridgeA, ridgeB] as [x,z]; counter-clockwise seen from above. */
export function sweep(sides, h, { curl = .8, nu = 10, nt = 5, ribs = .75, thick = .16, pow = .55 } = {}) {
  const P = [], I = [], U = [], UI = [], rib = [], ridge = [];
  const at = (s, u, t) => { const k = Math.abs(2 * u - 1) ** 4, q = (1 - t) ** 2, g = 1 + .05 * k * q, ex = lerp(s[0][0], s[1][0], u) * g, ez = lerp(s[0][1], s[1][1], u) * g, rx = lerp(s[2][0], s[3][0], u), rz = lerp(s[2][1], s[3][1], u); return V(lerp(ex, rx, t), h * ((1 - pow) * t + pow * t * t) + curl * k * q, lerp(ez, rz, t)); };
  for (const s of sides) {
    const o = P.length / 3, uo = U.length / 3; for (let j = 0; j <= nt; j++) for (let i = 0; i <= nu; i++) { const p = at(s, i / nu, j / nt); P.push(p.x, p.y, p.z); U.push(p.x, p.y - thick, p.z); }
    for (let j = 0; j < nt; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(o + a, o + b, o + c, o + b, o + d, o + c); UI.push(uo + a, uo + c, uo + b, uo + b, uo + c, uo + d); }
    // fascia closes the eave
    const f = U.length / 3; for (let i = 0; i <= nu; i++) { const p = at(s, i / nu, 0); U.push(p.x, p.y + .02, p.z, p.x, p.y - thick - .12, p.z); } for (let i = 0; i < nu; i++) { const a = f + i * 2; UI.push(a + 1, a + 3, a, a + 3, a + 2, a); }
    const len = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]); if (ribs) { const n = Math.max(3, Math.round(len / ribs)); for (let i = 1; i < n; i++) { const pts = []; for (let j = 0; j <= 4; j++) { const p = at(s, i / n, j / 4 * .97); p.y += .03; pts.push(p); } rib.push(limbGeo(pts, [.085, .075, .075, .07, .05], 4, 0)); } }
    const hp = []; for (let j = 0; j <= 6; j++) { const p = at(s, 0, j / 6); p.y += .07; hp.push(p); } const o0 = hp[0].clone().sub(hp[1]).setY(0).normalize(); hp.unshift(hp[0].clone().addScaledVector(o0, .28).add(V(0, .34 + curl * .22, 0))); ridge.push(limbGeo(hp, [.05, .15, .14, .13, .13, .13, .14, .15], 6, 0));
  }
  const g = (p, i) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(i); q.computeVertexNormals(); return clean(q); };
  return { tiles: rib.length ? merge([g(P, I), ...rib]) : g(P, I), under: g(U, UI), ridge };
}
/** Rectangular hipped roof, ridge along x. w and d are wall sizes. */
export function hipRoof(w, d, h, o = {}) {
  const over = o.over ?? 1.1, W = w / 2 + over, D = d / 2 + over, R = o.point ? .01 : Math.max(W - D * .85, W * .16);
  const r = sweep([[[-W, D], [W, D], [-R, 0], [R, 0]], [[W, D], [W, -D], [R, 0], [R, 0]], [[W, -D], [-W, -D], [R, 0], [-R, 0]], [[-W, -D], [-W, D], [-R, 0], [-R, 0]]], h, o);
  if (!o.point) { r.ridge.push(limbGeo([V(-R - .5, h + .62, 0), V(-R - .12, h + .2, 0), V(-R * .5, h + .08, 0), V(R * .5, h + .08, 0), V(R + .12, h + .2, 0), V(R + .5, h + .62, 0)], [.06, .17, .17, .17, .17, .06], 6, 0)); } else r.ridge.push(clean(xf(new THREE.SphereGeometry(.2, 10, 8), 0, h + .2, 0)), clean(xf(new THREE.ConeGeometry(.09, .7, 8), 0, h + .65, 0)));
  r.ridge = merge(r.ridge); return r;
}
/** Polygonal roof ring from radius Re at the eave to Ri at the top (0 closes to a point). */
export function ringRoof(n, Re, Ri, h, o = {}) {
  const c = (r, i) => { const a = -(i + .5) / n * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }, S = []; for (let i = 0; i < n; i++) S.push([c(Re, i + 1), c(Re, i), c(Ri, i + 1), c(Ri, i)]);
  const r = sweep(S.map(([a, b, p, q]) => [b, a, q, p]), h, { nu: 6, nt: 4, curl: .7, ...o }); r.ridge = merge(r.ridge); return r;
}
export function putRoof(L, r, x, y, z, ry = 0, st = styleOf(L), o = {}) { const T = g => xf(g, x, y, z, 0, ry); L.add(o.roof || st.roof, T(r.tiles)); L.add(o.eave || st.eave, T(r.under)); L.add(o.ridge || st.ridge, T(r.ridge)); }

/** Paper lantern hung at a point. */
export function lantern(L, x, y, z, s = 1, col = styleOf(L).lamp) {
  L._lan ||= new Map(); let a = L._lan.get(col); if (!a) L._lan.set(col, a = []); a.push(xf(lathe([[0, -.42], [.16, -.42], [.33, -.22], [.37, 0], [.33, .22], [.16, .42], [0, .42]], 10), x, y, z, 0, 0, 0, s));
  L.add('gold', xf(lathe([[0, -.52], [.17, -.5], [.17, -.41], [0, -.41]], 8), x, y, z, 0, 0, 0, s)); L.add('gold', xf(lathe([[0, .41], [.17, .41], [.17, .5], [.03, .52], [.03, .9], [0, .9]], 8), x, y, z, 0, 0, 0, s)); L.add('cloth', xf(new THREE.CylinderGeometry(.03, .06, .4, 5), x, y - .7 * s, z, 0, 0, 0, s));
}
export function flushLanterns(L) { for (const [col, list] of L._lan || []) { const m = new THREE.Mesh(merge(list), lampMat(col)); L.group.add(m); } }
/** Lanterns sagging on a cord between two points. */
export function lanternLine(L, a, b, n = 6, cols = [0xff5a30, 0xffc040, 0xff8a40]) { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(V(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * 1.1, lerp(a[2], b[2], t))); } L.add('woodDark', limbGeo(pts, pts.map(() => .025), 4, 0)); for (let i = 1; i < n; i++) lantern(L, pts[i].x, pts[i].y - .62, pts[i].z, .72, cols[i % cols.length]); }
export function bunting(L, a, b, n = 12, ks = ['cloth', 'clothGold', 'clothTeal', 'clothBlue', 'clothWhite']) { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(V(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * .9, lerp(a[2], b[2], t))); } L.add('woodDark', limbGeo(pts, pts.map(() => .02), 4, 0)); const ry = -Math.atan2(b[2] - a[2], b[0] - a[0]); for (let i = 0; i < n; i++) { const p = pts[i].clone().lerp(pts[i + 1], .5), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.2, 0, 0, .2, 0, 0, 0, -.55, .04], 3)); g.computeVertexNormals(); L.add(ks[i % ks.length], xf(g, p.x, p.y, p.z, 0, ry)); } }
/** Carved stone garden lantern with a lit chamber. */
export function stoneLantern(L, x, z, s = 1, o = {}) {
  const y = o.y ?? L.h(x, z) - .1; L.add('smooth', xf(lathe([[0, 0], [.5, 0], [.5, .16], [.3, .26], [.2, .4], [.18, 1.1], [.34, 1.28], [.42, 1.36], [.42, 1.46], [0, 1.46]], 8), x, y, z, 0, 0, 0, s)); L.add('smooth', xf(lathe([[0, 1.9], [.74, 1.84], [.7, 1.92], [.36, 2.16], [.12, 2.34], [.13, 2.46], [.0, 2.62]], 6), x, y, z, 0, 0, 0, s)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; L.add('smooth', xf(blockGeo(.1, .46, .1, .01), x + Math.cos(a) * .32 * s, y + 1.66 * s, z + Math.sin(a) * .32 * s, 0, -a, 0, s)); }
  L._lan ||= new Map(); const c = o.col ?? styleOf(L).lamp; let l = L._lan.get(c); if (!l) L._lan.set(c, l = []); l.push(xf(clean(new THREE.BoxGeometry(.36, .4, .36)), x, y + 1.66 * s, z, 0, .4, 0, s)); L.cyl(x, z, .42 * s, y, y + 2.3 * s);
}
export function lanternPost(L, x, z, ry = 0, col) { const st = styleOf(L), y = L.h(x, z) - .15; L.add(st.post, xf(lathe([[0, 0], [.2, 0], [.2, .3], [.1, .36], [.085, 3.3], [0, 3.35]], 8), x, y, z)); const X = x + Math.cos(ry) * .62, Z = z - Math.sin(ry) * .62; L.add(st.post, xf(blockGeo(1.1, .1, .1, .01), x + Math.cos(ry) * .3, y + 3.1, z - Math.sin(ry) * .3, 0, ry)); lantern(L, X, y + 2.25, Z, .85, col); L.cyl(x, z, .16, y, y + 3.2); }
/** Ceremonial gate: lacquered posts, double beam, tiled roof and a hanging sign. Opening w, clear height h. */
export function gateway(L, x, z, ry, w, h, o = {}) {
  const st = styleOf(L), y = o.y ?? L.h(x, z) - .3, pw = o.pw || 1.5, d = o.d || 1.6, c = Math.cos(ry), s = Math.sin(ry), loc = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], put = (k, g, lx, ly, lz) => { const [X, Z] = loc(lx, lz); L.add(k, xf(g, X, y + ly, Z, 0, ry)); };
  const H = h + 1.1, r = Math.min(.55, pw * .32); for (const q of [-1, 1]) {
    const lx = q * (w / 2 + pw / 2), [X, Z] = loc(lx, 0); L.box(o.mat || 'ivory', X, y, Z, pw, h, d, ry, { hide: true }); put('smooth', lathe([[0, 0], [r * 1.95, 0], [r * 1.95, .5], [r * 1.5, .7], [r * 1.35, 1.1], [0, 1.1]], 10), lx, 0, 0); put(st.post, lathe([[r, .9], [r, H], [0, H]], 14), lx, 0, 0); for (const yy of [1.5, H - 1.7]) put(st.band, lathe([[r * 1.08, yy], [r * 1.12, yy + .08], [r * 1.12, yy + .22], [r * 1.08, yy + .3]], 14), lx, 0, 0);
    if (d > 2 || pw > 1.9) for (const zz of [-1, 1]) { put(st.post, lathe([[r * .7, 0], [r * .7, h * .72], [0, h * .72]], 10), lx, 0, zz * d * .5); put(st.post, blockGeo(.22, .26, d, .01), lx, h * .66, 0); } }
  const W = w + pw * 2; put(st.post, blockGeo(W + 1.2, .5, .5, .02), 0, H - .2, 0); put(st.post, blockGeo(W + .2, .34, .36, .02), 0, H - 1.15, 0); for (let i = 0; i < 5; i++) put(st.band, blockGeo(.3, .7, .34, .02), lerp(-w / 2 + .3, w / 2 - .3, i / 4), H - .67, 0);
  for (let i = 0; i < 6; i++) { const lx = lerp(-W / 2, W / 2, i / 5); put(st.eave, blockGeo(.34, .24, 1.3, .01), lx, H + .16, 0); put(st.eave, blockGeo(.6, .2, 1.9, .01), lx, H + .36, 0); }
  putRoof(L, hipRoof(W + .6, Math.max(1.6, d), 1.5 + w * .1, { over: .95, curl: .75, nu: 12, ribs: L.fine ? .62 : 0 }), x, y + H + .5, z, ry, st);
  put(st.ridge, blockGeo(1.7, .95, .12, .02), 0, H - .72, .32); put(st.roof, blockGeo(1.42, .68, .14, .01), 0, H - .72, .34); put(st.ridge, clean(new THREE.TorusGeometry(.2, .045, 6, 18)), 0, H - .72, .43); put(st.ridge, clean(new THREE.SphereGeometry(.08, 8, 6)), 0, H - .72, .43);
  if (!o.noLamp) for (const q of [-1, 1]) { const [X, Z] = loc(q * w * .33, .1); lantern(L, X, y + H - 2.05, Z, .8); }
  return y + h;
}
/** Tiered tower: every storey is a little smaller and wears its own roof. */
export function pagoda(L, x, y, z, r, H, o = {}) {
  const st = styleOf(L), n = 8, T = Math.max(2, Math.round(H / 5.6)), th = H / T, fine = L.fine; for (let i = 0; i < T; i++) {
    const k = lerp(1, .66, i / Math.max(1, T - 1)), R = r * k, y0 = y + i * th, wh = th - 1.1, last = i === T - 1; const ap = Math.cos(Math.PI / n);
    L.add(i ? st.wall : (o.mat || 'brick'), xf(lathe([[R * .96, 0], [R * .96, wh + .7], [0, wh + .7]], n).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / n)), x, y0, z));
    for (let j = 0; j < n; j++) { const a = (j + .5) / n * TAU, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R; L.add(st.post, xf(new THREE.CylinderGeometry(.2 * k + .06, .22 * k + .06, wh + .6, 7), px, y0 + (wh + .6) / 2, pz)); }
    for (const yy of [.25, wh - .1]) L.add(yy < 1 ? st.post : st.band, xf(lathe([[R * 1.01, 0], [R * 1.05, .04], [R * 1.05, .2], [R * 1.01, .24]], n).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / n)), x, y0 + yy, z));
    if (!o.dark) for (let j = 0; j < n; j += (i ? 1 : 2)) { const a = (j + 1) / n * TAU; o.window(L, x + Math.cos(a) * R * .96 * ap, y0 + wh * .56, z + Math.sin(a) * R * .96 * ap, Math.PI / 2 - a, Math.min(1.1, R * .3), Math.min(1.7, wh * .44), o.glow ?? st.lamp); }
    putRoof(L, ringRoof(n, R * 1.42 + .3, last ? .05 : r * lerp(1, .66, (i + 1) / Math.max(1, T - 1)) * .98, last ? r * 1.15 : 1.15, { curl: .55 + r * .05, ribs: fine && r < 7 ? .8 : 0 }), x, y0 + wh + .35, z, 0, st);
  }
  const t = y + H - .75 + r * 1.15; L.add(st.ridge, xf(lathe([[0, 0], [.4, 0], [.5, .25], [.25, .5], [.3, .8], [.16, 1], [.2, 1.3], [.06, 1.5], [.05, 2.7], [0, 2.8]], 10), x, t, z));
}
/** Upright stone ring to walk through. */
export function moonGate(L, x, z, ry, R = 2.4, o = {}) { const y = (o.y ?? L.h(x, z)) - .2, st = styleOf(L); const g = clean(new THREE.TorusGeometry(R, .42, 8, 40)); L.add('smooth', xf(g, x, y + R * .92, z, 0, ry)); L.add(st.band, xf(clean(new THREE.TorusGeometry(R, .1, 6, 48)), x + Math.sin(ry) * .42, y + R * .92, z + Math.cos(ry) * .42, 0, ry)); for (const s of [-1, 1]) L.cyl(x + Math.cos(ry) * s * R, z - Math.sin(ry) * s * R, .5, y, y + R * 1.6); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; L.add(st.ridge, xf(new THREE.SphereGeometry(.13, 8, 6), x + Math.cos(ry) * Math.cos(a) * R + Math.sin(ry) * .45, y + R * .92 + Math.sin(a) * R, z - Math.sin(ry) * Math.cos(a) * R + Math.cos(ry) * .45)); } }
/** Market stall with a striped awning and goods. */
export function stall(L, x, z, ry, ks = ['cloth', 'clothWhite']) {
  const y = L.h(x, z) - .1, c = Math.cos(ry), s = Math.sin(ry), put = (k, g, lx, ly, lz, rx = 0) => { xf(g, 0, 0, 0, rx); xf(g, lx, ly, lz); xf(g, x, y, z, 0, ry); L.add(k, g); };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put('wood', new THREE.CylinderGeometry(.07, .08, sz > 0 ? 2.3 : 2.9, 6), sx * 1.5, sz > 0 ? 1.15 : 1.45, sz * .8); put('wood', blockGeo(3.2, .12, 1.2, .02), 0, .95, .3); put('woodDark', blockGeo(3.1, .8, .1, .02), 0, .5, .85);
  for (let i = 0; i < 8; i++) { const g = new THREE.PlaneGeometry(.44, 2.5, 1, 4), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, -Math.cos(p.getY(k) * 1.2) * .16); g.computeVertexNormals(); put(ks[i % ks.length], g, -1.54 + i * .44, 2.66, .12, -Math.PI / 2 + .26); }
  const C = ['clothGold', 'cloth', 'clothTeal', 'clothPink']; for (let i = 0; i < 4; i++) { const lx = -1.15 + i * .76; put('woodDark', lathe([[0, 0], [.26, 0], [.32, .2], [.28, .2], [.24, .06], [0, .06]], 9), lx, 1.01, .35); for (let k = 0; k < 6; k++) put(C[(i + (x | 0) + 9) % 4], new THREE.SphereGeometry(.095, 7, 5), lx + Math.cos(k * 1.05) * .13 * (k ? 1 : 0), 1.16 + (k ? 0 : .1), .35 + Math.sin(k * 1.05) * .13 * (k ? 1 : 0)); }
  L.solid(x, y, z, 3.2, 1.1, 1.5, ry, 'wood');
}
/** Vermilion railings that turn a plank walk into a proper bridge. */
export function railing(L, x0, z0, x1, z1, y, w, rise = 0) {
  const st = styleOf(L), n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2)), dx = x1 - x0, dz = z1 - z0, D = Math.hypot(dx, dz), nx = -dz / D, nz = dx / D; for (const s of [-1, 1]) {
    const T = [[], []]; for (let i = 0; i <= n; i++) { const t = i / n, X = lerp(x0, x1, t) + nx * s * w / 2, Z = lerp(z0, z1, t) + nz * s * w / 2, Y = y + Math.sin(t * Math.PI) * rise; L.add(st.post, xf(lathe([[0, -.4], [.1, -.4], [.1, 1.05], [0, 1.1]], 7), X, Y, Z)); L.add(st.ridge, xf(lathe([[0, 1.04], [.14, 1.06], [.15, 1.16], [.07, 1.27], [0, 1.4]], 8), X, Y, Z)); T[0].push(V(X, Y + .9, Z)); T[1].push(V(X, Y + .45, Z)); }
    for (const p of T) L.add(st.post, limbGeo(p, p.map(() => .065), 6, 0)); }
}
