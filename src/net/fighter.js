// One seat in the arena. Moved by this machine (a bot) or shown exactly as its owner reports it (a friend, or a bot led by the host).
import { Bender } from '../enemies/bender.js';
import { TYPES } from '../enemies/enemy.js';
import { MASTERS, DARK } from '../enemies/person.js';
import { ABILITIES, ELEMENTS } from '../game/progression.js';
import { V, clamp, lerp, angDiff } from '../core/util.js';

export const KIND = { fire: 'flamecaller', earth: 'stonecaller', water: 'tidecaller', air: 'windcaller', storm: 'stormcaller' };
export const AB = Object.keys(ABILITIES), ELS = ['none', 'fire', 'earth', 'water', 'air', 'storm', 'metal', 'ice', 'impact'], STAT = [null, 'burn', 'wet', 'freeze', 'stun'];
export const F = { dead: 1, fly: 2, air: 4, boost: 8, held: 16, frozen: 32, stun: 64, armor: 128, shield: 256, surge: 512, ward: 1024, burn: 2048, wet: 4096, over: 8192, down: 16384, flung: 32768 };
const HP = 520, POW = 1.935, SKILL = [.4, .68, .95], STR = [.55, .75, .95];

export class Fighter extends Bender {
  constructor(game, seat, el, team, o = {}) {
    const kind = KIND[el], def = { ...TYPES[kind], el: undefined, bender: el, hp: HP, dodge: .8, speed: 6.6, poise: 120 };
    super(game, game.enemies, kind, o.x || 0, o.z || 0, { def, team, y: o.y, yaw: o.yaw, master: true, lvl: 12, level: 1, fly: true, skill: SKILL[o.d ?? 1], powK: POW * STR[o.d ?? 1], person: (team ? DARK : MASTERS)[el] });
    this.slot = seat; this.maxHp = this.hp = HP; this.state = 'chase'; this.buf = []; this.flags = 0; this.imp = V(); this.mend = 0; this.net = false; (team ? game.enemies.list : game.enemies.allies).push(this); this.mage.onCast = (id, c, ph) => { if (!this.net) game.arena?.cast(this, id, c, ph); };
  }
  get arena() { return this.g.arena; }
  setNet(on, src) { this.src = src; if (this.net === on) return; this.net = on; this.mage.ghost = on; this.mage.abil.cancel(); this.buf.length = 0; if (!on) { this.flags = 0; this.heldT = 0; this.wait = null; this.state = 'chase'; this.air = true; this.hop = true; this.script.stop(); } }
  /** Back on its feet at a given place. */
  rise(p, yaw) {
    this.dead = false; this.gone = false; this.hp = this.maxHp; this.deadT = 0; this.rig.dissolve = 0; this.mage.body.cape.visible = true; this.mage.fade = 0; this.pos.copy(p); this.vel.set(0, 0, 0); this.yaw = yaw; this.mage.yaw = yaw + Math.PI; this.mage.pitch = 0; this.state = 'chase'; this.stag = 0; this.air = false; this.hop = false; this.flying = false; this.heldT = 0; this.held = null; this.flung = null; this.wait = null; this.lev = 0; this.drown = 0; Object.assign(this.st, { burn: 0, wet: 0, freeze: 0, stun: 0 }); this.thaw(); this.poise = 0; this.steer.set(0, 0, 0); this.target = null; this.lastFrom = -1; const M = this.mage; M.en = M.maxEn; M.inv = 2; M.dashT = 0; M.armorT = M.surgeT = M.wardT = M.overdrive = 0; M.abil.reset(); M.body.capeInit = false; if (!this.net) this.buf.length = 0;
  }
  dying(dt) { super.dying(dt); this.gone = false; if (this.net) this._read(dt, true); }

