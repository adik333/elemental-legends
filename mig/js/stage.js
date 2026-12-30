// One level on the screen: runs the world step by step, paints it, remembers it so that it can be wound back.
import { DT, COLS, init, step, drift, boxOf, gone, tileAt, iceLeft, fireOn, heartX, heartY } from './sim.js';
import { MODE, Sheet } from './gl.js';
import { PAL, common, things, terrain, backdrop, hex, INK, spriteId } from './art.js';

const { obj, world, dial, glow, dark, lens, flat } = MODE, PI = Math.PI;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const C = { white: [1, 1, 1], ink: hex(INK), spark: hex('#ffcf3a'), fire: hex('#ff7a2e'), smoke: hex('#8a819c'), ice: hex('#bff0ff'), dust: hex('#f2e6d2'), violet: hex('#9a6bf0'), red: hex('#ff5a4d') };

export class Stage {
  constructor(p, sound) { this.p = p; this.snd = sound; this.fx = []; this.sheet = new Sheet(100, 2048); this.on = {}; this.eyes = { t: 0, blink: 2 }; this.flow = 0; }

  load(L, ch, o = {}) {
    this.L = L; this.ch = ch; this.P = PAL[ch]; this.opt = o; this.endless = L.endless;
    this.w = this.prev = init(L); this.acc = 0; this.hist = [this.w]; this.state = 'play'; this.st = 0; this.fx.length = 0; this.light = null; this.r = 0; this.lx = 5; this.ly = 8; this.flow = 0;
    this.life = L.ents.map(() => 0); this.gl0 = 0; this.sq = 0; this.sqv = 0; this.foot = 0; this.rewinds = 0; this.wave = 0; this.wash = 0; this.shake = 0; this.used = 0; this.hang = L.ents.map((e, i) => this.inAir(i)); this.hint = null; this.moved = 0;
    this.count = 0; this.show = null; this.scarf = Array.from({ length: 7 }, (_, i) => ({ x: L.start.x - i * .08, y: L.start.y + .1, px: L.start.x - i * .08, py: L.start.y + .1 }));
    if (this.W) this.layout(this.W, this.H, this.dpr, this.top, this.bottom);
  }
  inAir(i) { const L = this.L, e = L.ents[i], s = this.w.o[i]; if (e.k !== 'rock' && e.k !== 'bomb') return false; const y = s.y + e.h / 2 + .12; for (const x of [s.x - e.w * .4, s.x, s.x + e.w * .4]) if (tileAt(L, this.w, Math.floor(x), Math.floor(y)) === 1) return false; return !L.ents.some((q, j) => { const b = j !== i && boxOf(q, this.w.o[j]); return b && b.l < s.x + .3 && b.r > s.x - .3 && Math.abs(b.t - y) < .3; }); }

  // ---- place on the screen
  layout(W, H, dpr, top, bottom) {
    this.W = W; this.H = H; this.dpr = dpr; this.top = top; this.bottom = bottom; if (!this.L) return;
    const rows = 16, s = Math.min(W / COLS, (H - top - bottom) / rows); this.s = s;
    this.cx = -(W / s - COLS) / 2; const free = (H - top - bottom) / s - rows; this.cy = -top / s - free * .5; if (this.endless) this.look(1); else this.camY = 0; this.repaint();
  }
  repaint() {
    const L = this.L; if (!L || !this.W) return;
    const px = Math.min(118, Math.max(48, this.s * this.dpr)), sh = this.sheet, key = px + '|' + this.ch;
    if (sh.px !== px) { sh.px = px; }
    sh.reset(); common(sh); things(sh, this.P, this.endless ? this.opt.kinds : L.ents); this.sheetTex = this.p.texture(sh.cv, this.sheetTex);
    const vw = this.W / this.s, vh = this.H / this.s; this.l = Math.min(0, Math.floor(this.cx)); this.rr = Math.max(COLS, Math.ceil(this.cx + vw)); this.t = Math.min(0, Math.floor(this.cy)); this.b = Math.ceil(this.cy + vh);
    if (!this.endless) {
      const at = (x, y) => { x = clamp(x, 0, COLS - 1); y = clamp(y, 0, L.rows - 1); const c = L.solid[y * COLS + x]; return c === 4 ? 0 : c; }; this.at = at;
      const cv = terrain(px, at, this.l, this.t, this.rr, this.b, this.ch, L.def.seed || this.opt.seed || 1); this.landTex = this.p.texture(cv, this.landTex);
      this.pits = []; for (let y = 0; y < L.rows; y++) for (let x = 0; x < COLS; x++) if (at(x, y) === 3 && at(x - 1, y) !== 3 | x === 0) { let n = 1; while (x + n < COLS && at(x + n, y) === 3) n++; this.pits.push({ x: x === 0 ? this.l : x, n: x + n >= COLS ? this.rr - x - (x === 0 ? this.l : 0) : n + (x === 0 ? -this.l : 0), y, top: y === 0 || at(x, y - 1) !== 3, down: y === L.rows - 1 }); }
    }
    else { // a floor to start from, and walls on wide screens
      const side = x => x < 0 || x >= COLS; this.b0 = Math.ceil(vh) - 6; this.landTex = this.p.texture(terrain(px, (x, y) => side(x) || y >= 0 ? 1 : 0, this.l, -2, this.rr, this.b0, this.ch, 3), this.landTex);
      if (this.l < 0) this.wallTex = this.p.texture(terrain(px, x => side(x) ? 1 : 0, this.l, 0, this.rr, 10, this.ch, 4), this.wallTex, true);
    }
    const bk = clamp(px * .5, 30, 60) * (vw > 16 ? .8 : 1); this.bh = this.endless ? 2.2 : 1; this.backTex = this.p.texture(backdrop(bk, vw, vh * this.bh, this.ch, this.opt.seed || 1), this.backTex);
    const p = this.p; p.paper = hex(this.P.paper); p.ink = hex(this.P.ink);
    // the pencil world does not move, so it is drawn once
    const u = this.s * this.dpr, bw = vw, bh = vh * this.bh, k = Math.min(1, 4096 / (bh * u)); this.backSk = p.bake(bw * u * k, bh * u * k, { x: 0, y: 0, s: u * k }, this.backSk, () => { p.use(this.backTex); p.quad([0, 0, 1, 1], bw / 2, bh / 2, bw, bh, 0, 0, 1, 1, 1, 1, world); });
    if (!this.endless) { const w = this.rr - this.l, h = this.b - this.t, q = Math.min(1, 4096 / Math.max(w * u, h * u)); this.landSk = p.bake(w * u * q, h * u * q, { x: this.l, y: this.t, s: u * q }, this.landSk, () => { p.use(this.landTex); p.quad([0, 0, 1, 1], this.l + w / 2, this.t + h / 2, w, h, 0, .7, 1, 1, 1, 1, world); }); }
  }

