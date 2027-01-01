// The game around the water: screens, buttons, lives, what is remembered
import { Look } from './look.js';
import { Play } from './play.js';
import { Sound } from './sound.js';
import { make, sprint, LAP, FIRST } from './rules.js';
import { t, pick, lang, setLang, many, until, streak, inRow, days, todayDid, bragText, PRAISE, nowBest, rival, dared, bestRun, friend, short, toDrop, saves, jump, dareText } from './text.js';
import { FACES, earned, portrait } from './faces.js';
import { load, store, cloud, fresh, newRun } from './save.js';

const $ = (s, e = document) => e.querySelector(s), ui = $('#ui'), cv = $('#c'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let S = load(), far = () => { }; const keep = () => { store(S); far(); };
const speak = () => { setLang(S.set.lang || (/^(ru|uk|be|kk|ky|uz|tg|az|hy|ka)/.test((navigator.language || 'ru').toLowerCase()) ? 'ru' : 'en')); document.documentElement.lang = lang(); document.title = t('title'); }; speak();
const refill = () => ({ ...newRun(), tips: Math.max(3, S.run.tips) });
const EASY = 5;   // the first numbers forgive everything
const next = () => Math.max(FIRST, S.top + 1), day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return day(d); };

// ---- one pen for all icons
const I = { home: '<path d="M4 11.500 12 4.500l8 7M6.500 10v9h11v-9"/>', hint: '<path d="M9.300 16.500c0-2-2.800-3.200-2.800-6.700a5.500 5.500 0 0 1 11 0c0 3.500-2.800 4.700-2.800 6.700zM9.800 20h4.400"/>', settings: '<path d="M4.500 8h8.500M18.500 8h1M4.500 16h1M11 16h8.500"/><circle cx="15.800" cy="8" r="2.500"/><circle cx="8.200" cy="16" r="2.500"/>' };
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`, round = k => `<button class="round" data-a="${k}" aria-label="${t(k)}">${svg(k)}</button>`, HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500C5 15.500 2.500 12 2.500 8.300A5 5 0 0 1 12 6.200a5 5 0 0 1 9.500 2.100c0 3.700-2.500 7.200-9.500 12.200z"/></svg>';
const HAND = '<svg viewBox="0 0 60 72"><path d="M20 6c4.500 0 7 3 7 7v18l3-.5c3.500-.5 6 1 7 3.500 4-1 6.500.5 7.500 3.500 5-.8 8.500 2 8.500 7v7c0 11-7 18.500-18 18.500h-3c-7 0-11-3-14.500-8.500L6.500 47.500C3.500 42.500 9 37.500 13 41V13c0-4 2.500-7 7-7z" fill="#fff" stroke="#0b2f4d" stroke-width="3.500" stroke-linejoin="round"/></svg>';
const el = html => { const d = document.createElement('div'); d.innerHTML = html.trim(); return ui.appendChild(d.firstChild); }, wait = ms => new Promise(r => setTimeout(r, ms));
let keys = false; addEventListener('keydown', () => { keys = true; }, true); addEventListener('pointerdown', () => { keys = false; }, true);
const close = () => { $('.card')?.remove(); $('.shade')?.remove(); if (P) P.pause = false; }, card = html => { close(); if (P) P.pause = true; el('<div class="shade"></div>'); const c = el(`<section class="card" role="dialog" aria-modal="true">${html}</section>`); if (keys) $('button', c)?.focus({ preventScroll: true }); return c; };
let toastT = 0; const toast = s => { $('.toast')?.remove(); const e = el('<div class="toast" role="status"><span></span></div>'); e.firstChild.textContent = s; clearTimeout(toastT); toastT = setTimeout(() => e.remove(), 1900); };
let tipT = 0; const tip = (s, ms = 0) => { $('.tip')?.remove(); clearTimeout(tipT); if (!s) return; const e = el('<div class="tip"></div>'); e.textContent = s; if (ms) tipT = setTimeout(() => e.remove(), ms); };

// ---- the water
const snd = new Sound(); snd.vol = { music: S.set.music, fx: S.set.fx }; let look, P, mode = '', N = FIRST, scale = 1, W = 400, H = 800, dpr = 1, run = 0, hand = null, show = null, guide = false, played = 0, asked = false, beat = 0, first = false, clean = true, kept = null;
const buzz = p => { if (S.set.buzz) try { navigator.vibrate?.(p); } catch { /* not here */ } };
const on = {
  buzz, move() { show = guide ? P.hint() : null; if (guide && show) show.keep = 1; if (P.steps === 1) { $('.hello')?.classList.add('off'); } if (N > 6) tip(''); },
  stuck(s) { if (s && !guide && (S.seen.split || 0) < 3) { const id = run; setTimeout(() => { if (id !== run || !P.stuck || P.finger) return; S.seen.split = (S.seen.split || 0) + 1; tip(t('split')); show = P.hint(); }, 1100); } if (!s && !guide) { tip(''); show = null; } },
  burst(left) { if (mode === 'home') { S.total++; return; } rounds(); if (left > 0 && guide) show = P.hint(); }, win: () => mode === 'rush' ? lapWon() : won(), miss: sum => mode === 'rush' ? lapMissed(sum) : missed(sum),
};

function size() {
  const w = innerWidth, h = innerHeight; const m = document.createElement('i'); m.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)'; document.body.append(m); const q = getComputedStyle(m), st = parseFloat(q.paddingTop) || 0, sb = parseFloat(q.paddingBottom) || 0; m.remove();
  scale = Math.min(w / 390, h / 640, 2.2); if (w / scale < 390) scale = w / 390; W = w / scale; H = h / scale; look.size(Math.round(w * dpr), Math.round(h * dpr), W, H); const low = h < 621, foot = low ? 196 : 232; P.titleY = (st + (low ? 52 : h * .115)) / scale; const a = P.titleY + 46, b = H - (sb + foot) / scale; const p = a + 44 / scale, q2 = b - 34 / scale; P.midR = Math.min(104, (q2 - p) / 2); P.midY = (p + q2) / 2; ui.style.setProperty('--mid', `${(P.midY + P.midR) * scale}px`);
  P.size(W, H, { t: (st + (mode === 'home' ? 6 : first ? Math.min(230, h * .34) : low ? 126 : 146)) / scale, b: (sb + (mode === 'home' ? foot : first ? 26 : 80)) / scale });
}

// ---- screens
function clear() { ui.replaceChildren(); hand = show = null; guide = false; first = false; close(); clearTimeout(tipT); run++; }
function home() {
  keep(); clear(); mode = 'home'; P.face = FACES[S.face - 1]; snd.style = 'pool'; size(); P.title = t('title'); P.toy(Math.floor(next() / 10) % 6, S.top); const ten = Math.ceil(next() / 10) * 10, a = ten - 10, d = S.day, live = d.on === day() || d.on === yesterday();
  el(`<p class="mine">${t('record')}</p>`); el(`<div class="home"><div class="way"><div class="beads" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${a + i + 1 <= S.top ? 'on' : a + i + 1 === next() ? 'now' : ''}"></i>`).join('')}</div>${until(ten - S.top, ten)}</div><div class="two"><button class="jelly main" data-a="play">${t('play')}<small>${t('from')} ${next()}</small></button><button class="jelly main blue${dare || S.rush.on !== day() ? ' call' : ''}" data-a="rush">${t('rush')}<small>${dare ? rival(dare.n) : S.rush.on === day() ? nowBest(S.rush.now) : t('sixty')}</small></button></div><div class="foot"><button class="brag" data-a="drops">${t('drops')} ${earned(S).length}/${FACES.length}</button><span>${[live && d.row > 1 && days(d.row), nextDay() && toDrop(nextDay())].filter(Boolean).join(', ')}</span>${round('settings')}</div></div>`); tired();
}

