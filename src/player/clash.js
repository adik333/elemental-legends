// The clash: two masters answer each other at the same moment, their powers meet half-way, and for a few breaths the stronger will decides.
import * as THREE from 'three';
import { G } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import { Tube } from '../fx/ink.js';
import { PAL, T } from '../fx/fx.js';
import { V, rand, clamp, lerp, damp, smooth, TAU, angDiff, HUE } from '../core/util.js';

const UP = V(0, 1, 0), LAST = 3.8, q = V(), w = V(), u3 = V();
/** What a power looks like where it breaks against another: rim, body */
const INK = { fire: [[2.6, .34, .03], [4.4, 1.9, .24]], blue: [[.03, .34, 2.4], [.42, 1.8, 4.2]], water: [[.02, .26, .80], [.16, .86, 1.75]], earth: [[.26, .15, .07], [.95, .64, .34]], air: [[.20, .52, .72], [1.35, 1.52, 1.50]], storm: [[.30, .22, 2.3], [1.6, 1.7, 4.4]] };
const STAR = `varying vec2 vP;uniform float uTime,uK,uSd;uniform vec2 uAx;uniform vec3 uC[4];
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float r=length(vP),T=floor(uTime*14.)+uSd,N=19.,a=atan(vP.y,vP.x)/6.28318*N+h1(T)*N,i=floor(a),s=1.-abs(fract(a)*2.-1.),l=h1(mod(i,N)+T*3.7),e=(.24+.06*h1(T+9.)+.74*l*l*s)*uK,side=dot(vP,uAx)+(h1(mod(i,N)+T)-.5)*.16;
 if(r>e)discard;vec3 rim=side<0.?uC[0]:uC[2],mid=side<0.?uC[1]:uC[3],c=r>e*.84-.012?rim*.6:mid;if(r<.16+e*.34)c=vec3(2.1,2.05,1.9);gl_FragColor=vec4(c,1.);}`;

