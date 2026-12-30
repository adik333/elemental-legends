// A bot that climbs the avalanche: tries a few places for the light, looks a second ahead, takes the best.
// node tests/solver-climb.mjs [seeds] [seconds of game] [tries] [calm] : how high it gets shows whether the climb is fair
import { Climb } from '../js/endless.js'; import { init, step } from '../js/sim.js'; import { rng } from './solver.mjs';
const [n = 4, secs = 90, reach = 14, calm = 0] = process.argv.slice(2).map(Number);   // calm: the dark stays where it is
for (let seed = 1; seed <= n; seed++) {
  const c = new Climb(seed * 101), L = c.L, R = rng(seed); let w = init(L), t = 0, how = 'time'; const st = { state: 'play', moved: 1, count: 0, life: [], hang: [], get w() { return w; }, kill() { how = 'dark'; } };
  const log = []; if (calm) c.pace = () => 0;
  // looking ahead must not take the sparks for real; the light follows the hero as a finger would
  const look = (w, dx, dy, k) => { const S = L.sparks; L.sparks = []; let v = w; for (let i = 0; i < k && !v.dead; i++) v = step(L, v, { x: v.h.x + dx, y: v.h.y + dy }); L.sparks = S; return v; };
  const value = v => v.dead ? -99 : -v.h.y - (v.h.g ? 0 : v.h.vy > 0 ? 1.6 : .4);
  const any = () => { for (; ;) { const x = (R() - .5) * 4.2, y = R() < .6 ? -2.24 + R() * .5 : -1.7 + R() * 2.4; if (x * x + y * y < 4.8) return [x, y]; } };
  while (t < secs * 60 && how === 'time') {
    let best = null, bv = -1e9;
    for (let k = 0; k < reach; k++) { const [dx, dy] = any(), len = 10 + Math.floor(R() * 40), a = look(w, dx, dy, len); if (a.dead) continue; let v = value(a); for (let q = 0; q < 6; q++) { const [x, y] = any(), b = look(a, x, y, 20 + Math.floor(R() * 30)); v = Math.max(v, value(b) - .05); } if (v > bv) { bv = v; best = [dx, dy, len]; } }
    if (!best) best = [0, -2.2, 6];
    for (let i = 0; i < best[2] && how === 'time'; i++) { w = step(L, w, { x: w.h.x + best[0], y: w.h.y + best[1] }); t++; if (t % 180 === 0) log.push(Math.round(-w.h.y)); for (const e of w.ev) if (e[0] === 'spark') st.count++; if (w.dead) { how = w.how; break; } c.live(st, 1 / 60); }
  }
  console.log(`seed ${seed}: ${c.metres} m in ${(t / 60).toFixed(0)} s, ended by ${how}, sparks ${c.got}, dark ${(c.dark - w.h.y).toFixed(1)} below | ${log.join(' ')}`);
}
