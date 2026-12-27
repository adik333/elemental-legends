// What a hero gathers in the war of the Rift: experience, gold, items and the strength they add up to.
import { ABILITIES, MASTER } from '../game/progression.js';
import { clamp } from '../core/util.js';

export const MAXL = 15, SLOTS = 6;
/** Level at which each key wakes. The same for all five arts. */
export const NEED = { Mouse0: 1, Mouse2: 1, s1: 1, s2: 2, s4: 4, s3: 6, s5: 8, ult: 12 };
export const needOf = id => { const a = ABILITIES[id]; return !a ? 1 : id === 'dash' || a.slot === 'fly' || a.slot === 'jump' ? 1 : NEED[a.slot] ?? 1; };
export const xpNeed = l => 95 + 34 * (l - 1);
/** pow: strength of arts. hp, en: more of each. hpr, regen: recovery. arm: share of damage ignored. steal: health from damage dealt. siege: against towers and dragons. */
export const ITEMS = {
  ember: { n: 'Ember Shard', c: 300, t: 1, i: 'shard', v: { pow: .07 } },
  oak: { n: 'Oak Heart', c: 300, t: 1, i: 'heart', v: { hp: 100 } },
  bead: { n: 'River Bead', c: 250, t: 1, i: 'drop', v: { regen: .3, en: 15 } },
  sandal: { n: 'Swift Sandals', c: 350, t: 1, i: 'boot', v: { speed: .09 } },
  scale: { n: 'Iron Scale', c: 350, t: 1, i: 'plate', v: { arm: .06 } },
  moss: { n: 'Moss Ring', c: 250, t: 1, i: 'ring', v: { hpr: 4 } },
  feather: { n: 'Hawk Feather', c: 300, t: 1, i: 'feather', v: { flyCost: .15, dashCd: .12 } },
  glass: { n: 'Dusk Hourglass', c: 400, t: 1, i: 'glass', v: { cdr: .07 } },
  blade: { n: 'Cinder Blade', c: 1050, t: 2, i: 'sword', f: ['ember', 'ember'], v: { pow: .20 } },
  boots: { n: "Wanderer's Boots", c: 900, t: 2, i: 'boot', f: ['sandal', 'moss'], v: { speed: .16, hpr: 5 } },
  mail: { n: 'Stoneguard Mail', c: 1050, t: 2, i: 'plate', f: ['scale', 'oak'], v: { arm: .10, hp: 150 } },
  chalice: { n: 'Tide Chalice', c: 850, t: 2, i: 'cup', f: ['bead', 'moss'], v: { regen: .6, en: 40, hpr: 6 } },
  cloak: { n: 'Falcon Cloak', c: 950, t: 2, i: 'feather', f: ['feather', 'sandal'], v: { flyCost: .30, dashCd: .22, speed: .11, flySpd: .15 } },
  fang: { n: 'Leech Fang', c: 1000, t: 2, i: 'fang', f: ['ember', 'moss'], v: { steal: .10, pow: .09 } },
  horn: { n: 'Siege Horn', c: 1100, t: 2, i: 'horn', f: ['ember', 'oak'], v: { siege: .35, pow: .09, hp: 90 } },
  sands: { n: 'Sands of Dusk', c: 1050, t: 2, i: 'glass', f: ['glass', 'bead'], v: { cdr: .13, regen: .35, en: 20 } },
  comet: { n: 'Heart of the Comet', c: 2900, t: 3, i: 'comet', f: ['blade', 'ember'], v: { pow: .46 } },
  aegis: { n: 'Aegis of Dawn', c: 2800, t: 3, i: 'shield', f: ['mail', 'chalice'], v: { arm: .17, hp: 280, regen: .5, hpr: 8 } },
  eclipse: { n: 'Crown of the Eclipse', c: 2900, t: 3, i: 'crown', f: ['sands', 'blade'], v: { cdr: .22, pow: .24, regen: .4, en: 40 } },
  scythe: { n: 'Bloodmoon Scythe', c: 2950, t: 3, i: 'scythe', f: ['fang', 'blade'], v: { steal: .18, pow: .28 } },
  mantle: { n: 'Stormwing Mantle', c: 2500, t: 3, i: 'wing', f: ['cloak', 'boots'], v: { speed: .24, flyCost: .5, flySpd: .3, dashCd: .35, hpr: 7, hp: 120 } },
  root: { n: 'World Root', c: 2600, t: 3, i: 'root', f: ['oak', 'oak', 'boots'], v: { hp: 520, hpr: 16, speed: .12 } },
  bane: { n: 'Dragonbane', c: 2800, t: 3, i: 'bane', f: ['horn', 'blade'], v: { siege: .7, pow: .26, hp: 120 } },
};
export const IDS = Object.keys(ITEMS);
export const FLASK = 90;
/** What to buy, in order, when nobody wants to think about it. */
export const PLAN = {
  fire: ['ember', 'ember', 'blade', 'boots', 'comet', 'sands', 'scythe', 'mail', 'bane', 'aegis'],
  earth: ['oak', 'scale', 'mail', 'boots', 'horn', 'aegis', 'blade', 'comet', 'eclipse', 'root'],
  water: ['bead', 'moss', 'chalice', 'boots', 'sands', 'eclipse', 'fang', 'scythe', 'aegis', 'comet'],
  air: ['sandal', 'feather', 'cloak', 'blade', 'comet', 'mantle', 'fang', 'scythe', 'mail', 'aegis'],
  storm: ['ember', 'bead', 'blade', 'sands', 'eclipse', 'boots', 'comet', 'mail', 'scythe', 'aegis'],
};
const ART = new Set(['fire', 'earth', 'water', 'air', 'storm', 'ice', 'metal', 'impact', 'all']), BASE = { flyCost: .35 };
/** Small corrections found by playing hundreds of minutes of bots against bots, so that no art is born stronger. */
const TUNE = { fire: 1.17, earth: 1.12, water: 1.34, air: 1.1, storm: .79 };

