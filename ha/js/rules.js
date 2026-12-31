// The rules, without pictures. People stand in a grid and look right, down, left or up (0..3).
// Laughter goes to whoever sees somebody laughing; the first one in the line hides those behind.
//   n  an ordinary one            l  a loud one: everybody beside hears the laugh, wherever they look
//   g  a grump: looks at nobody, gives in when two beside laugh          s  a strict one: must never see or hear laughter
//   1 2 3  twins: when one laughs, so does the other
export const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], LOOK = '>v<^';
// a board is written as rows of words: ">" "vl" "g" "^s" "<1" "#" (a tree) "." (nobody)
export function read(text) {
  const rows = text.split('/').map(r => r.trim().split(/\s+/)), W = rows[0].length, H = rows.length, at = {}, men = [], trees = [];
  rows.forEach((r, y) => r.forEach((c, x) => { if (c === '.') return; if (c === '#') { trees.push({ x, y }); at[x + ',' + y] = -1; return; } const g = c === 'g', d = g ? -1 : LOOK.indexOf(c[0]);   // "o" looks at you
    at[x + ',' + y] = men.length; men.push({ x, y, d, t: g ? 'g' : c[1] || 'n' }); }));
  men.forEach(m => { m.see = DIR.map(([dx, dy]) => { let x = m.x + dx, y = m.y + dy; while (x >= 0 && y >= 0 && x < W && y < H) { const q = at[x + ',' + y]; if (q !== undefined) return q; x += dx; y += dy; } return -1; }); m.by = DIR.map(([dx, dy]) => at[`${m.x + dx},${m.y + dy}`] ?? -1).filter(i => i >= 0); });
  men.forEach((m, i) => { m.twin = /\d/.test(m.t) ? men.findIndex((o, j) => j !== i && o.t === m.t) : -1; }); return { W, H, men, trees };
}
export const write = (b, look = b.men.map(m => m.d)) => { const g = Array.from({ length: b.H }, () => Array(b.W).fill('.')); b.trees.forEach(t => { g[t.y][t.x] = '#'; }); b.men.forEach((m, i) => { g[m.y][m.x] = m.t === 'g' ? 'g' : (LOOK[look[i]] || 'o') + (m.t === 'n' ? '' : m.t); }); return g.map(r => r.join(' ')).join('/'); };
export const canTell = m => m.t !== 'g' && m.t !== 's', canTurn = m => m.t !== 'g';

// One joke: who laughs, wave after wave. on: those who laugh already. Stops at once when a strict one notices.
export function tell(men, look, first, on = new Uint8Array(men.length)) {
  const waves = [[first]]; on[first] = 1;
  for (; ;) {
    const next = []; for (let i = 0; i < men.length; i++) { if (on[i]) continue; const m = men[i]; let yes = false, near = 0; for (const j of m.by) if (on[j]) { near++; if (men[j].t === 'l') yes = true; } if (m.t === 'g') yes ||= near > 1; else { const s = m.see[look[i]]; yes ||= s >= 0 && !!on[s]; if (m.twin >= 0 && on[m.twin]) yes = true; } if (yes) { if (m.t === 's') return { waves, on, caught: i }; next.push(i); } }
    if (!next.length) return { waves, on, caught: -1 }; for (const i of next) on[i] = 1; waves.push(next);
  }
}
export const all = (men, on) => men.every((m, i) => m.t === 's' ? !on[i] : on[i]);

// All ways to win with this many jokes and turns. Those whom nothing can reach must be told the joke, which saves most of the work.
export function ways(b, jokes, turns, cap = 1e9) {
  const { men } = b, n = men.length, look = men.map(m => m.d), out = []; let tried = 0; const can = men.map((m, i) => i).filter(i => canTurn(men[i])), tellers = men.map((m, i) => i).filter(i => canTell(men[i])); const deaf = men.map(m => m.t !== 'g' && m.twin < 0 && !m.by.some(j => men[j].t === 'l'));
  const test = moved => {
    const must = []; for (let i = 0; i < n; i++) { const m = men[i], s = m.t === 'g' ? 0 : m.see[look[i]]; if (m.t === 's') { if (s >= 0 && men[s].t !== 's') return; if (!deaf[i]) return; } else if (deaf[i] && (s < 0 || men[s].t === 's')) { must.push(i); if (must.length > jokes) return; } } if (must.some(i => !canTell(men[i]))) return;
    const go = (k, from, on, told) => { if (k === 0) { if (all(men, on)) out.push({ turns: moved.map(i => [i, look[i]]), jokes: told }); return; } for (let q = from; q < tellers.length; q++) { const i = tellers[q]; if (on[i]) continue; tried++; const o = on.slice(), r = tell(men, look, i, o); if (r.caught < 0) go(k - 1, q + 1, o, [...told, i]); } };
    if (must.length === jokes) { const o = new Uint8Array(n); for (const i of must) { if (tell(men, look, i, o).caught >= 0) return; } if (all(men, o)) out.push({ turns: moved.map(i => [i, look[i]]), jokes: must }); tried++; return; } go(jokes, 0, new Uint8Array(n), []);
  };
  const turn = (k, from, moved) => { if (out.length >= cap) return; if (k === 0) { test(moved); return; } for (let q = from; q < can.length; q++) { const i = can[q], was = look[i]; for (let d = 0; d < 4; d++) if (d !== was) { look[i] = d; turn(k - 1, q + 1, [...moved, i]); } look[i] = was; } };
  turn(turns, 0, []); return out;
}

