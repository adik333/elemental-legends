// How many levels give in to a finger that is simply held at the same place next to the hero?
import { LEVELS } from '../js/levels.js'; import { compile, init, step, COLS } from '../js/sim.js';
const line = []; for (const d of LEVELS) { const L = compile(d); L.forget = !L.def.rev && !L.ents.some(e => e.k === 'glass'); let win = 0, n = 0, sp = 0; const s = L.exit.x > L.start.x ? 1 : -1;
  for (let dx = .6; dx <= 2.1; dx += .3) for (let dy = -2.1; dy <= 1.2; dy += .3) { if (dx * dx + dy * dy > 4.9) continue; n++; let w = init(L); for (let i = 0; i < 1500 && !w.dead && !w.win; i++) { const v = step(L, w, { x: Math.max(0, Math.min(COLS, w.h.x + dx * s)), y: w.h.y + dy }); if (v === w) break; w = v; } if (w.win) { win++; if (w.sp === (1 << L.sparks.length) - 1) sp++; } }
  line.push(`${d.id} ${win}/${n}${sp ? ` *${sp}` : ''}`); }
for (let i = 0; i < 10; i++) console.log([0, 1, 2, 3, 4].map(c => line[c * 10 + i].padEnd(18)).join(''));
