// The square where it happens: people, fingers, the wave of laughter and the light it brings
import { person, draw, tree, hex, mix, css, twinColour } from './people.js';
import { DIR, read, tell, all, canTell, canTurn } from './rules.js';
export const PAL = [['#4b3fa8', '#ffd21f', '#ffe05a'], ['#126a7d', '#8fe6ff', '#b4efff'], ['#7a2b6b', '#ffb6d0', '#ffcbde'], ['#2a4fb5', '#c9f26b', '#d9f792'], ['#1c6450', '#ffe9b0', '#fff3cf'], ['#96343f', '#a8f0cf', '#c4f7de'], ['#27245c', '#d8c4ff', '#e6d9ff']].map(p => p.map(hex));
const TAU = Math.PI * 2, ease = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-dt * k)), HA = [['ха', 'хи', 'хе', 'хо'], ['ha', 'hee', 'heh', 'ho']], CONF = ['#ff4d5e', '#ffd21f', '#25c26e', '#2fa8ff', '#a267ff', '#ff7fb8'];

export class Stage {
  constructor(canvas, snd, on) { this.cv = canvas; this.c = canvas.getContext('2d', { alpha: false }); this.snd = snd; this.on = on; this.men = []; this.trees = []; this.bits = []; this.words = []; this.queue = []; this.t = 0; this.pal = PAL[0]; this.calmC = [...PAL[0][0]]; this.fill = 0; this.mode = 'none'; this.finger = null; this.calm = false; this.lang = 0; this.shake = 0; this.origin = { x: 0, y: 0 }; }
  size(w, h, dpr, safe) { this.w = w; this.h = h; this.dpr = dpr; this.safe = safe; const W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } if (this.mode === 'board') this.place(); if (this.mode === 'home') this.rows(); }
  place() {
    const { W, H } = this.b, aw = Math.min(this.w, 560) - 16, ah = this.h - this.safe.t - this.safe.b; let s = Math.min(aw / (W + .32), ah / (H * 1.13 + .25), 128); this.s = s; this.r = s * .5; const sy = Math.min(s * 1.22, Math.max(s * 1.13, ah / (H + .3))), x0 = this.w / 2 - (W - 1) * s / 2, y0 = this.safe.t + ah / 2 - (H - 1) * sy / 2 + s * .06; this.sy = sy;
    for (const m of [...this.men, ...this.trees]) { m.cx = x0 + m.x * s; m.cy = y0 + m.y * sy; m.r = this.r; }
  }
  man(m, i, seed) { const p = person(m.t === 'n' ? seed + i * 7 + 1 : seed + i, m.t); return { ...m, i, p, look: m.d, lx: 0, ly: 0, laugh: 0, on: false, phase: Math.random() * 6, blink: 0, nb: 1 + Math.random() * 4, squash: 0, vs: 0, pool: 0, lean: 0, angry: 0, sad: 0, born: this.calm ? 1 : 0, wait: 0 }; }
  clear() { this.queue.length = 0; this.words.length = 0; this.finger = null; this.fill = 0; this.busy = false; this.done = false; this.show = null; this.bubble = null; }

  // ---- a riddle
  load(text, { jokes = 1, turns = 0, pal = 0, seed = 1, way = null, quick = false } = {}) {
    this.clear(); for (const b of this.bits) b.life = Math.min(b.life, b.t + .5); this.mode = 'board'; this.b = read(text); this.men = this.b.men.map((m, i) => this.man(m, i, seed * 31)); this.trees = this.b.trees.map(t => ({ ...t })); this.jokes = this.left = jokes; this.turns = turns; this.way = way; this.pal = PAL[pal % PAL.length]; this.fails = 0; this.quick = quick; this.place(); const cx = (this.b.W - 1) / 2, cy = (this.b.H - 1) / 2; for (const m of this.men) { m.wait = quick ? Math.random() * .10 : .05 + Math.hypot(m.x - cx, m.y - cy) * .05; const [a, b] = this.dir(m.look); m.lx = a * .2; m.ly = b * .2; if (quick) m.born = .4; }
  }
  dir(d) { return d < 0 ? [0, 0] : DIR[d]; }
  used() { return this.men.filter(m => m.look !== m.d).length; }
  near(m) { return m.by.filter(j => this.men[j].on).length; }

  // ---- home: your own crowd, everybody you have ever made laugh
  crowd(n, pal, box) { this.clear(); for (const b of this.bits) b.life = Math.min(b.life, b.t + .5); this.mode = 'home'; this.pal = PAL[pal % PAL.length]; this.trees = []; this.box = box; this.men = Array.from({ length: n }, (_, i) => this.man({ x: 0, y: 0, d: -1, t: i % 13 === 7 ? 'g' : i % 17 === 11 ? 'l' : i % 23 === 15 ? 's' : 'n', by: [], see: [] }, i, 9000)); this.rows(); }
  rows() {
    const n = this.men.length, w = Math.min(this.w, 560) - 8, h = this.box.b - this.box.t; let best = null; for (let k = 1; k < 12; k++) { const per = Math.ceil(n / k), r = Math.min(w / (per + .5) / 1.72, h / (1.9 + (k - 1) * 1.12), 70); if (!best || r > best.r) best = { r, per, k }; } const { r, per, k } = best, H = r * (1.9 + (k - 1) * 1.12), y0 = this.box.t + (h - H) / 2 + r * .95; let i = 0;
    for (let q = 0; q < k; q++) { const c = Math.min(per, n - i), d = q % 2 ? .43 : 0; for (let a = 0; a < c; a++) { const m = this.men[i++]; m.cx = this.w / 2 + ((a - (c - 1) / 2) * 1.72 + d - .2) * r; m.cy = y0 + q * r * 1.12; m.r = r; m.wait = i * .02; } } this.r = r; this.s = r * 2;
  }

  // ---- fingers
  at(x, y) { let q = null, bd = 1e9; for (const m of this.men) { const d = Math.hypot((x - m.cx) * 1.02, y - m.cy + m.r * .02); if (d < bd) { bd = d; q = m; } } return q && bd < Math.max(this.r * 1.12, 28) ? q : null; }
  down(x, y) { this.idle = 0; if (this.mode === 'home') { this.finger = { x, y, sx: x, sy: y, t: this.t }; return; } const m = this.busy || this.done ? null : this.at(x, y); this.finger = { x, y, sx: x, sy: y, t: this.t, m, way: -2 }; if (m) { m.vs = -4.5; this.snd.tap(); this.buzz(6); } }
  move(x, y) {
    const f = this.finger; if (!f) return; f.x = x; f.y = y; const m = f.m; if (!m || this.mode === 'home') return; const dx = x - f.sx, dy = y - f.sy, l = Math.hypot(dx, dy); if (l < Math.max(13, this.r * .30)) { if (f.way >= 0) { f.way = -1; } return; } if (!canTurn(m)) { if (f.way === -2) { f.way = -1; m.lean = .16; this.snd.no(); this.on.deny?.(m.t); } return; }
    const d = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3; if (d !== f.way) { f.way = d; this.snd.turn(d); this.buzz(8); }
  }
  up() {
    const f = this.finger; if (!f) return; this.finger = null; if (this.mode === 'home') { this.ripple(f.x, f.y); return; } const m = f.m; if (!m || this.busy || this.done) return;
    if (f.way >= 0) { const was = m.look; if (f.way === was) return; m.look = f.way; if (this.used() > this.turns) { m.look = was; m.lean = .2; this.snd.no(); this.buzz(20); this.on.nomore?.('turns'); return; } this.on.turned?.(m); return; }
    if (f.way === -2 && this.t - f.t < .42) this.joke(m);
  }
  cancel() { this.finger = null; }
  buzz(p) { this.on.buzz?.(p); }

  // ---- laughing
  after(t, f) { this.queue.push({ t, f }); }
  joke(m) {
    if (!canTell(m)) { m.lean = .2; this.snd.no(); this.on.deny?.(m.t); return; } if (m.on) { m.vs = -5; this.snd.ha(3, m.p.voice, .3, m.t, 0); return; } if (this.left <= 0) return; this.left--; this.busy = true; this.on.told?.(); this.show = null; const on = Uint8Array.from(this.men, q => q.on ? 1 : 0), r = tell(this.men, this.men.map(q => q.look), m.i, on), n = r.waves.length; this.bubble = { m, t: 0 }; this.snd.joke(); this.buzz(12); this.origin = { x: m.cx, y: m.cy }; let t = this.quick ? .14 : .42; const step = Math.max(.042, Math.min(this.quick ? .085 : .17, 2.5 / n));
    r.waves.forEach((w, k) => { this.after(t, () => { w.forEach((i, a) => this.start(this.men[i], k, a)); if (k % 2 === 0) this.buzz(5); }); t += step * Math.max(.5, 1 - k * .02); }); this.reach = r;
    this.after(t + (r.caught >= 0 ? .02 : this.quick ? .12 : .30), () => { this.bubble = null; if (r.caught >= 0) this.caught(this.men[r.caught]); else if (all(this.men, on)) this.win(); else if (this.left > 0) { this.busy = false; this.on.more?.(); } else this.fail(on); });
  }
  start(m, k, a) { m.on = true; m.phase = 0; m.vs = -7; m.sad = 0; if (a < 3) this.snd.ha(Math.min(12, k), m.p.voice, a ? .24 : .40, m.t, (m.cx / this.w - .5) * 1.6); const w = HA[this.lang][m.t === 'g' ? 3 : Math.floor(m.p.voice * 3.99)]; if (this.mode !== 'home' || (k + a) % 5 === 1 || m.t === 'l') this.words.push({ x: m.cx + (m.p.voice - .5) * m.r, y: m.cy - m.r * .9, t: 0, w: m.t === 'l' ? w.toUpperCase() + '!' : w, s: m.r * (m.t === 'l' ? 1.1 : .62), a: (m.p.voice - .5) * .6 }); if (m.t === 'l') this.shake = 5; }
  stop(delay = 0) { for (const m of this.men) if (m.on) this.after(delay + Math.random() * .25, () => { m.on = false; }); }
  fail(on) { this.fails++; const n = this.men.filter((m, i) => m.t !== 's' && !on[i]).length; this.men.forEach((m, i) => { if (!on[i] && m.t !== 's') m.sad = 1; }); this.snd.aww(); this.buzz([30, 60, 30]); this.on.fail?.(n); this.stop(this.quick ? .35 : .85); this.after(this.quick ? .55 : 1.35, () => { this.left = this.jokes; this.busy = false; for (const m of this.men) m.sad = 0; this.on.ready?.(); }); }
  caught(m) { this.fails++; m.angry = 1; m.vs = -9; this.shake = 9; this.snd.hushAll(); this.buzz([60, 40, 160]); this.hushed = { m, t: 0 }; for (const q of this.men) { q.on = false; q.wide = 1.6; } this.on.caught?.(); this.after(1.7, () => { this.hushed = null; m.angry = 0; this.left = this.jokes; this.busy = false; this.on.ready?.(); }); }
  win() { this.done = true; this.fill = .001; if (this.quick) this.snd.chorus(4, .3); else { this.snd.chorus(this.men.length); this.snd.win(); } this.buzz([20, 50, 30, 50, 70]); if (!this.quick) this.confetti(this.calm ? 24 : 90); this.on.win?.(this.men.filter(m => m.t !== 's').length); }
  confetti(n) { for (let i = 0; i < n; i++) this.bits.push({ x: Math.random() * this.w, y: -20 - Math.random() * this.h * .35, vx: (Math.random() - .5) * 80, vy: 130 + Math.random() * 260, a: Math.random() * 6, va: (Math.random() - .5) * 9, s: 5 + Math.random() * 7, c: CONF[i % 6], t: 0, life: 3.4 }); }
  // on the home page any touch makes a short wave
  ripple(x, y) { this.origin = { x, y }; let k = 0; for (const m of [...this.men].sort((a, b) => Math.hypot(a.cx - x, a.cy - y) - Math.hypot(b.cx - x, b.cy - y))) { const d = Math.hypot(m.cx - x, m.cy - y) / 620, q = k++; if (m.t === 's') { this.after(d + .5, () => { m.angry = 1; }); this.after(d + 1.6, () => { m.angry = 0; }); continue; } this.after(d, () => { if (!m.on) { this.start(m, Math.min(12, q >> 1), q < 9 ? q % 3 : 9 + q % 5); m.laughs = 1.1 + Math.random() * .8; } }); } }
  // the next right thing to do, looking at the way that was found when the level was made
  hint() { if (!this.way) return null; const want = this.men.map(m => m.d); for (const [i, d] of this.way.turns) want[i] = d; const back = this.men.find(m => m.look !== m.d && m.look !== want[m.i]); if (back) return { turn: back, d: want[back.i] < 0 ? back.d : want[back.i] }; const m = this.men.find(q => q.look !== want[q.i]); if (m) return { turn: m, d: want[m.i] }; const j = this.way.jokes.map(i => this.men[i]).find(q => !q.on); return j ? { joke: j } : null; }

  // ---- time
  update(dt) {
    this.t += dt; const t = this.t; for (const q of [...this.queue]) { q.t -= dt; if (q.t <= 0) { this.queue.splice(this.queue.indexOf(q), 1); q.f(); } } const f = this.finger; if (this.bubble) this.bubble.t += dt; if (this.hushed) this.hushed.t += dt; this.shake = this.calm ? 0 : Math.max(0, this.shake - dt * 22); if (this.fill) this.fill = Math.min(1, this.fill + dt * (this.quick ? 3.2 : 1.5)); for (let i = 0; i < 3; i++) this.calmC[i] = ease(this.calmC[i], this.pal[0][i], dt, 5);
    for (const m of this.men) {
      if (m.wait > 0) { m.wait -= dt; continue; } if (m.born < 1) { m.born = Math.min(1, m.born + dt * 3.2); }
      let [a, b] = this.dir(m.look); if (this.mode === 'home') { if (f) { const dx = f.x - m.cx, dy = f.y - m.cy, l = Math.hypot(dx, dy) || 1, q = Math.min(1, l / m.r); a = dx / l * q; b = dy / l * q; } else { const q = Math.sin(t * .23 + m.i * 2.4) * 2.2 + Math.sin(t * .11 + m.i); a = Math.cos(q) * .75; b = Math.sin(q * 1.7) * .4; } if (m.laughs > 0) { m.laughs -= dt; if (m.laughs <= 0) m.on = false; } if (m.t === 'g') { a *= .3; b *= .3; } }
      else if (f?.m === m && f.way > -2 && canTurn(m)) { const dx = f.x - f.sx, dy = f.y - f.sy, l = Math.hypot(dx, dy) || 1, q = Math.min(1, l / 30); a = a * (1 - q) + dx / l * q; b = b * (1 - q) + dy / l * q; }
      m.lx = ease(m.lx, a, dt, 15); m.ly = ease(m.ly, b, dt, 15); m.laugh = ease(m.laugh, m.on ? 1 : 0, dt, m.on ? 16 : 9); if (m.laugh < .004) m.laugh = 0; m.phase += dt * 21 * m.p.pace; m.pool = ease(m.pool, m.on ? 1 : 0, dt, m.on ? 8 : 6); m.vs += (-m.squash * 380 - m.vs * 13) * dt; m.squash += m.vs * dt; m.squash = Math.max(-.3, Math.min(.3, m.squash)); m.lean *= Math.exp(-dt * 6); m.wide = Math.max(0, (m.wide || 0) - dt); m.nb -= dt; if (m.nb < 0) m.nb = 1.8 + Math.random() * 4.5; m.blink = m.nb < .15 ? 1 - Math.abs(m.nb - .075) / .075 : 0; m.near = this.mode === 'home' ? 0 : m.t === 'g' ? this.near(m) : 0;
    }
    for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < .8); for (const b of this.bits) { b.t += dt; b.x += (b.vx + Math.sin(b.a) * 40) * dt; b.y += b.vy * dt; b.a += b.va * dt; } this.bits = this.bits.filter(b => b.t < b.life && b.y < this.h + 30);
  }
  // ---- the picture
  draw() {
    const c = this.c, { w, h, t } = this, P = this.pal, calm = this.calmC; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = css(calm); c.fillRect(0, 0, w, h); if (this.shake) c.translate(Math.sin(t * 80) * this.shake * .6, Math.cos(t * 67) * this.shake * .6);
    c.fillStyle = css(mix(calm, [255, 255, 255], .055)); const g = 46, off = t * 5 % g; c.beginPath(); for (let y = -g; y < h + g; y += g) for (let x = -g; x < w + g; x += g) { const q = ((Math.round(y / g) % 2) * g / 2); c.moveTo(x + q + 7, y + off); c.arc(x + q, y + off, 7, 0, TAU); } c.fill();
    const lit = this.men.filter(m => m.pool > .02); if (lit.length || this.fill) { c.save(); c.beginPath(); for (const m of lit) { const q = m.r * (1.55 + .06 * Math.sin(t * 5 + m.i)) * m.pool; c.moveTo(m.cx + q, m.cy + m.r * .12); c.arc(m.cx, m.cy + m.r * .12, q, 0, TAU); } if (this.fill) { const q = Math.hypot(w, h) * (this.fill ** 1.5) * 1.05; c.moveTo(this.origin.x + q, this.origin.y); c.arc(this.origin.x, this.origin.y, q, 0, TAU); } c.fillStyle = css(P[1]); c.fill(); c.clip(); c.fillStyle = css(P[2]); c.beginPath(); const R = Math.hypot(w, h), o = this.origin; for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + (this.calm ? 0 : t * .22); c.moveTo(o.x, o.y); c.lineTo(o.x + Math.cos(a) * R, o.y + Math.sin(a) * R); c.lineTo(o.x + Math.cos(a + TAU / 24) * R, o.y + Math.sin(a + TAU / 24) * R); } c.fill(); c.restore(); }
    if (this.mode === 'board') this.lines(c, t); for (const m of [...this.men, ...this.trees].sort((a, b) => a.cy - b.cy)) if (!m.p) tree(c, m.cx, m.cy, m.r, t, this.fill ? 1 : 0, calm); else if (m.wait <= 0) { const b = m.born, q = b < 1 ? 1 + 2.2 * (b - 1) ** 3 + 1.2 * (b - 1) ** 2 : 1; draw(c, m.p, m.cx, m.cy + m.r * .84 * (1 - q), m.r * Math.max(.01, q), { lx: m.lx, ly: m.ly, laugh: m.laugh, t, phase: m.phase, near: m.near, angry: m.angry, blink: m.blink, sad: m.sad, squash: m.squash + Math.sin(t * 2.1 * m.p.pace + m.i) * .012, lean: m.lean * Math.sin(t * 34), sway: Math.sin(t * .8 + m.i * 1.7) * .035, wide: m.wide }, calm); if (m.sad) this.mark(c, m, t); }
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; for (const q of this.words) { const u = q.t / .8, s = q.s * (u < .2 ? .5 + u * 3 : 1.1); const hw = s * q.w.length * .46; c.save(); c.translate(Math.max(hw, Math.min(w - hw, q.x)), q.y - u * q.s * 1.5); c.rotate(q.a); c.globalAlpha = 1 - u ** 3; c.font = `${s}px "Dela Gothic One"`; c.lineJoin = 'round'; c.lineWidth = s * .22; c.strokeStyle = '#2a1036'; c.strokeText(q.w, 0, 0); c.fillStyle = '#fff'; c.fillText(q.w, 0, 0); c.restore(); }
    if (this.bubble) this.talk(c, this.bubble); if (this.hushed) this.tss(c, this.hushed); for (const b of this.bits) { c.save(); c.globalAlpha = Math.min(1, (b.life - b.t) * 3); c.translate(b.x, b.y); c.rotate(b.a); c.scale(1, Math.cos(b.a * 1.7)); c.fillStyle = b.c; c.fillRect(-b.s / 2, -b.s * .32, b.s, b.s * .64); c.restore(); }
  }
  // who sees whom when there is a gap between them; the twins' thread; the ring of a loud one
  lines(c, t) {
    const r = this.r; if (this.done) return; for (const m of this.men) { if (m.wait > 0) continue;
      if (m.twin > m.i) { const o = this.men[m.twin], mx = (m.cx + o.cx) / 2, my = (m.cy + o.cy) / 2 - r * 1.1; c.strokeStyle = css(twinColour(m.t), .95); c.lineWidth = r * .09; c.setLineDash([r * .2, r * .17]); c.lineDashOffset = -t * r * .5; c.beginPath(); c.moveTo(m.cx, m.cy - r * .5); c.quadraticCurveTo(mx, my, o.cx, o.cy - r * .5); c.stroke(); c.setLineDash([]); }
      if (m.t === 'l' && !m.on) for (let k = 0; k < 2; k++) { const u = (t * .55 + k * .5) % 1; c.strokeStyle = `rgba(255,255,255,${.38 * (1 - u)})`; c.lineWidth = r * .07; c.beginPath(); c.arc(m.cx, m.cy, r * (.9 + u * .75), 0, TAU); c.stroke(); }
      if (m.look < 0 || m.t === 'g') continue; const s = m.see[m.look]; if (s < 0) continue; const o = this.men[s], gap = Math.hypot((o.x - m.x), (o.y - m.y)); if (gap > 1) this.dots(c, m, o, t, .55, .055); }
    const f = this.finger; if (f?.m && f.way === -2 && t - f.t > .26) { for (const m of this.men) if (m.look >= 0 && m.see[m.look] === f.m.i) this.dots(c, m, f.m, t, 1, .11, '#ffe14a'); if (f.m.look >= 0 && f.m.see[f.m.look] >= 0) this.dots(c, f.m, this.men[f.m.see[f.m.look]], t, 1, .10); }
  }
  dots(c, a, b, t, alpha, size, col = '#ffffff') { const r = this.r, l = Math.hypot(b.cx - a.cx, b.cy - a.cy), ux = (b.cx - a.cx) / l, uy = (b.cy - a.cy) / l, step = r * .36; c.fillStyle = col; c.globalAlpha = alpha; for (let q = r * .9 + (t * r * .6) % step; q < l - r * .8; q += step) { c.beginPath(); c.arc(a.cx + ux * q, a.cy + uy * q, r * size, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  mark(c, m, t) { c.save(); c.translate(m.cx, m.cy - m.r * 1.12 + Math.sin(t * 9 + m.i) * 3); c.font = `${m.r * .8}px "Dela Gothic One"`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = m.r * .16; c.strokeStyle = '#2a1036'; c.strokeText('?', 0, 0); c.fillStyle = '#ffe14a'; c.fillText('?', 0, 0); c.restore(); }
  talk(c, b) { const m = b.m, r = m.r, u = Math.min(1, b.t * 7), k = b.t > .38 ? Math.max(0, 1 - (b.t - .38) * 6) : u < 1 ? u * 1.15 : 1; if (k <= 0) return; const side = m.cx > this.w / 2 ? -1 : 1; c.save(); c.translate(m.cx + side * r * .95, m.cy - r * 1.02); c.scale(k * side, k); c.fillStyle = '#fff'; c.strokeStyle = '#2a1036'; c.lineWidth = r * .06; c.beginPath(); c.moveTo(-r * .42, r * .50); c.lineTo(-r * .22, r * .20); c.lineTo(-r * .02, r * .30); c.closePath(); c.stroke(); c.fill(); c.beginPath(); c.roundRect(-r * .42, -r * .42, r * 1.0, r * .74, r * .28); c.stroke(); c.fill(); c.beginPath(); c.moveTo(-r * .40, r * .47); c.lineTo(-r * .2, r * .15); c.lineTo(0, r * .25); c.fill(); c.strokeStyle = '#ff4d5e'; c.lineCap = 'round'; c.lineWidth = r * .10; c.beginPath(); for (let i = 0; i <= 12; i++) { const x = -r * .26 + i / 12 * r * .68, y = -r * .05 + Math.sin(i * 1.55 + b.t * 30) * r * .12; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.restore(); }
  tss(c, q) { const m = q.m, k = Math.min(1, q.t * 8), s = Math.min(this.w * .20, 92) * (q.t > 1.4 ? Math.max(0, 1 - (q.t - 1.4) * 4) : 1); if (s < 1) return; c.save(); c.translate(Math.max(this.w * .3, Math.min(this.w * .7, m.cx)) + Math.sin(q.t * 70) * 3 * Math.max(0, 1 - q.t), Math.max(this.safe.t + s, m.cy - m.r * 1.5)); c.rotate(-.06); c.scale(k, k); c.font = `${s}px "Dela Gothic One"`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = s * .24; c.strokeStyle = '#fff'; const w = this.lang ? 'Shhh!' : 'Тсс!'; c.strokeText(w, 0, 0); c.fillStyle = '#e8243c'; c.fillText(w, 0, 0); c.restore(); }
}
