// Friendly characters: the warden's echo and the villagers of Emberford.
import * as THREE from 'three';
import { Humanoid } from '../enemies/rigs.js';
import { FOLK, DUSK, SAGE } from '../enemies/person.js';
import { PAL, T } from '../fx/fx.js';
import { V, rand, damp, angDiff, clamp } from '../core/util.js';

export class NPC {
  constructor(game, kind, x, z, o = {}) {
    this.g = game; this.kind = kind; const i = o.i ?? Math.random() * 20 | 0, w = kind === 'warden'; this.rig = new Humanoid(w ? { person: SAGE, glow: 0x66d0ff, glowK: .5, eye: 0xbff0ff, ghost: 0x123c70, scale: 1.04 } : { person: o.person || (game.level?.def.film ? DUSK : FOLK)[i % FOLK.length], scale: o.scale ?? rand(.94, 1.02) });
    this.pos = V(x, o.y ?? game.level.ground(x, z, game.level.h(x, z) + 2.4, 1).h, z); this.vel = V(); this.yaw = o.yaw ?? 0; this.st = { freeze: 0, burn: 0 }; this.stag = 0; this.state = 'idle'; this.dead = false; this.to = null; this.t = rand(9); this.look = 0; this.faceP = o.face ?? true; game.scene.add(this.rig.root); this.crouch = o.crouch; this.a = w ? 0 : 1;
  }
  walk(x, z, sp = 3.4) { this.to = [x, z, sp]; }
  update(dt) {
    this.t += dt; const L = this.g.level, p = this.pos; if (this.to) { const dx = this.to[0] - p.x, dz = this.to[1] - p.z, d = Math.hypot(dx, dz); if (d < .6) { this.to = null; this.vel.set(0, 0, 0); } else { this.vel.set(dx / d * this.to[2], 0, dz / d * this.to[2]); this.yaw += clamp(angDiff(this.yaw, Math.atan2(dx, dz)), -7 * dt, 7 * dt); } p.addScaledVector(this.vel, dt); L.collide(p, .4, 1.7, .5); p.y = damp(p.y, L.ground(p.x, p.z, p.y + .8, .9).h, 14, dt); } else { this.vel.multiplyScalar(.8); if (this.faceP) { const P = this.g.player.pos; this.yaw += clamp(angDiff(this.yaw, Math.atan2(P.x - p.x, P.z - p.z)), -2.5 * dt, 2.5 * dt); } }
    const r = this.rig.root; r.position.copy(p); r.rotation.y = this.yaw; if (this.kind === 'warden') { r.position.y += .16 + Math.sin(this.t * 1.4) * .06; if (r.visible) { this.g.fx.light(V(p.x, p.y + 1.5, p.z), PAL.ice.light, 1.6, 6); if (Math.random() < dt * 22) this.g.fx.p.emit(p.x + rand(-.4, .4), p.y + rand(.1, 1.8), p.z + rand(-.4, .4), rand(-.1, .1), rand(.2, .7), rand(-.1, .1), rand(.8, 1.6), .035, .01, T.GLOW, PAL.ice.hot, PAL.ice.cool); } } this.lean = this.crouch ? .9 : 0; this.shout = this.talk ? Math.abs(Math.sin(this.t * 8.1)) * .20 + Math.abs(Math.sin(this.t * 12.7))* .10 : 0; this.rig.update(dt, this); this.tk = damp(this.tk || 0, this.talk ? 1 : 0, 6, dt); if (this.tk > .02) this._gesture(this.tk); 

  }
  /** Hands that help the words along. */
  _gesture(k) { const R = this.rig, t = this.t, a = Math.sin(t * 2.3) * .5 + Math.sin(t * 3.7) * .3, b = Math.sin(t * 1.9 + 2) * .5, w = k * .85, m = k * clamp(b * 1.4 + .3); R._aim('RightArm', [-.42, -.86, .34 + a * .1], w); R._aim('RightForeArm', [-.22 + a * .3, .18 + a * .34, .92], w); R._aim('LeftArm', [.42, -.92, .2], m); R._aim('LeftForeArm', [.22 - b * .3, .02 + b * .3, .95], m); R._twist('Head', Math.sin(t * 2.9) * .05 * k, Math.sin(t * 1.3) * .08 * k, 0); }
  /** Spirit dissolves into or gathers from motes. */
  fade(on) { const c = this.pos.clone().setY(this.pos.y + 1.1), F = this.g.fx; this.rig.root.visible = on; F.explosion(c, .6, 'ice'); for (let i = 0; i < 40; i++) F.p.emit(c.x + rand(-.4, .4), c.y + rand(-1, .8), c.z + rand(-.4, .4), rand(-1, 1), rand(.5, 3), rand(-1, 1), rand(.8, 2), .05, .01, T.GLOW, PAL.ice.hot, PAL.ice.cool, -.4); this.g.audio.play('relic', c, .4); }
  remove() { this.rig.dispose(); }
}
