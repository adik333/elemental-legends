// Unison: the hero rises in a ball of wind, the eyes light up, and fire, water, stone and air circle round the body like the rings of a gyroscope.
import * as THREE from 'three';
import { PAL, T } from '../fx/fx.js';
import { Trail } from './spells.js';
import { Tube } from '../fx/ink.js';
import { wind } from '../fx/wind.js';
import { V, rand, clamp, lerp, ease, TAU, damp, smooth } from '../core/util.js';

const UP = V(0, 1, 0), LIGHT = new THREE.Color(.62, .95, 1);
/** Overdrive in seconds after the cataclysm. */
export const UNISON_T = 10;
const RINGS = [
  { el: 'fire', R: 1.62, r: .135, tilt: .62, ph: 0, w: 3.6, arc: .80 },
  { el: 'water', R: 1.86, r: .115, tilt: -.58, ph: .9, w: -3.0, arc: .84 },
  { el: 'air', R: 2.08, r: .15, tilt: 1.30, ph: 2.1, w: 4.4, arc: .72 },
];

export const UNISON = {
  convergence() {
    const g = this.g, F = g.fx, p = this.p, slow = this.local && !g.arena; this.H.play('ultimate'); this.busy = 2.3; p.inv = 2.6; this.snd('ultimate'); if (slow) { g.timeScale = .45; p.film('uni', 1.5); } this._unison(1.5 + UNISON_T);
    const at = () => { const t = this.aim(60).p.clone(); t.y = g.level.ground(t.x, t.z, t.y + 1, 3).h; return t; };
    this.after(1.24, () => { if (!p.dead) this._braid(at()); });
    this.after(1.52, () => {
      if (slow) g.timeScale = 1; const t = at(); this._pillar(t); g.cataclysm(t, 22, p.powK ? 160 * p.powK : 420 * (1 + .085 * (this.pr.level - 1)) * (1 + (this.pr.v('fire') + this.pr.v('water') + this.pr.v('earth') + this.pr.v('air')) / 4), p); if (this.local) { g.impT = -9; g.impact(t, 1.5, 'storm'); }
      p.overdrive = g.arena ? 8 : UNISON_T; if (this.local) g.ui.hint('Overdrive: all power surging');
    });
  },
  /** Four elements twist into one rope and fly at the target. */
  _braid(to) {
    const S = this.S, p = this.p, M = S.M, a = V(p.pos.x, p.pos.y + 1.2 + (p.rise || 0), p.pos.z), d = V().subVectors(to, a), L = d.length(), x = V(), y = V(); d.normalize(); x.crossVectors(d, Math.abs(d.y) > .95 ? V(1, 0, 0) : UP).normalize(); y.crossVectors(x, d);
    [M.flame, M.waterTube, M.breeze, M.volt].forEach((m, i) => { const t = new Trail(S, m, i === 3 ? .12 : .34, 22, .22), q = V(); S.add((dt, e) => { const u = clamp(e.t / .28), an = i * TAU / 4 + u * 11, r = 1.5 * Math.sin(Math.PI * u) ** .6 + .05; q.copy(a).addScaledVector(d, L * u).addScaledVector(x, Math.cos(an) * r).addScaledVector(y, Math.sin(an) * r); q.y += Math.sin(Math.PI * u) * L * .06; t.push(q, dt); return u < 1; }, { end: () => t.end(-6) }); });
  },
  /** Where it lands a column rises: flame in the heart, water and wind wound about it, boulders thrown up. */
  _pillar(o) {
    const S = this.S, g = this.g, M = S.M, k = `uni${++S.uid || (S.uid = 1)}`, D = 1.5, H = 26, tubes = [M.waterTube, M.waterTube, M.breeze, M.breeze].map(m => new Tube(S, m, 40, 8));
    const rocks = Array.from({ length: 12 }, (_, i) => { const m = S.mesh(S.geo.rocks[i % 5], M.rock); m.scale.setScalar(rand(.35, 1.1)); return { m, a: i / 12 * TAU, r: rand(3.2, 6), h: rand(5, 14), w: rand(-4, 4), t: rand(.1) }; });
    S.add((dt, e) => {
      const u = e.t / D, k1 = Math.min(1, e.t * 7) * Math.min(1, (1 - u) * 3); if (e.t < D * .72) g.fx.vol.feed(k, V(o.x, o.y - .4, o.z), UP, { len: H, r0: 1.1, r1: 2.0, speed: 60, i: 6, k: 1 });
      tubes.forEach((t, i) => { const top = ease.out(clamp(e.t * 2.6 - (i >> 1) * .12)), lo = ease.in(clamp((u - .45) / .55)); t.set((s, q) => { const v = lerp(lo, top, s), an = i * Math.PI + (i > 1 ? 1.5 : 0) + v * 9 + e.t * 9, r = (i > 1 ? 3.9 : 2.6) * (.75 + v * .6); q.set(o.x + Math.cos(an) * r, o.y + v * H * .92, o.z + Math.sin(an) * r); }, s => (i > 1 ? .55 : .5) * Math.sin(clamp(s * .96 + .02) * Math.PI) ** .5 * k1 + .002); });
      for (const q of rocks) { const v = clamp((e.t - q.t) / (D - .1)), an = q.a + e.t * 2.4; q.m.position.set(o.x + Math.cos(an) * q.r * (.7 + v * .6), o.y - .5 + q.h * 4 * v * (1 - v), o.z + Math.sin(an) * q.r * (.7 + v * .6)); q.m.rotation.x += q.w * dt; q.m.rotation.y += q.w * .6 * dt; } return e.t < D;
    }, { end: () => { tubes.forEach(t => t.dispose()); rocks.forEach(q => { g.fx.dust(q.m.position, 2, .8, 2); q.m.removeFromParent(); }); } });
  },
  _unison(T0) {
    const S = this.S, g = this.g, p = this.p, F = g.fx, M = S.M, body = p.body; this.uni?.(); let off = false; this.uni = () => { off = true; };
    const mats = { fire: M.flame, water: M.waterTube, air: M.breeze }, rings = RINGS.map(r => ({ ...r, t: new Tube(S, mats[r.el], 44, 9), a: rand(TAU) })), ball = wind(S, 'ball', { n: 34, R: 2.3, W: .055, span: 1.7, spin: 5.5, a: 0 }), foot = wind(S, 'ring', { n: 12, R: 1.7, H: .5, W: .16, span: 2.4, spin: 9, p: .5, a: 0 });
    const rocks = Array.from({ length: 9 }, (_, i) => { const m = S.mesh(S.geo.rocks[i % 5], M.rock); return { m, s: rand(.13, .27), a: i / 9 * TAU, y: rand(-.16, .16), w: rand(-3, 3), r: rand(.94, 1.1) }; }), c = V(), n = V(), x = V(), y = V(), q = V(); /* nothing may cross the lens */ const clear = o => this.local ? smooth(.75, 1.9, o.distanceTo(g.camera.position)) : 1; let k = 0, out = 0, fly = p.flying ? 1 : 0, tk = 2.4, turn = 0, tight = 1;
    S.add((dt, e) => {
      if (p.dead) off = true; if (e.t > T0) off = true; if (off) { out += dt * 2.6; if (out >= 1) return false; } k = ease.out(clamp((e.t - .15) / .9)) * (1 - out * out); fly = damp(fly, p.flying || p.swim ? 1 : 0, 5, dt); p.rise = 1.05 * k * (1 - fly); p.awake = clamp((e.t - .52) * 5) * (1 - out); p.castGlow = Math.max(p.castGlow || 0, .22 * k);
      const third = !this.local || p.third > .5, film = this.local && p.fc?.k > .4, small = tight = damp(tight, !third ? .8 : film || !this.local ? 1 : .74, 5, dt); c.set(p.pos.x, (p.sy && p.grounded ? p.sy : p.pos.y) + .98 + p.rise - (third ? 0 : .85), p.pos.z); if (body?.vis === 2 && fly > .5) c.copy(body.root.position).addScaledVector(q.set(0, .98, 0).applyQuaternion(body.root.quaternion), 1);
      for (const r of rings) { r.a += r.w * dt * (1 + .8 * (1 - Math.min(1, e.t / 1.5))); const ti = r.tilt * (third ? 1 : .12), ph = r.ph + e.t * .55; n.set(Math.sin(ti) * Math.cos(ph), Math.cos(ti), Math.sin(ti) * Math.sin(ph)); x.crossVectors(n, Math.abs(n.x) > .9 ? UP : V(1, 0, 0)).normalize(); y.crossVectors(n, x); const R = r.R * small * lerp(.25, 1, k) * (1 + .05 * Math.sin(e.t * 5 + r.ph)), s = Math.sign(r.w); const at = (u, o) => { const a = r.a - u * TAU * r.arc * s; return o.copy(c).addScaledVector(x, Math.cos(a) * R).addScaledVector(y, Math.sin(a) * R); }; r.t.set(at, u => clear(at(u, q)) * r.r * k * (u < .08 ? .35 + u * 8 : 1 - (u - .08) * .75) * (1 + .14 * Math.sin(u * 40 - e.t * 26)) + .001); }
      for (const o of rocks) { const a = o.a + e.t * 1.7, R = 1.42 * o.r * small * lerp(.3, 1, k); o.m.position.set(c.x + Math.cos(a) * R, c.y - .55 + o.y + Math.sin(e.t * 2.2 + o.a) * .10, c.z + Math.sin(a) * R); o.m.scale.setScalar(o.s * k * clear(o.m.position) + .001); o.m.rotation.x += o.w * dt; o.m.rotation.y += o.w * .7 * dt; }
      ball.m.position.copy(c); ball.m.visible = third; ball.u.uA.value = (film ? .34 : this.local ? .26 : .5) * k; ball.u.uR.value = 2.3 * small * lerp(.4, 1, k); ball.set(dt); foot.m.position.set(p.pos.x, p.pos.y + .1, p.pos.z); foot.u.uA.value = .7 * k * (1 - fly); foot.set(dt);
      F.light(c, LIGHT, .55 * k, 9); if (Math.random() < dt * 9 * (1 - fly)) F.dust(p.pos, 1, .7, 4, .6); if (Math.random() < dt * 5 * k && F.k > .5) { const a = rand(TAU), b = a + rand(1, 2.5), R = 2.1; F.lightning(V(c.x + Math.cos(a) * R, c.y + rand(-.8, .8), c.z + Math.sin(a) * R), V(c.x + Math.cos(b) * R, c.y + rand(-.8, .8), c.z + Math.sin(b) * R), 0xa8c4ff, .05, .10); }
      if (this.local && !g.arena && !g.cine.active && e.t > 1.6 && !off && (tk -= dt) < 0) { tk = .8; if (!this._lash(turn, c)) tk = .25; else turn++; } return true;
    }, { end: () => { rings.forEach(r => r.t.dispose()); rocks.forEach(o => { F.debris(o.m.position, 2, 2, .08, 3); o.m.removeFromParent(); }); ball.end(); foot.end(); p.rise = 0; p.awake = 0; F.shock(c.clone(), 6, 1.6, .4); if (!p.dead && p.grounded) F.dust(p.pos, 10, .9, 5); if (this.local) this.snd('gust', null, .8); } });
  },
  /** While it lasts the elements strike by themselves, one after another. */
  _lash(i, c) {
    const g = this.g, S = this.S, F = g.fx, M = S.M, el = ['fire', 'water', 'earth', 'air', 'storm'][i % 5]; let T0 = null, best = 26; for (const e of g.foes(this.p)) if (!e.dead && e.state !== 'idle') { const d = e.center(V()).distanceTo(c); if (d < best) { best = d; T0 = e; } } if (!T0) return false;
    const a = c.clone().add(V(rand(-1, 1), 1.2, rand(-1, 1))), land = () => { const q = T0.center(V()); if (!T0.dead) this.hit(T0, el, 15, V().subVectors(q, c).setY(0).normalize(), { knock: 5, lift: 1.5, poise: 22, status: el === 'fire' ? 'burn' : el === 'water' ? 'wet' : null }); F.explosion(q, .6, el); };
    if (el === 'storm') { F.lightning(a, T0.center(V()), 0xa8c4ff, .10); this.snd('zap', null, .7); land(); return true; } const m = el === 'earth' ? S.mesh(S.geo.rocks[i % 5], M.rock) : null, t = m ? null : new Trail(S, { fire: M.flame, water: M.waterTube, air: M.breeze }[el], .2, 16, .2), q = V(), b = V(); m?.scale.setScalar(.34); this.snd({ fire: 'fireball', water: 'waterblast', earth: 'rockthrow', air: 'gust' }[el], null, .3);
    S.add((dt, e) => { const u = clamp(e.t / Math.max(.2, best / 42)); T0.center(b); q.lerpVectors(a, b, u); q.y += Math.sin(u * Math.PI) * best * .12; if (m) { m.position.copy(q); m.rotation.x += dt * 9; } else t.push(q, dt); if (u >= 1) { land(); return false; } }, { end: () => { m?.removeFromParent(); t?.end(-6); } }); return true;
  },
};
