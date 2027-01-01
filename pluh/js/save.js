// What is remembered: on this device, and, when the page is opened in Claude, in the player's own private record too
const KEY = 'pluh-2', num = (v, d = 0) => typeof v === 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : d, LIVES = 3;
// rush: the best run ever, on how many days there was a run, the last such day and the best run of it; face: what the drop wears
// top: how far the player has counted; run: lives, hints and numbers in a row since the lives were last full; day: the last day, how many made then, days in a row
export const newRun = () => ({ h: LIVES, tips: 3, n: 0 });
export const fresh = () => ({ era: 0, top: 0, best: 0, total: 0, run: newRun(), face: 0, rush: { best: 0, days: 0, on: '', now: 0 }, day: { on: '', n: 0, row: 0 }, seen: {}, set: { music: 1, fx: 1, buzz: 1, timer: 1, lang: '' } });
function clean(s) {
  const o = fresh(), u = s.rush || {}, r = s.run || {}, d = s.day || {}, q = s.set || {}; o.era = num(s.era); o.top = num(s.top); o.best = num(s.best); o.total = num(s.total); o.run = { h: Math.min(LIVES, num(r.h, LIVES)), tips: Math.min(9, num(r.tips, 3)), n: num(r.n) }; if (/^\d{4}-\d\d-\d\d$/.test(d.on)) o.day = { on: d.on, n: num(d.n), row: num(d.row) };
  o.face = Math.min(18, num(s.face)); o.rush = { best: num(u.best), days: num(u.days), on: /^\d{4}-\d\d-\d\d$/.test(u.on) ? u.on : '', now: num(u.now) };
  for (const k of Object.keys(s.seen || {})) if (/^\w{1,12}$/.test(k)) o.seen[k] = Math.min(9, num(s.seen[k], 1)); for (const k of ['music', 'fx', 'buzz', 'timer']) o.set[k] = q[k] === 0 ? 0 : 1; o.set.lang = q.lang === 'ru' || q.lang === 'en' ? q.lang : ''; return o;
}
// joins two saves; the farther count wins, but whoever erased last (era) is right
export function merge(a, b) {
  a = clean(a); b = clean(b); if (a.era !== b.era) return { ...(a.era > b.era ? a : b), set: a.set }; const far = b.top > a.top ? b : a, day = a.day.on === b.day.on ? { on: a.day.on, n: Math.max(a.day.n, b.day.n), row: Math.max(a.day.row, b.day.row) } : a.day.on > b.day.on ? a.day : b.day;
  const x = a.rush, y = b.rush, late = x.on >= y.on ? x : y, rush = { best: Math.max(x.best, y.best), days: Math.max(x.days, y.days), on: late.on, now: x.on === y.on ? Math.max(x.now, y.now) : late.now };
  return { era: a.era, rush, face: a.face || b.face, top: far.top, best: Math.max(a.best, b.best), total: Math.max(a.total, b.total), run: far.run, day, seen: { ...a.seen, ...b.seen }, set: a.top ? a.set : { ...a.set, lang: a.set.lang || b.set.lang } };
}
export function load() { try { const q = JSON.parse(localStorage.getItem(KEY) || 'null'); if (q && q.set) return clean(q); } catch { /* no storage in this frame */ } return fresh(); }
export function store(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* then until the page is closed */ } }
const same = s => JSON.stringify([s.era, s.top, s.best, s.total, s.run, s.day, s.rush, s.face, Object.keys(s.seen).sort()]);
export function cloud(get, put) {
  let doc = null, ready = false, there = '', busy = false, timer = 0;
  const send = async () => { timer = 0; if (!ready || busy) return; const s = get(), k = same(s); if (k === there) return; busy = true; try { await doc.set({ v: JSON.stringify(s) }); there = k; } catch { ready = false; } busy = false; if (ready && same(get()) !== there) touch(); };
  const touch = () => { if (ready && !timer) timer = setTimeout(send, 2500); };
  (async () => {
    if (!window.claude?.use) return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && await user?.id?.(); if (!id) return; doc = db.doc(`data/users/${id}/count`);
    doc.onSnapshot(snap => { if (snap.metadata?.fromCache) return; let far = null; try { const v = snap.exists ? JSON.parse(snap.data().v) : null; if (v && v.set) far = clean(v); } catch { /* not ours */ } if (far) { const was = same(get()); there = same(far); const s = merge(get(), far); put(s, same(s) !== was); } ready = true; touch(); }, () => { ready = false; });
  })().catch(() => { }); return touch;
}
