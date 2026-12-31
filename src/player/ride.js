// How each art carries its master through the sky: silk wings, a wave under the feet, a slab of stone, a web of lightning.
import * as THREE from 'three';
import { G } from '../core/shaderlib.js';
import { PAL, T } from '../fx/fx.js';
import { Trail } from './spells.js';
import { Wings } from './wings.js';
import { Tube } from '../fx/ink.js';
import { V, rand, clamp, damp, lerp, TAU } from '../core/util.js';

export class Ride {
  constructor(game, body) { this.g = game; this.b = body; this.k = 0; this.el = null; this.t = 0; }
  off() { this.k = 0; if (this.m) this.m.visible = false; this.free(); }
  free() { this.tube?.dispose(); this.tube = null; this.sd?.forEach(t => t.dispose()); this.sd = null; if (this.h) this.h.length = 0; if (this.tr) { this.tr.forEach(q => q.t.m.parent && q.end(-6)); this.tr = null; } if (this.w) this.w.m.visible = false; }
  dispose() { this.free(); this.w?.dispose(); this.w = null; this.m?.removeFromParent(); this.m = null; }
  _mesh(el) {
    if (this.el === el && this.m) return this.m; this.dispose(); this.el = el; const S = this.g.spells; let m;
    if (el === 'earth') { m = new THREE.Mesh(S.geo.rocks[2], S.M.rock); m.castShadow = m.receiveShadow = true; m.scale.set(1.15, .34, 1.35); }
    else { m = new THREE.Object3D(); } m.frustumCulled = false; this.g.scene.add(m); return this.m = m;
  }
  update(dt, P, on, sp) {
    const F = this.g.fx, B = this.b; on = on && B.vis === 2; this.k = damp(this.k, on ? 1 : 0, on ? 7 : 9, dt); if (this.k < .02) { if (this.m) this.m.visible = false; this.free(); return; }
    const el = B.el === 'fire' ? this.el : B.el; if (!el) return; const m = this._mesh(el), t = this.t += dt, ft = this._f ||= V(); ft.copy(B.feet()); m.visible = true; const fast = clamp(sp / 20), k = this.k, p = P.pos, v = P.vel;
    if (el === 'earth') { m.position.set(p.x, p.y - .30 - (1 - k) * 1.2, p.z); m.rotation.set(B.pitch + Math.sin(t * 1.7) * .03, B.yaw, B.rollK * .8 + Math.sin(t * 1.3) * .04); if (Math.random() < dt * 14 * F.k) F.p.emit(p.x + rand(-.8, .8), p.y - .5, p.z + rand(-.8, .8), v.x * .3, -rand(1, 3), v.z * .3, rand(.5, 1), .10, .5, T.DUST, [.42, .34, .25, .5], [.45, .38, .3, 0], .6, 1); if (Math.random() < dt * (5 + fast * 9)) F.debris(V(p.x + rand(-.6, .6), p.y - .6, p.z + rand(-.6, .6)), 1, 1.5, .09, 1); }
    else if (el === 'air') { // silk wings; the tips draw long strokes in the sky
      const W = this.w ||= new Wings(this.g.scene), up = clamp(v.y / 14), S = this.g.spells; W.update(dt, B.root, on ? lerp(.62, 1, clamp(sp / 9)) : 0, clamp(.10 + up * .8 + (P.boost ? .35 : 0) + (sp < 4 ? .28 : 0)), fast); if (this.tr && !this.tr[0].t.m.parent) this.tr = null; const tr = this.tr ||= [0, 1].map(() => new Trail(S, S.M.breeze, .09, 26, .55)); tr.forEach((q, i) => { q.push(W.tip[i], dt); q.k = k * clamp((sp - 7) / 12); });
      if (sp < 5 && Math.random() < dt * 9) F.haze(p.x, p.y - .5, p.z, 1.2, .4, .5); for (let i = 0; i < (6 + fast * 26) * dt * F.k; i++) { const a = rand(TAU), r = rand(.8, 2.6); F.p.emit(p.x + Math.cos(a) * r - v.x * .1, p.y + 1 + rand(-1, 1), p.z + Math.sin(a) * r - v.z * .1, v.x * .25, rand(-.6, .6) + v.y * .25, v.z * .25, rand(.25, .5), .16, .8 + fast * .6, T.WISP, PAL.air.hot, PAL.air.cool, 0, 1, .6); } }
    else if (el === 'water') { // a stream that leaps up under the feet: a pillar on the spot, a long wave in the wake at speed
      if (this.tube && !this.tube.m.parent) this.free(); const S = this.g.spells, tb = this.tube ||= new Tube(S, S.M.waterTube, 34, 12), sd = this.sd ||= [0, 1, 2].map(i => new Tube(S, i ? S.M.foam : S.M.waterTube, 30, 6)), gy = Math.max(this.g.level.ground(p.x, p.z, p.y, .5).h, this.g.level.water?.y ?? -99), H = Math.min(6, Math.max(.5, p.y - gy)), low = p.y - gy < 6.5, h = this.h ||= [], x = this._x ||= V(), sx = Math.cos(B.yaw), sz = -Math.sin(B.yaw), fk = this.fk = damp(this.fk || 0, clamp((sp - 5) / 10), 4, dt);
      for (const q of h) q.a += dt; h.unshift({ x: p.x, y: p.y, z: p.z, a: 0 }); while (h.length > 3 && h[h.length - 1].a > .62) h.pop(); const n = h.length - 1, at = (s, o) => { const u = Math.min(n - .001, s * n), i = Math.max(0, u | 0), f = u - i, a = h[i], b = h[Math.min(n, i + 1)], w = Math.sin(s * 8 - t * 9) * .16 * s, py = p.y - .10 - s * H; o.set(lerp(p.x, lerp(a.x, b.x, f), fk) + sx * w, lerp(py, lerp(a.y, b.y, f) - .16 - s * s * 1.5, fk), lerp(p.z, lerp(a.z, b.z, f), fk) + sz * w); return o; }, R = s => k * Math.min(1, .25 + s * 9) * (low && fk < .5 ? .40 + .22 * s * s : .50 * (1 - s) ** .6 + .01) * (1 + .10 * Math.sin(s * 19 - t * 14));
      tb.set(at, R); sd.forEach((q, i) => q.set((s, o) => { at(s, o); const a = s * 7 - t * 8 + i * TAU / 3, r = R(s) * 1.25 + .10; o.x += sx * Math.cos(a) * r; o.z += sz * Math.cos(a) * r; o.y += Math.sin(a) * r * fk; if (fk < 1) { o.x += sz * Math.sin(a) * r * (1 - fk); o.z += -sx * Math.sin(a) * r * (1 - fk); } }, s => k * .13 * Math.sin(clamp(s * .97 + .015) * Math.PI) ** .6 + .002)); m.position.copy(p);
      for (let i = 0; i < (26 + fast * 46) * dt * F.k; i++) { at(rand(0, .8), x); const a = rand(TAU); F.p.emit(x.x + Math.cos(a) * .5, x.y + rand(-.2, .4), x.z + Math.sin(a) * .5, Math.cos(a) * 2 + v.x * .4, rand(0, 2.5), Math.sin(a) * 2 + v.z * .4, rand(.4, .8), .08, .03, T.DROP, [.8, .95, 1.1, .9], [.6, .85, 1, .3], 9, .5, 0, 0, .1); } if (Math.random() < dt * (3 + fast * 9)) F.p.emit(p.x, p.y - .1, p.z, v.x * .4, .6, v.z * .4, .4, .4, 1.2, T.BURST, [.6, .85, 1, .55], [.7, .92, 1, 0], 2, 1, 0); if (low && fk < .5 && Math.random() < dt * 8) F.splash(V(p.x, gy + .1, p.z), 5, .7); }
    else if (el === 'storm') { this.z = (this.z || 0) - dt; F.light(ft, PAL.storm.light, 5 + fast * 5, 11, .7); if (this.z <= 0) { this.z = .05; const n = sp > 4 ? 2 : 1; for (const h of ['r', 'l'].slice(0, n)) { const a = B.palm(h, V()), e = a.clone().addScaledVector(v, -.05).add(V(rand(-.6, .6), rand(-1, .1), rand(-.6, .6))); F.lightning(a, e, 0x8fb4ff, .02, .10, { jag: .2, br: 2 }); } F.lightning(ft.clone(), ft.clone().addScaledVector(v, -.09).add(V(rand(-.7, .7), rand(-1.8, -.6), rand(-.7, .7))), 0x8fb4ff, .035 + fast * .03, .12, { jag: .16, br: 4 }); } if (Math.random() < dt * (16 + fast * 40) * F.k) F.p.emit(ft.x + rand(-.3, .3), ft.y + rand(-.3, .3), ft.z + rand(-.3, .3), v.x * .2 + rand(-3, 3), v.y * .2 + rand(-3, 1), v.z * .2 + rand(-3, 3), rand(.2, .5), .03, .01, T.STREAK, [4, 5.6, 9.5, 1], [.6, 1, 3, 0], 1, 0, 1, 0, .2); }
  }
}
