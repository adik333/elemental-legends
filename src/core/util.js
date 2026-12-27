// Math helpers, seeded randomness, noise and easing shared by every system.
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Frame-rate independent exponential approach. */
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
/** Colour of the flame being drawn right now: 0 orange, 1 blue. Set by whoever casts, remembered by every spell. */
export const HUE = { on: 0 };
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const ease = {
  linear: t => t,
  in: t => t * t * t, out: t => 1 - (1 - t) ** 3,
  io: t => t < .5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2,
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};

export function rng(seed) {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + f() * (b - a);
  f.pick = a => a[f() * a.length | 0];
  return f;
}

const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise in [0,1]. */
export function noise2(x, y, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return lerp(lerp(h2(ix, iy, s), h2(ix + 1, iy, s), fx), lerp(h2(ix, iy + 1, s), h2(ix + 1, iy + 1, s), fx), fy);
}
export function fbm(x, y, oct = 5, s = 0) {
  let a = .5, v = 0, n = 0;
  for (let i = 0; i < oct; i++) { v += a * noise2(x, y, s + i); n += a; a *= .5; const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t; }
  return v / n;
}
export function ridged(x, y, oct = 5, s = 0) {
  let a = .5, v = 0, n = 0;
  for (let i = 0; i < oct; i++) { const r = 1 - Math.abs(noise2(x, y, s + i) * 2 - 1); v += a * r * r; n += a; a *= .5; x *= 2.03; y *= 2.03; }
  return v / n;
}
export const noise3 = (x, y, z, s = 0) => (noise2(x + z * 1.7, y - z * 1.3, s) + noise2(y + x * 1.1, z + x * .9, s + 7) + noise2(z - y * .8, x + y * 1.2, s + 13)) / 3;

/** Distance from point to segment in XZ, plus parameter along it. */
export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1));
  return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t];
}
export function polyDist(px, pz, pts) {
  let best = 1e9; for (let i = 0; i < pts.length - 1; i++) { const d = segDist(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])[0]; if (d < best) best = d; } return best;
}

/** Generator-based script runner: `yield seconds` waits, `yield fn` waits until fn() is truthy, `yield* gen` nests. */
export class Scripts {
  constructor() { this.list = []; }
  run(gen, tag = '') { const s = { gen, wait: 0, until: null, tag, done: false }; this.list.push(s); this._step(s, 0); return s; }
  stop(tag) { for (const s of this.list) if (!tag || s.tag === tag) s.done = true; }
  _step(s, dt) {
    if (s.done) return;
    if (s.until) { if (!s.until()) return; s.until = null; s.wait = 0; }
    s.wait -= dt; let guard = 0;
    while (s.wait <= 0 && !s.done && guard++ < 50) {
      const r = s.gen.next(-s.wait);
      if (r.done) { s.done = true; return; }
      if (typeof r.value === 'function') { if (!r.value()) { s.until = r.value; return; } }
      else if (r.value > 0) s.wait += r.value;
      else { s.wait = 0; return; } // `yield 0` resumes on the next frame
    }
  }
  update(dt) { for (const s of this.list.slice()) this._step(s, dt); this.list = this.list.filter(s => !s.done); }
}
/** Tween inside a script: yield* over(dur, t => ...) */
export function* over(dur, fn, e = ease.linear) {
  let t = 0; fn(e(0), 0); let last = now.t;
  while (t < dur) { yield 0; const d = now.t - last; last = now.t; t += d; fn(e(clamp(t / dur)), d); }
}
/** Simulation clock (seconds of game time). */
export const now = { t: 0 };
/** A decoded picture. Bytes from fetch are tried first, then a plain image request for pages that restrict one of the two. */
export async function loadPicture(url) {
  const href = String(url), pic = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(Error('picture ' + href)); i.src = src; }); let blob = null;
  try { const r = await fetch(href); if (!r.ok) throw Error(href); blob = URL.createObjectURL(await r.blob()); return await pic(blob); } catch { return await pic(href); } finally { if (blob) URL.revokeObjectURL(blob); }
}
