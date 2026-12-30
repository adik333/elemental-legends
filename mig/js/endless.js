// The avalanche: things hang in the air above the town, and the dark comes up from below. It alone has no heart and waits for nobody.
import { thing, firstNode, COLS, HERO_H } from './sim.js';

export const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// the day decides the seed, the same for everyone on earth
export const today = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

const leaf = { k: 'leaf', w: 1.7, vy: .5, max: .32 }, wide = { k: 'leaf', w: 2.2, vy: .4, max: .3 }, board = { k: 'plat', w: 1.8 }, long = { k: 'plat', w: 2.6 }, stone = { k: 'rock' }, slab = { k: 'rock', w: 2 }, ice = { k: 'ice', w: 2, T: 1.5 }, drop = { k: 'plat', w: 1.4, skin: 'drop' }, bomb = { k: 'bomb', T: 1.6, r: 1.7 }, saw = { k: 'saw' }, dartR = { k: 'arrow', w: 1.7, face: 1, sp: 5 }, dartL = { k: 'arrow', w: 1.7, face: -1, sp: 5 }, fireR = { k: 'fire', dir: 'r', len: 2.6, on: 1, off: 1.3 }, fireL = { k: 'fire', dir: 'l', len: 2.6, on: 1, off: 1.3 };
export const kinds = [leaf, wide, board, long, stone, slab, ice, drop, bomb, saw, dartR, dartL, fireR, fireL].map(e => thing(e, 0, 0));

export class Climb {
  constructor(seed) {
    this.r = rng(seed); this.L = { def: { id: 'climb' }, cols: COLS, rows: 16, solid: null, cracks: [], sparks: [], ents: [], start: { x: 5, y: -HERO_H / 2 }, exit: null, R: 2.3, twin: null, endless: true, floor: 0, forget: true };
    this.y = -1.35; this.x = 5; this.n = 0; this.dark = 5; this.t = 0; this.best = 0; this.got = 0; this.last = ''; this.grow(-18);
  }
  put(e, x, y) { const L = this.L, t = thing(e, 0, 0); t.x0 = x; t.y0 = y; L.ents.push(t); return t; }
  // the next rung of the way, and the trouble beside it
  grow(to, w, st) {
    const L = this.L, r = this.r, n0 = L.ents.length;
    while (this.y > to) {
      const h = -this.y, k = this.n++, hard = Math.min(1, h / 160); let kind = 'leaf'; const q = r();
      if (k === 0) kind = 'wide'; else if (k < 4) kind = 'leaf'; else if (q < .36 - hard * .1) kind = r() < .35 - hard * .25 ? 'wide' : 'leaf'; else if (q < .6) kind = r() < .5 ? 'board' : 'long'; else if (q < .75) kind = h > 14 ? 'ice' : 'board'; else if (q < .87) kind = h > 26 ? 'drop' : 'leaf'; else kind = h > 20 ? 'dart' : 'long';
      const weak = this.last === 'ice' || this.last === 'dart'; if (weak) kind = 'wide'; else if (kind === this.last && kind === 'drop') kind = 'leaf'; this.last = kind;   // after a step that may be lost comes one that both sides can reach
      const reach = k === 0 ? 0 : weak ? (this.x < 5 ? 1.2 : -1.2) : (1.1 + r() * (1.3 + hard * .5)) * (this.x < 2.4 ? 1 : this.x > 7.6 ? -1 : r() < .5 ? 1 : -1), x = Math.max(1.3, Math.min(8.7, this.x + reach)); const y = this.y;
      if (kind === 'leaf' || kind === 'wide') this.put(kind === 'leaf' ? leaf : wide, x, y);
      else if (kind === 'board' || kind === 'long') { const d = (1.6 + r() * 2) * (x < 5 ? 1 : -1); this.put({ ...(kind === 'board' ? board : long), dx: d, T: 2.6 + r() * 1.6 - hard * .6, ph: 0 }, x - (x < 5 ? .3 : -.3), y); }
      else if (kind === 'ice') { this.put(ice, x, y + .35); this.put(leaf, x < 5 ? x + 2.4 : x - 2.4, y); }
      else if (kind === 'drop') this.put({ ...drop, dy: 2.6, T: 3.4 }, x, y - .5);
      else if (kind === 'dart') { const f = x < 5 ? 1 : -1; this.put(f > 0 ? dartR : dartL, Math.max(1.2, Math.min(8.8, x)), y); this.put(leaf, x + f * 2.2 > 8.6 ? x - 2 : x + f * 2.2 < 1.4 ? x + 2 : x + f * 2.2, y - .1); }
      // trouble
      const t = r(), far = x < 5 ? 5.6 + r() * 3.4 : 1 + r() * 3.4;
      if (k > 3 && t < .2 + hard * .12) this.put(r() < .7 ? stone : slab, r() < .5 ? far : Math.max(1, Math.min(9, x + (r() - .5) * 1.6)), y - 1.9 - r() * .8);
      else if (h > 34 && t < .36 + hard * .14) { const s = 1.6 + r() * 1.8, a = far < 5 ? 1.2 : 8.8 - s; this.put({ ...saw, dx: s, T: 2 + r() * 1.2 }, a, y - .7); }
      else if (h > 48 && t < .48 + hard * .14) this.put({ ...(far < 5 ? fireR : fireL), ph: r() }, far < 5 ? .34 : 9.66, y - .75);
      else if (h > 70 && t < .6 + hard * .1) this.put(bomb, far, y - 1.4);
      if (k > 1 && k % 4 === 2) { const side = r() < .55; L.sparks.push({ x: side ? Math.max(.8, Math.min(9.2, far)) : x, y: y - (side ? .2 : .95), got: 0 }); }
      this.x = x; this.y -= 1.02 + r() * (.16 + hard * .1);
      if (k > 2 && r() < .5 - hard * .3) this.put(leaf, x < 5 ? x + 2.6 + r() * 2.2 : x - 2.6 - r() * 2.2, y - .3 - r() * .5);
    }
    if (w) for (let i = n0; i < L.ents.length; i++) { w.o.push(firstNode(L.ents[i])); if (st) { st.life.push(0); st.hang.push(L.ents[i].k === 'rock' || L.ents[i].k === 'bomb'); } }
  }
  // speed of the dark, tiles a second
  pace() { return Math.min(1.15, .27 + this.best * .006); }
  live(st, dt) {
    const w = st.w, h = w.h; if (st.state !== 'play') return; if (st.moved) this.t += dt;
    const up = Math.max(0, -h.y - HERO_H / 2); if (up > this.best) this.best = up;
    if (h.y - 17 < this.y + 2) this.grow(this.y - 8, w, st);
    if (st.moved) { this.dark -= this.pace() * dt; const lag = h.y + 8.5; if (this.dark > lag) this.dark += (lag - this.dark) * (1 - Math.exp(-dt * .9)); }
    if (st.count !== this.cnt) { if (this.cnt !== undefined) { this.dark += 1.1; this.got++; } this.cnt = st.count; }
    if (h.y + .15 > this.dark) st.kill('dark');
  }
  get metres() { return Math.floor(this.best); }
}
