// The game around the levels: screens, buttons, saves, the finger
import { Painter } from './gl.js';
import { Stage } from './stage.js';
import { City, node } from './city.js';
import { Climb, kinds, today, rng } from './endless.js';
import { Sound } from './sound.js';
import { compile } from './sim.js';
import { LEVELS } from './levels.js';
import { HINTS } from './hints.js';
import { cloud } from './cloud.js';
import { t, pick, chapter, setLang, lang, STORY, TIPS } from './text.js';

const $ = (s, e = document) => e.querySelector(s), ui = $('#ui'), veil = $('#veil'), cv = $('#c'), KEY = 'mig-1';
let keys = false; addEventListener('keydown', () => { keys = true; }, true); addEventListener('pointerdown', () => { keys = false; }, true); const focus = e => { if (keys) e?.focus({ preventScroll: true }); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// ---- what is remembered. Some frames give no storage: then it lives until the page is closed
const fresh = () => ({ era: 0, lv: {}, free: 0, days: {}, seen: {}, last: 0, set: { music: 1, fx: 1, buzz: 1, lift: 1, lang: '' } });
let S = fresh(); try { const q = JSON.parse(localStorage.getItem(KEY) || 'null'); if (q && q.lv) S = { ...S, ...q, set: { ...S.set, ...q.set } }; } catch { /* no storage here */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* no storage here */ } }; let far = () => { }; const keep = () => { store(); far(); };
setLang(S.set.lang || ((navigator.language || 'ru').toLowerCase().match(/^(ru|uk|be|kk|ky|uz|tg|az|hy|ka)/) ? 'ru' : 'en')); document.documentElement.lang = lang(); document.title = t('title');

const bits = n => { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; }, total = LEVELS.map(l => l.map.join('').split('*').length - 1);
const done = n => !!S.lv[LEVELS[n]?.id], sparks = n => bits(S.lv[LEVELS[n].id]?.s || 0);
// two unfinished levels may stay behind, nobody gets stuck on one
const open = n => { let miss = 0; for (let i = 0; i < n; i++) if (!done(i)) miss++; return miss <= 2 || done(n); };
const current = () => { const i = LEVELS.findIndex((_, k) => !done(k)); return i < 0 ? 49 : i; };

