// How long does the downpour last for a slow, an average and a quick player? A machine plays it by the same rules, without pictures.
import { Play } from '../js/play.js'; import { canCut } from '../js/rules.js';
const mute = new Proxy({}, { get: () => () => { } }); const look = { tick() { }, ring() { } };
function game(think, seed, clever) {
  let s = seed; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; let end = null, combo = 0; const P = new Play(look, mute, { over: o => { end = o; }, burst: k => { combo = Math.max(combo, k); } }); P.size(400, 860, { t: 84, b: 14 }); P.rain(rnd); let next = 1, t = 0;
  while (!end && t < 300 && P.j.list.length < 120) {
    P.update(1 / 60); t += 1 / 60; next -= 1 / 60; if (next > 0) continue; const l = P.j.list.filter(b => !b.full && b.wait <= 0 && b.y > 40); let act = null;
    const twenty = l.find(b => b.v % 10 === 0 && b.v > 10); if (twenty) act = () => P.cut(twenty, 1, 0);
    if (!act && clever) { for (const a of l) for (const b of l) if (!act && a !== b && a.v + b.v === 20) act = () => P.join(a, b); }
    if (!act) for (const a of l) for (const b of l) if (!act && a !== b && (a.v + b.v) % 10 === 0 && a.v + b.v < 50) act = () => P.join(a, b);
    if (!act) { const big = l.find(b => b.v > 10 && canCut(b)); if (big && rnd() < .5) act = () => P.cut(big, 1, 0); }
    if (!act && l.length > 5) { for (const a of l) for (const b of l) for (const c of l) if (!act && a !== b && b !== c && a !== c && a.v + b.v + c.v === 10) act = () => P.join(a, b); }
    if (!act && l.length > 8) { const a = [...l].sort((x, y) => x.v - y.v); act = () => P.join(a[0], a[1]); }
    if (act) { act(); next = think * (.7 + rnd() * .6); } else next = .25;
  } return { t, score: P.score, tens: P.tens, combo };
}
const { Worker, isMainThread, workerData, parentPort } = await import('node:worker_threads'); const WHO = [['very slow', 4, 0], ['slow', 2.8, 0], ['average', 1.9, 0], ['average with twenties', 1.9, 1], ['quick', 1.2, 1], ['master', .8, 1]];
if (isMainThread) { const todo = WHO.map((_, i) => i), out = []; await Promise.all([1, 2, 3].map(async () => { while (todo.length) { const i = todo.shift(); out[i] = await new Promise((r, e) => { const w = new Worker(new URL(import.meta.url), { workerData: i }); w.on('message', r); w.on('error', e); }); } })); console.log(out.join('\n')); }
else { const [name, think, clever] = WHO[workerData], r = [1, 2, 3, 4, 5, 6].map(i => game(think, i * 7919, clever)), m = k => { const a = r.map(x => x[k]).sort((x, y) => x - y); return `${Math.round(a[0])}…${Math.round(a[3])}…${Math.round(a[5])}`; }; parentPort.postMessage([name.padEnd(22), 'seconds', m('t'), ' tens', m('tens'), ' points', m('score'), ' combo', m('combo')].join(' ')); }
