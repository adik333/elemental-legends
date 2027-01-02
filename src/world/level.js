// A playable level: terrain + batched static architecture + vegetation + collision queries + props.
import { EXTRA } from './extras.js';
import * as THREE from 'three';
import { Terrain, HALF } from './terrain.js';
import { Water } from './water.js';
import { triMat, PLANT } from './textures.js';
import { CUT, fernGeo } from './foliage.js';
import { Flocks } from './lod.js';
import { blockGeo, clean, xf, treeGeo, bushGeo, leafTexture, rockGeo } from './geo.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { G, NOISE } from '../core/shaderlib.js';
import { rng, clamp, TAU, lerp } from '../core/util.js';

const CG = 8;
const CL = c => ({ tex: 'silk', scale: 1.1, color: c, side: THREE.DoubleSide, rough: 1 }), RF = (c, o) => ({ tex: 'roof', scale: .42, color: c, bump: 1.5, ...o }), LQ = (c, o) => ({ tex: 'wood', scale: .5, color: c, rough: .62, paint: .3, ...o }), PL = (c, o) => ({ tex: 'plaster', scale: .3, color: c, paint: .55, ...o });
/** Surfaces a realm builds with; tex names a photographed set in assets/mat. */
export const MATS = {
  brick: { tex: 'brick', scale: .34, moss: .3, color: 0xf2e8da }, brickDark: { tex: 'brick', scale: .34, color: 0xa8685c }, ivory: { tex: 'ivory', scale: .3, color: 0xfff6e8, moss: .12 }, cobble: { tex: 'cobble', scale: .4 }, flag: { tex: 'flag', scale: .36 }, pave: { tex: 'pave', scale: .3, color: 0xfff4e4 },
  smooth: { tex: 'smooth', scale: .3, color: 0xe8dcc8, moss: .15 }, smoothDark: { tex: 'smooth', scale: .3, color: 0xa08078 }, rock: { tex: 'rock', scale: .3, moss: .7 }, rockDark: { tex: 'rock', scale: .3, color: 0xb08c80 }, lavaRock: { tex: 'ash', scale: .3, color: 0xffe0d8, glow: 0xff5a12, glowK: 2.6 }, rockSky: { tex: 'cliff', scale: .16, color: 0xf0ecff, moss: .8 },
  wood: { tex: 'planks', scale: .5, color: 0xf0d8b8 }, woodDark: { tex: 'planks', scale: .5, color: 0x9a7458 }, plaster: PL(0xfff4e2), plasterRose: PL(0xf6c8b0), plasterBlue: PL(0xc6dcf0), plasterMint: PL(0xcfe4cc), plasterBurnt: PL(0x8c7a6e, { bump: 1.6 }),
  roof: RF(0xd0603a), roofBlue: RF(0x3c78b8), roofTeal: RF(0x2a8c80), roofGreen: RF(0x4c7c40), roofDeep: RF(0x2c50a0), roofGold: RF(0xf0a838, { rough: .7 }), roofBurnt: RF(0x625650), leafy: { tex: 'cloth', scale: .8, color: 0x4c7c34 }, roofRed: RF(0xb02c30), thatch: { tex: 'bark', scale: .8, color: 0xffe8b0 },
  carpet: { tex: 'cloth', scale: .7, color: 0xb81e1a },
  woodRed: LQ(0xc83826), woodOrange: LQ(0xd87c30), woodBlue: LQ(0x4a78c0), woodBlack: LQ(0x3a2628), silver: { tex: 'metal', scale: .8, color: 0xeef4fa, metal: .9, rough: 1.6 },
  marble: { tex: 'ivory', scale: .26, color: 0xffffff, rough: .8 }, marbleTrim: { tex: 'smooth', scale: .4, color: 0xfff0d2, rough: .7 }, obsidian: { tex: 'smooth', scale: .24, color: 0x4a3f62, rough: .55, bump: 1.4 }, obsidianRock: { tex: 'ash', scale: .26, color: 0x7a68a8, glow: 0x9a3cff, glowK: 2.2 }, darkRock: { tex: 'cliff', scale: .2, color: 0x6a5c8c }, darkMetal: { tex: 'metal', scale: .8, color: 0x8a6cc8, metal: .9, rough: 1.4 }, roofVoid: RF(0x4a2c78), roofDawn: RF(0xf4b23c, { rough: .6 }), clothDawn: CL(0xffd070), clothVoid: CL(0x7a34d0),
  roofAsh: RF(0x75757c, { bump: 1.8, rough: .85 }), ridgeAsh: { tex: 'smooth', scale: .5, color: 0x5c5a5e }, woodAsh: { tex: 'boards', scale: .42, color: 0xd88468, bump: 1.3, rough: .9 }, woodDim: { tex: 'boards', scale: .5, color: 0xc89a80, bump: 1.4 }, inkWood: { tex: 'planks', scale: .6, color: 0x2a1c16 }, lacquer: LQ(0x70301f, { paint: .04, rough: .85 }), plasterAged: { tex: 'plaster', scale: .22, color: 0xd6c6ac, bump: 1.6 }, stoneAsh: { tex: 'rock', scale: .34, color: 0xb8aea2 }, wallAsh: { tex: 'rubble', scale: .3, color: 0xe4d8c8, bump: 1.5, moss: .2, mossCol: 0x5a6a34 }, rockAsh: { tex: 'crag', scale: .11, color: 0xd4d0cc, bump: 1.6, moss: .55, mossCol: 0x6a7438 }, faceAsh: { tex: 'crag', scale: .045, color: 0xe6dcd2, bump: 1.3 }, bronze: { tex: 'metal', scale: .9, color: 0x6e5c3e, metal: .8, rough: 1.9 }, clothRust: CL(0x6e2e1e), clothInk: CL(0x2e3240), clothAsh: CL(0xa89a80),
  bone: { tex: 'plaster', scale: .22, color: 0xf6e6c8, rough: .85, bump: 1.3, side: THREE.DoubleSide }, cliff: { tex: 'rock', scale: .16, color: 0xd6b09a, bump: 1.5, moss: .35 },
  metal: { tex: 'metal', scale: .8, color: 0xb8bcc4, metal: .85, rough: 2.2 }, gold: { tex: 'metal', scale: .8, color: 0xffc050, metal: .92, rough: 1.7 }, bark: { tex: 'bark', scale: .5, moss: .5 }, clay: { tex: 'plaster', scale: .9, color: 0xa8582e, rough: .8 }, glaze: { tex: 'plaster', scale: .7, color: 0x3c6a78, rough: .34, paint: .5 }, sack: { tex: 'cloth', scale: 1.4, color: 0xc8a878 }, straw: { tex: 'cloth', scale: 3, color: 0xe0b060, bump: 2 }, cloth: CL(0xc02820), clothBlue: CL(0x2c68b8), clothGold: CL(0xe0982c), clothTeal: CL(0x1f9684), clothWhite: CL(0xf6eedf), clothPink: CL(0xd86890),
};
/** Plant colours are chosen bright; real leaves are darker and greyer. */
export const nat = c => { const q = new THREE.Color(c), l = q.r * .3 + q.g * .6 + q.b * .1; return q.setRGB(l + (q.r - l) * .72, l + (q.g - l) * .72, l + (q.b - l) * .72).multiplyScalar(.62); };
/** Foliage tint for the photographed leaves: real crowns are far less saturated than a palette colour, and never lighter than about 45 percent. */
const leafCol = c => { const q = new THREE.Color(c), l = q.r * .3 + q.g * .6 + q.b * .1, bloom = q.b > q.g * .9 && q.r > q.g ? 2 : 1, k = .25 / Math.max(.2, l) * (.4 + 1.1 * l) * bloom, z = bloom > 1 ? 1. : q.r > q.g ? .84 : .58; return q.setRGB(l + (q.r - l) * z, l + (q.g - l) * z, l + (q.b - l) * z).multiplyScalar(k); };
let leafTex, treeCache = new Map();

