// The six realms. Each definition owns its landforms, atmosphere, dressing and points of interest.
import * as THREE from 'three';
import { fbm, ridged, noise2, smooth, lerp, clamp, segDist, polyDist, TAU, V } from '../core/util.js';
import * as K from './kit.js';
import { waterfallMesh } from './water.js';
import { lavaPlane } from './lava.js';
import { rockGeo, limbGeo, blockGeo, xf, clean } from './geo.js';
import { triMat } from './textures.js';
import { capital } from './capital.js';
import { rift } from './rift.js';
import { spine } from './spine.js';

const D = Math.hypot;
/** Mountain ring that closes the horizon. */
const rim = (x, z, r0, r1, h, s) => { const d = D(x, z); return smooth(r0, r1, d) * h * (.35 + .9 * ridged(x * .011, z * .011, 5, s)) * (d > 420 ? lerp(1, .55, smooth(420, 850, d)) : 1); };
const flat = (h, x, z, cx, cz, r, y, soft = 12) => lerp(y, h, smooth(r, r + soft, D(x - cx, z - cz)));
const alongPath = (h, x, z, pts, w, soft = 5) => { let b = 1e9, y = h; for (let i = 0; i < pts.length - 1; i++) { const [d, t] = segDist(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); if (d < b) { b = d; y = lerp(pts[i][2], pts[i + 1][2], t * t * (3 - 2 * t)); } } return lerp(y, h, smooth(w, w + soft, b)); };
const natural = (dirtAt, sandY = -99) => (x, z, h, sl) => { const n = fbm(x * .05, z * .05, 3, 3), rock = smooth(.62, 1.05, sl + (n - .5) * .4), sand = smooth(sandY + 1.3, sandY + .4, h) * (1 - rock); let dirt = clamp(dirtAt(x, z) + smooth(.62, .74, n) * .6) * (1 - rock) * (1 - sand); return [Math.max(0, 1 - rock - dirt - sand), dirt, rock, sand]; };

// ---- 1. Whispering Vale -------------------------------------------------
const P1 = [[0, 146, 5], [-6, 118, 5], [-20, 96, 5.4], [-12, 70, 3], [0, 52, 1.6], [6, 30, 3], [-30, 22, 5], [-56, 14, 6.4], [-40, -16, 8], [-12, -38, 11], [0, -62, 9], [0, -95, 8]];
const RIV = [[190, 46], [92, 50], [58, 54], [20, 44], [-30, 52], [-80, 66], [-200, 60]];
const vale = {
  id: 1, name: 'The Awakening', style: 'vale', path: P1, pathD: (x, z) => polyDist(x, z, P1), arenaFree: (x, z) => D(x, z + 95) > 31, flowers: [0xffffff, 0xffd83a, 0xff78b4, 0x8f8bff, 0xff5a48], place: 'Whispering Vale', seed: 11, radius: 172, water: 0, waves: .05, flow: [-.35, .05], layers: ['grass', 'dirt', 'rock', 'sand'], start: [0, 146, 0], music: 'forest',
  waterCol: { deep: 0x0a6a9a, shallow: 0x48d0c0, abs: [.38, .09, .07] }, grass: { base: 0x2f7a1c, tip: 0x8fd838, dry: 0xe2ee72, h: .56, flower: .03, flowerCol: 0xfff0c8, mask: (x, z) => smooth(2.2, 4.5, polyDist(x, z, P1)) },
  atmos: { zenith: 0x1766d8, horizon: 0xa9dcff, cloudLit: 0xffffff, cloudDark: 0xa4c4ee, cov: .46, sunCol: 0xfff0cf, sunGlow: .9, sunI: 4.6, az: 2.5, el: .74, ambI: 1.2, amb: 0xc0e0ff, ground: 0x8fa050, fog: .0013, fogY: 2, fogK: .07, drift: [0, .0003], exp: 1.05, sat: 1.12, lift: [.0, .008, .02], gain: [1.02, 1.01, 1] },
  weather: { leaves: 3, motes: 9, mist: .5 },
  height(x, z) {
    let h = 5 + (fbm(x * .013, z * .013, 5, 1) - .5) * 20 + (fbm(x * .06, z * .06, 3, 2) - .5) * 2.2 + rim(x, z, 128, 230, 95, 4);
    const cl = smooth(66, 74, x + (fbm(z * .05, 3, 3) - .5) * 14) * smooth(110, 86, z) * smooth(4, 24, z); h = lerp(h, 21 + (fbm(x * .05, z * .05, 3) - .5) * 5, cl * .97);
    h = alongPath(h, x, z, P1, 3.4, 9); h = flat(h, x, z, 0, -95, 25, 8, 16); h = flat(h, x, z, -56, 14, 9, 6.4, 8); h = flat(h, x, z, -12, -38, 8, 11, 7); h = flat(h, x, z, 0, 146, 7, 5, 8); h = flat(h, x, z, -20, 96, 7, 5.4, 8);
    const rd = polyDist(x, z, RIV), up = smooth(74, 80, x), bed = lerp(-2.6, 17.5, up); h = Math.min(h, lerp(bed, h, smooth(4.5, 12, rd))); const pd = D(x - 58, z - 54); h = Math.min(h, lerp(-4, h, smooth(8, 18, pd) + (x > 70 ? 1 : 0))); return h;
  },
  splat: natural((x, z) => smooth(3.4, 1.4, polyDist(x, z, P1) + (noise2(x * .5, z * .5) - .5) * 2) , 0),
  build(L) {
    const dry = (x, z) => L.h(x, z) > .9, off = (x, z, r = 6) => polyDist(x, z, P1) > r, arena = (x, z) => D(x, z + 95) > 30;
    const anc = L.scatter(46, (x, z) => dry(x, z) && off(x, z, 7.5) && arena(x, z) && L.h(x, z) < 26 ? 1 : 0, 165, 13); L.trees('ancient', anc, 0x74d234);
    L.trees('broad', L.scatter(90, (x, z) => dry(x, z) && off(x, z, 6) && arena(x, z) && L.h(x, z) < 30 ? fbm(x * .03, z * .03, 3, 8) : 0, 170, 5), 0x9be23e); L.trees('pine', L.scatter(150, (x, z) => { const d = D(x, z); return d > 110 && dry(x, z) && off(x, z, 7) ? 1 : 0; }, 230, 5), 0x34a05a);
    L.bushes(L.scatter(260, (x, z) => dry(x, z) && off(x, z, 3.5) && arena(x, z) ? .8 : 0, 150), 0x5cd848, true, [.8, 1.9]); L.bushes(L.scatter(120, (x, z) => dry(x, z) && off(x, z, 4) && arena(x, z) ? .7 : 0, 150), 0x9ce84a, false);
    L.rocks(L.scatter(150, (x, z) => off(x, z, 4) && arena(x, z) ? (polyDist(x, z, RIV) < 14 ? 1 : .35) : 0, 165), 'rock', [.35, 2.6]);
    const f = waterfallMesh(11, 18.5, 5); f.position.set(74, 18, 52); f.rotation.y = -Math.PI / 2; L.group.add(f); L.fall = { x: 68, y: .4, z: 53 }; L.emitters.push({ x: 67, y: .5, z: 53, w: 6, d: 9, rate: 16, range: 130, fn: (dt, d, e) => { L.game.fx.mist(e, dt); if (Math.random() < dt * 5) L.water.ripple(66 + Math.random() * 4, 50 + Math.random() * 6, .5); } });
    for (const [x, z, s] of [[73, 45, 3.4], [73, 61, 3], [78, 42, 4], [71, 64, 2.2], [68, 41, 1.8]]) L.rocks([[x, z, s]]);
    // waking circle, shrines, ruins
    L.shrines = { start: K.shrine(L, 0, 146, 0xffffff), fire: K.shrine(L, -20, 96, 0xff7a22), water: K.shrine(L, 38, 62, 0x4fc3ff), earth: K.shrine(L, -56, 14, 0xc98f4a), air: K.shrine(L, -12, -38, 0xd8fff2) };
    K.statue(L, 9, 137, -.6, 1.5, { pose: 'pray' }); K.statue(L, -9, 134, .5, 1.5, { pose: 'orb' }); K.column(L, 6, 126, 6, .5, { broken: true }); K.column(L, -14, 124, 6, .5, { broken: true }); K.arch(L, -3, 108, .35, 4.6, 5);
    K.pier(L, -1, 60, 1, 43, 1.55, 3); K.column(L, -4, 63, 4, .45); K.column(L, 3.5, 62, 4, .45, { broken: true });
    K.arch(L, 4, 34, .2, 4.4, 4.6); K.wall(L, -46, 28, -66, 28, 3, 1.2, { mat: 'ivory', broken: .7 }); K.statue(L, -66, 4, 1.2, 1.7); K.column(L, -44, 4, 7, .6, { broken: true });
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .16; const x = Math.cos(a) * 27, z = -95 + Math.sin(a) * 27; if (Math.abs(x) < 6 && z > -80) continue; i % 3 === 1 ? K.column(L, x, z, 9, .8, { broken: true }) : K.column(L, x, z, 9, .8); } K.arch(L, 0, -68, 0, 6, 6.5, { pw: 2 }); K.statue(L, -30, -122, .5, 2.6, { pose: 'orb', orb: 0x9effd0 }); K.statue(L, 30, -122, -.5, 2.6, { pose: 'orb', orb: 0x9effd0 });
    for (const [x, z] of [[-8, 100], [-26, 90], [6, 66], [-50, 24], [-6, -30], [-5, -70], [5, -70]]) K.brazier(L, x, z, { lit: z !== 100 || false });
    for (const [x, z] of [[8, 118], [9, 117], [-30, 100], [10, 28], [-62, 20]]) K.breakable(L, x, z, 'urn'); K.relic(L, -78, 40, '1a'); K.relic(L, 48, 84, '1b'); K.relic(L, 24, -40, '1c');
    K.rubble(L, 0, -95, 26, 22, 'ivory'); L.arena = { x: 0, z: -95, r: 26 }; for (const [x, z] of [[-62, 6], [-50, 8], [-8, -46]]) K.crystals(L, x, z, .9, 0x6effc0);
  },
};

