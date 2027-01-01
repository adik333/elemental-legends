// Rival and allied masters: they aim, leap, dodge, fly and use exactly the same arts as the hero.
import { Enemy, TYPES } from './enemy.js';
import { MASTERS, DARK } from './person.js';
import { Mage } from '../player/mage.js';
import { ABILITIES, MASTER } from '../game/progression.js';
import { PAL, T } from '../fx/fx.js';
import { G } from '../core/shaderlib.js';
import { V, clamp, damp, rand, pick, TAU, angDiff } from '../core/util.js';

const tmp = V(), t2 = V(), t3 = V();
/** [ability, min range, max range, weight, how long to charge or hold] */
const KIT = {
  fire: [['fireball', 5, 46, 6, .1, 1], ['flameWave', 2, 13, 3], ['fireBlast', 0, 6, 4], ['beam', 3, 19, 3, .9, 2.2], ['lightning', 8, 50, 2.4, .6, 1.1], ['inferno', 5, 24, 2.2], ['meteor', 12, 50, 1.4]],
  water: [['water', 4, 44, 6, .1, 1], ['whip', 0, 8, 4], ['freeze', 2, 13, 3], ['wave', 5, 26, 2.2], ['blood', 5, 22, 2, 1.1, 2.4]],
  earth: [['rock', 4, 44, 6, .1, 1], ['spikes', 2, 16, 3], ['quake', 0, 9, 3], ['metal', 5, 30, 2.4], ['spears', 7, 42, 2.4], ['armor', 0, 40, .8]],
  air: [['blade', 4, 34, 6], ['gust', 0, 9, 4], ['tornado', 6, 24, 2], ['grip', 4, 26, 2.2, 1, 2.2], ['tempest', 2, 14, 1.4]],
  storm: [['bolt', 4, 54, 6, .1, .9], ['chain', 3, 30, 3], ['thunder', 9, 50, 1.6], ['stasis', 4, 26, 1.8, .9, 2], ['surge', 0, 40, .9]],
};
const PREF = { fire: [8, 16], water: [7, 15], earth: [8, 17], air: [5, 13], storm: [12, 24] };
const VOICE = { fire: 'raider', water: 'hexer', earth: 'knight', air: 'hexer', storm: 'raider' };
const def = (el, name, o) => ({ name, hp: 128, dmg: 14, speed: 5.8, xp: 48, rad: .44, h: 1.85, poise: 46, voice: VOICE[el], dodge: .72, bender: el, el, caster: 1, ...o });
Object.assign(TYPES, {
  flamecaller: def('fire', 'Hollow Flamecaller'), tidecaller: def('water', 'Hollow Tidecaller', { swim: 0 }), stonecaller: def('earth', 'Hollow Stonecaller', { hp: 165, poise: 80, speed: 5.2 }), windcaller: def('air', 'Hollow Windcaller', { hp: 104, speed: 6.6, dodge: .85 }), stormcaller: def('storm', 'Hollow Stormcaller', { hp: 112, xp: 60 }),
});
/** Passive bonuses of a rival grow with its level. */
export const rivalProg = lv => ({ level: lv, maxHp: 100, maxEn: 160, v: () => 0, has: id => (ABILITIES[id]?.lvl ?? 1) <= lv + 3 });

