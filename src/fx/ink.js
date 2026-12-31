// Drawn effects: bodies of flame, wind and water built as living tubes, painted in a few flat tones with a crisp edge, the way an animator would.
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { V, lerp, damp, TAU, HUE } from '../core/util.js';

const UP = V(0, 1, 0), FX = V(1, 0, 0), tmp = V();
/** Ribbon/tube that is rebuilt every frame from control points. own: anything with mesh(geometry, material, fx). */
export class Tube {
  constructor(own, mat, n = 22, sides = 10) { this.n = n; this.s = sides; this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * (sides + 1) * 3), 3)); this.g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * (sides + 1) * 3), 3)); const uv = [], I = []; for (let i = 0; i <= n; i++) for (let s = 0; s <= sides; s++) uv.push(s / sides, i / n); for (let i = 0; i < n; i++) for (let s = 0; s < sides; s++) { const k = i * (sides + 1) + s, m = k + sides + 1; I.push(k, k + 1, m, k + 1, m + 1, m); } this.g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); this.g.setIndex(I); this.m = own.mesh(this.g, mat, true); this.m.frustumCulled = false; }
  set(fn, rad) { const P = this.g.attributes.position, N = this.g.attributes.normal, a = this._a ||= V(), b = this._b ||= V(), t = this._t ||= V(), x = this._x ||= V(), y = this._y ||= V(); for (let i = 0; i <= this.n; i++) { const u = i / this.n; fn(u, a); fn(Math.min(1, u + .02), b); fn(Math.max(0, u - .02), t); t.subVectors(b, t).normalize(); x.crossVectors(t, Math.abs(t.y) > .9 ? tmp.set(1, 0, 0) : UP).normalize(); y.crossVectors(x, t); const r = rad(u); for (let s = 0; s <= this.s; s++) { const an = s / this.s * TAU, c = Math.cos(an), q = Math.sin(an), nx = x.x * c + y.x * q, ny = x.y * c + y.y * q, nz = x.z * c + y.z * q, k = i * (this.s + 1) + s; P.setXYZ(k, a.x + nx * r, a.y + ny * r, a.z + nz * r); N.setXYZ(k, nx, ny, nz); } } P.needsUpdate = N.needsUpdate = true; }
  dispose() { this.m.removeFromParent(); this.g.dispose(); }
}
const VERT = amp => `varying vec3 vN,vV;varying vec2 vUv;uniform float uTime;${NOISE}void main(){vUv=uv;vec3 p=position;float d=vn3(vec3(cos(uv.x*6.2832)*1.4,sin(uv.x*6.2832)*1.4,uv.y*7.-uTime*9.))-.5;p+=normal*d*${amp.toFixed(3)}*(.3+uv.y);vN=normalize(normalMatrix*normal);vec4 v=modelViewMatrix*vec4(p,1.);vV=v.xyz;gl_Position=projectionMatrix*v;}`;
const mk = (fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime, ...o.u }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERT(o.amp ?? .1), fragmentShader: `varying vec3 vN,vV;varying vec2 vUv;uniform float uTime;${o.d || ''}${NOISE}void main(){float nv=abs(dot(normalize(-vV),normalize(vN)));vec3 q=vec3(cos(vUv.x*6.2832),sin(vUv.x*6.2832),0.);${fs}}` });
/** Four tones of a flame, rim to heart. */
export const TONES = { red: [[1.5, .13, .012], [3.2, .66, .05], [4.2, 1.95, .26], [4.6, 3.7, 1.8]], blue: [[.012, .07, 1.1], [.04, .46, 2.9], [.4, 1.7, 3.8], [2.3, 3.5, 4.3]] };
/** Tones for a flame of any colour. */
export function tones(t) { const c = Array.isArray(t) ? t : [t.r, t.g, t.b], m = Math.max(...c, .001), n = c.map(x => Math.max(x / m, .02)), w = (a, b, k) => n.map(x => lerp(x ** a, 1, b) * k); return [w(1.9, 0, 1.4), w(1.2, .02, 3), w(1, .25, 3.8), w(1, .7, 4.4)]; }
const PAINT = 'vec3 c=mix(uC[0],uC[1],smoothstep(.27,.31,h));c=mix(c,uC[2],smoothstep(.51,.55,h));c=mix(c,uC[3],smoothstep(.78,.82,h));gl_FragColor=vec4(c,1.);', pal = t => ({ value: t.map(c => V(...c)) });
/** Strokes left by hands and flying spells: flame, streaks of wind, a thread of lightning. uv.y runs from the head (0) to the tail (1). */
export function strokeMats() {
  const fire = t => mk(`float n=vn3(q*1.3+vec3(0.,0.,vUv.y*6.-uTime*9.))*.65+vn3(q*3.+vec3(4.,0.,vUv.y*13.-uTime*15.))*.35;float h=1.12-vUv.y*1.05+(n-.5)*1.15-(1.-nv)*.42;if(h<.12)discard;${PAINT}`, { amp: .22, u: { uC: pal(t) }, d: 'uniform vec3 uC[4];' });
  return { flameRed: fire(TONES.red), flameBlue: fire(TONES.blue),
    breeze: mk('float n=vn3(q*1.1+vec3(0.,0.,vUv.y*2.2-uTime*5.)),b=vn3(q*3.4+vec3(2.,0.,vUv.y*2.6-uTime*7.));float a=smoothstep(.44,.50,n*.55+b*.45+(1.-nv)*.10)*smoothstep(1.,.55,vUv.y)*.92;if(a<.01)discard;vec3 c=mix(vec3(.55,.86,1.02),vec3(1.4,1.55,1.58),smoothstep(.50,.56,n*.5+b*.5));gl_FragColor=vec4(c*a,a*.9);', { amp: .05 }),
    volt: mk('float a=smoothstep(1.,.2,vUv.y);vec3 c=mix(vec3(.5,.8,3.2),vec3(3.4,3.8,5.),step(.55,nv));gl_FragColor=vec4(c*a,a*.6);', { amp: .10 }) };
}
/** uL: length in widths; uF: how far the stream has reached; uB: where it has already left; uK: strength; uS: speed. */
const river = t => mk(`float y=vUv.y*uL,n=vn3(q*1.2+vec3(uX,0.,y*.8-uTime*uS))*.58+vn3(q*2.6+vec3(4.,uX,y*1.7-uTime*uS*1.7))*.42;float h=1.06+(n-.5)*1.5-(1.-nv)*(1.02+.25*vUv.y)-vUv.y*vUv.y*.18-smoothstep(uF-.28,uF+.02,vUv.y+(n-.5)*.3)*1.4-smoothstep(uB+.02,uB-.25,vUv.y+(n-.5)*.3)*1.4-(1.-uK)*.9;if(h<.12)discard;${PAINT}`, { amp: .32, u: { uC: pal(t), uL: { value: 8 }, uF: { value: 0 }, uB: { value: -1 }, uK: { value: 1 }, uS: { value: 11 }, uX: { value: Math.random() * 9 } }, d: 'uniform vec3 uC[4];uniform float uL,uF,uB,uK,uS,uX;' });
/** A river of drawn flame: two ragged tubes, one inside the other. set() it every frame; forgotten, it leaves the nozzle and burns out. */
export class River {
  constructor(own) { this.t = [0, 1].map(i => { const t = new Tube(own, river(TONES.red), 22, 14); t.m.renderOrder = 8 + i; return t; }); this.a = V(); this.d = V(); this.w = V(); this.u = V(); this.reset(); }
  reset() { this.k = 0; this.f = 0; this.b = -1; this.on = 0; this.age = 0; this.idle = false; this.len = 1; this.r0 = this.r1 = .1; this.t.forEach(t => { t.m.visible = true; }); }
  /** o: len, r0, r1, speed, tint, k */
  set(a, d, o) { const n = !this.age; this.a.copy(a); this.d.lerp(d, n ? 1 : .5).normalize(); this.len = n ? o.len : lerp(this.len, o.len, .4); this.r0 = o.r0; this.r1 = o.r1; this.sp = o.speed || 30; this.want = o.k ?? 1; this.on = 2; const c = o.tint ? tones(o.tint) : HUE.on ? TONES.blue : TONES.red; for (const t of this.t) { const u = t.m.material.uniforms; c.forEach((x, i) => u.uC.value[i].set(...x)); u.uS.value = Math.min(18, 5 + this.sp * .2); } }
  /** false once it is out */
  step(dt) {
    const live = this.on > 0; this.on--; this.age += dt || 1e-4; this.k = damp(this.k, live ? this.want : 0, live ? 14 : 5, dt); const v = dt * this.sp * 1.7 / Math.max(1.5, this.len); this.f = Math.min(1.35, this.f + v); if (!live) this.b = Math.max(this.b, 0) + v; if (!live && (this.k < .05 || this.b > 1.2)) { this.idle = true; this.t.forEach(t => { t.m.visible = false; }); return false; }
    const g = G.uTime.value, { a, d, len, w, u } = this; w.crossVectors(d, Math.abs(d.y) > .9 ? FX : UP).normalize(); u.crossVectors(w, d);
    this.t.forEach((t, i) => { const q = t.m.material.uniforms; q.uL.value = Math.min(16, len / Math.max(.3, (this.r0 + this.r1) * .5) * .4 + 2); q.uF.value = this.f * (i ? .92 : 1); q.uB.value = this.b; q.uK.value = Math.min(1, this.k / Math.max(.2, this.want)); const s = (i ? .60 : 1.12) * (.35 + .65 * this.k); t.set((x, o) => { const z = x * len, m = x * Math.max(this.r0, this.r1) * .26; o.copy(a).addScaledVector(d, z).addScaledVector(w, Math.sin(z * .55 - g * 15 + i) * m).addScaledVector(u, Math.cos(z * .47 - g * 13 + i) * m); }, x => lerp(this.r0, this.r1, x ** .72) * (.9 + .2 * Math.sin(x * len * .8 - g * 24)) * s * Math.min(1, x * 14 + .5)); });
    return true;
  }
  dispose() { this.t.forEach(t => { t.m.material.dispose(); t.dispose(); }); }
}
