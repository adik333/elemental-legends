// A room of friends: who is here, who sits where, who keeps the score. The host is simply the first peer who claims the seat.
import { ELEMENTS } from '../game/progression.js';
import { clamp } from '../core/util.js';
import { Arena, MAPS } from './arena.js';
import { int, cleanName, BOTS } from './words.js';
import { Rift } from './rift.js';

const TTL = 5000, SKIES = 5;
/** While the map is being built a slow computer may say nothing for a long time: it is still with us. So the news of the battle goes out first, the building starts a moment later. */
const LOADING = 26000;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Party {
  constructor(game, ch, o = {}) {
    this.g = game; this.ch = ch; this.code = o.code || null; this.solo = !o.code; this.who = new Map(); this.born = performance.now(); this.order = o.create || this.solo ? 1 : 0; this.ready = this.solo; this.team = o.team ?? 0; this.loaded = 0; this.q = []; this.qn = 0; this.sent = 0; this.lostT = 0; this.sendT = 0; this.maxE = 0; this.lay = 0; this.botEl = shuffle([...ELEMENTS.keys()]).concat(shuffle([...ELEMENTS.keys()])); this.out = {};
    this.h = null; this.iHost = false; if (this.order) this._claim({ ph: 0, g: 0, c: { m: 0, k: 0, s: 0, d: 1, z: 5, b: 1, ...o.cfg }, t: 0, R: 0, sc: [0, 0], ro: [], st: [], k: [-1, 0], w: -1 });
  }
  get name() { return cleanName(this.g.settings.nick) || 'Guest'; } get el() { return this.pick ??= int(ELEMENTS.indexOf(this.g.settings.mage), 0, 4, 0); }
  get me() { return this.ch.me; }
  _claim(h) { this.h = { ...h, e: this.maxE + 1 }; this.maxE = this.h.e; this.iHost = true; this.hostId = this.me; }
  /** Everyone present, me included, in order of arrival. */
  get people() { const L = [...this.who.values()].filter(r => r.live && r.o > 0); if (this.order) L.push({ id: this.me, n: this.name, el: this.el, t: this.team, o: this.order, r: this.ready, ld: this.loaded, mine: true, live: true }); return L.sort((a, b) => a.o - b.o || (a.id < b.id ? -1 : 1)); }
  find(id) { return id === this.me ? { id, n: this.name, el: this.el, mine: true } : this.who.get(id); }
  /** Add a moment to the ring that travels with my state. */
  say(...e) { this.q.push([++this.qn, performance.now(), e]); }

  tick(raw) {
    const now = performance.now(), gap = now - (this.at || now); this.at = now; if (gap > 1500) for (const r of this.who.values()) r.seen = now; this._hear(now); this._seat(raw, now); if (this.iHost) this._host(raw, now); const h = this.h; if (h) { const A = this.g.arena; if (h.ph > 0 && h.ph < 5 && (!A || A.id !== h.g) && this.skip !== h.g && this.seatOf(this.me) >= 0) { if (!this.solo && this.toldG !== h.g) { this.toldG = h.g; this.goAt = now + 400; this._send(now); } else if (this.solo || now >= this.goAt) { this.skip = h.g; new (h.c.z === 5 ? Rift : Arena)(this.g, this).enter(); } } else if (A && (h.ph === 0 || A.id !== h.g)) A.leave(true); }
    this.sendT -= raw; if (this.sendT <= 0 && !this.solo) { this.sendT = this.g.arena ? 1 / 15 : .45; this._send(now); }
    if (this.solo) this.q.length = 0; if (!this.solo && (this.annT = (this.annT || 0) - raw) <= 0) { this.annT = 1; this.g.net.announce(this.iHost && h ? { c: this.code, n: this.name, k: this.people.length, m: h.c.z * 2, p: h.ph } : null); } this.g.ui.partyTick?.(raw);
  }
  seatOf(id) { return this.h ? this.h.ro.findIndex(s => s[0] === id) : -1; }

  // ---- hearing -----------------------------------------------------------
  _hear(now) {
    const here = new Set(); for (const p of this.ch.peers()) {
      if (p.sameTab) continue; here.add(p.peer); let r = this.who.get(p.peer); if (!r) this.who.set(p.peer, r = { id: p.peer, seen: now, live: false, o: 0, last: -1, T: 0, off: Infinity, jit: 20, n: '', el: 0, t: 0 }); const d = p.presence; if (r.d === d || !d || d.v !== 1) continue; r.d = d; r.seen = now;
      r.n = cleanName(d.n) || 'Guest'; r.el = int(d.e, 0, 4); r.t = int(d.t, 0, 1); r.r = !!d.r; r.o = int(d.o, 0, 1e6); r.ld = int(d.ld, 0, 1e9); const T = int(d.T, 0, 2 ** 40); if (T > r.T) { const l = now - T; r.off = Math.min(r.off + .5, l); r.jit += ((l - r.off) - r.jit) * .08; r.T = T; }
      r.h = this._readHost(d.h); if (r.h) this.maxE = Math.max(this.maxE, r.h.e); const Q = Array.isArray(d.q) ? d.q : []; const A = this.g.arena; if (r.last < 0) r.last = Q.length ? int(Q.at(-1)?.[0], 0, 1e9) : 0; else for (const e of Q) { const n = int(e?.[0], 0, 1e9); if (n > r.last) { r.last = n; try { A?.hear(r, e); } catch (x) { console.warn('bad event', x); } } }
      A?.state(r, d, T, now);
    }
    const wait = this.h?.ph === 1 ? LOADING : TTL; for (const [id, r] of this.who) { r.live = here.has(id) && now - r.seen < wait; if (!here.has(id)) this.who.delete(id); }
  }
  /** Other people's words are never trusted: every field is checked. */
  _readHost(h) {
    if (!h || typeof h !== 'object') return null; const c = h.c || {}, pair = (a, hi) => [int(a?.[0], 0, hi), int(a?.[1], 0, hi)];
    return { e: int(h.e, 1, 1e6, 1), ph: int(h.ph, 0, 5), g: int(h.g, 0, 1e9), t: int(h.t, 0, 9999), R: int(h.R, 0, 99), w: int(h.w, -1, 2, -1), sc: pair(h.sc, 999), k: [int(h.k?.[0], -1, 2, -1), int(h.k?.[1], 0, 999)], c: { m: int(c.m, 0, MAPS.length - 1), k: int(c.k, 0, 1), s: int(c.s, 0, SKIES - 1), d: int(c.d, 0, 2, 1), z: int(c.z, 1, 5, 5), b: int(c.b, 0, 1, 1) },
      ro: (Array.isArray(h.ro) ? h.ro : []).slice(0, 10).map(s => [typeof s?.[0] === 'string' ? s[0].slice(0, 64) : 0, int(s?.[1], 0, 4)]), st: (Array.isArray(h.st) ? h.st : []).slice(0, 10).map(s => [...pair(s, 999), int(s?.[2], 0, 999)]), rn: pair(h.rn, 4) };
  }
  // ---- who leads -----------------------------------------------------------
  _seat(dt, now) {
    const live = [...this.who.values()].filter(r => r.live); if (!this.order && this.me && now - this.born > 1500) { this.order = Math.max(0, ...live.map(r => r.o)) + 1; const c = [0, 0]; for (const r of live) c[r.t]++; this.team = c[0] <= c[1] ? 0 : 1; } let b = this.iHost ? { h: this.h, o: this.order, id: this.me, mine: 1 } : null; for (const r of live) if (r.h && (!b || r.h.e > b.h.e || r.h.e === b.h.e && (r.o < b.o || r.o === b.o && r.id < b.id))) b = r;
    if (b && !b.mine) { const was = this.hostId; this.hostId = b.id; this.h = b.h; this.lostT = 0; if (this.iHost || was !== b.id) { this.iHost = false; this.g.arena?.owners(); } } else if (!b) { this.lostT += dt; if (this.order && this.lostT > 1.4 && !live.some(r => r.o && (r.o < this.order || r.o === this.order && r.id < this.me))) { this._claim(this.h || { ph: 0, g: 0, c: { m: 0, k: 0, s: 0, d: 1, z: 5, b: 1 }, t: 0, R: 0, sc: [0, 0], ro: [], st: [], k: [-1, 0], w: -1 }); this.lostT = 0; this.g.arena?.owners(); } }
  }
  /** Step down while the tab is hidden, so the fight goes on without me. */
  yield() { if (this.iHost && [...this.who.values()].some(r => r.live)) { this.iHost = false; this.h = { ...this.h }; this.lostT = -3; this.order = Math.max(...[...this.who.values()].map(r => r.o)) + 1; this.ch.set({ h: null, b: null, m: null, tw: null, bi: null, o: this.order }); for (const k of ['h', 'b', 'm', 'tw', 'bi', 'o']) this.out[k] = null; } }
  _host(dt, now) {
    this.lay -= dt; if (this.lay > 0) return; this.lay = .3; const h = this.h, L = this.people, z = h.c.z, N = z * 2, ro = Array.from({ length: N }, (_, i) => h.ro[i] || [0, 0]);
    if (h.ph === 0) { const T = [[], []]; for (const p of L) { const w = p.t; (T[w].length < z ? T[w] : T[1 - w].length < z ? T[1 - w] : []).push(p); } const free = T.map((L, t) => { const used = L.slice(0, z).map(p => p.el), all = this.botEl.slice(t * 5, t * 5 + 5); return [...all.filter(e => !used.includes(e)), ...all.filter(e => used.includes(e))]; }); h.ro = ro.map((_, i) => { const t = i / z | 0, p = T[t][i % z]; return p ? [p.id, p.el] : h.c.b ? [0, free[t].shift()] : ['', 0]; }); }
    else if (h.ph < 5) { // a fight goes on: the missing are replaced by bots, newcomers take a bot's place
      const ids = new Set(L.map(p => p.id)); h.ro = ro.map(([id, el], i) => id && !ids.has(id) ? h.c.b ? [0, el] : ['', 0] : id ? [id, L.find(p => p.id === id).el] : [id, el]); for (const p of L) if (!h.ro.some(s => s[0] === p.id)) { const cnt = t => h.ro.filter((s, i) => s[0] && (i / z | 0) === t).length, t = cnt(0) === cnt(1) ? p.t : cnt(0) < cnt(1) ? 0 : 1, free = i => !h.ro[i][0] && (i / z | 0) === t; let i = h.ro.findIndex((_, i) => free(i)); if (i < 0) i = h.ro.findIndex(s => !s[0]); if (i >= 0) h.ro[i] = [p.id, p.el]; } }
  }
  cfg(k, v) { if (this.iHost && this.h.ph === 0) { this.h.c = { ...this.h.c, [k]: v }; this.lay = 0; } }
  start() { if (!this.iHost) return; const h = this.h; this.lay = 0; h.ph = 0; this._host(0); if (h.c.z && new Set(h.ro.map((s, i) => s[0] === '' ? -1 : i / h.c.z | 0).filter(t => t >= 0)).size < 2) return 'Both sides need at least one fighter'; Object.assign(h, { ph: 1, g: h.g + 1, t: 25, R: 1, sc: [0, 0], st: h.ro.map(() => [0, 0, 0]), w: -1, k: [-1, 0], rn: [0, 0] }); return null; }
  toLobby() { if (this.iHost) { this.h.ph = 0; this.h.t = 0; } }

  // ---- speaking --------------------------------------------------------
  _send(now) {
    if (!this.me) return; const A = this.g.arena, P = { v: 1, n: this.name, e: this.el, t: this.team, r: this.ready ? 1 : 0, o: this.order, ld: this.loaded, T: Math.round(now) }; const st = A?.pack(); P.s = st?.s || null; P.b = this.iHost && st?.b || null; P.m = st?.m || null; P.tw = st?.tw || null; P.i = st?.i || null; P.bi = st?.bi || null; if (this.iHost) { const h = JSON.stringify(this.h); if (this.hs !== h) { this.hs = h; this.hc = JSON.parse(h); this.hc.t = Math.ceil(this.hc.t); this.hc.k[1] = Math.ceil(this.hc.k[1]); } P.h = this.hc; } else P.h = null;
    this.q = this.q.filter(e => now - e[1] < 1400); let q = this.q.map(e => [e[0], ...e[2]]); const size = o => { const s = JSON.stringify(o); let n = s.length; for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 127) n += 2; return n; }; let left = 3900 - size(P) - 8; const keep = []; for (let i = q.length - 1; i >= 0; i--) { left -= JSON.stringify(q[i]).length + 1; if (left < 0) break; keep.unshift(q[i]); } P.q = keep; this.sent = this.qn;
    // send only what changed; an absent field stays as it was
    const D = {}; for (const k in P) { const s = JSON.stringify(P[k]); if (this.out[k] !== s) { this.out[k] = s; D[k] = P[k]; } } this.ch.set(D); this.bytes = 3900 - left;
  }
  leave() { this.g.party = null; this.ch.set({ h: null, b: null, s: null, q: null, m: null, tw: null, i: null, bi: null, o: 0 }); this.ch.leave(); this.g.net.announce(null); }
}
export { clamp, int, cleanName, BOTS };