export class Level {
  constructor(game, def) {
    this.game = game; this.def = def; this.q = game.quality; this.r = rng(def.seed || 1); this.group = new THREE.Group(); this.batches = new Map(); this.mats = {}; this.grid = new Map(); this.dyn = []; this.fine = game.quality.grass >= .55; this.sources = []; this.emitters = []; this.breakables = []; this.updaters = []; this.flocks = new Flocks(this); this.interact = [];
    this.terrain = new Terrain(def, this.q); this.group.add(this.terrain.group);
    if (def.water !== undefined) { this.water = new Water(def, game.pipeline.shared, this.q); this.group.add(this.water.mesh); }
  }
  h(x, z) { return this.terrain.height(x, z); }
  /** A key ending in 2 is the same stone seen from both sides (thin carved cloth). */
  mat(k) { if (this.mats[k]) return this.mats[k]; const m = this.mats[k] = triMat(MATS[k] ?? { ...MATS[k.slice(0, -1)], side: THREE.DoubleSide }); if (!MATS[k]) m.shadowSide = THREE.BackSide; return m; }
  // ---- static geometry -------------------------------------------------
  add(k, geo) { geo.computeBoundingBox(); const b = geo.boundingBox, key = k + '|' + Math.floor((b.min.x + b.max.x) / 2 / 105) + '|' + Math.floor((b.min.z + b.max.z) / 2 / 105); let a = this.batches.get(key); if (!a) this.batches.set(key, a = []); a.push(clean(geo)); }
  /** Weathered box: x,z centre; y is the bottom. */
  box(k, x, y, z, w, h, d, ry = 0, o = {}) {
    const sd = this.r() * 99; if (!o.hide) this.add(k, xf(blockGeo(w, h, d, o.wear ?? .06, sd), x, y + h / 2, z, o.rx || 0, ry, o.rz || 0));
    if (o.col !== false && !o.rx && !o.rz) return this.solid(x, y, z, w, h, d, ry, o.type || (k.startsWith('wood') ? 'wood' : 'stone'));
  }
  solid(x, y, z, w, h, d, ry = 0, type = 'stone') { const c = { t: 0, x, z, y0: y, y1: y + h, hx: w / 2, hz: d / 2, c: Math.cos(ry), s: Math.sin(ry), type, R: Math.hypot(w, d) / 2 }; this._reg(c); return c; }
  cyl(x, z, r, y0, y1, type = 'stone') { const c = { t: 1, x, z, r, y0, y1, type, R: r }; this._reg(c); return c; }
  _reg(c) { for (let i = Math.floor((c.x - c.R) / CG); i <= Math.floor((c.x + c.R) / CG); i++) for (let j = Math.floor((c.z - c.R) / CG); j <= Math.floor((c.z + c.R) / CG); j++) { const k = i * 4096 + j; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(c); } c.cells = 1; }
  near(x, z, r = .5) {
    const out = this._n ||= []; out.length = 0;
    for (let i = Math.floor((x - r) / CG); i <= Math.floor((x + r) / CG); i++) for (let j = Math.floor((z - r) / CG); j <= Math.floor((z + r) / CG); j++) { const a = this.grid.get(i * 4096 + j); if (a) for (const c of a) if (!c.off && !out.includes(c)) out.push(c); }
    for (const c of this.dyn) if (!c.off) out.push(c); return out;
  }
  static inside(c, x, z, r = 0) { const dx = x - c.x, dz = z - c.z; if (c.t) return dx * dx + dz * dz < (c.r + r) ** 2; const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c; return Math.abs(lx) < c.hx + r && Math.abs(lz) < c.hz + r; }
  /** Highest walkable surface at or below y+step. */
  ground(x, z, y, step = .55, r = .15, out = this._g ||= {}) {
    let h = this.terrain.height(x, z), type = 'earth', col = null;
    if (this.water?.iceAt(x, z) && this.water.y > h) { h = this.water.y + .06; type = 'ice'; }
    for (const c of this.near(x, z, r)) if (c.y1 > h && c.y1 <= y + step && Level.inside(c, x, z, r)) { h = c.y1; type = c.type; col = c; }
    out.h = h; out.type = type; out.col = col; return out;
  }
  ceiling(x, z, y) { let m = 1e9; for (const c of this.near(x, z)) if (c.y0 >= y && c.y0 < m && Level.inside(c, x, z, .2)) m = c.y0; return m; }
  /** Push a vertical capsule out of solids. */
  collide(p, r, height, step = .55) {
    let hit = null; for (let it = 0; it < 2; it++) for (const c of this.near(p.x, p.z, r)) {
      if (c.y1 <= p.y + step || c.y0 >= p.y + height) continue; const dx = p.x - c.x, dz = p.z - c.z;
      if (c.t) { const d = Math.hypot(dx, dz), m = c.r + r; if (d < m) { const k = d > 1e-4 ? (m - d) / d : 0; p.x += dx * k || m; p.z += dz * k; hit = c; } }
      else {
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c, qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz); let ox = lx - qx, oz = lz - qz, d = Math.hypot(ox, oz);
        if (d < 1e-5) { const ax = c.hx - Math.abs(lx), az = c.hz - Math.abs(lz); if (ax < az) { ox = Math.sign(lx || 1) * (ax + r); oz = 0; } else { ox = 0; oz = Math.sign(lz || 1) * (az + r); } } else if (d < r) { const k = (r - d) / d; ox *= k; oz *= k; } else continue;
        p.x += ox * c.c + oz * c.s; p.z += -ox * c.s + oz * c.c; hit = c;
      }
    } return hit;
  }
  /** March a ray. Returns distance to first solid (or max). */
  ray(o, d, max, out = this._r ||= {}, step = .35) {
    let t = step; out.type = null; out.col = null;
    while (t < max) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y < this.terrain.height(x, z)) { out.type = 'earth'; break; }
      let h = 0; for (const c of this.near(x, z, .05)) if (y > c.y0 && y < c.y1 && Level.inside(c, x, z)) { out.type = c.type; out.col = c; h = 1; break; } if (h) break; t += step;
    }
    out.d = Math.min(t, max); (out.p ||= new THREE.Vector3()).copy(o).addScaledVector(d, out.d); return out;
  }
  clear(a, b, pad = 0) { const d = (this._cd ||= new THREE.Vector3()).subVectors(b, a), L = d.length(); if (L < .5) return true; return this.ray(a, d.multiplyScalar(1 / L), L - pad, this._cr ||= {}, .7).type === null; }
  /** Nearest physical water to a point, or null. Rain counts, faintly. */
  findWater(p, r = 15) {
    let best = null, bd = r; const W = this.water;
    if (W) for (let k = 0; k < 4; k++) { const R = [0, 4, 9, 14][k]; if (R > r) break; for (let i = 0; i < (k ? 10 : 1); i++) { const a = i / 10 * TAU + k, x = p.x + Math.cos(a) * R, z = p.z + Math.sin(a) * R; if (this.terrain.height(x, z) < W.y - .2 && Math.abs(p.y - W.y) < 22 && R < bd && !W.iceAt(x, z)) { bd = R; best = { x, y: W.y, z, r: 2, k: 1 }; } } if (best) break; }
    for (const s of this.sources) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd && Math.abs(s.y - p.y) < 12) { bd = d; best = s; } }
    return best;
  }
  // ---- vegetation ------------------------------------------------------
  leafMat(tint, flutter = .1, sheet = PLANT.leaf, gain = 2.6) {
    const real = !!sheet, soft = real && sheet === EXTRA.blossom, tc = new THREE.Color(tint), mono = tc.b > tc.g * .9 && tc.r > tc.g ? .92 : tc.r > tc.g * 1.15 ? .6 : 0, nrm = sheet === PLANT.leaf && PLANT.leafN; if (!real) leafTex ||= leafTexture(); const m = new THREE.MeshStandardMaterial({ map: sheet || leafTex, color: real ? leafCol(tint) : nat(tint), alphaTest: .42, side: THREE.DoubleSide, roughness: .9 }); m.alphaToCoverage = this.game?.quality.msaa > 0;
    m.onBeforeCompile = s => {
      s.uniforms.uTime = G.uTime; s.uniforms.uWind = G.uWind; s.uniforms.uSunDir = G.uSunDir; s.uniforms.uSunCol = G.uSunCol; s.uniforms.uSkyOn = G.uSkyOn; if (nrm) s.uniforms.tLn = { value: nrm };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;uniform vec3 uWind;varying float vAO;varying float vTint;${NOISE}`).replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip=instanceMatrix[3].xyz;float ph=ip.x*.13+ip.z*.17;transformed+=vec3(sin(uTime*2.3+position.y*1.7+position.x*2.+ph),sin(uTime*2.9+position.z*2.1+ph)*.6,cos(uTime*2.1+position.x*1.9+ph))*${flutter.toFixed(3)}*(.4+vn(ip.xz*.1+uTime*.3));transformed.xz+=uWind.xz*.035*position.y*(.5+.5*sin(uTime*.8+ph));vAO=clamp(normal.y*.5+.5,0.,1.);vTint=h21(floor(ip.xz*3.));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAO;varying float vTint;uniform vec3 uSunDir,uSunCol;uniform float uSkyOn;${nrm ? 'uniform sampler2D tLn;' : ''}${CUT}`).replace('#include <map_fragment>', `#include <map_fragment>\n${real ? `diffuseColor.a=cutA(diffuseColor.a,vMapUv,2048.);{float ql=dot(texture2D(map,vMapUv).rgb,vec3(.3,.6,.1)),q=ql*4.6;${mono ? `diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*ql,${mono});` : ''}diffuseColor.rgb=min(diffuseColor.rgb*${gain.toFixed(2)}*mix(1.,clamp(q,.35,1.7),.55),vec3(.95));}` : ''}{float up=clamp(vAO,0.,1.);vec3 lo=diffuseColor.rgb*vec3(.44,.62,.72),hi=diffuseColor.rgb*vec3(1.12,1.08,.92);diffuseColor.rgb=mix(lo,hi,smoothstep(.12,.40,up)*.55+smoothstep(.55,.80,up)*.45)*mix(.86,1.14,vTint);diffuseColor.rgb*=mix(vec3(1.10,1.,.86),vec3(.90,1.,1.02),fract(vTint*7.3));}diffuseColor.a*=smoothstep(.7,2.4,length(vViewPosition));`)
        .replace('#include <normal_fragment_begin>', `vec3 normal=normalize(vNormal);${nrm ? 'normal=normalize(normal+(texture2D(tLn,vMapUv).xyz*2.-vec3(1.,1.,1.6))*1.05);' : ''}${soft ? 'normal=normalize(normal*.55+(viewMatrix*vec4(0.,1.,0.,0.)).xyz);diffuseColor.rgb*=vec3(1.,.84,.90);' : ''}vec3 nonPerturbedNormal=normal;`).replace('#include <emissivemap_fragment>', 'float bl=pow(max(dot(normalize(-vViewPosition),normalize((viewMatrix*vec4(uSunDir,0.)).xyz)),0.),3.);totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*(bl*mix(.55,.13,uSkyOn)+.05);');
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${soft ? '{float lo=dot(outgoingLight,vec3(.3,.6,.1)),dl=dot(diffuseColor.rgb,vec3(.3,.6,.1));outgoingLight*=.74/(.42+lo*1.25)*mix(.62,1.2,smoothstep(.10,.62,dl));}' : ''}
#include <opaque_fragment>
if(gl_FragColor.a>.6)gl_FragColor.a=8.;`); // the ink pass must know leaves from walls
    }; m.customProgramCacheKey = () => 'leaf' + flutter + real + gain + !!nrm + mono; return m;
  }
  inst(geo, mat, mats4, shadow = true) { const m = new THREE.InstancedMesh(geo, mat, mats4.length); mats4.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); return m; }
  /** place(kind, count, region fn) -> positions; mask returns 0..1 probability */
  scatter(count, mask, R = 180, minD = 0) { const out = []; let tries = 0; while (out.length < count && tries++ < count * 30) { const x = this.r.range(-R, R), z = this.r.range(-R, R); if (this.r() > mask(x, z) || this.def.site?.(x, z)) continue; if (minD && out.some(p => Math.hypot(p[0] - x, p[1] - z) < minD)) continue; out.push([x, z]); } return out; }
  trees(kind, pts, tint = 0x9ab060, scale = [.85, 1.25], variants = 3) {
    const byV = Array.from({ length: variants }, () => []), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    pts.forEach(([x, z, sc], i) => { const k = sc ?? this.r.range(...scale), y = this.h(x, z) - .15, M = new THREE.Matrix4().compose(v.set(x, y, z), q.setFromAxisAngle(up, this.r() * TAU), s.set(k, k, k)); if (this.def.clear?.some(c => Math.hypot(c[0] - x, c[1] - z) < c[2])) return; byV[i % variants].push(M); this.cyl(x, z, { ancient: 1.25, broad: .4, pine: .45, dead: .35, sakura: .36, bamboo: .9, palm: .3 }[kind] * k, y - 1, y + 9 * k, 'wood'); });
    const bm = this.mats['trunk' + kind] ||= triMat(kind === 'bamboo' ? { tex: 'smooth', scale: .5, color: 0x9ab458, rough: .8 } : { tex: 'bark', scale: kind === 'ancient' ? .5 : .8, moss: kind === 'dead' || kind === 'palm' || kind === 'sakura' ? 0 : .6, color: kind === 'dead' ? 0xd8c4b4 : kind === 'sakura' ? 0x8a6a60 : kind === 'palm' ? 0xf8e0c4 : 0xffffff }), lm = kind === 'dead' ? null : kind === 'sakura' && EXTRA.blossom ? this.leafMat(0xffffff, .06, EXTRA.blossom, 1.25) : this.leafMat(tint);
    byV.forEach((list, i) => { if (!list.length) return; const key = kind + i; let g = treeCache.get(key); if (!g) treeCache.set(key, g = treeGeo(kind, i + 1)); const P = [{ geo: g.trunk, mat: bm, kind: kind === 'ancient' ? .42 : .22 }]; if (g.leaves) P.push({ geo: g.leaves, mat: lm, kind: 'leaf', receive: false }); this.flocks.add(P, list, { near: kind === 'ancient' ? 62 : 46, r: kind === 'ancient' ? 14 : 10 }); });
  }
  bushes(pts, tint, fern, scale = [.7, 1.5]) { if (!pts.length) return; const m = pts.map(([x, z]) => new THREE.Matrix4().compose(new THREE.Vector3(x, this.h(x, z) - .08, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.r() * TAU), new THREE.Vector3().setScalar(this.r.range(...scale)))); const real = fern && PLANT.card; this.flocks.add([{ geo: real ? fernGeo() : bushGeo(fern ? 2 : 1, fern), mat: real ? this.leafMat(tint, .03, PLANT.card, 3.4) : this.leafMat(tint, .05), kind: real ? .01 : 'leaf', shadow: false, receive: false }], m, { near: 36, max: 150, r: 1 }); }
  /** Small leafy plants at exact spots: [x, z, size, lift]. */
  shrubs(pts, tint) { if (!pts.length) return; const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); this.inst(bushGeo(3, false), this.leafMat(tint, .03), pts.map(([x, z, s, y]) => new THREE.Matrix4().compose(new THREE.Vector3(x, this.h(x, z) + y, z), q.setFromAxisAngle(up, this.r() * TAU), new THREE.Vector3(s, s, s))), true).receiveShadow = false; }
  rocks(pts, matKey = 'rock', scale = [.4, 1.6], collide = true) {
    const by = [[], [], [], []]; pts.forEach(([x, z, sc], i) => { const k = sc ?? lerp(scale[0], scale[1], this.r() ** 2.2), y = this.h(x, z), sq = this.r.range(.6, 1.1); by[i % 4].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + k * .18, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(this.r.range(-.3, .3), this.r() * TAU, this.r.range(-.3, .3))), new THREE.Vector3(k, k * sq, k * this.r.range(.8, 1.2)))); if (collide && k > .7) this.cyl(x, z, k * .78, y - 1, y + k * .85 * sq, 'stone'); });
    by.forEach((l, i) => l.length && this.flocks.add([{ geo: rockGeo(i + 2, 3, 13), mat: this.mat(matKey), kind: .34 }], l, { near: 34, r: 1.4 }));
  }
  // ---- lifecycle -------------------------------------------------------
  finalize() {
    for (const [key, list] of this.batches) { const k = key.split('|')[0], m = new THREE.Mesh(mergeGeometries(list, false), this.mat(k)); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); list.forEach(g => g.dispose()); }
    this.batches.clear();
  }
  update(dt, p) {
    this.flocks.update(); this.terrain.eye = this.game.camera; this.terrain.update(dt); this.water?.update(dt, p); for (const u of this.updaters) u(dt);
    for (const e of this.emitters) { if (e.off) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < (e.range || 70)) e.fn(dt, d, e); }
  }
  /** The higher you fly, the further you may roam. */
  bounds(p) { const R = (this.def.radius || 170) + Math.max(0, p.y - 70) * .85, d = Math.hypot(p.x, p.z); if (d > R) { p.x *= R / d; p.z *= R / d; } }
  dispose() { this.disposed = true; this.terrain.dispose(); this.water?.dispose(); this.group.traverse(o => { if (o.geometry && ![...treeCache.values()].some(t => t.trunk === o.geometry || t.leaves === o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh || o.isBatchedMesh) o.dispose(); }); for (const k in this.mats) if (!this.mats[k].userData.keep) this.mats[k].dispose(); this.group.removeFromParent(); }
}