// ---- 2. Emberford -------------------------------------------------------
const P2 = [[0, 150, 4], [6, 110, 5], [-4, 70, 6], [0, 36, 6], [0, 0, 6], [38, -14, 6.4], [84, -30, 9]], P2b = [[0, 0, 6], [-44, -18, 6], [-82, -10, 5], [-110, 10, 5]], P2c = [[0, 0, 6], [0, -44, 7], [6, -84, 13], [0, -110, 15]];
const pd2 = (x, z) => Math.min(polyDist(x, z, P2), polyDist(x, z, P2b), polyDist(x, z, P2c));
const village = {
  id: 2, folk: 5, folkAt: (x, z) => pd2(x, z) < 16, name: 'The First Threat', style: 'earth', path: P2, pathD: (x, z) => pd2(x, z), arenaFree: (x, z) => D(x, z) > 30, flowers: [0xffffff, 0xffc02a, 0xff7a3a, 0xff5a5a, 0xffe88a], rockCol: 0xfff0d8, place: 'Emberford', seed: 22, radius: 170, water: 1.2, waves: .04, flow: [.1, .2], layers: ['grass', 'dirt', 'rock', 'sand'], wet: .12, start: [0, 150, 0], music: 'dusk',
  waterCol: { deep: 0x14708a, shallow: 0x5cc8b0, abs: [.42, .13, .12] }, grass: { base: 0x5a7a1c, tip: 0xc6cf3a, dry: 0xffd35a, h: .56, flower: .03, flowerCol: 0xffe0a0, mask: (x, z) => smooth(2.5, 5, pd2(x, z)) * smooth(13, 19, D(x, z)) },
  atmos: { zenith: 0x2a78dc, horizon: 0xf2e4d0, cloudLit: 0xfff4e2, cloudDark: 0xc7a8c8, cov: .48, sunCol: 0xffe2b6, sunGlow: .5, sunI: 4.1, az: 3.6, el: .5, ambI: 1.15, amb: 0xcfe0ff, ground: 0xb08a50, fog: .0017, fogY: 5, fogK: .06, exp: .96, sat: 1.12, lift: [.012, .006, .016], gain: [1.03, 1.01, .98] },
  weather: { embers: 4, leaves: 4, motes: 5 },
  height(x, z) {
    let h = 5 + (fbm(x * .012, z * .012, 4, 21) - .5) * 15 + (fbm(x * .06, z * .06, 3, 22) - .5) * 1.5 + rim(x, z, 125, 235, 80, 24);
    h = lerp(h, 15, smooth(34, 10, D(x, (z + 112)) * .8)); h = flat(h, x, z, 0, 0, 40, 6, 24); h = alongPath(h, x, z, P2, 3, 7); h = alongPath(h, x, z, P2b, 3, 7); h = alongPath(h, x, z, P2c, 3, 7); h = flat(h, x, z, -112, 8, 14, 5, 10); h = flat(h, x, z, 0, -112, 15, 15, 10); h = flat(h, x, z, 88, -30, 17, 9, 12);
    const pond = D(x - 62, z - 48); return Math.min(h, lerp(-1.6, h, smooth(9, 21, pond)));
  },
  splat: natural((x, z) => Math.max(smooth(4.4, 1.6, pd2(x, z) + (noise2(x * .4, z * .4) - .5) * 2), smooth(21, 13, D(x, z))), 1.2),
  build(L) {
    const H = [[-17, 14, 1.4, 9, 7, {}], [18, 12, -1.5, 8, 6.5, { burnt: 1 }], [-18, -7, 1.6, 8, 6, {}], [19, -10, -1.75, 10, 7, {}], [-12, 31, .4, 8, 6.5, { thatch: 1 }], [13, 32, -.3, 8, 6, { burnt: 1 }], [-10, -27, .15, 9, 7, { burnt: 1 }], [13, -29, -.1, 9, 7, { h: 5.6 }], [-34, -4, 1.4, 8, 6, { thatch: 1 }], [36, 3, 3, 8, 6, {}], [-36, 18, .8, 7, 6, { burnt: 1, fire: false }], [-64, -28, .2, 9, 7, { thatch: 1 }], [60, -30, .4, 9, 7, { burnt: 1 }], [-10, 78, 1.6, 8, 6, { thatch: 1 }]];
    H.forEach(([x, z, r, w, d, o]) => K.house(L, x, z, r, w, d, o)); K.fountain(L, 0, 0, 1.15); K.well(L, -30, 30); K.well(L, 74, -22); K.well(L, 31, 16); K.well(L, -2, -15);
    // chapel hill
    K.tower(L, 9, -120, 4, 17, { roof: 1, glow: 0xffc060 }); K.wall(L, -12, -124, 5, -124, 6, 1.2); K.wall(L, -12, -124, -12, -106, 6, 1.2, { broken: .5 }); K.arch(L, -3, -102, 0, 4.5, 5, { mat: 'brick' }); K.brazier(L, -7, -108); K.brazier(L, 3, -108); L.bell = { x: -2, y: L.h(-2, -114), z: -114 }; K.shrine(L, -2, -114, 0xffc060);
    // farm and mill
    K.fence(L, -96, -6, -96, 26); K.fence(L, -96, 26, -128, 26); K.fence(L, -128, 26, -128, -8); K.fence(L, -128, -8, -104, -8); K.house(L, -118, 18, 2.4, 10, 7, { burnt: 1, fire: true }); for (let i = 0; i < 5; i++) K.cart(L, -104 + i * 1.5 * 4 - (i > 2 ? 30 : 0), 6 + (i % 3) * 5, i * 1.3); K.tower(L, 95, -44, 4.6, 12, { roof: 1 }); K.house(L, 78, -42, .5, 9, 7, {});
    K.wall(L, -24, 56, -5, 58, 3.4, 1, { mat: 'brick', broken: .4 }); K.wall(L, 5, 58, 26, 56, 3.4, 1, { broken: .4 }); K.arch(L, 0, 58, 0, 6, 4.6, { mat: 'brick' }); K.banner(L, 0, L.h(0, 58) + 7, 59, 0, 1.8, 2.6); K.cart(L, 6, 44, .8); K.cart(L, -9, 6, 2.2); K.cart(L, 24, -1, .3);
    for (const [x, z] of [[-6, 48], [7, 22], [-7, -16], [8, -14], [84, -36], [-100, 0]]) K.brazier(L, x, z); for (const [x, z, k] of [[-12, 8], [-11, 9.2], [12, -5], [13, 6, 'barrel'], [14, 7, 'barrel'], [-26, 28, 'barrel'], [-10, 20, 'urn'], [28, 6], [27, 7.2], [-60, -20, 'barrel'], [-106, 16], [80, -36, 'barrel'], [82, -36, 'barrel'], [-6, 82]]) K.breakable(L, x, z, k || 'crate');
    const free = (x, z, r = 7) => pd2(x, z) > r && L.h(x, z) > 2 && D(x, z) > 46 && D(x + 112, z - 8) > 25 && D(x - 86, z + 32) > 22 && D(x, z + 112) > 22 && H.every(q => D(q[0] - x, q[1] - z) > 10);
    L.trees('broad', L.scatter(110, (x, z) => free(x, z) && L.h(x, z) < 30 ? fbm(x * .03, z * .03, 3, 4) : 0, 175, 5), 0xffa92e); L.trees('pine', L.scatter(150, (x, z) => free(x, z, 9) && D(x, z) > 100 ? 1 : 0, 225, 5), 0x5cb45a); L.trees('broad', L.scatter(22, (x, z) => pd2(x, z) > 6 && L.h(x, z) > 2 && H.every(q => D(q[0] - x, q[1] - z) > 8) && D(x, z) > 20 ? 1 : 0, 90, 12), 0xffd83c, [.6, .85]);
    L.bushes(L.scatter(170, (x, z) => pd2(x, z) > 5 && L.h(x, z) > 1.6 && D(x, z) > 24 ? 1 : 0, 150), 0xd8c83a, false); L.rocks(L.scatter(80, (x, z) => pd2(x, z) > 5 && D(x, z) > 44 ? 1 : 0, 165), 'rock', [.3, 2]);
    K.relic(L, -36, 30, '2a'); K.relic(L, 100, -50, '2b'); K.relic(L, -126, 22, '2c'); L.arena = { x: 0, z: 0, r: 30 };
  },
};

