// How a band of foes fights together: shield before caster, the captain's fall, the habit of one element, hounds and fire. Usage: node tests/harness.js tests/band.js
module.exports = async (p, H) => {
  await H.go(2, 1, 20); const r = await p.evaluate(async () => {
    const g = game, P = g.player, E = g.enemies, R = {}, { G } = await import('/src/core/shaderlib.js'); g.scripts.stop(); g.cine.abort?.(); g.godMode = true; const sim = (s, f) => { for (let t = 0; t < s; t += 1 / 30) { g.tickSim(1 / 30); f?.(); } }, clear = () => { E.clear(); sim(.2); }; sim(.5); clear();
    const at = (k, d, s = 0) => { const a = P.yaw, x = P.pos.x - Math.sin(a) * d + Math.cos(a) * s, z = P.pos.z - Math.cos(a) * d - Math.sin(a) * s, e = E.spawn(k, x, z, {}); e.alert?.(); return e; };
    const hx = at('hexer', 15), kn = at('knight', 16, 5); let n = 0, ok = 0; sim(7, () => { if (!kn.ward || kn.state === 'attack') return; n++; const a = Math.hypot(kn.pos.x - P.pos.x, kn.pos.z - P.pos.z), b = Math.hypot(hx.pos.x - P.pos.x, hx.pos.z - P.pos.z), c = kn.pos.distanceTo(hx.pos); if (a < b && c < 4.5) ok++; }); R.shield = [n, ok]; clear();
    const cap = at('champion', 9), a = at('raider', 9, 3), b = at('raider', 9, -3); sim(1.6); cap.damage({ dmg: 1e6, el: 'fire', dir: P.fwd.clone(), player: true }); R.falter = [a.stag.toFixed(2), b.stag.toFixed(2), !!E.told.captain]; clear();
    const t = at('golem', 9); sim(1.6); t.hp = t.maxHp = 1e6; let plain = 0, first = 0; const hit = el => { const h = t.hp; t.damage({ dmg: 100, el, dir: P.fwd.clone().set(0, 0, 0), player: true, poise: 0 }); sim(.4); return Math.round(h - t.hp); }; plain = hit('air'); E.habit.n = 0; for (let i = 0; i < 9; i++) hit('fire'); R.used = E.used('fire'); first = hit('air'); R.fresh = [plain, first, hit('air')]; clear();
    const w1 = at('wolf', 10), w2 = at('wolf', 10, 3); sim(1.6); w2.state = 'chase'; w2.script.stop(); const c0 = w2.cool; w1.burn(4); R.wolf = [w2.state, w2.cool >= 1.6]; sim(3); clear(); return R;
  });
  const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
  ok(r.shield[0] > 30 && r.shield[1] / r.shield[0] > .4, 'the shield stands before the caster ' + r.shield); ok(r.falter[0] > 1 && r.falter[1] > 1 && r.falter[2], 'the band falters when its captain falls ' + r.falter); ok(r.used, 'foes get used to one element'); ok(r.fresh[1] > r.fresh[0] * 1.15 && r.fresh[2] < r.fresh[1], 'a change of element hits harder ' + r.fresh); ok(r.wolf[0] === 'dodge' && r.wolf[1], 'hounds shy away from fire ' + r.wolf);
};
