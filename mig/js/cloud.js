// The same save on every device of one person, where the page is opened in Claude. Elsewhere this file does nothing.
const num = (v, d = 0) => typeof v === 'number' && isFinite(v) ? v : d;
// joins two saves: nothing that was ever reached is lost, but whoever wiped the save last (era) is right
export function merge(a, b) {
  const ea = num(a.era), eb = num(b.era); if (ea !== eb) { const top = ea > eb ? a : b; return { ...a, ...clean(top), set: a.set, last: a.last, era: Math.max(ea, eb) }; }
  const x = clean(a), y = clean(b), lv = { ...x.lv }; for (const [k, v] of Object.entries(y.lv)) { const o = lv[k]; lv[k] = o ? { s: o.s | v.s, t: Math.min(o.t, v.t), c: o.c | v.c } : v; }
  const day = [...Object.keys(x.days), ...Object.keys(y.days)].sort().pop(), days = day ? { [day]: Math.max(num(x.days[day]), num(y.days[day])) } : {};
  return { ...a, lv, days, free: Math.max(x.free, y.free), seen: { ...x.seen, ...y.seen }, set: Object.keys(x.lv).length || !b.set ? a.set : { ...a.set, ...b.set }, era: ea };
}
function clean(s) {
  const lv = {}, days = {}, seen = {}; for (const [k, v] of Object.entries(s.lv || {})) if (/^\d+-\d+$/.test(k) && v) lv[k] = { s: num(v.s) & 7, t: num(v.t, 99), c: v.c ? 1 : 0 };
  for (const [k, v] of Object.entries(s.days || {})) if (/^[\d-]+$/.test(k)) days[k] = num(v); for (const k of Object.keys(s.seen || {})) if (/^\w{1,8}$/.test(k)) seen[k] = 1; return { lv, days, seen, free: num(s.free) };
}
const same = s => JSON.stringify([s.era || 0, s.free, Object.entries(s.lv).sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => [k, v.s, v.t, v.c]), s.days, Object.keys(s.seen).sort()]);
// get() gives the save of this device, put(s, changed) takes the joined one. Returns a function to call after every change
export function cloud(get, put) {
  let doc = null, ready = false, there = '', busy = false, timer = 0;
  const send = async () => { timer = 0; if (!ready || busy) return; const s = get(), k = same(s); if (k === there) return; busy = true; try { await doc.set({ v: JSON.stringify(s) }); there = k; } catch { ready = false; } busy = false; if (ready && same(get()) !== there) touch(); };
  const touch = () => { if (ready && !timer) timer = setTimeout(send, 1500); };
  (async () => {
    if (typeof window === 'undefined' || !window.claude?.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && await user?.id?.(); if (!id) return; doc = db.doc(`data/users/${id}/mig`);
    doc.onSnapshot(snap => {
      if (snap.metadata?.fromCache) return; let far = null; try { const v = snap.exists ? JSON.parse(snap.data().v) : null; if (v && v.lv) far = v; } catch { /* not ours */ }
      if (far) { const was = same(get()); there = same({ ...far, ...clean(far), era: num(far.era) }); const s = merge(get(), far); put(s, same(s) !== was); } ready = true; touch();
    }, () => { ready = false; });
  })().catch(() => { });
  return touch;
}