// ---- the run of the day: a minute, the same boards for everybody, and a friend's number to beat
const HOME = /^(localhost|.*onrender\.com)$/.test(location.hostname) && location.protocol !== 'file:' ? location.origin + location.pathname : 'https://claude.ai/artifact/2exbC5Mk823yiFnQDnucvc';
let dare = null, lap = null, began = 0; const nextDay = () => { const f = FACES.find(f => f.by === 'days' && f.need > S.rush.days); return f ? f.need - S.rush.days : 0; };
function heard() { const m = location.hash.match(/^#vs-(\d{1,3})-(\d{4})(\d\d)(\d\d)$/); if (m && +m[1]) dare = { n: +m[1], on: `${m[2]}-${m[3]}-${m[4]}` }; } heard();
addEventListener('hashchange', () => { heard(); if (dare && mode === 'home') home(); });
function rushIntro() { S.seen.rush = 1; keep(); card(`<h2>${t('rush')}</h2>${dare ? `<div class="gold">${dared(dare.n)}</div>` : ''}<p>${t('rushText')}</p><button class="jelly blue" data-a="run">${t('start')}</button><button class="link" data-a="more">${t('later')}</button>`); }
function rush() { lap = { n: 0, left: LAP, on: dare?.on || day(), rival: dare?.n || 0, best: S.rush.best }; lapBoard(); tip(t('touch')); P.still = true; }
function lapBoard() {
  clear(); mode = 'rush'; snd.style = 'rain'; snd.key = [0, 3, 5][lap.n % 3]; snd.heat = Math.min(4, lap.n / 4); const b = sprint(lap.on, lap.n); N = b.n; size(); P.heat = 1 + Math.min(8, lap.n >> 1); P.board(b, (Math.floor(lap.n / 5) + 4) % 6); P.clock = lap.left; for (const d of P.j.list) d.wait *= .4;
  el(`<div class="goal"><span>${t('make')}</span><b>${N}</b></div>`); el('<div class="time"><i></i></div>'); el(`<div class="left">${round('home')}</div>`); el(`<div class="laps">${lap.n}</div>`); el(`<div class="low"><span class="row">${[lap.rival && friend(lap.rival), lap.best && bestRun(lap.best)].filter(Boolean).join(' · ')}</span></div>`);
}
async function lapWon() { const id = run; lap.n++; lap.left = P.clock; S.total++; $('.laps').textContent = lap.n; $('.laps').classList.add('up'); $('.goal')?.classList.add('ok'); snd.step(lap.n % 10); tip(''); if (lap.n === lap.rival + 1 && lap.rival) toast(t('beat')); await wait(430); if (id === run) lapBoard(); }
function lapMissed(sum) { if (sum) { P.clock = Math.max(.05, P.was - 3); toast(t('minus')); return; } lapEnd(); }
async function lapEnd() {
  const id = run, had = earned(S).length, n = lap.n, r = S.rush, today = day(); P.pause = true; P.cancel(); snd.end(); if (n) { if (r.on !== today) { r.days++; r.on = today; r.now = 0; } if (lap.on === today) r.now = Math.max(r.now, n); r.best = Math.max(r.best, n); } const beat = lap.rival && n > lap.rival; if (beat) dare = null; const prize = won1(had); keep(); tip(''); toast(t('late')); await wait(900); if (id !== run) return; $('.toast')?.remove();
  const gold = beat ? t('beat') : n > lap.best && n ? t('best') : '', miss = gold ? '' : short((lap.rival || lap.best) + (lap.rival ? 1 : 0) - n, lap.rival); if (gold) { snd.win(); P.rainbow(); }
  card(`<h2>${t('rush')}</h2>${gold ? `<div class="gold">${gold}</div>` : ''}<p class="tight">${t('made')}</p><div class="big">${n}</div>${prize ? `<div class="prize">${portrait(prize)}<b>${t('newdrop')}<br>${pick(prize.name)}</b></div>` : `<p>${n && lap.best + lap.rival && (gold || n === lap.best && !lap.rival) ? t('tomorrow') : miss && lap.best + lap.rival ? miss : t('tomorrow')}</p>`}<button class="jelly" data-a="run">${t('retry')}</button>${n ? `<button class="jelly blue" data-a="dare">${t('dare')}</button>` : ''}<button class="link" data-a="home">${t('home')}</button>`);
}
// ---- the drops you have earned; a new one is put on at once
function won1(had) { const now = earned(S); if (now.length <= had) return null; const f = now.find(f => !S.seen['f' + f.id]) || now[now.length - 1]; for (const q of now) S.seen['f' + q.id] = 1; S.face = f.id; P.face = f; return f; }
function drops() {
  const have = new Set(earned(S).map(f => f.id)), row = (by, k) => `<p class="by">${t(k)}</p><div class="faces">${FACES.filter(f => f.by === by).map(f => `<button data-f="${f.id}" ${have.has(f.id) ? `aria-pressed="${S.face === f.id}"` : 'disabled'} aria-label="${pick(f.name)}">${portrait(f, have.has(f.id))}<span>${have.has(f.id) ? pick(f.name) : f.need}</span></button>`).join('')}</div>`;
  card(`<h2>${t('drops')} ${have.size}/${FACES.length}</h2><div class="shelf" tabindex="0">${row('days', 'byDays')}${row('run', 'byRun')}${row('count', 'byCount')}</div><button class="jelly" data-a="ok">${t('done')}</button>`);
}

function level(n = next()) {
  if (!S.run.h) S.run = refill();
  const keepGuide = guide; clear(); mode = 'count'; N = n; first = n === FIRST && !S.top; snd.key = [0, 5, -2, 3, 7, 2][Math.floor(n / 10) % 6]; snd.style = n > 10 ? 'rain' : 'pool'; snd.heat = Math.min(4, S.run.n / 5); size(); const b = make(n); if (!S.set.timer) b.time = 0; P.heat = 1 + Math.min(8, n % 10); P.board(b, Math.floor(n / 10) % 6); began = performance.now(); clean = true;
  if (first) el(`<h1 class="hello">${t('title')}</h1>`); el(`<div class="goal${first ? ' first' : ''}"><span></span><b${n > 999 ? ' class="long"' : ''}>${n}</b></div>`); if (b.time) el('<div class="time"><i></i></div>'); if (!first) { el(`<div class="left">${round('home')}</div>`); if (n > EASY) el('<div class="lives"></div>'); el(`<div class="low"><span class="row"></span><button class="round" data-a="hint" aria-label="${t('hint')}">${svg('hint')}<em></em></button></div>`); } rounds(); hud();
  const once = (k, s, ms = 5000) => { if (!S.seen[k]) { S.seen[k] = 1; tip(t(s), ms); } }; if (n === 6) tip(t('three')); if (b.time) once('clock', 'clock'); const id = run; guide = keepGuide === n; if (first || n === 4 || n === 6 || guide) setTimeout(() => { if (id === run && !P.steps) { show = P.hint(); if (guide && show) show.keep = 1; } }, first ? 600 : 900);
}
function hud() { const l = $('.lives'), h = $('[data-a=hint] em'); if (h) h.textContent = S.run.tips; if ($('.low .row')) $('.low .row').textContent = S.run.n > 2 ? streak(S.run.n) : ''; if (!l) return; l.innerHTML = [0, 1, 2].map(i => `<i class="${i < S.run.h ? '' : 'off'}">${HEART}</i>`).join(''); l.setAttribute('aria-label', `${t('lives')}: ${S.run.h}`); }
function rounds() { const e = $('.goal span'); if (e) e.textContent = t(P.times < 2 ? 'make' : P.left > 1 ? 'twice' : 'again'); }

async function won() {
  const id = run, ten = N % 10 === 0, had = earned(S).length, hop = N > 10 && N < 30 && !ten && !guide && clean && N % 10 < 9 && performance.now() - began < 5000; S.total++; S.run.n++; S.best = Math.max(S.best, S.run.n); S.top = Math.max(S.top, N + (hop ? 1 : 0)); if (hop) toast(jump(N + 2)); const d = day(); if (S.day.on !== d) S.day = { on: d, n: 0, row: S.day.on === yesterday() ? S.day.row + 1 : 1 }; S.day.n++; const gift = !ten ? '' : S.run.h < 3 ? t('gift') : S.run.tips < 9 ? t('gift1') : ''; if (ten) { S.run.h = Math.min(3, S.run.h + 1); S.run.tips = Math.min(9, S.run.tips + 1); } keep(); hud(); show = null; guide = false; tip(''); $('.hello')?.classList.add('off'); $('.time')?.remove(); $('.goal')?.classList.add('ok'); snd.step(N % 10 ? N % 10 - 1 : 9);
  if (ten) { snd.win(); buzz([20, 50, 30, 50, 60]); P.rainbow(); P.ground = Math.floor((N + 1) / 10) % 6; el(`<div class="wow big">${N}!<small>${gift || pick(PRAISE[(N / 10) % PRAISE.length])}</small></div>`); for (let i = 0; i < 3; i++) setTimeout(() => id === run && look.ring(W / 2 + (i - 1) * 90, H * .45 + (i % 2) * 60, 1), i * 130); }
  await wait(ten ? 1900 : 780); if (id !== run) return; if (tired()) return; const f = won1(had); if (f) { keep(); card(`<h2>${t('newdrop')}</h2><div class="prize tall">${portrait(f)}<b>${pick(f.name)}</b></div><p>${t('wear')}</p><button class="jelly" data-a="more">${t('cool')}</button>`); return; }
  if (!S.seen.rush && (N >= 11 || (dare && N >= 5))) { rushIntro(); return; } level(hop ? N + 2 : N + 1);
}
async function missed(sum) {
  const id = run; show = null; clean = false; if (N <= EASY) { toast(many(sum, N)); return; } S.run.h = Math.max(0, S.run.h - 1); keep(); hud(); $('.lives')?.classList.add('hit'); setTimeout(() => $('.lives')?.classList.remove('hit'), 500); toast(sum ? many(sum, N) : t('late')); if (S.run.h > 0) return;
  P.pause = true; snd.end(); await wait(1150); if (id !== run) return; over();
}
// the lives are over, the number is not lost: three new ones and on from the same place
function over() {
  $('.toast')?.remove(); const top = S.top, n = S.run.n, rec = n > 0; card(`<h2>${t('over')}</h2>${rec ? `<div class="gold">${t('fresh')}</div>` : ''}<p class="tight">${t('counted')}</p><div class="big">${top}</div><p>${inRow(n, S.best)}</p><button class="jelly" data-a="go">${t('go')}&nbsp;${next()}</button>${S.run.tips ? `<button class="jelly blue" data-a="help">${t('help')}${n > 2 ? `<small>${saves(n)}</small>` : ''}</button>` : ''}<div class="pair"><button class="link" data-a="brag">${t('brag')}</button><button class="link" data-a="home">${t('home')}</button></div>`); kept = { h: 3, tips: Math.max(0, S.run.tips - 1), n }; S.run = refill(); keep();
}
function settings() { const sw = k => `<button class="line" role="switch" aria-checked="${!!S.set[k]}" data-s="${k}">${t(k)}<i class="sw"></i></button>`; card(`<h2>${t('settings')}</h2>${sw('timer')}${sw('music')}${sw('fx')}${navigator.vibrate ? sw('buzz') : ''}<div class="line"><span>${t('lang')}</span><span class="langs"><button data-l="ru" aria-pressed="${lang() === 'ru'}">РУС</button><button data-l="en" aria-pressed="${lang() === 'en'}">ENG</button></span></div><claude-share hidden><button class="line">${t('share')}</button></claude-share><button class="line red" data-a="wipe">${t('wipe')}</button><button class="jelly" data-a="ok">${t('done')}</button>`); }
// one honest word about resting
function tired() { if (asked || played < 1200) return false; asked = true; card(`<h2>${t('rest')}</h2><p>${t('restText')}</p><button class="jelly" data-a="more">${t('more')}</button><button class="link" data-a="home">${t('home')}</button>`); return true; }

ui.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; snd.start(); snd.tap(); if (b.dataset.s) { const k = b.dataset.s; S.set[k] = S.set[k] ? 0 : 1; b.setAttribute('aria-checked', !!S.set[k]); if (k === 'buzz') buzz(40); else if (k !== 'timer') snd.volume(k, S.set[k]); keep(); return; } if (b.dataset.f) { const f = +b.dataset.f; S.face = S.face === f ? 0 : f; P.face = FACES[S.face - 1]; keep(); for (const q of ui.querySelectorAll('[data-f][aria-pressed]')) q.setAttribute('aria-pressed', +q.dataset.f === S.face); return; } if (b.dataset.l) { S.set.lang = b.dataset.l; speak(); keep(); home(); settings(); return; }
  switch (b.dataset.a) {
    case 'home': return home(); case 'play': case 'go': return level(); case 'help': if (kept) S.run = kept; kept = null; keep(); guide = next(); return level(); case 'settings': return settings(); case 'drops': return drops(); case 'rush': return S.seen.rush ? rush() : rushIntro(); case 'run': return rush();
    case 'dare': { const s = dareText(lap.n, `${HOME}#vs-${lap.n}-${lap.on.replace(/-/g, '')}`); navigator.clipboard?.writeText(s).then(() => toast(t('copied')), () => toast(s)); return; } case 'ok': close(); return; case 'more': close(); if (mode === 'count') level(); return;
    case 'hint': if (P.done || P.pause || guide) return; if (!S.run.tips) { snd.no(); toast(t('nohint')); return; } S.run.tips--; guide = N; keep(); hud(); show = P.hint(); if (show) show.keep = 1; return;
    case 'brag': navigator.clipboard?.writeText(bragText(S.top)).then(() => toast(t('copied')), () => toast(bragText(S.top))); return;
    case 'wipe': if (b.dataset.sure) { S = { ...fresh(), set: S.set, era: S.era + 1 }; keep(); level(); return; } b.dataset.sure = 1; b.textContent = t('sure');
  }
});

