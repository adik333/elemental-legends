// When nothing happens for a while the hero plays with the element in an open palm: a flame, a ring of water, pebbles, a whirl or a spark.
import { PAL, T } from '../fx/fx.js';
import { Trail } from './spells.js';
import { V, rand, clamp, damp, TAU } from '../core/util.js';

const KIT = { fire: ['flame', .040, 1], water: ['waterTube', .036, 2], air: ['breeze', .026, 3], storm: ['volt', .014, 2] };
export class Idle {
  constructor(body) { this.b = body; this.q = 0; this.w = 0; this.t = 0; this.on = null; }
  /** ok: standing still, hands free, nobody around. Returns how far the arm is raised. */
  update(dt, P, ok) {
    this.q = ok ? this.q + dt : 0; if (this.q > 11.5) this.q = -3; const go = ok && this.q > 5; this.w = damp(this.w, go ? 1 : 0, go ? 4 : 9, dt); if (go && !this.on && this.w > .5) this._start(P); if (this.on && (!go || this.on.el !== P.el)) this._stop(); this.t += dt; return this.w;
  }
  pose(R) {
    const k = this.w, s = Math.sin(this.t * 1.7) * .03; R._aim('RightArm', [-.42, -.82, .40], k); R._aim('RightForeArm', [-.22, .30 + s, 1], k); R._twist('RightForeArm', 0, -1.25 * k, 0); R._aim('RightHand', [-.08, .05 + s, 1], k * .8); R._twist('RightHand', 0, -.9 * k, 0); R._twist('Head', .16 * k, -.20 * k, 0);
  }
  _start(P) {
    const A = P.abil, S = A.S, el = P.el, kit = KIT[el]; this.on = { el, t: 0, c: V(), tr: kit ? Array.from({ length: kit[2] }, () => new Trail(S, S.M[kit[0]], kit[1], 20, el === 'air' ? .42 : .30)) : [], rocks: el === 'earth' ? [0, 1, 2, 3].map(i => { const m = S.mesh(S.geo.rocks[i % 5], S.M.rock); m.scale.setScalar(.034 + i * .006); return m; }) : [] };
  }
  _stop() { const o = this.on; this.on = null; o.tr.forEach(t => t.end(2)); o.rocks.forEach(m => m.removeFromParent()); }
  /** After the pose, when the palm is where it will be drawn. */
  draw(dt, P) {
    const o = this.on; if (!o) return; const F = P.g.fx, c = o.c, a = this._a ||= V(); o.t += dt; P.abil.H.palmWorld('r', c); c.y += .15; const k = clamp(o.t * 2.5) * this.w, t = o.t;
    o.tr.forEach((q, i) => {
      if (o.el === 'water') { const s = t * 5.2 + i * Math.PI, tl = i ? .7 : -.5; a.set(Math.cos(s) * .15, Math.sin(s) * .15 * tl, Math.sin(s) * .13); }
      else if (o.el === 'air') { const s = t * (9 - i) + i * 2.1, r = .06 + i * .06; a.set(Math.cos(s) * r, -.08 + i * .10, Math.sin(s) * r); }
      else if (o.el === 'storm') { const s = t * 7 + i * Math.PI; a.set(Math.cos(s) * .10 + rand(-.05, .05), rand(-.06, .09), Math.sin(s) * .10 + rand(-.05, .05)); }
      else { const s = t * 6; a.set(Math.cos(s) * .11, Math.sin(t * 3.1) * .04, Math.sin(s) * .11); }
      q.k = k; q.push(a.multiplyScalar(k).add(c), dt);
    });
    o.rocks.forEach((m, i) => { const s = t * 2.6 + i / 4 * TAU; m.position.set(c.x + Math.cos(s) * .13 * k, c.y + Math.sin(t * 3 + i * 1.7) * .035, c.z + Math.sin(s) * .13 * k); m.rotation.set(t * 2 + i, t * 1.4, 0); });
    if (o.el === 'fire' && Math.random() < dt * 46) F.p.emit(c.x + rand(-.03, .03), c.y - .07, c.z + rand(-.03, .03), rand(-.1, .1), rand(.5, .9), rand(-.1, .1), rand(.22, .36), .16, .05, T.LICK, PAL.fire.hot, PAL.fire.mid0, -1, 1.2, .2);
    if (o.el === 'storm' && Math.random() < dt * 9) F.sparks(c, 2, 1.6, [3, 3.4, 9, 1], .03, .4, .35, 6);
  }
}
