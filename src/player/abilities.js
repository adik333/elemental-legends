// Every castable ability: input, cost, cooldown, first-person animation, effect, sound and damage.
import * as THREE from 'three';
import { ABILITIES, ELEMENTS } from '../game/progression.js';
import { needOf } from '../net/build.js';
import { PAL, T } from '../fx/fx.js';
import { G } from '../core/shaderlib.js';
import { waterMat, angle } from './spells.js';
import { Tube } from '../fx/ink.js';
import { ARTS } from './arts.js';
import { FLOURISH } from './flourish.js';
import { TERRA } from './terra.js';
import { UNISON } from './unison.js';
import { LEAD } from './style.js';
import { V, rand, clamp, lerp, ease, TAU, damp, HUE } from '../core/util.js';

const tq = V();
export const BAL = { fire: 1, water: 1.05, ice: 1.05, earth: 1.25, metal: 1.2, air: 1.35, storm: 1 };
const CLIP = { fireball: 'fireballCharge', rock: 'rockCharge', water: 'waterCharge', beam: 'beam', shield: 'shield', lightning: 'lightningCharge', bolt: 'boltCharge', blood: 'blood', grip: 'grip', stasis: 'grip', absorb: 'shield' };
/** Works for any caster: the player, a rival master, a bot or the image of a friend far away. */
export class Abilities {
  constructor(game, caster) { this.g = game; this.p = caster; this.cd = {}; this.busy = 0; this.charge = 0; this.hold = null; this.bladeN = 0; this.src = null; this.chk = 0; this.fail = {}; this.why = {}; this.seq = {}; this.want = false; }
  reset() { this.cd = {}; this.busy = 0; this.cancel(); }
  get S() { return this.g.spells; } get H() { return this.p.hands; } get pr() { return this.p.prog; }
  get local() { return this.p === this.g.player; }
  get third() { return this.local ? this.p.third > .5 : true; }
  thirdOf(q) { return q !== this.g.player || q.third > .5; }
  /** Size and reach granted by comet, full moon or storm. */
  z(el) { return this.g.celest ? this.g.celest.size(el, this.p) : 1; }
  pow(el) { const base = this.p.powK ?? (1 + .085 * (this.pr.level - 1)) * (1 + this.pr.v(el)); return base * (BAL[el] || 1) * this._pve(el) * (el === 'fire' && this.local && !this.g.arena && this.pr.blue ? 1.2 : 1) * (this.g.celest ? this.g.celest.power(el, this.p) : 1) * (this.p.overdrive > 0 ? 1.25 : 1); }
  hit(e, el, dmg, dir, o = {}) { if (this.p.ghost) return 0; const r = e.damage({ dmg: dmg * this.pow(el) * rand(.92, 1.08), el, dir: dir?.clone?.() || V(), player: this.local, by: this.p, ...o, ...(el === 'storm' && o.stunT && this.pr.v('heart') ? { stunT: o.stunT * 1.5 } : null) }); if (el === 'water' && this.pr.v('leech') && r) this.p.heal(r * this.pr.v('leech')); return r; }
  boom(c, R, o, skip) { return this.g.aoe(c, R, { by: this.p, player: this.local, ...o }, skip); }
  after(t, fn) { return this.S.add((dt, e) => { if (e.t >= t) { fn(); return false; } }); }
  snd(name, pos, v) { this.g.audio.play(name, pos || (this.local ? null : this.p.pos), v); }
  loop(k, type, v = 0) { if (this.local) this.g.audio.loop(k, type, v); }
  shake(k) { this.local ? this.g.shake(k) : this.g.shakeAt(this.p.pos, k, 26); }
  hostile(q) { return q.by ? q.by.team !== (this.p.team ?? 0) : !!q.foe && !this.p.team; }
  /** Every element is always at hand; only story seals can silence one. */
  sense(dt) {
    this.chk -= dt; if (this.chk > 0) return; this.chk = .15; const p = this.p; if (!this.local) { p.avail ||= {}; return; } this.src = this.g.level.findWater(p.pos, 16); const seal = this.g.sealed, was = p.avail; this.why = {}; p.avail = {}; for (const k of ELEMENTS) p.avail[k] = true; if (seal) for (const k of seal) { p.avail[k] = false; this.why[k] = 'This power still sleeps'; } if (!this.pr.has('bolt') && p.avail.storm) { p.avail.storm = false; this.why.storm = 'Lightning awakens at level 8'; } if (!was || ELEMENTS.some(k => was[k] !== p.avail[k])) this.g.ui.availability(p.avail, this.why);
  }
  ready(id) { return this.pr.has(id) && !(this.cd[id] > 0); }
  deny(msg, k) { if (!this.local || (this.fail[k] || 0) > G.uTime.value) return; this.fail[k] = G.uTime.value + 1.1; this.g.ui.hint(msg); this.g.audio.play('deny'); }
  can(id, quiet) {
    const a = ABILITIES[id]; if (!this.pr.has(id)) { quiet || this.deny(`${a.name} unlocks at level ${this.g.arena?.war ? needOf(id) : a.lvl}`, id); return false; } if (this.p.avail?.[a.el] === false) { quiet || this.deny(this.why[a.el], a.el); return false; }
    if (this.cd[id] > 0) { return false; } if (this.p.en < a.cost * (a.hold ? .25 : 1)) { quiet || this.deny('Not enough energy', 'en'); return false; } return true;
  }
  spend(id, k = 1) { const a = ABILITIES[id]; this.p.en -= a.cost * k * (this.g.celest?.cheap(a.el, this.p) ?? 1); this.p.enWait = .55; this.cd[id] = a.cd * (id === 'dash' ? 1 - this.pr.v('dashCd') : 1) * (this.g.arena ? .8 : 1); if (this.local) this.g.stats.casts++; }
  cancel() { if (this.hold) { const id = this.hold; this.H.stop(this.holdClip); this.p.body?.relax?.(); this.hold = null; this['end_' + id]?.(); this.p.onCast?.(id, this.charge, 2); } this.held?.removeFromParent(); this.held = null; if (this.globe) this.globe.visible = false; if (this.vshell) this.vshell.visible = false; this.p.shieldUp = false; if (this.shieldM) this.shieldM.visible = false; this.charge = 0; for (const k of ['beam', 'shield', 'charge', 'grip']) this.loop(k, null, 0); }
  select(el) { if (this.p.el === el) return; if (this.local && this.g.arena && !this.g.arena.mayUse(el)) return; if (this.p.avail?.[el] === false) return this.deny(this.why[el] || 'This power still sleeps', el); this.cancel(); this.p.el = el; this.H.setElement(el); if (this.local) { this.g.audio.play('select_' + el); this.g.ui.element(el); } this.p.castGlow = 1; }
  tickCd(dt) { const r = dt * (1 + this.pr.v('cdr')) * (this.p.overdrive > 0 ? 2 : 1) * (this.p.surgeT > 0 ? 1.7 : 1); for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] -= r; if (this.wallCd > 0) this.wallCd -= r; this.busy -= dt; this.p.castGlow = damp(this.p.castGlow, this.hold ? .5 + this.charge * .8 : 0, 5, dt); this._surge(dt); }
  /** Does this caster's fire burn blue? Masters of fire only; the owner may keep it orange. */
  get blue() { const p = this.p; if (p.blue !== undefined) return p.blue; if (this.local && !this.g.arena) { const f = this.g.settings.flame; if (f === 'blue') return true; if (f === 'orange') return false; } return !!this.pr.blue; }
  /** The player's own hands. */
  update(dt) {
    const p = this.p, I = this.g.input; this.sense(dt); this.tickCd(dt); if (p.dead || p.locked) { if (this.hold) this.cancel(); return; } if (p.mount) return p.mount.arts(dt);
    const EL = this.g.arena ? ELEMENTS.filter(e => this.g.arena.mayUse(e)) : ELEMENTS.filter(e => p.avail[e] !== false || e !== 'storm'); ELEMENTS.forEach((e, i) => I.hit('el' + (i + 1)) && this.select(e)); if (I.wheel && EL.length > 1) this.select(EL[(EL.indexOf(p.el) + (I.wheel > 0 ? 1 : EL.length - 1)) % EL.length]);
    if (I.hit('dash') && this.pr.has('dash')) this.try('dash'); if (I.hit('ult')) this.try('convergence');
    if (this.hold) return this._holding(dt, I.is(ABILITIES[this.hold].slot));
    for (const id in ABILITIES) { const a = ABILITIES[id]; if (a.el !== p.el || ['jump', 'fly', 'ult'].includes(a.slot)) continue; const auto = a.slot === 'Mouse0' || id === 'blade'; if (I.hit(a.slot) || ((a.hold || auto) && I.is(a.slot) && this.busy <= 0 && !(this.cd[id] > 0))) { if (this.try(id, !I.hit(a.slot))) break; } }
  }
  /** Rivals and bots: press with try(), keep `want` true to go on holding. */
  drive(dt) { HUE.on = this.blue ? 1 : 0; this._drive(dt); HUE.on = 0; }
  _drive(dt) { this.sense(dt); this.tickCd(dt); const p = this.p; if (p.dead || p.locked) { if (this.hold) this.cancel(); return; } if (this.hold) this._holding(dt, this.want); }
  try(id, quiet) { const h = HUE.on; HUE.on = this.blue ? 1 : 0; const r = this._try(id, quiet); HUE.on = h; return r; }
  _try(id, quiet) {
    if (this.busy > 0 && !['dash', 'convergence', 'flash'].includes(id)) return false; if (this.g.arena && this.g.arena.frozen) return false; if (!this.can(id, quiet)) return false; const a = ABILITIES[id]; if (this.local) this.g.mission?.onCast?.(id, a.el);
    if (this.hold) this.cancel(); if (a.charge || a.hold) { this.hold = id; this.charge = 0; this.ht = 0; this.holdClip = CLIP[id]; this.H.play(this.holdClip); this['start_' + id]?.(); if (a.hold) this._acro(id); else this.p.body?.wind(id, this.p); this.p.onCast?.(id, 0, 1); return true; }
    if (this.local && (id === 'gust' || id === 'blade') && this.g.clash?.answer(this, .5)) { this.spend(id); return true; } this.spend(id); this.busy = .3; this.p.castGlow = 1; this._acro(id); this.p.onCast?.(id, 0, 0); this._cast(id); return true;
  }
  /** Bodies answer spells: every art has its own blow, leap, turn or stance. */
  _acro(id, c = 0) {
    const p = this.p, B = p.body, g = this.g; this.lead = false; this.flourish(id, c); if (!B?.acro) return; if (id === 'flash') return;
    if (id === 'dash') { const w = p.wish, f = w.lengthSq() < .1 ? 1 : w.dot(p.flat), r = w.dot(p.right), k = p.flying ? 'side' : f > .6 ? (p.grounded ? 'roll' : 'flip') : f < -.6 ? 'back' : 'side'; if (p.flying) B.acro.play('side', Math.sign(r) || 1); else B.trick(k, Math.sign(r) || 1); if (this.third && p.grounded && k === 'back') { p.vel.y = Math.max(p.vel.y, 5.6); p.grounded = false; } return; }
    if (p.swim) return; const e = B.strike(id, c, p); this.lead = !!e && !e.acro; if (e?.hop && this.third && p.grounded && !p.ghost) { p.vel.y = Math.max(p.vel.y, e.hop); p.grounded = false; if (p.launch) p.launch(); if (e.hop > 6) { g.fx.dust(p.pos, 6, .8, 3.5); this.snd('jump', null, .6); } }
  }
  _holding(dt, on) {
    const id = this.hold, a = ABILITIES[id]; this.ht += dt; if (this.p.avail[a.el] === false) { this.deny(this.why[a.el], a.el); this.cancel(); this.cd[id] = .4; return; }
    if (a.charge) { this.charge = clamp((this.ht - .16) / .95); this['charge_' + id]?.(dt, this.charge); if (!on && this.ht > .07) this.release(this.charge); }
    else { if (this.local && id === 'beam' && this.ht > .3 && !this.bm?.cl) { (this.bm ||= {}).cl = true; if (this.g.clash?.answer(this, 1)) return; } const k = { beam: 1 - this.pr.v('beamCost'), shield: 1 - this.pr.v('shCost') }[id] ?? 1, cost = a.cost * dt * k * (this.g.celest?.cheap(a.el, this.p) ?? 1); if (!on || this.p.en < cost || a.max && this.ht > a.max) { this.cancel(); this.cd[id] = a.cd; return; } this.p.en -= cost; this.p.enWait = .4; this['tick_' + id](dt); }
  }
  release(c) { const id = this.hold; if (this.local && c > .45 && this.g.clash?.answer(this, c)) { this.spend(id, 1 + c * 1.3); return; } this.hold = null; this.H.stop(this.holdClip); this.spend(id, 1 + c * 1.3); this.busy = .16; this.p.castGlow = 1.2; this._acro(id, c); this.p.onCast?.(id, c, 3); this._cast(id, c); this.charge = 0; }
  /** Seen from outside, a shot leaves with the fist or the foot, not before it. */
  _cast(id, c) { const d = this.p.body?.vis === 2 && this.lead ? LEAD[id] : 0; if (d) this.after(d, () => { if (!this.p.dead) this[id](c); }); else this[id](c); }
  clip(id) { return CLIP[id]; }
  aim(max = 130) { return this.p.aim(max); }
  /** Launch velocity from the hand so the shot lands where the crosshair points. */
  launch(from, speed, spread = 0) { const t = this.aim(); const d = t.p.clone().sub(from); if (d.dot(this.p.dir) < 1.5) d.copy(this.p.dir); d.normalize(); if (spread) d.add(V(rand(-spread, spread), rand(-spread, spread), rand(-spread, spread))).normalize(); return d.multiplyScalar(speed); }
  // ======================= FIRE =======================
  burnGround(p, r) { const L = this.g.level; if (p.y - L.h(p.x, p.z) < 2.2) L.terrain.paint(p.x, p.z, r * 1.15, 0, .95); this.g.emit('fire', p, r); }
  meteor() {
    const g = this.g, F = g.fx, t = this.aim(80), c = t.p.clone(); c.y = g.level.ground(c.x, c.z, c.y + 1, 2).h; this.H.play('meteor'); this.busy = 1.1; this.snd('meteor_call'); const z = this.z('fire'), n = 1 + this.pr.v('meteor') + (z > 1.4 ? 3 : 0); for (let i = 0; i < n; i++) { const p = c.clone(); if (i) { const a = rand(TAU); p.x += Math.cos(a) * 8 * z; p.z += Math.sin(a) * 8 * z; p.y = g.level.ground(p.x, p.z, p.y + 4, 4).h; } this.after(.35 + i * .42, () => this.meteorAt(p, (i ? .65 : 1) * z ** .45)); }
  }
  meteorAt(p, k = 1, foe = null) {
    const g = this.g, F = g.fx, dur = 1.25, start = p.clone().add(V(rand(-22, 22), 70, rand(-22, 22))), R = 8.5 * k; F.telegraph(p.x, p.z, R, dur, foe ? 0xff3a12 : 0xffa040); const m = this.S.mesh(this.S.geo.rocks[0], this.S.M.rockHot); m.scale.setScalar(1.9 * k); const v = p.clone().sub(start).divideScalar(dur); this.snd('meteor_fall', p); this.S.add((dt, e) => { const u = e.t / dur; m.position.lerpVectors(start, p, Math.min(1, u * u * .4 + u * .6)); m.rotation.x += dt * 5; m.rotation.y += dt * 3; const q = m.position; F.light(q, PAL.fire.light, 45 * k, 34, .2); F.vol.feed(e, q, tq.copy(v).normalize().negate(), { len: 26 * k, r0: 2.6 * k, r1: 1.1 * k, speed: 30, i: 8 }); for (let i = 0; i < 90 * dt * F.k; i++) { const b = -rand(.06); F.p.emit(q.x + v.x * b + rand(-1, 1) * k, q.y + v.y * b + rand(-1, 1) * k, q.z + v.z * b + rand(-1, 1) * k, v.x * .1, v.y * .1 + 2, v.z * .1, rand(.4, .9), 1.5 * k, 2.6 * k, i & 1 ? T.FLAME : T.FLAME2, PAL.fire.hot, PAL.fire.cool, -1, 1, 1); if (i % 4 === 0) F.p.emit(q.x, q.y, q.z, rand(-1, 1), 1, rand(-1, 1), rand(2, 3.4), 1.6 * k, 4 * k, T.SMOKE, [.05, .045, .04, .6], [.14, .13, .12, 0], -.1, .5, 0); } if (e.t >= dur) return false; }, { end: () => { m.removeFromParent(); if (g.level.disposed) return; const c = p.clone().add(V(0, .8, 0)); F.explosion(c, 3.4 * k, 'fire'); F.vol.blast(c.clone().add(V(0, 2.6 * k, 0)), 8.5 * k, 2.4, null, 7.5); F.ring(p.clone().add(V(0, .4, 0)), R * 2.1, 0xff8a30, .9, .24); F.debris(p, 34 * k, 15, .5 * k, 15); F.dust(p, 30, 2.6, 12, 2); F.flash(c, PAL.fire.light, 130 * k, 60, 1.1); F.shock(c, 26 * k, 3, .8); this.snd('bigboom', p, 1.3); g.shakeAt(p, 1.15 * k, 60); if (!foe) g.impact(p, 1.3 * k, 'fire'); g.level.terrain.paint(p.x, p.z, R * 1.1, 0, 1); g.level.terrain.paint(p.x, p.z, R * 1.4, 2, 1); g.emit('fire', p, R); if (foe) g.hurtPlayerAt(p, R, foe, 'fire'); else g.aoe(c, R, { dmg: 165 * k * this.pow('fire'), el: 'fire', knock: 17, lift: 11, poise: 200, status: 'burn', player: this.local, by: this.p }); for (let i = 0; i < 6; i++) { const a = rand(TAU), r = rand(R * .7), e = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, s: rand(.6, 1.2) }; e.y = g.level.ground(e.x, e.z, p.y + 3, 3).h; e.noLight = i > 1; this.S.add((dt, q) => { F.flame(e, dt, 10); return q.t < 5; }); } } });
  }
  // ======================= EARTH =======================
  armor() { this.H.play('armor'); this.busy = .8; this.snd('armor'); const F = this.g.fx; this.p.armorT = 12 + this.pr.v('armorT'); this.p.armorHp = 1; for (let i = 0; i < 14; i++) this.after(i * .03, () => { const a = rand(TAU), x = this.p.pos.x + Math.cos(a) * 1.7, z = this.p.pos.z + Math.sin(a) * 1.7; F.debris(V(x, this.p.pos.y, z), 1, 1, .13, 6, 1.4); F.dust(V(x, this.p.pos.y, z), 1, .7, 1); }); }
  // ======================= WATER =======================
  start_shield() { this.draw(this.p.eye.clone().addScaledVector(this.p.dir, 1.2), 34, .35); this.snd('waterdraw'); if (!this.shieldM) { this.shieldM = new THREE.Mesh(new THREE.SphereGeometry(1.55, 48, 28), waterMat(this.g.pipeline.shared, { amp: .12, side: THREE.BackSide, alpha: .62, solid: false })); this.shieldM.layers.set(1); this.shieldM.renderOrder = 8; } this.S.group.add(this.shieldM); this.shieldM.visible = true; this.shieldM.scale.setScalar(.2); }
  tick_shield(dt) { const p = this.p, F = this.g.fx, m = this.shieldM; p.shieldUp = true; m.position.copy(p.eye).y -= .35; m.rotation.y -= dt * 3; m.scale.setScalar(damp(m.scale.x, 1, 12, dt)); this.loop('shield', 'water', .5); p.castGlow = .7; for (let i = 0; i < 50 * dt * F.k; i++) { const a = rand(TAU), y = rand(-1.2, 1.1), r = Math.sqrt(Math.max(.1, 2.5 - y * y)); F.p.emit(m.position.x + Math.cos(a) * r, m.position.y + y, m.position.z + Math.sin(a) * r, -Math.sin(a) * 6 + p.vel.x, 0, Math.cos(a) * 6 + p.vel.z, .3, .05, .03, T.DROP, [.8, .95, 1.05, .8], [.6, .85, .95, 0], 2, 0, 0, 0, .15); } if (Math.random() < dt * 6) this.draw(m.position, 3, .4); }
  whip() {
    const g = this.g, F = g.fx; this.H.play('whip'); this.busy = .85; this.draw(this.H.palmWorld('r', V()), 30, .25); this.snd('whip'); const tube = new Tube(this.S, this.S.M.waterTube, 26, 9), seen = [new Set(), new Set()], zz = this.z('water') ** .8, R = 9.5 * zz; this.S.add((dt, e) => {
      const t = (e.t - .12) / .62; if (t > 1.1) return false; const T0 = clamp(t), sw = T0 < .5 ? 0 : 1, u = sw ? (T0 - .5) * 2 : T0 * 2, a0 = lerp(1.25, -1.35, ease.io(u)) * (sw ? -1 : 1), h = this.H.palmWorld('r', V()), ext = Math.sin(clamp(t * 1.05) * Math.PI) ** .5; const yaw = this.p.yaw, pit = this.p.pitch; tube.set((s, o) => { const lag = a0 + (sw ? -1 : 1) * s * s * .95, r = s * R * ext; const y = Math.sin(s * 5 + e.t * 16) * .28 * s - s * s * .5 + Math.sin(pit) * r; o.set(h.x - Math.sin(yaw + lag * s ** .4) * r, h.y + y, h.z - Math.cos(yaw + lag * s ** .4) * r); }, s => (.15 + .22 * Math.sin(s * Math.PI) ** 1.4) * zz * (1 - s * .55) * clamp(ext * 1.5)); const tip = V(); for (let i = 0; i < 6; i++) { const P = tube.g.attributes.position, k = (Math.random() * tube.n | 0) * (tube.s + 1); F.p.emit(P.getX(k), P.getY(k), P.getZ(k), rand(-2, 2), rand(-1, 2), rand(-2, 2), rand(.3, .6), .07, .04, T.DROP, [.8, .95, 1.05, .85], [.6, .85, .95, .1], 9, 0, 0, 0, .1); }
      if (t > 0 && t < 1) for (const q of g.foes(this.p)) if (!q.dead && !seen[sw].has(q)) { const dx = q.pos.x - this.p.pos.x, dz = q.pos.z - this.p.pos.z, d = Math.hypot(dx, dz), rel = angle(Math.atan2(-dx, -dz) - yaw); if (d < R + q.rad && Math.abs(q.pos.y - this.p.pos.y) < 4 && Math.abs(rel - a0) < .5 + q.rad / Math.max(1, d)) { seen[sw].add(q); this.hit(q, 'water', 30, V(-dx / d, .15, -dz / d), { knock: d > 3.5 ? 7 : 1, lift: 3, poise: 34, status: 'wet' }); F.splash(q.center(V()), 16, .9); this.snd('splash', q.pos, .7); } } g.hitWorld(V(this.p.pos.x - Math.sin(yaw + a0) * 5, this.p.pos.y + 1, this.p.pos.z - Math.cos(yaw + a0) * 5), 2, V(0, 2, 0)); g.emit('water', V(this.p.pos.x - Math.sin(yaw + a0) * 5, this.p.pos.y + 1, this.p.pos.z - Math.cos(yaw + a0) * 5), 1.5);
    }, { end: () => tube.dispose() });
  }
  wave() {
    const g = this.g, F = g.fx, L = g.level, z = this.z('water'), k = (1 + this.pr.v('wwave')) * z ** .85, yaw = this.p.yaw, o = this.p.pos.clone(); this.H.play('wave'); this.busy = 1.1; this.snd('wavecall'); for (let i = 0; i < 5; i++) this.after(i * .1, () => this.draw(this.p.eye.clone().addScaledVector(this.p.dir, 3), 30, .45)); this.after(.68, () => {
      const W = 15 * k, H = 6 * k, sx = 56, sy = 20, geo = new THREE.PlaneGeometry(1, 1, sx, sy), m = this.S.mesh(geo, this.S.M.wave, true); m.frustumCulled = false; const dir = V(-Math.sin(yaw), 0, -Math.cos(yaw)), rt = V(Math.cos(yaw), 0, -Math.sin(yaw)), seen = new Set(); let d = 1.5; const P = geo.attributes.position; this.snd('bigwave'); this.shake(.6);
      this.S.add((dt, e) => { const range = 34 * z ** .7, h = H * Math.min(1, e.t * 3.2) * clamp((range - d) / 8); d += 19 * dt; if (d > range) return false; for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) { const u = i / sx * 2 - 1, v = j / sy, edge = Math.sqrt(Math.max(0, 1 - u * u * .9)), cx = o.x + dir.x * d + rt.x * u * W * .5 - dir.x * u * u * 3, cz = o.z + dir.z * d + rt.z * u * W * .5 - dir.z * u * u * 3, wob = Math.sin(u * 13 + e.t * 7) * .16 + Math.sin(u * 29 - e.t * 11) * .07; const curl = v > .6 ? (v - .6) * 2.5 : 0, f = -2.6 * (1 - v) ** 2 * 1.4 + curl * curl * 2.3, y = h * edge * (Math.sin(v * 1.9) - curl * .22) * (1 + wob * v); if (i % 8 === 0 && j === 0) this._wy = 0; const gy = (this._g0 ||= [])[i] = j === 0 ? Math.max(L.ground(cx, cz, o.y + 3, 3).h, L.water?.y ?? -99) : this._g0[i]; P.setXYZ(j * (sx + 1) + i, cx + dir.x * f, gy + y - .15, cz + dir.z * f); } P.needsUpdate = true; geo.computeVertexNormals();
        if (Math.random() < dt * 16) { const u = rand(-.8, .8), bx = o.x + dir.x * (d + 1) + rt.x * u * W * .5, bz = o.z + dir.z * (d + 1) + rt.z * u * W * .5; F.p.emit(bx, L.ground(bx, bz, o.y + 3, 3).h + h * .45, bz, dir.x * 11, 1, dir.z * 11, rand(.6, .9), h * .5, h * .85, T.BURST, [.45, .82, 1, .95], [.6, .9, 1, 0], 2, 0, 0); } if (z > 1.3) F.light(tq.set(o.x + dir.x * d, o.y + h * .6, o.z + dir.z * d), PAL.water.light, 40, 26, .1); for (let i = 0; i < 130 * dt * F.k; i++) { const u = rand(-1, 1), x = o.x + dir.x * (d + 1.5) + rt.x * u * W * .5, z = o.z + dir.z * (d + 1.5) + rt.z * u * W * .5, y = L.ground(x, z, o.y + 3, 3).h; const top = Math.random() < .5; F.p.emit(x, y + (top ? h * .95 * Math.sqrt(1 - u * u * .9) : .2), z, dir.x * 13 + rand(-2, 2), rand(0, 5), dir.z * 13 + rand(-2, 2), rand(.4, .9), top ? .4 : .7, top ? 1.3 : 2, T.SPLASH, [.8, .92, .98, .7], [.85, .95, 1, 0], 9, .6, 0); } for (const u of [-.7, 0, .7]) { const x = o.x + dir.x * d + rt.x * u * W * .5, z = o.z + dir.z * d + rt.z * u * W * .5; if (Math.random() < .4) g.emit('water', V(x, o.y + 1, z), 2.5); if (L.water && Math.random() < .2) L.water.ripple(x, z, 1); }
        for (const q of g.foes(this.p)) if (!q.dead) { const dx = q.pos.x - o.x, dz = q.pos.z - o.z, a = dx * dir.x + dz * dir.z, b = dx * rt.x + dz * rt.z; if (Math.abs(b) < W * .5 + q.rad && Math.abs(a - d) < 2 + q.rad && Math.abs(q.pos.y - o.y) < H + 2) { if (!seen.has(q)) { seen.add(q); this.hit(q, 'water', 88 * (1 + this.pr.v('wwave')), dir, { knock: 19, lift: 7, poise: 160, status: 'wet' }); F.splash(q.center(V()), 24, 1.4); } else if (!this.p.ghost) q.push?.(dir, 26 * dt); } } for (const b of L.breakables) if (!b.dead && Math.hypot(b.x - o.x - dir.x * d, b.z - o.z - dir.z * d) < 3) g.breakProp(b, dir.clone().multiplyScalar(9)); }, { end: () => { m.removeFromParent(); geo.dispose(); } }); });
  }
}
Object.assign(Abilities.prototype, ARTS, TERRA, FLOURISH, UNISON);
function crescent() { const P = [], U = [], I = [], n = 24; for (let i = 0; i <= n; i++) { const a = lerp(-1.15, 1.15, i / n), k = Math.cos(a / 1.15 * 1.57); for (const [r, v] of [[1.35, 1], [1.35 - .55 * k, 0]]) { P.push(Math.sin(a) * r, 0, Math.cos(a) * r - .9); U.push(i / n, v); } if (i < n) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