/** One side of the struggle: a hand that pours its element at the meeting point. */
class Stream {
  constructor(g, caster, el) {
    this.g = g; this.c = caster; this.el = el; this.key = {}; this.t = rand(9); this.parts = []; const S = g.spells, M = S.M; this.blue = el === 'fire' && !!caster.abil.blue; this.ink = INK[this.blue ? 'blue' : el]; this.light = PAL[el].light;
    if (el === 'water') this.tubes = [new Tube(S, M.waterTube, 34, 11), new Tube(S, M.waterTube, 40, 7), new Tube(S, M.waterTube, 40, 7)];
    if (el === 'air') this.tubes = Array.from({ length: 5 }, () => new Tube(S, M.breeze, 40, 7));
    if (el === 'earth') this.parts = Array.from({ length: 22 }, (_, i) => { const m = S.mesh(S.geo.rocks[i % 5], M.rock); m.scale.setScalar(.01); return { m, p: i / 22, s: rand(.16, .46), a: rand(TAU), r: rand(.05, .55), v: rand(.9, 1.3), w: rand(-9, 9) }; });
  }
  /** a: hands, d: direction, len: distance to the meeting point, k: how hard it pushes */
  draw(dt, a, d, len, k) {
    const g = this.g, F = g.fx, t = this.t += dt, n = Math.random; w.crossVectors(d, Math.abs(d.y) > .9 ? q.set(1, 0, 0) : UP).normalize(); u3.crossVectors(w, d); const at = (z, s, c, o = V()) => o.copy(a).addScaledVector(d, z).addScaledVector(w, c).addScaledVector(u3, s); for (let z = .5; z < len; z += 5) F.light(at(z, 0, 0), this.light, 7 * k, 11, .2);
    if (this.el === 'fire') { const h = HUE.on; HUE.on = this.blue ? 1 : 0; F.vol.feed(this.key, a, d, { len: len + .5, r0: .16, r1: (.42 + len * .018) * k, speed: 44 }); for (let i = 0; i < 46 * dt * F.k; i++) { const z = n() * len, b = n() * TAU, r = .5 * k; F.p.emit(...at(z, Math.sin(b) * r, Math.cos(b) * r).toArray(), d.x * 12, d.y * 12 + 1.5, d.z * 12, rand(.2, .45), .22, .5, T.LICK, PAL.fire.hot, PAL.fire.mid0, -1, 1, 1); } HUE.on = h; }
    if (this.el === 'water') { const R = (.20 + len * .008) * k; this.tubes[0].set((x, o) => at(x * len, Math.sin(x * len * .8 - t * 11) * .12 * x, Math.cos(x * len * .7 - t * 9) * .12 * x, o), x => (R + .24 * k * x) * Math.min(1, x * 9 + .35)); for (const i of [1, 2]) this.tubes[i].set((x, o) => { const f = x * len * .95 - t * 10 + i * Math.PI, r = .22 + .62 * x * k; return at(x * len, Math.sin(f) * r, Math.cos(f) * r, o); }, x => .085 * k * Math.sin(Math.min(1, x + .12) * Math.PI) + .012); for (let i = 0; i < 50 * dt * F.k; i++) { const z = n() * len, b = n() * TAU; F.p.emit(...at(z, Math.sin(b) * .5, Math.cos(b) * .5).toArray(), d.x * 9 + rand(-2, 2), d.y * 9 + rand(0, 3), d.z * 9 + rand(-2, 2), rand(.25, .55), .10, .04, T.DROP, [.8, .95, 1.05, .9], [.3, .6, .9, 0], 9, .5, 0, 0, .12); } }
    if (this.el === 'air') { this.tubes.forEach((b, i) => { const s = i % 2 ? 1 : .6, v = 9 + i * 1.7; b.set((x, o) => { const f = x * len * (.55 + i * .08) - t * v + i * TAU / 5, r = (.10 + (.85 * x ** .8) * k) * s; return at(x * len, Math.sin(f) * r, Math.cos(f) * r, o); }, x => (i < 2 ? .17 : .11) * k * Math.sin(Math.min(1, x + .10) * Math.PI) + .01); }); for (let i = 0; i < 26 * dt * F.k; i++) { const z = n() * len, b = n() * TAU, r = .8; F.p.emit(...at(z, Math.sin(b) * r, Math.cos(b) * r).toArray(), d.x * 20, d.y * 20, d.z * 20, rand(.2, .4), .3, .9, T.WISP, [1.2, 1.5, 1.5, .7], [.6, .9, 1, 0], 0, .6, .7); } }
    if (this.el === 'earth') { for (const p of this.parts) { p.p += dt * p.v * 26 / Math.max(6, len); if (p.p > 1) { p.p -= 1; p.a = rand(TAU); if (n() < .5) F.debris(at(len, 0, 0), 2, 4, .10, 5); } const z = p.p * len, r = p.r * (.35 + p.p * 1.2); at(z, Math.sin(p.a) * r, Math.cos(p.a) * r, p.m.position); p.m.scale.setScalar(p.s * k * smooth(0, .16, p.p)); p.m.rotation.x += p.w * dt; p.m.rotation.y += p.w * .7 * dt; } for (let i = 0; i < 24 * dt * F.k; i++) F.p.emit(...at(n() * len, rand(-.3, .3), rand(-.3, .3)).toArray(), d.x * 5, d.y * 5 + .5, d.z * 5, rand(.35, .7), .3, 1, T.DUST, [.62, .52, .40, .5], [.70, .62, .50, 0], .2, 1.4, 0); }
    if (this.el === 'storm' && (this.zt = (this.zt || 0) - dt) < 0) { this.zt = .045; const e = at(len, 0, 0); F.lightning(a, e, 0x8fb4ff, .17 * k, .11, { jag: .05, br: 4, i: 3 }); F.lightning(a, e, 0xd8e6ff, .07 * k, .09, { jag: .09, br: 3 }); }
  }
  end() { this.tubes?.forEach(b => b.dispose()); this.parts.forEach(p => { if (p.p > .1) this.g.fx.debris(p.m.position, 1, 3, .1, 3); p.m.removeFromParent(); }); }
}

