// Statues carved from the same people who walk the world: a dressed master is posed once, then frozen into plain geometry.
import * as THREE from 'three';
import { Humanoid } from '../enemies/rigs.js';
import { MASTERS } from '../enemies/person.js';
import { V } from '../core/util.js';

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
