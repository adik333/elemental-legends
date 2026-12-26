// A master of one art who is not the player: holds everything abilities need from a caster and wears a full hero body.
import { Abilities } from './abilities.js';
import { Player } from './player.js';
import { ClipHands } from './hands.js';
import { Hero } from './body.js';
import { ELEMENTS } from '../game/progression.js';
import { V, damp } from '../core/util.js';

export class Mage {
  constructor(game, unit, el, o = {}) {
    this.g = game; this.unit = unit; this.pos = unit.pos; this.vel = unit.vel; this.team = unit.team; this.el = el; this.prog = o.prog; this.powK = o.powK ?? 1; this.maxEn = this.en = o.en ?? 160; this.ghost = !!o.ghost; this.enWait = 0;
    this.eye = V(); this.dir = V(0, 0, 1); this.fwd = this.dir; this.flat = V(0, 0, 1); this.right = V(-1, 0, 0); this.wish = V(); this.yaw = (unit.yaw || 0) + Math.PI; this.pitch = 0; this.avail = {}; for (const k of ELEMENTS) this.avail[k] = true;
    this.third = 1; this.camD = 6; this.castGlow = 0; this.trauma = 0; this.fovKick = 0; this.inv = 0; this.hurtT = 9; this.lookX = 0; this.land = 0; this.sy = 0; this.dashT = 0; this.armorT = 0; this.overdrive = 0; this.surgeT = 0; this.wardT = 0; this.shieldUp = false; this.swim = false; this.boost = false; this.stun = 0;
    this.hands = new ClipHands(this); this.body = new Hero(game, { npc: true, person: o.person, eye: o.eye, scale: o.scale }); this.abil = new Abilities(game, this); this.body.setElement(el); this.body.yaw = unit.yaw || 0;
  }
  get unitFor() { return this.unit; }
  get dead() { return this.unit.dead; } get hp() { return this.unit.hp; } get maxHp() { return this.unit.maxHp; } get st() { return this.unit.st; }
  get flying() { return !!this.unit.flying; } get grounded() { return !this.unit.air && !this.unit.flying; } set grounded(v) { if (!v && !this.unit.flying) { this.unit.air = true; this.unit.hop = true; this.unit.airT = 0; } }
  get downed() { return this.unit.state === 'down'; } get heldBy() { return this.unit.heldT > 0; } get locked() { const u = this.unit; return u.st.freeze > 0 || u.st.stun > 0 || u.state === 'down' || u.heldT > 0 || u.stag > 0 || u.air && !u.hop; }
  get engaged() { return this.unit.state !== 'idle'; }
  punch() { } launch() { } heal(n) { this.unit.heal(n); }
  aim(max) { return Player.prototype.aim.call(this, max); }
  look() { const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch); this.flat.set(-sy, 0, -cy); this.right.set(cy, 0, -sy); this.dir.set(-sy * cp, Math.sin(this.pitch), -cy * cp); this.eye.set(this.pos.x, this.pos.y + 1.62, this.pos.z); }
  frame(dt) {
    this.look(); this.sy = this.grounded ? damp(this.sy || this.pos.y, this.pos.y, 18, dt) : this.pos.y; if (Math.abs(this.sy - this.pos.y) > 1) this.sy = this.pos.y; this.inv -= dt; this.hurtT += dt; this.overdrive -= dt; if (this.armorT > 0) this.armorT -= dt; this.hands.armor = damp(this.hands.armor, this.armorT > 0 ? 1 : 0, 6, dt); this.wardT -= dt; if (!this.ghost) this.en = Math.min(this.maxEn, this.en + (this.enR ?? 17) * dt);
    const w = this.g.level.water; this.swim = !!w && !this.flying && !w.iceAt(this.pos.x, this.pos.z) && this.pos.y < w.y - .95; this.hands.update(dt); this.body.update(dt, this); this.abil.drive(dt);
  }
  dispose() { this.abil.cancel(); this.body.dispose(); }
}
