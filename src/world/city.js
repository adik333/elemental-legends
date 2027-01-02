// Cities: a few carefully built houses, stamped hundreds of times in single multi-draw batches with a light far version.
import * as THREE from 'three';
import * as K from './kit.js';
import { blockGeo, xf, merge, clean } from './geo.js';
import { Level } from './level.js';
import { paperMat, lampMat, CLUTTER } from './street.js';
import { G } from '../core/shaderlib.js';
import { rng, lerp, TAU, V } from '../core/util.js';

const lathe = (p, s = 14) => clean(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), s));
/** Looks like a level to the building kit, but only remembers the parts. */
class Stock {
  constructor(L, style, seed) { this.game = L.game; this.def = { style }; this.r = rng(seed); this.fine = false; this.parts = new Map(); this.cols = []; this.emitters = []; this.sources = []; }
  h() { return 0; }
  add(k, g) { let a = this.parts.get(k); if (!a) this.parts.set(k, a = []); a.push(clean(g)); }
  box(...a) { return Level.prototype.box.apply(this, a); }
  solid(x, y, z, w, h, d, ry = 0, type = 'stone') { const c = { t: 0, x, y, z, w, h, d, ry, type }; this.cols.push(c); return c; }
  cyl(x, z, r, y0, y1, type = 'stone') { const c = { t: 1, x, z, r, y0, y1, type }; this.cols.push(c); return c; }
  done() { for (const [col, l] of this._win || []) for (const g of l) this.add('~' + col, g); for (const [col, l] of this._lan || []) for (const g of l) this.add('*' + col, g); const o = new Map(); for (const [k, l] of this.parts) o.set(k, merge(l)); return o; }
}
const strip = g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
/** Plain hip roof for the distance. */
const plainRoof = (w, d, h, over = 1.25) => { const W = w / 2 + over, D = d / 2 + over, R = Math.max(W - D * .85, W * .16), P = []; const t = (...q) => q.forEach(p => P.push(...p)); const a = [-W, .35, D], b = [W, .35, D], c = [W, .35, -D], e = [-W, .35, -D], r = [R, h, 0], l = [-R, h, 0]; t(a, b, r, a, r, l, c, e, l, c, l, r, b, c, r, e, a, l, a, e, c, a, c, b); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
const box = (w, h, d, x = 0, y = 0, z = 0) => xf(clean(new THREE.BoxGeometry(w, h, d)), x, y + h / 2, z);

export class City {
  constructor(L) { this.L = L; this.types = new Map(); this.items = []; this.t = 0; }
  /** Build a prototype at the origin. far(put) draws the cheap stand-in with materials the full one also uses. */
  type(name, style, build, far, seed = 7) { const S = new Stock(this.L, style, seed); build(S, K.styleOf(S)); const F = new Stock(this.L, style, seed); far?.(F, K.styleOf(F)); const near = S.done(), far2 = F.done(), n = m => { let v = 0; for (const g of m.values()) v += g.attributes.position.count / 3; return v; }; this.types.set(name, { near, far: far2, cols: S.cols, em: S.emitters, tris: [n(near), n(far2)] }); }
  put(name, x, z, ry = 0, o = {}) {
    const T = this.types.get(name), s = o.s || 1, y = o.y ?? this.L.h(x, z), c = Math.cos(ry), n = Math.sin(ry), sy = s * (o.sy || 1); this.items.push({ T, m: new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, sy, s)), x, y, z, tint: o.tint, lod: -1, ids: [], big: o.big || 1 });
    for (const q of T.cols) { const X = x + (q.x * c + q.z * n) * s, Z = z + (-q.x * n + q.z * c) * s; if (q.t) this.L.cyl(X, Z, q.r * s, y + q.y0 * sy, y + q.y1 * sy, q.type); else this.L.solid(X, y + q.y * sy, Z, q.w * s, q.h * sy, q.d * s, q.ry + ry, q.type); }
    if (!o.quiet) for (const e of T.em) this.L.emitters.push({ ...e, x: x + (e.x * c + e.z * n) * s, y: y + e.y * sy, z: z + (-e.x * n + e.z * c) * s });
  }
  finish() {
    const L = this.L, B = new Map(), need = new Map(); // material -> batch
    for (const it of this.items) for (const k of it.T.near.keys()) need.set(k, (need.get(k) || 0) + 1);
    for (const [k, n] of need) {
      let v = 0; const gs = []; for (const T of this.types.values()) for (const [w, m] of [['n', T.near], ['f', T.far]]) { const g = m.get(k); if (g) { strip(g); v += g.attributes.position.count; gs.push([T, w, g]); } }
      const mat = k[0] === '~' ? this._glow(k) : k[0] === '*' ? this._lamp(k) : L.mat(k), b = new THREE.BatchedMesh(n, v, 0, mat); b.sortObjects = false; for (const [T, w, g] of gs) (T['id' + w] ||= new Map()).set(k, b.addGeometry(g)); b.castShadow = k[0] !== '~' && k[0] !== '*'; b.receiveShadow = true; b.matrixAutoUpdate = false; B.set(k, b); L.group.add(b);
    }
    const col = new THREE.Color(), paint = [...B].filter(([k]) => /^(roof|plaster)/.test(k)).map(([k]) => k), W = new THREE.Color(0xffffff);
    for (const it of this.items) for (const k of it.T.near.keys()) { const b = B.get(k), id = b.addInstance(it.T.idn.get(k)); b.setMatrixAt(id, it.m); if (paint.includes(k)) b.setColorAt(id, it.tint !== undefined && /^roof/.test(k) ? col.setHex(it.tint) : W); it.ids.push([b, id, it.T.idn.get(k), it.T.idf?.get(k)]); }
    for (const T of this.types.values()) for (const m of [T.near, T.far]) m.forEach(g => g.dispose());
    this.stats = { items: this.items.length, batches: B.size, tris: 0 }; this.lod(L.game.camera?.position || V(), true); L.updaters.push(dt => { if ((this.t -= dt) < 0) { this.t = .25; this.lod(L.game.camera.position); } });
  }
    _glow(k) { const m = this.L.mats[k] = paperMat(+k.slice(1)); if (k === '~' + 0xd06a24) m.color.setHex(0x7a5436); return m; }
  _lamp(k) { return this.L.mats[k] = lampMat(+k.slice(1)); }
  lod(p, all) { const R = this.L.q.grass >= 1.5 ? 95 : this.L.q.grass >= .9 ? 68 : this.L.q.grass >= .5 ? 52 : 38; for (const it of this.items) { const d = Math.hypot(it.x - p.x, (it.y - p.y) * .8, it.z - p.z) / it.big, l = d < R * (it.lod === 0 ? 1.08 : 1) ? 0 : 1; if (l === it.lod && !all) continue; it.lod = l; for (const [b, id, n, f] of it.ids) { if (l && f === undefined) b.setVisibleAt(id, false); else { b.setGeometryIdAt(id, l ? f : n); b.setVisibleAt(id, true); } } } }
}