export class Clash {
  constructor(g) { this.g = g; this.on = false; this.next = 0; this.seen = 0; }
  /** The hero has just let go of something heavy: does the master in front of them answer in kind? */
  answer(A, c = 1) {
    const g = this.g, P = A.p; if (this.on || g.arena || g.reel || g.cine.active || P !== g.player || P.mount || P.swim || P.heldT > 0 || G.uTime.value < this.next || !g.settings.clash) return false; const t = P.aim(34), B = t.e; if (!B?.mage || B.dead || B.team !== 1 || B.clash || B.heldT > 0 || B.state === 'down' || B.st.freeze > 0 || B.st.stun > 0 || B.stag > 0 || B.immune > 0) return false;
    const d = B.pos.distanceTo(P.pos); if (d < 6.5 || d > 32 || Math.abs(B.pos.y - P.pos.y) > 9) return false; if (this.seen && Math.random() > (B.boss ? .62 : .30 + B.skill * .3) * c) return false; const a = A.mid(V(), .3), o = B.center(V()).sub(a), l = o.length(); if (g.level.ray(a, o.divideScalar(l), l - .8, this._r ||= {}, .2).type) return false; this.start(B, A.p.el, B.elm); return true;
  }
  /** o.auto(t): who is winning, for a staged duel without a player. */
  start(B, elA, elB, o = {}) {
    const g = this.g, P = g.player; P.abil.cancel(); B.mage.abil.cancel(); Object.assign(this, { on: true, auto: o.auto, B, t: 0, u: .5, v: 0, met: false, hitT: 0, out: 0, pa: P.pos.clone(), pb: B.pos.clone() }); B.clash = this; this.seen++; this.A = new Stream(g, P, elA); this.C = new Stream(g, B.mage, elB); P.vel.set(0, 0, 0); P.dashT = 0; B.mage.dashT = 0; P.abil.H.play('beam'); B.mage.hands.play('beam');
    const C = [...this.A.ink, ...this.C.ink].map(c => V(...c)), m = this.star = new THREE.Mesh(this.geo ||= new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime, uK: { value: 0 }, uSd: { value: 0 }, uAx: { value: new THREE.Vector2(1, 0) }, uC: { value: C } }, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: STAR, side: THREE.DoubleSide, depthWrite: false, transparent: true })); m.frustumCulled = false; m.layers.set(LAYER.FX); m.renderOrder = 12; g.scene.add(m);
    for (const [s, e] of [[P, elA], [B, elB]]) { g.fx.ring(V(s.pos.x, s.pos.y + .25, s.pos.z), 4, this.A.light.getHex(), .5, .2); g.fx.dust(s.pos, 8, .8, 5); } g.audio.play('charge_fire', null, .8); this.fp = g.settings.cinema && P.third < .9 && !o.auto; if (this.fp) P.third = 1; P.film('clash'); const f = P.fc; if (f?.kind === 'clash') { const a = V(this.pb.x - this.pa.x, 0, this.pb.z - this.pa.z).normalize(), n = V(-a.z, 0, a.x), c = V().lerpVectors(this.pa, this.pb, .45); c.y += 1.5; const l = s => g.level.ray(c, V(n.x * s, .12, n.z * s), 24, {}, .3).d; const R = l(1), L = l(-1); this.side = n.multiplyScalar(R >= L ? 1 : -1); this.room = Math.max(R, L) - .5; this.ax = a; f.cam = (p, o) => this._cam(p, o); }
    if (!o.auto) g.ui.clash(.5, this._css(this.A), this._css(this.C));
  }
  _css(s) { return { fire: s.blue ? '#7fd0ff' : '#ff7a1e', water: '#1f6fd0', earth: '#6a9a3a', air: '#f2b544', storm: '#8a63e6' }[s.el]; }
  /** From the side, both in the picture; it starts at the hero's shoulder and never stops drifting. */
  _cam(p, o) { const d = this.pa.distanceTo(this.pb), k = smooth(0, .9, this.t), far = Math.min(this.room, d * .56 + 3.6); o.lerpVectors(this.pa, this.pb, lerp(.34, .5, k)); o.y += 1.35; p.copy(o).addScaledVector(this.side, lerp(3.6, far, k)).addScaledVector(this.ax, lerp(-4.4, -1, k) + this.t * .45); p.y += lerp(.9, .1 + d * .035, k); const g = this.g.level.h(p.x, p.z) + .35; if (p.y < g) p.y = g; return clamp(40 + d * .45, 44, 54); }
  update(dt) {
    if (!this.on) return; const g = this.g, P = g.player, B = this.B, F = g.fx, I = g.input, M = B.mage; if (P.dead || B.dead || !this.auto && g.cine.active || !g.enemies.list.includes(B)) return this.stop(); this.t += dt; const t = this.t; if (this.fp) P.third = 1;
    // both stand as if nailed to the ground and lean into it
    P.pos.copy(this.pa); P.vel.set(0, 0, 0); P.inv = .25; B.pos.copy(this.pb); B.vel.set(0, 0, 0); q.subVectors(this.pb, this.pa); const yw = Math.atan2(-q.x, -q.z), pt = Math.atan2(q.y - .1, Math.hypot(q.x, q.z)), e = 1 - Math.exp(-dt * 12); P.yaw += angDiff(P.yaw, yw) * e; P.pitch += (pt - P.pitch) * e; M.yaw += angDiff(M.yaw, yw + Math.PI) * e; M.pitch += (-pt - M.pitch) * e; B.yaw = M.yaw + Math.PI; P.castGlow = M.castGlow = 1;
    const a = P.abil.mid(V(), .3), b = M.abil.mid(V(), .3), m = V().lerpVectors(a, b, this.u), la = m.distanceTo(a), lb = m.distanceTo(b), d = V().subVectors(b, a).normalize(), grow = clamp(t / .26);
    // the will: every press pushes, holding on only slows the other down
    const hard = ({ story: .62, normal: 1, master: 1.22 })[g.settings.difficulty] ?? 1; if (t > .3) { if (I.hit('Mouse0') || I.hit('Mouse2') || I.hit('jump')) { this.v += .42; this.kick = 1; P.trauma = Math.max(P.trauma, .22); this.g.audio.play('whoosh_fire', null, .35); } const held = I.is('Mouse0') || I.is('Mouse2') ? .09 : 0; this.v = damp(this.v, 0, 4.2, dt); this.u += (this.v * 1.02 + held - (.20 + B.skill * .12 + (B.boss ? .05 : 0)) * hard + Math.sin(t * 5.3) * .05) * dt; }
    if (this.auto) this.u = this.auto(t); this.kick = Math.max(0, (this.kick || 0) - dt * 5); this.A.draw(dt, a, d, la * grow, lerp(.75, 1.25, this.u) + this.kick * .14); this.C.draw(dt, b, q.copy(d).negate().clone(), lb * grow, lerp(1.25, .75, this.u));
    if (!this.met && grow >= 1) { this.met = true; F.shock(m, 9, 3, .5); F.flash(m, this.A.light, 60, 30, .3); g.audio.play('bigboom', m, .9); g.shake(.6); g.impact(m, 1.1, this.A.el); if (this.seen === 1 && !this.auto) g.ui.hint('Press fast to overpower them!'); }
    const S = this.star, s = S.material.uniforms; S.visible = this.met; S.position.copy(m); S.quaternion.copy(g.camera.quaternion); S.scale.setScalar((2.1 + t * .42) * (1 + this.kick * .16)); s.uK.value = clamp((t - .26) * 7); q.set(d.x, d.y, d.z).applyQuaternion(w4.copy(g.camera.quaternion).invert()); s.uAx.value.set(q.x, q.y).normalize();
    if (this.met) { P.trauma = Math.max(P.trauma, .13 + t * .03); F.light(m, this.A.light, 11, 15, .2); F.light(m, this.C.light, 11, 15, .2); w.crossVectors(d, UP).normalize(); u3.crossVectors(w, d); for (const X of [this.A, this.C]) { const sg = X === this.A ? -1 : 1, c = X.ink[1], h = X.ink[0]; for (let i = 0; i < 46 * dt * F.k + Math.random(); i++) { const f = rand(TAU), v = rand(7, 15), x = w.x * Math.cos(f) + u3.x * Math.sin(f), y = w.y * Math.cos(f) + u3.y * Math.sin(f), z = w.z * Math.cos(f) + u3.z * Math.sin(f); F.p.emit(m.x + x * .5, m.y + y * .5, m.z + z * .5, x * v + d.x * sg * 4, y * v + d.y * sg * 4, z * v + d.z * sg * 4, rand(.25, .6), rand(.06, .16), .02, X.el === 'water' ? T.DROP : X.el === 'earth' ? T.ROCK : T.STREAK, [...c, 1], [...h, 0], 4, 1.2, 1, 0, .28); } }
      if ((this.hitT -= dt) < 0) { this.hitT = .42; F.shock(m, 5 + t, 1.6, .35); g.audio.play(this.A.el === 'storm' || this.C.el === 'storm' ? 'zap' : 'flamewave', m, .5); const y = g.level.ground(m.x, m.z, m.y + 1, 1).h; if (m.y - y < 3.2) { F.dust(V(m.x, y + .1, m.z), 8, 1, 7); g.level.terrain.paint?.(m.x, m.z, 2.2, this.A.el === 'earth' ? 1 : 0, .6); } } }
    if (!this.auto) g.ui.clash(this.u, null, null, this.kick); if (this.u > .87 || this.u < .13 || t > LAST && !this.auto) this.resolve(m, d);
  }
  resolve(m, d) {
    const g = this.g, P = g.player, B = this.B, F = g.fx, win = this.u > .87, lose = this.u < .13, n = d.clone(), eA = this.A.el, eB = this.C.el, blue = this.A.blue, M = B.mage; this.stop(); const at = win ? B.center(V()) : lose ? P.center(V()) : m, h = HUE.on; HUE.on = (lose ? this.C.blue : blue) ? 1 : 0; F.explosion(at, 2.4, lose ? eB : eA); if (!win && !lose) F.explosion(at, 1.8, eB); HUE.on = h; F.shock(at, 16, 4, .7); F.flash(at, (lose ? this.C : this.A).light, 90, 40, .5); g.audio.play('explode', at, 1); g.audio.play('bigboom', at, .8); g.shake(.9); g.impact(at, 1.4, lose ? eB : eA); g.hitWorld(at, 3, n); n.y = 0; n.normalize();
    const ST = { fire: 'burn', water: 'wet', storm: 'stun' }; if (!lose) P.abil.hit(B, eA, win ? 82 : 36, n, { knock: win ? 19 : 11, lift: win ? 8 : 5, poise: win ? 200 : 90, status: ST[eA] }); if (!win) { const r = n.clone().negate(); P.inv = 0; if (lose) M.abil.hit(P, eB, 30, r, { knock: 15, lift: 7, poise: 80, status: eB === 'storm' ? undefined : ST[eB] }); else { P.vel.addScaledVector(r, 9); P.vel.y += 5; P.grounded = false; } } P.inv = Math.max(P.inv, .8); if (win && !this.auto) g.ui.toast('Overpowered', 'Your will was stronger');
  }
  stop() {
    if (!this.on) return; const g = this.g, P = g.player, B = this.B; this.on = false; this.next = G.uTime.value + 13; B.clash = null; P.abil.H.stop('beam'); B.mage?.hands.stop('beam'); P.abil.busy = .35; if (B.mage) { B.mage.abil.busy = .8; B.nextT = 1.2; } this.A.end(); this.C.end(); this.star.removeFromParent(); this.star.material.dispose(); if (P.fc?.kind === 'clash') P.filmEnd(); g.ui.clash(null);
  }
}
const w4 = new THREE.Quaternion();