export class Build {
  constructor(el) { this.el = el; this.level = 1; this.xp = 0; this.gold = 600; this.worth = 600; this.items = []; this.flasks = 2; this.k = 1; this.buff = {}; this.granted = null; this.free = true; this.lh = 0; this.sum(); }
  sum() { const s = this.s = {}; for (const id of this.items) for (const k in ITEMS[id].v) s[k] = (s[k] || 0) + ITEMS[id].v[k]; s.arm = Math.min(.45, s.arm || 0); s.cdr = Math.min(.45, s.cdr || 0); s.flyCost = Math.min(.55, s.flyCost || 0); s.dashCd = Math.min(.5, s.dashCd || 0); }
  get maxHp() { return Math.round(420 + 42 * (this.level - 1) + (this.s.hp || 0)); } get maxEn() { return 120 + 5 * (this.level - 1) + (this.s.en || 0); }
  /** Bonuses by name; the strength of every art is one number. */
  v(k) { const b = this.buff, s = this.s; if (ART.has(k)) return (1 + (s.pow || 0) + (b.might > 0 ? .3 : 0) + (b.bless > 0 ? .15 : 0)) * this.k * TUNE[this.el] - 1; if (k === 'speed') return (s.speed || 0) + (b.haste > 0 ? .4 : 0); if (k === 'siege') return (s.siege || 0) + (b.bless > 0 ? .3 : 0); return (s[k] || 0) + (BASE[k] || (k === 'cdr' || k === 'regen' ? 0 : MASTER.v(k))); }
  has(id) { return this.level >= needOf(id); }
  addXp(n) { if (this.level >= MAXL) return 0; this.xp += n; let up = 0; while (this.level < MAXL && this.xp >= xpNeed(this.level)) { this.xp -= xpNeed(this.level); this.level++; up++; } if (this.level >= MAXL) this.xp = 0; return up; }
  get blue() { return this.level >= 12; }
  get xpK() { return this.level >= MAXL ? 1 : clamp(this.xp / xpNeed(this.level)); }
  earn(n) { this.gold += n; this.worth += n; }
  /** Price after the parts already carried, and which of them would be used. */
  quote(id) { const I = ITEMS[id], use = []; let c = I.c; const left = [...this.items], take = f => { for (const p of f || []) { const i = left.indexOf(p); if (i >= 0) { left.splice(i, 1); use.push(p); c -= ITEMS[p].c; } else take(ITEMS[p].f); } }; take(I.f); return { c, use, room: this.items.length - use.length < SLOTS }; }
  why(id) { const q = this.quote(id); return ITEMS[id].t > 1 && this.items.includes(id) ? 'You already carry this' : !q.room ? 'All six places are taken' : this.gold < q.c ? 'Not enough gold' : null; }
  buy(id) { if (!ITEMS[id] || this.why(id)) return false; const q = this.quote(id); for (const p of q.use) this.items.splice(this.items.indexOf(p), 1); this.items.push(id); this.gold -= q.c; this.sum(); return true; }
  sell(i) { const id = this.items[i]; if (!id) return 0; const g = Math.round(ITEMS[id].c * .6); this.items.splice(i, 1); this.gold += g; this.worth -= ITEMS[id].c - g; this.sum(); return g; }
  /** Next sensible purchase: a finished item, or the part of it that can be paid for now. */
  next() { for (const id of PLAN[this.el]) { if (this.items.includes(id) || this.items.some(q => this._in(q, id))) continue; const t = this._part(id); if (t) return t; } return null; }
  _in(big, id) { return (ITEMS[big].f || []).some(p => p === id || this._in(p, id)); }
  _part(id) { const f = ITEMS[id].f; if (!f || this.gold >= this.quote(id).c && this.quote(id).room) return this.quote(id).room ? id : null; const have = [...this.items]; for (const p of f) { const i = have.indexOf(p); if (i >= 0) { have.splice(i, 1); continue; } if (this.items.length >= SLOTS) return id; const q = this._part(p); if (q) return q; } return id; }
  tick(dt) { for (const k in this.buff) if (this.buff[k] > 0) this.buff[k] -= dt; }
  pack() { return [this.level, Math.round(this.worth), this.items.map(i => String.fromCharCode(97 + IDS.indexOf(i))).join('')]; }
  /** What another machine says about its hero. */
  read(a) { if (!Array.isArray(a)) return; const n = (v, hi) => clamp(Math.round(+v) || 0, 0, hi), l = Math.max(1, n(a[0], MAXL)), s = String(a[2] ?? '').slice(0, SLOTS); this.level = l; this.worth = n(a[1], 99999); if (s !== this._s) { this._s = s; this.items = [...s].map(c => IDS[c.charCodeAt(0) - 97]).filter(Boolean); this.sum(); } }
}
