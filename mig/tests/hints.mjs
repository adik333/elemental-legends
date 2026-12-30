// every stored hint must still finish its level: node tests/hints.mjs
import { LEVELS } from '../js/levels.js'; import { HINTS } from '../js/hints.js'; import { compile, init, step } from '../js/sim.js'; import { decode } from '../js/stage.js';
let bad = 0, sum = 0; for (const l of LEVELS) { const h = HINTS[l.id]; if (!h) { console.log(l.id, 'has no hint'); bad++; continue; } const L = compile(l), q = decode(h.p); let w = init(L); for (let i = 0; i < q.length && !w.win && !w.dead; i += 2) w = step(L, w, { x: q[i], y: q[i + 1] }); if (!w.win) { console.log(l.id, 'hint fails', w.dead, w.how ?? ''); bad++; } sum += q.length / 120; }
console.log(bad ? bad + ' bad' : `all ${LEVELS.length} hints finish their levels, ${sum.toFixed(0)} s in total`); process.exit(bad ? 1 : 0);