// ---- 3. Temple of Oram ---------------------------------------------------
const P3 = [[0, 156, 2], [-14, 126, 6], [10, 100, 11], [0, 78, 16]];
const temple = {
  id: 3, name: 'The Lost Temple', style: 'air', path: P3, pathD: (x, z) => polyDist(x, z, P3), flowers: [0xffffff, 0x9fc4ff, 0xffe05a, 0xc8a0ff, 0xffb0d8], cap: 60, rockCol: 0xf4f6ff, zones: [{ test: p => p.z < -24 && p.y < 15.5, sun: .8, amb: .95, env: .6, fog: .006, fogTint: [.35, .62, .85], exp: 1.3 }, { test: p => p.z < 32 && p.y < 28, sun: 1, amb: 1.05, env: .8, fog: .002, fogTint: [.95, .97, 1], exp: 1.12 }], place: 'Temple of Oram', seed: 33, radius: 180, layers: ['grass', 'dirt', 'rock', 'sand'], snow: .85, start: [0, 156, 0], music: 'temple', grass: { base: 0x3a7a3c, tip: 0x9ad86a, dry: 0xe8f4b0, h: .4, flower: .04, flowerCol: 0xdfe8ff, mask: (x, z) => z > 50 && polyDist(x, z, P3) > 3 ? .8 : 0 },
  atmos: { zenith: 0x0f5cd6, horizon: 0xb8e4ff, cloudLit: 0xffffff, cloudDark: 0xa8c6f0, cov: .42, sunCol: 0xfff4de, sunGlow: .8, sunI: 4.4, az: 1.1, el: .74, ambI: 1.1, amb: 0xc2e0ff, ground: 0x9aa0a8, fog: .0012, fogY: 6, fogK: .05, exp: .8, sat: 1.14, lift: [0, .008, .02], gain: [1, 1.01, 1.02] },
  weather: { ash: 8, ashCol: [1, 1, 1, .9], motes: 5 },
  height(x, z) {
    let h = 26 + (fbm(x * .015, z * .015, 5, 31) - .5) * 34 + rim(x, z, 90, 220, 120, 34); const wall = smooth(9, 26, polyDist(x, z, P3) + (fbm(x * .05, z * .05, 3) - .5) * 9); let c = lerp(0, h + 8, wall); h = z > 70 ? alongPath(c, x, z, P3, 5, 5) : h;
    const inT = Math.max(Math.abs(x) - 32, Math.abs(z - 28) - 50); h = lerp(16, h + 10, smooth(0, 11, inT)); // terrace + temple
    const c1 = Math.max(Math.abs(x) - 5, Math.abs(z + 36) - 24); h = lerp(lerp(2, 16, smooth(-48, -22, z)), h, smooth(0, 2.5, c1)); const d = D(x, z + 96); return lerp(2 + (fbm(x * .08, z * .08, 3) - .5) * 1.4 * smooth(10, 40, d), h, smooth(40, 47, d + (fbm(x * .07, z * .07, 3, 5) - .5) * 7) * (Math.abs(x) < 5 && z > -96 ? smooth(0, 2.5, c1) : 1));
  },
  splat: (x, z, h, sl) => { const n = fbm(x * .06, z * .06, 3, 3); const r = z < -50 ? .75 : 0, rock = Math.max(r, smooth(.55, .95, sl + (n - .5) * .5)), d = Math.max(smooth(5, 2, polyDist(x, z, P3)), z < 60 ? .8 : 0, smooth(.5, .7, n)) * (1 - rock); return [Math.max(0, 1 - rock - d), d, rock, 0]; },
  build(L) {
    const Y = 16; // floors
    L.box('ivory', 0, Y - 1, 58, 58, 1.12, 38, 0, { wear: .02 }); L.box('ivory', 0, Y - 1, 6, 44, 1.3, 64, 0, { wear: .02 }); K.arch(L, 0, 77, 0, 6, 6, { pw: 2, y: Y }); K.wall(L, -29, 77, -5, 77, 4, 1.4, { mat: 'ivory', broken: .4, y: Y - .6 }); K.wall(L, 5, 77, 29, 77, 4, 1.4, { mat: 'ivory', broken: .4, y: Y - .6 });
    K.statue(L, -12, 70, .2, 2.2, { pose: 'sword', y: Y }); K.statue(L, 12, 70, -.2, 2.2, { pose: 'sword', y: Y }); K.fountain(L, 0, 58, .9); L.sources.at(-1).y = Y + 1;
    L.puzzle = { braziers: [[-22, 52], [22, 52], [0, 44]].map(([x, z]) => K.brazier(L, x, z, { y: Y + .1, lit: false, s: 1.35 })) };
    // facade
    for (const x of [-20, -12, -5.5, 5.5, 12, 20]) K.column(L, x, 36.5, 13, 1.05, { y: Y }); L.box('ivory', 0, Y + 13, 36.5, 46, 2.4, 3.4); K.putRoof(L, K.hipRoof(46, 6, 4.4, { over: 2.2, curl: 2, nu: 16, ribs: .8 }), 0, Y + 15.5, 35.4); L.box('plaster', 0, Y + 18.4, 34.6, 22, 3.4, 3.2, 0, { col: false }); for (let i = 0; i < 7; i++) L.add('woodOrange', xf(new THREE.CylinderGeometry(.24, .26, 3.4, 9), -10.5 + i * 3.5, Y + 20.1, 36.3)); K.putRoof(L, K.hipRoof(23, 4.4, 4.2, { over: 1.8, curl: 1.7, nu: 14, ribs: .8 }), 0, Y + 21.8, 34.6); L.add('gold', xf(clean(new THREE.TorusGeometry(1.3, .2, 8, 28)), 0, Y + 20.1, 36.7)); L.add('gold', xf(clean(new THREE.IcosahedronGeometry(.55, 1)), 0, Y + 20.1, 36.7));
    L.box('ivory', -13, Y, 33, 18, 13, 1.6); L.box('ivory', 13, Y, 33, 18, 13, 1.6); L.box('ivory', 0, Y + 8, 33, 8.2, 5, 1.6); L.gate1 = gate(L, 0, Y, 33, 8, 8);
    // hall
    for (const s of [-1, 1]) { L.box('ivory', s * 22, Y, 4, 1.8, 13, 60); for (let i = 0; i < 5; i++) K.column(L, s * 11.5, 24 - i * 11, 12.6, .95, { y: Y }); for (let i = 0; i < 4; i++) K.banner(L, s * 20.9, Y + 10.5, 18 - i * 11, s * -Math.PI / 2, 2.6, 6, i % 2 ? 'clothBlue' : 'clothGold'); }
    for (const s of [-1, 1]) L.box('ivory', s * 16.5, Y + 12.7, 4, 11.5, 1.2, 60); for (let i = 0; i < 4; i++) L.box('ivory', 0, Y + 12.7, 27 - i * 16, 22, 1.2, 5); // open skylights between beams
    L.box('ivory', -13.6, Y, -25.5, 17.5, 13, 1.8); L.box('ivory', 13.6, Y, -25.5, 17.5, 13, 1.8); L.box('ivory', 0, Y + 7, -25.5, 10, 6, 1.8); L.gate2 = gate(L, 0, Y, -25.5, 9.6, 7);
    L.puzzle.plates = [[-15.5, 10], [15.5, 10]].map(([x, z]) => { L.box('smoothDark', x, Y + .28, z, 3.2, .1, 3.2, 0, { wear: .01 }); const m = glowDisc(L, x, Y + .44, z, 1.25, 0xc98f4a); return { x, y: Y + .4, z, m, on: false }; });
    L.puzzle.basin = basin(L, -15.5, Y + .3, -12); L.puzzle.wheel = windWheel(L, 15.5, Y + .3, -12); K.fountain(L, 0, 12, .7); K.fountain(L, -7.5, -3, .5); L.sources.at(-1).y = Y + .9; K.statue(L, 0, -20, 0, 1.6, { pose: 'orb', orb: 0x8fd0ff, y: Y + .2 });
    for (const [x, z] of [[-8, 27], [8, 27], [-8, -21], [8, -21]]) K.brazier(L, x, z, { y: Y + .3 });
    // descent and cavern
    for (const s of [-1, 1]) L.solid(s * 6.2, 0, -44, 2, 24, 40); L.box('brick', 0, Y + 5.4, -38, 13, 2, 24); for (const z of [-32, -44]) { K.brazier(L, -3.8, z, { s: .8 }); K.brazier(L, 3.8, z, { s: .8 }); }
    const dome = new THREE.Mesh(caveRoof(), triMat({ tex: 'rock', scale: .11, color: 0x8b8a94, side: THREE.BackSide })); dome.position.set(0, 1, -96); dome.castShadow = true; dome.receiveShadow = true; L.group.add(dome);
    for (let i = 0; i < 26; i++) { const a = L.r() * TAU, r = L.r.range(12, 42), x = Math.cos(a) * r, z = -96 + Math.sin(a) * r, l = L.r.range(2, 8); L.add('rockDark', xf(rockGeo(i, 2, 8), x, 26 - r * .22, z, 0, a, 0, l * .22, l, l * .22)); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + .2; if (Math.abs(a - Math.PI / 2) < .35) continue; const r = 36 + L.r() * 3; K.crystals(L, Math.cos(a) * r, -96 + Math.sin(a) * r, L.r.range(1.6, 3.8), [0x4fb8ff, 0x7a6bff, 0x3ff0d0][i % 3], { light: i % 2 === 0 }); } for (const [x, z] of [[-18, -80], [20, -88], [-16, -116], [14, -114]]) K.column(L, x, z, 10, 1, { broken: true }); K.rubble(L, 0, -96, 32, 34, 'rockDark');
    K.pool(L, -26, L.h(-26, -104) + .25, -104, 4.5); K.pool(L, 25, L.h(25, -76) + .25, -76, 3.5); L.arena = { x: 0, z: -96, r: 34 };
    L.trees('pine', L.scatter(120, (x, z) => polyDist(x, z, P3) > 8 && Math.max(Math.abs(x) - 34, Math.abs(z - 28) - 52) > 4 && z > 30 && L.h(x, z) < 70 ? 1 : 0, 190, 5), 0x2c9478); L.rocks(L.scatter(120, (x, z) => z > 82 && polyDist(x, z, P3) > 4.5 ? 1 : 0, 170), 'rock', [.5, 3]);
    for (const [x, z] of [[-9, 116], [6, 106], [-6, 90], [6, 88]]) K.column(L, x, z, 5, .5, { broken: L.r() < .6 }); for (const [x, z, k] of [[-24, 62, 'urn'], [-25, 63, 'urn'], [24, 64, 'urn'], [18, 26, 'urn'], [-18, 26, 'urn'], [-19, -20, 'crate'], [18, 2, 'urn']]) K.breakable(L, x, z, k, Y + .15); K.relic(L, 26, 44, '3a', Y); K.relic(L, -19, 22, '3b', Y + .3); K.relic(L, 30, -112, '3c');
  },
};
function gate(L, x, y, z, w, h) { const g = blockGeo(w, h, .9, .04, 3), m = new THREE.Mesh(g, L.mat('smoothDark')); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; L.group.add(m); const r = new THREE.Mesh(new THREE.TorusGeometry(1.5, .1, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x66ccff).multiplyScalar(2) })); r.position.z = .5; m.add(r); const col = L.solid(x, y, z, w, h, .9); return { mesh: m, col, x, y, z, h, open: false }; }
function glowDisc(L, x, y, z, r, col) { const m = new THREE.Mesh(new THREE.RingGeometry(r * .75, r, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.4) })); m.position.set(x, y, z); L.group.add(m); return m; }
function basin(L, x, y, z) { L.add('smooth', xf(clean(new THREE.LatheGeometry([[0, 0], [1.1, 0], [.8, .4], [.7, 1], [1.9, 1.7], [2, 2], [1.75, 2], [.8, 1.35], [0, 1.3]].map(p => new THREE.Vector2(...p)), 24)), x, y, z)); L.cyl(x, z, 1.6, y, y + 2); const w = new THREE.Mesh(new THREE.CircleGeometry(1.75, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1d6a8a, roughness: .15, metalness: .2, emissive: 0x2a9fd0, emissiveIntensity: .6 })); w.position.set(x, y + 1.36, z); w.visible = false; L.group.add(w); return { x, y: y + 1.6, z, fill: 0, w, y0: y + 1.36, m: glowDisc(L, x, y + .05, z, 2.6, 0x4fc3ff) }; }
function windWheel(L, x, y, z) { const g = new THREE.Group(); g.position.set(x, y + 4, z); L.box('ivory', x, y, z, 1.6, 2.2, 1.6); L.add('metal', xf(new THREE.CylinderGeometry(.12, .16, 2.4, 10), x, y + 3, z)); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(blockGeo(.9, 2.2, .1, .02, i), L.mat('gold')); const a = i / 6 * TAU; b.position.set(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5); b.rotation.set(0, -a + .7, 0); b.castShadow = true; g.add(b); } L.group.add(g); L.cyl(x, z, 1, y, y + 3); const w = { x, y: y + 4, z, g, spin: 0, m: glowDisc(L, x, y + .05, z, 2.6, 0xd8fff2) }; L.updaters.push(dt => { g.rotation.y += w.spin * dt; if (!w.lock) w.spin *= Math.exp(-dt * .35); }); return w; }
function caveRoof() { const g = new THREE.SphereGeometry(1, 48, 20, 0, TAU, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm(x * 4 + 9, z * 4, 4, 7); const hole = D(x, z) < .13; p.setXYZ(i, x * 50 * (1 + n * .1), y * 27 * (1.1 - n * .4) - (hole ? -8 : 0), z * 50 * (1 + n * .1)); } const idx = g.index.array, out = []; for (let i = 0; i < idx.length; i += 3) { const cx = (p.getX(idx[i]) + p.getX(idx[i + 1]) + p.getX(idx[i + 2])) / 3, cy = (p.getY(idx[i]) + p.getY(idx[i + 1]) + p.getY(idx[i + 2])) / 3, cz = (p.getZ(idx[i]) + p.getZ(idx[i + 1]) + p.getZ(idx[i + 2])) / 3; if (D(cx, cz) < 9) continue; if (cz > 38 && Math.abs(cx) < 8 && cy < 14) continue; out.push(idx[i], idx[i + 1], idx[i + 2]); } g.setIndex(out); g.deleteAttribute('uv'); g.computeVertexNormals(); return g; }

