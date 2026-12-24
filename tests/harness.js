// Headless driver. Usage: node tests/harness.js script.js  (script exports async (p, H) => {})
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = process.env.OUT || '/tmp', M = { '.js': 'text/javascript', '.html': 'text/html', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.css': 'text/css' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': M[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }); await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), [w, h] = (process.env.SIZE || '960x540').split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } }); if (process.env.INIT) await p.addInitScript({ path: process.env.INIT }); const seen = {}; let errs = 0;
  const log = (t, s) => { s = s.slice(0, 700); if (/GPU stall|Failed to load resource|CONTEXT_LOST/.test(s)) return; seen[s] = (seen[s] || 0) + 1; if (t !== 'warning') errs++; if (seen[s] === 1) console.log(`[${t}]`, s); }; p.on('console', m => { if (m.type() !== 'log') log(m.type(), m.text()); }); p.on('pageerror', e => log('pageerror', e.stack));
  const H = { out: OUT, shot: async (n) => { await p.evaluate(() => game.render()); await p.screenshot({ path: `${OUT}/${n}.png` }); },
    go: async (id, st = 0, lvl) => { await p.evaluate(([id, st, lvl]) => { if (lvl) { game.prog.level = lvl; game.prog.cache = {}; } game.startMission(id, st); document.querySelector('.load .btn').click(); }, [id, st, lvl]); },
    sim: (s, dt = 1 / 30) => p.evaluate(([s, dt]) => { for (let t = 0; t < s; t += dt) game.tickSim(dt); }, [s, dt]), errs: () => errs };
  const q = process.env.Q || 'low'; await p.goto(`http://localhost:${port}/index.html?test&q=${q}${process.env.LG ? '&lang=' + process.env.LG : ''}`); const t0 = Date.now();
  await p.waitForFunction(() => window.game?.state === 'menu', null, { timeout: 60000 }).catch(() => console.log('BOOT FAILED')); console.log('boot', Date.now() - t0, 'ms');
  await p.evaluate(() => { game.tickSim = dt => { const r = game.render; game.render = () => { }; try { game.tick(dt); } finally { game.render = r; } }; game.input.lock = () => { }; }); if (process.env.VIEW) await p.evaluate(v => { game.settings.view = v; }, process.env.VIEW);
  const wd = setTimeout(() => { console.log('WATCHDOG'); process.exit(2); }, +(process.env.MAX || 170) * 1000);
  try { await require(path.resolve(process.argv[2]))(p, H); } catch (e) { console.log('SCRIPT ERR', e.message.slice(0, 900)); errs++; } clearTimeout(wd); if (process.env.LG) { const m = await p.evaluate(() => import('/src/core/i18n.js').then(m => [...m.missing])).catch(() => []); if (m.length) { console.log('UNTRANSLATED', JSON.stringify(m)); errs++; } }
  for (const k in seen) if (seen[k] > 1) console.log('x' + seen[k], k.slice(0, 90)); console.log(errs ? `ERRORS ${errs}` : 'CLEAN'); await b.close(); srv.close(); process.exit(errs ? 1 : 0);
})();
