import assert from 'node:assert'; import { compile, init, step, boxOf } from '../js/sim.js'; import { draw } from './solver.mjs';
const flat = (mid, ents, extra) => compile({ id: 't', map: [...Array(16 - mid.length - 2).fill('..........'), ...mid, '##########', '##########'], ents, ...extra });
const run = (L, w, n, f) => { for (let i = 0; i < n && !w.dead && !w.win; i++) w = step(L, w, typeof f === 'function' ? f(w, i) : f); return w; };
{ // walks to the light and stops under it
  const L = flat(['M........E'], {}); let w = init(L); w = run(L, w, 200, w => ({ x: Math.min(6, w.h.x + 1.5), y: w.h.y })); assert(Math.abs(w.h.x - 6) < 0.3 && w.h.g, 'walk'); w = run(L, w, 100, w => ({ x: w.h.x + 1, y: w.h.y })); assert(w.win, 'exit'); }
{ // nothing moves without light
  const L = flat(['...r......', '..........', 'M........E'], { r: { k: 'rock' } }); const w = init(L); assert(step(L, w, null) === w); const v = step(L, w, { x: 9, y: 2 }); assert(v.o[0] === w.o[0] && v.h === w.h); }
{ // a step is hopped over, two are not
  let L = flat(['M..#.....E'], {}); let w = run(L, init(L), 300, w => ({ x: w.h.x + 1.5, y: w.h.y })); assert(w.win, 'hop one');
  L = flat(['...#......', 'M..#.....E'], {}); w = run(L, init(L), 300, w => ({ x: w.h.x + 1.5, y: w.h.y - 1.9 })); assert(!w.win, 'two is a wall'); }
{ // gaps: two tiles yes, three no
  for (const [g, ok] of [['##..######', 1], ['##...#####', 0]]) { const L = compile({ id: 'g', map: [...Array(13).fill('..........'), 'M........E', g, g] }); const w = run(L, init(L), 300, w => ({ x: Math.min(9.6, w.h.x + 1.5), y: w.h.y - 0.3 })); assert(!!w.win === !!ok, 'gap ' + g + ' ' + JSON.stringify(w.h)); } }
{ // a rock falls only while lit, and kills only the living
  const L = flat(['r.........', '..........', '..........', '..........', 'M........E'], { r: { k: 'rock' } }); let w = run(L, init(L), 60, { x: 0.5, y: init(L).h.y }); assert(!w.dead); w = run(L, init(L), 60, { x: 0.5, y: 9.4 }); assert(!w.dead, 'hero asleep: ' + w.how); }
{ // stand on a leaf lit from above: it sleeps; lit from beside: it sinks
  const L = compile({ id: 'l', map: [...Array(9).fill('..........'), '.M........', '..........', '..........', '.........E', '##########', '##########', '##########'], ents: {} });
  assert(L); }
{ // light run backwards undoes a fall
  const L = flat(['r.........', '..........', '..........', '..........', 'M........E'], { r: { k: 'rock', pre: 60 } }, { rev: 1 }); let w = init(L); const y = w.o[0].y; w = run(L, w, 80, (w) => ({ x: 0.5, y: w.o[0].y - 1 })); assert(w.o[0].y < y - 2, 'unfall ' + y + ' ' + w.o[0].y); }
{ // flower lifts the hero
  const L = flat(['..........', 'M.f......E'], { f: { k: 'flower', rise: 3, T: 2.5 } }); let w = init(L); w = run(L, w, 200, w => ({ x: Math.min(2.75, w.h.x + 1.5), y: w.h.y + 1 })); assert(w.h.y < init(L).h.y - 2.5 && !w.dead, 'flower ' + w.h.y + w.how); }
console.log('sim ok');
