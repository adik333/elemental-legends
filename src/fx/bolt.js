// Lightning: forked, flickering ribbons with a white-hot core and a wide electric glow.
import * as THREE from 'three';
import { LAYER } from '../core/pipeline.js';
import { G } from '../core/shaderlib.js';
import { V, rand, clamp } from '../core/util.js';

const SEG = 28, SUB = 14, BR = 7, NV = (SEG + 1 + BR * (SUB + 1)) * 2;
const P = Array.from({ length: SEG + 1 }, () => V()), a_ = V(), b_ = V(), c_ = V(), d_ = V(), e_ = V(), f_ = V();
/** Fractal polyline between two points. */
function path(out, n, a, b, amp) { out[0].copy(a); out[n].copy(b); const L = a.distanceTo(b); const rec = (i, j, k) => { if (j - i < 2) return; const m = (i + j) >> 1; out[m].copy(out[i]).lerp(out[j], (m - i) / (j - i)); const q = k * L; out[m].x += rand(-q, q); out[m].y += rand(-q, q); out[m].z += rand(-q, q); rec(i, m, k * .56); rec(m, j, k * .56); }; rec(0, n, amp); }
export class Bolts {
  constructor(game, group, n = 18) {
    this.g = game; const I = []; let o = 0; const strip = k => { for (let i = 0; i < k; i++) { const q = o + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } o += (k + 1) * 2; }; strip(SEG); for (let i = 0; i < BR; i++) strip(SUB);
    this.mat = new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec3 aC;attribute vec2 aU;varying vec2 u;varying vec3 c;void main(){u=aU;c=aC;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 c;void main(){float x=abs(u.x);float core=smoothstep(.20,.05,x);float q=max(1.-x,0.);float g=pow(q,3.);vec3 k=c*c*c*g*1.25+vec3(1.,1.05,1.15)*core*max(max(c.r,c.g),c.b)*2.8;gl_FragColor=vec4(k*u.y,min(.82,(g*.75+q*q*.16+core)*min(u.y,1.)));}' });
    this.list = Array.from({ length: n }, () => { const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['aC', 3], ['aU', 2]]) { const at = new THREE.BufferAttribute(new Float32Array(NV * s), s); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); } g.setIndex(I); const m = new THREE.Mesh(g, this.mat); m.layers.set(LAYER.FX); m.frustumCulled = false; m.visible = false; m.renderOrder = 11; group.add(m); return { m, t: 0, a: V(), b: V(), col: new THREE.Color() }; });
    this.sub = Array.from({ length: SUB + 1 }, () => V());
  }
  /** o: w width, dur, jag, br branches (0..7), reform: redraw interval */
  strike(a, b, col = 0xa8c8ff, w = .16, dur = .28, o = {}) { const q = this.list.reduce((x, y) => y.t < x.t ? y : x); q.a.copy(a); q.b.copy(b); q.col.set(col); q.w = w; q.t = q.dur = dur; q.jag = o.jag ?? .085; q.br = o.br ?? 5; q.i = o.i ?? 3.2; q.re = o.reform ?? .045; q.next = 0; q.m.visible = true; q.track = o.track || null; this._build(q); return q; }
  _rib(at, pts, n, w, col, k, base) { const p = at.position.array, c = at.aC.array, u = at.aU.array, cam = this.g.camera.position; let o = base; for (let i = 0; i <= n; i++) { a_.subVectors(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]); b_.subVectors(cam, pts[i]).cross(a_).normalize(); const t = i / n, h = Math.min(w, .02 + a_.subVectors(cam, pts[i]).length() * .016) * (1 - .55 * t) * 4.4; for (const s of [-1, 1]) { p[o * 3] = pts[i].x + b_.x * h * s; p[o * 3 + 1] = pts[i].y + b_.y * h * s; p[o * 3 + 2] = pts[i].z + b_.z * h * s; c[o * 3] = col.r; c[o * 3 + 1] = col.g; c[o * 3 + 2] = col.b; u[o * 2] = s; u[o * 2 + 1] = k * (base ? 1 - t : 1); o++; } } return o; }
  _build(q) { const at = q.m.geometry.attributes, L = q.a.distanceTo(q.b), fl = q.i * clamp(q.t / q.dur * 1.6) * rand(.75, 1.25); q.cam = this.g.camera.position.distanceTo(q.a); const w = q.w * (1 + q.cam * .006); path(P, SEG, q.a, q.b, q.jag); let o = this._rib(at, P, SEG, w, q.col, fl, 0); c_.subVectors(q.b, q.a).normalize(); for (let i = 0; i < BR; i++) { if (i >= q.br) { for (let k = 0; k < (SUB + 1) * 2; k++, o++) at.aU.array[o * 2 + 1] = 0, at.position.array.fill(0, o * 3, o * 3 + 3); continue; } const s = P[1 + (Math.random() * (SEG - 6) | 0)]; d_.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).addScaledVector(c_, .9).normalize().multiplyScalar(L * rand(.10, .30)).add(s); path(this.sub, SUB, s, d_, .13); o = this._rib(at, this.sub, SUB, w * .42, q.col, fl * .7, o); } at.position.needsUpdate = at.aC.needsUpdate = at.aU.needsUpdate = true; }
  update(dt) { for (const q of this.list) { if (q.t <= 0) continue; q.t -= dt; if (q.t <= 0) { q.m.visible = false; continue; } q.next -= dt; if (q.next <= 0) { q.next = q.re; if (q.track) q.track(q); this._build(q); } } }
  clear() { for (const q of this.list) { q.t = 0; q.m.visible = false; } }
}