// ---- 4. Flooded Kingdom -------------------------------------------------
const ISL = [[0, 140, 17, 2.4], [-62, 74, 15, 2.2], [66, 58, 16, 2.6], [-74, -22, 17, 3], [60, -42, 15, 2.4], [0, 34, 13, 2]];
const flooded = {
  id: 4, name: 'The Flooded Kingdom', style: 'water', flowers: [0xffffff, 0xff8ad0, 0xffe05a, 0x7fd0ff, 0xff6a8a], rockCol: 0xf6fbff, place: 'Drowned Nerith', seed: 44, radius: 176, water: 0, waves: .34, layers: ['grass', 'dirt', 'rock', 'sand'], wet: .3, start: [0, 146, 0], music: 'storm', waterCol: { deep: 0x0470b0, shallow: 0x38e0d0, abs: [.30, .055, .045] }, grass: { base: 0x1f8038, tip: 0x74e04c, dry: 0xd8f070, h: .5, flower: .03, flowerCol: 0xffd0e8 },
  atmos: { zenith: 0x0e78d8, horizon: 0xb4f0f4, cloudLit: 0xffffff, cloudDark: 0x9cc8e8, cov: .5, sunCol: 0xfff2d2, sunGlow: .72, sunI: 4.6, az: .6, el: .72, ambI: 1.2, amb: 0xbdeaff, ground: 0x7fb8a8, fog: .0014, fogY: 0, fogK: .05, exp: .92, sat: 1.12, lift: [0, .010, .02], gain: [.99, 1.01, 1.02], rainbow: 1 }, weather: { rain: .16, mist: .5, mistCol: [.9, 1, 1, .05], motes: 4 },
  height(x, z) { let h = -7 + (fbm(x * .02, z * .02, 4, 41) - .5) * 5 + rim(x, z, 150, 260, 110, 44); for (const [a, b, r, y] of ISL) h = Math.max(h, lerp(y, -8, smooth(r * .72, r * 1.5, D(x - a, z - b) + (fbm(x * .1, z * .1, 3) - .5) * 6))); return h; },
  splat: natural(() => .25, .4),
  build(L) {
    const plat = (x, z, w, d, y, ry = 0, k = 'ivory') => L.box(k, x, y - 9, z, w, 9, d, ry); // sunken masonry
    const cause = (x0, z0, x1, z1, gaps = []) => { const len = D(x1 - x0, z1 - z0), n = Math.round(len / 6), ry = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { if (gaps.includes(i)) { L.rocks([[lerp(x0, x1, (i + .5) / n), lerp(z0, z1, (i + .5) / n), 1.2]]); continue; } const t = (i + .5) / n; plat(lerp(x0, x1, t), lerp(z0, z1, t), len / n + .1, 5.4, 1.5 + L.r.range(-.12, .12), ry); if (i % 2 === 0) for (const s of [-1, 1]) K.column(L, lerp(x0, x1, t) + Math.sin(ry) * s * 2.9, lerp(z0, z1, t) + Math.cos(ry) * s * 2.9, 4.4, .38, { y: 1, broken: L.r() < .55 }); } };
    cause(0, 126, 0, 48, [6, 7]); cause(-6, 40, -50, 70, [4]); cause(8, 42, 52, 56, [3]); cause(-5, 24, -60, -16, [5, 6]); cause(8, 26, 50, -34, [5]); cause(0, 22, 0, -58, [6, 7]);
    // throne plaza
    L.add('ivory', xf(clean(new THREE.CylinderGeometry(29, 30, 10, 48)), 0, -3.6, -100)); L.cyl(0, -100, 29, -9, 1.4); L.add('smooth', xf(clean(new THREE.CylinderGeometry(20, 20.4, .5, 48)), 0, 1.55, -100)); L.cyl(0, -100, 20, 1, 1.8); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; if (Math.sin(a) > .85) continue; K.column(L, Math.cos(a) * 26.5, -100 + Math.sin(a) * 26.5, 9, .8, { y: 1.3, broken: i % 3 === 0 }); } L.arena = { x: 0, z: -100, r: 27, y: 1.8 };
    K.arch(L, 0, -70, 0, 6, 7, { y: 1.3, pw: 1.8 }); plat(0, -64, 10, 14, 1.5);
    // drowned skyline
    const T = [[-34, 104, 6, 15], [30, 96, 5, 11], [-100, 30, 7, 20], [104, 20, 7, 22], [96, -84, 8, 26], [-92, -92, 8, 24], [-30, -8, 4.5, 8], [36, 4, 4.5, 10], [-46, -140, 9, 30], [52, -146, 9, 27], [-120, 96, 7, 16], [122, 104, 7, 18]]; T.forEach(([x, z, r, h], i) => K.tower(L, x, z, r, h + 8, { y: -8, mat: 'ivory', broken: 1, roof: i % 4 === 2, glow: 0x7fe0ff }));
    for (let i = 0; i < 40; i++) { const x = L.r.range(-150, 150), z = L.r.range(-150, 150); if (ISL.some(q => D(q[0] - x, q[1] - z) < q[2] + 8) || D(x, z + 100) < 40 || Math.abs(x) < 9) continue; const w = L.r.range(5, 10), h = L.r.range(3, 10); plat(x, z, w, w * .8, h - 3, L.r() * 3, 'ivory'); if (L.r() < .6) { const a = L.r() * 3; K.putRoof(L, K.hipRoof(w, w * .8, 3.2, { over: .8, curl: .7, ribs: 0 }), x, h - 3.1, z, a); } }
    L.seals = [[-62, 74], [66, 58], [-74, -22]].map(([x, z], i) => { const s = K.shrine(L, x, z, 0x4fc3ff); s.m = new THREE.Mesh(new THREE.OctahedronGeometry(.8, 0), new THREE.MeshStandardMaterial({ color: 0x4060a0, emissive: 0x203a80, roughness: .15, metalness: .4, flatShading: true })); s.m.position.set(x, s.y + .5, z); L.group.add(s.m); s.on = false; L.updaters.push(dt => { s.m.rotation.y += dt * (s.on ? 2.2 : .4); }); K.statue(L, x + (i - 1) * 8 + 4, z - 9, .3, 1.8, { pose: 'orb' }); K.column(L, x - 8, z + 5, 6, .5, { broken: true }); K.brazier(L, x + 6, z + 5); return s; });
    K.statue(L, -9, 134, .4, 2, { pose: 'sword' }); K.statue(L, 9, 134, -.4, 2, { pose: 'sword' }); K.brazier(L, -4, 130); K.brazier(L, 4, 130); K.house(L, 64, -46, .6, 9, 7, { burnt: 1, fire: false }); K.statue(L, 0, 40, 0, 2.4, { pose: 'orb', orb: 0x66d0ff });
    L.trees('palm', L.scatter(26, (x, z) => L.h(x, z) > 1 && ISL.every(q => D(q[0] - x, q[1] - z) > 6.5) && D(x, z) < 160 ? 1 : 0, 150, 5), 0x66d83c, [.85, 1.25]); L.bushes(L.scatter(90, (x, z) => L.h(x, z) > 1.1 && D(x, z) < 160 ? 1 : 0, 150), 0x4fdc5a, true); L.rocks(L.scatter(80, (x, z) => { const h = L.h(x, z); return h > -3 && h < 1.4 ? 1 : 0; }, 160), 'rock', [.6, 2.6]); for (const [x, z] of [[-66, 80], [70, 62], [-78, -28], [3, 142], [60, -50]]) K.breakable(L, x, z, 'urn'); K.relic(L, 56, -36, '4a'); K.relic(L, -36, 104, '4b', 14.6); K.relic(L, 0, -118, '4c', 1.8);
  },
};