  // ---- as told by the owner ------------------------------------------------
  hear(s) { const q = this.buf; if (q.length && s.T <= q.at(-1).T) return; if (q.length && q.at(-1).p.distanceToSquared(s.p) > 260) q.length = 0; q.push(s); if (q.length > 16) q.shift(); this.flags = s.f; if (!this.dead) this.hp = s.hp; }
  _read(dt, dead) {
    const q = this.buf, r = this.src; if (!q.length || !r) return null; const last = q.at(-1); if (dead) { if (!(last.f & F.dead) && this.deadT > .4) this.rise(last.p, last.yaw + Math.PI); return null; } if (last.f & F.dead) { this.die(V(), { by: null }); return null; }
    const t = performance.now() - r.off - clamp(60 + r.jit * 2.4, 95, 280); let a = q[0], b = last; for (let i = q.length - 1; i > 0; i--) if (q[i - 1].T <= t) { a = q[i - 1]; b = q[i]; break; } const o = this._o ||= { p: V(), v: V() };
    if (t >= last.T) { const k = Math.min(.25, (t - last.T) / 1000); o.p.copy(last.p).addScaledVector(last.v, k); o.v.copy(last.v); o.yaw = last.yaw; o.pitch = last.pitch; } else { const k = clamp((t - a.T) / Math.max(1, b.T - a.T)); o.p.lerpVectors(a.p, b.p, k); o.v.lerpVectors(a.v, b.v, k); o.yaw = a.yaw + angDiff(a.yaw, b.yaw) * k; o.pitch = lerp(a.pitch, b.pitch, k); } return o;
  }
  brain(dt) { if (this.net) return; super.brain(dt); const W = this.g.level.water; if (W && !this.flying && !this.dead && this.pos.y < W.y + .15 && !W.iceAt(this.pos.x, this.pos.z) && !this.g.arena?.frozen && !(this.heldT > 0)) this.startFly(); }
  physics(dt, limp) {
    if (!this.net) return super.physics(dt, limp); const o = this._read(dt), M = this.mage, f = this.flags; if (!o || this.dead) return; if (M.dashT > 0) M.dashT -= dt; const e = 1 - Math.exp(-dt * 22); if (this.pos.distanceToSquared(o.p) > 100) this.pos.copy(o.p); else this.pos.lerp(o.p, e); this.vel.copy(o.v); this.aimT = (this.aimT || 0) - dt; if (this.aimT <= 0) { M.yaw += angDiff(M.yaw, o.yaw) * e; M.pitch += (o.pitch - M.pitch) * e; } this.yaw = M.yaw + Math.PI;
    const fly = !!(f & F.fly); if (fly !== this.flying) { if (fly) { const v = this.vel.clone(); this.startFly(); this.vel.copy(v); } else this.flying = false; } this.air = !fly && !!(f & F.air); this.hop = this.air && !(f & (F.held | F.flung)); if (this.air) this.airT += dt; M.boost = !!(f & F.boost); M.en = M.maxEn;
    this.heldT = f & F.held ? .2 : 0; this.state = f & F.down ? 'down' : 'chase'; this.downT = 9; const s = this.st; s.burn = f & F.burn ? .3 : 0; s.wet = f & F.wet ? .3 : 0; s.stun = f & F.stun ? .3 : 0; if (f & F.frozen) { if (!(s.freeze > 0)) { this.cold = 1; this.afflict('freeze'); } s.freeze = .3; } else if (s.freeze > 0) this.thaw(); M.armorT = f & F.armor ? .3 : 0; if (f & F.surge) M.surgeT = .3; if (f & F.over) M.overdrive = .3;
    if (this.wait) { const w = this.wait; w.t += dt; w.on ||= !!(f & F.flung); if (w.on && !(f & F.flung) || w.t > 1.5 || w.t > .7 && !w.on) { this.wait = null; w.cb?.(); } }
  }
  remote(id, ph, c, yaw, pitch) {
    const M = this.mage, A = M.abil; if (this.dead || !ABILITIES[id] || ABILITIES[id].el !== this.elm && ABILITIES[id].el !== 'all' && !['dash', 'lightning'].includes(id)) return; M.yaw = yaw; M.pitch = pitch; this.yaw = yaw + Math.PI; this.aimT = .16; M.look(); M.wish.copy(this.vel).setY(0); if (M.wish.lengthSq() > 1) M.wish.normalize(); const a = ABILITIES[id];
    if (ph === 1) { if (A.hold) A.cancel(); A.busy = 0; A.want = true; A.hold = id; A.charge = 0; A.ht = 0; A.holdClip = A.clip(id); M.hands.play(A.holdClip); A['start_' + id]?.(); if (a.hold) A._acro(id); else M.body.wind(id, M); } else if (ph === 2) { if (A.hold) A.cancel(); } else if (ph === 3) { if (!A.hold) { A.hold = id; A.holdClip = A.clip(id); A['start_' + id]?.(); } A.release(c); } else { A.busy = .3; M.castGlow = 1; A._acro(id); A._cast(id); }
  }

