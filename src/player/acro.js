// Acrobatics: whole-body moves layered over casting, so magic is danced rather than typed.
import { V, clamp, lerp, ease, TAU, smooth } from '../core/util.js';

const bell = u => Math.sin(clamp(u) * Math.PI), hump = (u, a, b, c, d) => smooth(a, b, u) * (1 - smooth(c, d, u));
const T1 = (R, k) => { R._aim('RightUpLeg', [-.16, -.10, 1], k); R._aim('LeftUpLeg', [.16, -.10, 1], k); R._aim('RightLeg', [-.05, -1, -.55], k); R._aim('LeftLeg', [.05, -1, -.55], k); R._twist('Spine', .5 * k, 0, 0); }; // tuck
const arms = (R, r, l, k) => { if (r) { R._aim('RightArm', r[0], k); R._aim('RightForeArm', r[1], k); } if (l) { R._aim('LeftArm', l[0], k); R._aim('LeftForeArm', l[1], k); } };
const legs = (R, r, l, k) => { if (r) { R._aim('RightUpLeg', r[0], k); R._aim('RightLeg', r[1], k); } if (l) { R._aim('LeftUpLeg', l[0], k); R._aim('LeftLeg', l[1], k); } };
/** dur; hop: upward speed; rot(u) -> [pitch, yaw, roll]; y(u): body drop; pose(R, u): limbs; arms: how much the hands may still aim. */
export const ACRO = {
  flip: { dur: .62, hop: 7.2, air: 1, rot: u => [TAU * ease.io(clamp(u * 1.08)), 0, 0], pose: (R, u) => T1(R, hump(u, .1, .32, .62, .9)), arms: u => 1 - hump(u, .05, .2, .75, .95) * .85 },
  back: { dur: .72, hop: 8.4, air: 1, rot: u => [-TAU * ease.io(clamp(u * 1.05)), 0, 0], pose: (R, u) => { const k = hump(u, .05, .3, .6, .92); legs(R, [[-.12, -.55, .8], [-.05, -1, -.4]], [[.12, -.75, .55], [.05, -1, -.5]], k); }, arms: u => 1 - hump(u, .1, .25, .7, .95) * .8 },
  side: { dur: .64, hop: 7, air: 1, rot: (u, s) => [0, 0, s * TAU * ease.io(clamp(u * 1.06))], pose: (R, u) => { const k = hump(u, .08, .3, .66, .92); legs(R, [[-1, -.5, .15], [-.9, -.6, 0]], [[1, -.5, -.15], [.9, -.6, 0]], k); arms(R, [[-1, .1, .2], [-1, .1, .2]], [[1, .1, .2], [1, .1, .2]], k * .8); }, arms: u => 1 - hump(u, .05, .2, .75, .95) },
  spin: { dur: .58, hop: 4.6, rot: (u, s) => [-.22 * bell(u), s * TAU * ease.io(clamp(u * 1.12)), .16 * s * bell(u)], pose: (R, u) => { const k = hump(u, .1, .28, .66, .92); legs(R, [[-1, -.02, .45], [-1, 0, .4]], [[.1, -1, .1], [.05, -1, -.12]], k); arms(R, [[-.5, .2, -.8], [-.7, .3, -.4]], [[.8, .2, .4], [.4, .3, .8]], k * .7); }, arms: u => 1 - hump(u, .05, .2, .62, .9) * .7 },
  kick: { dur: .5, hop: 0, fwd: u => .42 * bell(u), rot: u => [-.26 * bell(u), -.55 * bell(u), 0], pose: (R, u) => { const k = hump(u, .08, .26, .5, .88); legs(R, [[-.12, .16, 1], [-.05, .12, 1]], [[.1, -1, -.08], [.04, -1, -.18]], k); arms(R, [[-.8, -.3, -.5], [-.8, .2, .5]], null, k * .8); }, arms: u => 1 - hump(u, .05, .2, .6, .9) * .55 },
  jab: { dur: .48, hop: 0, fwd: u => .46 * bell(Math.min(1, u * 1.15)), rot: (u, s) => [.20 * bell(u), -.92 * s * bell(u), .06 * s * bell(u)], y: u => -.20 * bell(u), pose: (R, u, s) => { const k = Math.min(1, bell(u) * 1.25); legs(R, [[-.38, -1, s > 0 ? .62 : -.55], [-.12, -1, s > 0 ? -.18 : -.42]], [[.38, -1, s > 0 ? -.55 : .62], [.12, -1, s > 0 ? -.42 : -.18]], k); }, arms: () => 1 },
  stance: { dur: 1.7, hold: 1, hop: 0, rot: u => [.05 * hump(u, 0, .1, .85, 1), 0, 0], y: u => -.17 * hump(u, 0, .12, .85, 1), pose: (R, u) => { const k = hump(u, 0, .12, .85, 1) * .95; legs(R, [[-.62, -.82, .42], [-.08, -1, -.10]], [[.62, -.82, -.30], [.10, -1, -.20]], k); }, arms: () => 1 },
  leap: { dur: .82, hop: 9.2, rot: u => [lerp(-.35, .45, smooth(.3, .75, u)) * hump(u, .02, .2, .8, 1), 0, 0], y: u => -.38 * hump(u, .74, .84, .88, 1), pose: (R, u) => { const a = hump(u, .02, .2, .55, .74), b = hump(u, .66, .80, .88, 1); legs(R, [[-.22, -.35, .9], [-.05, -.8, -.75]], [[.2, -.9, -.35], [.05, -.65, -.85]], a); legs(R, [[-.5, -.45, .85], [-.1, -1, -.35]], [[.4, -.8, -.5], [.1, -.35, -1]], b); arms(R, [[-.35, 1, -.25], [-.1, 1, -.35]], [[.35, 1, -.25], [.1, 1, -.35]], a * .9); arms(R, [[-.2, -.9, .5], [0, -1, .3]], [[.7, .2, -.7], [.8, .3, -.4]], b); }, arms: u => 1 - hump(u, .02, .12, .9, 1) * .8 },
  roll: { dur: .56, hop: 0, low: 1, rot: u => [TAU * ease.io(clamp(u * 1.05)), 0, 0], y: u => -.52 * hump(u, 0, .2, .75, 1), pose: (R, u) => T1(R, hump(u, .02, .18, .72, .96)), arms: u => 1 - hump(u, .02, .15, .8, .96) * .9 },
  stomp: { dur: .56, hop: 0, fwd: u => .26 * bell(u), rot: u => [-.12 * hump(u, 0, .2, .35, .5) + .16 * hump(u, .45, .55, .75, 1), 0, 0], y: u => -.20 * hump(u, .42, .54, .72, 1), pose: (R, u) => { const a = hump(u, .02, .2, .34, .48), b = hump(u, .42, .54, .74, 1); legs(R, [[-.24, -.02, 1], [-.08, -1, -.1]], null, a); legs(R, [[-.66, -.8, .45], [-.05, -1, -.05]], [[.62, -.8, -.25], [.06, -1, -.16]], b); }, arms: () => 1 },
  twist: { dur: .78, hop: 7.6, air: 1, rot: (u, s) => { const k = ease.io(clamp(u * 1.05)); return [1.05 * bell(u), s * TAU * k, s * .85 * bell(u)]; }, pose: (R, u) => { const k = hump(u, .08, .3, .66, .92); legs(R, [[-.65, -.6, .5], [-.6, -.7, .2]], [[.6, -.7, -.6], [.5, -.6, -.8]], k); arms(R, [[-1, .3, -.2], [-1, .3, .1]], null, k * .6); }, arms: u => 1 - hump(u, .05, .2, .7, .92) * .65 },
  sway: { dur: .78, hop: 0, fwd: u => .22 * bell(u), rot: (u, s) => [.14 * bell(u), .85 * s * Math.sin(u * TAU), .22 * s * Math.sin(u * TAU)], y: u => -.20 * bell(u), pose: (R, u, s) => { const k = bell(u) * .85; legs(R, [[-.5, -.9, .35 * s], [-.1, -1, -.2]], [[.5, -.9, -.35 * s], [.1, -1, -.2]], k); }, arms: () => 1 },
  rise: { dur: 1.5, hop: 5.6, float: 1, rot: u => [-.22 * hump(u, .05, .3, .8, 1), 0, 0], pose: (R, u) => { const k = hump(u, .03, .2, .85, 1); legs(R, [[-.10, -1, .18], [-.02, -1, -.35]], [[.14, -.75, .6], [.04, -1, -.55]], k); }, arms: () => 1 },
};
const SEQ = { fireball: ['jab', 'kick', 'spin', 'jab', 'twist'], rock: ['jab', 'stomp', 'spin'], water: ['sway', 'jab', 'spin'], bolt: ['jab', 'sway', 'spin'], gust: ['spin', 'jab', 'kick'], blade: ['spin', 'jab', 'twist'], flameWave: ['twist'], fireBlast: ['leap'], meteor: ['back'], wall: ['stomp'], spikes: ['leap'], quake: ['leap'], armor: ['sway'], whip: ['twist'], freeze: ['spin'], wave: ['rise'], tornado: ['twist'], tempest: ['rise'], convergence: ['rise'], lightning: ['stance'], inferno: ['stance'], healing: ['sway'], metal: ['jab'], spears: ['rise'], sphere: ['back'], chain: ['twist'], thunder: ['rise'], surge: ['rise'], beam: ['stance'], blood: ['stance'], grip: ['stance'], stasis: ['stance'] };
export const acroFor = (id, n, c = 0) => { const s = SEQ[id]; if (!s) return null; if (c > .75) return { fireball: 'twist', rock: 'leap', water: 'back', bolt: 'back' }[id] || s[0]; return s[n % s.length]; };
/** Runs on a Hero body. */
export class Acro {
  constructor() { this.a = null; this.t = 0; this.s = 1; this.k = 0; }
  play(name, s = Math.random() < .5 ? 1 : -1) { const a = ACRO[name]; if (!a) return; this.a = a; this.name = name; this.t = 0; this.s = s; }
  get on() { return !!this.a; }
  get u() { return this.a ? clamp(this.t / this.a.dur) : 0; }
  get arms() { return this.a ? this.a.arms(this.u) : 1; }
  update(dt, holding) { if (!this.a) return; if (this.a.hold && holding && this.t > this.a.dur * .4) this.t = Math.min(this.t + dt, this.a.dur * .5); else this.t += dt; if (this.t >= this.a.dur) this.a = null; }
  /** Adds to the root rotation; returns the vertical offset of the body. */
  root(r) { if (!this.a) return 0; const [p, y, q] = this.a.rot(this.u, this.s); r.x += p; r.y += y; r.z += q; return this.a.y ? this.a.y(this.u) : 0; }
  get fwd() { return this.a?.fwd ? this.a.fwd(this.u) : 0; }
  pose(R) { if (this.a) this.a.pose(R, this.u, this.s); }
}