// a board where one joke per root reaches everybody: everyone is made to look at somebody who laughs earlier
export function grow(W, H, n, kinds, roots, rnd) {
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cells = mix([...Array(W * H).keys()]); const trees = Math.round((W * H - n) * (kinds.tree || 0)); const man = cells.slice(0, n), g = Array.from({ length: H }, () => Array(W).fill('.')); cells.slice(n, n + trees).forEach(c => { g[Math.floor(c / W)][c % W] = '#'; }); const t = man.map(() => 'n'); let k = 0; for (const [c, q] of Object.entries(kinds)) if (c !== 'tree') for (let i = 0; i < q; i++) t[k++] = c; if (k > n) return null; mix(t);
  man.forEach((c, i) => { g[Math.floor(c / W)][c % W] = t[i] === 'g' ? 'g' : '>' + (t[i] === 'n' ? '' : t[i]); }); const b = read(g.map(r => r.join(' ')).join('/')), { men } = b, look = men.map(() => 0), on = new Uint8Array(n); const free = men.map((_, i) => i).filter(i => canTell(men[i])); if (free.length < roots) return null; mix(free);
  for (let q = 0; q < roots; q++) { const f = free.find(i => !on[i]); if (f === undefined) return null; on[f] = 1; const m = men[f], out = [0, 1, 2, 3].filter(d => m.see[d] < 0 || men[m.see[d]].t === 's'); look[f] = out.length ? pick(out) : int(0, 3); if (!out.length && roots > 1) return null; }
  for (let go = true; go;) { go = false; const c = []; men.forEach((m, i) => { if (on[i] || m.t === 's') return; if (m.t === 'g') { if (m.by.filter(j => on[j]).length > 1) c.push([i, -1]); return; } if (m.by.some(j => on[j] && men[j].t === 'l') || (m.twin >= 0 && on[m.twin])) { c.push([i, int(0, 3)]); return; } for (let d = 0; d < 4; d++) { const s = m.see[d]; if (s >= 0 && on[s]) c.push([i, d]); } }); if (c.length) { const [i, d] = pick(c); on[i] = 1; look[i] = d; go = true; } }
  for (let i = 0; i < n; i++) if (men[i].t === 's') { const d = [0, 1, 2, 3].filter(d => men[i].see[d] < 0 || men[men[i].see[d]].t === 's'); if (!d.length) return null; look[i] = pick(d); } else if (!on[i]) return null;
  return read(write(b, look));
}
// Parties: a big full square, one joke, and laughter runs all the way. 0 rings, 1 spiral, 2 snake, 3 two spirals, 4 diagonal
export function party(kind, W, H) {
  const go = Array.from({ length: H }, () => Array(W).fill('')), arrow = (x, y, a, b) => { go[y][x] = LOOK[DIR.findIndex(([p, q]) => p === a - x && q === b - y)]; };
  if (kind === 0 || kind === 4) { const cx = kind ? 0 : W >> 1, cy = kind ? H - 1 : H >> 1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = cx - x, dy = cy - y; if (!dx && !dy) go[y][x] = 'o'; else if (kind ? (x + y) % 2 ? dx : !dy : Math.abs(dx) > Math.abs(dy) || (Math.abs(dx) === Math.abs(dy) && (x + y) % 2)) arrow(x, y, x + Math.sign(dx), y); else arrow(x, y, x, y + Math.sign(dy)); } }
  else { let path = []; if (kind === 2) for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) path.push([y % 2 ? W - 1 - i : i, y]); else { const seen = new Set(); let x = 0, y = 0, d = 0; for (let i = 0; i < W * H; i++) { path.push([x, y]); seen.add(x + ',' + y); let a = x + DIR[d][0], b = y + DIR[d][1]; if (a < 0 || b < 0 || a >= W || b >= H || seen.has(a + ',' + b)) { d = (d + 1) % 4; a = x + DIR[d][0]; b = y + DIR[d][1]; } x = a; y = b; } path.reverse(); } path.forEach(([x, y], i) => i ? arrow(x, y, ...path[i - 1]) : (go[y][x] = 'o')); }
  return go.map(r => r.join(' ')).join('/');
}
