// Long sprints turn into a ride: a whirling ball of wind, a ribbon of ice, a rolling wave of stone, jets of fire or a run along lightning.
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import { PAL, T } from '../fx/fx.js';
import { wind, GALE } from '../fx/wind.js';
import { Trail } from './spells.js';
import { V, rand, clamp, damp, lerp, ease, smooth, TAU } from '../core/util.js';

const N = 60, ROCKS = 18, BALL = .50, LIFT = { air: .24, fire: .26, earth: 0, water: 0, storm: 0 };
/** Ice laid on the ground behind the feet: u across, v along in metres, a: age 0..1. */
const ICE = new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: 'attribute vec3 iU;varying vec3 vU;void main(){vU=iU;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 vU;uniform float uTime;${NOISE}void main(){float n=vn(vec2(vU.y*1.9,vU.x*1.5))*.6+vn(vec2(vU.y*5.3,vU.x*4.+7.))*.4,e=abs(vU.x)+(n-.5)*.62;float cut=1.-smoothstep(.45,1.,vU.z)*1.15;if(e>.92*cut)discard;
 float s=vn(vec2(vU.y*.8+4.,vU.x*7.+vU.y*.6)),c0=abs(vn(vec2(vU.y*1.3,vU.x*2.2+3.))-.5);vec3 c=mix(vec3(.30,.66,1.04),vec3(.56,.90,1.16),step(.52,s));c=mix(c,vec3(1.05,1.22,1.28),step(.66*cut,e));c=mix(c,vec3(1.1,1.25,1.3),step(c0,.018));gl_FragColor=vec4(c*.94,.94);}` });

export class Skim {
  constructor(body) { this.b = body; this.g = body.g; this.T = 0; this.k = 0; this.t = 0; this.on = false; this.coast = 0; }
  /** Decides whether the hero rides; returns how far in (0..1). */
  think(dt, P, hs, free) {
    const own = P === this.g.player, go = free && (own ? P.sprint && hs > 6.5 : hs > 8.4); if (go && (P.grounded || this.on)) this.T = Math.min(1.1, this.T + dt); else this.T = Math.max(0, this.T - dt * (free ? 5 : 9)); if (!free && P.flying) this.T = 0;
    const was = this.on; this.on = this.on ? this.T > .45 : this.T > .7; if (this.on && !was) this._start(P); else if (was && !this.on && free) this._stop(P); this.k = damp(this.k, this.on ? 1 : 0, this.on ? 6 : 9, dt); if (this.k < .01 && !this.on) this.k = 0; return this.k;
  }
  _near(P) { return P === this.g.player || P.pos.distanceToSquared(this.g.camera.position) < 2500; }
  /** Dust on land, spray on water. */
  _puff(P, at, ...a) { const F = this.g.fx; if (P.gt === 'water') F.splash(at, 4, .55); else F.dust(at, ...a); }
  _start(P) {
    const g = this.g, F = g.fx, el = this.b.el, own = P === g.player, c = V(P.pos.x, P.pos.y + .2, P.pos.z); this.el = el; if (!this._near(P)) return; F.ring(c, 2.6, PAL[el].c, .42, .22); F.dust(P.pos, 9, 1, 5); if (el === 'fire') F.flash(c, PAL.fire.light, 9, 9, .25); if (el === 'water') F.splash(P.pos, 16, .9); if (el === 'earth') { F.debris(P.pos, 8, 5, .13, 4); g.shakeAt?.(P.pos, .22, 14); }
    if (own) { g.audio.play({ fire: 'ignite', water: 'freeze', earth: 'rockpull', air: 'gust', storm: 'zap' }[el], null, .55); P.fovKick = Math.max(P.fovKick || 0, 9); if (!g.arena && !g.reel && !g.flyLock && g.prog && !g.prog.rode) { g.prog.rode = true; g.prog.save?.(); g.ui.tip('Your element carries you now. Keep running: it will cross water too.', 8); } }
  }
  _stop(P) { if (!this._near(P)) return; const F = this.g.fx; F.dust(P.pos, 8, 1, 4.5, .8); if (this.el === 'water') F.splash(P.pos, 10, .6); if (this.el === 'earth') F.debris(P.pos, 6, 4, .11, 3); }
  /** How high the body is carried. */
  lift() { return this.k * ((LIFT[this.b.el] || 0) + (this.b.el === 'air' ? Math.sin(this.t * 7) * .03 : this.b.el === 'fire' ? Math.sin(this.t * 9) * .03 : 0)); }
  pitch() { return this.k * ({ air: .10, fire: .30, water: .22, earth: .10, storm: .24 }[this.b.el] || 0); }
  /** k: weight of the legs, a: weight of the arms (less while they cast). */
  pose(R, k, a) {
    const t = this.t, el = this.b.el, s = Math.sin(t * 2.3) * .05, b = clamp(this.b.leanZ * 2.2, -.6, .6);
    if (el === 'air') { // seated on the ball, legs crossed, one palm spins it
      R._aim('RightUpLeg', [-.62, -.16 + s, .78], k); R._aim('RightLeg', [.80, -.46, -.12], k); R._aim('RightFoot', [.75, -.30, .45], k); R._aim('LeftUpLeg', [.62, -.16 - s, .78], k); R._aim('LeftLeg', [-.80, -.52, .16], k); R._aim('LeftFoot', [-.75, -.30, .50], k); R._twist('Spine', .10 * k, 0, -b * .3 * k); R._twist('Spine2', .06 * k, 0, 0);
      R._aim('RightArm', [-.55, -.78, .32 + s], a); R._aim('RightForeArm', [.10, -.70, .72], a); R._aim('RightHand', [.15, -.35, .95], a * .8); R._aim('LeftArm', [.80, -.36 + b * .4, -.34], a); R._aim('LeftForeArm', [.86, .05 - s, -.42], a); R._aim('LeftHand', [.8, .30, -.3], a * .8); }
    else if (el === 'water') { // a skater's long strokes
      const q = Math.sin(t * 4.4), r = smooth(-.5, .8, q), l = smooth(.5, -.8, q), sw = q * .75;
      for (const S of [-1, 1]) { const n = S < 0 ? 'Right' : 'Left', push = S < 0 ? r : l; R._aim(n + 'UpLeg', [S * lerp(.10, .62, push), -.82, lerp(.62, -.42, push)], k); R._aim(n + 'Leg', [S * lerp(.02, .48, push), -.86, lerp(-.52, -.42, push)], k); R._aim(n + 'Foot', [S * lerp(.05, .5, push), -.42, .86], k); R._aim(n + 'Arm', [S * .62, -.66, -S * sw - .28], a); R._aim(n + 'ForeArm', [S * .34, -.50, -S * sw * 1.1 + .05], a); R._aim(n + 'Hand', [S * .3, -.4, -S * sw], a * .7); } R._twist('Spine', .26 * k, q * .16 * k, q * .10 * k); R._twist('Head', -.28 * k, -q * .10 * k, 0); }
    else if (el === 'earth') { // wide and low, side-on to the wave
      R._aim('RightUpLeg', [-.50, -.66, -.52 + s], k); R._aim('RightLeg', [-.14, -.95, .10], k); R._aim('RightFoot', [-.55, -.40, .72], k); R._aim('LeftUpLeg', [.42, -.60, .74 - s], k); R._aim('LeftLeg', [.06, -.95, -.28], k); R._aim('LeftFoot', [.30, -.40, .86], k); R._twist('Spine', .14 * k, -.34 * k, -b * .3 * k); R._twist('Head', -.10 * k, .30 * k, 0);
      R._aim('LeftArm', [.50, -.06 + b * .5 + s, .86], a); R._aim('LeftForeArm', [.34, -.02 + s, .94], a); R._aim('LeftHand', [.2, .15, .95], a * .8); R._aim('RightArm', [-.72, -.02 - b * .5 - s, -.68], a); R._aim('RightForeArm', [-.66, .26 - s, -.70], a); R._aim('RightHand', [-.5, .3, -.8], a * .8); }
    else if (el === 'fire') { // a rocket close to the ground: one knee forward, palms thrown back
      R._aim('RightUpLeg', [-.14, -.94, -.34 + s], k); R._aim('RightLeg', [-.05, -.80, -.62], k); R._aim('RightFoot', [-.05, -.92, -.20], k); R._aim('LeftUpLeg', [.16, -.62, .78 - s], k); R._aim('LeftLeg', [.05, -.94, -.44], k); R._aim('LeftFoot', [.05, -.94, .10], k); R._twist('Spine', .06 * k, 0, -b * .25 * k); R._twist('Head', -.30 * k, 0, 0);
      for (const S of [-1, 1]) { const n = S < 0 ? 'Right' : 'Left'; R._aim(n + 'Arm', [S * (.58 + S * b * .3), -.62, -.52 + s * S], a); R._aim(n + 'ForeArm', [S * .42, -.64, -.66], a); R._aim(n + 'Hand', [S * .3, -.55, -.78], a * .8); } }
    else if (el === 'storm') { R._twist('Spine', .10 * k, 0, 0); R._twist('Head', -.26 * k, 0, 0); for (const S of [-1, 1]) { const n = S < 0 ? 'Right' : 'Left'; R._aim(n + 'Arm', [S * .46, -.46 + s, -.78], a * .9); R._aim(n + 'ForeArm', [S * .34, -.16 - s, -.94], a * .9); R._aim(n + 'Hand', [S * .25, .05, -.95], a * .7); } }
  }
  /** Soles on the board: the crouch decides how low the hips go. */
  plant(R, P, k) {
    const el = this.b.el; if (el !== 'water' && el !== 'earth') return; const B = R.bones, q = this._q ||= V(); let lo = 1e9; for (const n of ['RightFoot', 'LeftFoot']) { B[n].updateWorldMatrix(true, false); lo = Math.min(lo, q.setFromMatrixPosition(B[n].matrixWorld).y); } const top = (P.grounded ? P.sy ?? P.pos.y : P.pos.y) + (el === 'earth' ? .44 : .05); R.root.position.y += (top + .085 - lo) * k;
  }
  draw(dt, P, hs) {
    const k = this.k, el = this.b.el; this.t += dt; if (k < .02 && !this.ice?.p.length && !this.st) return this.free(); if (el !== this.was) { this.free(); this.was = el; } if (!this._near(P)) return this.free(); const g = this.g, F = g.fx, S = g.spells, p = P.pos, v = P.vel, L = g.level, y = P.grounded ? P.sy ?? p.y : p.y, ix = hs > .5 ? v.x / hs : 0, iz = hs > .5 ? v.z / hs : 0, own = P === g.player;
    if (own) g.audio.loop('skim', { fire: 'fire', water: 'water', earth: 'wind', air: 'wind', storm: 'wind' }[el], this.on ? .42 * k : 0); const live = k > .05 && this.on;
    if (el === 'air') {
      if (this.ball && !this.ball.m.parent) this.ball = this.belt = null; if (!this.ball) { this.ball = wind(S, 'ball', { n: 34, R: BALL, W: .125, span: 1.7, spin: 15, a: 0 }); this.belt = wind(S, 'ring', { n: 9, R: .95, H: .16, W: .085, span: 2.2, spin: 12, p: .6, a: 0 }); }
      const c = this._c ||= V(); c.set(p.x, y + BALL + .04, p.z); this.ball.m.position.copy(c); this.ball.m.rotation.set(this.t * 9 % TAU, this.b.yaw, 0, 'YXZ'); this.ball.u.uR.value = BALL * lerp(.3, 1, k); this.ball.u.uA.value = k; this.ball.set(dt); this.belt.m.position.set(p.x, y + .16, p.z); this.belt.u.uA.value = .8 * k; this.belt.set(dt);
      if (live) for (let i = 0; i < 26 * dt * F.k + Math.random(); i++) { const s = rand(-1, 1); F.p.emit(p.x - ix * .4 + iz * s * .5, y + rand(.05, .5), p.z - iz * .4 - ix * s * .5, v.x * .2 + iz * s * 3, rand(.2, 1.6), v.z * .2 - ix * s * 3, rand(.3, .6), .25, 1, T.WISP, PAL.air.hot, PAL.air.cool, 0, 2, .6); } if (live && P.grounded && Math.random() < dt * 9) this._puff(P, V(p.x - ix * .6, y, p.z - iz * .6), 1, .9, 3, .6);
    } else if (el === 'water') {
      const I = this._ice(), h = I.p, last = h[0]; if (live && P.grounded && (!last || Math.hypot(p.x - last.x, p.z - last.z) > .42)) { const q = this._q2 ||= {}, at = (s) => { const x = p.x + iz * s * .62, z = p.z - ix * s * .62; return L.ground(x, z, p.y + .3, .5, .05, q).h; }, d = last ? last.d + Math.min(3, Math.hypot(p.x - last.x, p.z - last.z)) : 0; h.unshift({ x: p.x, z: p.z, sx: iz * .62, sz: -ix * .62, a: clamp(at(1), p.y - .5, p.y + .4), b: clamp(at(-1), p.y - .5, p.y + .4), t: 0, d, cut: !last || Math.hypot(p.x - last.x, p.z - last.z) > 3 }); if (h.length > N) h.pop(); if (Math.random() < .5) L.terrain.paint(p.x, p.z, .9, 1, .5); }
      for (const q of h) q.t += dt; while (h.length && h[h.length - 1].t > 1.9) h.pop(); this._lay(I, live && P.grounded ? p : null, ix, iz);
      if (live) for (let i = 0; i < 30 * dt * F.k + Math.random(); i++) { const s = rand(-1, 1); F.p.emit(p.x + iz * s * .5 - ix * .3, y + .08, p.z - ix * s * .5 - iz * .3, v.x * .35 + iz * s * 3 + rand(-1, 1), rand(1, 3.4), v.z * .35 - ix * s * 3 + rand(-1, 1), rand(.3, .7), rand(.05, .12), .03, i & 1 ? T.SHARD : T.DROP, PAL.ice.hot, PAL.ice.cool, 10, .5, .3); }
    } else if (el === 'earth') this._wave(dt, P, y, ix, iz, k, live);
    else if (el === 'fire') { if (live) { F.light(V(p.x - ix * .6, y + .5, p.z - iz * .6), PAL.fire.light, 7 * k, 9, .3); if (P.grounded) { if (Math.random() < dt * 14) this._puff(P, V(p.x - ix * 1.2, y, p.z - iz * 1.2), 1, 1, 4, .8); this.sc = (this.sc || 0) - dt * hs; if (this.sc < 0) { this.sc = .9; L.terrain.paint(p.x - ix, p.z - iz, .9, 0, .55); } } } }
    else if (el === 'storm') {
      if (this.tr && !this.tr[0].t.m.parent) this.tr = null; const tr = this.tr ||= ['r', 'l'].map(() => new Trail(S, S.M.volt, .05, 24, .34)), q = this._q3 ||= V(); tr.forEach((t, i) => { this.b.palm(i ? 'l' : 'r', q); t.k = k; t.push(q, dt); });
      this.z = (this.z || 0) - dt; if (live && this.z <= 0) { this.z = .055; const f = this.b.feet().clone(), e = V(p.x - ix * rand(1, 2.6) + iz * rand(-1, 1), y + .05, p.z - iz * rand(1, 2.6) - ix * rand(-1, 1)); F.lightning(f, e, 0x8fb4ff, .03, .13, { jag: .18, br: 4 }); if (Math.random() < .3) F.sparks(e, 3, 3, [3, 4, 9, 1], .03, .5, .3, 8); } if (live) F.light(V(p.x, y + .6, p.z), PAL.storm.light, 6 * k, 9, .4);
    }
  }
  /** A board of stone and the crest that rolls behind it: boulders rise under the heels and sink back into the earth. */
  _wave(dt, P, y, ix, iz, k, live) {
    const g = this.g, S = g.spells, F = g.fx, p = P.pos; if (this.st && !this.st.m.parent) this.st = null;
    const W = this.st ||= (() => { const m = new THREE.InstancedMesh(S.geo.rocks[1], S.M.rock, ROCKS); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; const b = S.mesh(S.geo.rocks[2], S.M.rock); b.castShadow = true; S.group.add(m); return { m, b, h: [], r: Array.from({ length: ROCKS }, (_, i) => [rand(TAU), rand(TAU), rand(.8, 1.25), i % 3 - 1]) }; })();
    const h = W.h, last = h[0]; if (live && P.grounded && (!last || Math.hypot(p.x - last.x, p.z - last.z) > .46)) { h.unshift({ x: p.x, z: p.z, y, sx: iz, sz: -ix, t: 0, i: (last?.i ?? -1) + 1 }); if (h.length > ROCKS) h.pop(); this._puff(P, V(p.x - ix * .7, y, p.z - iz * .7), 1, 1.1, 3.4, .7); if (Math.random() < .5) F.debris(V(p.x - ix * .6, y + .2, p.z - iz * .6), 1, 4, .09, 3); if (Math.random() < .6) g.level.terrain.paint(p.x, p.z, 1, 2, .8); }
    const M = this._M ||= new THREE.Matrix4(), q = this._Q ||= new THREE.Quaternion(), e = this._E ||= new THREE.Euler(), o = this._o ||= V(), s = this._s ||= V(); for (let i = 0; i < ROCKS; i++) { const a = h[i]; if (!a) { W.m.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; } a.t += dt; const r = W.r[a.i % ROCKS], u = clamp(a.t / .62), up = Math.sin(Math.min(1, u * 1.25) * Math.PI) ** .7, w = r[3] * .42, z = (.30 + .16 * (1 - Math.abs(r[3]))) * r[2]; o.set(a.x + a.sx * w, a.y - z * .9 + up * (.62 + .2 * (1 - Math.abs(r[3]))) * (u < .8 ? 1 : (1 - u) * 5), a.z + a.sz * w); e.set(r[0] + u * 1.4, r[1], r[0] * .5); s.set(z, z * 1.1, z); W.m.setMatrixAt(i, M.compose(o, q.setFromEuler(e), s)); } W.m.instanceMatrix.needsUpdate = true; while (h.length && h[h.length - 1].t > .62) h.pop();
    W.b.visible = k > .05; W.b.position.set(p.x, y + .24 * k - .2 * (1 - k), p.z); W.b.rotation.set(-.16 + Math.sin(this.t * 9) * .03, this.b.yaw, this.b.leanZ * .8 + Math.sin(this.t * 7) * .03, 'YXZ'); W.b.scale.set(.80 * k + .01, .17 * k + .01, 1.08 * k + .01); if (k < .03 && !h.length) { W.m.removeFromParent(); W.m.dispose(); W.b.removeFromParent(); this.st = null; }
  }
  _ice() {
    if (this.ice && this.ice.m.parent) return this.ice; const g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)); g.setAttribute('iU', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)); for (let i = 0; i < N; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I); const m = new THREE.Mesh(g, ICE); m.frustumCulled = false; m.layers.set(LAYER.FX); m.renderOrder = 1; this.g.spells.group.add(m); return this.ice = { m, g, p: [] };
  }
  _lay(I, p, ix, iz) {
    const P = I.g.attributes.position, U = I.g.attributes.iU, h = I.p, y0 = .045; let n = 0; const put = (x, z, sx, sz, a, b, d, t) => { P.setXYZ(n * 2, x + sx, a + y0, z + sz); P.setXYZ(n * 2 + 1, x - sx, b + y0, z - sz); U.setXYZ(n * 2, 1, d, t); U.setXYZ(n * 2 + 1, -1, d, t); n++; };
    if (p && h.length) { const q = h[0], d = Math.hypot(p.x - q.x, p.z - q.z); put(p.x + ix * .5, p.z + iz * .5, q.sx * .5, q.sz * .5, q.a, q.b, q.d + d + .5, 0); } for (const q of h) { if (n > N) break; put(q.x, q.z, q.sx, q.sz, q.a, q.b, q.d, q.t / 1.9); if (q.cut) break; } I.g.setDrawRange(0, Math.max(0, n - 1) * 6); I.m.visible = n > 1; P.needsUpdate = U.needsUpdate = true;
  }
  free() {
    if (this.was === undefined) return; this.ball?.end(); this.belt?.end(); this.ball = this.belt = null; if (this.ice) { this.ice.m.removeFromParent(); this.ice.g.dispose(); this.ice = null; } if (this.st) { this.st.m.removeFromParent(); this.st.m.dispose(); this.st.b.removeFromParent(); this.st = null; } if (this.tr) { this.tr.forEach(t => t.t.m.parent && t.end(-6)); this.tr = null; } if (this.b.g.player?.body === this.b) this.g.audio.loop('skim', null, 0); this.was = undefined;
  }
  off() { this.T = 0; this.k = 0; this.on = false; this.free(); }
}
