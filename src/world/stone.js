// Statues carved from the same people who walk the world: a dressed master is posed once, then frozen into plain geometry.
import * as THREE from 'three';
import { Humanoid } from '../enemies/rigs.js';
import { MASTERS } from '../enemies/person.js';
import { headGeos } from '../enemies/human.js';
import { limbGeo } from './geo.js';
import { mergeVertices } from '../../vendor/addons/BufferGeometryUtils.js';
import { V, fbm } from '../core/util.js';

const LOOK = {
  sword: { ...MASTERS.earth, q: .62, face: 'hero', hat: 0, armor: .9, helm: 2, tasset: 1, baldric: 0, pouch: 0, bracer: 1, crown: 0, scarf: 0, seed: 61 },
  orb: { ...MASTERS.air, q: .62, face: 'man', beads: 1, crown: 1, seed: 62 },
  pray: { ...MASTERS.air, q: .62, face: 'elder', beads: 1, crown: 1, over: 1, len: .9, seed: 63 },
};
// [right arm, right forearm, right hand]; the left side is the mirror image. +Z is forward.
const POSE = {
  sword: [[-.14, -.9, .40], [.74, -.42, .55], [.35, -.85, .35]],
  orb: [[-.26, -.92, .28], [.26, -.22, .94], [.06, .25, .96]],
  pray: [[-.20, -.95, .22], [.72, .42, .55], [.10, 1, .12]],
};
const done = new Map(), STILL = { vel: V(), st: { freeze: 0 }, calm: 1, stag: 0, state: 'idle', id: 0 };
/** Standing figure about 1.8 m tall, feet at the origin, looking along +Z. */
export function stoneFigure(pose = 'sword') {
  if (done.has(pose)) return done.get(pose);
  const R = new Humanoid({ person: LOOK[pose] }); for (const k in R.act) R.act[k].time = 0; R.root.updateMatrixWorld(true); R.update(.001, STILL);
  for (const [s, m] of [['Right', 1], ['Left', -1]]) POSE[pose].forEach((d, i) => R._aim(s + ['Arm', 'ForeArm', 'Hand'][i], [d[0] * m, d[1], d[2]], 1)); R._twist('Head', pose === 'pray' ? .22 : .06, 0, 0);
  R.root.updateMatrixWorld(true); const P = [], N = [], v = V(), a = V(), b = V(), c = V();
  const put = (pos, ix, at) => { const W = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); at(i, v); v.toArray(W, i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(W, 3)); g.setIndex(ix); g.computeVertexNormals(); const q = g.toNonIndexed(), p = q.attributes.position.array, n = q.attributes.normal.array; for (let i = 0; i < p.length; i += 9) { a.fromArray(p, i); b.fromArray(p, i + 3).sub(a); c.fromArray(p, i + 6).sub(a); if (b.cross(c).lengthSq() < 1e-14) continue; for (let j = 0; j < 9; j++) { P.push(p[i + j]); N.push(n[i + j]); } } };
  for (const m of [R.face.head, R.paint, R.sash]) if (m) { const lid = m === R.face.head && m.geometry.morphAttributes.position?.[0]; put(m.geometry.attributes.position, m.geometry.index, (i, q) => { if (lid) q.add(a.fromBufferAttribute(lid, i)); m.applyBoneTransform(i, q).applyMatrix4(m.matrixWorld); }); } // the head is carved with its eyes closed
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.userData.hands = R.hand(V()).clone(); R.dispose(); done.set(pose, g); return g;
}