export class Bender extends Enemy {
  constructor(game, mgr, kind, x, z, o = {}) { super(game, mgr, kind, x, z, o); }
  _rig(D, game) {
    const o = this.o, el = this.elm = o.el || D.bender; this.team = o.team ?? 1; this.D = D; this.skill = o.skill ?? clamp(.35 + this.level * .04, .35, .95); this.flying = false; this.hop = false; this.heldT = 0; this.canFly = o.fly ?? this.level >= 8;
    this.mage = new Mage(game, this, el, { prog: o.master ? MASTER : rivalProg(o.lvl ?? this.level), powK: o.powK ?? this.dmgK * .44, person: o.person || (o.dark === false || this.team === 0 ? MASTERS : DARK)[el], ghost: o.ghost, scale: D.scale, eye: PAL[el].c }); this.rig = this.mage.body.rig; this.acts = {}; this.aimE = V(); this.jumpT = rand(2, 5); this.nextT = rand(.6, 1.8); this.reT = 0;
  }
  get tall() { return true; }
  get limp() { return this.air && !this.hop || this.heldT > 0; }
  get foe() { return this.target && !this.target.dead ? this.target : this.team === 0 ? this : this.g.player; }
  get mates() { return this.team === 0 ? this.g.heroes : this.m.list; }
  get shieldUp() { return this.mage.shieldUp; }
  absorb(p) { const M = this.mage; this.g.fx.splash(p.pos, 14, .7); this.g.audio.play('shieldhit', p.pos); if (M.abil.hold === 'absorb') M.abil.store = (M.abil.store || 0) + 14; }
  sync() { } animate(dt) { const M = this.mage; M.fade = this.dead ? this.deadT : 0; M.frame(dt); if (this.dead && this.deadT > .8) M.body.cape.visible = false; }
  center(out = V()) { return out.copy(this.pos).setY(this.pos.y + 1); }
  remove() { this.ice?.removeFromParent(); this.mage.dispose(); this.release(); }
  interrupt() { super.interrupt(); this.hop = false; this.mage?.abil.cancel(); this.mage && (this.mage.abil.want = false); }
  heal(n) { if (this.dead) return; if (this.team === 1 && !this.g.arena && !this.boss) { n = Math.min(n, this.maxHp * .5 - (this.healed || 0)); this.healed = (this.healed || 0) + Math.max(0, n); } this.hp = Math.min(this.maxHp, this.hp + Math.max(0, n)); }
  guard(dir, o) { const M = this.mage; if (!M.shieldUp || o.tick && o.el === 'fire') return false; if (M.abil.hold === 'absorb') M.abil.store = (M.abil.store || 0) + o.dmg * .7; return true; }
  mod() { return this.mage.armorT > 0 ? .5 : 1; }
  damage(o) { if (this.clash) return 0; if (this.mage.dashT > 0 && !o.tick && !o.grab || this.mage.inv > .1) return 0; const r = super.damage(o); if (r) { this.mage.hurtT = 0; if (o.by && !o.by.ghost && o.by.team !== this.team) { this.lastBy = o.by; if (Math.random() < .4) this.target = o.by.unit || o.by; } if (this.flying && ((o.poise || 0) >= 75 || o.grab)) this.stopFly(); } return r; }
  die(dir, o) { this.flying = false; this.mage.abil.cancel(); super.die(dir, o); }
  landed(v) { if (this.hop && !this.flung) { this.hop = false; if (v > 6) this.g.fx.dust(this.pos, 4, .7, 2.5); this.mage.land = clamp(v / 24); return; } this.hop = false; super.landed(v); }
  jump(v = 8.5, side = 0) { if (this.air || this.flying) return; this.vel.y = v; this.air = true; this.hop = true; this.airT = 0; this.pos.y += .06; const M = this.mage; if (side) { this.vel.x += M.right.x * side * 5; this.vel.z += M.right.z * side * 5; } this.g.audio.play('jump', this.pos, .5); }
  startFly() { if (this.flying) return; this.flying = true; this.air = false; this.hop = false; this.vel.y = 9; this.flyT = rand(5, 11); const F = this.g.fx; F.explosion(this.pos.clone().add(V(0, .3, 0)), .9, this.elm); this.g.audio.play(this.elm === 'fire' ? 'ignite' : this.elm === 'water' ? 'splash' : this.elm === 'earth' ? 'rockpull' : this.elm === 'storm' ? 'zap' : 'gust', this.pos, .8); }
  stopFly() { if (!this.flying) return; this.flying = false; this.air = true; this.hop = true; this.flyC = rand(4, 9); }