  // ---- the finger. x, y in pixels of the page
  toWorld(x, y) { return { x: clamp(x / this.s + this.cx, 0, COLS), y: y / this.s + this.cy + this.camY }; }
  touch(x, y) { if (this.state !== 'play' && this.state !== 'hint') return; if (this.state === 'hint') { this.on.hintEnd?.(true); return; } this.show = null; if (!this.light) { this.burst = 1; const q = this.toWorld(x, y); this.lx = q.x; this.ly = q.y; this.snd?.wake(); this.splash(q.x, q.y); } this.light = this.toWorld(x, y); this.moved = 1; }
  release() { if (this.light) { this.light = null; this.snd?.sleep(); } }

  rewind(on) {
    if (on && (this.state === 'play' || this.state === 'dead') && this.hist.length > 1) { this.release(); this.state = 'rewind'; this.auto = 0; this.speed = 1; this.rewinds++; this.snd?.rewind(1); }
    else if (!on && this.state === 'rewind' && !this.auto) this.resume();
  }
  resume() { this.state = 'play'; this.acc = 0; this.prev = this.w; this.snd?.rewind(0); }
  playHint(path) { this.reset(); this.hint = decode(path); this.hi = 0; this.state = 'hint'; this.snd?.wake(); }
  stopHint() { this.hint = null; this.light = null; this.snd?.sleep(); this.reset(); }
  reset() { this.w = this.prev = init(this.L); this.hist = [this.w]; this.state = 'play'; this.light = null; this.wave = 0; this.fx.length = 0; this.used = 0; this.rewinds = 0; this.acc = 0; for (const s of this.scarf) { s.x = s.px = this.w.h.x; s.y = s.py = this.w.h.y; } }

  update(dt) {
    dt = Math.min(dt, .05); this.st += dt; const p = this.p;
    if (this.state === 'rewind') {
      this.speed = Math.min(this.auto ? 5 : 7, this.speed + dt * 5); let k = this.speed * dt * 60 / 2; this.acc += k;
      while (this.acc >= 1 && this.hist.length > 1) { this.acc--; this.hist.pop(); if (this.auto) this.auto--; if (this.auto === 1) break; }
      this.prev = this.w; this.w = this.hist[this.hist.length - 1]; this.prev = this.w;
      if (this.auto === 1 || (this.auto && this.hist.length <= 1)) { this.auto = 0; this.resume(); } else if (this.hist.length <= 1 && !this.auto) this.speed = 0;
    } else if (this.state === 'dead') {
      if (this.st > .55) { if (this.opt.onDead) { this.state = 'over'; this.opt.onDead(); } else { this.state = 'rewind'; this.auto = Math.min(this.hist.length, 40); this.speed = 1.5; this.rewinds++; this.acc = 0; this.snd?.rewind(1); } }
    } else if (this.state === 'play' || this.state === 'hint' || this.state === 'won') {
      this.acc = Math.min(this.acc + dt, .1);
      while (this.acc >= DT) { this.acc -= DT; this.tick(); if (this.state === 'dead') break; }
    }
    // the look of things
    const want = this.light || this.state === 'won' || this.state === 'dead' ? 1 : 0; this.flow += clamp(want - this.flow, -dt * 5, dt * 9);
    if (this.light) { const k = 1 - Math.exp(-dt * 38); this.lx = lerp(this.lx, this.light.x, k); this.ly = lerp(this.ly, this.light.y, k); }
    if (this.show && !this.light) { const k = this.r ? 1 - Math.exp(-dt * 20) : 1; this.lx = lerp(this.lx, this.show.x, k); this.ly = lerp(this.ly, this.show.y, k); }
    const R = this.L.R; this.r += this.light || this.show ? (R - this.r) * (1 - Math.exp(-dt * 16)) : -this.r * (1 - Math.exp(-dt * 11)); if (this.r < .02) this.r = 0;
    if (this.state === 'won') this.wave = Math.min(40, this.wave + dt * (4 + this.wave * 2.2));
    const lit = this.w.lit; for (let i = 0; i < this.life.length; i++) { let on = this.light && lit.includes(i); if (this.wave) { const s = this.w.o[i]; on = Math.hypot(s.x - this.L.exit.x, s.y - this.L.exit.y) < this.wave; } this.life[i] = clamp(this.life[i] + (on ? dt * 7 : -dt * 4.5), 0, 1); }
    this.wash += clamp((this.state === 'rewind' ? 1 : 0) - this.wash, -dt * 6, dt * 8); p.rev += clamp((this.w.rev ? 1 : 0) - p.rev, -dt * 4, dt * 4); p.wash = this.wash;
    this.sqv += (-this.sq * 260 - this.sqv * 16) * dt * this.flow; this.sq += this.sqv * dt; this.shake = Math.max(0, this.shake - dt * 2.4);
    this.eyes.blink -= dt; if (this.eyes.blink < -.13) this.eyes.blink = 1.4 + Math.random() * 3; this.eyes.idle = this.light ? 0 : (this.eyes.idle || 0) + dt;
    this.moveFx(dt * (this.state === 'rewind' ? 0 : Math.max(this.flow, 0)), dt); this.moveScarf(dt * this.flow);
    if (this.endless) { this.opt.live?.(this, dt); this.follow(dt); }
    p.time += dt;
  }
  tick() {
    let L = this.L, light = this.light;
    if (this.state === 'won') { if (this.wave > 2) { this.prev = this.w; this.w = drift(L, this.w); this.events(this.w.ev, true); } return; }
    if (this.state === 'hint') { const q = this.hint; if (this.hi >= q.length) { this.on.hintEnd?.(false); return; } light = this.light = { x: q[this.hi], y: q[this.hi + 1] }; if (this.hi === 0) { this.lx = light.x; this.ly = light.y; } this.hi += 2; }
    this.opt.before?.(this); const w = step(L, this.w, light); if (w === this.w) { this.prev = w; return; }
    this.prev = this.w; this.w = w; if (light) { this.used++; const dx = w.h.x - this.prev.h.x; this.foot += Math.abs(dx) * 5.5; if (w.h.g && Math.floor(this.foot / PI) !== Math.floor((this.foot - Math.abs(dx) * 5.5) / PI)) { this.snd?.step(); if (Math.random() < .5) this.add({ s: 'puff', x: w.h.x, y: w.h.y + .38, vx: -w.h.vx * .1, vy: -.3, ttl: .35, a: .5, c: C.dust, z: .3, g: 0 }); } }
    this.events(w.ev); if (!this.endless && w.n % 2 === 0 && light) this.hist.push(w);
    if (w.dead && this.state === 'hint') { this.on.hintEnd?.(false); return; }
    if (w.dead) { this.state = 'dead'; this.st = 0; this.light = null; this.snd?.sleep(); }
    if (w.win) { if (this.state === 'hint') return; this.state = 'won'; this.st = 0; this.wave = .3; this.light = null; this.on.win?.({ sparks: w.sp, time: this.used / 60, clean: this.rewinds === 0 }); }
  }

