// Ray-marched fire: true volumes of burning gas for torrents, pillars and fireballs. Light, smoke and heat come from one density field.
import * as THREE from 'three';
import { G, atmosUniforms, ATMOS_PARS } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import { V, clamp, damp, lerp, HUE } from '../core/util.js';

/** Tiling 3D noise. r: billowing turbulence, g: fine detail. */
let N3 = null;
export function noise3D(n = 48) {
  if (N3) return N3; const lat = (f, seed) => { const a = new Float32Array(f * f * f); let s = seed >>> 0; for (let i = 0; i < a.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = s / 4294967296; } return (x, y, z) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const q = (a_, b, c) => a[(a_ % f) + f * ((b % f) + f * (c % f))]; const L = (p, r, t) => p + (r - p) * t; return L(L(L(q(i, j, k), q(i + 1, j, k), u), L(q(i, j + 1, k), q(i + 1, j + 1, k), u), v), L(L(q(i, j, k + 1), q(i + 1, j, k + 1), u), L(q(i, j + 1, k + 1), q(i + 1, j + 1, k + 1), u), v), w); }; };
  const O = [[3, 1], [6, 2], [12, 3], [24, 4]].map(([f, s]) => lat(f, s * 7919)), P = [[9, 5], [18, 6]].map(([f, s]) => lat(f, s * 6007)), d = new Uint8Array(n * n * n * 2); let o = 0;
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n, z = k / n; let v = 0, a = .55; for (const f of O) { v += a * (1 - Math.abs(f(x, y, z) * 2 - 1)); a *= .5; } let w = 0; a = .62; for (const f of P) { w += a * f(x, y, z); a *= .6; } d[o++] = clamp((v - .28) * 1.45) * 255; d[o++] = clamp(w) * 255; }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return N3 = t;
}
const COMMON = /* glsl */`
precision highp sampler3D;
varying vec3 vL,vV;uniform vec3 uCamL,uTint,uSunL,uBox,uOff;uniform sampler3D tN;uniform sampler2D tSceneDepth;uniform vec2 uScreen,uNearFar;uniform float uTime,uI,uK,uSeed;
${ATMOS_PARS}
float lin(float d){float n=uNearFar.x,f=uNearFar.y;return 2.*n*f/(f+n-(d*2.-1.)*(f-n));}
vec3 ramp(float h){h=clamp(h,0.,1.);return pow(max(uTint,vec3(.004)),vec3(2.3*(1.-h)+.66))*(.09+pow(h,1.8))*uI;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
bool box(vec3 o,vec3 d,vec3 a,vec3 b,out float t0,out float t1){vec3 i=1./d,x=(a-o)*i,y=(b-o)*i,m=min(x,y),n=max(x,y);t0=max(max(m.x,m.y),m.z);t1=min(min(n.x,n.y),n.z);t0=max(t0,0.);return t1>t0;}
`;
const VERT = 'varying vec3 vL,vV;uniform vec3 uBox;uniform vec3 uOff;void main(){vL=position*uBox+uOff;vec4 v=modelViewMatrix*vec4(vL,1.);vV=v.xyz;gl_Position=projectionMatrix*v;}';
const mk = (shared, steps, body, extra) => new THREE.ShaderMaterial({ defines: { STEPS: steps }, uniforms: { ...atmosUniforms(), ...shared, tN: { value: noise3D() }, uCamL: { value: V() }, uSunL: { value: V() }, uTint: { value: new THREE.Color(1, .34, .07) }, uI: { value: 6 }, uK: { value: 1 }, uSeed: { value: 0 }, uBox: { value: V(1, 1, 1) }, uOff: { value: V() }, ...extra }, transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERT, fragmentShader: COMMON + body });

