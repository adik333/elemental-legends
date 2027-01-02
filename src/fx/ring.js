// A coil of real-looking fire that turns around the hands: thin burning threads with ragged tongues, additive, no outlines.
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import { V, damp, rand, TAU, HUE } from '../core/util.js';
import { T } from './particles.js';

const N = 26, SEG = 48; let geo = null;
function strips() {
  if (geo) return geo; const p = [], a = [], I = [];
  for (let i = 0; i < N; i++) for (let s = 0; s <= SEG; s++) for (let v = 0; v < 3; v++) { p.push(s / SEG, v - 1, i); const o = i * 7.31; a.push((Math.sin(o * 12.9) * 43758.5 % 1 + 1) % 1, (Math.sin(o * 78.2 + 1) * 24634.6 % 1 + 1) % 1); }
  for (let i = 0; i < N; i++) for (let s = 0; s < SEG; s++) for (let v = 0; v < 2; v++) { const k = (i * (SEG + 1) + s) * 3 + v; I.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); }
  geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('aR', new THREE.Float32BufferAttribute(a, 2)); geo.setIndex(I); return geo;
}
const mat = () => new THREE.ShaderMaterial({
  uniforms: { uTime: G.uTime, uK: { value: 0 }, uR: { value: .3 }, uH: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec2 aR;varying vec3 vP;varying vec2 vR;uniform float uTime,uK,uR;${NOISE}
  vec3 at(float u){float d=uTime*(3.2+aR.x*2.6),a=position.z*2.399+u*(1.3+2.6*aR.y)-d;vec2 c=vec2(cos(a),sin(a));
   float r=uR*(.62+.62*aR.x)*(.55+.45*uK);r+=(vn3(vec3(c*1.5,uTime*1.7+position.z))-.5)*uR*.85+(vn3(vec3(c*4.,uTime*3.1+position.z*3.))-.5)*uR*.30;
   float z=(aR.y-.5)*uR*.9+(vn3(vec3(c*1.8+9.,uTime*1.4+position.z))-.5)*uR*.9;return vec3(c*r,z);}
  void main(){float u=position.x,v=position.y;vec3 p=at(u),q=at(u+.02);vec4 A=modelViewMatrix*vec4(p,1.),B=modelViewMatrix*vec4(q,1.);vec2 t=normalize(B.xy-A.xy+1e-5),n=vec2(-t.y,t.x);vec2 c=(modelViewMatrix*vec4(0.,0.,0.,1.)).xy;if(dot(n,A.xy-c)<0.)n=-n;
   float w=uR*(.10+.24*aR.y*aR.y)*sin(3.1416*min(1.,u*1.02))*(.4+.6*uK);A.xy+=n*w*(v>0.?v*1.5:v*.5);A.y+=max(v,0.)*w*.6;vP=vec3(u,v,position.z);vR=aR;gl_Position=projectionMatrix*A;}`,
  fragmentShader: `varying vec3 vP;varying vec2 vR;uniform float uTime,uK,uH;${NOISE}
  void main(){float u=vP.x,v=vP.y,t=uTime,s=vP.z*5.3;float e=sin(3.1416*clamp(u,0.,1.));
   float wob=(vn3(vec3(u*5.-t*1.2,s,t*1.4))-.5)*1.3,y=v+wob*(.35+.5*abs(v));
   float fil=vn3(vec3(u*4.-t*1.0,y*7.,s+t*.6))*.55+vn3(vec3(u*9.-t*2.1,y*17.,s*2.+t))*.45;float n=vn3(vec3(u*8.-t*2.2,y*2.2,s+t*1.8));
   float edge=smoothstep(1.,.25,abs(v)+(n-.5)*.7)*pow(e,.7);float h=edge*(smoothstep(.40,.86,fil)*1.25+.16*n)*smoothstep(.20,.62,n+.18*e);if(h<.012)discard;float q=clamp(h,0.,1.2);
   vec3 c=vec3(1.5,.24,.018)*q+vec3(2.2,.88,.10)*q*q*q+vec3(1.5,1.2,.6)*pow(q,7.);if(uH>.5)c=c.zyx*vec3(1.2,.8,1.)+vec3(0.,.12,.2)*q;
   gl_FragColor=vec4(c*uK,smoothstep(.1,1.,h)*.12*uK);}` });
export class Coil {
  constructor(game) { this.g = game; this.m = new THREE.Mesh(strips(), mat()); this.m.frustumCulled = false; this.m.renderOrder = 9; this.m.layers.set(LAYER.FX); this.m.visible = false; this.k = 0; this.p = V(); this.q = new THREE.Quaternion(); game.fx.group.add(this.m); }
  /** a, b: the palms; dir: where the hero looks; k: wanted power 0..1; vel: speed of the body */
  set(dt, a, b, dir, k, vel) {
    this.k = damp(this.k, k, k > this.k ? 5 : 8, dt); if (this.k < .02) { this.m.visible = false; return; } const w = this._w ||= V(), F = this.g.fx, u = this.m.material.uniforms; w.lerpVectors(a, b, .5).addScaledVector(dir, .10); if (!this.m.visible) this.p.copy(w); this.m.visible = true; this.p.lerp(w, 1 - Math.exp(-dt * 24));
    const M = this._m ||= new THREE.Matrix4(), t = G.uTime.value, d = this._d ||= V(); d.copy(dir); d.y += .22 + Math.sin(t * .9) * .16; M.lookAt(d, w.set(0, 0, 0), THREE.Object3D.DEFAULT_UP); this.q.setFromRotationMatrix(M); this.m.quaternion.copy(this.q); this.m.position.copy(this.p); const R = .34 + .14 * this.k; u.uK.value = this.k; u.uR.value = R; u.uH.value = HUE.on ? 1 : 0;
    for (let n = dt * 46 * this.k * F.k; n > 0 && Math.random() < n; n--) { const s = rand(TAU), r = R * rand(.7, 1.15); w.set(Math.cos(s) * r, Math.sin(s) * r, rand(-.1, .1)).applyQuaternion(this.q).add(this.p); const sp = this._s ||= V(); sp.set(Math.sin(s), -Math.cos(s), rand(-.5, .5)).applyQuaternion(this.q).multiplyScalar(rand(.5, 1.6)); F.p.emit(w.x, w.y, w.z, sp.x + vel.x * .9, sp.y + rand(.1, .8), sp.z + vel.z * .9, rand(.5, 1.5), rand(.008, .018), .003, T.GLOW, [6, 2.2, .35, 1], [2.4, .35, .03, 0], -.5, 1.2, 1, .22); }
    for (let n = dt * 30 * this.k * F.k; n > 0 && Math.random() < n; n--) { const s = rand(TAU), r = R * rand(.8, 1.1), sp = this._s ||= V(); w.set(Math.cos(s) * r, Math.sin(s) * r, rand(-.08, .08)).applyQuaternion(this.q).add(this.p); sp.set(Math.sin(s), -Math.cos(s), 0).applyQuaternion(this.q).multiplyScalar(rand(1.2, 2.2)); F.p.emit(w.x, w.y, w.z, sp.x + vel.x * .9, sp.y + .4, sp.z + vel.z * .9, rand(.16, .34), .05, rand(.10, .17), Math.random() < .5 ? T.FLAME : T.FLAME2, [2.6, .95, .16, .8], [1.5, .22, .02, 0], -.3, 1, 1); }
    F.light(this.p, 0xff8a3a, (.34 + Math.sin(t * 17) * .1 + Math.sin(t * 29) * .08) * this.k, 6.5, .6);
  }
  dispose() { this.m.removeFromParent(); this.m.material.dispose(); }
}