  events(ev, quiet) {
    const S = this.snd;
    for (const [t, x, y, a, b] of ev) {
      if (this.endless && Math.abs(y - this.camY - 8) > 12) continue;
      if (t === 'jump') { this.sqv = -7; S?.jump(); this.puffs(x, y, 3, .8); }
      else if (t === 'land') { this.sqv = clamp(a * .8, 3, 9); S?.land(a); this.puffs(x, y, a > 8 ? 6 : 3, 1); }
      else if (t === 'thud') { S?.thud(a, quiet); this.shake = Math.max(this.shake, a * .02); this.puffs(x, y, 8, 2.2); this.on.buzz?.(18); }
      else if (t === 'break' || t === 'mend') { S?.crack(); this.shake = .4; const c = hex(this.P.wall2); for (let i = 0; i < 9; i++) this.add({ s: 'chip', x: x + (Math.random() - .5) * .8, y: y + (Math.random() - .5) * .8, vx: (Math.random() - .5) * 5, vy: -Math.random() * 5, ttl: 1.1, z: .5 + Math.random() * .7, vr: 9, c }); this.on.buzz?.(25); }
      else if (t === 'melt') { S?.ice(); for (let i = 0; i < 8; i++) this.add({ s: 'drop', x: x + (Math.random() - .5) * .8, y: y + .3, vx: (Math.random() - .5) * 3, vy: -1 - Math.random() * 2, ttl: .8, z: 1, c: C.ice }); }
      else if (t === 'stick') { S?.stick(); this.shake = .18; this.puffs(x, y, 4, 1.4); }
      else if (t === 'flame') S?.flame();
      else if (t === 'boom') { S?.boom(); this.shake = 1; this.on.buzz?.(60); this.add({ s: 'soft', x, y, ttl: .35, z: a * 3, z2: a * 4, c: [1, .85, .5], m: glow, k: 0, g: 0 }); for (let i = 0; i < 26; i++) { const q = Math.random() * 6.3, v = 2 + Math.random() * 7; this.add({ s: i % 2 ? 'puff' : 'splat' + (i >> 1) % 4, x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, ttl: .5 + Math.random() * .5, z: .6 + Math.random(), c: i % 2 ? C.smoke : C.fire, g: 2, drag: 4 }); } }
      else if (t === 'poof') { S?.poof(); for (let i = 0; i < 14; i++) { const q = i / 14 * 6.3; this.add({ s: 'puff', x, y, vx: Math.cos(q) * 2.4, vy: Math.sin(q) * 2.4 - 1, ttl: .6, z: .8, c: [.23, .18, .36], g: -1, drag: 3 }); } }
      else if (t === 'spark') { const n = this.count = (this.count || 0) + 1; S?.spark(this.endless ? n % 8 : [...Array(8).keys()].filter(i => (this.w.sp >> i) & 1).length - 1); this.on.spark?.(this.w.sp); this.on.buzz?.(12); this.add({ s: 'ring', x, y, ttl: .4, z: .5, z2: 2.6, c: C.spark, m: glow, k: 0, g: 0 }); for (let i = 0; i < 12; i++) { const q = i / 12 * 6.3 + Math.random(); this.add({ s: 'bit', x, y, vx: Math.cos(q) * 4, vy: Math.sin(q) * 4, ttl: .6, z: .9, c: i % 3 ? C.spark : C.white, vr: 8, drag: 3, rot: q, g: 3 }); } }
      else if (t === 'bell') { S?.bell(); this.ringAt = { x, y, t: 0 }; for (let i = 0; i < 3; i++) this.add({ s: 'ring', x, y, ttl: .7 + i * .25, z: .5, z2: 9 + i * 4, c: C.spark, m: glow, k: 0, g: 0 }); this.on.buzz?.(30); }
      else if (t === 'glass') { S?.turn(a); this.add({ s: 'ring', x, y, ttl: .6, z: .4, z2: 6, c: C.violet, m: glow, k: 0, g: 0 }); this.on.buzz?.(30); this.on.rev?.(a); }
      else if (t === 'win') { S?.win(); this.on.buzz?.(40); }
      else if (t === 'die') { S?.die(a); this.on.buzz?.(70); this.shake = .6; for (let i = 0; i < 20; i++) { const q = i / 20 * 6.3, v = 2 + Math.random() * 4; this.add({ s: 'splat' + i % 4, x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v - 2, ttl: .5 + Math.random() * .3, z: .5 + Math.random() * .5, c: i % 3 ? hex('#ffc62e') : hex('#e2483d'), drag: 2 }); } this.on.die?.(a); }
    }
  }
  splash(x, y) { const c = [this.P.cap, this.P.leaf, this.P.hub, this.P.sky[0], this.P.trim].map(hex); for (let i = 0; i < 12; i++) { const q = Math.random() * 6.3, v = 3 + Math.random() * 5; this.add({ s: 'splat' + i % 4, x: x + Math.cos(q) * .8, y: y + Math.sin(q) * .8, vx: Math.cos(q) * v, vy: Math.sin(q) * v, ttl: .3 + Math.random() * .3, z: .25 + Math.random() * .4, c: c[i % c.length], drag: 5, g: 2 }); } }
  puffs(x, y, n, v) { for (let i = 0; i < n; i++) this.add({ s: 'puff', x: x + (Math.random() - .5) * .4, y: y - .05, vx: (Math.random() - .5) * 2 * v, vy: -Math.random() * .7, ttl: .3 + Math.random() * .25, z: .3 + Math.random() * .35, a: .8, c: C.dust, g: -.5, drag: 4 }); }
  add(q) { if (this.fx.length > 220) this.fx.shift(); q.t = 0; q.rot = q.rot || Math.random() * 6; this.fx.push(q); }
  moveFx(dt) { const f = this.fx; for (let i = f.length - 1; i >= 0; i--) { const q = f[i]; q.t += dt; if (q.t >= q.ttl) { f[i] = f[f.length - 1]; f.pop(); continue; } const d = Math.exp(-(q.drag || 0) * dt); q.vx = (q.vx || 0) * d; q.vy = ((q.vy || 0) + (q.g === undefined ? 14 : q.g) * dt) * d; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += (q.vr || 0) * dt; } }
  moveScarf(dt) {
    const h = this.pos(), s = this.scarf; s[0].x = h.x - h.dir * .12; s[0].y = h.y + .1;
    if (Math.abs(s[1].x - s[0].x) + Math.abs(s[1].y - s[0].y) > 3) for (const q of s) { q.x = q.px = s[0].x; q.y = q.py = s[0].y; }
    if (dt > 0) for (let i = 1; i < s.length; i++) { const q = s[i], vx = (q.x - q.px) * .9, vy = (q.y - q.py) * .9; q.px = q.x; q.py = q.y; q.x += vx - h.dir * dt * .5 + Math.sin(this.p.time * 9 + i) * dt * .12; q.y += vy + 9 * dt * dt + Math.cos(this.p.time * 7 + i * 1.3) * dt * .1; }
    for (let k = 0; k < 3; k++) for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .001, m = (d - .095) / d; if (d > .095) { b.x -= dx * m; b.y -= dy * m; } }
  }
  pos() { const a = this.prev.h, b = this.w.h, k = clamp(this.acc / DT, 0, 1); return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), dir: b.dir }; }

  // ---- painting
  draw(cw, ch) {
    const p = this.p, L = this.L, w = this.w, S = this.sheet.map, tm = p.time, k = clamp(this.acc / DT, 0, 1), sh = this.shake * this.shake;
    p.view.s = this.s * this.dpr; p.view.x = this.cx + (Math.random() - .5) * sh * .25; p.view.y = this.cy + this.camY + (Math.random() - .5) * sh * .25;
    let n = 0; if (this.r > 0) { p.light(n++, this.lx, this.ly, this.r); if (L.twin) p.light(n++, L.twin === 'x' ? COLS - this.lx : this.lx, L.twin === 'x' ? this.ly : L.rows - this.ly, this.r); }
    if (this.wave) p.light(n++, L.exit.x, L.exit.y, this.wave); if (w.pulse > 0 && this.light) p.light(n++, 5, 8 + this.camY, 14 * Math.min(1, w.pulse / 14)); p.nl = n;
    p.glow = this.wash > .1 || w.rev ? [.72, .5, 1] : hex(this.P.glow); p.begin(cw, ch);
    const vw = this.W / this.s, vh = this.H / this.s, bs = 1 / this.bh, bo = this.endless ? (1 - bs) * Math.exp(Math.min(0, this.camY + 8) / 90) : 0, U = [0, bo, 1, bo + bs];
    p.use(this.backSk); p.quad([0, 1 - U[1], 1, 1 - U[3]], this.cx + vw / 2, this.cy + this.camY + vh / 2, vw * 1.02, vh * 1.02, 0, 0, 1, 1, 1, 1, flat);
    // pencil far away is paler than pencil close by
    p.use(this.sheetTex); p.quad(S.white, this.cx + vw / 2, this.cy + this.camY + vh / 2, vw * 1.1, vh * 1.1, 0, 1, ...p.paper, .5 * (1 - Math.min(1, this.wave / 20)), obj);
    if (this.r > 0 || this.wave) { p.use(this.backTex); this.lens(U, vw, vh); p.use(this.sheetTex); }
    if (this.opt.under) this.opt.under(this, S);
    if (!this.endless) {
      for (const q of this.pits) { p.quad([q.x, -.5, q.x + q.n, q.top ? 1.02 : 1], q.x + q.n / 2, q.y + .26 - (q.top ? 0 : .0), q.n + .2, 1.52, 0, 1, 1, q.top ? 1 : 0, 1, 1, dark); if (q.down) p.quad([q.x, 1, q.x + q.n, 6], q.x + q.n / 2, q.y + 1 + (this.b - q.y) / 2, q.n + .2, this.b - q.y, 0, 1, 1, 0, 1, 1, dark); }
      if (L.exit) this.door(S);
      p.use(this.landSk); p.quad([0, 1, 1, 0], (this.l + this.rr) / 2, (this.t + this.b) / 2, this.rr - this.l, this.b - this.t, 0, 0, 1, 1, 1, 1, flat); if (this.r > 0 || this.wave) { p.use(this.landTex); this.cut([0, 0, 1, 1], this.l, this.t, this.rr - this.l, this.b - this.t); } p.use(this.sheetTex);
      for (let i = 0; i < L.cracks.length; i++) if (!((w.br >> i) & 1)) { const q = L.cracks[i]; p.quad(S.crack, q.x + .5, q.y + .5, 1.12, 1.12, 0, .5, 1, 1, 1, 1, world); }
    }
    else {
      const y0 = this.cy + this.camY, W = this.rr - this.l, X = (this.l + this.rr) / 2; if (this.l < 0 && y0 < -2) { p.use(this.wallTex); const t = y0 - 1, b = Math.min(-2, y0 + vh + 1); p.quad([0, t / 10, 1, b / 10], X, (t + b) / 2, W, b - t, 0, .7, 1, 1, 1, 1, world); }
      if (y0 + vh > -2) { p.use(this.landTex); p.quad([0, 0, 1, 1], X, (this.b0 - 2) / 2, W, this.b0 + 2, 0, .7, 1, 1, 1, 1, world); } p.use(this.sheetTex);
    }
    this.tracks(S); this.things(S, k); this.sparks(S, tm);
    if (!w.dead && this.state !== 'over') this.hero(S, k);
    for (const q of this.fx) { const u = q.t / q.ttl, z = q.z2 ? lerp(q.z, q.z2, 1 - (1 - u) * (1 - u)) : q.z * (q.s === 'soft' ? 1 : 1 - u * u * .8), r = S[q.s], a = (q.a || 1) * (q.z2 ? 1 - u : u > .7 ? (1 - u) / .3 : 1); p.quad(r, q.x, q.y, r.w * z, r.h * z, q.rot, q.m === glow ? q.k : 1, ...q.c, a, q.m || obj); }
    if (this.opt.over) this.opt.over(this, S);
    if (this.r > .05) { this.ringT = (this.ringT || 0) + (this.light ? (w.rev ? -1 : 1) * .0016 : 0); this.dial(this.lx, this.ly, 1); if (L.twin) this.dial(L.twin === 'x' ? COLS - this.lx : this.lx, L.twin === 'x' ? this.ly : L.rows - this.ly, .75); }
    if (this.state === 'hint' && this.light) { p.quad(S.soft, this.lx, this.ly + .1, 1.3, 1.3, 0, .1, 1, 1, 1, .8, glow); p.quad(S.ring, this.lx, this.ly, .8, .8, 0, .6, 1, 1, 1, 1, glow); }
    p.flush();
  }
  lens(U, vw, vh) { this.cut(U, this.cx, this.cy + this.camY, vw, vh); }
  // the painted side of a picture, only where the light is
  cut(U, X, Y, W, H) {
    const p = this.p, a = p.lights; for (let i = 0; i < p.nl; i++) { const x = a[i * 4], y = a[i * 4 + 1], r = a[i * 4 + 2] + .4, l = clamp((x - r - X) / W, 0, 1), q = clamp((x + r - X) / W, 0, 1), t = clamp((y - r - Y) / H, 0, 1), b = clamp((y + r - Y) / H, 0, 1); if (q <= l || b <= t) continue; p.quad([U[0] + l * (U[2] - U[0]), U[1] + t * (U[3] - U[1]), U[0] + q * (U[2] - U[0]), U[1] + b * (U[3] - U[1])], X + (l + q) / 2 * W, Y + (t + b) / 2 * H, (q - l) * W, (b - t) * H, 0, 0, 1, 1, 1, 1, lens); }
  }
  dial(x, y, a) { const p = this.p, R = this.r; if (R < .3) return; const s = R * 2.5; p.quad([0, 0, 1, 1], x, y, s, s, 0, R, this.ringT % 1 + 1, 1, 1, a * Math.min(1, R / this.L.R * 1.2), dial); }
  door(S) {
    const p = this.p, e = this.L.exit, near = 1 - clamp((Math.hypot(this.w.h.x - e.x, this.w.h.y - e.y) - .5) / 1.6, 0, 1), open = this.state === 'won' ? 1 : near; const y = e.y - .23;
    p.quad(S.soft, e.x, y, 3 + Math.sin(p.time * 2) * .15, 3.2, 0, .0, 1, .93, .7, .38, glow); p.quad(S.door, e.x, y, 1.5, 1.9, 0, 1, 1, 1, 1, 1, obj);
    if (open > 0) p.quad(S.soft, e.x, y + .2, .7, 1.1, 0, .9, 1, .95, .75, open, glow); const w = .8 * (1 - open * .82); p.quad(S.doorLeaf, e.x - .33 * open, y + .15, w, 1.3, 0, 1, 1, 1, 1, 1, obj);
  }
  tracks(S) {
    const p = this.p, L = this.L; for (let i = 0; i < L.ents.length; i++) { const e = L.ents[i]; if (e.k !== 'plat' && e.k !== 'saw' && e.k !== 'gate' || (!e.dx && !e.dy)) continue; if (this.endless && Math.abs(this.w.o[i].y - this.camY - 8) > 14) continue; const n = Math.max(2, Math.round(Math.hypot(e.dx, e.dy) / .32)); for (let q = 0; q <= n; q++) { const u = q / n, z = q === 0 || q === n ? .3 : .16; p.quad(S.point, e.x0 + e.dx * u, e.y0 + e.dy * u, z, z, 0, 1, 1, 1, 1, e.k === 'gate' ? .3 : .75, obj); } }
  }
  things(S, k) {
    const p = this.p, L = this.L, w = this.w, o0 = this.prev.o, tm = p.time;
    for (let i = 0; i < L.ents.length; i++) {
      const e = L.ents[i], s = w.o[i], a = o0[i] || s, life = this.life[i]; if (this.endless && Math.abs(s.y - this.camY - 8) > 13) continue;
      const x = Math.abs(a.x - s.x) > 1 ? s.x : lerp(a.x, s.x, k), y = Math.abs(a.y - s.y) > 1 ? s.y : lerp(a.y, s.y, k), r = S[e.sid || (e.sid = spriteId(e))], t = s.t;
      if (e.k === 'bell') { const sw = Math.sin(tm * 14) * .3 * (w.pulse / 120); p.quad(S.bellPost, e.x0, e.y0 - .2, 1.2, 1.3, 0, .0, 1, 1, 1, 1, world); p.quad(S.bell, e.x0 + Math.sin(-sw) * .2, e.y0 - .1, .8, .9, sw, 1, 1, 1, 1, 1, obj); continue; }
      if (e.k === 'glass') { const b = Math.sin(tm * 2 + i) * .05; p.quad(S.soft, e.x0, e.y0, 1.6, 1.6, 0, 0, .6, .35, 1, .45, glow); p.quad(S.glass, e.x0, e.y0 + b - .06, .9, 1.1, w.rev ? PI : 0, 1, 1, 1, 1, 1, obj); continue; }
      if (gone(e, s)) continue;
      const jit = life > .5 && this.light ? Math.sin(tm * 40 + i * 3) * .008 : 0;
      switch (e.k) {
        case 'rock': if ((t === 0 && this.hang[i] || s.vy > 1.5) && life < .9) p.quad(S.speed, x, y - e.h / 2 - .42, .7, .7, 0, 1, 1, 1, 1, 1 - life, obj); p.quad(r, x + jit, y, r.w, r.h, 0, life, 1, 1, 1, 1, obj); break;
        case 'leaf': p.quad(r, x, y + .02, r.w, r.h, Math.sin(t * 5) * .06, life, 1, 1, 1, 1, obj); break;
        case 'plat': p.quad(r, x, y, r.w, r.h, 0, life, 1, 1, 1, 1, obj); break;
        case 'gate': p.quad(r, x, y, r.w, r.h, 0, life, 1, 1, 1, 1, obj); break;
        case 'arrow': if (!s.m && life < .9) for (const q of [-.09, .09]) p.quad(S.speed, x - e.face * (e.w / 2 + .32), y + q * .3, .5, .6, -e.face * PI / 2 + PI, 1, 1, 1, 1, .8 * (1 - life), obj); p.quad(r, x, y, r.w, r.h, s.m ? 0 : Math.sin(t * 30) * .02 * life, life, 1, 1, 1, 1, obj); break;
        case 'ice': { const q = iceLeft(e, s), h = e.h * q; p.quad(r, x, y - e.h / 2 + h / 2, r.w, h + .12, 0, life, 1, 1, 1, .92, obj); if (life > .6 && this.light && Math.random() < .12) this.add({ s: 'drop', x: x + (Math.random() - .5) * e.w * .8, y: y - e.h / 2 + h, vx: 0, vy: .4, ttl: .5, z: .7, c: C.ice, rot: .001 }); break; }
        case 'flower': { const by = e.y0 + .1, dead = e.stay && t > e.T + e.stay ? clamp((t - e.T - e.stay) / e.fade, 0, 1) : 0, c = [1 - dead * .35, 1 - dead * .5, 1 - dead * .6], n = Math.max(1, Math.ceil((by - y) / .3)); let px = x, py = by;
          for (let q = 1; q <= n; q++) { const u = q / n, yy = lerp(by, y + .1, u), xx = x + Math.sin(u * 7 + t * 2) * .07 * Math.sin(u * PI); for (const [wd, cc] of [[.11, C.ink], [.065, hex(this.P.leaf2)]]) p.strip(S.strip, px - wd, py + .02, px + wd, py + .02, xx - wd, yy, xx + wd, yy, life, ...cc, 1, obj); px = xx; py = yy; }
          p.quad(S.sprout, x, e.y0 + .02, 1.3, .7, Math.sin(t * 3) * .04, life, 1, 1, 1, 1, obj); p.quad(r, x, y + .05, r.w, r.h * (.8 + .2 * clamp((e.y0 - y) * 2, 0, 1)), 0, life, ...c, 1, obj); break; }
        case 'bomb': { const q = t / e.T, z = 1 + (life > .5 ? Math.max(0, Math.sin(t * (8 + q * 30))) * .08 * q : 0); p.quad(r, x, y - .16, 1.1 * z, 1.25 * z, 0, life, 1, 1 - q * .25, 1 - q * .25, 1, obj); if (life > .4) { p.quad(S.soft, x + .34, y - .6, .7, .7, 0, 0, 1, .7, .3, .9 * life, glow); if (this.light && Math.random() < .5) this.add({ s: 'dot', x: x + .34, y: y - .6, vx: (Math.random() - .5) * 3, vy: -Math.random() * 2, ttl: .25, z: .5, c: C.fire }); } break; }
        case 'fire': { const rot = { u: 0, d: PI, r: PI / 2, l: -PI / 2 }[e.dir], on = fireOn(e, s), dx = Math.sin(rot), dy = -Math.cos(rot);
          if (on) for (let q = Math.ceil(e.len / .55); q >= 0; q--) { const u = q / (e.len / .55), z = lerp(1.05, .6, u), f = Math.floor(t * 14 + q) % 3, d = .35 + u * (e.len - .3); p.quad(S['flame' + f], x + dx * d + Math.sin(t * 18 + q * 2) * .05, y + dy * d, .8 * z, 1.1 * z, rot + Math.sin(t * 13 + q) * .1, life, 1, 1, 1, life > .5 ? .96 : .5, obj); } else if (life > .3 && Math.random() < .2 && this.light) this.add({ s: 'puff', x: x + dx * .3, y: y + dy * .3, vx: dx, vy: dy - .3, ttl: .5, z: .3, c: C.smoke, g: 0, a: .6 });
          if (on && life > .2) p.quad(S.soft, x + dx * e.len * .5, y + dy * e.len * .5, 2.4 + Math.abs(dx) * e.len, 2.4 + Math.abs(dy) * e.len, 0, 0, 1, .55, .2, .4 * life, glow); p.quad(S.stove, x, y, 1, .7, rot, life, 1, 1, 1, 1, obj); break; }
        case 'saw': p.quad(r, x, y, r.w, r.h, t * 9, life, 1, 1, 1, 1, obj); break;
        case 'beast': { const f = w.h.x < x ? -1 : 1, on = life > .4, q = on ? S['beastRun' + (Math.floor(t * 9) & 1)] : S.beastSleep; p.quad(f < 0 ? [q[2], q[1], q[0], q[3]] : q, x, y + (on ? -.03 : 0), q.w, q.h, 0, on ? 1 : .25, 1, 1, 1, 1, obj); break; }
      }
    }
    // hearts over everything, so that they can always be read
    for (let i = 0; i < L.ents.length; i++) {
      const e = L.ents[i], s = w.o[i], a = o0[i] || s; if (e.dead || gone(e, s) || (this.endless && Math.abs(s.y - this.camY - 8) > 13)) continue;
      const on = this.life[i], x = heartX(e, a) + (heartX(e, s) - heartX(e, a)) * (Math.abs(s.x - a.x) > 1 ? 1 : k), y = heartY(e, a) + (heartY(e, s) - heartY(e, a)) * (Math.abs(s.y - a.y) > 1 ? 1 : k), z = .56 * (1 + on * .22 + (on > .5 ? Math.max(0, Math.sin(p.time * 12)) * .08 : 0));
      const yy = e.k === 'ice' ? y - e.h / 2 + Math.max(.22, e.h * iceLeft(e, s) / 2) : e.k === 'beast' ? y + .12 : y; const T = e.k === 'flower' ? (e.stay ? e.T + e.stay + e.fade : e.T) : e.mode === 'once' || e.k === 'ice' || e.k === 'bomb' ? e.T : 0;
      p.quad(on > .5 ? S.dialOn : S.dial, x, yy, z, z, 0, 1, 1, 1, 1, 1, obj); if (T) { const q = Math.min(8, Math.ceil(clamp(s.t / T, 0, 1) * 8)); if (q) p.quad(S['pie' + q], x, yy, z * .78, z * .78, 0, 1, on > .5 ? .5 : 1, on > .5 ? .2 : 1, on > .5 ? .25 : 1, 1, obj); }
      p.quad(S.hand, x, yy, .1 * z / .5, .36 * z / .5, T ? clamp(s.t / T, 0, 1) * PI * 2 : s.t * 2.6, 1, 1, 1, 1, 1, obj);
    }
  }
  sparks(S, tm) {
    const p = this.p, L = this.L; for (let i = 0; i < L.sparks.length; i++) { const q = L.sparks[i]; if (!q || (this.endless && Math.abs(q.y - this.camY - 8) > 11)) continue; if (this.endless ? q.got : (this.w.sp >> i) & 1) continue;
      const b = Math.sin(tm * 2.4 + i * 1.7) * .06, z = 1 + Math.sin(tm * 3 + i) * .05; p.quad(S.soft, q.x, q.y + b, 1.3, 1.3, 0, 0, 1, .85, .35, .4, glow); p.quad(S.spark, q.x, q.y + b, .8 * z, .8 * z, Math.sin(tm * 1.3 + i) * .18, 1, 1, 1, 1, 1, obj); }
  }
  hero(S, k) {
    const p = this.p, h = this.pos(), w = this.w.h, tm = p.time, asleep = !this.light && this.state === 'play'; let { x, y } = h; if (this.state === 'won') { const u = clamp(this.st / .5, 0, 1), e = this.L.exit; x = lerp(x, e.x, u); if (u >= 1) return; }
    const sq = clamp(this.sq + (w.g ? 0 : clamp(-Math.abs(w.vy) * .012, -.16, 0)), -.3, .35), sx = 1 + sq * .7, sy = 1 - sq, air = !w.g, walk = Math.abs(w.vx) > .4 && w.g, f = this.foot, bob = walk ? Math.abs(Math.sin(f)) * .05 : asleep ? 0 : Math.sin(tm * 3) * .012, by = y - .02 - bob + sq * .3, d = h.dir, lean = clamp(w.vx * .035, -.14, .14);
    p.quad(S.soft, x, y, 2, 2, 0, 0, 1, .82, .35, asleep ? .3 : .42, glow);
    // scarf behind
    const s = this.scarf; for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], dx = b.x - a.x, dy = b.y - a.y, q = Math.hypot(dx, dy) || 1, nx = -dy / q, ny = dx / q; for (const [W, r, cc] of [[.105, S.strip, C.ink], [.07, S.scarf, C.white]]) { const w0 = W * (1 - (i - 1) * .06), w1 = W * (1 - i * .06), ex = cc === C.ink && i === s.length - 1 ? .035 : 0; p.strip(r, a.x + nx * w0, a.y + ny * w0, a.x - nx * w0, a.y - ny * w0, b.x + nx * w1 + dx / q * ex, b.y + ny * w1 + dy / q * ex, b.x - nx * w1 + dx / q * ex, b.y - ny * w1 + dy / q * ex, 1, ...cc, 1, obj); } }
    // feet
    for (const q of [-1, 1]) { const ph = f + (q > 0 ? PI : 0), fx = walk ? Math.cos(ph) * .13 : q * .13, fy = walk ? Math.max(0, Math.sin(ph)) * -.1 : air ? .02 + q * d * .03 : 0; p.quad(S.mFoot, x + fx, y + .34 + fy, .3, .24, air ? .3 * d : 0, 1, 1, 1, 1, 1, obj); }
    // the clock hand on his head
    const sway = Math.sin(tm * 5) * .06 * this.flow - clamp(w.vx * .09, -.5, .5) + (air ? clamp(w.vy * .03, -.3, .3) * d : 0); const hx = x + lean * .35, hy = by - .34 * sy; p.quad(S.mHand, hx + Math.sin(sway) * .2, hy - Math.cos(sway) * .2, .24, .6, sway, 1, 1, 1, 1, 1, obj);
    p.quad(S.mBody, x, by, 1.1 * sx, 1.1 * sy, lean, 1, 1, 1, 1, 1, obj);
    // face
    let gx = d * .4, gy = 0; const T = this.light ? { x: this.lx, y: this.ly } : this.L.exit && this.eyes.idle > 3 ? (Math.floor(tm / 2.2) % 3 === 0 ? { x, y: y + 1 } : this.L.exit) : null; if (T) { const dx = T.x - x, dy = T.y - y, q = Math.hypot(dx, dy) || 1, m = Math.min(1, q / .8); gx = dx / q * m; gy = dy / q * m; }
    const ex = x + gx * .07 + lean * .1, ey = by - .05 + gy * .05, blink = this.eyes.blink < 0, scared = air && w.vy > 6; for (const q of [-1, 1]) { const X = ex + q * .135 * sx; if (blink) p.quad(S.mBlink, X, ey, .3, .2, 0, 1, 1, 1, 1, 1, obj); else { const z = scared ? 1.18 : 1; p.quad(S.mEye, X, ey, .3 * z, .34 * z * sy, 0, 1, 1, 1, 1, 1, obj); p.quad(S.mPupil, X + gx * .038, ey + gy * .05, .2, .2, 0, 1, 1, 1, 1, 1, obj); } p.quad(S.mCheek, ex + q * .25, ey + .14, .2, .14, 0, 1, 1, 1, 1, .9, obj); }
    const m = air ? (w.vy < 0 ? S.mWow : S.mOh) : asleep ? S.mOh : S.mSmile; p.quad(m, ex, ey + .17, m.w * (asleep ? .7 : 1), m.h * (asleep ? .7 : 1), 0, 1, 1, 1, 1, 1, obj);
  }
  // the camera of the endless climb: goes up with the hero, comes down unwillingly
  look(k) { const y = this.pos().y - this.cy - (this.H / this.s) * .6; this.camY = k === 1 ? y : lerp(this.camY, y, k); }
  follow(dt) { if (this.state === 'dead' || this.state === 'over') return; const y = this.pos().y - this.cy - this.H / this.s * .6; this.look(1 - Math.exp(-dt * (y < this.camY ? 3.4 : 5))); }
  kill(how) { const w = this.w = { ...this.w, dead: 1, how, ev: [['die', this.w.h.x, this.w.h.y, how]] }; this.prev = w; this.events(w.ev); this.state = 'dead'; this.st = 0; this.light = null; this.snd?.sleep(); }
  // the dark, from a height down to the bottom of the screen
  gloom(top) { const p = this.p, l = this.cx - .2, W = this.W / this.s + .4, b = this.cy + this.camY + this.H / this.s + 1; if (top > b) return; p.quad([l, -.5, l + W, 1.02], l + W / 2, top + .26, W, 1.52, 0, 1, 1, 1, 1, 1, dark); if (b > top + 1) p.quad([l, 1, l + W, 6], l + W / 2, (top + 1 + b) / 2, W, b - top - 1, 0, 1, 1, 0, 1, 1, dark); }
}

// text of a recorded path back to a list of x, y
export function decode(t) { const o = []; let x = 0, y = 0; for (let i = 0; i < t.length;) { if (t[i] === '!') { const e = t.indexOf(';', i), [a, b] = t.slice(i + 1, e).split(',').map(Number); x = a; y = b; i = e + 1; } else { x += t.charCodeAt(i) - 86; y += t.charCodeAt(i + 1) - 86; i += 2; } o.push(x / 20, y / 20); } return o; }
