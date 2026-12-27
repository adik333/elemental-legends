// Air you can see: brush-stroke ribbons that whirl in funnels, cones, rings and globes. One draw call for a whole gale.
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import { rng } from '../core/util.js';

const SEG = 40, geos = new Map();
/** n flat strips; each carries phase, seed, width and speed of its own. */
function strips(n) {
  let g = geos.get(n); if (g) return g; g = new THREE.InstancedBufferGeometry(); const P = [], I = [], r = rng(n * 97 + 5), A = new Float32Array(n * 4);
  for (let i = 0; i <= SEG; i++) { P.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i < SEG) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  for (let i = 0; i < n; i++) A.set([(i + r() * .7) / n * Math.PI * 2 * 2.618, (i * .618 + r() * .1) % 1, r(), r()], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setIndex(I); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); geos.set(n, g); return g;
}
const PATH = {
  // a twister: strokes climb the funnel, which sways as it walks
  funnel: `vec3 path(float s){float h=fract(iA.y+uT*.20*(.7+.6*iA.w))*1.10+s*.05;float a=iA.x+s*uSpan*(.7+.5*iA.z)+uT*uSpin*(1.35-.5*h);float r=uR*(.13+.95*pow(max(h,0.),1.5))*(.72+.42*iA.z);float w=h*h;return vec3(cos(a)*r+sin(uT*2.1+h*4.)*uR*.16*w,h*uH,sin(a)*r+cos(uT*1.8+h*4.)*uR*.16*w);}
   float fade(float s){float h=fract(iA.y+uT*.20*(.7+.6*iA.w));return smoothstep(0.,.05,h)*smoothstep(1.,.80,h);}`,
  // a blast: strokes corkscrew down the barrel of the wind and spread
  cone: `vec3 path(float s){float q=uP*(.62+.5*iA.w)-s*(.30+.25*iA.z);q=max(q,0.);float z=q*uH;float r=uR*(.10+.90*pow(q,.8))*(.35+.75*iA.z);float a=iA.x+q*uSpan+uT*uSpin;return vec3(cos(a)*r,sin(a)*r,z);}
   float fade(float s){return smoothstep(0.,.10,uP*(.62+.5*iA.w)-s*(.30+.25*iA.z))*smoothstep(1.,.55,uP);}`,
  // a hoop that opens outward
  ring: `vec3 path(float s){float a=iA.x+s*uSpan*(.6+.6*iA.z)+uT*uSpin;float r=uR*uP*(.80+.26*iA.z);float c=iA.y*6.283+s*2.;return vec3(cos(a)*r,sin(c)*uH*(.3+.7*uP),sin(a)*r);}
   float fade(float s){return smoothstep(1.,.45,uP);}`,
  // a globe of racing threads
  ball: `vec3 path(float s){float a=iA.x+s*uSpan*(.7+.5*iA.z)+uT*uSpin*(.8+.5*iA.w);float t=(iA.y-.5)*2.7,ct=cos(t),st=sin(t),y=iA.x*3.;vec3 p=vec3(cos(a),sin(a)*st,sin(a)*ct);p.xz=mat2(cos(y),sin(y),-sin(y),cos(y))*p.xz;return p*uR*(.93+.14*iA.z);}
   float fade(float s){return 1.;}` };
const mats = {};
const vert = m => `attribute vec4 iA;varying vec3 vU;varying float vF;uniform float uTime,uT,uP,uR,uH,uW,uSpan,uSpin;${PATH[m]}
void main(){float s=position.x;vec3 a=path(s),b=path(s+.03);vec4 v=modelViewMatrix*vec4(a,1.);vec3 t=(modelViewMatrix*vec4(b,1.)).xyz-v.xyz;vec3 n=cross(t,v.xyz);float l=length(n);n=l>1e-6?n/l:vec3(0.);
 float w=uW*(.35+.9*iA.z*iA.w+.2*iA.z)*pow(sin(clamp(s,0.,1.)*3.1416),.65);v.xyz+=n*position.y*w;vU=vec3(s,position.y,iA.y*37.+iA.x);vF=fade(s);gl_Position=projectionMatrix*v;}`;
const FS = `varying vec3 vU;varying float vF;uniform float uTime,uA,uHot;uniform vec3 uC,uEdge;${NOISE}
void main(){float e=1.-abs(vU.y),n=vn(vec2(vU.x*5.+vU.z,vU.y*1.8+vU.z*3.)),b=vn(vec2(vU.x*3.-uTime*2.2+vU.z,vU.y*7.+vU.z));float d=e+(n-.55)*.85;float a=smoothstep(.10,.34,d)*smoothstep(0.,.12,vU.x)*smoothstep(1.,.70,vU.x)*(.45+.65*smoothstep(.25,.6,b));a*=vF*uA;if(a<.004)discard;
 vec3 c=mix(uEdge,uC,smoothstep(.22,.62,d))*(1.+uHot);gl_FragColor=vec4(c*a,a*(1.-uHot*.35));}`;
/** mode: funnel | cone | ring | ball. Returns { m, u, set(dt) } — set runs its own clock. */
export function wind(S, mode, o = {}) {
  const u = { uTime: G.uTime, uT: { value: Math.random() * 9 }, uP: { value: o.p ?? 1 }, uA: { value: o.a ?? 1 }, uR: { value: o.R ?? 1 }, uH: { value: o.H ?? 1 }, uW: { value: o.W ?? .2 }, uSpan: { value: o.span ?? 2.2 }, uSpin: { value: o.spin ?? 6 }, uC: { value: new THREE.Color(...(o.c || [1.45, 1.60, 1.62])) }, uEdge: { value: new THREE.Color(...(o.e || [.50, .80, 1.02])) }, uHot: { value: o.hot ?? 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: mats[mode] ||= vert(mode), fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const m = new THREE.Mesh(strips(o.n ?? 20), mat); m.frustumCulled = false; m.layers.set(LAYER.FX); m.renderOrder = 7; (o.parent || S.group).add(m);
  return { m, u, set(dt) { u.uT.value += dt; }, end() { m.removeFromParent(); mat.dispose(); } };
}
export const GALE = { white: { c: [1.45, 1.60, 1.62], e: [.50, .80, 1.02] }, fire: { c: [5.4, 2.9, .8], e: [2.6, .5, .05] }, blue: { c: [2.2, 4.2, 6.2], e: [.10, .55, 3.2] }, dark: { c: [2.6, 1.5, 4.2], e: [.35, .12, .8] } };
