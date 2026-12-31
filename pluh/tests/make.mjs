// invents puzzles, plays each one to the end in every way and keeps the interesting ones: node tests/make.mjs world [count]
import { drop, moves, solvable, settle } from '../js/rules.js';
export const key = l => l.map(d => d.v + d.k + d.ice).sort().join(',');
// how a puzzle feels: chance that random moves solve it, whether the first obvious burst is a trap, the least number of cuts
export function weigh(list, cuts, target) {
  const memo = new Map(), chance = new Map(); let cells = 0;
  const p = (l, c) => { if (!l.length) return 1; const id = c + '|' + key(l); if (chance.has(id)) return chance.get(id); if (++cells > 25000) return 0; chance.set(id, 0); if (!solvable(l, c, target, memo)) return 0; const m = moves(l, c, target); const r = m.length ? m.reduce((s, x) => s + p(x.list, x.cuts), 0) / m.length : 0; chance.set(id, r); return r; };
  const now = p(list, cuts); if (!now || cells > 25000) return null;
  const first = moves(list, cuts, target), good = first.filter(m => solvable(m.list, m.cuts, target, memo)), full = x => x.list.length < list.length - 1 + (x.cut !== undefined ? 1 : 0);
  const obvious = first.filter(full), trap = obvious.some(m => !good.includes(m)); let len = 0, l = list, c = cuts; while (l.length && len < 30) { const m = moves(l, c, target).filter(x => solvable(x.list, x.cuts, target, memo)).sort((a, b) => a.list.length - b.list.length)[0]; if (!m) break; l = m.list; c = m.cuts; len++; }
  return { hard: -Math.log2(now), first: good.length / first.length, trap, obvious: obvious.length, len };
}
export function least(list, target, max = 3) { for (let c = 0; c <= max; c++) if (solvable(list, c, target)) return c; return -1; }

