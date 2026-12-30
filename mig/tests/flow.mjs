// plays the first level with a pretend finger, checks the win card, the next level, the hint, rewinding, dying, settings
import { phone, savedTo } from './play.mjs';
const out = process.argv[2], w = +(process.argv[3] || 390), h = +(process.argv[4] || 844), ok = [], bad = []; const must = (c, s) => (c ? ok : bad).push(s);
const shot = (g, n) => out ? g.shot(`${out}/flow-${n}.png`) : null;
// leads the light next to the hero until something happens
const lead = async (g, dx, dy, until, ms = 20000) => { const t = Date.now(); let on = false; while (Date.now() - t < ms) { const q = await g.pg.evaluate(([dx, dy]) => { const s = mig.stage, p = s.pos(); return { x: (Math.max(0, Math.min(10, p.x + dx)) - s.cx) * s.s, y: (p.y + dy - s.cy - s.camY) * s.s + 54, st: s.state, mode: mig.mode }; }, [dx, dy]); if (until(q)) { if (on) await g.up(); return true; } await (on ? g.move(q.x, q.y) : g.down(q.x, q.y)); on = true; await g.wait(30); } if (on) await g.up(); return false; };
const parts = {
  async first() {
    const g = await phone({ w, h, scale: 1 }); must(await g.pg.locator('.title h1').innerText() === 'Миг', 'title is shown'); await g.wait(500);
    must(await lead(g, 1.5, -.5, q => q.st === 'won'), 'level 1-1 can be finished by a finger'); await shot(g, 'wave'); await g.pg.waitForSelector('.card [data-a=next]', { timeout: 8000 }); await g.wait(700); await shot(g, 'win');
    await g.pg.click('[data-a=next]'); await g.pg.waitForSelector('.story', { timeout: 8000 }); await g.wait(500); await shot(g, 'story'); await g.pg.click('[data-a=ok]'); await g.wait(200); must(await g.pg.evaluate(() => mig.stage.L.def.id) === '1-2', 'next level opens after the story'); await shot(g, 'level2');
    const s = await g.pg.evaluate(() => JSON.parse(localStorage.getItem('mig-1'))); must(s.lv['1-1'] && s.lv['1-1'].s > 0, 'the result is saved'); return g;
  },
  async die() {
    const g = await phone({ w, h, scale: 1, save: await savedTo(6) }); await g.pg.click('[data-a=play]'); await g.pg.waitForFunction(() => mig.mode === 'level' && !document.querySelector('#veil').classList.contains('on')); await shot(g, 'level');
    await g.pg.evaluate(() => mig.level(2)); await g.wait(900); must(await lead(g, 1.8, 1, q => q.st === 'dead' || q.st === 'rewind', 15000), 'the hero can die'); await g.pg.waitForFunction(() => mig.stage.state === 'play', null, { timeout: 9000 }); must(true, 'time goes back by itself after a death');
    await lead(g, 1.2, -1, q => false, 500); const n0 = await g.pg.evaluate(() => mig.stage.w.n), b = await g.pg.locator('[data-a=rewind]').boundingBox(); await g.down(b.x + 30, b.y + 30); await g.wait(400); await shot(g, 'rewind'); await g.up(); await g.wait(100); const n1 = await g.pg.evaluate(() => [mig.stage.w.n, mig.stage.state]); must(n1[0] < n0 && n1[1] === 'play', `rewinding works (${n0} to ${n1[0]})`);
    if (await g.pg.locator('[data-a=bulb]').count()) { await g.pg.click('[data-a=bulb]'); await g.wait(700); await shot(g, 'hint'); must(await g.pg.evaluate(() => mig.stage.state) === 'hint', 'the hint plays'); await g.down(w / 2, h / 2); await g.wait(150); must(await g.pg.evaluate(() => mig.stage.state) === 'play', 'a touch stops the hint'); await g.up(); }
    await g.pg.click('[data-a=again]'); must(await g.pg.evaluate(() => mig.stage.w.n) === 0, 'starting over works'); await g.pg.click('[data-a=back]'); await g.pg.waitForFunction(() => mig.mode === 'city'); must(true, 'back to the town'); return g;
  },
  async english() {
    const g = await phone({ w, h, scale: 1, lang: 'en-US', save: await savedTo(12) }); must(await g.pg.locator('.play .btn').innerText().then(t => /Play/.test(t)), 'english by the language of the phone'); await g.pg.click('[data-a=gear]'); await g.pg.click('[data-l=ru]'); must(/Настройки/.test(await g.pg.locator('.card h2').innerText()), 'language switches'); await g.pg.click('[data-s=music]'); must(await g.pg.evaluate(() => mig.save().set.music) === 0, 'music switches off'); await g.pg.click('[data-a=ok]');
    const p = await g.pg.evaluate(() => { const c = mig.city; c.look(3, true); return null; }); void p; await g.wait(200); const q = await g.pg.evaluate(async () => { const m = await import('./js/city.js'); const n = m.node(3), c = mig.city; return { x: (n.x - c.cx) * c.u, y: (n.y - c.cam) * c.u }; }); await g.down(q.x, q.y); await g.wait(60); await g.up(); await g.pg.waitForFunction(() => mig.mode === 'level', null, { timeout: 5000 }); must(await g.pg.evaluate(() => mig.stage.L.def.id) === '1-4', 'a tap on a lamp opens its level'); return g;
  },
};
const r = await Promise.all(Object.entries(parts).map(async ([k, f]) => { try { const g = await f(); await g.close(); return [k, g.errors]; } catch (e) { bad.push(`${k}: ${String(e).slice(0, 300)}`); return [k, []]; } }));
console.log('ok:', ok.length, '\n  ' + ok.join('\n  ')); if (bad.length) console.log('BAD:\n  ' + bad.join('\n  ')); for (const [k, e] of r) if (e.length) console.log('errors in', k, e.slice(0, 4)); process.exit(bad.length || r.some(q => q[1].length) ? 1 : 0);
