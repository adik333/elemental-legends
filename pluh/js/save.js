// What is remembered: on this device, and, when the page is opened in Claude, in the player's own private record too
const KEY = 'pluh-1', num = (v, d = 0) => typeof v === 'number' && isFinite(v) ? v : d;
export const fresh = () => ({ era: 0, lv: {}, best: 0, day: {}, skill: {}, base: {}, total: 0, seen: {}, set: { music: 1, fx: 1, buzz: 1, lang: '' } });
function clean(s) {
  const o = fresh(); o.era = num(s.era); for (const k of Object.keys(s.lv || {})) if (/^[a-z]{3,5}-\d{1,2}$/.test(k)) o.lv[k] = 1; for (const k of Object.keys(s.seen || {})) if (/^\w{1,12}$/.test(k)) o.seen[k] = 1; o.best = num(s.best); o.total = num(s.total);
  for (const [k, v] of Object.entries(s.day || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && v) o.day[k] = { t: num(v.t), n: num(v.n) }; for (let p = 1; p < 6; p++) { const a = s.skill?.[p]; if (Array.isArray(a)) o.skill[p] = a.map(x => num(x, 3)).slice(-15); if (num(s.base?.[p])) o.base[p] = num(s.base[p]); }
  const q = s.set || {}; o.set = { music: q.music === 0 ? 0 : 1, fx: q.fx === 0 ? 0 : 1, buzz: q.buzz === 0 ? 0 : 1, lang: q.lang === 'ru' || q.lang === 'en' ? q.lang : '' }; return o;
}
// joins two saves; nothing reached is lost, but whoever erased last (era) is right
export function merge(a, b) {
  a = clean(a); b = clean(b); if (a.era !== b.era) return { ...(a.era > b.era ? a : b), set: a.set }; const longer = (x, y) => (y?.length || 0) > (x?.length || 0) ? y : x, skill = {}, base = {}; for (let p = 1; p < 6; p++) { const s = longer(a.skill[p], b.skill[p]); if (s) skill[p] = s; const q = Math.max(num(a.base[p]), num(b.base[p])); if (q) base[p] = q; }
  const day = {}; for (const k of [...new Set([...Object.keys(a.day), ...Object.keys(b.day)])].sort().slice(-30)) day[k] = a.day[k] || b.day[k];
  return { era: a.era, lv: { ...a.lv, ...b.lv }, best: Math.max(a.best, b.best), total: Math.max(a.total, b.total), day, skill, base, seen: { ...a.seen, ...b.seen }, set: Object.keys(a.lv).length ? a.set : { ...a.set, lang: a.set.lang || b.set.lang } };
}
export function load() { try { const q = JSON.parse(localStorage.getItem(KEY) || 'null'); if (q && q.lv) return clean(q); } catch { /* no storage in this frame */ } return fresh(); }
export function store(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* then until the page is closed */ } }
const same = s => JSON.stringify([s.era, Object.keys(s.lv).sort(), s.best, s.total, s.day, s.skill, s.base, Object.keys(s.seen).sort()]);
export function cloud(get, put) {
  let doc = null, ready = false, there = '', busy = false, timer = 0;
  const send = async () => { timer = 0; if (!ready || busy) return; const s = get(), k = same(s); if (k === there) return; busy = true; try { await doc.set({ v: JSON.stringify(s) }); there = k; } catch { ready = false; } busy = false; if (ready && same(get()) !== there) touch(); };
  const touch = () => { if (ready && !timer) timer = setTimeout(send, 2500); };
  (async () => {
    if (!window.claude?.use) return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && await user?.id?.(); if (!id) return; doc = db.doc(`data/users/${id}/pluh`);
    doc.onSnapshot(snap => { if (snap.metadata?.fromCache) return; let far = null; try { const v = snap.exists ? JSON.parse(snap.data().v) : null; if (v && v.lv) far = clean(v); } catch { /* not ours */ } if (far) { const was = same(get()); there = same(far); const s = merge(get(), far); put(s, same(s) !== was); } ready = true; touch(); }, () => { ready = false; });
  })().catch(() => { }); return touch;
}