// ---- the book of levels -------------------------------------------------------------------------------------------------
if (process.argv[1]?.endsWith('make.mjs')) {
  const { Worker, isMainThread, workerData, parentPort } = await import('node:worker_threads'); const fs = await import('node:fs');
  let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)];
  // one random list whose sum is n full drops
  const parts = (total, n, value) => { for (let k = 0; k < 400; k++) { const l = Array.from({ length: n - 1 }, value), rest = total - l.reduce((a, b) => a + b, 0); if (rest !== 0 && rest !== undefined && ok(rest, value)) return [...l, rest]; } return null; };
  const ok = (v, value) => value.test(v);
  // pouring everything into one drop and cutting it into tens is a nice discovery once, and no thinking at all after that
  const lazy = (l, t, c) => { if (l.some(d => d.ice)) return false; const n = l.reduce((a, d) => a + d.v, 0) / t; return n === 1 || (n === 2 && c >= 1) || (n === 4 && c >= 3); };
  const plain = Object.assign(() => rnd() < .82 ? int(1, 9) : int(11, 18), { test: v => v > 0 && v < 20 && v !== 10 });
  const minus = Object.assign(() => rnd() < .34 ? -int(1, 7) : rnd() < .7 ? int(1, 9) : int(11, 19), { test: v => v > -9 && v < 20 && v !== 10 });
  const cent = Object.assign(() => 5 * (rnd() < .85 ? int(1, 19) : int(21, 32)), { test: v => v > 0 && v < 165 && v !== 100 && v % 5 === 0 });
  const part = Object.assign(() => pick([1, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 10, 12]), { test: v => v > 0 && v < 15 && v !== 8 });
  const make = {
    ten: (n, s) => parts(s * 10, n, plain)?.map(v => drop(v)),
    ice: (n, s) => { const l = parts(s * 10, n, plain); if (!l) return null; const m = int(1, Math.min(3, n - 2)); return l.map((v, i) => drop(v, 'w', i < m ? int(1, Math.min(2, s - 1)) : 0)); },
    oil: (n, s) => { const l = parts(s * 10, n, plain); return l && l.map(v => { const q = rnd(); return drop(v, q < .42 ? 'w' : q < .84 ? 'o' : 's'); }); },
    minus: (n, s) => { const l = parts(s * 10, n, minus); return l && l.some(v => v < 0) ? l.map(v => drop(v)) : null; },
    cent: (n, s) => parts(s * 100, n, cent)?.map(v => drop(v)),
    part: (n, s) => parts(s * 8, n, part)?.map(v => drop(v)),
    all: (n, s) => { const l = parts(s * 10, n, rnd() < .5 ? minus : plain); if (!l) return null; const f = rnd(); return l.map((v, i) => drop(v, f < .3 ? pick(['w', 'o', 's', 'w', 'o']) : 'w', f > .6 && i < 2 && s > 1 ? 1 : 0)); },
  };
  const PLAN = [ // kind, target, levels, difficulty from and to, first levels by hand
    ['ten', 10, 20, 1.5, 6.2, ['7 3|0', '6 4 8 2|0', '5 2 3|0', '20|1', '14 3 3|1', '9 9 2|1', '1 8 4 5 2|0', '7 7 6|1']], ['ice', 10, 15, 1.5, 7, ['7 6 3 4i1|0', '8 5i1 2 5i1|0', '20 3i1 7i1|1']], ['oil', 10, 15, 1.5, 7, ['7w 7o 3w 3o|0', '6w 4o 7o 3s 6o 4w|0', '7w 7o 6s|1']], ['minus', 10, 15, 1.5, 7, ['13 -3|0', '8 5 -3|0', '9 -4 6 -1|0']], ['cent', 100, 15, 1.5, 7, ['75 25|0', '60 90 10 40|0', '150 50|1']], ['part', 8, 15, 1.5, 7, ['4 4|0', '8x 4 2 2|0', '6 6 4|1']], ['all', 10, 15, 5, 10, []]];
  const hand = (s, t) => { const [l, c] = s.split('|'); return { t, c: +c, d: l.split(' ').filter(x => !x.endsWith('x')).map(x => { const m = x.match(/^(-?\d+)([wos]?)(?:i(\d))?$/); return drop(+m[1], m[2] || 'w', +m[3] || 0); }) }; };
  if (isMainThread) {
    const jobs = PLAN.map((p, i) => i), out = []; const many = [...jobs, 'day']; await Promise.all(Array.from({ length: 4 }, async () => { while (many.length) { const w = many.shift(); out[w === 'day' ? 7 : w] = await new Promise((r, e) => { const q = new Worker(new URL(import.meta.url), { workerData: w, argv: process.argv.slice(2) }); q.on('message', r); q.on('error', e); }); } }));
    const pack = l => `[${l.t}, ${l.c}, '${l.d.map(d => d.v + (d.k === 'w' ? '' : d.k) + (d.ice ? 'i' + d.ice : '')).join(' ')}']`; let text = "// Written by tests/make.mjs: every puzzle is solved by the machine with exactly this many cuts, and ordered by how hard it is.\nimport { drop } from './rules.js';\nconst read = ([t, c, s]) => ({ t, c, d: s.split(' ').map(x => { const m = x.match(/^(-?\\d+)([wos]?)(?:i(\\d))?$/); return drop(+m[1], m[2] || 'w', +m[3] || 0); }) });\n";
    text += 'export const WORLDS = [\n' + PLAN.map((p, i) => `  { id: '${p[0]}', levels: [\n${out[i].map(l => '    ' + pack(l) + ',').join('\n')}\n  ].map(read) },\n`).join('') + '];\n// one a day\nexport const DAYS = [\n' + out[7].map(l => '  ' + pack(l) + ',').join('\n') + '\n].map(read);\n'; fs.writeFileSync(new URL('../js/levels.js', import.meta.url), text); console.log(out.map((o, i) => `${PLAN[i]?.[0] || 'day'}: ${o.length}, ${o.map(l => l.w ? l.w.hard.toFixed(1) + (l.w.trap ? '!' : '') : '-').join(' ')}`).join('\n'));
  } else {
    const day = workerData === 'day', [kind, target, count, from, to, first] = day ? ['ten', 10, 120, 5, 8.5, []] : PLAN[workerData]; seed = day ? 777 : 31 + workerData * 97; const levels = first.map(s => hand(s, target)), pool = [], t0 = Date.now(), seen = new Set();
    while (Date.now() - t0 < (day ? 26000 : 20000)) { const n = int(3, day ? 6 : kind === 'all' ? 7 : 6), s = int(1, 4), k = day ? pick(['ten', 'ten', 'ice', 'oil', 'minus']) : kind, d = make[k](n, s); if (!d) continue; const id = key(d); if (seen.has(id)) continue; seen.add(id); if (d.some(a => !a.ice && a.v === target)) continue; if (kind === 'part' && d.length > 5 && rnd() < .5) continue; const c = least(d, target, 3); if (c < 0 || lazy(d, target, c)) continue; const w = weigh(d, c, target); if (!w || w.hard < 1) continue; pool.push({ t: target, c, d, w, k }); }
    // a level is good when there is something to think about: few right first steps, a trap, not too many drops
    const used = new Set(levels.map(l => key(l.d))), need = count - levels.length; const shape = l => l.k + l.c + l.d.length; let last = '', before = '';
    for (let i = 0; i < need; i++) { const u = need > 1 ? i / (need - 1) : 1, wave = day ? (rnd() - .5) * 3 : (i % 5 === 4 ? .7 : i % 5 === 0 ? -.8 : 0), want = day ? (from + to) / 2 + wave : from + (to - from) * u ** 1.15 + wave; const score = l => Math.abs(l.w.hard - want) + (l.w.trap ? 0 : .35) + l.w.first * .5 + l.d.length * .12 + (shape(l) === last ? .5 : 0) + (shape(l) === before ? .25 : 0) + (new Set(l.d.map(x => x.v)).size < l.d.length - 1 ? .2 : 0); let best = null, bs = 1e9; for (const l of pool) { if (used.has(key(l.d))) continue; const q = score(l); if (q < bs) { bs = q; best = l; } } if (!best) break; used.add(key(best.d)); before = last; last = shape(best); levels.push(best); }
    parentPort.postMessage(levels);
  }
}
