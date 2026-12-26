// Recorded human movement on the game skeleton: karate, tai chi, dance, tumbling, falls and getting up.
import * as THREE from 'three';
import { clamp, damp, smooth, V } from '../core/util.js';

const LIB = {}, REST = V(0, 103.99, 2.08), Q = THREE.Quaternion; let BONES = [], N = 0, PAR = [], SWAP = [];
const UP = /^(Spine|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand)$)/;
export async function loadMoves() {
  const s = atob((await import('../../assets/moves.js')).default), z = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  const b = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  BONES = h.bones; N = BONES.length; const par = { Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck', Shoulder: 'Spine2', Arm: 'Shoulder', ForeArm: 'Arm', Hand: 'ForeArm', UpLeg: 'Hips', Leg: 'UpLeg', Foot: 'Leg', ToeBase: 'Foot' };
  PAR = BONES.map(k => { const m = /^(Left|Right)(.+)$/.exec(k), p = par[m ? m[2] : k]; return p ? BONES.indexOf(m && !/Hips|Spine2/.test(p) ? m[1] + p : p) : -1; }); SWAP = BONES.map(k => BONES.indexOf(k.replace(/^(Left|Right)/, a => a === 'Left' ? 'Right' : 'Left')));
  const D = new DataView(b, 4 + n), sq = Math.SQRT1_2 / 511.5; for (const k in h.clips) {
    const c = h.clips[k], q = new Float32Array(c.n * N * 4), p = new Float32Array(c.n * 3); for (let f = 0; f < c.n; f++) { const o = c.o + f * N * 4; for (let j = 0; j < N; j++) { const w = D.getUint32(o + j * 4, true), i = w >>> 30, a = [(w >>> 20 & 1023) * sq - Math.SQRT1_2, (w >>> 10 & 1023) * sq - Math.SQRT1_2, (w & 1023) * sq - Math.SQRT1_2]; a.splice(i, 0, Math.sqrt(Math.max(0, 1 - a[0] ** 2 - a[1] ** 2 - a[2] ** 2))); q.set(a, (f * N + j) * 4); } for (let i = 0; i < 3; i++) p[f * 3 + i] = D.getInt16(c.o + c.n * N * 4 + f * 6 + i * 2, true) / 50; }
    LIB[k] = { name: k, n: c.n, fps: h.fps, dur: (c.n - 1) / h.fps, hit: c.hit, air: !!c.air, loop: !!c.loop, q, p };
  }
}
export const move = n => LIB[n];
/** The same piece performed on the other side. */
function mirrored(c) { if (c.m) return c.m; const q = new Float32Array(c.q.length), p = c.p.slice(); for (let f = 0; f < c.n; f++) { p[f * 3] *= -1; for (let j = 0; j < N; j++) { const a = (f * N + j) * 4, b = (f * N + SWAP[j]) * 4; q[a] = c.q[b]; q[a + 1] = -c.q[b + 1]; q[a + 2] = -c.q[b + 2]; q[a + 3] = c.q[b + 3]; } } c.m = { ...c, q, p }; c.m.m = c; return c.m; }
const W = []; const pos = V(), hq = new Q(), yq = new Q(), tq = new Q(), Y = V(0, 1, 0);
/** World turns of every bone at time t, into W; hips offset into pos (cm). */
function sample(c, t) {
  let x = clamp(t * c.fps, 0, c.n - 1.0001); if (c.loop) { const L = c.n - 1.0001; x = Math.abs((t * c.fps) % (2 * L)); if (x > L) x = 2 * L - x; } const f = x | 0, u = x - f, q = c.q, a = f * N * 4, b = a + N * 4;
  for (let j = 0; j < N; j++) { const i = a + j * 4, k = b + j * 4, w = W[j] ||= new Q(), s = q[i] * q[k] + q[i + 1] * q[k + 1] + q[i + 2] * q[k + 2] + q[i + 3] * q[k + 3] < 0 ? -u : u, v = 1 - u; w.set(q[i] * v + q[k] * s, q[i + 1] * v + q[k + 1] * s, q[i + 2] * v + q[k + 2] * s, q[i + 3] * v + q[k + 3] * s).normalize(); }
  const i = f * 3, p = c.p; pos.set(p[i] + (p[i + 3] - p[i]) * u, p[i + 1] + (p[i + 4] - p[i + 1]) * u, p[i + 2] + (p[i + 5] - p[i + 2]) * u);
}
/** Plays pieces over whatever the skeleton is already doing. */
export class Moves {
  constructor(rig) { this.rig = rig; this.L = []; this.a = null; }
  /** o: s -1 for the other side, sp speed, from/to seconds, in/out blend times, wait: stop there until go(), stay: hold the last pose, legs: 0 leaves the legs alone, root: share of travel, hand: finger pose, limb: where the strike leaves the body. */
  play(name, o = {}) { let c = LIB[name]; if (!c) return null; if (o.s < 0) c = mirrored(c); if (this.a) this.a.end = true; const a = { c, name, t: o.from ?? 0, to: o.to ?? c.dur, sp: 1, in: .1, out: .28, w: 0, full: 0, root: .62, legs: 1 }; for (const k in o) if (o[k] !== undefined) a[k] = o[k]; this.a = a; this.L.push(a); if (this.L.length > 3) this.L.shift(); return a; }
  /** The blow lands in d seconds, whatever the recording's own pace; a breath of stillness follows. */
  strike(d) { const a = this.a; if (!a) return; a.wait = null; const h = a.c.hit; if (h == null || a.t >= h) return; a.fast = Math.max(.5, (h - a.t) / Math.max(.02, d)); a.rest = .07; }
  stop(out) { if (this.a) { if (out) this.a.out = out; this.a.end = true; this.a = null; } }
  get on() { return !!this.a; } get w() { return this.a ? this.a.w : 0; }
  update(dt) {
    for (let i = this.L.length - 1; i >= 0; i--) { const a = this.L[i]; if (!a.loop) { let r = a.sp; if (a.fast) { if (a.t < a.c.hit) { r = a.fast; if (a.t + dt * r >= a.c.hit) { a.t = a.c.hit; r = 0; } } else if ((a.rest -= dt) > 0) r = a.sp * .25; else a.fast = 0; } a.t += dt * r; if (a.wait != null && a.t > a.wait) a.t = a.wait; if (a.t >= a.to) { a.t = a.to; if (!a.stay && !a.end) a.end = true; } else if (!a.stay && !a.end && a.wait == null && (a.to - a.t) / a.sp < a.out * .7) a.end = true; } else a.t += dt * a.sp; if (a.end && this.a === a) this.a = null; const k = a.end ? -dt / a.out : dt / a.in; a.w = clamp(a.w + k); if (a.end && a.w <= 0) this.L.splice(i, 1); }
  }
  /** low: how much the legs may join in (0 while running or flying); yaw: turn towards the aim. */
  apply(low = 1, yaw = 0) { for (const a of this.L) { const e = a.w * a.w * (3 - 2 * a.w); this.put(a.c, a.t, e, a.full ? e : e * low * a.legs, yaw, a.root); } }
  put(c, t, w, wl, yaw = 0, root = .62) {
    if (w < .003) return; const B = this.rig.bones; sample(c, t); if (yaw) { yq.setFromAxisAngle(Y, yaw); pos.applyQuaternion(yq); } const H = B.Hips;
    if (wl > .003) { tq.copy(W[0]); if (yaw) tq.premultiply(yq); H.quaternion.slerp(tq, wl); H.position.x += (REST.x + pos.x * root - H.position.x) * wl; H.position.y += (REST.y + pos.y - H.position.y) * wl; H.position.z += (REST.z + pos.z * root - H.position.z) * wl; } hq.copy(H.quaternion).invert();
    for (let j = 1; j < N; j++) { const k = BONES[j], up = UP.test(k), v = up ? w : wl; if (v < .003) continue; if (k === 'Spine') { tq.copy(W[j]); if (yaw) tq.premultiply(yq); tq.premultiply(hq); } else tq.copy(W[PAR[j]]).invert().multiply(W[j]); B[k].quaternion.slerp(tq, v); }
  }
}
