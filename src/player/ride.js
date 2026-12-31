// How each art carries its master through the sky: a whirlwind, a pillar of water, a slab of stone, a web of lightning.
import * as THREE from 'three';
import { G } from '../core/shaderlib.js';
import { PAL, T } from '../fx/fx.js';
import { LAYER } from '../core/pipeline.js';
import { windMat } from './spells.js';
import { Tube } from '../fx/ink.js';
import { V, rand, clamp, damp, lerp, TAU } from '../core/util.js';

export class Ride {
  constructor(game, body) { this.g = game; this.b = body; this.k = 0; this.el = null; this.t = 0; }
  off() { this.k = 0; if (this.m) this.m.visible = false; this.free(); }
  free() { this.tube?.dispose(); this.tube = null; }
  dispose() { this.free(); this.m?.removeFromParent(); this.m = null; }
  _mesh(el) {
    if (this.el === el && this.m) return this.m; this.dispose(); this.el = el; const S = this.g.spells; let m;
    if (el === 'earth') { m = new THREE.Mesh(S.geo.rocks[2], S.M.rock); m.castShadow = m.receiveShadow = true; m.scale.set(1.15, .34, 1.35); }
    else if (el === 'air') { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(.12 + .95 * t ** 1.4, t * 1.9 - 1.55)); } m = new THREE.Mesh(new THREE.LatheGeometry(pts, 26).rotateX(Math.PI / 2), windMat({ amp: .05, scale: 1.2, swirl: 3, f: 1.3, a: 0 })); m.layers.set(LAYER.FX); m.renderOrder = 8; }
    else { m = new THREE.Object3D(); } m.frustumCulled = false; this.g.scene.add(m); return this.m = m;
  }
  update(dt, P, on, sp) {
    const F = this.g.fx, B = this.b; on = on && B.vis === 2; this.k = damp(this.k, on ? 1 : 0, on ? 7 : 9, dt); if (this.k < .02) { if (this.m) this.m.visible = false; this.free(); return; }
    const el = B.el === 'fire' ? this.el : B.el; if (!el) return; const m = this._mesh(el), t = this.t += dt, ft = this._f ||= V(); ft.copy(B.feet()); m.visible = true; const fast = clamp(sp / 20), k = this.k, p = P.pos, v = P.vel;
    if (el === 'earth') { m.position.set(p.x, p.y - .30 - (1 - k) * 1.2, p.z); m.rotation.set(B.pitch + Math.sin(t * 1.7) * .03, B.yaw, B.rollK * .8 + Math.sin(t * 1.3) * .04); if (Math.random() < dt * 14 * F.k) F.p.emit(p.x + rand(-.8, .8), p.y - .5, p.z + rand(-.8, .8), v.x * .3, -rand(1, 3), v.z * .3, rand(.5, 1), .10, .5, T.DUST, [.42, .34, .25, .5], [.45, .38, .3, 0], .6, 1); if (Math.random() < dt * (5 + fast * 9)) F.debris(V(p.x + rand(-.6, .6), p.y - .6, p.z + rand(-.6, .6)), 1, 1.5, .09, 1); }
    else if (el === 'air') { const d = this._d ||= V(); d.copy(v); if (sp < 3) d.set(0, 1, 0); else d.multiplyScalar(1 / sp).lerp(V(0, 1, 0), .35 * (1 - fast)).normalize(); m.position.copy(ft).addScaledVector(d, .5); (this._q ||= new THREE.Quaternion()).setFromUnitVectors(V(0, 0, 1), d); m.quaternion.slerp(this._q, 1 - Math.exp(-dt * 8)); const s = .85 + fast * .35; m.scale.set(s, s, 1 + fast * .9); m.material.uniforms.uA.value = k * .8; for (let i = 0; i < (22 + fast * 40) * dt * F.k; i++) { const a = rand(TAU), r = rand(.3, .9), x = ft.x - d.x * rand(0, 2), y = ft.y - d.y * rand(0, 2), z = ft.z - d.z * rand(0, 2); F.p.emit(x + Math.cos(a) * r, y + rand(-.2, .2), z + Math.sin(a) * r, -Math.sin(a) * 7 + v.x * .3, rand(-1, 1) + v.y * .3, Math.cos(a) * 7 + v.z * .3, rand(.25, .5), .25, 1 + fast, T.WISP, PAL.air.hot, PAL.air.cool, 0, 1, .7); } if (Math.random() < dt * 6) F.haze(ft.x, ft.y - .8, ft.z, 1.4, .4, .5); }
    else if (el === 'water') { // a pillar of water that bends with speed and always reaches back for the ground
      if (this.tube && !this.tube.m.parent) this.tube = null; const S = this.g.spells, tb = this.tube ||= new Tube(S, S.M.waterTube, 22, 10), gy = Math.max(this.g.level.ground(p.x, p.z, p.y, .5).h, this.g.level.water?.y ?? -99), H = Math.min(5.5, Math.max(.5, p.y - gy)), bx = this.bx = damp(this.bx || 0, -v.x * .16, 5, dt), bz = this.bz = damp(this.bz || 0, -v.z * .16, 5, dt), low = p.y - gy < 6; tb.set((s, o) => { const w = Math.sin(s * 9 - t * 7) * .12 * s; o.set(p.x + bx * s * s * H * .45 + Math.cos(t * 5 + s * 6) * w, p.y - .12 - s * H, p.z + bz * s * s * H * .45 + Math.sin(t * 5 + s * 6) * w); }, s => k * (low ? lerp(.44, .62, s * s) + .05 * Math.sin(s * 17 - t * 12) : .46 * (1 - s) ** .7 + .01)); m.position.copy(p); for (let i = 0; i < (34 + fast * 40) * dt * F.k; i++) { const a = rand(TAU), s = rand(.1, 1); F.p.emit(p.x + bx * s * s * H * .45 + Math.cos(a) * .5, p.y - s * H, p.z + bz * s * s * H * .45 + Math.sin(a) * .5, Math.cos(a) * 2 + v.x * .4, rand(-1, 1.5), Math.sin(a) * 2 + v.z * .4, rand(.4, .8), .07, .03, T.DROP, [.8, .95, 1.1, .9], [.6, .85, 1, .3], 8, .5, 0, 0, .1); } if (Math.random() < dt * 9) F.p.emit(p.x, p.y - .2, p.z, v.x * .5, .5, v.z * .5, .45, .5, 1.5, T.BURST, [.6, .85, 1, .7], [.7, .92, 1, 0], 2, 1, 0); if (low && Math.random() < dt * 8) F.splash(V(p.x + bx * H * .45, gy + .1, p.z + bz * H * .45), 5, .7); }
    else if (el === 'storm') { this.z = (this.z || 0) - dt; F.light(ft, PAL.storm.light, 5 + fast * 5, 11, .7); if (this.z <= 0) { this.z = .05; const n = sp > 4 ? 2 : 1; for (const h of ['r', 'l'].slice(0, n)) { const a = B.palm(h, V()), e = a.clone().addScaledVector(v, -.05).add(V(rand(-.6, .6), rand(-1, .1), rand(-.6, .6))); F.lightning(a, e, 0x8fb4ff, .02, .10, { jag: .2, br: 2 }); } F.lightning(ft.clone(), ft.clone().addScaledVector(v, -.09).add(V(rand(-.7, .7), rand(-1.8, -.6), rand(-.7, .7))), 0x8fb4ff, .035 + fast * .03, .12, { jag: .16, br: 4 }); } if (Math.random() < dt * (16 + fast * 40) * F.k) F.p.emit(ft.x + rand(-.3, .3), ft.y + rand(-.3, .3), ft.z + rand(-.3, .3), v.x * .2 + rand(-3, 3), v.y * .2 + rand(-3, 1), v.z * .2 + rand(-3, 3), rand(.2, .5), .03, .01, T.STREAK, [4, 5.6, 9.5, 1], [.6, 1, 3, 0], 1, 0, 1, 0, .2); }
  }
}
