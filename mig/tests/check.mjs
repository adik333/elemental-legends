// node tests/check.mjs [ids...] [--ms=20000] [--write]: plays every level, writes solutions for the hints
import { compile, init } from '../js/sim.js'; import { solve, replay, draw, rng } from './solver.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs'; import os from 'node:os';
import { decode } from '../js/stage.js';
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => a.slice(2).split('='))), ids = args.filter(a => !a.startsWith('--'));
const { LEVELS } = await import('../js/levels.js?' + Date.now());
if (isMainThread) {
  const want = LEVELS.filter(l => !ids.length || ids.some(i => l.id === i || (i.endsWith('*') && l.id.startsWith(i.slice(0, -1)))));
  const queue = want.map(l => l.id), out = {};
  await Promise.all(Array.from({ length: Math.min(os.cpus().length, queue.length) }, () => new Promise(done => {
    const w = new Worker(new URL(import.meta.url), { workerData: 1, argv: args });
    const next = () => { const id = queue.shift(); if (id) w.postMessage(id); else { w.terminate(); done(); } };
    w.on('message', r => { out[r.id] = r; next(); }); w.on('error', e => { console.log('ERR', e.message); done(); }); next();
  })));
  for (const l of want) { const r = out[l.id]; if (r) console.log(r.line); }
  if ('write' in opt) {
    const f = new URL('../js/hints.js', import.meta.url); let old = {}; try { old = (await import(f.href + '?' + Date.now())).HINTS; } catch { /* first time */ }
    for (const l of want) if (out[l.id]?.hint) old[l.id] = out[l.id].hint;
    const live = new Set(LEVELS.map(l => l.id));
    fs.writeFileSync(f, '// Written by tests/check.mjs --write: how the machine itself passed every level (light positions, 1/20 of a tile).\nexport const HINTS = {\n' + Object.entries(old).filter(([k]) => live.has(k)).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n') + '\n};\n');
  }
} else {
  // path to text: runs of steps; each step is the change in 1/20 tiles, written as pairs of letters
  const enc = (segs, tap) => { const o = []; let px = 0, py = 0; segs.forEach((s, k) => { for (let i = 0; i < s.length; i += 2) { const x = Math.round(s[i] * 20), y = Math.round(s[i + 1] * 20); const jump = (i === 0 && (tap[k] || k === 0)) || Math.abs(x - px) > 20 || Math.abs(y - py) > 20; if (jump) o.push('!' + x + ',' + y + ';'); else o.push(String.fromCharCode(86 + x - px, 86 + y - py)); px = x; py = y; } }); return o.join(''); };
  // a found way is jerky and full of waiting: cut out what is not needed and straighten the hand
  const polish = (L, segs, need, ms) => {
    let P = segs.flat(), R = rng(5), t0 = Date.now(); const good = q => { const w = replay(L, [q]).w; return w.win && (w.sp & need) === need && q.length; };
    const rough = q => { let r = 0; for (let i = 4; i < q.length; i += 2) r += Math.hypot(q[i] - 2 * q[i - 2] + q[i - 4], q[i + 1] - 2 * q[i - 1] + q[i - 3]); return r; };
    if (!good(P)) return null; let cost = P.length / 2 + rough(P) * 4;
    while (Date.now() - t0 < ms) {
      const n = P.length / 2, i = Math.floor(R() * n), m = Math.min(n - i, 2 + Math.floor(R() * R() * 90)); let q;
      if (R() < .5) q = [...P.slice(0, i * 2), ...P.slice((i + m) * 2)];
      else { q = P.slice(); const a = i, b = Math.min(n - 1, i + m), bow = R() < .5 ? 0 : (R() - .5) * 1.2; for (let k = a; k <= b; k++) { const u = (k - a) / Math.max(1, b - a), e = u * u * (3 - 2 * u); q[k * 2] = Math.round((P[a * 2] + (P[b * 2] - P[a * 2]) * e) * 20) / 20; q[k * 2 + 1] = Math.round((P[a * 2 + 1] + (P[b * 2 + 1] - P[a * 2 + 1]) * e + bow * u * (1 - u) * 4) * 20) / 20; } }
      const c = q.length / 2 + rough(q) * 4; if (c >= cost) continue; const w = good(q); if (!w) continue; let used = replay(L, [q]).w.n; P = q.slice(0, used * 2); cost = P.length / 2 + rough(P) * 4;
    }
    return P;
  };
  parentPort.on('message', id => {
    const def = LEVELS.find(l => l.id === id), L = compile(def), ms = +(opt.ms || 12000);
    const a = solve(L, { ms, seed: +(opt.seed || 1) });
    let line = `${id.padEnd(6)} ${def.ru.padEnd(24)} `, hint = null;
    if (!a.ok) line += `NOT PASSED cells ${a.cells} sims ${a.sims} ${JSON.stringify(a.deaths)}`; if (!a.ok) { const g = def.map.map(r => [...r]); for (const [x, y] of a.reach) if (g[y] && '.'.includes(g[y][x] || '')) g[y][x] = '·'; line += '\n' + g.map(r => '       ' + r.join('')).join('\n'); }
    else {
      const lit = [...replay(L, a.segs).lit].map(i => L.ents[i].k); const unused = L.ents.filter((e, i) => !e.dead && !replay(L, a.segs).lit.has(i)).map(e => e.k);
      line += `ok ${(a.steps / 60).toFixed(1)}s taps ${a.tap.filter(Boolean).length} tries ${(a.first/1000).toFixed(0)}k sp ${a.w.sp.toString(2).replace(/0/g, '').length}`;
      if (unused.length) line += ` asleep:${unused}`;
      // is there a level at all once its things are taken away?
      const bare = compile({ ...def, ents: Object.fromEntries(Object.entries(def.ents || {}).map(([k, e]) => [k, { ...e, k: 'bell', T: 0.001 }])) });
      bare.ents = []; const t = solve(bare, { ms: 1200, first: true }); if (t.ok) line += ' (passable bare)';
      const f = L.sparks.length ? solve(L, { ms: ms * 1.3, seed: 7, all: true }) : a;
      if (f.ok) { line += ` | all sparks ${(f.steps / 60).toFixed(1)}s tries ${(f.first/1000).toFixed(0)}k`; const r = replay(L, f.segs); if (!r.w.win) line += ' REPLAY FAILS'; } else line += ` | SPARKS NOT REACHED`;
      const b = f.ok ? f : a, P = polish(L, b.segs, b.w.sp, Math.min(ms * .5, 4000)); if (!P) line += ' POLISH FAILS'; else { hint = { f: +(P.length / 120).toFixed(1), p: enc([P], [true]), n: P.length / 2 }; line += ` hint ${hint.f}s`; const e = replay(L, [decode(hint.p)]).w; if (!e.win || e.sp !== b.w.sp && (e.sp & b.w.sp) !== b.w.sp) { line += ' HINT FAILS'; hint = null; } }
    }
    parentPort.postMessage({ id, line, hint });
  });
}