  // ---- blows go to whoever owns the target --------------------------------
  damage(o) {
    const A = this.arena; if (!A || A.peace || this.dead) return 0; const from = A.slotOf(o.by); if (!this.net) { if (from >= 0) { this.lastFrom = from; const u = A.units[from]; if (u?.f && Math.random() < .4) this.target = u.obj; else if (from >= 0 && u?.me && Math.random() < .5) this.target = this.g.player; } return super.damage(o); }
    if (from < 0 || o.by.ghost) return 0; const M = this.mage; if (M.dashT > 0 && !o.tick && !o.grab) return 0; const guard = M.shieldUp && !o.grab && !(o.tick && o.el === 'fire'), dmg = o.dmg * (guard ? .2 : this.flags & F.armor ? .5 : 1), g = this.g, c = this.center(V()); this.hitT = o.tick ? .35 : 1; this.lastHit = performance.now(); A.strike(this, from, o); if (o.player) { g.ui.damage?.(c, dmg, o.el, guard ? 'Blocked' : null, this); if (!o.tick) g.onHit?.(this, dmg, 1); } if (o.dir && !o.tick) this.rig.flinch(o.dir, clamp(dmg / 32, .3, 1.4)); if (guard) { g.fx.sparks(c, 10, 6, [5, 3, 1.4, 1]); g.audio.play('clang', c, .7); } return dmg;
  }
  heal(n, by) { if (!this.net) return super.heal(n); if (by && !by.ghost) this.mend += n; }
  hold(w, dt, kind, by) { if (!this.net) return super.hold(w, dt, kind, by); if (this.dead || this.mage.shieldUp) return false; const s = this.arena.slotOf(by); if (s < 0 || by.ghost) return false; const h = this.arena.grabs[s] ||= {}; if (h.v !== this.slot) { h.v = this.slot; h.t0 = performance.now(); } (h.w ||= V()).copy(w); h.kind = kind; h.at = performance.now(); return !!(this.flags & F.held) || h.at - h.t0 < 450; }
  fling(v, cb) { if (!this.net) return super.fling(v, cb); this.arena.say('f', this.slot, Math.round(v.x * 10), Math.round(v.y * 10), Math.round(v.z * 10)); this.wait = { cb, t: 0 }; }
  pull(dx, dz, d, dt, p) { if (!this.net) return super.pull(dx, dz, d, dt, p); this.imp.x += dx * 22 * dt; this.imp.z += dz * 22 * dt; if (d < 3.5) this.imp.y += 12 * dt; }
  push(d, k) { if (!this.net) return super.push(d, k); this.imp.addScaledVector(d, k * .8); }
  levitate(t) { this.net ? this.arena.say('l', this.slot, Math.round(t * 100)) : super.levitate(t); }
  slam() { this.net ? this.arena.say('m', this.slot) : super.slam(); }
  burn(t) { if (!this.net) super.burn(t); }
  stagger(t) { if (!this.net) super.stagger(t); }
}
