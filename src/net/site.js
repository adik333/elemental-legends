// Rooms on the game's own site: the same calls as the room of a claude.ai page, carried by a socket to server.js.
const same = Object.freeze({}), bytes = s => new TextEncoder().encode(s).length;
const person = (id, d, me) => Object.freeze({ peer: id, isMe: me, sameTab: me, kind: 'viewer', guest: false, presence: Object.freeze(d), updatedAt: Date.now() });

/** Resolves to the shared room, or null when no server answers. */
export function siteRoom() {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join(''), rooms = new Map(), hear = new Set(); let ws = null, id = null, up = false, wait = 500, first = null, seen = 0;
  const put = o => { if (up && ws.readyState === 1) ws.send(JSON.stringify(o)); }, state = v => { if (up === v) return; up = v; for (const f of hear) f(v); };
  class Room {
    constructor(name) { this.name = name; this.P = new Map(); this.d = {}; this.list = null; this.t = 0; this.ok = null; this.gone = false; }
    peers() { return this.list ||= Object.freeze(id ? [person(id, this.d, true), ...this.P.values()] : []); }
    async presence(patch) {
      const n = { ...this.d }; for (const k in patch) if (patch[k] === null) delete n[k]; else n[k] = JSON.parse(JSON.stringify(patch[k])); if (this.gone || bytes(JSON.stringify(n)) > 4096) throw { code: 'invalid_argument' };
      this.d = n; this.list = null; this.t ||= setTimeout(() => { this.t = 0; if (!this.gone) put({ t: 'p', r: this.name, d: this.d }); }, 33);
    }
    onPeers() { return () => { }; } connected() { return up && !this.gone; } onConnection(f) { hear.add(f); setTimeout(() => f(up)); return () => hear.delete(f); }
    async leave() { if (this.gone) return; this.gone = true; put({ t: 'leave', r: this.name }); if (rooms.get(this.name) === this) rooms.delete(this.name); }
    join(name) { const old = rooms.get(name); if (old) return Promise.resolve(old); const r = new Room(name); return new Promise((ok, no) => { const t = setTimeout(() => { r.leave(); no({ code: 'upstream_error' }); }, 9000); r.ok = code => { clearTimeout(t); r.ok = null; if (code) { r.gone = true; rooms.delete(name); no({ code }); } else ok(r); }; rooms.set(name, r); put({ t: 'join', r: name, d: r.d }); }); }
  }
  const lobby = new Room('lobby'); rooms.set('lobby', lobby);
  const open = () => {
    const w = ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws'); seen = Date.now(); w.onopen = () => w.send(JSON.stringify({ t: 'hi', key }));
    w.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; } seen = Date.now();
      if (m.t === 'hi') { id = m.id; wait = 500; state(true); for (const r of rooms.values()) { r.list = null; put({ t: 'join', r: r.name, d: r.d }); } first?.(lobby); first = null; return; }
      const r = rooms.get(m.r); if (!r) return; r.list = null;
      if (m.t === 'in') { r.P = new Map(m.all.map(([i, d]) => [i, person(i, d || same, false)])); r.ok?.(); } else if (m.t === 'p') r.P.set(m.id, person(m.id, m.d, false)); else if (m.t === 'bye') r.P.delete(m.id); else if (m.t === 'full') { r.gone = true; r.ok?.('limit_reached'); }
    };
    w.onclose = () => { if (w !== ws) return; state(false); setTimeout(open, wait + Math.random() * 400); wait = Math.min(wait * 2, 8000); };
  };
  return new Promise(ok => { first = ok; setTimeout(() => { if (first) { first = null; ok(null); ws.onclose = null; ws.close(); } }, 12000); open(); });
}
