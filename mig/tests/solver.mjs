// Plays a level by itself: keeps an archive of places it has been to, goes back to a rare one, tries something from there.
import { init, step, heartX, heartY, COLS } from '../js/sim.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const q = v => Math.round(v * 20) / 20;

function key(L, w) {
  let k = Math.round(w.h.x * 2) + ',' + Math.round(w.h.y * 1.5) + ',' + w.h.g + ',' + w.sp + ',' + w.rev + ',' + w.br + ',' + (w.pulse > 0 ? 1 + (w.pulse >> 5) : 0);
  for (let i = 0; i < L.ents.length; i++) {
    const e = L.ents[i], s = w.o[i];
    if (e.dead) continue;
    if (e.T && !e.body) k += '|' + (e.mode === 'loop' || e.mode === 'ping' ? Math.floor(((s.t / e.T) % 1) * 6) : Math.min(14, Math.floor(s.t / e.T * (e.k === 'ice' ? 2.2 : 4))));
    else if (e.k === 'fire') k += '|' + Math.floor((s.t % (e.on + e.off)) * 3);
    else k += '|' + Math.round(s.x) + ':' + Math.round(s.y * 1.25) + (e.T ? ':' + Math.floor(s.t * 3) : '') + (s.m ? 'x' : '');
  }
  return k;
}

