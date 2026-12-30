// pictures of every screen: node tests/see.mjs outdir [w] [h]
import { phone, savedTo } from './play.mjs';
const [out, w = 390, h = 844] = process.argv.slice(2);
const jobs = {
  async title() { const g = await phone({ w: +w, h: +h }); await g.wait(900); await g.shot(`${out}/title.png`); return g; },
  async city() { const g = await phone({ w: +w, h: +h, save: await savedTo(13) }); await g.wait(600); await g.shot(`${out}/city.png`); await g.down(w * .6, h * .55); await g.wait(500); await g.shot(`${out}/city-touch.png`); await g.up(); await g.pg.click('[data-a=gear]'); await g.wait(500); await g.shot(`${out}/settings.png`); return g; },
  async city2() { const g = await phone({ w: +w, h: +h, save: await savedTo(50) }); await g.wait(900); await g.shot(`${out}/city-end.png`); await g.pg.evaluate(() => { mig.city.cam = 20; mig.city.goal = null; }); await g.wait(500); await g.shot(`${out}/city-mid.png`); return g; },
  async climb() { const g = await phone({ w: +w, h: +h, save: await savedTo(7) }); await g.pg.click('[data-a=climb]'); await g.wait(500); await g.shot(`${out}/climb-ask.png`); await g.pg.click('[data-a=day]'); await g.wait(1500); await g.shot(`${out}/climb.png`); await g.down(w * .6, h * .5); await g.wait(1200); await g.shot(`${out}/climb-go.png`); await g.up(); await g.wait(100); await g.pg.evaluate(() => { mig.climb.dark = mig.stage.w.h.y - 1; }); await g.wait(1500); await g.shot(`${out}/climb-over.png`); return g; },
};
const r = await Promise.all(Object.entries(jobs).map(async ([k, f]) => { try { const g = await f(); await g.close(); return [k, g.errors]; } catch (e) { return [k, [String(e).slice(0, 600)]]; } })); for (const [k, e] of r) console.log(k, e.length ? e.slice(0, 5) : 'no errors');
process.exit(0);
