// Water surface with refraction, screen-space reflection, shoreline foam, interactive ripples and freezing.
import * as THREE from 'three';
import { NOISE, ATMOS_PARS, SKY_FULL, atmosUniforms, G } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';

export const ICE_MAX = 16, RIP_MAX = 10;
const FRAG = /* glsl */`
uniform sampler2D tSceneColor,tSceneDepth;uniform vec2 uScreen,uNearFar;uniform float uTime,uWave,uSSR;uniform vec3 uDeep,uShallow,uAbs,uFoamC;uniform vec4 uIce[${ICE_MAX}],uRip[${RIP_MAX}];uniform vec2 uFlow;uniform mat4 projectionMatrix;
varying vec3 vW,vV;varying float vH;
${NOISE}${ATMOS_PARS}${SKY_FULL}
float lin(float d){float n=uNearFar.x,f=uNearFar.y;return 2.*n*f/(f+n-(d*2.-1.)*(f-n));}
float wn(vec2 p){return vn(p)+.5*vn(p*2.1+7.)+.25*vn(p*4.3+3.);}
void main(){
 vec2 p=vW.xz;vec2 fl=uFlow*uTime;float e=.12;float dist=length(vV);float lod=smoothstep(90.,15.,dist);
 vec2 a=p*.55-fl*.55+uTime*vec2(.22,.13),b=p*1.5-fl*1.5-uTime*vec2(.31,-.24);
 float h0=wn(a)*1.2+wn(b)*.42;vec2 g=vec2(wn(a+vec2(e,0.))*1.2+wn(b+vec2(e*2.7,0.))*.42-h0,wn(a+vec2(0.,e))*1.2+wn(b+vec2(0.,e*2.7))*.42-h0)/e;
 g*=(.12+.16*uWave)*mix(.35,1.,lod);
 float ripF=0.;for(int i=0;i<${RIP_MAX};i++){vec4 r=uRip[i];if(r.w<=0.)continue;float t=uTime-r.z;vec2 q=p-r.xy;float d=length(q);float w=sin((d-t*5.)*4.)*exp(-abs(d-t*5.)*1.1)*exp(-t*1.1)*r.w;g+=q/(d+.01)*w*.9;ripF+=abs(w)*exp(-t*1.5);}
 vec3 N=normalize(vec3(-g.x,1.,-g.y));vec3 D=normalize(vW-cameraPosition);
 vec2 suv=gl_FragCoord.xy/uScreen;float zw=-vV.z;float zd=lin(texture2D(tSceneDepth,suv).x);float th=max(zd-zw,0.);
 vec2 ru=suv+N.xz*.06*clamp(th*.5,0.,1.)/(1.+zw*.03);float zr=lin(texture2D(tSceneDepth,ru).x);if(zr<zw){ru=suv;zr=zd;}
 vec3 refr=texture2D(tSceneColor,ru).rgb;if(any(isnan(refr)))refr=vec3(0.);refr=min(refr,vec3(60.));float T=max(zr-zw,0.);float wd=T*max(-D.y,.12);
 vec3 tr=exp(-uAbs*T*.55);vec3 body=mix(uShallow,uDeep,1.-exp(-wd*.35));float sunl=max(uSunDir.y,.08);
 vec3 col=refr*tr+body*(1.-tr)*(uSunCol*sunl*.5+uZenith*.6+uHorizon*.3+uFlash);
 // caustic glimmer in the shallows
 float cs=pow(max(1.-abs(wn(p*1.8+uTime*.35)-.87)*2.2,0.),6.);col+=refr*max(cs,0.)*uSunCol*.6*exp(-wd*1.2)*smoothstep(.05,.5,wd);
 float F=.02+.98*pow(1.-clamp(dot(-D,N),0.,1.),5.);vec3 R=reflect(D,N);R.y=abs(R.y);
 vec3 refl=skyFull(R,0.);
 if(uSSR>.5){vec3 vp=vV;vec3 vr=normalize((viewMatrix*vec4(R,0.)).xyz);float st=.35;vec3 q=vp;
  for(int i=0;i<18;i++){q+=vr*st;st*=1.28;vec4 c=projectionMatrix*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.||c.w<0.)break;float zs=lin(texture2D(tSceneDepth,u).x);float df=-q.z-zs;if(df>0.&&df<st*1.6){vec2 ed=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(1.),vec2(.88),u);refl=mix(refl,min(texture2D(tSceneColor,u).rgb,vec3(6.)),ed.x*ed.y);break;}}}
 col=mix(col,refl,F*.92);
 vec3 H=normalize(uSunDir-D);col+=uSunCol*(pow(max(dot(N,H),0.),420.)*9.+pow(max(dot(N,H),0.),60.)*.22)*smoothstep(0.,.08,uSunDir.y);
 float fn=wn(p*2.6-fl*2.6+uTime*.3)/1.75;float shore=smoothstep(.75,.0,th*max(-D.y,.25)*1.6);
 float foam=shore*smoothstep(.35,.62,fn+shore*.35)+smoothstep(.62,1.15,vH+fn*.35)*uWave*.8*smoothstep(.45,.7,fn)+ripF*.35*smoothstep(.4,.7,fn);
 col=mix(col,uFoamC*(uSunCol*sunl*.55+uHorizon*.45+uFlash),clamp(foam,0.,.9));
 float al=smoothstep(.0,.12,th);
 float ic=0.;for(int i=0;i<${ICE_MAX};i++){vec4 r=uIce[i];if(r.w<=0.)continue;float d=distance(p,r.xy)+ (vn(p*1.4)-.5)*1.3+(vn(p*5.)-.5)*.4;ic=max(ic,smoothstep(r.z+.12,r.z-.12,d)*r.w);}
 if(ic>.01){vec2 ci=p*.8;float v1=9.,v2=9.;vec2 fi=floor(ci);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 gg=vec2(x,y);vec2 r=gg+h22(fi+gg)-fract(ci);float d=dot(r,r);if(d<v1){v2=v1;v1=d;}else if(d<v2)v2=d;}
  float ck=smoothstep(.07,.0,sqrt(v2)-sqrt(v1));float fr=fbm(p*2.);vec3 ice=mix(vec3(.10,.30,.42),vec3(.55,.78,.9),fr*.8+ck*.5);vec3 iN=normalize(vec3((fr-.5)*.18,1.,(vn(p*3.)-.5)*.18));
  ice=ice*(uSunCol*sunl*.6+uHorizon*.45+uZenith*.4)+skyBase(reflect(D,iN))*(.12+.7*pow(1.-clamp(dot(-D,iN),0.,1.),4.))+uSunCol*pow(max(dot(iN,H),0.),160.)*3.;col=mix(col,ice,ic);al=max(al,ic);}
 col=applyFog(col,cameraPosition,D,dist);gl_FragColor=vec4(col,al);
}`;
export class Water {
  constructor(def, shared, q) {
    this.y = def.water; this.amp = def.waves ?? .08; const wc = def.waterCol || {};
    const C = v => ({ value: new THREE.Color(v) });
    this.u = { ...atmosUniforms(), ...shared, uWave: { value: this.amp > .15 ? 1 : this.amp * 3 }, uAmp: { value: this.amp }, uSSR: { value: q.ssr ? 1 : 0 }, uDeep: C(wc.deep ?? 0x06303a), uShallow: C(wc.shallow ?? 0x2f8f8a), uAbs: { value: new THREE.Vector3(...(wc.abs ?? [.55, .2, .16])) }, uFoamC: C(0xeaf6f8), uFlow: { value: new THREE.Vector2(...(def.flow ?? [0, 0])) }, uIce: { value: Array.from({ length: ICE_MAX }, () => new THREE.Vector4()) }, uRip: { value: Array.from({ length: RIP_MAX }, () => new THREE.Vector4()) } };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, fragmentShader: FRAG, vertexShader: `uniform float uTime,uAmp;uniform vec4 uIce[${ICE_MAX}];varying vec3 vW,vV;varying float vH;
      void main(){vec4 w=modelMatrix*vec4(position,1.);float t=uTime;vec2 p=w.xz;float h=sin(p.x*.21+t*.9)*.5+sin(p.y*.17-t*1.1+p.x*.09)*.5+sin((p.x+p.y)*.43+t*1.7)*.22;
      float ic=0.;for(int i=0;i<${ICE_MAX};i++)ic=max(ic,uIce[i].w*smoothstep(uIce[i].z+2.,uIce[i].z,distance(p,uIce[i].xy)));
      vH=h*.8*(1.-ic);w.y+=h*uAmp*(1.-ic)+ic*.06;vW=w.xyz;vec4 v=viewMatrix*w;vV=v.xyz;gl_Position=projectionMatrix*v;}` });
    // radial grid: dense near the player, reaching the horizon
    const g = new THREE.BufferGeometry(), rings = 72, segs = 96, P = [], I = [];
    for (let r = 0; r <= rings; r++) { const R = r === 0 ? 0 : .5 * r + 900 * (r / rings) ** 5; for (let s = 0; s <= segs; s++) { const a = s / segs * Math.PI * 2; P.push(Math.cos(a) * R, 0, Math.sin(a) * R); } }
    for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) { const a = r * (segs + 1) + s, b = a + segs + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.layers.set(LAYER.FX); this.mesh.renderOrder = -10; this.mesh.position.y = this.y; this.ri = 0; this.ice = [];
  }
  /** Visual + gameplay surface height at a point. */
  surface(x, z, t = G.uTime.value) { return this.y + (Math.sin(x * .21 + t * .9) * .5 + Math.sin(z * .17 - t * 1.1 + x * .09) * .5 + Math.sin((x + z) * .43 + t * 1.7) * .22) * this.amp; }
  ripple(x, z, amp = 1) { this.u.uRip.value[this.ri++ % RIP_MAX].set(x, z, G.uTime.value, amp); }
  freeze(x, z, r, life = 22) { if (this.ice.length >= ICE_MAX) this.ice.shift(); this.ice.push({ x, z, r, life, k: 0 }); }
  iceAt(x, z) { for (const i of this.ice) if (i.k > .4 && Math.hypot(x - i.x, z - i.z) < i.r) return true; return false; }
  update(dt, p) {
    this.mesh.position.x = Math.round(p.x); this.mesh.position.z = Math.round(p.z);
    for (const i of this.ice) { i.life -= dt; i.k = Math.min(1, i.k + dt * 2.5, Math.max(0, i.life / 2)); }
    this.ice = this.ice.filter(i => i.life > 0); this.u.uIce.value.forEach((v, k) => { const i = this.ice[k]; i ? v.set(i.x, i.z, i.r * Math.min(1, .3 + i.k), i.k) : v.set(0, 0, 0, 0); });
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
/** Falling sheet of water between two heights. */
export function waterfallMesh(w, h, depth = 2.5) {
  const g = new THREE.PlaneGeometry(w, 1, 14, 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = .5 - p.getY(i), x = p.getX(i); p.setXYZ(i, x * (1 - t * .08), -h * t * t * .25 - h * t * .75, depth * Math.sqrt(t) + Math.sin(x * 1.7) * .25); }
  g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({ uniforms: atmosUniforms(), transparent: true, side: THREE.DoubleSide, depthWrite: false, vertexShader: 'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 vUv;varying vec3 vW;uniform float uTime;${NOISE}${ATMOS_PARS}void main(){float W=${w.toFixed(1)},H=${h.toFixed(1)};vec2 p=vec2(vUv.x*W,(vUv.y)*H);float s=vn(vec2(p.x*2.2,p.y*.28+uTime*3.6))*.6+vn(vec2(p.x*6.,p.y*.6+uTime*5.5))*.4;s=pow(s,1.4);float e=smoothstep(0.,.08,vUv.x)*smoothstep(1.,.92,vUv.x);
    vec3 lit=uSunCol*max(uSunDir.y,.1)*.55+uHorizon*.45+uZenith*.25;vec3 c=mix(vec3(.12,.33,.38),vec3(.95,1.,1.),smoothstep(.2,.75,s+(1.-vUv.y)*.18))*lit;vec3 D=vW-cameraPosition;c=applyFog(c,cameraPosition,normalize(D),length(D));gl_FragColor=vec4(c,e*(.55+.45*s)*smoothstep(0.,.05,vUv.y+s*.1));}` });
  const mesh = new THREE.Mesh(g, m); mesh.layers.set(LAYER.FX); mesh.renderOrder = -8; return mesh;
}
