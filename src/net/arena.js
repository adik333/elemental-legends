// The fight itself: seats, spawns, blows travelling between machines, score, sky and the ring of light around it all.
import * as THREE from 'three';
import { ELEMENTS, MASTER } from '../game/progression.js';
import { LEVELS } from '../world/levels.js';
import { G, NOISE } from '../core/shaderlib.js';
import { PAL } from '../fx/fx.js';
import { V, clamp, rand, TAU } from '../core/util.js';
import { Fighter, AB, ELS, STAT, F } from './fighter.js';
import { int, BOTS } from './words.js';

/** Where friends meet. c centre, R radius of the ring, a the two camps. */
export const MAPS = [
  { map: 7, name: 'Great Circle of Solara', art: '7a', c: [0, 118], R: 70, a: [[-27, 118], [27, 118]], y: 18 },
  { map: 7, name: 'Palace Terrace', art: '7b', c: [0, 42], R: 50, a: [[-30, 34], [30, 34]], y: 34 },
  { map: 2, name: 'Emberford Square', c: [0, 0], R: 62, a: [[0, -44], [0, 44]] },
  { map: 4, name: 'Drowned Plaza', c: [0, -100], R: 54, a: [[-19, -100], [19, -100]], y: 1.8 },
  { map: 6, name: 'Crown of Fire', c: [0, 0], R: 50, a: [[-22, 0], [22, 0]], y: 10.4 },
  { map: 3, name: 'Hall of Oram', c: [0, -96], R: 44, a: [[0, -122], [0, -70]] },
  { map: 5, name: 'Court of Kaer', c: [0, 8], R: 54, a: [[-30, 8], [30, 8]] },
  { map: 1, name: 'Whispering Ring', c: [0, -95], R: 48, a: [[-18, -95], [18, -95]] },
];
export const goal = c => c.k ? 3 : c.z * 6;
const SKY = ['comet', 'moon', 'storm'], KN = ['blood', 'air', 'storm'], r1 = v => Math.round(v * 10), r3 = v => Math.round(v * 1000), OURS = 0x35c8ff, THEIRS = 0xff4a34;

export class Arena {
  constructor(game, party) { this.g = game; this.P = party; this.id = party.h.g; this.cfg = { ...party.h.c }; this.map = MAPS[this.cfg.m]; this.prog = MASTER; this.units = []; this.grabs = []; this.log = []; this.t = 0; this.live = false; this.round = 0; this.ph = 0; this.skyT = 45; this.side = 0; this.streak = 0; this.streakT = -9; }
  get h() { return this.P.h; } get frozen() { return this.ph < 3; } get peace() { return this.ph !== 3; }
  mayUse(el) { return el === this.mage; }
  say(...e) { this.P.say(...e); }
  slotOf(by) { return by ? by.slot ?? by.unit?.slot ?? -1 : -1; }
  teamOf(i) { return i / this.cfg.z | 0; }
  get mine() { return this.units[this.seat]; }

