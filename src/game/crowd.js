// Townsfolk who live their day around the player: they stroll, stop, chat in pairs and run from a fight.
import { NPC } from './npc.js';
import { V, rand, clamp, TAU } from '../core/util.js';

export class Crowd {
  constructor(game, L) { this.g = game; this.L = L; const q = game.quality.grass; this.max = L.def.folk ? Math.round(L.def.folk * (q >= .9 ? 1 : q >= .5 ? .6 : 0)) : 0; this.list = []; this.t = 0; this.i = 0; this.probe = V(); }
  /** A straight, dry, level walk between two points. */
  clear(x0, z0, x1, z1) {
    const L = this.L, d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 1.1), p = this.probe; let h = null; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, y = L.ground(x, z, (h ?? L.h(x, z)) + .6, .7).h; if (h !== null && Math.abs(y - h) > .75 || L.def.water !== undefined && y < L.def.water + .25) return null; h = y; p.set(x, y, z); L.collide(p, .5, 1.7, .5); if (Math.hypot(p.x - x, p.z - z) > .06) return null; } return h;
  }
  spot(c, a, b, f) { for (let i = 0; i < 7; i++) { const q = rand(TAU), r = rand(a, b), x = c.x + Math.cos(q) * r, z = c.z + Math.sin(q) * r; if (f && f.x * Math.cos(q) + f.z * Math.sin(q) > .35) continue; if (this.L.def.folkAt && !this.L.def.folkAt(x, z)) continue; const y = this.L.h(x, z); if (Math.abs(y - c.y) < 9 && this.clear(x - .6, z, x + .6, z) !== null) return [x, z]; } return null; }
  update(dt) {
    if (!this.max || this.g.state === 'menu') return; const g = this.g, P = g.player.pos, film = g.cine.active, busy = !film && !!(g.enemies.list.some(e => !e.dead && e.state !== 'wait' && e.pos.distanceToSquared(P) < 3600) || g.trial?.task || g.arena);
    if (!film && (this.t -= dt) < 0) {
      this.t = .3; const C = g.camera, first = !this.list.length, up = P.y - this.L.h(P.x, P.z) > 26; if (!busy && !up && this.list.length < this.max) { const s = this.spot(P, first ? 7 : 20, 38, this.ready ? C.getWorldDirection(V()) : null); if (s) this.join(s); }
      for (const n of [...this.list]) { const d = Math.hypot(n.pos.x - P.x, n.pos.z - P.z); if (d > 62 || up && d > 20 || busy && d > 24) { n.remove(); this.list.splice(this.list.indexOf(n), 1); } }
    }
    for (const n of this.list) {
      if (busy && !n.flee) { n.flee = true; const a = Math.atan2(n.pos.z - P.z, n.pos.x - P.x); for (const o of [0, .6, -.6, 1.2, -1.2, 2]) { const x = n.pos.x + Math.cos(a + o) * 16, z = n.pos.z + Math.sin(a + o) * 16; if (o === 2 || this.clear(n.pos.x, n.pos.z, x, z) !== null) { n.walk(x, z, 5.4); break; } } } else if (!busy && n.flee && !n.to) n.flee = false;
      n.rest -= dt; const near = Math.hypot(n.pos.x - P.x, n.pos.z - P.z); n.faceP = !n.mate && near < 4.5; if (n.mate && !n.to) { const m = n.mate; n.face(m.pos, dt); }
      if (!n.to && !n.flee && n.rest < 0 && !(near < 3.2)) { n.mate = null; if (Math.random() < .3) n.rest = rand(3, 8); else for (let i = 0; i < 5; i++) { const a = n.yaw + rand(-1.3, 1.3) * (1 + i), r = rand(7, 17), x = n.pos.x + Math.sin(a) * r, z = n.pos.z + Math.cos(a) * r; if (this.L.def.folkAt && !this.L.def.folkAt(x, z)) continue; if (this.clear(n.pos.x, n.pos.z, x, z) !== null) { n.walk(x, z, n.pace); n.rest = rand(1, 6); break; } } }
      // people slow down for each other and step aside for the hero
      for (const m of this.list) if (m !== n) { const dx = n.pos.x - m.pos.x, dz = n.pos.z - m.pos.z, d = Math.hypot(dx, dz); if (d < .9 && d > .01) { n.pos.x += dx / d * dt; n.pos.z += dz / d * dt; } } if (near < .8 && near > .01) { n.pos.x += (n.pos.x - P.x) / near * dt * 2; n.pos.z += (n.pos.z - P.z) / near * dt * 2; } n.update(dt);
    }
  }
  join(s) {
    const add = (x, z, o) => { const n = new NPC(this.g, 'folk', x, z, { i: this.i++, ...o }); n.pace = rand(1.15, 1.6); n.rest = rand(0, 3); n.faceP = false; n.face = (p, dt) => { let a = Math.atan2(p.x - n.pos.x, p.z - n.pos.z) - n.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); n.yaw += clamp(a, -3 * dt, 3 * dt); }; this.list.push(n); return n; };
    const a = add(s[0], s[1], { yaw: rand(TAU) }); if (Math.random() < .45 && this.list.length < this.max && this.clear(s[0], s[1], s[0] + 1.25, s[1]) !== null) { const b = add(s[0] + 1.25, s[1], { yaw: -Math.PI / 2 }); a.yaw = Math.PI / 2; a.mate = b; b.mate = a; a.rest = b.rest = rand(9, 22); }
  }
  /** Fill the street before the first picture is shown. */
  fill() { if (!this.max) return; for (let i = 0; i < 40 && this.list.length < this.max; i++) { const s = this.spot(this.g.player.pos, 6, 34); if (s) this.join(s); } this.ready = true; }
  clearAll() { this.list.forEach(n => n.remove()); this.list = []; }
}
