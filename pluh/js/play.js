// The game on the water: fingers, joining, cutting, bursting. Two ways to play: a quiet pool with a riddle, and the rain.
import { Jelly } from './jelly.js';
import { colour, GOLDEN, GROUNDS } from './colour.js';
import { canCut, canJoin, drop, halves, hint, joined, solvable, SOAP, OIL } from './rules.js';

const lerp = (a, b, t) => a + (b - a) * t, WHITE = [1, 1, 1];
export class Play {
  constructor(look, snd, on) {
    this.look = look; this.snd = snd; this.on = on; this.j = new Jelly(); this.j.hit = (a, b, v) => this.touchSound(a, b, v); this.sparks = []; this.words = []; this.trail = []; this.ground = 0; this.shade = { ...GROUNDS[0] }; this.mode = ''; this.target = 10; this.finger = null; this.t = 0; this.shake = 0; this.calm = false; this.freeze = 0; this.opt = {}; this.idle = 0; this.last = 0; this.quiet = 0;
  }
  size(W, H, safe) { this.W = W; this.H = H; this.safe = safe; const j = this.j; j.W = W; j.H = H; const col = Math.min(W, 460); this.L = (W - col) / 2; this.R = this.L + col; j.box = { l: this.L, r: this.R, t: safe.t, b: H - safe.b }; j.center = { x: W / 2, y: (safe.t + H - safe.b) / 2 }; this.line = safe.t + (H - safe.t - safe.b) * .17; }

  // ---- three beginnings
  clear() { this.j.list.length = 0; this.trail.length = 0; this.finger = null; this.past = []; this.cuts = Infinity; this.combo = 0; this.comboT = 0; this.done = false; this.over = false; this.danger = 0; this.tens = 0; this.score = 0; this.steps = 0; this.idle = 0; this.stuck = false; this.words.length = 0; this.last = this.t; }
  pool(lv, ground = 0) {
    this.clear(); this.mode = 'pool'; this.level = lv; this.target = lv.t; this.opt = { kinds: lv.d.some(d => d.k !== 'w'), alone: !!lv.alone, unit: lv.unit || 1 }; this.cuts = lv.c; this.ground = ground; const j = this.j; j.gravity = 0; j.box.t = this.safe.t; j.box.l = this.L + 9; j.box.r = this.R - 9; j.least = this.opt.unit > 1 ? 1.5 : .6;
    const sum = lv.d.reduce((s, d) => s + Math.abs(d.v), 0), room = (this.R - this.L) * (this.H - this.safe.t - this.safe.b), n = lv.d.length; j.unit = Math.min(Math.sqrt(room * .30 / Math.PI / Math.max(sum, lv.t * .8)), 76 / Math.sqrt(lv.t) * (n < 4 ? 1.08 : 1));
    const c = j.center, R = lv.d.map(d => j.radius(d.v)); lv.d.forEach((d, i) => { const a = -Math.PI / 2 + (i + .5) / n * Math.PI * 2 + (n === 2 ? Math.PI / 2 - Math.PI / 2 : 0), q = n === 1 ? 0 : Math.max(76, R.reduce((s, r) => s + r, 0) / Math.PI * 1.12); const b = j.add(d, c.x + Math.cos(a) * Math.min(q, (this.R - this.L) / 2 - R[i] - 14), c.y + Math.sin(a) * q * 1.2); b.wait = .05 + i * .07; b.va = 3; });
  }
  rain(rnd = Math.random) {
    this.clear(); this.j.box.l = this.L; this.j.box.r = this.R; this.j.least = .6; this.mode = 'rain'; this.rnd = rnd; this.target = 10; this.opt = { unit: 1 }; this.ground = 6; const j = this.j; j.gravity = 1150; j.unit = 68 / Math.sqrt(10) * Math.min(1.06, Math.sqrt((this.H - this.safe.t) / 740)); j.box.t = -400; this.next = .2; this.age = 0; this.fed = 0; this.recent = [];
  }
  breath() { this.clear(); this.mode = 'breath'; this.opt = { kinds: true, unit: 1 }; this.target = 1e9; this.ground = 6; this.j.gravity = 0; const b = this.j.add(drop(10), this.j.center.x, this.j.center.y); b.name = ' '; b.sleep = true; this.size10 = .25; }
  toy(ground = 0) { this.clear(); this.j.least = .6; this.mode = 'toy'; this.opt = { unit: 1 }; this.target = 10; this.ground = ground; const j = this.j; j.gravity = 0; j.box.t = this.safe.t; j.unit = 17; [7, 3, 5, 2, 8, 4, 6].forEach((v, i) => { const a = i * 2.4, b = j.add(drop(v), j.center.x + Math.cos(a) * (50 + i * 16), j.center.y + 60 + Math.sin(a) * (60 + i * 22)); b.wait = i * .06; });
    const w = [...(this.title || 'Плюх').toUpperCase()], vs = [9, 8, 4, 7, 6, 5]; w.forEach((c, i) => { const b = j.add(drop(vs[i]), j.center.x, -60); b.name = c; b.fix = (this.R - this.L - 60) / w.length / 2 - 2; b.r = b.fix; b.pin = { x: j.center.x + (i - (w.length - 1) / 2) * ((this.R - this.L - 60) / w.length), y: this.titleY + Math.sin(i * 2.1) * 9 }; b.x = b.pin.x; b.wait = .05 + i * .08; }); }

