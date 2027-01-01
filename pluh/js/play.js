// The game on the water: a drop is carried over the others, swallows them and counts. Exactly the number: it bursts. Too much: a life is lost.
import { Jelly } from './jelly.js';
import { colour, GOLDEN, GROUNDS, HUES } from './colour.js';
import { drop, hint, sets, solvable } from './rules.js';

const lerp = (a, b, t) => a + (b - a) * t, WHITE = [1, 1, 1], RED = [.93, .10, .18], MADE = [.86, .43, .05], FULL = [1, .66, .08], mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export class Play {
  constructor(look, snd, on) {
    this.look = look; this.snd = snd; this.on = on; this.j = new Jelly(); this.j.hit = (a, b, v) => this.touchSound(a, b, v); this.sparks = []; this.words = []; this.trail = []; this.ground = 0; this.shade = { ...GROUNDS[0] }; this.mode = ''; this.target = 10; this.finger = null; this.t = 0; this.shake = 0; this.calm = false; this.freeze = 0; this.idle = 0; this.quiet = 0; this.pause = false;
  }
  size(W, H, safe) { this.W = W; this.H = H; this.safe = safe; const j = this.j; j.W = W; j.H = H; const col = Math.min(W, 460); this.L = (W - col) / 2; this.R = this.L + col; j.box = { l: this.L + 9, r: this.R - 9, t: safe.t, b: H - safe.b }; j.center = { x: W / 2, y: (safe.t + H - safe.b) / 2 }; }

  // ---- beginnings
  clear() { this.j.list.length = 0; this.trail.length = 0; this.queue.length = 0; this.finger = null; this.done = false; this.lock = 0; this.idle = 0; this.stuck = false; this.words.length = 0; this.steps = 0; this.clock = this.time = 0; this.pause = false; this.warn = 0; this.still = false; this.j.gravity = 0; }
  // a board for one number
  board(b, ground = 0) {
    this.clear(); this.mode = 'count'; this.target = b.n; this.left = this.times = b.times; this.ground = ground; this.time = this.clock = b.time; const j = this.j, n = b.v.length, c = j.center, w = this.R - this.L, h = this.H - this.safe.t - this.safe.b; this.base = Math.min(62, Math.sqrt(w * h * .34 / Math.PI / n));
    b.v.forEach((v, i) => { const a = -Math.PI / 2 + (i + .5) / n * Math.PI * 2, r = this.girth(v), q = Math.min(1, n / 5); const d = j.add(drop(v), c.x + Math.cos(a) * Math.min(w / 2 - r - 14, 118 * q + 10), c.y + Math.sin(a) * Math.min(h / 2 - r, 150 * q)); d.fix = d.r = r; d.hue = i % HUES.length; d.parts = [{ v, hue: d.hue, r }]; d.wait = .04 + i * .045; d.va = 3; });
  }
  girth(v) { return this.base * (.74 + .42 * Math.sqrt(v / this.target)); }
  toy(ground, record) { this.clear(); this.j.least = .6; this.mode = 'toy'; this.target = 10; this.ground = ground; this.left = 1; const j = this.j, w = this.R - this.L; j.unit = 15;
    const letters = [...(this.title || 'Плюх').toUpperCase()], vs = [9, 8, 4, 7, 6, 5]; letters.forEach((c, i) => { const b = this.named(c, vs[i], j.center.x + (i - (letters.length - 1) / 2) * ((w - 60) / letters.length), this.titleY + Math.sin(i * 2.1) * 9, (w - 60) / letters.length / 2 - 2); b.wait = .05 + i * .08; });
    if (record) { const b = this.named(String(record), 10, j.center.x, this.midY, this.midR); b.wait = .3; } [7, 3, 5, 2, 8].forEach((v, i) => this.bob(v, i)); }
  named(name, v, x, y, r) { const b = this.j.add(drop(v), x, y); b.name = name; b.fix = r; b.r = r; b.pin = { x, y }; b.parts = [{}]; return b; }
  bob(v, i = 0) { const side = i % 2 ? 1 : -1, j = this.j, b = j.add(drop(v), j.center.x + side * ((this.R - this.L) / 2 - 40), this.midY + (i - 2) * 34); b.parts = [{ v }]; b.wait = .1 + i * .07; b.home = side; return b; }

  // ---- the finger. It carries a drop; whatever the drop runs over is swallowed. A short touch breaks a big one into what it was made of
  at(x, y) { let best = null, bd = 1e9; for (const b of this.j.list) { if (b.full || b.wait > 0) continue; const d = Math.hypot(b.x - x, b.y - y) - Math.max(b.r, 27); if (d < 0 && d < bd) { bd = d; best = b; } } return best; }
  down(x, y, touch) {
    if (this.finger || this.pause) return; this.idle = 0; this.still = false; const b = this.done || this.lock > 0 ? null : this.at(x, y); this.finger = { x, y, sx: x, sy: y, t: this.t, b, moved: false, off: touch ? -30 : 0, path: 0, ate: 0 };
    if (!b) { this.look.ring(x, y, .55); this.snd.water(x / this.W); this.trail = [{ x, y, t: this.t }]; return; } this.snd.pick(b.v / this.target); this.j.stretch(b, 0, 1, -7); b.eye.to = .15; this.buzz(6);
  }
  move(x, y) {
    const f = this.finger; if (!f) return; const ox = f.x, oy = f.y; f.x = x; f.y = y; this.idle = 0; if (!f.b) { f.path += Math.hypot(x - ox, y - oy); if (f.path > 34) { f.path = 0; this.look.ring(x, y, .28); } this.trail.push({ x, y, t: this.t }); return; }
    if (!f.moved && !f.b.name && Math.hypot(x - f.sx, y - f.sy) > 9) { f.moved = true; f.b.held = true; f.b.gx = f.b.x; f.b.gy = f.b.y; f.dx = f.b.x - f.sx; f.dy = f.b.y - f.sy; }
  }
  up() {
    const f = this.finger; if (!f) return; this.finger = null; const b = f.b; if (!b || !this.j.list.includes(b)) return; b.held = false; b.eye.to = 0;
    if (!f.moved) { if (this.t - f.t < .4) this.tap(b); return; } if (f.aim) { this.join(b, f.aim); return; } b.vx *= .55; b.vy *= .55; this.snd.drop(); this.look.ring(b.x, b.y, .4); this.think();
  }
  cancel() { const f = this.finger; this.finger = null; if (f?.b) { f.b.held = false; f.b.eye.to = 0; } }
  tap(b) { if (b.name) { this.j.stretch(b, Math.random() - .5, 1, 14); this.snd.join(.2, .3, .5); b.eye.to = 1; this.later(.6, () => { b.eye.to = 0; }); return; } if (b.parts.length > 1) { this.snd.undo(); this.split(b, 150); this.steps++; this.think(); this.on.move?.({ split: 1 }); } else { this.j.stretch(b, 1, 0, 6); b.eye.to = .6; this.later(.4, () => { b.eye.to = 0; }); } }

  // ---- what drops can do
  join(a, b) {
    const j = this.j, sum = a.v + b.v, ma = a.r * a.r, mb = b.r * b.r, m = ma + mb, dx = a.x - b.x, dy = a.y - b.y, held = a.held, f = this.finger; this.steps++; j.remove(b); const old = a.v; a.v = sum; a.parts = [...(a.parts || []), ...(b.parts || [])]; if (this.mode === 'count') a.fix = Math.min(this.base * 1.62, Math.sqrt(m) * .96); if (!held) { a.x = (a.x * ma * .5 + b.x * mb) / (ma * .5 + mb); a.y = (a.y * ma * .5 + b.y * mb) / (ma * .5 + mb); a.vx *= .25; a.vy *= .25; } j.stretch(a, dx, dy, 13); a.glow = .8; a.eye.blink = 1; a.eye.to = .4; if (f) { f.aim = null; f.ate = .13; }
    this.look.ring(a.x, a.y, .5); this.snd.join(old / this.target, b.v / this.target, Math.min(1, sum / this.target)); this.buzz(16); for (let i = 0; i < 8; i++) { const an = Math.random() * 6.28; this.spark(a.x + Math.cos(an) * a.r, a.y + Math.sin(an) * a.r, Math.cos(an) * 90, Math.sin(an) * 90, 1.5 + Math.random() * 1.6, this.col(b), .4); }
    if (sum > this.target) this.miss(a, sum); else { this.on.move?.({ a: old, b: b.v, sum }); if (!held) this.think(); }
  }
  // back into the drops it was made of
  split(b, power = 260) { const j = this.j, n = b.parts.length; if (this.finger?.b === b) this.finger = null; j.remove(b); b.parts.forEach((p, i) => { const a = i / n * 6.28 + b.seed, c = j.add(drop(p.v), b.x + Math.cos(a) * b.r * .5, b.y + Math.sin(a) * b.r * .5); if (p.r) c.fix = p.r; c.r = (p.r || c.r) * .8; c.hue = p.hue; c.parts = [p]; c.grow = .7; c.vx = Math.cos(a) * power; c.vy = Math.sin(a) * power; j.stretch(c, Math.cos(a), Math.sin(a), 7); if (b.bad) { c.eye.to = -1; this.later(.8, () => { c.eye.to = 0; }); } }); this.look.ring(b.x, b.y, .7); }
  // too much, or too late (no drop then)
  miss(b, sum) {
    if (this.mode === 'toy') { b.bad = 1; this.later(.12, () => this.j.list.includes(b) && this.split(b, 300)); return; } this.lock = .75; this.cancel(); this.shake = this.calm ? 0 : 8; this.snd.no(); this.buzz([50, 40, 90]); this.flash = 1; if (b) { b.bad = 1; b.eye.to = -1; b.held = false; this.j.stretch(b, 1, 0, 14); this.later(.42, () => { if (!this.j.list.includes(b)) return; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; this.spark(b.x, b.y, Math.cos(a) * 190, Math.sin(a) * 190, 2.4, RED, .5); } this.split(b, 330); this.stuck = false; }); } else for (const o of this.j.list) { o.eye.to = -1; this.j.stretch(o, 1, 0, 8); this.later(.8, () => { o.eye.to = 0; }); } this.was = this.clock; this.clock = this.time; this.on.miss?.(sum || 0);
  }
  col(b) { if (b.bad) return RED; if (b.full || (b.name && /\d/.test(b.name))) return FULL; if (this.mode !== 'count') return colour(b, 10); const h = HUES[b.hue || 0]; return b.parts.length > 1 ? mix(MADE, FULL, Math.min(1, b.v / this.target)) : h; }
  // is the big drop good for anything? If not, it has to be broken up
  think() { if (this.mode !== 'count' || this.done) return; const l = this.j.list.filter(b => !b.full && !b.bad), v = l.map(b => b.v), was = this.stuck; this.stuck = l.some(b => b.parts.length > 1) && !solvable(v, this.target, this.left); if (this.stuck !== was) this.on.stuck?.(this.stuck); }
  hint() { const s = this.j.list.filter(b => !b.full), h = hint(s.map(b => ({ v: b.v, parts: b.parts.length })), this.target, this.left); if (!h) return null; return h.join ? { join: [s[h.join[0]], s[h.join[1]]] } : { cut: s[h.split] }; }

  burst(b) {
    const j = this.j, toy = this.mode === 'toy'; j.remove(b); this.left--; if (!toy && this.target % 10) this.words.push({ x: b.x, y: b.y, t: 0, text: String(b.v), big: 1.9 }); const n = this.calm ? 16 : 38;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 90 + Math.random() * 350, p = b.parts[i % b.parts.length]; this.spark(b.x + Math.cos(a) * b.r * .6, b.y + Math.sin(a) * b.r * .6, Math.cos(a) * s, Math.sin(a) * s, 1.6 + Math.random() ** 2 * 7, i % 4 === 0 ? WHITE : i % 4 === 1 || p.hue === undefined ? GOLDEN : HUES[p.hue], .5 + Math.random() * .5); }
    this.sparks.push({ flash: 1, x: b.x, y: b.y, r: b.r * 2.6, t: 0, life: .32 }, { circle: 1, x: b.x, y: b.y, r: b.r, t: 0, life: .5 }); this.look.ring(b.x, b.y, 1.15); j.kick(b.x, b.y, 210, 170); for (const o of j.list) { o.eye.at = { x: b.x, y: b.y }; o.eye.to = 1; this.later(.7, () => { o.eye.at = null; o.eye.to = 0; }); }
    this.snd.burst(toy ? 1 : this.heat || 1); this.buzz(24); if (!this.calm) { this.shake = 4; this.freeze = .045; } this.on.burst?.(this.left); if (toy) { this.left = 1; return; } if (this.left > 0) { this.think(); return; }
    // the number is made: what is left over pops too
    this.done = true; this.cancel(); [...j.list].forEach((o, i) => this.later(.14 + i * .06, () => { if (!j.list.includes(o)) return; j.remove(o); this.snd.pick(i / 8); this.look.ring(o.x, o.y, .35); for (let k = 0; k < 9; k++) { const a = Math.random() * 6.28; this.spark(o.x, o.y, Math.cos(a) * 130, Math.sin(a) * 130, 1.4 + Math.random() * 3, HUES[o.hue || 0], .4); } })); this.on.win?.();
  }
  rainbow() { for (let i = 0; i < (this.calm ? 30 : 110); i++) this.later(Math.random() * .7, () => this.spark(this.L + Math.random() * (this.R - this.L), this.safe.t * .4 + Math.random() * 60, (Math.random() - .5) * 200, 160 + Math.random() * 380, 2.5 + Math.random() * 5, i % 3 ? HUES[i % HUES.length] : GOLDEN, 1.3)); }
  spark(x, y, vx, vy, r, col, life) { if (this.sparks.length < 420) this.sparks.push({ x, y, vx, vy, r, col, t: 0, life }); }
  buzz(p) { this.on.buzz?.(p); }
  queue = []; later(t, f) { this.queue.push({ t, f }); }
  touchSound(a, b, v) { if (this.t - this.quiet > .05) { this.quiet = this.t; this.snd.bump(Math.min(1, v / 700), Math.abs(a.v) / this.target); } }

  // ---- time
  update(dt) {
    this.t += dt; const j = this.j; if (this.time && !this.still && !this.done && !this.pause && this.lock <= 0 && this.t) { this.clock -= dt; if (this.clock <= 0) this.miss(null); } if (this.freeze > 0) { this.freeze -= dt; dt *= .12; } this.look.tick(dt); this.idle += dt; this.lock = Math.max(0, this.lock - dt); this.shake = Math.max(0, this.shake - dt * 20); this.flash = Math.max(0, (this.flash || 0) - dt * 1.8);
    for (const q of [...this.queue]) { q.t -= dt; if (q.t <= 0) { this.queue.splice(this.queue.indexOf(q), 1); q.f(); } }
    const f = this.finger, h = f?.b; if (h && h.held) { f.lift = Math.min(1, (f.lift || 0) + dt * 7); h.gx = Math.max(6, Math.min(this.W - 6, f.x + f.dx * (1 - f.lift))); h.gy = Math.max(this.safe.t * .8, f.y + lerp(f.dy, f.off, f.lift)); f.ate = Math.max(0, f.ate - dt); this.aim(f, h, dt); }
    for (const b of j.list) if (b.v === this.target && !b.full && !b.name && b.wait <= 0) { b.full = 1; b.fuse = .15; b.eye.to = 1; b.glow = 1; if (b.held) this.cancel(); } for (const b of [...j.list]) if (b.full) { b.fuse -= dt; b.glow = 1; if (b.fuse <= 0) this.burst(b); }
    if (this.mode === 'toy' && j.list.filter(b => !b.name).length < 5 && !this.finger && this.idle > .6) { this.idle = 0; const v = 1 + Math.floor(Math.random() * 9), b = this.bob(v, Math.floor(Math.random() * 5)); b.wait = 0; }
    if (this.mode === 'toy') for (const b of j.list) if (!b.name && !b.held) b.vx += (b.home || 1) * 900 * dt;
    this.gaze(); j.step(dt); for (const s of this.sparks) { s.t += dt; if (s.vx !== undefined) { s.x += s.vx * dt; s.y += s.vy * dt; const k = Math.exp(-dt * 3.4); s.vx *= k; s.vy = s.vy * k + 60 * dt; } } this.sparks = this.sparks.filter(s => s.t < s.life); for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < .95); this.trail = this.trail.filter(p => this.t - p.t < .16);
    const g = GROUNDS[this.ground]; for (const k of ['top', 'low', 'sun']) this.shade[k] = this.shade[k].map((x, i) => x + (g[k][i] - x) * Math.min(1, dt * 2.6));
  }
  // near a drop the big one reaches for it; slowing down over its middle it swallows it. Carried past in a hurry it does not, and too much is never swallowed by accident
  aim(f, h, dt) {
    const go = Math.hypot(h.x - (f.px ?? h.x), h.y - (f.py ?? h.y)) / Math.max(dt, .004); f.speed = lerp(f.speed || 0, go, .4); f.px = h.x; f.py = h.y;
    let best = null, bd = 0; for (const o of this.j.list) { if (o === h || o.full || o.name || o.bad || o.wait > 0) continue; const d = Math.hypot(o.x - h.x, o.y - h.y), v = (h.r * .40 + o.r * .86) - d; if (v > bd) { bd = v; best = o; } } if (f.aim !== best) { if (f.aim) { f.aim.eye.to = 0; f.aim.eye.at = null; } f.aim = best; if (best) this.snd.near(best.v / this.target); }
    if (!best) { h.eye.at = null; f.on = null; return; } best.eye.at = h; best.eye.to = .3; const dx = h.x - best.x, dy = h.y - best.y; this.j.stretch(best, dx, dy, 1.5); best.glow = Math.max(best.glow, .35); h.eye.at = best; if (f.on !== best) { f.on = best; f.over = 0; } if (Math.hypot(dx, dy) < best.r * .62) f.over += dt; else f.over = 0; if (f.ate <= 0 && f.over > (h.v + best.v > this.target ? .30 : f.speed > 420 ? .11 : .03)) this.join(h, best);
  }
  // whoever waits long enough will notice that the right ones look at each other
  gaze() { const l = this.j.list, f = this.finger; let good = null; if (this.mode === 'count' && this.idle > 8 && !this.done) { const v = l.map(b => b.v), m = sets(v, this.target)[0] || 0; good = l.filter((_, i) => m >> i & 1); } for (const b of l) { if (b.full || b.held || b === f?.aim) continue; if (f && !f.b) b.eye.at = f; else if (f?.b?.held) b.eye.at = Math.hypot(f.b.x - b.x, f.b.y - b.y) < 190 ? f.b : null; else if (b.eye.to < 1) b.eye.at = good?.includes(b) ? good[(good.indexOf(b) + 1) % good.length] : null; } }

  // ---- the picture
  put(b) {
    const L = this.look, r = b.r * b.grow, c = this.col(b), e = b.eye; L.put('drop', [b.x, b.y - b.h * 3, r * (1 + b.h * .05), b.seed, b.a, b.b, b.h, b.glow, ...c, Math.min(1, b.grow * 1.4), 1, 0, 1, 0, e.x, e.y, e.lid, e.mood, 0, 0, 0, 0]);
    const t = b.name || String(b.v), n = t.length, h = r * [1.1, 1.1, .94, .70, .55, .46][Math.min(5, n)]; L.text(t, b.x, b.y - b.h * 3 + r * .25, h, WHITE, Math.min(1, b.grow * 1.4), [b.a, b.b]);
    if (this.face && !b.bad && (b.parts.length > 1 || (b.name && /\d/.test(b.name)))) L.hat(this.face, b.x, b.y - b.h * 3, r, Math.min(1, b.grow * 1.4), [b.a, b.b]);   // what you have made wears what you have chosen
  }
  draw() {
    const L = this.look, t = this.t; L.shakeX = this.shake ? Math.sin(t * 90) * this.shake * .5 : 0; L.shakeY = this.shake ? Math.cos(t * 77) * this.shake * .5 : 0; L.begin(); L.ground({ ...this.shade, dark: [.55, .02, .10, Math.min(1, (this.flash || 0) * .75 + this.warn * (.35 + .20 * Math.sin(t * 9)))] }, t);
    for (const b of this.j.list) if (!b.held) this.put(b); L.flush(t);
    for (const s of this.sparks) { const u = s.t / s.life; if (s.flash) L.put('spark', [s.x, s.y, s.r * (.7 + u * .6), 1, 1, .93, .65, (1 - u) * .85, 1, 0, 0, 0]); else if (s.circle) L.put('spark', [s.x, s.y, s.r * (1 + (1 - (1 - u) ** 3) * 1.5), 1, 1, 1, 1, (1 - u) * .8, 2, 0, 0, .93 + u * .06]); else if (s.slash) L.put('spark', [s.x, s.y, s.r * .16 * (1 - u), 1, 1, 1, 1, 1 - u, 2, 8.5, s.a, 0]); else { const v = Math.hypot(s.vx, s.vy); L.put('spark', [s.x, s.y, s.r * (1 - u * u), 1, ...s.col, 1, 0, Math.min(.9, v / 420), Math.atan2(s.vy, s.vx), 0]); } }
    for (let i = 1; i < this.trail.length; i++) { const a = this.trail[i - 1], b = this.trail[i], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.min(24, Math.ceil(l / 2.5)); for (let k = 0; k < n; k++) { const q = k / n, u = 1 - (t - lerp(a.t, b.t, q)) / .16; if (u > 0) L.put('spark', [lerp(a.x, b.x, q), lerp(a.y, b.y, q), 3.4 * u, 1, 1, 1, 1, u * .8, 2, 0, 0, 0]); } }
    for (const w of this.words) { const u = w.t / .95; L.text(w.text, w.x, w.y - 30 - u * 46, 30 * w.big * Math.min(1, w.t * 9), [1, .86, .32], 1 - u * u, [0, 0], 1.6); } L.flush(t);
    const h = this.finger?.b; if (h?.held) { this.put(h); L.flush(t); }
  }
}