  physics(dt, limp) {
    const M = this.mage, v = this.vel, p = this.pos, L = this.g.level; if (limp && this.flying) { this.stopFly(); this.hop = false; } M.land = damp(M.land, 0, 7, dt); if (M.dashT > 0) { M.dashT -= dt; v.x = M.dashV.x; v.z = M.dashV.z; v.y = this.flying ? M.dashV.y : Math.max(v.y * .2, 0); this.lunge = .06; if (M.dashT <= 0) v.multiplyScalar(this.flying ? .7 : .42); }
    if (!this.flying || this.heldT > 0) return super.physics(dt, limp);
    if (M.dashT <= 0) v.lerp(this.flyV ||= V(), 1 - Math.exp(-dt * 2.6)); const n = Math.max(1, Math.ceil(v.length() * dt / .4)); for (let i = 0; i < n; i++) { p.addScaledVector(v, dt / n); const h = L.collide(p, .42, 1.8, .3); if (h) this.wallT = .5; const g = Math.max(L.ground(p.x, p.z, p.y, .6, .2).h, L.water?.y ?? -99); if (p.y < g + .5) { p.y = g + .5; v.y = Math.max(v.y, 1); } } L.bounds(p); this.air = false;
  }

  // ---- mind ------------------------------------------------------------
  choose() { let b = null, s = 1e9; for (const e of this.g.foes(this.mage)) { if (e.dead || e.state === 'spawn') continue; const d = e.pos.distanceTo(this.pos) * (e === this.target ? .75 : 1) * (e === this.g.player ? .9 : 1) + (e.hp / (e.maxHp || 100)) * 6; if (d < s) { s = d; b = e; } } return b; }
  brain(dt) {
    const g = this.g, M = this.mage, D = this.D; if (this.clash) { this.steer.set(0, 0, 0); this.flyV?.set(0, 0, 0); M.abil.want = false; return; } if (this.state === 'idle' && this.team === 1 && !this.g.arena) return super.brain(dt); if (this.state === 'idle') this.state = 'chase'; if (this.state === 'spawn') return; this.think -= dt; this.cool -= dt; this.nextT -= dt; this.jumpT -= dt; this.flyC = (this.flyC ?? rand(2, 8)) - dt; this.reT -= dt; if (this.state === 'dodge' || this.state === 'attack' || this.state === 'leap') this.state = 'chase';
    if (this.reT <= 0 || !this.target || this.target.dead) { this.reT = rand(.7, 1.4); this.target = this.choose(); } const F = this.target; if (g.arena?.frozen) { this.steer.set(0, 0, 0); this.flyV?.set(0, 0, 0); return; } if (!F) return this._roam(dt);
    const c = F.center(t2), dx = c.x - this.pos.x, dz = c.z - this.pos.z, dy = c.y - this.pos.y - 1.5, d = Math.hypot(dx, dz), d3 = Math.hypot(d, dy), los = this.los(dt), H = M.abil.hold;
    // aim with human error that shrinks with skill; lead the target
    if ((this.errT = (this.errT || 0) - dt) <= 0) { this.errT = rand(.35, .8); const e = (1.02 - this.skill) * .13 * (F.dashT > 0 || F.mage?.dashT > 0 ? 2 : 1); this.aimE.set(rand(-e, e), rand(-e, e) * .6, 0); } const ld = d3 / 40 * (.35 + this.skill * .6), vx = F.vel?.x || 0, vz = F.vel?.z || 0, vy = F.flying ? F.vel.y : 0; const ya = Math.atan2(-(dx + vx * ld), -(dz + vz * ld)) + this.aimE.x, pa = Math.atan2(dy + .35 + vy * ld, Math.max(.6, d)) + this.aimE.y, tr = 1 - Math.exp(-dt * (H ? 5 + this.skill * 5 : 11)); const dig = H && ABILITIES[H].hold && this.actT < .25 && M.abil.gr; M.yaw += angDiff(M.yaw, ya) * tr; M.pitch += ((dig ? -.4 : clamp(pa, -1.3, 1.3)) - M.pitch) * tr; this.yaw = M.yaw + Math.PI;
    this._dodge(dt); this._move(dt, F, d, dy, los); this._act(dt, F, d3, d, los);
  }
  _roam(dt) { const M = this.mage; M.abil.want = false; const L = this.g.player; if (this.team === 0 && !this.g.arena) { const d = Math.hypot(L.pos.x - this.pos.x, L.pos.z - this.pos.z); if (d > 6) { this.go(L.pos, this.D.speed * (d > 14 ? 1.4 : 1), dt); M.yaw += angDiff(M.yaw, Math.atan2(-(L.pos.x - this.pos.x), -(L.pos.z - this.pos.z))) * dt * 6; if (d > 34 || L.flying && d > 16) { if (this.canFly && !this.flying && this.flyC <= 0) this.startFly(); } if (this.flying) { (this.flyV ||= V()).copy(L.pos).sub(this.pos).setY(L.pos.y + 1.5 - this.pos.y).clampLength(0, 26); if (d < 9 && !L.flying) this.stopFly(); } } else this.steer.set(0, 0, 0); if (d > 70) { this.pos.copy(L.pos).addScaledVector(L.flat, -4); } } else { this.steer.set(0, 0, 0); this.flyV?.multiplyScalar(.9); if (this.flying) this.stopFly(); } }
  _move(dt, F, d, dy, los) {
    const M = this.mage, [a, b] = PREF[this.elm], H = M.abil.hold, sp = this.D.speed * (H ? .55 : 1) * (d > b * 1.6 ? 1.45 : 1), P = F.pos; M.wish.set(0, 0, 0); if (this.think <= 0) { this.think = rand(.8, 2.2); if (Math.random() < .45) this.side *= -1; this.wantR = rand(a, b); this.hgt = rand(2.5, 7); }
    const ang = Math.atan2(this.pos.x - P.x, this.pos.z - P.z) + this.side * .42, r = this.wantR || a, to = tmp.set(P.x + Math.sin(ang) * r, 0, P.z + Math.cos(ang) * r);
    if (this.canFly && !this.flying && this.flyC <= 0 && (F.flying || dy > 5 || this.stuck > 2 || d > 38 || Math.random() < dt * .05)) this.startFly();
    if (this.flying) { this.flyT -= dt; const y = Math.min(this.ceil ?? 1e9, Math.max(P.y + (F.flying ? 1 : this.hgt || 4), this.g.level.h(this.pos.x, this.pos.z) + 2, this.floor ?? -1e9)), s = Math.abs(y - this.pos.y) > 25 ? 48 : d > 40 ? 24 : 13; (this.flyV ||= V()).set(to.x - this.pos.x, (y - this.pos.y) * 1.3, to.z - this.pos.z).clampLength(0, s); if (this.wallT > 0) { this.wallT -= dt; if (!(this.pos.y > this.ceil)) this.flyV.y = 9; } M.boost = s > 20; if (this.flyT <= 0 && !F.flying && d < 40) { const g = this.g.level.ground(this.pos.x, this.pos.z, this.pos.y, 1); if (this.safe(tmp.set(this.pos.x, g.h, this.pos.z)) || this.flyT < -8) this.stopFly(); } return; }
    if (this.hop) return; if (H && M.abil.gr) { this.steer.multiplyScalar(.9); return; } if (d < a * .55) { to.copy(this.pos).sub(P).setY(0).normalize().multiplyScalar(6).add(this.pos); to.x += M.right.x * this.side * 4; to.z += M.right.z * this.side * 4; } else if (!los && d > 5) to.copy(P); this.go(to.clone(), sp, dt); M.wish.copy(this.steer).setLength(this.steer.lengthSq() > .1 ? 1 : 0);
    if (this.stuck > 1.1 && !this.hop) { this.stuck = .4; this.jump(9.5); this.vel.x += M.flat.x * 5; this.vel.z += M.flat.z * 5; this.side *= -1; } if (this.jumpT <= 0 && !H) { this.jumpT = rand(3, 7) * (1.4 - this.skill * .6); const s = this.side; M.body.trick(pick(['side', 'flip', 'spin', 'side']), s); this.jump(8.4, s); }
    if (d > 60 && !this.g.arena && this.team === 1 && this.stuck > 3) this.relocate(16);
  }
  /** See a projectile coming: flip aside, raise a wall or a shield, or turn it back with wind. */
  _dodge(dt) {
    this.dg = (this.dg || 0) - dt; if (this.dg > 0 || this.mage.abil.gr) return; const M = this.mage, A = M.abil; for (const p of this.g.spells.projs) { if (p.by ? p.by.team === this.team : p.foe || this.team === 0) continue; if (p.seenBy?.has(this.id)) continue; tmp.subVectors(this.center(t3), p.pos); const d = tmp.length(); if (d > 15 || d < 1.5 || tmp.normalize().dot(t3.copy(p.vel).normalize()) < .965) continue; (p.seenBy ||= new Set()).add(this.id); if (Math.random() > this.D.dodge * (.45 + this.skill * .55)) continue; this.dg = rand(.7, 1.6);
      const s = Math.random() < .5 ? 1 : -1, k = Math.random(); if (!A.hold && k < .4) { if (this.elm === 'water' && A.try('shield', true)) { A.want = true; this.actT = rand(.5, 1.1); return; } if (this.elm === 'storm' && A.try('absorb', true)) { A.want = true; this.actT = rand(.6, 1.2); return; } if (this.elm === 'earth' && d > 5 && A.try('wall', true)) return; if (this.elm === 'air' && d < 9 && (A.try('gust', true) || A.try('sphere', true))) return; }
      M.wish.copy(M.right).multiplyScalar(s); if (A.ready('dash') && A.try('dash', true)) return; if (!this.hop && !this.flying) { M.body.trick('side', s); this.jump(7.8, s * 1.4); } return; }
  }
  _act(dt, F, d3, d, los) {
    const M = this.mage, A = M.abil; if (A.hold) { this.actT -= dt; A.want = this.actT > 0 && (los || A.gr || ABILITIES[A.hold].charge); return; } A.want = false; if (this.nextT > 0 || A.busy > 0 || !los && d3 > 4) return;
    if (this.elm === 'water' && A.ready('healing') && (this.hp < this.maxHp * .5 || this.mates.some(e => e !== this && !e.dead && e.maxHp && e.hp < e.maxHp * .4 && e.pos.distanceTo(this.pos) < 9)) && A.try('healing', true)) { this.nextT = rand(.9, 1.5); return; }
    let s = 0; const L = []; for (const k of KIT[this.elm]) { if (!A.ready(k[0]) || d3 < k[1] || d3 > k[2] || M.en < ABILITIES[k[0]].cost) continue; if (F.boss && ['blood', 'grip', 'stasis'].includes(k[0])) continue; if (k[0] === 'armor' && M.armorT > 0) continue; if (F.flying && ['quake', 'spikes', 'whip', 'flameWave', 'freeze'].includes(k[0]) && F.pos.y - this.pos.y > 3) continue; L.push(k); s += k[3]; } if (!s) return; let q = Math.random() * s, K = L[0]; for (const k of L) if ((q -= k[3]) <= 0) { K = k; break; } if (!this.g.arena && this.team === 1 && this.m.casters.size >= 3) { this.nextT = .3; return; }
    if (!A.try(K[0], true)) { this.nextT = .2; return; } const a = ABILITIES[K[0]]; if (a.charge || a.hold) { A.want = true; this.actT = rand(K[4], K[5]); } const tempo = this.g.arena ? 1.25 - this.skill * .7 : 2.1 - this.skill * .9; this.nextT = (a.charge ? this.actT : .3) + rand(.35, 1.1) * tempo; if (Math.random() < .3) this.side *= -1;
  }
}
