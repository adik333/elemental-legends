// The dance around a spell: water winds about the body, wind draws rings, sparks and pebbles answer, and every hand leaves a stroke of its element in the air.
import * as THREE from 'three';
import { PAL, T } from '../fx/fx.js';
import { Trail } from './spells.js';
import { Tube } from '../fx/ink.js';
import { wind, GALE } from '../fx/wind.js';
import { V, rand, clamp, lerp, ease, TAU, HUE } from '../core/util.js';

const UP = V(0, 1, 0);
const EL = { metal: 'earth', ice: 'water', blood: 'water' };
/** how big the dance is: 1 quick strike, 2 strong art, 3 great art */
const SIZE = { water: 1, whip: 2, freeze: 2, wave: 3, healing: 2, shield: 2, fireball: 1, beam: 1, flameWave: 2, fireBlast: 3, inferno: 3, meteor: 2, lightning: 1, rock: 1, wall: 2, spikes: 2, quake: 3, armor: 2, metal: 1, spears: 2, gust: 1, blade: 1, tornado: 3, sphere: 2, tempest: 3, grip: 1, bolt: 1, chain: 1, thunder: 2, surge: 2, stasis: 1, absorb: 1 };

export const FLOURISH = {
  flourish(id, c = 0) {
    const n = SIZE[id]; if (!n) return; const g = this.g, p = this.p, S = this.S, F = g.fx, el = p.el, body = p.body?.vis === 2; if (g.camera.position.distanceTo(p.pos) > 45 || g.arena && !this.local && F.k < .9) return; const z = this.z(el) ** .5, big = n + (c > .75 ? 1 : 0);
    if (body && !p.swim) this._strokes(el, .30 + n * .10, big, id);
    if (el === 'water') { const m = body ? big : 1; for (let i = 0; i < Math.min(3, m); i++) this._sash(i, m, body, z); if (body && n > 1) { F.splash(p.pos, 14 * n, .8 + n * .15); F.ring(p.pos.clone().add(V(0, .12, 0)), 1.4 + n * .7, 0x9fe4ff, .5, .14); } }
    else if (!body) return;
    else if (el === 'air') this._gale(big, z);
    else if (el === 'fire') { if (n > 1) { this._gale(big, z, HUE.on ? GALE.blue : GALE.fire); for (let i = 0; i < 9 * n * F.k; i++) { const a = rand(TAU), r = rand(.5, 1.1); F.p.emit(p.pos.x + Math.cos(a) * r, p.pos.y + .1, p.pos.z + Math.sin(a) * r, Math.cos(a) * 2.4 - Math.sin(a) * 3, rand(1.5, 4), Math.sin(a) * 2.4 + Math.cos(a) * 3, rand(.3, .6), .35, .9, T.LICK, PAL.fire.hot, PAL.fire.mid0, -1, 1.5, 1); } } }
    else if (el === 'earth') this._pebbles(n);
  },
  /** Strokes drawn by the hands. */
  _strokes(el, T0, n, id) {
    const S = this.S, M = S.M, mat = el === 'water' ? M.waterTube : el === 'fire' ? M.flame : el === 'air' ? M.breeze : el === 'storm' ? M.volt : null; if (!mat) return; const r = el === 'water' ? .075 : el === 'fire' ? .13 : el === 'air' ? .12 : .035, key = {}; this.strokeKey = key;
    for (const s of ['r', 'l']) { const t = new Trail(S, mat, r * (1 + n * .16), 18, .20 + n * .03), a = V(); S.add((dt, e) => { if (this.strokeKey !== key && e.t > .12 || this.p.dead) return false; this.H.palmWorld(s, a); t.push(a, dt); const q = t.h[t.h.length - 1].p.distanceTo(a); t.k = Math.min(1, e.t * 9) * clamp((T0 - e.t) * 7) * clamp((q - .12) * 2.4); return e.t < T0; }, { end: () => t.end(-6) }); }
  },
  /** A stream climbs from the ground, winds about the body and flies into the hand. */
  _sash(i, n, body, z) {
    const S = this.S, p = this.p, t = new Tube(S, i % 2 ? S.M.foam : S.M.waterTube, 30, 8), D = .46 + n * .07, h = V(), a0 = p.yaw + Math.PI * .5 + i * TAU / Math.max(1, n), turns = 1.1 + n * .22, R = (body ? 1.05 + n * .12 : .8) * z;
    S.add((dt, e) => { if (p.dead) return false; const u = e.t / D, head = ease.out(clamp(u * 1.7)), tail = ease.in(clamp((u - .32) / .68)); this.H.palmWorld(i % 2 ? 'l' : 'r', h); const lo = body ? 0 : .55; t.set((s, o) => { const q = lo + lerp(tail, head, s) * (1 - lo), a = a0 + q * turns * TAU, k = q * q * (3 - 2 * q), r = R * (1 - k ** 3) * (.75 + .35 * Math.sin(q * 3.1)); o.set(p.pos.x + Math.cos(a) * r, p.pos.y + lerp(.08, 1.35, k), p.pos.z + Math.sin(a) * r); o.lerp(h, k ** 5); }, s => (.055 + .075 * Math.sin(s * Math.PI)) * z * (i % 2 ? .45 : 1) * Math.sin(clamp(s * .98 + .01) * Math.PI) ** .5 * clamp((1 - u) * 4) + .001);
      if (Math.random() < dt * 40) { const P = t.g.attributes.position, k = (Math.random() * t.n | 0) * (t.s + 1); this.g.fx.p.emit(P.getX(k), P.getY(k), P.getZ(k), rand(-1, 1), rand(0, 2), rand(-1, 1), rand(.3, .6), .06, .03, T.DROP, [.8, .95, 1.05, 1], [.6, .85, .95, .6], 9, 0, 0, 0, .1); } return u < 1; }, { end: () => t.dispose() });
  },
  /** Rings of brush strokes that whirl about the caster. */
  _gale(n, z, c = null) {
    const S = this.S, p = this.p, k = c || GALE.white, W = [wind(S, 'ring', { n: 7 + n * 3, R: 1.5 + n * .55, H: .5, W: .13 + n * .03, span: 2, spin: 11, p: .5, a: 0, c: k.c, e: k.e }), n > 1 ? wind(S, 'funnel', { n: 9 + n * 4, R: .95 + n * .35, H: 2.2 + n * .5, W: .12 + n * .03, span: 3, spin: 12, a: 0, c: k.c, e: k.e }) : null], D = .42 + n * .12;
    S.add((dt, e) => { const u = e.t / D; if (p.dead) return false; W.forEach((w, i) => { if (!w) return; w.m.position.set(p.pos.x, p.pos.y + (i ? 0 : .35 + u * .7), p.pos.z); w.u.uA.value = Math.min(1, u * 7) * (1 - u) ** .7; if (!i) w.u.uP.value = .45 + .55 * ease.out(u); w.set(dt); }); return u < 1; }, { end: () => W.forEach(w => w?.end()) });
    if (!c) this.g.fx.dust(p.pos, 5 + n * 3, .8, 4 + n, .7);
  },
  /** The ground answers a stamp: chips leap up around the feet and hang for a breath. */
  _pebbles(n) {
    const S = this.S, p = this.p, g = this.g, F = g.fx, L = g.level, o = p.pos.clone(), N = 5 + n * 4, gy = L.ground(o.x, o.z, o.y + .5, .5).h; if (o.y - gy > 1.2) return; F.dust(o, 5 + n * 4, .7 + n * .2, 3 + n, .6); F.ring(o.clone().add(V(0, .1, 0)), 1.5 + n * .8, 0xffd890, .45, .12); if (n > 1) L.terrain.paint(o.x, o.z, 1.2 + n * .5, 2, .8);
    const list = Array.from({ length: N }, (_, i) => { const a = i / N * TAU + rand(.4), r = rand(.8, 1.3 + n * .4), x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, m = S.mesh(S.geo.rocks[i % 5], S.M.rock), s = rand(.05, .10 + n * .03); m.scale.setScalar(s); return { m, x, z, y: L.ground(x, z, o.y + 1, 1).h, h: rand(.5, 1.1 + n * .3), t: rand(.08), w: rand(-6, 6) }; }), D = .55 + n * .10;
    S.add((dt, e) => { for (const q of list) { const u = clamp((e.t - q.t) / D); q.m.position.set(q.x, q.y - .05 + q.h * (1 - (2 * u - 1) ** 4) * (u < .5 ? 1 : 1 - (u - .5) * .3), q.z); if (u >= 1) q.m.position.y = q.y - .1; q.m.rotation.x += q.w * dt; q.m.rotation.y += q.w * .7 * dt; } return e.t < D + .1; }, { end: () => list.forEach(q => q.m.removeFromParent()) });
  },
};
