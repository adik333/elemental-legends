// helper for the browser tests: opens the game on a pretend phone
import { createRequire } from 'node:module'; import { serve } from './serve.mjs'; const { chromium } = createRequire(import.meta.url)('playwright');
export async function phone({ w = 390, h = 844, scale = 2, save, lang = 'ru-RU', touch = true, query = '', before, strict } = {}) {
  const s = await serve(), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', strict ? '--autoplay-policy=document-user-activation-required' : '--autoplay-policy=no-user-gesture-required'] });
  const cx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch, locale: lang }), pg = await cx.newPage(), errors = [];
  pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { if (!/GPU stall|GL Driver/.test(m.text())) errors.push(m.text()); } }); pg.on('pageerror', e => errors.push('PAGE ' + e.message)); pg.on('requestfailed', r => errors.push('FAILED ' + r.url())); pg.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  if (save) await cx.addInitScript(q => { if (!localStorage.getItem('mig-1')) localStorage.setItem('mig-1', q); }, JSON.stringify(save));
  if (before) await cx.addInitScript(before[0], before[1]);
  await pg.goto(`http://localhost:${s.port}/${query}`); await pg.waitForFunction(() => window.mig && window.mig.mode && !document.querySelector('#veil').classList.contains('on'), null, { timeout: 30000 });
  const cdp = await cx.newCDPSession(pg), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  return { pg, errors, down: (x, y) => T('touchStart', x, y), move: (x, y) => T('touchMove', x, y), up: () => T('touchEnd'), wait: ms => pg.waitForTimeout(ms), shot: f => pg.screenshot({ path: f }), close: async () => { await b.close(); s.close(); } };
}
// a save where the first n levels are finished
export const savedTo = async n => { const { LEVELS } = await import('../js/levels.js'); const lv = {}; LEVELS.slice(0, n).forEach((l, i) => { const m = l.map.join('').split('*').length - 1; lv[l.id] = { s: i % 3 === 2 ? (1 << m) - 2 : (1 << m) - 1, t: 9 + i, c: i % 2 }; }); return { lv, free: n > 4 ? 37 : 0, days: {}, seen: { a0: 1, a1: 1, a2: 1, a3: 1, a4: 1, b0: n > 10, b1: n > 20, b2: n > 30, b3: n > 40, b4: n > 49 }, last: 0, set: {} }; };