  // ---- fingers. A touch on a drop carries it, a short touch cuts it, a stroke over the water cuts everything it crosses
  at(x, y) { let best = null, bd = 1e9; for (const b of this.j.list) { if (b.full || b.wait > 0 || b.sleep) continue; const d = Math.hypot(b.x - x, b.y - y) - Math.max(b.r, 27); if (d < 0 && d < bd) { bd = d; best = b; } } return best; }
  down(x, y, touch) {
    if (this.finger || this.over) return; this.idle = 0; const b = this.done ? null : this.at(x, y); this.finger = { x, y, sx: x, sy: y, t: this.t, b, moved: false, off: touch ? -30 : 0, path: 0 };
    if (!b) { this.look.ring(x, y, .55); this.snd.water(x / this.W); this.trail = [{ x, y, t: this.t }]; return; }
    if (b.ice) { this.snd.ice(); this.j.stretch(b, 1, 0, 5); this.buzz(12); return; }
    this.snd.pick(b.v / this.target); this.j.stretch(b, 0, 1, -7); b.eye.to = .15; this.buzz(6);
  }
  move(x, y) {
    const f = this.finger; if (!f) return; const ox = f.x, oy = f.y; f.x = x; f.y = y; this.idle = 0;
    if (!f.b) { f.path += Math.hypot(x - ox, y - oy); if (f.path > 34) { f.path = 0; this.look.ring(x, y, .28); } this.trail.push({ x, y, t: this.t }); if (!this.done) this.slice(ox, oy, x, y); return; }
    if (f.b.ice) return; if (!f.moved && Math.hypot(x - f.sx, y - f.sy) > 9) { f.moved = true; f.b.held = true; f.b.gx = f.b.x; f.b.gy = f.b.y; f.dx = f.b.x - f.sx; f.dy = f.b.y - f.sy; }
  }
  up() {
    const f = this.finger; if (!f) return; this.finger = null; const b = f.b; if (!b || b.ice || !this.j.list.includes(b)) { return; }
    b.held = false; b.eye.to = 0; if (!f.moved) { if (this.t - f.t < .4) this.cut(b, 1, 0); return; }
    if (f.aim) { if (!b.name && !f.aim.name && canJoin(b, f.aim)) this.join(b, f.aim); else this.refuse(b, f.aim); return; } b.vx *= .55; b.vy *= .55; this.snd.drop(b.v / this.target); this.look.ring(b.x, b.y, .4);
  }
  cancel() { const f = this.finger; this.finger = null; if (f?.b) { f.b.held = false; f.b.eye.to = 0; } }