const FOUNDER = ['elder', 'lord', 'woman', 'earth'], heads = [];
/** One of the four founders carved into the cliff: [material, geometry] pairs, a head about .27 high centred on the origin and looking along +Z. */
export function stoneHead(i) {
  if (heads[i]) return heads[i]; const name = FOUNDER[i], R = new Humanoid({ person: { ...MASTERS.earth, q: .4, face: name } }), G = R.face.head.geometry, p = G.attributes.position, lid = G.morphAttributes.position?.[0], ix = G.index.array, eye = headGeos(name).eye, P = [], v = V(), C = 1.645;
  const q = (pos, ix, k) => { for (let j = 0; j < ix.length; j += 3) { const T = [0, 1, 2].map(n => { const t = V().fromBufferAttribute(pos, ix[j + n]); if (k) t.addScaledVector(v.fromBufferAttribute(lid, ix[j + n]), k); return t; }); if (T.every(t => t.y > 1.50 && Math.abs(t.x) < .14)) for (const t of T) P.push(t.x, t.y - C, t.z); } }; q(p, ix, lid ? .42 : 0); q(eye.attributes.position, eye.index.array, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); R.dispose();
  const out = [['faceAsh', m.toNonIndexed()]], add = x => out.push(['faceAsh', x]), lock = (pts, r, n = 7) => add(limbGeo(new THREE.CatmullRomCurve3(pts.map(a => V(...a))).getPoints(12), Array.from({ length: 13 }, (_, k) => r * Math.sin(Math.min(1, .25 + k / 12 * 1.1) * Math.PI * .5) * (k > 9 ? (13 - k) / 4 : 1)), n, .16, pts.length + i)), S = [-1, 1];
  // hair is cut in heavy bundles, as a mason would
  const cap = (n, y0, fall, r) => { for (let k = 0; k < n; k++) { const a = (k / (n - 1) - .5) * Math.PI * 1.25, s = Math.sin(a), c = Math.cos(a); lock([[s * .02, .135, -.02], [s * .066, .122, .012 + c * .052], [s * .094, y0, c * .078], [s * .104, y0 - fall, c * .05 - .01]], r); } };
  if (i === 0) { cap(13, .075, .05, .016); for (let k = -3; k <= 3; k++) lock([[k * .016, -.066, .088], [k * .020, -.10, .104], [k * .017, -.15, .10], [k * .008, -.205 + Math.abs(k) * .012, .088]], .013); for (const s of S) lock([[s * .006, -.033, .108], [s * .030, -.045, .104], [s * .046, -.075, .092], [s * .05, -.125, .086]], .008); add(new THREE.CylinderGeometry(.03, .045, .07, 10).translate(0, .165, -.01)); }
  if (i === 1) { cap(15, .07, .10, .017); for (let k = -4; k <= 4; k++) { const a = k * .30; lock([[Math.sin(a) * .07, .10, .05], [Math.sin(a) * .10, .15, .035], [Math.sin(a) * .15, .19 + Math.cos(a) * .035, .0]], .018, 5); } for (let k = -2; k <= 2; k++) lock([[k * .014, -.072, .09], [k * .015, -.095, .10], [k * .008, -.135, .095]], .010); add(new THREE.TorusGeometry(.098, .010, 6, 30).rotateX(Math.PI / 2 - .18).scale(1, 1.3, 1).translate(0, .074, .004)); }
  if (i === 2) { cap(15, .06, .20, .019); for (const s of S) lock([[s * .02, .128, .05], [s * .070, .085, .082], [s * .094, .0, .060], [s * .10, -.14, .05], [s * .09, -.22, .05]], .020); add(new THREE.CylinderGeometry(.026, .026, .012, 20).rotateX(Math.PI / 2).translate(0, .088, .100)); }
  if (i === 3) { add(new THREE.SphereGeometry(.1, 28, 12, 0, Math.PI * 2, 0, Math.PI * .46).scale(.98, .92, 1.16).translate(0, .066, .006)); add(new THREE.TorusGeometry(.099, .0105, 6, 32).rotateX(Math.PI / 2 - .1).scale(1, 1.1, 1.16).translate(0, .066, .006)); for (const s of S) lock([[s * .055, .10, .085], [s * .085, .16, .09], [s * .088, .225, .05]], .013); }
  // rough the skin so chisel and weather show
  for (const [, g] of out) { const a = g.attributes.position, n = g.attributes.normal; for (let k = 0; k < a.count; k++) { const x = a.getX(k), y = a.getY(k), z = a.getZ(k), d = (fbm(x * 34 + z * 21 + i * 9, y * 38, 3, 5 + i) - .5) * .0055 + (fbm(x * 120, y * 130 + z * 90, 2, 3) - .5) * .0018; a.setXYZ(k, x + n.getX(k) * d, y + n.getY(k) * d, z + n.getZ(k) * d); } g.computeVertexNormals(); }
  return heads[i] = out;
}
