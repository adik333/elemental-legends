// The game around the water: screens, buttons, what is remembered
import { Look } from './look.js';
import { Play } from './play.js';
import { Sound } from './sound.js';
import { WORLDS, DAYS } from './levels.js';
import { t, pick, lang, setLang, WORLD, TIPS, RAIN, PRAISE } from './text.js';
import { load, store, cloud, fresh } from './save.js';

const $ = (s, e = document) => e.querySelector(s), ui = $('#ui'), cv = $('#c'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let S = load(), far = () => { }; const keep = () => { store(S); far(); };
const speak = () => { setLang(S.set.lang || (/^(ru|uk|be|kk|ky|uz|tg|az|hy|ka)/.test((navigator.language || 'ru').toLowerCase()) ? 'ru' : 'en')); document.documentElement.lang = lang(); document.title = t('title'); }; speak();

// ---- the list of levels in one line
const ALL = WORLDS.flatMap((w, k) => w.levels.map((l, i) => ({ ...l, id: `${w.id}-${i + 1}`, world: w.id, k, i, n: w.levels.length, unit: w.id === 'part' ? 8 : 1, alone: w.id === 'all' })));
const done = n => !!S.lv[ALL[n]?.id], open = n => { let miss = 0; for (let i = 0; i < n; i++) if (!done(i)) miss++; return miss < 4 || done(n); }, current = () => { const i = ALL.findIndex((_, n) => !done(n)); return i < 0 ? ALL.length - 1 : i; }, GROUND = { ten: 0, ice: 4, oil: 5, minus: 3, cent: 1, part: 2, all: 0 };
const today = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }, dayNumber = () => { const [y, m, d] = today().split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };

// ---- one pen for all icons
const I = { home: '<path d="M4 11.500 12 4.500l8 7M6.500 10v9h11v-9"/>', undo: '<path d="M8.500 5 4.500 9l4 4M5 9h8.500a5 5 0 0 1 0 10H9"/>', again: '<path d="M18.500 9A7.200 7.200 0 1 0 19.200 13M19.500 4.500V9.500h-5"/>', hint: '<path d="M9.300 16.500c0-2-2.800-3.200-2.800-6.700a5.500 5.500 0 0 1 11 0c0 3.500-2.800 4.700-2.800 6.700zM9.800 20h4.400"/>', levels: '<circle cx="7" cy="7" r="2.600"/><circle cx="17" cy="7" r="2.600"/><circle cx="7" cy="17" r="2.600"/><circle cx="17" cy="17" r="2.600"/>', skill: '<path d="M5 19v-5M12 19V9M19 19V4.500"/>', breath: '<path d="M4 9.500c3-3.500 5 2.500 8 0s5-3 8 0M4 15.500c3-3.500 5 2.500 8 0s5-3 8 0"/>', settings: '<path d="M4.500 8h8.500M18.500 8h1M4.500 16h1M11 16h8.500"/><circle cx="15.800" cy="8" r="2.500"/><circle cx="8.200" cy="16" r="2.500"/>' };
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`, round = (a, k = a) => `<button class="round" data-a="${a}" aria-label="${t(k)}">${svg(k)}</button>`;
const HAND = '<svg viewBox="0 0 60 72"><path d="M20 6c4.500 0 7 3 7 7v18l3-.5c3.500-.5 6 1 7 3.500 4-1 6.500.5 7.500 3.500 5-.8 8.500 2 8.500 7v7c0 11-7 18.500-18 18.500h-3c-7 0-11-3-14.500-8.500L6.500 47.500C3.500 42.500 9 37.500 13 41V13c0-4 2.500-7 7-7z" fill="#fff" stroke="#0b2f4d" stroke-width="3.500" stroke-linejoin="round"/></svg>';
const el = html => { const d = document.createElement('div'); d.innerHTML = html.trim(); return ui.appendChild(d.firstChild); }, wait = ms => new Promise(r => setTimeout(r, ms));
let keys = false; addEventListener('keydown', () => { keys = true; }, true); addEventListener('pointerdown', () => { keys = false; }, true);
const card = html => { $('.card')?.remove(); $('.shade')?.remove(); el('<div class="shade"></div>'); const c = el(`<section class="card" role="dialog" aria-modal="true">${html}</section>`); if (keys) $('button', c)?.focus({ preventScroll: true }); return c; }, close = () => { $('.card')?.remove(); $('.shade')?.remove(); };
let toastT = 0; const toast = s => { $('.toast')?.remove(); const e = el('<div class="toast" role="status"><span></span></div>'); e.firstChild.textContent = s; clearTimeout(toastT); toastT = setTimeout(() => e.remove(), 1900); };

// ---- the water
const snd = new Sound(); snd.vol = { music: S.set.music, fx: S.set.fx }; let look, P, mode = '', cur = 0, kind = 'way', scale = 1, W = 400, H = 800, dpr = 1, run = 0, hand = null, show = null, tried = 0, played = 0, asked = false, air = null, startT = 0;
const buzz = p => { if (S.set.buzz) try { navigator.vibrate?.(p); } catch { /* not here */ } };
const on = {
  buzz, burst(combo, n) { S.total++; if (combo > 1 && P.mode === 'rain') snd.heat = Math.min(4, combo - 1); if (P.mode === 'rain') score(); $('.hello')?.classList.add('off'); },
  move(m) { show = null; cutsHud(); if (m?.wait !== undefined && P.mode === 'rain' && m.sum === 10 && m.a > 0 && m.a < 10 && m.wait < 12) { const p = Math.min(m.a, m.b), a = S.skill[p] = [...(S.skill[p] || []), +m.wait.toFixed(2)].slice(-15); if (!S.base[p] && a.length === 6) S.base[p] = +median(a).toFixed(2); } if (P.steps === 1 || (P.mode === 'rain' && P.tens > 0)) $('.tip')?.remove(); },
  nocut() { const c = $('.cuts'); if (c) { c.classList.remove('no'); void c.offsetWidth; c.classList.add('no'); } toast(t('nocut')); }, refuse(a, b) { if (!a.ice && !b.ice) toast(t('oil')); },
  stuck(s) { $('[data-a=undo]')?.classList.toggle('call', s); if (s && tried++ < 3) toast(t('stuck')); }, win: w => won(w), over: o => over(o),
};
const median = a => { const b = [...a].sort((x, y) => x - y), n = b.length; return n ? (b[(n - 1) >> 1] + b[n >> 1]) / 2 : 0; };

function size() {
  const w = innerWidth, h = innerHeight, probe = getComputedStyle(document.documentElement), css = k => parseFloat(probe.getPropertyValue(k)) || 0; let st = 0, sb = 0; const m = document.createElement('i'); m.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)'; document.body.append(m); const q = getComputedStyle(m); st = parseFloat(q.paddingTop) || css('--t'); sb = parseFloat(q.paddingBottom) || css('--b'); m.remove();
  scale = Math.min(w / 390, h / 640, 2.2); if (w / scale < 390) scale = w / 390; W = w / scale; H = h / scale; look.size(Math.round(w * dpr), Math.round(h * dpr), W, H); P.titleY = (st + h * .15) / scale; P.size(W, H, { t: (st + 84) / scale, b: (sb + (mode === 'rain' ? 14 : 84)) / scale });
}

// ---- screens
function clear() { ui.replaceChildren(); hand = show = air = null; close(); run++; snd.heat = 0; }
function home() { keep(); clear(); mode = 'home'; snd.style = 'pool'; size(); P.title = t('title'); P.j.center.y = H * .36; P.toy(GROUND[ALL[current()].world]); P.j.box.b = H - 330 / scale; const c = ALL[current()], d = S.day[today()];
  el(`<div class="home"><button class="jelly main" data-a="play">${t('play')}<small>${pick(WORLD[c.world][0])}, ${c.i + 1}</small></button><div class="two"><button class="jelly blue" data-a="rain">${t('rain')}<small>${S.best ? t('best') + ' ' + S.best : '∞'}</small></button><button class="jelly pink" data-a="day">${t('day')}${d ? `<small>${t('solved')}</small>` : ''}</button></div><div class="four">${['levels', 'skill', 'breath', 'settings'].map(k => `<button data-a="${k}"><span class="round">${svg(k)}</span>${t(k)}</button>`).join('')}</div></div>`); tired(); }

function level(n, how = 'way') {
  clear(); mode = 'level'; kind = how; cur = n; tried = 0; startT = performance.now(); snd.style = 'pool'; const day = how === 'day', l = day ? { ...DAYS[dayNumber() % DAYS.length], id: 'day', world: 'ten', i: 0, n: 0, unit: 1 } : ALL[n], first = !day && n === 0 && !done(0); snd.key = day ? 3 : [0, 5, -2, 3, 7, 2, 0][l.k]; size(); P.pool(l, day ? 3 : GROUND[l.world]);
  el(`<div class="top">${first ? '<i></i>' : round('home')}<div class="name">${first ? '' : day ? t('day') : `<span>${pick(WORLD[l.world][0])}</span><div class="dots">${Array.from({ length: l.n }, (_, i) => `<i class="${i === l.i ? 'now' : done(n - l.i + i) ? 'on' : ''}"></i>`).join('')}</div>`}</div><i></i></div>`);
  if (first) { el(`<h1 class="hello">${t('title')}</h1>`); } else el(`<div class="low"><div class="pair">${round('undo')}${round('again')}</div><div class="cuts"></div>${round('hint')}</div>`); cutsHud();
  if (TIPS[l.id] && !done(n)) { const e = el('<div class="tip"></div>'); e.textContent = pick(TIPS[l.id]); if (first) e.style.top = 'calc(var(--t) + 11% + clamp(56px, 21vw, 100px) * 1.32 + 6px)'; } else if (!day && l.i === 0 && !S.seen['w' + l.world]) intro(l.world);
  if (!day && (n === 0 || n === 3) && !done(n)) { const id = run; setTimeout(() => { if (id === run) show = P.hint(); }, first ? 700 : 900); }
}
const intro = w => { S.seen['w' + w] = 1; keep(); card(`<h2>${pick(WORLD[w][0])}</h2><p>${pick(WORLD[w][1])}</p><button class="jelly" data-a="ok">${t('next')}</button>`); };
function cutsHud() { const c = $('.cuts'); if (!c) return; const all = P.level.c; c.innerHTML = all ? `<b>${Array.from({ length: all }, (_, i) => `<i class="${i < P.cuts ? '' : 'used'}"></i>`).join('')}</b>${t('cuts')}` : ''; }

async function won() {
  const id = run, day = kind === 'day', sec = Math.round((performance.now() - startT) / 1000); show = null; snd.win(); buzz([20, 50, 30, 50, 60]); $('.low')?.setAttribute('hidden', ''); $('.tip')?.remove(); el(`<div class="wow big">${pick(PRAISE[Math.floor(Math.random() * PRAISE.length)])}</div>`); for (let i = 0; i < 3; i++) setTimeout(() => id === run && look.ring(W / 2 + (i - 1) * 90, H * .45 + (i % 2) * 60, 1), i * 130);
  if (day) { if (!S.day[today()]) S.day[today()] = { t: sec, n: P.steps }; keep(); await wait(1200); if (id === run) dayCard(); return; }
  const l = ALL[cur], fresh_ = !done(cur); S.lv[l.id] = 1; keep(); await wait(1150); if (id !== run) return; const next = cur + 1; if (next >= ALL.length) { card(`<h2>${pick(WORLD.all[0])}!</h2><p>${t('total')}: ${S.total}</p><button class="jelly" data-a="home">${t('home')}</button>`); return; } if (fresh_ && tired()) return; level(ALL[next] && open(next) ? next : current());
}
function dayCard() { const d = S.day[today()], m = `${Math.floor(d.t / 60)}:${String(d.t % 60).padStart(2, '0')}`; card(`<h2>${t('day')}</h2><div class="big">${m}<small>${d.n} ${t('steps')}</small></div><p>${t('tomorrow')}</p><button class="jelly" data-a="copy">${t('copy')}</button><button class="link" data-a="home">${t('home')}</button>`).say = `${t('title')}, ${t('day').toLowerCase()} ${today().split('-').reverse().join('.')}: ${m}, ${d.n} ${t('steps')}`; }

function rain() { clear(); mode = 'rain'; snd.key = 0; snd.style = 'rain'; size(); P.rain(); el(`<div class="top">${round('home')}<div></div><i></i></div>`); el(`<div class="score"><b>0</b><span>${S.best ? t('best') + ' ' + S.best : ''}</span></div>`); if (!S.seen.rain1) { const e = el('<div class="tip"></div>'); e.textContent = pick(RAIN[0]); } }
function score() { const b = $('.score b'); if (b) b.textContent = P.score; if (P.tens === 12 && !S.seen.rain1) { S.seen.rain1 = 1; tipFor(pick(RAIN[1])); } if (P.tens === 45 && !S.seen.rain2) { S.seen.rain2 = 1; tipFor(pick(RAIN[2])); } }
const tipFor = s => { $('.tip')?.remove(); const e = el('<div class="tip"></div>'); e.textContent = s; setTimeout(() => e.remove(), 6000); };
async function over(o) { const id = run; snd.end(); buzz([60, 40, 120]); snd.heat = 0; const rec = o.score > S.best; S.best = Math.max(S.best, o.score); keep(); await wait(900); if (id !== run) return; const v = Object.values(S.skill).flat(), m = v.length ? median(v) : 0; card(`<h2>${t('over')}</h2>${rec ? `<div class="gold">${t('record')}</div>` : ''}<div class="big">${o.score}<small>${o.tens} ${t('tens')}${m ? `, ${m.toFixed(1)} с ${t('pair')}`.replace(' с ', lang() === 'ru' ? ' с ' : ' s ') : ''}</small></div><div class="row"><button class="jelly" data-a="rain">${t('once')}</button><button class="link" data-a="home">${t('home')}</button></div>`); }

function levels() { card(`<h2>${t('levels')}</h2><div class="pick">${WORLDS.map((w, k) => { const at = ALL.findIndex(l => l.k === k); return `<h3>${pick(WORLD[w.id][0])}</h3><div class="grid">${w.levels.map((_, i) => `<button class="${done(at + i) ? 'ok' : open(at + i) ? 'open' : ''}" data-n="${at + i}">${i + 1}</button>`).join('')}</div>`; }).join('')}</div><button class="jelly" data-a="ok">${t('back')}</button>`); $('.grid .open')?.scrollIntoView({ block: 'center' }); }
function skill() { const C = ['#ea2f4e', '#f4760f', '#0aa36b', '#1c69ee', '#9147f5'], any = Object.keys(S.skill).length, s = lang() === 'ru' ? ' с' : ' s', num = x => x.toFixed(1).replace('.', lang() === 'ru' ? ',' : '.'); card(`<h2>${t('skill')}</h2><p>${t(any ? 'skillText' : 'skillNone')}</p><div class="skill">${[1, 2, 3, 4, 5].map(p => { const a = S.skill[p] || [], m = median(a), b = S.base[p] || 0, w = m ? Math.max(6, Math.min(100, 100 * (1.1 / m))) : 0; return `<div style="--c:${C[p - 1]}"><b>${p} + ${10 - p}</b><div class="bar"><i style="width:${w}%"></i></div><span>${m ? `<strong>${num(m)}${s}</strong>${m < 1.3 ? t('auto') : b && b - m > .1 ? `${t('was')} ${num(b)}${s}` : ''}` : '…'}</span></div>`; }).join('')}</div><p>${t('total')}: <b>${S.total}</b></p><p class="note">${t('honest')}</p><button class="jelly" data-a="ok">${t('back')}</button>`); }
function settings() { const sw = k => `<button class="line" role="switch" aria-checked="${!!S.set[k]}" data-s="${k}">${t(k)}<i class="sw"></i></button>`; card(`<h2>${t('settings')}</h2>${sw('music')}${sw('fx')}${navigator.vibrate ? sw('buzz') : ''}<div class="line"><span>${t('lang')}</span><span class="langs"><button data-l="ru" aria-pressed="${lang() === 'ru'}">РУС</button><button data-l="en" aria-pressed="${lang() === 'en'}">ENG</button></span></div><claude-share hidden><button class="line">${t('share')}</button></claude-share><button class="line red" data-a="wipe">${t('wipe')}</button><button class="jelly" data-a="ok">${t('done')}</button>`); }
// six slow breaths, one minute
function breath() { clear(); mode = 'breath'; snd.style = 'breath'; size(); P.breath(); el(`<div class="top">${round('home')}<div></div><i></i></div>`); air = { t: -1.2, n: 0, in: null, e: el('<div class="air big"></div>') }; }
function breathe(dt) { const a = air; a.t += dt; const u = a.t < 0 ? 0 : a.t % 10, inn = u < 4.5, k = a.t < 0 ? 0 : inn ? u / 4.5 : 1 - (u - 4.5) / 5.5, e = k * k * (3 - 2 * k); P.j.unit = 16 + 27 * e; if (a.t < 0) return; if (a.in !== inn) { if (inn && a.t >= 59.9) { air = null; snd.win(); card(`<h2>${t('breathDone')}</h2><p>${t('breathText')}</p><button class="jelly" data-a="home">${t('done')}</button>`); return; } a.in = inn; a.stop = snd.breath(inn, inn ? 4.5 : 5.5); a.e.textContent = t(inn ? 'inn' : 'out'); buzz(inn ? [12, 200, 12, 200, 12] : 25); look.ring(W / 2, P.j.center.y, inn ? .3 : .6); } }
// one honest word about resting
function tired() { if (asked || played < 1200) return false; asked = true; card(`<h2>${t('rest')}</h2><p>${t('restText')}</p><div class="row"><button class="jelly green" data-a="breath">${t('breath')}</button><button class="link" data-a="more">${t('more')}</button></div>`); return true; }

ui.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; snd.start(); snd.tap(); const a = b.dataset.a;
  if (b.dataset.s) { const k = b.dataset.s; S.set[k] = S.set[k] ? 0 : 1; b.setAttribute('aria-checked', !!S.set[k]); if (k !== 'buzz') snd.volume(k, S.set[k]); else if (S.set.buzz) buzz(40); keep(); return; }
  if (b.dataset.l) { S.set.lang = b.dataset.l; speak(); keep(); home(); settings(); return; }
  if (b.dataset.n) { const n = +b.dataset.n; if (open(n)) level(n); else { snd.no(); toast(t('locked')); } return; }
  switch (a) {
    case 'home': return home(); case 'play': return level(current()); case 'rain': return rain(); case 'day': return S.day[today()] ? dayCard() : level(-1, 'day'); case 'levels': return levels(); case 'skill': return skill(); case 'settings': return settings(); case 'breath': return breath(); case 'ok': return close(); case 'more': close(); if (mode === 'level') level(current()); return;
    case 'undo': $('.tip')?.remove(); if (!P.undo()) snd.no(); cutsHud(); return; case 'again': if (P.done) return; while (P.past.length > 1) P.past.pop(); P.undo(); cutsHud(); return;
    case 'hint': show = P.hint(); if (!show) { $('[data-a=undo]').classList.add('call'); toast(t('stuck')); } else show.once = 2; return;
    case 'copy': { const s = b.closest('.card').say; navigator.clipboard?.writeText(s).then(() => { b.textContent = t('copied'); }, () => { b.textContent = s; b.style.fontSize = '14px'; b.style.userSelect = 'text'; }); return; }
    case 'wipe': if (b.dataset.sure) { const set = S.set, era = S.era + 1; S = { ...fresh(), set, era }; keep(); level(0); return; } b.dataset.sure = 1; b.textContent = t('sure');
  }
});

// ---- fingers
const xy = e => [e.clientX / scale, e.clientY / scale]; let id = null;
cv.addEventListener('pointerdown', e => { if (id !== null || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); snd.start(); id = e.pointerId; try { cv.setPointerCapture(id); } catch { /* gone */ } P.down(...xy(e), e.pointerType === 'touch'); });
cv.addEventListener('pointermove', e => { if (e.pointerId !== id) return; for (const q of e.getCoalescedEvents?.() || [e]) P.move(...xy(q)); });
cv.addEventListener('pointerup', e => { if (e.pointerId === id) { id = null; P.up(); } }); cv.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; P.cancel(); } }); cv.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
for (const n of ['pointerup', 'touchend', 'click']) addEventListener(n, () => snd.start(), true);   // phones let the sound begin only when a finger is lifted
function back() { const c = $('.card'), b = c && ['ok', 'more', 'home'].map(a => $(`[data-a=${a}]`, c)).find(Boolean); if (b) { b.click(); return true; } if (mode === 'home' || (mode === 'level' && !done(0))) return false; home(); return true; }
addEventListener('keydown', e => { if (e.key === 'Escape') back(); if ((e.ctrlKey || e.metaKey) && e.key === 'z') $('[data-a=undo]')?.click(); });

// ---- time
let last = 0, slow = 0, beat = 0;
function frame(now) {
  requestAnimationFrame(frame); if (lost || document.hidden) return; const raw = (now - last) / 1000, dt = Math.min(.045, raw || .016); last = now; if (mode !== 'home' && !$('.card')) played += dt; if (air) breathe(dt); if ($('.card') && mode === 'rain' && !P.over) return; P.calm = calm.matches; P.update(dt); P.draw(); pointer(now / 1000);
  if (mode === 'rain' && P.danger > .05 && !P.over) { beat -= dt; if (beat <= 0) { beat = .95 - P.danger * .4; snd.heart(.4 + P.danger * .6); buzz(18); } } if (mode === 'rain' && P.combo === 0) snd.heat = Math.max(0, snd.heat - dt * .6);
  if (raw < .2) { slow = raw > .0235 ? slow + 1 : Math.max(0, slow - .5); if (slow > 70 && dpr > 1.05) { slow = 0; dpr = Math.max(1, dpr * .8); look.size(Math.round(innerWidth * dpr), Math.round(innerHeight * dpr), W, H); } }   // a phone that cannot keep up gets fewer pixels, not fewer frames
}
// the hand that shows one good step
function pointer(now) {
  const f = P.finger; if (!show || f || P.done) { if (hand) hand.style.opacity = 0; if (f && show?.once) show = null; return; } if (!hand || !hand.isConnected) hand = el(`<div class="hand">${HAND}</div>`); const box = ui.getBoundingClientRect(), u = (now % 2.1) / 2.1, live = b => P.j.list.includes(b); let x, y, o = 1, k = 1; if (show.t0 === undefined) show.t0 = now; if (show.once && now - show.t0 > show.once * 2.1) { show = null; return; }
  if (show.join) { const [a, b] = show.join; if (!live(a) || !live(b)) { show = P.hint(); return; } const q = Math.max(0, Math.min(1, (u - .16) / .52)), e = q * q * (3 - 2 * q); x = a.x + (b.x - a.x) * e; y = a.y + (b.y - a.y) * e; o = u < .1 ? u * 10 : u > .82 ? Math.max(0, 1 - (u - .82) * 8) : 1; k = u > .10 && u < .76 ? .9 : 1; } else { const b = show.cut; if (!live(b)) { show = P.hint(); return; } x = b.x; y = b.y; const v = (now * 1.3) % 1; k = v < .3 ? .84 : 1; }
  hand.style.transform = `translate(${x * scale - box.left}px, ${(y + 8) * scale}px) scale(${k})`; hand.style.opacity = o;
}
let lost = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { look.setup(); lost = false; size(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { id = null; P?.cancel(); snd.hush(true); keep(); if (mode === 'rain' && P && !P.over && !$('.card')) card(`<h2>${t('rain')}</h2><div class="row"><button class="jelly" data-a="ok">${t('play')}</button><button class="link" data-a="home">${t('home')}</button></div>`); } else { snd.hush(false); last = performance.now(); } });
let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (P) size(); }, 60); });

(async () => {
  await Promise.race([Promise.all([document.fonts.load('900 100px Unbounded', '0123456789−'), document.fonts.load('900 100px Unbounded', 'Плюх'), document.fonts.load('800 20px Nunito', 'Плюх')]).catch(() => { }), wait(2500)]);
  try { look = new Look(cv, 'Unbounded'); } catch { el('<div class="tip"></div>').textContent = t('old'); return; } dpr = Math.min(devicePixelRatio || 1, 2); P = new Play(look, snd, on); size(); if (done(0)) home(); else level(0); requestAnimationFrame(frame); document.documentElement.dataset.ready = 1;
  far = cloud(() => S, (s, more) => { S = s; store(S); if (s.set.lang && s.set.lang !== lang()) speak(); if (more && !$('.card') && done(0) && (mode === 'home' || (mode === 'level' && cur === 0 && !P.steps))) home(); });
  if ('serviceWorker' in navigator && window.top === window && location.protocol === 'https:' && !/claude|appassets/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
window.pluh = { back, level, home, rain, breath, save: () => S, get P() { return P; }, get mode() { return mode; }, get scale() { return scale; } };