// opts: {ms, seed, all: collect every spark, ban: [entity letters whose hearts may never be lit]}
export function solve(L, opts = {}) {
  const R = rng(opts.seed || 1), t0 = Date.now(), ms = opts.ms || 20000;
  const full = opts.all ? (1 << L.sparks.length) - 1 : 0;
  L.forget = !L.def.rev && !L.ents.some(e => e.k === 'glass');   // only backward light needs the past
  const w0 = opts.from || init(L);
  const root = { at: 0, w: w0, p: null, path: null, cost: 0, seen: 0, light: null };
  const arch = new Map([[key(L, w0), root]]);
  let list = [root], best = null, sims = 0, when = 0, first = 0, deaths = {};
  // how far the way out is, as a bird flies round the walls
  const far = new Float32Array(L.cols * L.rows).fill(99); { const Q = [[Math.floor(L.exit.x), Math.floor(L.exit.y), 0]]; far[Q[0][1] * L.cols + Q[0][0]] = 0; while (Q.length) { Q.sort((a, b) => a[2] - b[2]); const [x, y, d] = Q.shift(); if (d > far[y * L.cols + x]) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= L.cols || Y >= L.rows) continue; const c = L.solid[Y * L.cols + X]; if (c === 1 || c === 3) continue; const nd = d + (c === 4 ? 3 : 1); if (nd < far[Y * L.cols + X]) { far[Y * L.cols + X] = nd; Q.push([X, Y, nd]); } } } }
  const cells = [], where = new Map(); let nearest = 99;
  const put = n => { let k = Math.floor(n.w.h.x) + ',' + Math.floor(n.w.h.y) + ',' + n.w.sp + ',' + n.w.rev + ',' + n.w.br; L.ents.forEach((e, i) => { const s = n.w.o[i]; if (e.dead || e.mode === 'loop' || e.k === 'fire' || e.k === 'saw') return; k += ',' + (s.m || (e.T && !e.body ? (e.mode === 'ping' ? Math.floor(((s.t / e.T) % 1) * 3) : Math.min(5, Math.floor(s.t / e.T * (e.k === 'ice' ? 1.2 : 2) + .1))) : Math.round((s.x - e.x0) / 3) * 5 + Math.round((s.y - e.y0) / 2))); }); let c = where.get(k); if (!c) { c = []; c.seen = 0; const hx = Math.floor(n.w.h.x), hy = Math.floor(n.w.h.y); c.far = hy >= 0 && hy < L.rows ? far[hy * L.cols + hx] : 30; if (c.far < nearest) nearest = c.far; where.set(k, c); cells.push(c); } n.cell = c; n.in = c.length; c.push(n); };
  put(root);
  const hearts = L.ents.map((e, i) => i).filter(i => !L.ents[i].dead);
  const holds = []; for (let x = -2; x <= 2.1; x += .5) for (let y = -2; y <= 1.6; y += .4) if (x * x + y * y < 4.9) holds.push([x, y]);
  while (Date.now() - t0 < ms && !(best && (opts.first || sims - when > (opts.more || 400000)))) {
    // choose a rare place, sometimes the newest
    let node = null, bs = -1, from = list;
    if (R() < 0.7) { // first where the hero stands, then how the things stand
      let c = null, cs = -1; const pull = R() < (opts.pull === undefined ? 0.55 : opts.pull); for (let k = 0; k < (pull ? 14 : 5); k++) { const q = cells[Math.floor(R() * cells.length)], v = R() / Math.sqrt(1 + q.seen) * (pull ? .15 + 3 * Math.exp((nearest - q.far) / 1.5) : 1); if (v > cs) { cs = v; c = q; } }
      c.seen++; from = c;
    }
    for (let k = 0; k < 6; k++) {
      const n = from[R() < 0.35 ? Math.floor(from.length * (1 - R() * R() * 0.5)) % from.length : Math.floor(R() * from.length)];
      const s = R() / Math.sqrt(1 + n.seen);
      if (s > bs) { bs = s; node = n; }
    }
    node.seen++;
    if (best && node.cost >= best.cost) continue;
    let cur = node, held = null; if (holds.length) { held = holds.pop(); cur = node = root; } else if (R() < .06) held = [(R() - .5) * 4, -2.1 + R() * 3.4];
    const acts = held ? 1 : 1 + Math.floor(R() * 5);
    for (let a = 0; a < acts; a++) {
      let w = cur.w, light = cur.light;
      let path = [];
      const kind = R();
      let fx, fy, rel = true, n, tap = false, tie = null;
      if (hearts.length && R() < 0.3) { const i = hearts[Math.floor(R() * hearts.length)]; if (Math.abs(heartX(L.ents[i], w.o[i]) - w.h.x) < 4 && Math.abs(heartY(L.ents[i], w.o[i]) - w.h.y) < 5) tie = { i, u: 0.25 + R() * 0.45, x: (R() - 0.5) * 1.6 }; }
      if (tie) { n = 10 + Math.floor(R() * 70); fx = fy = 0; }
      else if (kind < 0.72 || !hearts.length) {
        const r = R();
        fx = r < 0.4 ? (R() < 0.5 ? -1 : 1) * (0.5 + R() * 1.7) : (R() - 0.5) * 2 * 2.2;
        fy = R() < 0.5 ? -1.5 - R() * 0.75 : (R() - 0.6) * 3.4;
        if (R() < 0.12) { fx = 0; }
        n = 8 + Math.floor(R() * 34); tap = R() < 0.35;
      } else {
        const i = hearts[Math.floor(R() * hearts.length)], s = w.o[i];
        fx = heartX(L.ents[i], s) + (R() - 0.5) * 3.6; fy = heartY(L.ents[i], s) + (R() - 0.5) * 3.6;
        rel = false; tap = true; n = 8 + Math.floor(R() * R() * 130);
        if (R() < 0.5) tie = { i, u: 1, x: fx - heartX(L.ents[i], s), y: fy - heartY(L.ents[i], s) }; // go along with it
      }
      if (L.twin && R() < 0.3 && rel && !tie) { fx = L.twin === 'x' ? COLS - w.h.x + fx * 0.6 : w.h.x + fx * 0.6; fy = L.twin === 'x' ? w.h.y + fy * 0.6 : L.rows - w.h.y + fy * 0.6; rel = false; tap = true; }
      if (R() < 0.25) n = 40 + Math.floor(R() * 110);
      if (held) { [fx, fy] = held; rel = true; tie = null; n = 420; tap = true; }
      let dead = false, won = false, nn = null, cut = tap;
      // a long hold leaves a mark every few steps, so that any moment of it can be gone back to
      const mark = () => {
        const cost = cur.cost + path.length / 2 + (cut ? 14 : 2); nn = { w, p: cur, path, tap: cut, cost, seen: 0, light };
        if (won) { if ((w.sp & full) === full && (!best || cost < best.cost)) { best = nn; when = sims; if (!first) first = sims; } return; }
        const kk = key(L, w), old = arch.get(kk);
        if (!old) { nn.at = list.length; arch.set(kk, nn); list.push(nn); put(nn); }
        else if (cost < old.cost - 1) { nn.seen = old.seen * 0.5; nn.at = old.at; arch.set(kk, nn); list[nn.at] = nn; if (old.cell[old.in] === old) { old.cell[old.in] = nn; nn.cell = old.cell; nn.in = old.in; } }
      };
      for (let k = 0; k < n; k++) {
        const e = tie && L.ents[tie.i], s = tie && w.o[tie.i];
        const gx = tie ? w.h.x + (heartX(e, s) - w.h.x) * tie.u + tie.x : rel ? w.h.x + fx : fx, gy = tie ? w.h.y + (heartY(e, s) - w.h.y) * tie.u + (tie.y || 0) : rel ? w.h.y + fy : fy;
        if (!light || (tap && k === 0)) light = { x: gx, y: gy };
        else { const dx = gx - light.x, dy = gy - light.y, d = Math.sqrt(dx * dx + dy * dy), m = d > 0.24 ? 0.24 / d : 1; light = { x: light.x + dx * m, y: light.y + dy * m }; }
        light = { x: q(Math.max(0, Math.min(COLS, light.x))), y: q(Math.max(-1, Math.min(L.rows + 0.5, light.y))) };
        const was = w; w = step(L, w, light); sims++;
        path.push(light.x, light.y);
        if (w.dead) { dead = true; deaths[w.how] = (deaths[w.how] || 0) + 1; break; }
        if (w.win) { won = true; mark(); break; }
        if (k % 10 === 9 && k < n - 4) { mark(); cur = nn; path = []; cut = false; }
        if (k > 24 && was.h.x === w.h.x && was.h.y === w.h.y && !w.lit.some(i => L.ents[i].k !== 'fire' && was.o[i].x !== w.o[i].x || was.o[i].y !== w.o[i].y || L.ents[i].T)) break;
      }
      if (dead || won) break;
      if (path.length) mark();
      cur = nn;
    }
  }
  if (!best) return { ok: false, reach: [...where.keys()].map(k => k.split(',').map(Number)), cells: arch.size, sims, deaths, ms: Date.now() - t0 };
  const segs = [];
  for (let n = best; n && n.path; n = n.p) segs.push(n);
  segs.reverse();
  return { ok: true, w: best.w, cost: best.cost, first, segs: segs.map(s => s.path), tap: segs.map(s => s.tap), steps: segs.reduce((a, s) => a + s.path.length / 2, 0), cells: arch.size, sims, deaths, ms: Date.now() - t0 };
}

// runs a recorded path again
export function replay(L, segs, from) {
  let w = from || init(L); const lit = new Set();
  for (const s of segs) for (let k = 0; k < s.length; k += 2) { w = step(L, w, { x: s[k], y: s[k + 1] }); w.lit.forEach(i => lit.add(i)); if (w.dead || w.win) return { w, lit }; }
  return { w, lit };
}

// text picture of a state, for looking at a level in a terminal
export function draw(L, w) {
  const g = [];
  for (let y = 0; y < L.rows; y++) { g.push([]); for (let x = 0; x < COLS; x++) { const c = L.def.map[y][x]; g[y].push('#^-%*E'.includes(c) ? c : '.'); } }
  L.ents.forEach((e, i) => { const s = w.o[i]; if (s.m === 9) return; const y = Math.floor(s.y), x0 = Math.floor(s.x - e.w / 2 + 0.2), x1 = Math.floor(s.x + e.w / 2 - 0.2); for (let x = x0; x <= x1; x++) if (g[y] && g[y][x]) g[y][x] = e.k[0]; });
  const hx = Math.floor(w.h.x), hy = Math.floor(w.h.y); if (g[hy]) g[hy][hx] = '@';
  return g.map(r => r.join('')).join('\n');
}