// ---- 5. Fallen Fortress --------------------------------------------------
const fortress = {
  id: 5, name: 'The Fallen Fortress', style: 'fire', path: [[0, 152], [8, 120], [0, 98]], cap: 999, rockCol: 0xc4b8d2, place: 'Kaer Ashfall', seed: 55, radius: 178, layers: ['grass', 'dirt', 'rock', 'ash'], lavaGlow: 0xff4a0a, grass: { base: 0x8a6a1c, tip: 0xe8b83a, dry: 0xffe07a, h: .46, flower: .03, flowerCol: 0xff6a3a, mask: (x, z) => D(x, z + 20) > 100 && Math.abs(x) > 6 ? 1 : 0 }, flowers: [0xff5a3a, 0xffffff, 0xffc83a, 0xff8a4a, 0xff3a4a], start: [0, 152, 0], music: 'war', lava: -9,
  atmos: { zenith: 0x2f74e4, horizon: 0xf8d2ac, cloudLit: 0xfff0dc, cloudDark: 0xe8988c, cov: .52, sunCol: 0xffd9a0, sunGlow: .85, sunI: 4.5, az: 1.25, el: .56, ambI: 1.35, amb: 0xd8e0ff, ground: 0xc87a50, fog: .0014, fogY: 0, fogK: .045, exp: 1.08, sat: 1.12, lift: [.016, .004, .016], gain: [1.03, 1, 1] }, weather: { embers: 12, ash: 3, motes: 4 },
  height(x, z) { let h = 3 + (fbm(x * .016, z * .016, 5, 51) - .5) * 14 + rim(x, z, 130, 240, 120, 54); h = lerp(6, h, smooth(66, 84, Math.max(Math.abs(x) * 1.05, Math.abs(z + 24)))); h = alongPath(h, x, z, [[0, 152, 4], [8, 120, 4], [0, 90, 6], [0, 50, 6]], 5, 7); const moat = Math.abs(Math.max(Math.abs(x) * 1.05, Math.abs(z + 24)) - 88); if (Math.abs(x) > 7.5 || z < 0) h = Math.min(h, lerp(-13, h, smooth(4, 13, moat))); return h; },
  splat: (x, z, h, sl) => { const n = fbm(x * .05, z * .05, 3, 5), rock = smooth(.55, .95, sl + (n - .5) * .4), ash = Math.max(smooth(.5, .62, n), smooth(1, -3, h)) * (1 - rock); { const gr = smooth(96, 108, D(x, z + 20)) * smooth(5, 9, Math.abs(x) + noise2(x * .4, z * .4) * 2) * smooth(.35, .55, fbm(x * .04 + 9, z * .04, 3, 6)), rest = Math.max(0, 1 - rock - ash); return [rest * gr, rest * (1 - gr), rock, ash]; } },
  build(L) {
    L.group.add(lavaPlane(-9, L.game.pipeline.shared)); const W = 58, z0 = 34, z1 = -92, B = { mat: 'brickDark', crenel: 1 };
    K.wall(L, -W, z0, -8, z0, 11, 3, B); K.wall(L, 8, z0, W, z0, 11, 3, B); K.wall(L, -W, z0, -W, z1, 11, 3, B); K.wall(L, W, z0, W, z1, 11, 3, B); K.wall(L, -W, z1, W, z1, 11, 3, B);
    const tw = [[-W, z0], [W, z0], [-W, z1], [W, z1], [-9.5, z0 + 1], [9.5, z0 + 1]]; tw.forEach(([x, z], i) => K.tower(L, x, z, i < 4 ? 7 : 4.6, i < 4 ? 20 : 16, { mat: 'brickDark', glow: 0xff5a20 })); K.arch(L, 0, z0, 0, 7, 7, { mat: 'brickDark', d: 4, pw: 2.4 }); L.gate = gateIron(L, 0, L.h(0, z0) - .3, z0, 7.4, 8);
    K.wall(L, -W, -30, -7, -30, 7, 2, B); K.wall(L, 7, -30, W, -30, 7, 2, B); K.arch(L, 0, -30, 0, 7, 6, { mat: 'brickDark', d: 2.4, pw: 2 }); L.gate2 = gateIron(L, 0, L.h(0, -30) - .3, -30, 7.4, 7);
    // keep
    K.tower(L, -20, -84, 8, 34, { mat: 'brickDark', glow: 0xff5a20, roof: 1 }); K.tower(L, 20, -84, 8, 34, { mat: 'brickDark', glow: 0xff5a20, roof: 1 }); L.box('brickDark', 0, 5, -86, 34, 25, 9); for (let i = 0; i < 5; i++) K.window_(L, -10 + i * 5, 22, -81.4, 0, 1.3, 4, 0xff5a20); K.arch(L, 0, -80.6, 0, 6, 6, { mat: 'brickDark', d: 2 }); for (const s of [-1, 1]) { K.banner(L, s * 8.5, 21, -81.2, 0, 2.6, 8); K.statue(L, s * 12, -73, 0, 2.6, { mat: 'smoothDark', base: 'brickDark' }); }
    for (const s of [-1, 1]) { K.house(L, s * 38, 14, s * -1.57, 11, 8, { burnt: 1, h: 4.4 }); K.house(L, s * 40, -12, s * -1.57, 10, 7, { burnt: 1, fire: s > 0 }); L.box('woodDark', s * 24, 6, 20, 6, 1.4, 1, s * .4); L.box('woodDark', s * 20, 6, -4, 6, 1.4, 1, s * -.5); K.brazier(L, s * 12, 26, { s: 1.3 }); K.brazier(L, s * 14, -22, { s: 1.3 }); K.brazier(L, s * 16, -40, { s: 1.4 }); K.brazier(L, s * 28, -66, { s: 1.4 }); K.brazier(L, s * 5, 104); K.banner(L, s * 6, 15, z0 + 5.8, 0, 2, 6); }
    K.well(L, -22, 2); K.well(L, 30, -48); K.pool(L, -30, L.h(-30, -54) + .2, -54, 3); K.rubble(L, 0, 0, 26, 26, 'brickDark'); K.rubble(L, 0, -58, 30, 22, 'brickDark'); for (let i = 0; i < 6; i++) K.cart(L, L.r.range(-28, 28), L.r.range(-20, 24), L.r() * 6);
    L.pylons = [[-W, 27.5, z0], [W, 27.5, z0], [0, 31.5, -86]].map(([x, y, z]) => { const m = K.crystals(L, x, z, 3, 0xb04aff, { y, noCol: true }); return { x, y: y + 1.6, z, m, r: 2, hp: 100, alive: true }; }); for (let i = 0; i < 12; i++) { const a = L.r() * TAU, r = L.r.range(105, 140); if (Math.abs(Math.cos(a) * r) < 14) continue; K.crystals(L, Math.cos(a) * r, Math.sin(a) * r, L.r.range(1.2, 2.4), 0xff4a1a, { light: i < 5 }); }
    L.trees('pine', L.scatter(60, (x, z) => D(x, z) > 95 && Math.abs(x) > 9 && L.h(x, z) > 0 && L.h(x, z) < 26 ? 1 : 0, 170, 6), 0xd8a03c, [.7, 1.1]); L.rocks(L.scatter(140, (x, z) => D(x, z + 20) > 96 && Math.abs(x) > 8 ? 1 : 0, 175), 'rockDark', [.5, 3.4]); L.rocks(L.scatter(40, (x, z) => D(x, z + 20) > 92 && Math.abs(x) > 9 ? 1 : 0, 130), 'lavaRock', [.6, 2.2]);
    for (const [x, z, k] of [[20, 26], [21.2, 26], [20.5, 27], [-24, 24, 'barrel'], [-25, 25, 'barrel'], [28, -8, 'barrel'], [-28, -14], [-30, -40, 'urn'], [24, -36, 'barrel'], [26, -36, 'barrel']]) K.breakable(L, x, z, k || 'crate'); K.relic(L, -48, -20, '5a'); K.relic(L, 50, 26, '5b'); K.relic(L, 0, -86, '5c', 30.2); L.arena = { x: 0, z: -56, r: 26 };
  },
};
function gateIron(L, x, y, z, w, h) { const g = new THREE.Group(), M = L.mat('metal'); for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.24, h, .24), M); b.position.x = lerp(-w / 2 + .3, w / 2 - .3, i / 6); b.castShadow = true; g.add(b); } for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, .24, .3), M); b.position.y = lerp(-h / 2 + .4, h / 2 - .4, i / 4); g.add(b); } g.position.set(x, y + h / 2, z); L.group.add(g); return { mesh: g, col: L.solid(x, y, z, w, h, .6), x, y, z, h, open: false }; }