  slice(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); if (l < 1) return;
    for (const b of [...this.j.list]) { if (b.safe > 0 || b.full || b.wait > 0) continue; const t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / l / l)), px = ax + dx * t - b.x, py = ay + dy * t - b.y; if (Math.hypot(px, py) < b.r * .5) { b.safe = .5; if (b.ice) { this.snd.ice(); continue; } this.cut(b, -dy / l, dx / l); } }
  }

  // ---- what drops can do
  keep() { if (this.mode === 'pool') this.past.push({ cuts: this.cuts, list: this.j.list.map(b => ({ v: b.v, k: b.k, ice: b.ice, x: b.x, y: b.y })) }); this.steps++; }
  cut(b, nx, ny) {
    if (b.name) { this.j.stretch(b, nx, ny, 12); this.snd.join(.2, .3, .5); b.eye.to = 1; this.later(.6, () => { b.eye.to = 0; }); return; }
    if (!canCut(b)) { this.snd.no(); this.j.stretch(b, 1, 0, 6); b.eye.to = -.6; this.later(.4, () => { b.eye.to = 0; }); return; }
    if (this.opt.unit > 1 && Math.abs(b.v) % 2) { this.snd.no(); this.j.stretch(b, 1, 0, 6); return; }
    if (this.cuts <= 0) { this.snd.no(); this.j.stretch(b, 1, 0, 8); this.on.nocut?.(); this.buzz(20); return; }
    this.keep(); this.cuts--; const R = b.r, [p, q] = halves(b), j = this.j; j.remove(b); const twenty = p.v === this.target;
    [[p, -1], [q, 1]].forEach(([d, s], i) => { const r = j.radius(d.v), c = j.add(d, b.x + nx * s * R * .43, b.y + ny * s * R * .43); c.r = R * .72; c.grow = 1; c.cut = { x: -nx * s, y: -ny * s, R: R / r, t: 1 }; c.vx = b.vx * .4 + nx * s * 190; c.vy = b.vy * .4 + ny * s * 190; c.safe = .42; j.stretch(c, nx, ny, 5); c.eye.to = twenty ? 1 : -.5; if (!twenty) this.later(.45, () => { if (c.eye.to === -.5) c.eye.to = 0; }); c.hold = twenty ? .20 + i * .13 : 0; c.twin = twenty; });
    const col = this.col(b); for (let i = 0; i < 12; i++) { const s = (i / 11 - .5) * 2, w = 60 + Math.random() * 130, side = i % 2 ? 1 : -1; this.spark(b.x - ny * s * R, b.y + nx * s * R, nx * side * w, ny * side * w, 1.4 + Math.random() * 2.6, col, .5); }
    this.sparks.push({ slash: 1, x: b.x, y: b.y, a: Math.atan2(nx, -ny), r: R * 1.5, t: 0, life: .22 }); this.snd.cut(p.v / this.target, q.v / this.target); this.buzz(14); this.after({ cut: b.v });
  }
  join(a, b) {
    this.keep(); const j = this.j, d = joined(a, b), dx = a.x - b.x, dy = a.y - b.y, ma = a.r * a.r, mb = b.r * b.r, m = ma + mb; const wait = this.t - this.last; j.remove(a); j.remove(b);
    const c = j.add(d, (b.x * mb + a.x * ma * .5) / (mb + ma * .5), (b.y * mb + a.y * ma * .5) / (mb + ma * .5)); c.r = Math.max(a.r, b.r) * 1.02; c.grow = 1; c.vx = (b.vx * mb + a.vx * .25 * ma) / m; c.vy = (b.vy * mb + a.vy * .25 * ma) / m; c.a = 0; j.stretch(c, dx, dy, 13); c.glow = .8; c.eye.blink = 1; this.look.ring(c.x, c.y, .5); this.snd.join(a.v / this.target, b.v / this.target, d.v / this.target); this.buzz(16);
    for (let i = 0; i < 6; i++) { const an = Math.random() * 6.28; this.spark(c.x + Math.cos(an) * c.r, c.y + Math.sin(an) * c.r, Math.cos(an) * 90, Math.sin(an) * 90, 1.5 + Math.random() * 1.6, this.col(c), .4); }
    this.after({ a: a.v, b: b.v, sum: d.v, wait });
  }
  refuse(a, b) { const dx = a.x - b.x, dy = a.y - b.y, l = Math.hypot(dx, dy) || 1; a.vx = dx / l * 420; a.vy = dy / l * 420; b.vx = -dx / l * 160; b.vy = -dy / l * 160; this.snd.no(); this.j.stretch(b, dx, dy, -9); this.buzz(20); this.on.refuse?.(a, b); }
  col(b) { if (b.sleep) return [.16, .62, .86]; if (b.full && !this.opt.kinds) return [1, .66, .08]; return colour(b, this.target, this.opt); }
  after(what) { this.last = this.t; this.on.move?.(what); if (this.mode === 'pool') this.later(.02, () => this.think()); }
  state() { return this.j.list.filter(b => !b.full && b.v !== this.target && b.v !== 0).map(b => drop(b.v, b.k, b.ice)); }
  think() { const s = this.j.list.filter(b => !b.full).map(b => drop(b.v, b.k, b.ice)); if (!s.length || this.done) return; const was = this.stuck; let list = s, melt = this.j.list.filter(b => b.v === this.target || b.full).length; list = list.filter(d => d.v !== this.target && d.v !== 0).map(d => d.ice ? drop(d.v, d.k, Math.max(0, d.ice - melt)) : d); this.stuck = list.length > 0 && solvable(list, this.cuts, this.target, new Map(), 20000) === false; if (this.stuck !== was) this.on.stuck?.(this.stuck); }
  undo() { if (this.done || !this.past.length) return false; this.cancel(); const p = this.past.pop(); this.cuts = p.cuts; this.j.list.length = 0; this.queue.length = 0; for (const d of p.list) { const b = this.j.add(d, d.x, d.y); b.grow = .8; b.r = this.j.radius(d.v) * .9; this.j.stretch(b, 1, 0, 3); } this.snd.undo(); this.think(); this.on.move?.({}); return true; }
  // the machine shows the next good step
  hint() { const s = this.j.list, h = hint(s.map(b => drop(b.v, b.k, b.ice)), this.cuts, this.target); if (!h) return null; return h.join ? { join: [s[h.join[0]], s[h.join[1]]] } : { cut: s[h.cut] }; }

  burst(b) {
    const j = this.j, ten = b.v === this.target; j.remove(b); const col = this.col({ ...b, v: b.from || b.v });
    if (!ten) { this.snd.poof(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; this.spark(b.x, b.y, Math.cos(a) * 120, Math.sin(a) * 120, 1.5, WHITE, .4); } this.look.ring(b.x, b.y, .6); this.check(); return; }
    this.tens++; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 2.4; const k = Math.min(this.combo, 12), n = this.calm ? 16 : 34; if (this.mode === 'rain') { const add = 10 * this.combo * (b.twin ? 2 : 1); this.score += add; this.words.push({ x: b.x, y: b.y, t: 0, text: '+' + add, big: Math.min(1.5, .9 + this.combo * .08) }); }
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 90 + Math.random() * 330, g = i % 3 === 0; this.spark(b.x + Math.cos(a) * b.r * .6, b.y + Math.sin(a) * b.r * .6, Math.cos(a) * s, Math.sin(a) * s, 1.6 + Math.random() ** 2 * 7, g ? WHITE : i % 3 === 1 ? GOLDEN : this.opt.kinds ? col : GOLDEN, .5 + Math.random() * .5); }
    this.sparks.push({ flash: 1, x: b.x, y: b.y, r: b.r * 2.6, t: 0, life: .32 }, { circle: 1, x: b.x, y: b.y, r: b.r, t: 0, life: .5 }); this.look.ring(b.x, b.y, 1.15); j.kick(b.x, b.y, this.mode === 'rain' ? 260 : 210, 170); for (const o of j.list) { if (o.ice) { o.ice--; if (!o.ice) { this.snd.melt(); o.glow = 1; for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; this.spark(o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r, Math.cos(a) * 80, Math.sin(a) * 80, 2, [.85, .95, 1], .5); } } else this.j.stretch(o, 1, 0, 6); } o.eye.at = { x: b.x, y: b.y }; o.eye.to = 1; this.later(.7, () => { o.eye.at = null; o.eye.to = 0; }); }
    this.snd.burst(k); this.buzz(this.combo > 1 ? [18, 30, 26] : 24); if (!this.calm) { this.shake = Math.min(7, 2.5 + k); this.freeze = .045; } this.on.burst?.(this.combo, this.tens); this.check();
  }
  check() { if (this.mode === 'pool' && !this.j.list.length && !this.done) { this.done = true; this.on.win?.({ steps: this.steps }); } else if (this.mode === 'pool') this.think(); }
  spark(x, y, vx, vy, r, col, life) { if (this.sparks.length < 420) this.sparks.push({ x, y, vx, vy, r, col, t: 0, life }); }
  buzz(p) { this.on.buzz?.(p); }
  queue = []; later(t, f) { this.queue.push({ t, f }); }
  touchSound(a, b, v) { if (this.t - this.quiet > .05) { this.quiet = this.t; this.snd.bump(Math.min(1, v / 700), Math.abs(a.v) / this.target); } }

  // ---- time
  update(dt) {
    this.t += dt; if (this.freeze > 0) { this.freeze -= dt; dt *= .12; } const j = this.j; this.look.tick(dt); this.idle += dt; this.shake = Math.max(0, this.shake - dt * 26); if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    for (const q of [...this.queue]) { q.t -= dt; if (q.t <= 0) { this.queue.splice(this.queue.indexOf(q), 1); q.f(); } }
    const f = this.finger, h = f?.b; if (h && h.held) { f.lift = Math.min(1, (f.lift || 0) + dt * 7); h.gx = Math.max(6, Math.min(this.W - 6, f.x + f.dx * (1 - f.lift))); h.gy = Math.max(this.safe.t, f.y + lerp(f.dy, f.off, f.lift)); this.aim(f, h); }
    for (const b of j.list) { if (b.wait > 0) continue; if ((b.v === this.target || b.v === 0) && !b.ice && !b.full) { b.full = 1; b.fuse = b.hold || .17; b.eye.to = 1; b.glow = 1; if (b.held) this.cancel(); } }
    for (const b of [...j.list]) if (b.full) { b.fuse -= dt; b.glow = 1; if (b.fuse <= 0) this.burst(b); }
    if (this.mode === 'rain') this.pour(dt); if (this.mode === 'toy' && j.list.length < 6 && !this.finger && this.idle > .6) { this.idle = 0; const v = 1 + Math.floor(Math.random() * 9); const b = j.add(drop(v), this.L + 60 + Math.random() * (this.R - this.L - 120), this.H + 60); b.vy = -500; }
    this.gaze(); j.step(dt);
    for (const s of this.sparks) { s.t += dt; if (s.vx !== undefined) { s.x += s.vx * dt; s.y += s.vy * dt; const k = Math.exp(-dt * 3.4); s.vx *= k; s.vy = s.vy * k + (this.mode === 'rain' ? 500 : 60) * dt; } } this.sparks = this.sparks.filter(s => s.t < s.life); for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < .95); this.trail = this.trail.filter(p => this.t - p.t < .16);
    const g = GROUNDS[this.ground]; for (const k of ['top', 'low', 'sun']) this.shade[k] = this.shade[k].map((x, i) => x + (g[k][i] - x) * Math.min(1, dt * 2.6));
  }
  aim(f, h) { let best = null, bd = 0; for (const o of this.j.list) { if (o === h || o.full || o.wait > 0) continue; const d = Math.hypot(o.x - h.x, o.y - h.y), v = (h.r * .62 + o.r * .82) - d; if (v > bd) { bd = v; best = o; } } if (f.aim !== best) { if (f.aim) { f.aim.eye.to = 0; f.aim.eye.at = null; } f.aim = best; if (best && !best.ice) this.snd.near(best.v / this.target); } if (best) { const ok = canJoin(h, best); best.eye.at = h; best.eye.to = ok ? .3 : -.9; const dx = h.x - best.x, dy = h.y - best.y; this.j.stretch(best, dx, dy, ok ? 1.5 : -1.5); best.glow = Math.max(best.glow, ok ? .35 : 0); h.eye.at = best; } else h.eye.at = null; }
  // a lonely drop looks for its friend: a quiet hint for whoever waits
  gaze() { const l = this.j.list, f = this.finger; for (const b of l) { if (b.full || b.held || b === f?.aim) continue; if (f && !f.b) b.eye.at = f; else if (f?.b?.held) b.eye.at = Math.hypot(f.b.x - b.x, f.b.y - b.y) < 190 ? f.b : null; else if (b.eye.to < 1) { const pal = this.idle > 2.6 && !this.opt.alone && l.find(o => o !== b && !o.ice && !b.ice && canJoin(o, b) && o.v + b.v === this.target); b.eye.at = pal || null; } } }

  // ---- the rain
  pour(dt) {
    if (this.over) return; const j = this.j; this.age += dt; this.next -= dt; const calm = this.fed < 7; if (this.next <= 0) { this.next = calm ? .16 : Math.max(.32, 2.0 * Math.exp(-this.age / 105)) * (j.list.length < 5 ? .5 : 1); this.fed++; const has = j.list.filter(b => !b.full && b.v < 10); let v = 1 + Math.floor(this.rnd() * 9); if (has.length && this.rnd() < .45) v = 10 - has[Math.floor(this.rnd() * has.length)].v; if (this.tens > 14 && this.rnd() < .16) v = 11 + Math.floor(this.rnd() * 5); if (v === this.recent[0] && v === this.recent[1]) v = 1 + (v + 3) % 9; this.recent = [v, this.recent[0]]; const r = j.radius(v), b = j.add(drop(v), this.L + r + this.rnd() * (this.R - this.L - r * 2), -r - 10); b.vy = 260; b.grow = 1; }
    let high = false; for (const b of j.list) if (!b.held && !b.full && b.age > 1.3 && b.y - b.r < this.line) high = true; this.danger = Math.max(0, Math.min(1, this.danger + (high ? dt / 3.4 : -dt / 1.1))); if (this.danger >= 1) { this.over = true; this.cancel(); for (const b of j.list) { b.eye.to = -1; } this.on.over?.({ score: this.score, tens: this.tens }); }
  }

  // ---- the picture
  label(v) { const u = this.opt.unit; if (u > 1) { const s = v < 0 ? '−' : '', a = Math.abs(v); let g = u, x = a; while (x % 2 === 0 && g % 2 === 0) { x /= 2; g /= 2; } return s + (g === 1 ? x : x + '/' + g); } return String(v).replace('-', '−'); }
  put(b) {
    const L = this.look, r = b.r * b.grow, c = this.col(b), e = b.eye, g = b.glow + (b.v % this.target === 0 && b.v > this.target ? .16 + .12 * Math.sin(this.t * 7) : 0), k = b.cut; L.put('drop', [b.x, b.y - b.h * 3, r * (1 + b.h * .05), b.seed, b.a, b.b, b.h, g, ...c, Math.min(1, b.grow * 1.4), k ? k.x : 1, k ? k.y : 0, k ? k.R : 1, k ? Math.min(1, k.t * 1.25) : 0, e.x, e.y, e.lid, e.mood, b.frost * (b.ice > 1 ? 1.35 : 1), b.k === SOAP ? 1 : 0, b.k === OIL ? 1 : 0, b.v < 0 ? 1 : 0]);
    const t = b.name || this.label(b.v), n = t.length; if (t === ' ') return; const frac = t.includes('/'), h = r * (frac ? 1.32 : n === 1 ? 1.1 : n === 2 ? .94 : .70); L.text(t, b.x, b.y - b.h * 3 + r * (frac ? .30 : .25), h, WHITE, Math.min(1, b.grow * 1.4), [b.a, b.b]); if (b.ice > 1) L.text(String(b.ice), b.x + r * .52, b.y - r * .30, r * .50, [.05, .22, .50], 1, [0, 0], 0);
  }
  draw() {
    const L = this.look, t = this.t; L.shakeX = this.shake ? Math.sin(t * 90) * this.shake * .5 : 0; L.shakeY = this.shake ? Math.cos(t * 77) * this.shake * .5 : 0; L.begin(); L.ground({ ...this.shade, dark: [.55, .02, .10, this.danger * (.75 + .25 * Math.sin(t * 12))] }, t);
    if (this.mode === 'rain') { const n = 26, w = this.R - this.L; if (this.L > 0) for (let i = 0; i < 60; i++) for (const x of [this.L, this.R]) L.put('spark', [x, this.line + i * (this.H - this.line) / 60, 2, 1, 1, 1, 1, .4, 2, 0, 0, 0]); for (let i = 0; i < n; i++) L.put('spark', [this.L + (i + .5) / n * w, this.line + Math.sin(i * .7 + t * 2) * 2, 2.2 + this.danger * 1.6, 1, 1, 1 - this.danger * .6, 1 - this.danger * .7, .55 + this.danger * .4, 2, 0, 0, 0]); L.flush(t); }
    for (const b of this.j.list) if (!b.held) this.put(b); L.flush(t);
    for (const s of this.sparks) { const u = s.t / s.life; if (s.flash) L.put('spark', [s.x, s.y, s.r * (.7 + u * .6), 1, 1, .93, .65, (1 - u) * .85, 1, 0, 0, 0]); else if (s.circle) L.put('spark', [s.x, s.y, s.r * (1 + (1 - (1 - u) ** 3) * 1.5), 1, 1, 1, 1, (1 - u) * .8, 2, 0, 0, .93 + u * .06]); else if (s.slash) L.put('spark', [s.x, s.y, s.r * .16 * (1 - u), 1, 1, 1, 1, 1 - u, 2, 8.5, s.a, 0]); else { const v = Math.hypot(s.vx, s.vy); L.put('spark', [s.x, s.y, s.r * (1 - u * u), 1, ...s.col, 1, 0, Math.min(.9, v / 420), Math.atan2(s.vy, s.vx), 0]); } }
    for (let i = 1; i < this.trail.length; i++) { const a = this.trail[i - 1], b = this.trail[i], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.min(24, Math.ceil(l / 2.5)); for (let k = 0; k < n; k++) { const q = k / n, u = 1 - (t - lerp(a.t, b.t, q)) / .16; if (u > 0) L.put('spark', [lerp(a.x, b.x, q), lerp(a.y, b.y, q), 3.4 * u, 1, 1, 1, 1, u * .8, 2, 0, 0, 0]); } }
    for (const w of this.words) { const u = w.t / .95; L.text(w.text, w.x, w.y - 30 - u * 46, 30 * w.big * Math.min(1, w.t * 9), [1, .86, .32], 1 - u * u, [0, 0], 1.6); } L.flush(t);
    const h = this.finger?.b; if (h?.held) { this.put(h); L.flush(t); }
  }
}