// ---- fingers
const xy = e => [e.clientX / scale, e.clientY / scale]; let id = null;
cv.addEventListener('pointerdown', e => { if (id !== null || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); snd.start(); id = e.pointerId; try { cv.setPointerCapture(id); } catch { /* gone */ } P.down(...xy(e), e.pointerType === 'touch'); });
cv.addEventListener('pointermove', e => { if (e.pointerId !== id) return; for (const q of e.getCoalescedEvents?.() || [e]) P.move(...xy(q)); });
cv.addEventListener('pointerup', e => { if (e.pointerId === id) { id = null; P.up(); } }); cv.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; P.cancel(); } }); cv.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
for (const n of ['pointerup', 'touchend', 'click']) addEventListener(n, () => snd.start(), true);   // phones let the sound begin only when a finger is lifted
function back() { const c = $('.card'), b = c && ['ok', 'more', 'home'].map(a => $(`[data-a=${a}]`, c)).find(Boolean); if (b) { b.click(); return true; } if (mode === 'home' || !S.top) return false; home(); return true; }
addEventListener('keydown', e => { if (e.key === 'Escape') back(); });

// ---- time
let last = 0, slow = 0;
function frame(now) {
  requestAnimationFrame(frame); if (lost || document.hidden) return; const raw = (now - last) / 1000, dt = Math.min(.045, raw || .016); last = now; if (mode !== 'home' && !P.pause) played += dt; P.calm = calm.matches; const bar = $('.time'); if (bar && P.time) { const u = Math.max(0, P.clock / P.time), hot = P.clock < 8 && !P.pause && !P.done; bar.firstChild.style.transform = `scaleX(${u})`; bar.classList.toggle('hot', hot); P.warn += ((hot ? 1 : 0) - P.warn) * Math.min(1, dt * 4); if (hot) { beat -= dt; if (beat <= 0) { beat = .5 + P.clock * .05; snd.heart(.7); buzz(14); } } } else P.warn *= 1 - Math.min(1, dt * 5); P.update(dt); P.draw(); pointer(now / 1000);
  if (raw < .2) { slow = raw > .0235 ? slow + 1 : Math.max(0, slow - .5); if (slow > 70 && dpr > 1.05) { slow = 0; dpr = Math.max(1, dpr * .8); look.size(Math.round(innerWidth * dpr), Math.round(innerHeight * dpr), W, H); } }   // a phone that cannot keep up gets fewer pixels, not fewer frames
}
// the hand that shows one good step
function pointer(now) {
  const f = P.finger; if (!show || f || P.done || P.pause || P.lock > 0) { if (hand) hand.style.opacity = 0; if (f && show && !show.keep && !first && N !== 4 && N !== 6) show = null; return; } if (!hand || !hand.isConnected) hand = el(`<div class="hand">${HAND}</div>`); const box = ui.getBoundingClientRect(), live = b => P.j.list.includes(b); show.t0 ??= now; const u = ((now - show.t0) % 1.9) / 1.9, again = () => { const k = show.keep; show = P.hint(); if (show && k) show.keep = 1; }; let x, y, o = 1, k = 1;
  if (show.join) { const [a, b] = show.join; if (!live(a) || !live(b)) return again(); const q = Math.max(0, Math.min(1, (u - .16) / .52)), e = q * q * (3 - 2 * q); x = a.x + (b.x - a.x) * e; y = a.y + (b.y - a.y) * e; o = u < .1 ? u * 10 : u > .82 ? Math.max(0, 1 - (u - .82) * 8) : 1; k = u > .10 && u < .76 ? .9 : 1; } else { const b = show.cut; if (!live(b)) return again(); x = b.x; y = b.y; k = (now * 1.3) % 1 < .3 ? .84 : 1; }
  hand.style.transform = `translate(${x * scale - box.left}px, ${(y + 8) * scale}px) scale(${k})`; hand.style.opacity = o;
}
let lost = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { look.setup(); lost = false; size(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { id = null; P?.cancel(); snd.hush(true); keep(); if (P?.time && !P.done && !$('.card') && S.run.h > 0) card(`<h2>${t('paused')}</h2><button class="jelly" data-a="ok">${t('on')}</button><button class="link" data-a="home">${t('home')}</button>`); } else { snd.hush(false); last = performance.now(); } });
let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!P) return; if (mode === 'home' && !$('.card')) home(); else size(); }, 80); });

(async () => {
  await Promise.race([Promise.all([document.fonts.load('900 100px Unbounded', '0123456789'), document.fonts.load('900 100px Unbounded', 'Плюх'), document.fonts.load('800 20px Nunito', 'Плюх')]).catch(() => { }), wait(2500)]);
  try { look = new Look(cv, 'Unbounded'); } catch { el('<div class="tip"></div>').textContent = t('old'); return; } dpr = Math.min(devicePixelRatio || 1, 2); P = new Play(look, snd, on); size(); P.face = FACES[S.face - 1]; for (const f of earned(S)) S.seen['f' + f.id] = 1; if (S.top) home(); else level(); requestAnimationFrame(frame); document.documentElement.dataset.ready = 1;
  far = cloud(() => S, (s, more) => { S = s; store(S); if (s.set.lang && s.set.lang !== lang()) speak(); if (more && !$('.card') && S.top && (mode === 'home' || (first && !P.steps))) home(); });
  if ('serviceWorker' in navigator && window.top === window && location.protocol === 'https:' && !/claude|appassets/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
window.pluh = { back, rush, drops, get lap() { return lap; }, level, home, save: () => S, get P() { return P; }, get mode() { return mode; }, get N() { return N; }, get scale() { return scale; } };
