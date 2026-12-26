// A bot in the war of the Rift: it keeps to its road, takes soldiers, backs off when hurt, shops, gathers for sieges and guards its dragon.
import { Fighter } from './fighter.js';
import { RIFT } from '../world/rift.js';
import { V, clamp, rand, angDiff } from '../core/util.js';

const a = V(), b = V(), D2 = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), ROAD = [0, 1, 2, 0, 2];
export class RiftFighter extends Fighter {
  constructor(game, seat, el, team, o) { super(game, seat, el, team, o); this.wear(o.build); this.hp = this.maxHp; this.abs = o.abs; this.dest = V(o.x, 0, o.z); this.tgt = null; this.mode = 'push'; this.planT = rand(.5); this.brave = rand(-.06, .08); }
  /** Strength comes from level and items, by the same sums as for a person. */
  wear(B) { this.build = B; const M = this.mage; M.prog = B; M.powK = undefined; this.maxHp = B.maxHp; M.maxEn = B.maxEn; M.enR = (15 + B.level * .55) * (1 + B.v('regen')) * .8; this.D = { ...this.D, speed: 6.2 * (1 + B.v('speed')) }; }
  mod() { return super.mod() * (1 - this.build.v('arm')); }
  los(dt) { this.losT = (this.losT || 0) - dt; if (this.losT <= 0) { this.losT = .3; const T = this.target; this.losV = !T || T.kind === 'tower' || T.boss || this.g.level.clear(this.center(a).setY(this.pos.y + 1.6), T.center(b)); } return this.losV; }
  damage(o) {
    const A = this.arena; if (!A || A.peace || this.dead) return 0; const by = o.by; if (this.net) { if (by?.thing) { if (!by.ghost) A.strike(this, A.codeOf(by), o); return 0; } const r = super.damage(o), u = A.unitOf(by); if (r && u?.own) A.dealt(u, r, this); return r; }
    const keep = this.target, r = super.damage(o); this.target = keep; if (r) { const u = A.unitOf(by); if (u?.own) A.dealt(u, r, this); A.took(this, o, r); } return r;
  }