// ---- icons, one pen
const I = {
  town: '<path d="M3.500 20.500v-9l4.500-4 4.500 4v9zM12.500 11V5.500l3.800-2.800 4.200 2.800v15h-8M6.800 20v-4h2.400v4M15.700 8.500h1.600M15.700 13h1.600"/>',
  back: '<path d="M15 5.5 8.2 12l7 6.6"/>', again: '<path d="M18.8 9.3A7.4 7.4 0 1 0 19.4 13"/><path d="M19.6 4.4l-.5 5.2-5-.7"/>', rewind: '<path d="M11.6 6.2 4.2 12l7.5 5.9z" fill="currentColor"/><path d="M20 6.2 12.6 12l7.5 5.9z" fill="currentColor"/>', bulb: '<path d="M9.2 16.6c0-2-3-3.200-3-6.800a5.900 5.900 0 0 1 11.700 0c0 3.600-2.900 4.800-2.900 6.800z"/><path d="M9.700 20.300h4.700"/>', gear: '<path d="M4.500 7.500h9.500M18.500 7.500h1M4.500 16.500h1M10 16.500h9.500"/><circle cx="16.200" cy="7.500" r="2.200"/><circle cx="7.800" cy="16.500" r="2.200"/>',
};
const ic = (k, cls, label, extra = '') => `<button class="ic ${cls}" data-a="${k}" aria-label="${label}" ${extra}><svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg></button>`;
const HAND = '<svg viewBox="0 0 40 48" aria-hidden="true"><path d="M14 25V8.500a4 4 0 0 1 8 0V20l9.500 2.200c3 .7 4.600 3 4.200 6L34 38.500c-.4 3-1.600 5-3.400 6.500H16.500C13 41 8.500 35.500 5.800 31.200c-1.300-2.200-.5-4.400 1.400-5.300 2-.9 3.900-.2 5.300 1.500z"/></svg>';
const STAR = '<path d="M12 1.8c1.300 5.300 3.400 7.700 10 10.200-6.600 2.500-8.700 4.900-10 10.200-1.300-5.300-3.400-7.700-10-10.200 6.600-2.500 8.700-4.900 10-10.200z"/>', star = (on, d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><g class="star ${on ? 'on' : ''}" ${d !== undefined ? `style="animation-delay:${d}s"` : ''}>${STAR}</g></svg>`;

// ---- the picture
let p; try { p = new Painter(cv); } catch (e) { console.error(e); ui.innerHTML = `<div class="nogl">${t('nogl')}</div>`; veil.classList.remove('on'); throw e; }
const snd = new Sound(), stage = new Stage(p, snd), city = new City(p, snd); snd.vol.music = S.set.music; snd.vol.fx = S.set.fx;
let W = 0, H = 0, dpr = 1, safeT = 0, safeB = 0, mode = '', cur = 0, climb = null, kind = '', busy = false, lost = false;
const buzz = ms => { if (S.set.buzz) try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };
const probe = document.createElement('i'); probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0)'; document.body.append(probe);
const TOP = 74, BOT = 86;
function size(force) {
  const w = innerWidth, h = innerHeight; if (!w || !h) return; const s = getComputedStyle(probe); safeT = parseFloat(s.paddingTop) || 0; safeB = parseFloat(s.paddingBottom) || 0;
  if (w === W && h === H && !force) return; W = w; H = h; dpr = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(4.2e6 / (w * h))); canvas(dpr); layout();
}
const canvas = d => { cv.width = Math.round(W * d); cv.height = Math.round(H * d); };
function layout() { if (mode === 'city') city.layout(W, H, dpr, safeT + 60, safeB + 90); else if (mode) stage.layout(W, H, dpr, safeT + TOP, safeB + (mode === 'climb' ? 20 : BOT)); }
let rs = 0; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => size(), 120); });

// ---- going from one screen to another, through blank paper
async function go(f) { if (busy) return; busy = true; finger = null; stage.release?.(); if (mode) snd.sleep(); veil.classList.add('on'); await new Promise(r => setTimeout(r, mode ? 230 : 0)); ui.replaceChildren(); clearTimeout(cardT); try { await f(); } finally { busy = false; last = performance.now(); frame(last, true); veil.classList.remove('on'); } }
const el = h => { const d = document.createElement('div'); d.innerHTML = h.trim(); const e = d.firstChild; ui.append(e); return e; };

// ---- a level
function level(n, first) {
  return go(() => {
    const d = LEVELS[n], k = Math.floor(n / 10); cur = n; S.last = n; keep(); const L = compile(d); mode = 'level'; stage.L = null; stage.layout(W, H, dpr, safeT + TOP, safeB + BOT); stage.load(L, k, { seed: n + 1 }); snd.part(k); hud(first);
    if (!first) { const c = n === 1 && !S.seen.a0 ? 0 : n % 10 === 0 && n && !S.seen['a' + k] ? k : -1; if (c >= 0) { S.seen['a' + c] = 1; keep(); story(c, 'a'); } }
  });
}
let title = null, ghost = null, tried = 0;
function hud(first) {
  ui.replaceChildren(); title = ghost = null; const d = LEVELS[cur], tip = !done(cur) && TIPS[d.id];
  if (first) { title = el(`<div class="title"><h1>${t('title')}</h1><p>${t('sub')}</p></div>`); ghost = el(`<div class="finger">${HAND}</div>`); }
  el(`<div class="top">${first ? '<i></i>' : ic('back', '', t('map'))}<div class="name" ${first ? 'style="visibility:hidden"' : ''}><b>${pick([d.ru, d.en])}</b>${tip ? `<span>${pick(tip)}</span>` : ''}</div><div class="stars">${stars()}</div></div>`);
  el(`<div class="bar" ${first ? 'hidden' : ''}>${ic('rewind', 'big', t('rewind'))}<div class="pair">${ic('again', '', t('restart'))}${HINTS[d.id] ? ic('bulb', '', t('hint')) : ''}</div></div>`);
  const r = $('[data-a=rewind]'); const on = e => { e.preventDefault(); if (stage.state === 'play' || stage.state === 'dead') { snd.start(); r.classList.add('on'); try { r.setPointerCapture?.(e.pointerId); } catch { /* keyboard */ } stage.rewind(true); } }, off = () => { r.classList.remove('on'); stage.rewind(false); };
  r.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'keyup']) r.addEventListener(n, off); r.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) on(e); }); r.addEventListener('contextmenu', e => e.preventDefault());
}
const stars = () => { const m = total[cur], had = S.lv[LEVELS[cur].id]?.s || 0, now = stage.w?.sp || 0; let h = ''; for (let i = 0; i < m; i++) h += star(((had | now) >> i) & 1); return h; };
const redraw = () => { const s = $('.stars'); if (s && mode === 'level') s.innerHTML = stars(); };
stage.on = {
  buzz, spark: redraw, die: () => { tried++; },
  win(r) {
    const d = LEVELS[cur], old = S.lv[d.id], best = !old || r.time < old.t; S.lv[d.id] = { s: (old?.s || 0) | r.sparks, t: best ? +r.time.toFixed(2) : old.t, c: old?.c || r.clean ? 1 : 0 }; const newly = !old; keep(); finger = null; tried = 0;
    $('.bar')?.setAttribute('hidden', ''); $('.top [data-a=back]')?.setAttribute('hidden', ''); title?.classList.add('off'); ghost?.remove(); ghost = null;
    cardT = setTimeout(() => winCard(r, best && !!old, newly), calm.matches ? 300 : 1250);
  },
  hintEnd(touched) { $('.watch')?.remove(); stage.stopHint(); $('.bar')?.removeAttribute('hidden'); finger = null; if (!touched) toast(t('drag')); },
};
let cardT = 0;
function winCard(r, best, newly) {
  if (mode !== 'level') return; const id = LEVELS[cur].id, m = total[cur], end = cur === 49; ui.replaceChildren();
  let h = ''; for (let i = 0; i < m; i++) h += star((r.sparks >> i) & 1, .15 + i * .16);
  el(`<section class="card" role="dialog" aria-label="${pick([LEVELS[cur].ru, LEVELS[cur].en])}">${m ? `<div class="wins">${h}</div>` : ''}<h2>${pick([LEVELS[cur].ru, LEVELS[cur].en])}</h2><div class="facts"><span>${t('time')} <b>${r.time.toFixed(1)} ${t('sec')}</b></span>${best ? `<span><b>${t('record')}</b></span>` : S.lv[id].t < r.time - .05 ? `<span>${t('best')} <b>${S.lv[id].t.toFixed(1)} ${t('sec')}</b></span>` : ''}${r.clean ? `<span><b>${t('clean')}</b></span>` : ''}</div><div class="row">${ic('again', '', t('again'), 'data-b="replay"')}<button class="btn main" data-a="next">${t(end ? 'map' : 'next')}</button>${ic('town', '', t('map'))}</div></section>`);
  const b = $('[data-a=next]'); b.dataset.newly = newly ? 1 : ''; focus(b);
}
function next(newly) {
  const k = Math.floor(cur / 10), last = cur % 10 === 9; if (last && !S.seen['b' + k]) { S.seen['b' + k] = 1; keep(); return town({ from: cur, tell: k }); }
  if (cur === 49) return town({}); if (newly && cur % 10 === 4) return town({ from: cur }); return level(cur + 1);
}
function story(k, w, then) { const c = el(`<section class="card story" role="dialog" aria-label="${chapter(k)}">${w === 'a' ? `<h2>${chapter(k)}</h2>` : ''}<p>${pick(STORY[k][w])}</p><div class="row"><button class="btn main" data-a="ok">${t('resume')}</button></div>${k === 4 && w === 'b' ? `<p class="fine">${pick(['Спасибо, что был здесь. Шрифт: Shantell Sans.', 'Thank you for being here. Typeface: Shantell Sans.'])}</p>` : ''}</section>`); $('.bar')?.setAttribute('hidden', ''); c.then = () => { c.remove(); $('.bar')?.removeAttribute('hidden'); then?.(); }; focus($('.btn', c)); }
function hintOn() { const h = HINTS[LEVELS[cur].id]; if (!h) return; finger = null; stage.playHint(h.p); $('.bar').setAttribute('hidden', ''); el(`<div class="watch">${t('watching')}</div>`); redraw(); }

// ---- the town
function town(o = {}) {
  return go(() => {
    mode = 'city'; const c = current(); city.set({ done, open, sparks, total: n => total[n], cur: c }); city.layout(W, H, dpr, safeT + 60, safeB + 90); city.from = null; city.light = null; snd.part(Math.floor(c / 10));
    if (o.from !== undefined) { city.look(o.from, true); if (o.tell === 4) city.look(49, true); if (c !== o.from) setTimeout(() => city.walk(o.from, c), 500); } else city.look(o.at ?? c, true);
    if (o.tell === 4) { city.cam -= 99; city.scroll(0); } townHud(); if (o.tell !== undefined) { $('.play')?.setAttribute('hidden', ''); setTimeout(() => { if (mode === 'city') story(o.tell, 'b', () => $('.play')?.removeAttribute('hidden')); }, 1500); }
  });
}
const climbOpen = () => done(4) || S.free > 0;
function townHud() { ui.replaceChildren(); const c = current(), d = LEVELS[c]; el(`<div class="town">${ic('gear', '', t('settings'))}${`<button class="btn lava" data-a="climb">${t('climb')}</button>`}</div>`); el(`<div class="play"><button class="btn main" data-a="play">${t('play')}<small>${pick([d.ru, d.en])}</small></button></div>`); }
let toastT = 0; function toast(s) { $('.toast')?.remove(); const e = el(`<div class="toast" role="status"><span>${s}</span></div>`); clearTimeout(toastT); toastT = setTimeout(() => e.remove(), 1900); }

// ---- the avalanche
function climbAsk() {
  if (!climbOpen()) { snd.no(); return toast(t('climbLocked')); } const d = S.days[today()] || 0;
  $('.play')?.setAttribute('hidden', ''); const c = el(`<section class="card" role="dialog" aria-label="${t('climb')}"><h2>${t('climb')}</h2><p style="text-align:center">${t('climbInfo')}</p><div class="row"><button class="btn main" data-a="day">${t('day')}</button><button class="btn" data-a="free">${t('free')}</button></div><p class="fine">${t('dayInfo')}${d ? ` ${t('best')}: ${d} ${t('m')}.` : ''}${S.free ? ` ${t('free')}: ${S.free} ${t('m')}.` : ''}</p><div class="row mid"><button class="btn quiet" data-a="ok">${t('back')}</button></div></section>`); c.then = () => { c.remove(); $('.play')?.removeAttribute('hidden'); };
}
function climbGo(w) {
  kind = w; return go(() => {
    mode = 'climb'; const seed = w === 'day' ? today() : (Math.random() * 1e9) | 0, ch = Math.floor(rng(seed ^ 77)() * 5); climb = new Climb(seed); stage.L = null; stage.layout(W, H, dpr, safeT + TOP, safeB + 20); stage.load(climb.L, ch, { seed: seed % 97 + 1, kinds, live: (s, dt) => climb.live(s, dt), over: s => s.gloom(climb.dark), onDead: climbOver }); snd.part(ch);
    ui.replaceChildren(); el(`<div class="top">${ic('back', '', t('map'))}<div class="name"><div class="metres">0 ${t('m')}</div></div><i></i></div>`); shown = 0;
  });
}
let shown = 0; const bestOf = () => kind === 'day' ? S.days[today()] || 0 : S.free;
function climbOver() {
  const m = climb.metres, was = bestOf(), rec = m > was; if (rec) { if (kind === 'day') { S.days = { [today()]: m }; S.free = Math.max(S.free, m); } else S.free = m; keep(); } finger = null; ui.replaceChildren();
  el(`<section class="card" role="dialog" aria-label="${t('over')}"><h2>${t('over')}</h2><div class="num">${m}<small>${t('m')}</small></div><div class="facts">${rec ? `<span><b>${t('record')}</b></span>` : `<span>${t('best')} <b>${was} ${t('m')}</b></span>`}</div>${kind === 'day' ? `<div class="row mid"><button class="btn quiet" data-a="copy">${t('copy')}</button></div>` : ''}<div class="row"><button class="btn main" data-a="more">${t('again')}</button>${ic('town', '', t('map'))}</div></section>`); focus($('[data-a=more]'));
}
async function copy(b) { const d = String(today()), s = t('share').replace('{d}', `${d.slice(6)}.${d.slice(4, 6)}`).replace('{m}', bestOf()); try { await navigator.clipboard.writeText(s); b.textContent = t('copied'); } catch { const i = document.createElement('input'); i.className = 'copybox'; i.readOnly = true; i.value = s; b.parentNode.replaceWith(i); i.select(); } }

// ---- settings
function settings() {
  $('.play')?.setAttribute('hidden', ''); $('.card')?.remove(); const sw = (k, on) => `<button class="line" role="switch" aria-checked="${on}" data-s="${k}">${t(k)}<i class="sw"></i></button>`;
  const c = el(`<section class="card" role="dialog" aria-label="${t('settings')}"><h2>${t('settings')}</h2>${sw('music', !!S.set.music)}${sw('fx', !!S.set.fx)}${navigator.vibrate ? sw('buzz', !!S.set.buzz) : ''}${sw('lift', !!S.set.lift)}<div class="line"><span>${t('lang')}</span><span class="two"><button data-l="ru" aria-pressed="${lang() === 'ru'}">РУС</button><button data-l="en" aria-pressed="${lang() === 'en'}">ENG</button></span></div><claude-share hidden><button class="line">${t('share')}</button></claude-share><button class="line danger" data-a="wipe">${t('wipe')}</button><div class="row"><button class="btn main" data-a="ok">${t('done')}</button></div></section>`);
  c.then = () => { c.remove(); townHud(); };
}

ui.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || busy) return; snd.start(); const a = b.dataset.a, card = b.closest('.card'); if (a !== 'rewind') snd.tap();
  if (b.dataset.s) { const k = b.dataset.s, v = S.set[k] ? 0 : 1; S.set[k] = v; keep(); b.setAttribute('aria-checked', !!v); if (k === 'music' || k === 'fx') snd.volume(k, v); if (k === 'buzz' && v) buzz(40); return; }
  if (b.dataset.l) { S.set.lang = b.dataset.l; setLang(S.set.lang); document.documentElement.lang = lang(); document.title = t('title'); keep(); return settings(); }
  if (b.dataset.b === 'replay') return level(cur);
  switch (a) {
    case 'town': case 'back': return town(mode === 'level' ? { at: cur } : {});
    case 'again': stage.reset(); snd.sleep(); redraw(); return;
    case 'bulb': return hintOn();
    case 'next': return next(!!b.dataset.newly);
    case 'ok': return card.then?.();
    case 'play': return level(current());
    case 'gear': return settings();
    case 'climb': $('.card')?.remove(); return climbAsk();
    case 'day': case 'free': return climbGo(a);
    case 'more': return climbGo(kind);
    case 'copy': return copy(b);
    case 'wipe': if (b.dataset.sure) { const set = S.set, era = (S.era || 0) + 1; S = fresh(); S.set = set; S.era = era; keep(); return level(0, true); } b.dataset.sure = 1; b.textContent = t('sure'); return;
  }
});

// ---- the finger. On glass the light goes a little above it, so that nothing is hidden
let finger = null, hold = null; const LIFT = 54, coarse = matchMedia('(pointer: coarse)');
cv.addEventListener('pointerdown', e => {
  if (finger || busy || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); snd.start(); try { cv.setPointerCapture(e.pointerId); } catch { /* gone already */ } hold = null;
  const lift = e.pointerType === 'touch' && S.set.lift ? LIFT : 0; finger = { id: e.pointerId, x: e.clientX, y: e.clientY, lift };
  if (mode === 'city') { if (!$('.card')) city.down(e.clientX, e.clientY, lift); return; }
  if ($('.card')) return; if (title && !title.classList.contains('off')) begin(); stage.touch(finger.x, finger.y - lift);
});
cv.addEventListener('pointermove', e => { if (!finger || e.pointerId !== finger.id) return; finger.x = e.clientX; finger.y = e.clientY; if (mode === 'city') city.move(e.clientX, e.clientY); });
const lift = e => { if (!finger || e.pointerId !== finger.id) return; finger = null; hold = null; if (mode === 'city') { const n = e.type === 'pointerup' ? city.up() : (city.light = null, -1); if (n >= 0) { if (open(n)) { snd.tap(); level(n); } else { snd.no(); toast(t('locked')); } } return; } stage.release(); };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (e.target === cv) e.preventDefault(); }, { passive: false });
cv.addEventListener('wheel', e => { if (mode === 'city') { city.goal = null; city.scroll(e.deltaY / 90); } }, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') { const c = $('.card'); if (c?.then) c.then(); else if (mode === 'level' || mode === 'climb') { if (!title) town(mode === 'level' ? { at: cur } : {}); } } if (mode === 'level' && !$('.card') && !e.repeat && e.target === document.body) { if (e.key === ' ' || e.key === 'z') { e.preventDefault(); stage.rewind(true); } if (e.key === 'r') { stage.reset(); redraw(); } } });
addEventListener('keyup', e => { if (mode === 'level' && (e.key === ' ' || e.key === 'z') && e.target === document.body) stage.rewind(false); });
function begin() { title.classList.add('off'); ghost?.remove(); ghost = null; const q = title; setTimeout(() => { q.remove(); if (mode === 'level') { $('.name')?.style.removeProperty('visibility'); } }, 800); setTimeout(() => $('.bar')?.removeAttribute('hidden'), 1500); title = null; }
function follow() {
  if (mode === 'city' || !finger) return; const ok = stage.state === 'play' && !$('.card');
  // after a death the held finger waits until it moves away or is put down again
  if (stage.state === 'dead' || stage.state === 'rewind') { hold = hold || { x: finger.x, y: finger.y }; if (stage.state === 'dead') { hold.x = finger.x; hold.y = finger.y; } return; }
  if (hold && Math.hypot(finger.x - hold.x, finger.y - hold.y) < 26) return; hold = null; if (ok) stage.touch(finger.x, finger.y - finger.lift);
}

// ---- time
let last = 0, slow = 0, idle = 0, odd = 0, prevState = '';
function frame(now, once) {
  if (!once) requestAnimationFrame(frame); if (lost || !mode || (busy && !once)) return; const raw = (now - last) / 1000; if (raw < .004 && !once) return; const dt = Math.min(.05, Math.max(0, raw)); last = now;
  if (mode === 'city') { city.update(dt); snd.tick(dt, city.light ? 2 : 0); if (once || cv.width) city.draw(cv.width, cv.height); }
  else {
    follow(); if (ghost) lead(now); stage.update(dt); snd.tick(dt, stage.light ? stage.w.lit.length : 0);
    if (mode === 'climb' && climb.metres !== shown) { shown = climb.metres; const e = $('.metres'); if (e) e.textContent = `${shown} ${t('m')}`; }
    if (stage.state !== prevState) { if (prevState === 'rewind') redraw(); prevState = stage.state; }
    idle = finger || stage.state !== 'play' || stage.fx.length || stage.r ? 0 : idle + dt; odd ^= 1; if (once || idle < 2 || odd) stage.draw(cv.width, cv.height);
  }
  // a phone that cannot keep up gets fewer pixels, not fewer frames
  if (!once && raw < .2) { slow = raw > .0235 ? slow + 1 : Math.max(0, slow - .5); if (slow > 70 && dpr > 1.05) { slow = 0; dpr = Math.max(1, dpr * .8); stage.dpr = city.dpr = dpr; canvas(dpr); } }
}
// the ghost of a finger on the first screen shows the only thing there is to know
function lead(now) {
  const u = (now / 3000) % 1, on = u > .06 && u < .8, k = Math.min(1, u / .72), e = k * k * (3 - 2 * k), w = stage.w.h, X = w.x + .5 + 3.3 * e, Y = w.y - 1 - e * .7;
  stage.show = on ? { x: X, y: Y } : null; ghost.style.transform = `translate(${(X - stage.cx) * stage.s - ui.offsetLeft}px, ${(Y - stage.cy) * stage.s + (coarse.matches && S.set.lift ? LIFT : 8)}px)`; ghost.style.opacity = on ? 1 : 0;
}

// phones let the sound begin only when a finger is lifted
for (const n of ['pointerup', 'touchend', 'click']) addEventListener(n, () => snd.start(), true);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (finger) { finger = null; stage.release(); city.light = null; } stage.rewind(false); snd.hush(true); keep(); } else { snd.hush(false); last = performance.now(); } });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { p.setup(); p.bound = p.tex = null; p.fb = null; stage.sheetTex = stage.landTex = stage.backTex = stage.wallTex = stage.backSk = stage.landSk = city.st = undefined; city.tex = []; city.sk = []; city.ready = false; lost = false; layout(); });

(async () => {
  await Promise.race([Promise.all(['500 20px Shantell', '800 20px Shantell'].map(f => document.fonts.load(f, 'Миг Mig 0123'))).catch(() => { }), new Promise(r => setTimeout(r, 2500))]);
  size(true); const n = current(); requestAnimationFrame(frame); if (!done(0)) await level(0, true); else await town({});
  far = cloud(() => S, (s, more) => { S = s; store(); if (s.set.lang && s.set.lang !== lang()) { setLang(s.set.lang); document.documentElement.lang = lang(); document.title = t('title'); } snd.volume('music', s.set.music); snd.volume('fx', s.set.fx); if (more && !busy && !$('.card') && (mode === 'city' || (mode === 'level' && !stage.used && done(0) && !finger))) town({}); });
  if ('serviceWorker' in navigator && window.top === window && location.protocol === 'https:' && !/claude|appassets/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
// the way back for the button of the phone and for Escape; false: there is nowhere to go back to, the game may be left
function back() { if (busy) return true; const c = $('.card'), b = c && ['back', 'ok', 'more', 'town'].map(a => $(`[data-a=${a}]`, c)).find(Boolean); if (b) { b.click(); return true; } if (mode === 'city' || !done(0)) return false; town(mode === 'level' ? { at: cur } : {}); return true; }
addEventListener('keydown', e => { if (e.key === 'Escape') back(); });
window.mig = { back, stage, city, level, town, climbGo, save: () => S, get climb() { return climb; }, get mode() { return mode; } };