/** A roaring stream along +z: narrow at the hands, swelling with distance. */
const STREAM = /* glsl */`
uniform float uLen,uR0,uR1,uFront,uTail,uSp;
void main(){vec3 rd=normalize(vL-uCamL);float RM=uBox.x*.5;float t0,t1;if(!box(uCamL,rd,vec3(-RM,-RM,uOff.z-uBox.z*.5),vec3(RM,RM,uOff.z+uBox.z*.5),t0,t1))discard;
 float zs=lin(texture2D(tSceneDepth,gl_FragCoord.xy/uScreen).x)*length(vV)/max(-vV.z,.001);t1=min(t1,zs);if(t1<=t0)discard;
 float dt=(t1-t0)/float(STEPS),t=t0+dt*ign(gl_FragCoord.xy+fract(uTime)*61.);vec3 col=vec3(0.);float T=1.;
 for(int i=0;i<STEPS;i++){vec3 p=uCamL+rd*t;t+=dt;float z=p.z,u=clamp(z/uLen,0.,1.);if(z<-.2||z>uLen*1.12)continue;
  float R=mix(uR0,uR1,pow(u,.72));float f=.52/mix(uR0*1.6,uR1,sqrt(u)*.8+.2);float tw=z*.10-uTime*1.8;float c=cos(tw),s=sin(tw);vec2 q=mat2(c,s,-s,c)*p.xy;
  vec3 np=vec3(q*f*.52,z*f*.30-uTime*uSp*f*.30+uSeed);vec2 n=texture(tN,np).rg;float n2=texture(tN,np*2.9+vec3(.3,.1,-uTime*uSp*f*.22)).r;
  float r=length(p.xy)/R;float d=.94-r*1.08+(n.r-.50)*(1.0+u*1.5)+(n2-.5)*(.42+.5*u);
  d-=smoothstep(uFront-R*1.6,uFront+R*.4,z)*2.2;d-=smoothstep(uTail+R*1.2,uTail-R*.4,z)*2.2;if(d<=0.)continue;
  float h=min(d,1.15)*(.92-.22*u)+(1.-smoothstep(0.,.5,r))*.36*(1.-u*.45)-(n2-.35)*(.50+.3*u);float dens=smoothstep(0.,.34,d)*smoothstep(.5,3.2,t);float a=1.-exp(-dens*dt/R*(3.4+1.6*u)*uK);
  vec3 e=ramp(h);float sm=smoothstep(.34,.05,h);vec3 sk=vec3(.055,.046,.044)*(uHorizon*.8+uSunCol*.5);
  col+=T*a*mix(e,sk+e*.5,sm*.65);T*=1.-a;if(T<.02)break;}
 float A=1.-T;if(A<.004)discard;gl_FragColor=vec4(col*uK,A*min(1.,uK));}`;

/** A bursting ball of fuel that boils outward, reddens and rolls into smoke. uT runs 0..1. */
const BLAST = /* glsl */`
uniform float uT,uR;
float field(vec3 p,out float n2){float g=1.-pow(1.-min(uT*1.55,1.),3.2);float r=length(p)/uR;vec3 d=p/max(length(p),.001);vec3 np=p/uR*.62-d*g*.55+vec3(uSeed,uSeed*1.7-uT*.22,0.);float n=texture(tN,np).r;n2=texture(tN,np*2.7+d*uT*.3).r;return (g*.60+.06-r)*2.0+(n-.52)*1.75*(.7+uT*.5)+(n2-.5)*.62-smoothstep(.86,1.18,r)*3.;}
void main(){vec3 rd=normalize(vL-uCamL);vec3 B=uBox*.5;float t0,t1;if(!box(uCamL,rd,-B,B,t0,t1))discard;
 float b=dot(uCamL,rd),cc=dot(uCamL,uCamL)-B.x*B.x,q=b*b-cc;if(q<0.)discard;q=sqrt(q);t0=max(t0,-b-q);t1=min(t1,-b+q);
 float zs=lin(texture2D(tSceneDepth,gl_FragCoord.xy/uScreen).x)*length(vV)/max(-vV.z,.001);t1=min(t1,zs);if(t1<=t0)discard;
 float dt=(t1-t0)/float(STEPS),t=t0+dt*ign(gl_FragCoord.xy+fract(uTime)*61.);vec3 col=vec3(0.);float T=1.;float cool=1.-smoothstep(.05,.80,uT),fade=1.-smoothstep(.62,1.,uT);
 for(int i=0;i<STEPS;i++){vec3 p=uCamL+rd*t;t+=dt;float n2,m;float d=field(p,n2);if(d<=0.)continue;d=min(d,1.4);
  float h=d*(.42+.72*cool)-(1.-cool)*.50-(n2-.3)*.40+cool*.16;float a=1.-exp(-smoothstep(0.,.4,d)*smoothstep(.5,3.4,t)*dt/uR*7.5*fade);
  float l=clamp(1.-field(p+uSunL*uR*.16,m)*.75,.08,1.);vec3 sk=mix(vec3(.10,.082,.075),vec3(.20,.18,.17),uT)*(uHorizon*.55+uZenith*.25+uSunCol*1.5*l);
  vec3 e=h>0.?ramp(h):vec3(0.);col+=T*a*(e+sk*smoothstep(.30,-.05,h));T*=1.-a;if(T<.02)break;}
 float A=1.-T;if(A<.004)discard;gl_FragColor=vec4(col,A);}`;