// ---- 6. The Sundered Crown ----------------------------------------------
const P6 = [[0, 158, 8], [-10, 128, 9], [8, 100, 10], [0, 72, 10], [0, 44, 10]];
const crown = {
  id: 6, name: 'The Elemental Guardian', style: 'crown', path: P6, pathD: (x, z) => polyDist(x, z, P6), arenaFree: (x, z) => D(x, z) > 60, cap: 999, rockCol: 0xf2dfe8, place: 'The Sundered Crown', seed: 66, radius: 178, layers: ['grass', 'ash', 'rock', 'ash'], lavaGlow: 0xff4a0a, lava: 1.5, grass: { base: 0x3a8a3a, tip: 0x9ae858, dry: 0xffc8e0, h: .46, flower: .05, flowerCol: 0xff9ad0, mask: (x, z) => z > 62 && polyDist(x, z, P6) > 4 ? 1 : 0 }, flowers: [0xff8ad0, 0xffffff, 0xffd04a, 0xb88aff, 0xff6a9a], start: [0, 158, 0], music: 'final',
  atmos: { zenith: 0x2f5fe6, horizon: 0xffc2c4, cloudLit: 0xffeaf2, cloudDark: 0xb48ee8, cov: .54, sunCol: 0xffdcae, sunGlow: .85, sunI: 4.4, az: 1.9, el: .5, ambI: 1.4, amb: 0xdcdcff, ground: 0xd08a78, fog: .0011, fogY: 2, fogK: .05, exp: 1.08, sat: 1.14, lift: [.012, .004, .02], gain: [1.02, 1, 1.02], aurora: 1 }, weather: { embers: 14, motes: 8 },
  height(x, z) { let h = 2 + (fbm(x * .018, z * .018, 5, 61) - .5) * 17 + rim(x, z, 105, 215, 150, 64); h = alongPath(h, x, z, P6, 5, 7); const d = D(x, z); const ring = lerp(-5, h, smooth(66, 88, d)); h = d < 90 && !(Math.abs(x) < 6 && z > 0) ? ring : h; if (d < 60) h = Math.max(Math.abs(x) < 6 && z > 0 ? 10 : -9, lerp(10, -9, smooth(42, 47, d + (fbm(x * .15, z * .15, 3) - .5) * 5))); return h; },
  splat: (x, z, h, sl) => { const n = fbm(x * .05, z * .05, 3, 5), rock = smooth(.5, .9, sl + (n - .5) * .4), a = D(x, z) < 46 ? .15 : .8; const gz = z > 58 && h > 4 ? smooth(3, 6, polyDist(x, z, P6)) * smooth(.30, .48, fbm(x * .05 + 3, z * .05, 3, 8)) * smooth(.75, .4, sl) : 0; return [Math.max(0, 1 - rock - a) + gz * (1 - rock), a * (1 - rock) * .5 * (1 - gz), rock, (a * (1 - rock) * .6 + (h < 4 ? .4 : 0)) * (1 - gz)]; },
  build(L) {
    L.group.add(lavaPlane(1.5, L.game.pipeline.shared)); L.add('smoothDark', xf(clean(new THREE.CylinderGeometry(33, 34, 2, 64)), 0, 9.35, 0)); L.cyl(0, 0, 33.4, 8, 10.35); for (const r of [31, 20, 9]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .09, 6, 110).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(1.6) })); m.position.y = 10.37; L.group.add(m); (L.runeRings ||= []).push(m); }
    const EL = [0xff6a1a, 0x4fc3ff, 0xc98f4a, 0xd8fff2]; L.pillars = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + TAU / 16, x = Math.cos(a) * 36.5, z = Math.sin(a) * 36.5; const g = rockGeo(i + 20, 3, 12); L.add('rockDark', xf(g, x, 14, z, .06, a, -.05, 2.6, 9 + (i % 3) * 2, 2.6)); L.cyl(x, z, 2.5, 5, 22); K.crystals(L, x * .93, z * .93, 1.7, EL[i % 4], { y: 10, light: true }); }
    // elemental reservoirs keep every discipline usable
    for (const [x, z] of [[-22, 8], [22, -8]]) { L.add('smooth', xf(clean(new THREE.TorusGeometry(3.1, .4, 8, 32).rotateX(Math.PI / 2)), x, 10.4, z)); K.pool(L, x, 10.55, z, 3); }
    K.arch(L, 0, 66, 0, 7, 8, { mat: 'brickDark', pw: 2.2, d: 2.4 }); for (const s of [-1, 1]) { K.statue(L, s * 9, 58, s * -.4, 2.8, { mat: 'smoothDark', base: 'brickDark', pose: 'orb', orb: s > 0 ? 0xff6a1a : 0x4fc3ff }); K.statue(L, s * 10, 112, s * -.4, 2.2, { mat: 'smoothDark', base: 'brickDark' }); K.brazier(L, s * 4.6, 70, { s: 1.4 }); K.brazier(L, s * 5, 128); K.column(L, s * 7, 84, 9, .8, { mat: 'brickDark', smooth: 'smoothDark', broken: s < 0 }); L.solid(s * 6.6, 6, 50, .6, 6, 22); }
    for (let i = 0; i < 9; i++) { const a = L.r() * TAU, r = L.r.range(58, 92); const g = rockGeo(i + 50, 3, 14); const x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 14 && z > 0) continue; const m = new THREE.Mesh(g, L.mat('lavaRock')); const y = L.r.range(20, 46), s = L.r.range(3, 8); m.scale.set(s, s * 1.4, s); m.position.set(x, y, z); m.castShadow = true; L.group.add(m); L.updaters.push(dt => { m.rotation.y += dt * .05; m.position.y = y + Math.sin(L.game.G.uTime.value * .4 + i) * 1.2; }); }
    L.rocks(L.scatter(150, (x, z) => D(x, z) > 80 && polyDist(x, z, P6) > 6 ? 1 : 0, 178), 'rockDark', [.6, 4]); L.rocks(L.scatter(60, (x, z) => D(x, z) > 78 && polyDist(x, z, P6) > 6 ? 1 : 0, 150), 'lavaRock', [.6, 3]); L.trees('broad', L.scatter(30, (x, z) => z > 70 && polyDist(x, z, P6) > 7 && L.h(x, z) < 30 && L.h(x, z) > 4 ? 1 : 0, 170, 7), 0xffa0d0, [.8, 1.2]); for (const [x, z] of [[-6, 140], [5, 92], [-5, 90]]) K.breakable(L, x, z, 'urn'); K.pool(L, 13, L.h(13, 100) + .25, 100, 2.6); K.relic(L, -22, 120, '6a'); K.relic(L, 24, 24, '6b', 10.4); K.relic(L, 16, 150, '6c'); L.arena = { x: 0, z: 0, r: 31, y: 10.35 };
  },
};
export const LEVELS = [vale, village, temple, flooded, fortress, crown, capital, rift, spine];
