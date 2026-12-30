// node tests/look.mjs out.png 1-3 [steps] [dx,dy]: a picture of a level, the light held next to the hero
import { createRequire } from 'node:module'; import { serve } from './serve.mjs'; const { chromium } = createRequire(import.meta.url)('playwright');
const [out, ids, steps = '30', off = '1.2,-0.6'] = process.argv.slice(2), s = await serve(), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const list = ids.split(','), pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); pg.on('console', m => console.log('page:', m.text())); pg.on('pageerror', e => console.log('ERROR', e.message));
await pg.goto(`http://localhost:${s.port}/tests/dev.html`); await pg.waitForFunction('window.ready');
for (const id of list) { await pg.evaluate(([id, n, off]) => { go(id); const [dx, dy] = off.split(',').map(Number); run(n, i => { if (n > 5 && i > 3) { st.light = { x: st.w.h.x + dx, y: st.w.h.y + dy }; if (i === 4) { st.lx = st.light.x; st.ly = st.light.y; } } }); }, [id, +steps, off]); await pg.screenshot({ path: list.length > 1 ? out.replace('.png', `-${id}.png`) : out }); }
await b.close(); s.close();