const BOX = new THREE.BoxGeometry(1, 1, 1), Z = V(0, 0, 1);
export class Volumes {
  constructor(game, group) { this.g = game; this.group = group; const st = { low: 14, medium: 24, high: 34, ultra: 48 }[game.qName] || 20; this.steps = st; this.streams = []; this.blasts = []; this.inv = new THREE.Matrix4(); }
  _mesh(mat) { const m = new THREE.Mesh(BOX, mat); m.layers.set(LAYER.FX); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; this.group.add(m); return m; }
  setSteps(q) { const st = { low: 14, medium: 24, high: 34, ultra: 48 }[q] || 20; for (const s of [...this.streams, ...this.blasts]) { s.m.material.defines.STEPS = st; s.m.material.needsUpdate = true; } this.steps = st; }
  /** Claim a stream. Call .set() every frame while it burns; it dies out on its own once you stop. */
  stream(key) { let s = this.streams.find(q => q.key === key && q.on); if (s) return s; s = this.streams.find(q => !q.on); if (!s) { if (this.streams.length >= (this.steps < 20 ? 6 : 11)) return null; else { s = { m: this._mesh(mk(this.g.pipeline.shared, this.steps, STREAM, { uLen: { value: 1 }, uR0: { value: .2 }, uR1: { value: 1 }, uFront: { value: 0 }, uTail: { value: -9 }, uSp: { value: 20 } })) }; this.streams.push(s); } } const u = s.m.material.uniforms; Object.assign(s, { key, on: true, age: 0, front: 0, tail: -9, held: 0, k: 0, len: 10 }); u.uSeed.value = Math.random(); return s; }
  /** o: len, r0, r1, speed, tint, i (brightness) */
  feed(key, p, dir, o) { const s = this.stream(key); if (!s) return null; const u = s.m.material.uniforms; s.held = 2; s.m.position.copy(p); s.m.quaternion.setFromUnitVectors(Z, dir); s.len = damp(s.len, o.len, 9, this.g.dt || .016); if (s.age === 0) s.len = o.len; s.sp = o.speed; s.want = o.k ?? 1; u.uR0.value = o.r0; u.uR1.value = o.r1; u.uSp.value = o.speed; if (o.tint) Array.isArray(o.tint) ? u.uTint.value.set(...o.tint) : u.uTint.value.copy(o.tint); else HUE.on ? u.uTint.value.set(.006, .25, 1) : u.uTint.value.set(1, .34, .07); u.uI.value = (o.i ?? 6) * (HUE.on && !o.tint ? .62 : 1); return s; }
  /** One burst of flame. */
  blast(p, R, dur = 1.3, tint = null, i = 7) { let b = this.blasts.find(q => !q.on); if (!b) { if (this.blasts.length > 7) b = this.blasts.reduce((x, y) => y.t / y.dur > x.t / x.dur ? y : x); else { b = { m: this._mesh(mk(this.g.pipeline.shared, this.steps, BLAST, { uT: { value: 0 }, uR: { value: 1 } })) }; this.blasts.push(b); } } const u = b.m.material.uniforms; b.on = true; b.t = 0; b.dur = dur; b.R = R; b.m.position.copy(p); b.m.quaternion.identity(); HUE.on ? u.uTint.value.set(.006, .25, 1) : u.uTint.value.set(1, .34, .07); if (tint) u.uTint.value.copy(tint); u.uI.value = i * (HUE.on && !tint ? .62 : 1); u.uR.value = R; u.uSeed.value = Math.random(); u.uBox.value.setScalar(R * 2.5); u.uOff.value.set(0, 0, 0); return b; }
  update(dt) {
    const cam = this.g.camera.position, L = (m, u) => { m.updateMatrixWorld(true); this.inv.copy(m.matrixWorld).invert(); u.uCamL.value.copy(cam).applyMatrix4(this.inv); u.uSunL.value.copy(G.uSunDir.value).transformDirection(this.inv); };
    for (const s of this.streams) { if (!s.on) continue; const u = s.m.material.uniforms; s.age += dt || 1e-4; if (s.held > 0) { s.held--; s.front = Math.min(s.len * 1.1, s.front + s.sp * 1.7 * dt); s.k = damp(s.k, s.want, 14, dt); } else { if (s.tail < 0) s.tail = 0; s.tail += s.sp * 1.5 * dt; s.front = Math.min(s.len * 1.1, s.front + s.sp * dt); s.k = damp(s.k, s.tail > s.len * .5 ? 0 : s.k, 9, dt); if (s.tail > s.len || s.k < .03) { s.on = false; s.m.visible = false; continue; } } s.m.visible = true; const R = Math.max(u.uR0.value, u.uR1.value) * 1.75, fr = Math.min(s.front + R * .5, s.len * 1.12); u.uLen.value = s.len; u.uFront.value = s.front; u.uTail.value = s.tail; u.uK.value = s.k; u.uBox.value.set(R * 2, R * 2, fr + .4); u.uOff.value.set(0, 0, fr / 2 - .1); L(s.m, u); }
    for (const b of this.blasts) { if (!b.on) continue; b.t += dt; if (b.t >= b.dur) { b.on = false; b.m.visible = false; continue; } b.m.visible = true; b.m.position.y += dt * b.R * .22; const u = b.m.material.uniforms; u.uT.value = b.t / b.dur; L(b.m, u); }
  }
  clear() { for (const s of [...this.streams, ...this.blasts]) { s.on = false; s.m.visible = false; } }
}
