// A colossal hand of wind, water or lightning, sculpted from the hero's own rigged hand.
import * as THREE from 'three';
import { LAYER } from '../core/pipeline.js';
import { windMat } from '../player/spells.js';
import { V, damp, clamp } from '../core/util.js';

let GEO = null;
/** Freeze the rigged hand in an open and a gripping pose and store both, so a shader can close the fingers. */
export function bakeGiant(side) {
  const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), pose = c => { for (const j of side.joints) { const k = j.fi === 4 ? c[4] : c[j.fi]; if (j.fi === 4) Q.setFromAxisAngle(j.sp, side.s * k * j.w * .7).multiply(Q2.setFromAxisAngle(j.ax, -k * j.w * .45)); else { Q.setFromAxisAngle(j.ax, -k * j.w); if (j.w === 1) Q.multiply(Q2.setFromAxisAngle(j.sp, -side.s * (j.fi - 1.2) * -.16 * c[5])); } j.b.quaternion.copy(j.q).premultiply(Q); } side.g.updateMatrixWorld(true); };
  let mesh; side.g.traverse(o => { if (!mesh && o.isSkinnedMesh) mesh = o; }); const inv = new THREE.Matrix4(), v = V(), snap = c => { pose(c); mesh.skeleton.update(); inv.copy(side.g.matrixWorld).invert().multiply(mesh.matrixWorld); const n = mesh.geometry.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, v).applyMatrix4(inv); v.x *= side.s; a[i * 3] = v.x; a[i * 3 + 1] = v.y + .03; a[i * 3 + 2] = v.z + .075; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setIndex(mesh.geometry.index); g.computeVertexNormals(); return g; };
  const A = snap([.05, .02, .05, .10, .05, .6]), B = snap([.95, 1.0, 1.02, 1.0, .75, .05]); A.setAttribute('aP2', B.attributes.position); A.setAttribute('aN2', B.attributes.normal); A.scale(1, 1, 1); return GEO = A;
}
export class GiantHand {
  constructor(game, o = {}) { this.g = game; this.m = new THREE.Mesh(GEO, windMat({ morph: 1, amp: .0035, scale: 9, swirl: .8, f: .9, c: o.c, hot: o.hot ?? 0, a: 0 })); this.m.layers.set(LAYER.FX); this.m.frustumCulled = false; this.m.renderOrder = 8; this.grip = 0; this.a = 0; this.s = o.s ?? 17; this.pos = V(); this.q = new THREE.Quaternion(); this.first = true; game.spells.group.add(this.m); }
  /** at: what is held; dir: from the caster to the target; grip 0 open, 1 closed; down: palm turned to the ground */
  set(dt, at, dir, grip, down = 0, a = 1) { const M = this._mt ||= new THREE.Matrix4(), z = this._z ||= V(), x = this._x ||= V(), y = this._y ||= V(); z.copy(dir).negate(); if (Math.abs(z.y) > .9) z.set(z.x || .1, 0, z.z || .1); z.normalize(); if (down) { z.y *= .2; z.normalize(); } y.set(0, 1, 0); x.crossVectors(y, z).normalize(); y.crossVectors(z, x); const q = this._q ||= new THREE.Quaternion(); q.setFromRotationMatrix(M.makeBasis(x, y, z)); const r = this._r ||= new THREE.Quaternion(); q.multiply(r.setFromAxisAngle(V(0, 0, 1), down ? 0 : -1.35)); if (this.first) { this.q.copy(q); this.pos.copy(at); this.first = false; } this.q.slerp(q, 1 - Math.exp(-dt * 10)); this.pos.lerp(at, 1 - Math.exp(-dt * 26)); this.grip = damp(this.grip, grip, 13, dt); this.a = damp(this.a, a, 12, dt); const o = this._o ||= V(); o.set(0, down ? .055 : .045, .015).multiplyScalar(this.s).applyQuaternion(this.q); this.m.position.copy(this.pos).add(o); this.m.quaternion.copy(this.q); this.m.scale.setScalar(this.s * (.85 + .15 * clamp(this.a))); const u = this.m.material.uniforms; u.uGrip.value = this.grip; u.uA.value = this.a; }
  dispose() { this.m.removeFromParent(); this.m.material.dispose(); }
}
