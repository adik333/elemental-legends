// The bodies of the drops: round, soft, never in a hurry to calm down. Lengths in world units, time in seconds.
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

export class Jelly {
  constructor() { this.list = []; this.W = 400; this.H = 800; this.unit = 20; this.gravity = 0; this.box = { l: 0, r: 400, t: 0, b: 800 }; this.center = { x: 200, y: 400 }; this.id = 1; this.time = 0; this.hit = null; }

  // the area of a drop is its number, so cutting and joining never make more jelly than there was
  radius(v) { return this.unit * Math.sqrt(Math.max(this.least || .6, Math.abs(v))); }

  add(d, x, y, o = {}) {
    const b = { id: this.id++, v: d.v, k: d.k, ice: d.ice || 0, x, y, px: x, py: y, vx: 0, vy: 0, r: this.radius(d.v), grow: 0, a: 0, b: 0, va: 0, vb: 0, h: 0, lift: 0, cut: null, frost: d.ice ? 1 : 0, glow: 0, full: 0, held: false, safe: 0, age: 0,
      eye: { x: 0, y: 0, tx: 0, ty: 0, lid: 0, mood: 0, to: 0, blink: 1 + Math.random() * 3, next: Math.random() * 2 }, seed: Math.random() * 40, wait: 0, ...o };
    this.list.push(b); return b;
  }
  remove(b) { const i = this.list.indexOf(b); if (i >= 0) this.list.splice(i, 1); }
  // a push that stretches along (x, y): s > 0 longer, s < 0 flatter
  stretch(b, x, y, s) { const l = Math.hypot(x, y) || 1, c = x / l, d = y / l; b.va += (c * c - d * d) * s; b.vb += 2 * c * d * s; }
  kick(x, y, power, reach) { for (const b of this.list) { const dx = b.x - x, dy = b.y - y, l = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - (l - b.r) / reach); if (!f || b.held) continue; b.vx += dx / l * power * f; b.vy += dy / l * power * f; this.stretch(b, dx, dy, -9 * f); } }

  step(dt) {
    const n = 4, h = Math.min(dt, .033) / n; this.time += dt;
    for (const b of this.list) { b.grow = Math.min(1, b.grow + dt * 4.2); b.safe = Math.max(0, b.safe - dt); b.age += dt; b.wait = Math.max(0, b.wait - dt); const R = (b.fix || this.radius(b.v)) * (1 + b.full * .16); b.r += (R - b.r) * Math.min(1, dt * 16); b.h += ((b.held ? 1 : 0) - b.h) * Math.min(1, dt * 14); if (b.cut) { b.cut.t -= dt * 5.5; if (b.cut.t <= 0) b.cut = null; } b.frost += ((b.ice ? 1 : 0) - b.frost) * Math.min(1, dt * 7); b.glow = Math.max(0, b.glow - dt * 2.4); this.look(b, dt); }
    for (let i = 0; i < n; i++) this.sub(h);
  }
  sub(h) {
    const L = this.list, B = this.box;
    for (const b of L) {
      if (b.held) { const k = 1 - Math.exp(-h * 32), ox = b.x, oy = b.y; b.x += (b.gx - b.x) * k; b.y += (b.gy - b.y) * k; b.vx = (b.x - ox) / h; b.vy = (b.y - oy) / h; const s = Math.hypot(b.vx, b.vy); this.stretch(b, b.vx, b.vy, Math.min(s, 1600) * h * .055); }
      else if (b.wait > 0) continue;
      else {
        if (this.gravity) b.vy += this.gravity * h;
        else if (b.pin) { b.vx += (b.pin.x - b.x) * 60 * h; b.vy += (b.pin.y + Math.sin(this.time * 1.3 + b.seed) * 5 - b.y) * 60 * h; }
        else { const t = this.time * .5 + b.seed; b.vx += ((this.center.x - b.x) * 6 + Math.sin(t * 1.3) * 26) * h; b.vy += ((this.center.y - b.y) * 3.2 + Math.cos(t) * 26) * h; }
        const f = Math.exp(-h * (this.gravity ? .5 : 3.2)); b.vx *= f; b.vy *= f; const s = Math.hypot(b.vx, b.vy); if (s > 1500) { b.vx *= 1500 / s; b.vy *= 1500 / s; } b.x += b.vx * h; b.y += b.vy * h;
      }
      // the wobble is a spring
      b.va += (-b.a * 520 - b.va * 8.5) * h; b.vb += (-b.b * 520 - b.vb * 8.5) * h; b.a += b.va * h; b.b += b.vb * h; const q = Math.hypot(b.a, b.b); const top = this.gravity ? .25 : .40; if (q > top) { b.a *= top / q; b.b *= top / q; }
    }
    const gap = this.gravity ? 0 : 16;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (a.held || b.held || a.wait > 0 || b.wait > 0) continue; const dx = b.x - a.x, dy = b.y - a.y, min = a.r * a.grow + b.r * b.grow + gap, d2 = dx * dx + dy * dy; if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || .01, nx = dx / d, ny = dy / d, p = min - d, ma = a.r * a.r, mb = b.r * b.r, wa = mb / (ma + mb), wb = 1 - wa, k = this.gravity ? .55 : .16; a.x -= nx * p * wa * k; a.y -= ny * p * wa * k; b.x += nx * p * wb * k; b.y += ny * p * wb * k;
      const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const e = v < -160 ? 1.32 : 1.02; a.vx += nx * v * wa * e; a.vy += ny * v * wa * e; b.vx -= nx * v * wb * e; b.vy -= ny * v * wb * e; const s = Math.min(9, -v * .022); this.stretch(a, nx, ny, -s * wa * 1.6); this.stretch(b, nx, ny, -s * wb * 1.6); if (v < -140) this.hit?.(a, b, -v); }
      const tv = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx, fr = tv * .02; a.vx += -ny * fr * wa; a.vy += nx * fr * wa; b.vx -= -ny * fr * wb; b.vy -= nx * fr * wb;
      if (this.gravity) { const s = p / Math.min(a.r, b.r) * 1.1; this.stretch(a, nx, ny, -s * wa); this.stretch(b, nx, ny, -s * wb); }
    }
    for (const b of L) {
      if (b.held || b.wait > 0) continue; const r = b.r * Math.max(.3, b.grow);
      if (b.x < B.l + r) { b.x = B.l + r; if (b.vx < 0) { this.stretch(b, 1, 0, b.vx * .012); b.vx *= -.25; } } if (b.x > B.r - r) { b.x = B.r - r; if (b.vx > 0) { this.stretch(b, 1, 0, -b.vx * .012); b.vx *= -.25; } }
      if (b.y > B.b - r) { b.y = B.b - r; if (b.vy > 0) { if (b.vy > 160) this.hit?.(b, null, b.vy); this.stretch(b, 0, 1, -Math.min(9, b.vy * .016)); b.vy *= -.22; b.vx *= .985; } } if (!this.gravity && b.y < B.t + r) { b.y = B.t + r; if (b.vy < 0) b.vy *= -.25; }
    }
  }

  // eyes are quick, lids quicker; when nothing happens they wander
  look(b, dt) {
    const e = b.eye; e.next -= dt; if (e.next < 0) { e.next = .8 + Math.random() * 2.2; if (!e.at) { const a = Math.random() * 6.28, r = Math.random() * .8; e.tx = Math.cos(a) * r; e.ty = Math.sin(a) * r * .7; } }
    if (e.at) { const dx = e.at.x - b.x, dy = e.at.y - (b.y - b.r * .4), l = Math.hypot(dx, dy) || 1, m = Math.min(1, l / 60); e.tx = dx / l * m; e.ty = dy / l * m; }
    const k = Math.min(1, dt * 16); e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; e.mood += (e.to - e.mood) * Math.min(1, dt * 12);
    e.blink -= dt; if (e.blink < 0) e.blink = 1.6 + Math.random() * 4; const c = e.blink < .16 ? 1 - Math.abs(e.blink - .08) / .08 : 0; e.lid = clamp(Math.max(c, b.ice || b.sleep ? 1 : 0), 0, 1);
  }
}