  // ---- plans ---------------------------------------------------------------
  choose() { return this.tgt; }
  plan() {
    const A = this.arena, B = this.build, u = A.units[this.slot], p = this.pos, me = this.abs, F = RIFT.fount[me], home = D2(p, { x: F[0], z: F[1] }), hk = this.hp / this.maxHp; this.tgt = null; if (!u) return; const foes = [], pals = []; for (const q of A.units) if (q && !q.obj.dead && q !== u) { const d = q.obj.pos.distanceTo(p); if (d < 34) (q.abs === me ? pals : foes).push([q, d]); }
    const pw = q => q.build.level * .12 + 1 + q.build.worth / 9000, mine = pw(u) * (.4 + .6 * hk) + pals.reduce((s, [q, d]) => s + (d < 24 ? pw(q) * .8 : 0), 0), their = foes.reduce((s, [q]) => s + pw(q) * (.4 + .6 * q.obj.hp / q.obj.maxHp), 0);
    const late = A.clock > 660, last = A.dragons[me] && !A.dragons[me].safe && A.creeps.some(c => c.side === 1 - me && !c.dead && D2(c.pos, A.dragons[me].pos) < 40);
    if (home < 12 && (hk < .92 || this.mage.en < this.mage.maxEn * .7)) { this.mode = 'rest'; this.dest.set(F[0], 0, F[1]); return; } if (this.mode === 'back' && hk < .55 && home > 15 || hk < .27 + this.brave + (their > mine * 1.35 ? .16 : 0)) { this.mode = 'back'; this.dest.set(F[0], 0, F[1]); if (B.flasks && hk < .5) A.flask(u); if (!foes.some(([, d]) => d < 30) && home > 55 && !A.near(this, 16)) { A.recall(u); } else if (u.rec > 0 && foes.length) u.rec = 0; return; }
    if (u.rec > 0) return; if (hk < .62 && B.flasks && !foes.length) A.flask(u);
    // where to be
    let road = ROAD[this.slot % A.cfg.z] ?? 1; const fr = A.front(me); if (late || A.siege(me)) { let s = -1; for (let i = 0; i < 3; i++) { const k = fr[i].k + (i === 1 ? .06 : 0) + (A.siege(me) ? A.towers.some(t => t.side !== me && t.lane === i && t.tier === 1 && t.dead) ? .4 : 0 : 0); if (k > s) { s = k; road = i; } } } let at = fr[road]; const al = A.alarm[me]; this.mode = 'push';
    if (last) { const h = RIFT.home[me]; at = { x: h[0] * .9, z: h[1] * .9, k: 0 }; this.mode = 'guard'; } else if (al && A.t - al.t < 6 && D2(p, al) < (late ? 220 : 95) && (al.n < 2 || late)) { at = al; this.mode = 'guard'; }
    const D = A.dragons[1 - me], siege = D && !D.safe && !D.dead; if (siege && this.mode === 'push' && at.k > (A.clock > 840 ? .66 : .84)) { at = { x: D.pos.x * .84, z: D.pos.z * .84, k: 1 }; } const back = RIFT.home[me], bx = back[0] - at.x, bz = back[1] - at.z, bl = Math.hypot(bx, bz) || 1, off = this.mode === 'push' ? 5 + (this.slot % 3) * 2 : 3; this.dest.set(at.x + bx / bl * off + ((this.slot % 3) - 1) * 3, 0, at.z + bz / bl * off);
    const rn = A.h.rn; for (let i = 0; i < 2; i++) if (rn?.[i] && D2(p, { x: RIFT.runes[i][0], z: RIFT.runes[i][1] }) < 34 && their < mine) { this.dest.set(RIFT.runes[i][0], 0, RIFT.runes[i][1]); if (!foes.length) { this.mode = 'rune'; return; } }
    // step out of a tower's reach unless soldiers stand in it
    const T = A.towers.find(t => t.side !== me && !t.dead && t.reach(this)); if (T) { const cover = A.creeps.some(c => c.side === me && !c.dead && T.reach(c)); if ((!cover || T.target === this || A.last === T && this.hp < this.maxHp * .5) && !(late && hk > .7 && pals.length > 1)) { this.mode = 'out'; const dx = p.x - T.pos.x, dz = p.z - T.pos.z, l = Math.hypot(dx, dz) || 1; this.dest.set(p.x + dx / l * 14 + bx / bl * 6, 0, p.z + dz / l * 14 + bz / bl * 6); return; } }
    if (their > mine * 1.5 && foes[0] && this.mode === 'push') { this.mode = 'out'; this.dest.set(p.x + bx / bl * 22, 0, p.z + bz / bl * 22); if (foes.every(([, d]) => d > 22)) return; }
    let s = 0, best = null; const take = (e, w) => { if (w > s) { s = w; best = e; } }, under = e => A.towers.some(t => t.side !== me && !t.dead && t.reach(e)) && !A.creeps.some(c => c.side === me && !c.dead && c.pos.distanceTo(e.pos) < 14); for (const [q, d] of foes) { const e = q.obj; if (d > 30 || under(e) && e.hp > this.maxHp * .2) continue; take(e, (1.5 - e.hp / e.maxHp * .8) * (1.35 - d / 34) * (mine > their * .9 ? 1.5 : .8) * (e === this.target ? 1.2 : 1) * (e.flying ? .8 : 1)); }
    const pw1 = 34 * this.mage.abil.pow(this.elm); for (const c of A.creeps) if (c.side !== me && !c.dead) { const d = c.pos.distanceTo(p); if (d > 27) continue; if (c.side === 2) { if (hk < .6 || foes.length || c.kind === 'colossus' && (pals.length < 2 || B.level < 7) || D2(c.pos, p) > 24) continue; take(c, .42); continue; } take(c, (c.hp < pw1 ? 1.25 : .7) * (1.25 - d / 34) * (this.mode === 'guard' ? 1.2 : 1)); }
    for (const t of A.towers) if (t.side !== me && !t.dead && !t.safe) { const d = t.pos.distanceTo(p); if (d < 30 && A.creeps.some(c => c.side === me && !c.dead && c.pos.distanceToSquared(t.pos) < 420)) take(t, 1.25 + B.v('siege') + (late ? .3 : 0) - (foes.length && their > mine ? .5 : 0)); } if (siege && D.pos.distanceTo(p) < 40 && (pals.length || late)) take(D, 1.3 + B.v('siege') + (A.clock > 840 ? .8 : 0)); this.tgt = best;
    // nothing on the road yet: wake a camp nearby
    if (!best && this.mode === 'push' && hk > .65 && D2(p, this.dest) < 30) { let c = null, m = 60; for (const e of A.creeps) if (e.side === 2 && !e.dead && e.kind === 'wild') { const d = e.pos.distanceTo(p); if (d < m && side(e.home) === me) { m = d; c = e; } } if (c && at.k < .5) { this.dest.copy(c.pos); if (m < 22) this.tgt = c; } }
  }
  brain(dt) {
    if (this.net) return; const A = this.arena, u = A.units[this.slot], M = this.mage; if (this.state === 'idle') this.state = 'chase'; if ((this.planT -= dt) <= 0) { this.planT = rand(.35, .6); this.plan(); this.target = this.tgt; this.reT = 1; } if (this.flying) { M.en -= 2.2 * dt; if (M.en < 6) this.stopFly(); }
    if (A.frozen || u?.rec > 0 || this.mode === 'rest') { this.steer.set(0, 0, 0); this.flyV?.set(0, 0, 0); M.abil.want = false; if (this.flying) this.stopFly(); return; }
    if (this.mode === 'back' || this.mode === 'out' || !this.target || this.target.dead) { this.target = this.mode === 'out' ? this.tgt : null; this._dodge(dt); if (this.target && !this.target.dead && this.mode === 'out') { this.think -= dt; this.nextT -= dt; this.jumpT -= dt; } M.abil.want = false; return this.travel(dt); }
    super.brain(dt);
  }
  _roam(dt) { this.travel(dt); }
  travel(dt) {
    const M = this.mage, p = this.pos, to = this.dest, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), L = this.g.level; this.flyC = (this.flyC ?? 0) - dt; if (d > 2) { M.yaw += angDiff(M.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 5); M.pitch *= 1 - Math.min(1, dt * 4); } this.yaw = M.yaw + Math.PI;
    if (this.flying) { const k = d > 26 ? 24 * (1 + this.build.v('flySpd')) : 13, y = Math.max(L.h(p.x, p.z), L.h(p.x + M.flat.x * 14, p.z + M.flat.z * 14)) + (d > 26 ? 13 : 5); M.boost = d > 26; (this.flyV ||= V()).set(dx, 0, dz).setLength(Math.min(k, d + 1)); this.flyV.y = clamp((y - p.y) * 1.2, -12, 12); if (this.wallT > 0) { this.wallT -= dt; this.flyV.y = 10; } if (d < 11) this.stopFly(); return; }
    if (d > 42 && M.en > 60 && this.flyC <= 0 && !this.hop && !this.air && this.st.freeze <= 0) return this.startFly(); if (d < 1.6) { this.steer.multiplyScalar(.8); M.wish.set(0, 0, 0); return; } this.go(a.copy(to), this.D.speed * (d > 9 ? 1.5 : 1), dt); M.wish.copy(this.steer).setLength(1); if (this.stuck > .9 && !this.hop) { this.stuck = .3; this.jump(9.5); this.vel.x += M.flat.x * 5; this.vel.z += M.flat.z * 5; }
  }
  _shop() { const B = this.build; for (let i = 0; i < 4; i++) { const id = B.next(); if (!id || !this.arena.buy(this.arena.units[this.slot], id)) break; } if (B.level > 3 && B.flasks < 2 && B.gold > 400) this.arena.buy(this.arena.units[this.slot], 'flask'); }
}
const side = h => h.x - h.z > 0 ? 1 : 0;