// ---- house catalogue ------------------------------------------------------
const farHouse = (w, d, h, o = {}) => (S, st) => { S.add(o.wall || st.wall, box(w, h, d, 0, .8, 0)); S.add('brick', box(w + .9, 1.1, d + .9, 0, -.3, 0)); for (let i = 0; i < 4; i++) for (const q of [-1, 1]) S.add(st.post, box(.34, h, .34, w * (i / 3 - .5), .8, q * d / 2)); for (let f = 0; f < (h > 5 ? 2 : 1); f++) for (const q of [-1, 1]) for (const e of [-.34, .34]) S.add('~' + st.lamp, box(1.3, 1.1, .1, w * e, 1.95 + f * h * .5, q * (d / 2 + .04))); S.add(st.roof, xf(plainRoof(w, d, d * .52), 0, h + .7, 0)); if (h > 5) S.add(st.roof, xf(plainRoof(w, d, .7, 1.1), 0, .8 + h * .5 - .3, 0)); };
/** Registers eight houses in one palette under names like 'fire:tea'. */
export function houses(C, style, key = style) {
  const T = (n, b, f, s) => C.type(key + ':' + n, style, b, f, s);
  T('small', S => K.house(S, 0, 0, 0, 8, 6.5, { smoke: false }), farHouse(8, 6.5, 3.4));
  T('two', S => K.house(S, 0, 0, 0, 9, 7, { h: 6.2, smoke: false }), farHouse(9, 7, 6.2));
  T('row', S => K.house(S, 0, 0, 0, 14, 6.6, { h: 6, smoke: false }), farHouse(14, 6.6, 6));
  T('shop', (S, st) => { K.house(S, 0, 0, 0, 9.5, 7, { h: 6.4, smoke: false }); K.stall(S, -2.7, 5.2, 0, [st.banner, 'clothWhite']); S.add(st.post, xf(blockGeo(.16, 2.6, .9, .02), 4.4, 4.9, 4.4)); S.add(st.band, xf(blockGeo(.2, 2.1, .62, .02), 4.4, 5.1, 4.4)); for (const q of [-1, 0, 1]) S.add(st.banner, xf(clean(new THREE.PlaneGeometry(1.5, .85, 3, 1)), 1.9 + q * .02, 3.5, 3.85 + q * .01)); }, farHouse(9.5, 7, 6.4));
  T('tall', (S, st) => { K.house(S, 0, 0, 0, 8.5, 8, { h: 6.4, smoke: false }); const y = 8.6; S.add(st.wall, box(6, 3.4, 5.6, 0, y, 0)); for (const a of [-1, 1]) for (const b of [-1, 1]) S.add(st.post, xf(new THREE.CylinderGeometry(.17, .17, 3.4, 8), a * 3, y + 1.7, b * 2.8)); for (const q of [-1, 1]) for (const b of [-1, 1]) K.window_(S, b * 1.5, y + 1.9, q * 2.84, q > 0 ? 0 : Math.PI, 1.2, 1.2, st.lamp); K.putRoof(S, K.hipRoof(6, 5.6, 3, { over: 1.4, curl: 1, ribs: 0 }), 0, y + 3.3, 0, 0, st); S.solid(0, y, 0, 6, 3.6, 5.6); },
    (S, st) => { farHouse(8.5, 8, 6.4)(S, st); S.add(st.wall, box(6, 3.4, 5.6, 0, 8.6, 0)); S.add(st.roof, xf(plainRoof(6, 5.6, 3, 1.4), 0, 11.9, 0)); });
  T('tea', (S, st) => { // open pavilion on posts above a closed ground floor
    K.house(S, 0, 0, 0, 11, 8.5, { h: 3.6, smoke: false }); const y = 6; S.add(st.post, box(9.6, .3, 7.4, 0, y, 0)); for (let i = 0; i < 4; i++) for (const b of [-1, 1]) S.add(st.post, xf(new THREE.CylinderGeometry(.16, .16, 3.2, 8), lerp(-4.4, 4.4, i / 3), y + 1.8, b * 3.3)); for (const b of [-1, 1]) { S.add(st.band, box(9.4, .1, .1, 0, y + 1.2, b * 3.3)); S.add(st.post, box(9.4, .1, .08, 0, y + .75, b * 3.3)); } for (const a of [-1, 1]) S.add(st.band, box(.1, .1, 6.6, a * 4.4, y + 1.2, 0)); K.putRoof(S, K.hipRoof(9.4, 7.2, 3.4, { over: 1.5, curl: 1.2, ribs: 0 }), 0, y + 3.4, 0, 0, st); for (const a of [-3, -1, 1, 3]) K.lantern(S, a, y + 2.5, 3.6, .9); S.solid(0, y + 3.4, 0, 9.4, 1.6, 6); },
    (S, st) => { farHouse(11, 8.5, 3.6)(S, st); S.add(st.roof, xf(plainRoof(9.4, 7.2, 3.4, 1.5), 0, 9.4, 0)); S.add(st.wall, box(3, 3, 2.4, 0, 6, 0)); });
  T('pagoda', S => K.tower(S, 0, 0, 3.6, 21, { roof: 1, y: 1 }), (S, st) => { for (let i = 0; i < 4; i++) { const k = lerp(1, .66, i / 3); S.add(i ? st.wall : 'brick', xf(lathe([[3.5 * k, 0], [3.5 * k, 4.8], [0, 4.8]], 8), 0, i * 5.4, 0)); S.add(st.roof, xf(lathe([[3.6 * k * 1.42, 4.8], [3.6 * k * .8, i === 3 ? 8 : 6.1], [0, i === 3 ? 9 : 6.1]], 8), 0, i * 5.4 - .3, 0)); } });
  T('court', (S, st) => { K.house(S, 0, -5.5, 0, 14, 6.5, { h: 6, smoke: false }); K.house(S, -7.4, 2.6, Math.PI / 2, 8, 5, { smoke: false }); K.house(S, 7.4, 2.6, -Math.PI / 2, 8, 5, { smoke: false }); K.arch(S, 0, 8, 0, 3.6, 3.8, { noLamp: true }); for (const q of [-1, 1]) { S.box(st.wall, q * 5.2, 0, 8, 4.6, 2.6, .4); S.add(st.roof, xf(plainRoof(4.6, .4, .6, .35), q * 5.2, 2.3, 8)); } },
    (S, st) => { S.add(st.wall, box(14, 6, 6.5, 0, .8, -5.5)); S.add(st.roof, xf(plainRoof(14, 6.5, 3.4), 0, 6.7, -5.5)); for (const q of [-1, 1]) { S.add(st.wall, box(5, 3.4, 8, q * 7.4, .8, 2.6)); S.add(st.roof, xf(plainRoof(8, 5, 2.6), q * 7.4, 4.1, 2.6, 0, Math.PI / 2)); } });
}
/** Goods and furniture for the streets; hidden with distance. */
export function clutter(C) { for (const k in CLUTTER) C.type('p:' + k, 'crown', q => CLUTTER[k](q)); }
/** Radius each house needs along a street. */
export const WIDTH = { small: 10.5, two: 11.5, row: 16.5, shop: 12.5, tall: 11.5, tea: 13.5, pagoda: 11, court: 21 };
