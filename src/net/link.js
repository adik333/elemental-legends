// The line between friends: a thin layer over the room this page shares with everyone who has it open. Without it the arena still runs, alone, with bots.
export const CODE = /^[A-Z2-9]{5}$/;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 5 }, () => ABC[Math.random() * ABC.length | 0]).join('');

export class Net {
  constructor() { this.state = 'idle'; this.ns = null; this.onState = null; }
  /** Ask the page for its room. The answer may take a while, or never be yes. */
  async probe() {
    if (this.state === 'on' || this.state === 'asking') return; const c = globalThis.claude; this.site = typeof c?.use !== 'function'; this._set('asking');
    try { this.ns = this.site ? await (await import('./site.js')).siteRoom() : await c.use('room'); } catch { this.ns = null; }
    if (!this.ns) return this._set('off'); try { this.ns.onConnection(() => this._set(this.state), () => { this.ns = null; this._set('off'); }); } catch { /* older page */ } this._set('on');
  }
  _set(s) { this.state = s; this.onState?.(s); }
  get online() { return this.state === 'on' && !!this.ns; }
  get connected() { try { return this.online && this.ns.connected(); } catch { return false; } }
  /** Open rooms are announced to everyone who has the page open. */
  announce(o) { const s = JSON.stringify(o); if (!this.online || this.said === s) return; this.said = s; try { this.ns.presence({ arena: o })?.catch?.(() => { }); } catch { /* offline */ } }
  rooms() { if (!this.online) return []; const L = [], seen = new Set(); let P = []; try { P = this.ns.peers(); } catch { /* offline */ } for (const p of P) { const a = p.presence?.arena; if (p.kind === 'agent' || p.sameTab || !a || !CODE.test(a.c) || seen.has(a.c)) continue; seen.add(a.c); L.push({ code: a.c, name: a.n, n: a.k | 0, max: a.m | 0, ph: a.p | 0 }); } return L; }
  async join(code) { const r = await this.ns.join('arena-' + code.toLowerCase()); return new Channel(r); }
}

/** One named room. Everybody publishes only their own state; nobody writes for anyone else. */
class Channel {
  constructor(r) { this.r = r; this.lost = false; this.un = r.onPeers(() => { }, () => { this.lost = true; }); }
  get me() { return this._me ||= this.peers().find(p => p.sameTab)?.peer || null; }
  peers() { try { return this.r.peers().filter(p => p.kind !== 'agent'); } catch { return []; } }
  set(patch) { try { this.r.presence(patch)?.catch?.(() => { }); } catch { /* reconnecting */ } }
  get up() { try { return !this.lost && this.r.connected(); } catch { return false; } }
  leave() { try { this.un?.(); this.r.leave()?.catch?.(() => { }); } catch { /* gone already */ } }
}
/** Nobody else is here. */
export class Alone { get me() { return 'me'; } peers() { return []; } set() { } get up() { return true; } leave() { } }