  // ---- arriving ------------------------------------------------------------
  enter() {
    const g = this.g; g.ui.show('loading'); g.ui.loadingArena(this); g.state = 'loading'; g.input.unlock(); g.input.active = false; const go = () => {
      if (g.party !== this.P) return; g.arena?.dispose(); const P = g.player; g.scripts.stop(); g.cine.abort(); g.mission?.dispose(); g.mission = null; g.trial = null; g.sealed = null; g.usedLevel = true; g.godMode = false; g.prog.free = false; g.prog.granted = null; g.timeScale = 1; g.slow = 0; g.dying = false; g.audio.mute = false; g.stats = { casts: 0, taken: 0, dealt: 0, kills: 0, time: 0, dodges: 0, reactions: 0, xp: 0, lvl: 1 }; g.arena = this; this.mage = ELEMENTS[this.P.el]; g.loadLevel(this.map.map - 1); g.enemyLevel = 1; P.freeFly = false; P.reset(); P.third = P.wantThird ? 1 : 0; g.body.menu = false; g.body.show(0); g.ui.objective(''); g.ui.boss(null);
      const L = g.level, [cx, cz] = this.map.c, R = this.map.R; this.base = this.camps0(); this.y0 = (this.base[0].y + this.base[1].y) / 2; this.stage(L, cx, cz, R); this.sync(); this.units.forEach(u => u && this.place(u)); P.el = null; P.abil.select(this.mage); g.ui.element(this.mage); g.hands.setElement(this.mage); P.onCast = (id, c, ph) => { if (g.arena === this) this.cast(P, id, c, ph); }; g.audio.music(LEVELS[this.map.map - 1].music); g.bossMusic = true; g.zinst = true; g._zones(1); g.zinst = false; G.uPlayer.value.copy(P.pos); for (let i = 0; i < 20; i++) { L.update(.1, P.pos); g.fx.update(.1); }
      P.dir.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); g.camera.position.copy(P.pos).y += 3; g.camera.rotation.set(-.1, P.yaw, 0, 'YXZ'); g.camera.updateMatrixWorld(); g._warmArts(); for (const u of this.units) if (u?.f) u.f.animate(.016); try { g.render(); } catch (e) { console.warn(e); } this.live = true; this.P.loaded = this.id; g.audio.start(); g.play(); g.ui.arenaOn?.(this);
    }; g.test ? go() : setTimeout(go, 160);
  }
  camps0() { return this.map.a.map(([x, z]) => this.spot(x, z, 6)); }
  /** What this battle adds to the land: here a round of light nobody can leave. */
  stage(L, cx, cz, R) { const top = this.y0 + 80, me = this, P = this.g.player; L.bounds = p => { const x = p.x - cx, z = p.z - cz, d = Math.hypot(x, z); if (d > R) { p.x = cx + x * R / d; p.z = cz + z * R / d; if (p === P.pos) me.touch(p); } if (p.y > top) p.y = top; }; this._ring(L, cx, cz, R); }
  /** A body for a seat that is not mine. */
  body(n, b) { return new Fighter(this.g, n.i, ELEMENTS[n.el], n.team, { x: b.x, z: b.z, y: b.y, d: this.cfg.d }); }
  /** Free, dry, open ground near a point. */
  spot(x, z, r = 5) {
    const L = this.g.level, y0 = this.map.y ?? L.ground(x, z, L.h(x, z) + 2.5, 1).h, q = V(), w = V(); let y = L.ground(x, z, y0 + 2.5, 1).h; for (let i = 0; i < 40; i++) { const a = rand(TAU), k = i ? Math.sqrt(Math.random()) * r * (1 + i * .03) : 0, X = x + Math.cos(a) * k, Z = z + Math.sin(a) * k, h = L.ground(X, Z, y0 + 2.5, 1).h; if (Math.abs(h - y0) > 4 || L.water && h < L.water.y - .3 || L.def.lava !== undefined && h < L.def.lava + 1) continue; q.set(X, h, Z); w.copy(q); L.collide(w, .7, 1.8, .4); if (w.distanceTo(q) > .2 || Math.hypot(X - this.map.c[0], Z - this.map.c[1]) > this.map.R - 3) continue; return q.clone(); } return V(x, y, z);
  }
  /** Seats follow the host's list; a seat keeps its body when it passes between a friend and a bot. */
  sync() {
    const P = this.P, ro = this.h.ro, my = P.seatOf(P.me), z = this.cfg.z, side = my >= 0 ? my / z | 0 : this.side; if (side !== this.side || my !== this.seat && this.units.length) for (let i = 0; i < 10; i++) this.drop(i); this.side = side; this.seat = my;
    for (let i = 0; i < z * 2; i++) {
      const s = ro[i], id = s?.[0], me = i === my, el = me ? this.P.el : s?.[1] ?? 0, u = this.units[i]; if (!s || id === '') { this.drop(i); continue; } const own = me || !id && P.iHost;
      if (!u || u.el !== el || u.me !== me) { const keep = u?.obj && !u.obj.dead ? u.obj.pos.clone() : null; this.drop(i); const n = this.units[i] = { i, el, me, key: ELEMENTS[el], team: (i / z | 0) === side ? 0 : 1, res: 0 }; if (me) { n.obj = this.g.player; n.obj.slot = i; } else { const b = keep || this.base[i / z | 0]; n.f = n.obj = this.body(n, b); if (!keep && this.live) this.place(n); } }
      const n = this.units[i], src = id ? P.who.get(id) : P.who.get(P.hostId); n.id = id; n.human = !!id; n.name = id ? P.find(id)?.n || n.name || 'Guest' : BOTS[i]; n.own = own; if (n.f) { n.f.name = n.name; n.f.setNet(!own, src); if (own && n.f.dead && !n.res) n.res = 3; }
    }
  }
  owners() { if (this.live) this.sync(); }
  drop(i) { const u = this.units[i]; if (!u) return; this.units[i] = null; this.grabs[i] = null; if (u.f) { const E = this.g.enemies; E.list = E.list.filter(e => e !== u.f); E.allies = E.allies.filter(e => e !== u.f); u.f.remove(); } }
  /** Put a fighter of ours back into the world beside its camp. */
  place(u) {
    const t = this.teamOf(u.i); let b = this.base[t]; if (this.ph === 3) { const near = (q, tm) => this.units.filter(o => o && !o.obj.dead && this.teamOf(o.i) !== tm && Math.hypot(o.obj.pos.x - q.x, o.obj.pos.z - q.z) < 15).length; if (near(b, t) > 1 && near(this.base[1 - t], t) < 1) b = this.base[1 - t]; } const a = (u.i % this.cfg.z) / this.cfg.z * TAU, p = this.spot(b.x + Math.cos(a) * 3.4, b.z + Math.sin(a) * 3.4, 3.5), yaw = Math.atan2(-(this.map.c[0] - p.x), -(this.map.c[1] - p.z)); u.res = 0;
    if (u.me) { const P = this.g.player; if (this.live && this.P.el !== ELEMENTS.indexOf(this.g.settings.mage)) { this.P.pick = null; u.el = this.P.el; u.key = this.mage = ELEMENTS[u.el]; } P.reset(); P.abil.select(this.mage); P.spawn(p.x, p.z, yaw, p.y); P.inv = 2; P.lastBy = null; P.roll = 0; this.g.body.capeInit = false; this.g.ui.hud(true); this.g.post.damage = 0; } else u.f.rise(p, yaw + Math.PI); if (this.live) this._flare(p, u.key);
  }
  _flare(p, el) { const F = this.g.fx, C = PAL[el]; F.ring(p.clone().add(V(0, .25, 0)), 5, C.c, .7, .2); F.explosion(p.clone().add(V(0, .4, 0)), 1.1, el); F.flash(p.clone().add(V(0, 1.4, 0)), C.light, 14, 9, .5); this.g.audio.play('portal', p, .7); }

  // ---- every frame -----------------------------------------------------------
  update(dt) {
    const g = this.g, h = this.h; if (!h) return; this.t += dt; const was = this.ph, R = this.round; if (this.P.iHost) this.lead(dt); else if (h.t > 0) h.t = Math.max(0, h.t - dt); this.ph = h.ph; this.round = h.R; const key = h.ro.map(s => s.join()).join(';') + this.P.iHost; if (key !== this.key) { this.key = key; this.sync(); }
    if (this.ph === 2 && (was !== 2 || R !== h.R)) this.units.forEach(u => u?.own && this.place(u)); if (this.ph !== was) this.turn(was); if (this.ph === 5) return;
    for (const u of this.units) if (u?.own && u.obj.dead && u.res > 0 && this.ph === 3 && !this.cfg.k) { u.res -= dt; if (u.res <= 0) this.place(u); }
    // held by someone far away
    const now = performance.now(); for (const c of this.units) if (c?.f?.net) { const s = c.f.buf.at(-1), q = s?.g; c.f.prey = q ? this.units[q.v]?.obj : null; if (q && now - (c.f.src?.seen || 0) < 400 && this.ph === 3) { const v = this.units[q.v]; if (v?.own && v.team !== c.team) v.obj.hold(q.w, dt, q.k, c.f.mage); } }
    if (this.streakT > 0 && (this.streakT -= dt) <= 0) this.streak = 0; this._sky(); this._glow(dt); const me = this.mine; if (me && me.obj.dead && this.cfg.k) this._watch(dt);
  }
  turn(was) {
    const U = this.g.ui, A = this.g.audio; if (this.ph === 2) { A.play('stinger', null, .6); if (this.round > 1) U.toast(`Round ${this.round}`, ''); } if (this.ph === 3) { U.toast('Fight', ''); A.play('levelup', null, .8); this.skyT = 38; }
    if (this.ph === 4) { const s = this.h.sc, l = this.last || [0, 0], w = s[0] > l[0] ? 0 : s[1] > l[1] ? 1 : -1; U.toast(w < 0 ? 'A drawn round' : w === this.side ? 'Round won' : 'Round lost', ''); A.play(w === this.side ? 'levelup' : 'stinger'); } if (this.ph !== 3) this.last = [...this.h.sc]; if (this.ph === 5) this.finish();
  }
  /** Only the host runs the clock, counts the falls and turns the sky. */
  lead(dt) {
    const h = this.h, c = this.cfg, U = this.units; h.t = Math.max(0, h.t - dt); if (h.ph === 1) { if (h.t <= 0 || this.P.people.every(p => p.ld === this.id || this.P.seatOf(p.id) < 0)) { h.ph = 2; h.t = 5; } }
    else if (h.ph === 2) { if (h.t <= 0) { h.ph = 3; h.t = c.k ? 150 : 420; } }
    else if (h.ph === 3) {
      if (!c.k) { if (h.t <= 0 || Math.max(...h.sc) >= goal(c)) return this.end(); } else { const al = [0, 0], hp = [0, 0], n = [0, 0]; for (const u of U) if (u) { const t = this.teamOf(u.i); n[t]++; if (!u.obj.dead) { al[t]++; hp[t] += u.obj.hp; } } this.alT = !al[0] || !al[1] ? (this.alT || 0) + dt : 0; if (this.alT > .5 || h.t <= 0) { this.alT = 0; const w = al[0] && !al[1] ? 0 : al[1] && !al[0] ? 1 : h.t <= 0 ? hp[0] > hp[1] ? 0 : 1 : -1; if (w >= 0) h.sc = h.sc.map((s, i) => s + (i === w ? 1 : 0)); h.ph = 4; h.t = 4; } }
      if (c.s === 0) { if (h.k[0] >= 0) { h.k[1] -= dt; if (h.k[1] <= 0) { h.k = [-1, 0]; this.skyT = rand(34, 50); } } else if ((this.skyT -= dt) <= 0) { this.bag = this.bag?.length ? this.bag : [0, 1, 2].sort(() => Math.random() - .5); h.k = [this.bag.pop(), 28]; } } else h.k = c.s < 4 ? [c.s - 1, 900] : [-1, 0];
    } else if (h.ph === 4) { if (h.t <= 0) { if (Math.max(...h.sc) >= goal(c)) return this.end(); h.R++; h.ph = 2; h.t = 4; h.k = c.s && c.s < 4 ? h.k : [-1, 0]; } }
  }
  end() { const h = this.h, [a, b] = h.sc; h.w = a > b ? 0 : b > a ? 1 : 2; h.ph = 5; h.t = 0; this.ph = 5; this.finish(); }
  finish() { if (this.over) return; this.over = true; const g = this.g; this.table = this.standing(); g.state = 'results'; g.input.active = false; g.input.unlock(); g.bossMusic = false; g.audio.play(this.h.w === this.side ? 'levelup' : 'stinger'); g.audio.loop('fly', null, 0); g.audio.loop('flyw', null, 0); g.player.abil.cancel(); g.post.damage = 0; g.ui.show('arenaEnd'); }
  standing() { return this.units.filter(Boolean).map(u => ({ i: u.i, name: u.name, me: u.me, human: u.human, key: u.key, team: u.team, k: this.h.st[u.i]?.[0] || 0, d: this.h.st[u.i]?.[1] || 0, dead: u.obj.dead })).sort((a, b) => b.k - a.k || a.d - b.d); }
  _sky() { const C = this.g.celest, [k, left] = this.h.k, want = this.ph >= 2 && this.ph < 5 ? SKY[k] : null; if (want) { if (C.kind !== want && !(C.queue?.[0] === want)) C.start(want, Math.max(4, left), { turn: .3, hold: left > 800 }); } else if (C.kind && C.dir > 0) C.stop(); }
  /** Fallen in a round without returns: look over a friend's shoulder. */
  _watch(dt) { this.wT = (this.wT || 0) + dt; if (this.wT < 1.8) return; const L = this.units.filter(u => u && !u.me && !u.obj.dead), f = L.filter(u => u.team === 0), T = (f.length ? f : L)[0]; if (!T) return; const c = this.g.camera, o = T.obj, y = T.f?.mage.yaw ?? 0, w = this._w ||= V(), q = o.pos; w.set(q.x + Math.sin(y) * 5.4, q.y + 3.2, q.z + Math.cos(y) * 5.4); this._cp = this._cp && this._cp.distanceTo(w) < 30 ? this._cp.lerp(w, 1 - Math.exp(-dt * 5)) : w.clone(); c.position.copy(this._cp); c.lookAt(q.x, q.y + 1.3, q.z); }

  // ---- telling and hearing ------------------------------------------------
  cast(u, id, c, ph) { const M = u.mage || u, i = AB.indexOf(id), d = M.dir; this.say('c', u.slot, i, ph, Math.round((c || 0) * 100), r3(Math.atan2(-d.x, -d.z)), r3(Math.asin(clamp(d.y, -1, 1)))); }
  strike(f, from, o) {
    const d = o.dir || V(), fl = (o.tick ? 1 : 0) | (o.grab ? 2 : 0) | (o.bind ? 4 : 0), now = performance.now(), last = this.P.q.at(-1); if (o.tick && last && last[0] > this.P.sent && last[2][0] === 'h' && last[2][1] === f.slot && last[2][2] === from && last[2][13] === fl && now - last[1] < 60) { last[2][3] += r1(o.dmg); return; }
    this.say('h', f.slot, from, r1(o.dmg), Math.max(0, ELS.indexOf(o.el)), Math.round(d.x * 100), Math.round(d.y * 100), Math.round(d.z * 100), Math.round(o.knock || 0), Math.round(o.lift || 0), Math.round(Math.min(255, o.poise ?? 10)), Math.max(0, STAT.indexOf(o.status || null)), Math.round((o.stunT || 0) * 10), fl);
  }
  owns(r, i) { const u = this.units[i]; return !!u && (u.id ? u.id === r.id : r.id === this.P.hostId); }
  hear(r, e) {
    if (!this.live) return; const [, k, a, b, c, d, f, g, h, i, j, l, m, n, o] = e, u = this.units[int(a, 0, 9)]; if (!u) return;
    if (k === 'c') { if (u.f?.net && this.owns(r, u.i)) u.f.remote(AB[int(b, 0, AB.length - 1)], int(c, 0, 3), int(d, 0, 100) / 100, int(f, -9999, 9999) / 1000, int(g, -1560, 1560) / 1000); return; }
    if (k === 'd') { if (this.owns(r, u.i)) this.fallen(u.i, int(b, -1, 9, -1), int(c, 0, 8)); return; }
    if (!u.own || this.peace || u.obj.dead) return; // the rest is for my own fighters only
    if (k === 'h') { const v = this.units[int(b, 0, 9)]; if (!v || v.team === u.team || !this.owns(r, v.i) || !v.f) return; const fl = int(o, 0, 7); u.obj.damage({ by: v.f.mage, dmg: int(c, 0, 4200) / 10, el: ELS[int(d, 0, ELS.length - 1)], dir: V(int(f, -100, 100) / 100, int(g, -100, 100) / 100, int(h, -100, 100) / 100), knock: int(i, 0, 40), lift: int(j, 0, 30), poise: int(l, 0, 255), status: STAT[int(m, 0, 4)], stunT: int(n, 0, 40) / 10, tick: !!(fl & 1), grab: !!(fl & 2), bind: !!(fl & 4) }); return; }
    if (k === 'e') { if (this._side(r) === u.team) u.obj.heal(int(b, 0, 300)); return; } if (this._side(r) === u.team) return;
    if (k === 'f') u.obj.fling(V(int(b, -600, 600) / 10, int(c, -600, 600) / 10, int(d, -600, 600) / 10), () => { }); else if (k === 'i') { const v = V(int(b, -400, 400) / 10, int(c, -200, 200) / 10, int(d, -400, 400) / 10); if (!u.obj.flying) { u.obj.vel.add(v); if (u.me) { if (v.y > 1) u.obj.grounded = false; } else { u.obj.lunge = .12; u.obj.thrown = .5; if (v.y > 1) { u.obj.air = true; u.obj.airT = 0; } } } } else if (k === 'l') u.obj.levitate(int(b, 0, 200) / 100); else if (k === 'm') u.obj.slam();
  }
  _side(r) { const i = this.units.findIndex(u => u?.id === r.id); return i >= 0 ? this.units[i].team : r.id === this.P.hostId ? -1 : -2; }
  state(r, d, T, now) { if (!this.live) return; const one = s => { if (!Array.isArray(s)) return; const u = this.units[int(s[0], 0, 9)]; if (!u?.f?.net || !this.owns(r, u.i)) return; const n = (i, k, lo = -1e6, hi = 1e6) => int(s[i], lo, hi) / k, L = this.map; u.f.src = r; u.f.hear({ T, p: V(n(1, 100), n(2, 100), n(3, 100)), v: V(n(4, 10, -2000, 2000), n(5, 10, -2000, 2000), n(6, 10, -2000, 2000)), yaw: n(7, 1000, -9999, 9999), pitch: n(8, 1000, -1560, 1560), hp: int(s[9], 0, 9999), f: int(s[10], 0, 65535), g: s.length > 14 ? { v: int(s[11], 0, 9), w: V(n(12, 10), n(13, 10), n(14, 10)), k: KN[int(s[15], 0, 2)] } : null }); }; one(d.s); if (Array.isArray(d.b) && r.id === this.P.hostId) d.b.slice(0, 10).forEach(one); }
  /** What I tell the others about everyone I move. */
  pack() {
    if (!this.live) return null; for (const u of this.units) if (u?.f?.net) { const f = u.f; if (f.imp.lengthSq() > .06) { this.say('i', u.i, r1(f.imp.x), r1(f.imp.y), r1(f.imp.z)); f.imp.set(0, 0, 0); } if (f.mend >= 1) { this.say('e', u.i, Math.round(f.mend)); f.mend = 0; } }
    const now = performance.now(), one = u => { const o = u.obj, M = u.f ? u.f.mage : o, s = o.st, d = M.dir, fl = (o.dead ? F.dead : 0) | (o.flying ? F.fly : 0) | ((u.me ? !o.grounded && !o.swim : o.air) ? F.air : 0) | ((u.me ? o.boosted : M.boost) ? F.boost : 0) | (o.heldT > 0 ? F.held : 0) | (s.freeze > 0 ? F.frozen : 0) | ((u.me ? o.stun : s.stun) > 0 ? F.stun : 0) | (M.armorT > 0 ? F.armor : 0) | (M.shieldUp ? F.shield : 0) | (M.surgeT > 0 ? F.surge : 0) | (M.wardT > 0 ? F.ward : 0) | (s.burn > 0 ? F.burn : 0) | (s.wet > 0 ? F.wet : 0) | (M.overdrive > 0 ? F.over : 0) | (o.state === 'down' ? F.down : 0) | (o.flung ? F.flung : 0); const a = [u.i, Math.round(o.pos.x * 100), Math.round(o.pos.y * 100), Math.round(o.pos.z * 100), r1(o.vel.x), r1(o.vel.y), r1(o.vel.z), r3(Math.atan2(-d.x, -d.z)), r3(Math.asin(clamp(d.y, -1, 1))), Math.max(0, Math.round(o.hp)), fl], q = this.grabs[u.i]; if (q && now - q.at < 200) a.push(q.v, r1(q.w.x), r1(q.w.y), r1(q.w.z), Math.max(0, KN.indexOf(q.kind))); return a; };
    return { s: this.mine ? one(this.mine) : null, b: this.units.filter(u => u?.f && u.own).map(one) };
  }

  // ---- falls and score -------------------------------------------------------
  onDead(e, o) { const u = this.units[e.slot]; if (!u || !u.own || u.obj !== e) return; let k = this.slotOf(o?.by || e.lastBy); if (k < 0 || k === u.i) k = e.lastFrom ?? -1; if (k >= 0 && this.units[k]?.team === u.team) k = -1; const el = Math.max(0, ELS.indexOf(o?.by?.el || this.units[k]?.key || 'none')); u.res = 5; this.wT = 0; this.say('d', u.i, k, el); this.fallen(u.i, k, el); if (u.me) this.g.ui.arenaFell?.(this.units[k]); }
  fallen(v, k, el) {
    const h = this.h, V0 = this.units[v], K = this.units[k]; if (!V0) return; this.log.push({ v: V0.name, vt: V0.team, k: K?.name || '', kt: K?.team, el: K?.key || ELS[el], t: this.t, me: V0.me || K?.me }); if (this.log.length > 6) this.log.shift(); if (this.P.iHost && h.ph === 3) { const bump = (i, j) => { h.st = h.st.map((s, q) => q === i ? [s[0] + (j ? 0 : 1), s[1] + (j ? 1 : 0)] : s); }; while (h.st.length < this.cfg.z * 2) h.st = [...h.st, [0, 0]]; bump(v, 1); if (K) bump(k, 0); if (!this.cfg.k) { const t = 1 - this.teamOf(v); h.sc = h.sc.map((s, i) => s + (i === t ? 1 : 0)); } }
    if (K?.me) { this.g.stats.kills++; this.streak++; this.streakT = 9; this.g.ui.kill(); this.g.player.heal(60); const s = this.streak; this.g.ui.toast(s === 1 ? 'Down' : s === 2 ? 'Two in a row' : s === 3 ? 'Three in a row' : 'Unstoppable', V0.name); this.g.audio.play('relic', null, .5); }
  }

  // ---- the ring of light -----------------------------------------------------
  _ring(L, cx, cz, R) {
    const m = this.wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 96, 128, 1, true), new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime, uP: { value: V() }, uH: { value: 0 } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec3 w;varying vec2 u;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 w;varying vec2 u;uniform float uTime,uH;uniform vec3 uP;${NOISE}
      float hex(vec2 p){p.x*=1.1547;p.y+=mod(floor(p.x),2.)*.5;p=abs(mod(p,1.)-.5);return abs(max(p.x*1.5+p.y,p.y*2.)-1.);}
      void main(){float d=length(w-uP),n=smoothstep(26.,3.,d),h=(w.y-uP.y);vec2 q=vec2(atan(w.x-(${cx.toFixed(1)}),w.z-(${cz.toFixed(1)}))*${R.toFixed(1)}*.42,w.y*.42);float l=smoothstep(.14,.0,hex(q)),f=fbm(vec2(q.x*.6,q.y*.5-uTime*.6));float base=smoothstep(.34,.10,u.y)*(.10+.30*pow(f,2.));float run=smoothstep(.03,.0,abs(fract(u.y*2.-uTime*.06)-.5))*.12;float a=(l*.75+.10*f)*n+base+run*n+uH*l*smoothstep(12.,0.,d);vec3 c=mix(vec3(1.5,.86,.24),vec3(2.4,1.9,1.),l*n);gl_FragColor=vec4(c*a,a*.35);}` }));
    m.position.set(cx, this.y0 + 34, cz); m.renderOrder = 6; m.frustumCulled = false; m.userData.noFar = true; L.group.add(m); this.camps = this.base.map((b, i) => { const g = new THREE.CylinderGeometry(5.6, 5.6, 5, 48, 1, true), q = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime, uC: { value: new THREE.Color() } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform vec3 uC;uniform float uTime;${NOISE} void main(){float f=vn(vec2(u.x*46.,u.y*2.-uTime*.9));float a=pow(1.-u.y,2.4)*(.35+.65*f*f);gl_FragColor=vec4(uC*a*1.1,1.);}` })); q.position.set(b.x, b.y + 2.4, b.z); q.renderOrder = 6; q.userData.noFar = true; L.group.add(q); return q; });
  }
  touch(p) { const t = G.uTime.value; if (t - (this.tT || -9) < .5) return; this.tT = t; this.wall.material.uniforms.uH.value = 1; this.g.audio.play('shieldhit', null, .5); }
  _glow(dt) { const u = this.wall.material.uniforms; u.uP.value.copy(this.g.camera.position); u.uH.value = Math.max(0, u.uH.value - dt * 1.6); this.camps.forEach((q, i) => q.material.uniforms.uC.value.set(i === this.side ? OURS : THEIRS)); }

  // ---- leaving ----------------------------------------------------------------
  dispose() { this.live = false; for (let i = 0; i < 10; i++) this.drop(i); const P = this.g.player; P.onCast = null; P.slot = undefined; P.lastBy = null; if (this.g.arena === this) this.g.arena = null; this.g.bossMusic = false; this.P.loaded = 0; this.g.ui.arenaOff?.(); }
  /** Back to the room (auto: the host has called everyone back). */
  leave(auto) { this.g.menu(this.g.party ? 'room' : 'title'); }
}
