// Flame jets: layered, ragged tongues of fire that stream out of a point, bend with inertia and roar with power.
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import { V, damp, clamp, lerp, HUE } from '../core/util.js';

let geo = null; const cone = () => geo ||= new THREE.CylinderGeometry(1, 1, 1, 22, 30, true).translate(0, .5, 0);
const mat = (inner, vm) => new THREE.ShaderMaterial({
  uniforms: { uTime: G.uTime, uL: { value: 1 }, uR: { value: .1 }, uK: { value: 0 }, uS: { value: Math.random() * 50 }, uB: { value: V() }, uH: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `varying float vT,vF;varying vec3 vP;uniform float uTime,uL,uR,uK,uS;uniform vec3 uB;${NOISE}
  void main(){float t=position.y;vec2 d=position.xz;float r=uR*(mix(.42,1.,smoothstep(0.,.20,t))*pow(max(0.,1.-t),.62)+.01)*${inner ? '.52' : '1.'};float a=atan(d.y,d.x);
   float n=vn3(vec3(d*1.6,t*4.-uTime*7.+uS))-.5,n2=vn3(vec3(d*3.+7.,t*9.-uTime*13.+uS))-.5;r*=1.+(n*1.3+n2*.7)*smoothstep(.02,.5,t);
   vec3 p=vec3(d.x*r,t*uL,d.y*r);p.xz+=vec2(sin(t*7.-uTime*17.+uS),cos(t*6.-uTime*15.+uS*1.7))*uR*.32*t*t*1.4;p+=uB*t*t;vP=vec3(cos(a),t*uL/uR*.32,sin(a));vT=t;
   vec4 mv=modelViewMatrix*vec4(p,1.);vec3 nn=normalize(normalMatrix*vec3(d.x,.12,d.y));vF=abs(dot(nn,normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `varying float vT,vF;varying vec3 vP;uniform float uTime,uK,uS,uH;${NOISE}
  void main(){float n=vn3(vP*vec3(1.7,1.,1.7)+vec3(0.,-uTime*6.5,uS))*.62+vn3(vP*vec3(4.,2.4,4.)+vec3(3.,-uTime*11.,uS))*.38;float h=1.-vT*1.02-(n-.42)*(.55+vT*1.1)-(1.-vF)*${inner ? '.18' : '.34'};h+=uK*.10;
   if(h<.02)discard;float e=vn3(vP*vec3(7.,3.2,7.)+vec3(uS,-uTime*15.,1.))-.5;h+=e*.16*vT;vec3 c=mix(mix(vec3(.85,.05,.006),vec3(2.3,.52,.035),smoothstep(.04,.30,h)),mix(vec3(3.0,1.35,.17),vec3(3.6,2.9,1.5),smoothstep(.55,.95,h)),smoothstep(.24,.62,h));
   if(uH>.5)c=mix(mix(vec3(.01,.05,.95),vec3(.03,.42,2.7),smoothstep(.04,.30,h)),mix(vec3(.25,1.35,3.4),vec3(1.9,3.0,3.9),smoothstep(.55,.95,h)),smoothstep(.24,.62,h));
   gl_FragColor=vec4(c*(.85+.35*uK),smoothstep(.02,${inner ? '.30' : '.26'},h)*${inner ? '1.' : '.92'}*smoothstep(0.,.05,vT+.012)*min(1.,uK*4.));}` });
const UP = V(0, 1, 0);
export class Jet {
  constructor(parent, vm = false) { this.g = new THREE.Group(); this.m = [mat(0, vm), mat(1, vm)].map((m, i) => { const o = new THREE.Mesh(cone(), m); o.frustumCulled = false; o.renderOrder = 6 + i; if (!vm) o.layers.set(LAYER.FX); this.g.add(o); return m; }); this.g.visible = false; this.k = 0; this.d = V(0, -1, 0); this.b = V(); this.q = new THREE.Quaternion(); parent.add(this.g); }
  /** p: nozzle, dir: unit stream direction, k: power 0..1, len/rad: size at full power, bend: world drift of the tip */
  set(dt, p, dir, k, len, rad, bend) {
    this.k = damp(this.k, k, k > this.k ? 11 : 7, dt); if (this.k < .015) { this.g.visible = false; this.d.copy(dir); return; } this.g.visible = true; this.d.lerp(dir, 1 - Math.exp(-dt * 16)).normalize(); this.g.position.copy(p); this.g.quaternion.setFromUnitVectors(UP, this.d);
    this.b.copy(bend || this.b.set(0, 0, 0)).applyQuaternion(this.q.copy(this.g.quaternion).invert()); for (const [i, m] of this.m.entries()) { const u = m.uniforms; u.uL.value = len * lerp(.25, 1, this.k) * (i ? .66 : 1); u.uR.value = rad * lerp(.5, 1, this.k); u.uK.value = this.k; u.uH.value = HUE.on; u.uB.value.copy(this.b).multiplyScalar(i ? .5 : 1); }
  }
  dispose() { this.g.removeFromParent(); this.m.forEach(m => m.dispose()); }
}
