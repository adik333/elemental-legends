// Photographed material sets (colour, normal, roughness, height, occlusion), packed on the GPU at load, and the triplanar material that uses them.
// If a picture cannot be read, a painted stand-in is baked instead.
import { loadPicture } from '../core/util.js';
import { loadExtras } from './extras.js';
import * as THREE from 'three';
import { G } from '../core/shaderlib.js';

const PN = /* glsl */`
float hh(vec2 p,float per){p=mod(p,per);vec3 q=fract(vec3(p.xyx)*.1031+.17);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hh2(vec2 p,float per){return vec2(hh(p,per),hh(p+vec2(37.,17.),per*1.));}
float n(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hh(i,per),hh(i+vec2(1,0),per),f.x),mix(hh(i+vec2(0,1),per),hh(i+vec2(1,1),per),f.x),f.y);}
float fb(vec2 p,float per){float a=.5,v=0.;for(int i=0;i<6;i++){v+=a*n(p,per);p*=2.;per*=2.;a*=.5;}return v;}
float rg(vec2 p,float per){float a=.5,v=0.;for(int i=0;i<6;i++){float r=1.-abs(n(p,per)*2.-1.);v+=a*r*r;p*=2.;per*=2.;a*=.5;}return v;}
vec4 vo(vec2 p,float per){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(hh(i+g,per),hh(i+g+.5,per));vec2 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=i+g;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),hh(id+.25,per),hh(id+.75,per));}
`;
// Each entry returns vec4(albedo linear, height).
const KINDS = {
  rock: `float w=fb(u*3.,3.);float r=rg(u*3.+w*.0,3.);float r2=rg(u*7.+vec2(3.),7.);float st=fb(vec2(u.x*3.,u.y*11.),33.*.0+3.);float line=1.-abs(n(u*4.+vec2(fb(u*8.,8.)*1.2),4.)*2.-1.);float crack=1.-smoothstep(.965,.998,line);float line2=1.-abs(n(u*9.+vec2(fb(u*16.,16.)*1.1)+4.,9.)*2.-1.);crack*=1.-.6*smoothstep(.97,.998,line2);
   float hgt=.18+.34*r+.2*r2+.3*fb(u*12.,12.);hgt*=mix(.62,1.,crack);
   vec3 c=mix(vec3(.17,.165,.175),vec3(.48,.455,.42),smoothstep(.2,.85,hgt));c=mix(c,vec3(.44,.34,.23),smoothstep(.45,.72,fb(u*3.+5.,3.))*.5);c=mix(c,vec3(.36,.40,.46),smoothstep(.5,.75,fb(u*5.+11.,5.))*.35);c*=.84+.32*n(u*90.,90.);c=mix(c,vec3(.34,.42,.18),smoothstep(.56,.74,fb(u*10.+3.,10.))*.4);return vec4(c,hgt);`,
  grass: `float b=0.;for(int i=0;i<4;i++){float f=24.+float(i)*13.;vec2 s=u*vec2(f,f*.35)+vec2(fb(u*4.+float(i),4.)*2.,0.);s=mod(float(i),2.)<1.?s:u*vec2(f*.35,f)+vec2(0.,fb(u*4.+float(i),4.)*2.);b=max(b,n(floor(s*1.)*1.+fract(s),f)*(.6+.1*float(i)));}
   float p=fb(u*4.,4.);float hgt=.3+b*.45+p*.2;vec3 c=mix(vec3(.050,.115,.014),vec3(.175,.36,.05),b*1.15);c=mix(c,vec3(.33,.36,.09),smoothstep(.5,.75,p)*.5);return vec4(c,hgt);`,
  dirt: `float p=fb(u*5.,5.);vec4 v=vo(u*11.,11.);vec4 v2=vo(u*27.,27.);float peb=smoothstep(.42,.12,v.x)*step(.62,v.z);float pb2=smoothstep(.4,.15,v2.x)*step(.55,v2.z);
   float hgt=.3+p*.35+peb*.35+pb2*.14;vec3 c=mix(vec3(.175,.112,.062),vec3(.42,.295,.175),p*1.2);vec3 pc=mix(vec3(.50,.46,.40),mix(vec3(.42,.46,.52),vec3(.56,.44,.33),step(.5,v.w)),.6);c=mix(c,pc*(.6+v.w*.6),peb);c=mix(c,vec3(.46,.40,.32)*(.5+v2.w*.7),pb2*.7);
   vec4 l=vo(u*17.+3.,17.);float leaf=smoothstep(.34,.28,l.x)*step(.74,l.z);c=mix(c,mix(vec3(.50,.22,.05),vec3(.42,.38,.08),l.w),leaf*.8);hgt+=leaf*.07;return vec4(c,hgt);`,
  sand: `float w=fb(u*3.,3.);float s=sin((u.y*20.+w*5.)*6.2831+sin(u.x*6.2831*2.)*1.5)*.5+.5;float hgt=.35+s*.18+w*.3+n(u*128.,128.)*.08;vec3 c=mix(vec3(.50,.40,.25),vec3(.86,.74,.52),hgt);return vec4(c*(.85+.3*n(u*200.,200.)),hgt);`,
  ash: `vec2 q=u*4.;vec4 v=vo(q,4.);vec4 v2=vo(u*13.,13.);float e=v.y-v.x;float cr=smoothstep(.0,.13,e+ (fb(u*16.,16.)-.5)*.10);float hgt=cr*(.45+.25*fb(u*8.,8.)+.15*v.z+.10*smoothstep(0.,.15,v2.y-v2.x));
   vec3 c=mix(vec3(.055,.040,.045),vec3(.25,.195,.19),hgt);c=mix(c,vec3(.36,.28,.25),smoothstep(.5,.8,fb(u*6.+2.,6.))*.45);return vec4(c,hgt);`,
  brick: `vec2 g=u*vec2(4.,8.);float row=floor(g.y);g.x+=mod(row,2.)*.5+hh(vec2(row,3.),8.)*.0;vec2 id=vec2(mod(floor(g.x),4.),mod(row,8.));vec2 f=fract(g);float wob=(fb(u*12.,12.)-.5)*.09;vec2 e=min(f,1.-f)*vec2(1.,.5)*1.;float d=min(e.x,e.y)+wob*.5;float m=smoothstep(.002,.030,d+(n(u*60.,60.)-.5)*.012);float rid=hh(id+.3,8.);
   float s=fb(u*10.,10.);float pit=smoothstep(.62,.75,fb(u*24.,24.));float hgt=m*(.40+.16*rid+.26*s-.12*pit)+.16+.08*s;vec3 c=mix(vec3(.33,.30,.26),vec3(.66,.61,.53),s*.75+rid*.4);c=mix(c,c*vec3(1.10,.96,.80),hh(id+.8,8.));c=mix(c,c*vec3(.88,.97,1.08),step(.78,hh(id+.55,8.))*.8);c=mix(vec3(.27,.24,.20),c,m);c*=1.-.25*pit;return vec4(c,hgt);`,
  bark: `vec2 wv=vec2(fb(u*vec2(8.,4.)+3.,4.)-.5,fb(u*8.,8.)-.5);vec4 v=vo(vec2(u.x*12.,u.y*4.)+wv*vec2(1.9,1.1),4.);float e=v.y-v.x;float plate=smoothstep(.02,.42,e);float fib=1.-abs(n(vec2(u.x*48.+wv.x*6.,u.y*6.),6.)*2.-1.);float fib2=n(vec2(u.x*96.,u.y*12.),12.);float hgt=.06+plate*(.46+.18*v.z)+.2*fib*plate+.12*fib2;
   vec3 c=mix(vec3(.070,.044,.030),mix(vec3(.27,.19,.125),vec3(.40,.31,.23),v.w),clamp(hgt*1.15,0.,1.));c*=.8+.4*fib2;c=mix(c,vec3(.24,.36,.10),smoothstep(.55,.75,fb(u*4.+7.,4.))*.5*plate);return vec4(c,hgt);`,
  wood: `float pl=floor(u.x*6.);float fx=fract(u.x*6.);float gap=smoothstep(0.,.05,min(fx,1.-fx));float r=hh(vec2(pl,2.),6.);float g=n(vec2(u.x*70.,u.y*4.+r*4.),70.)*.6+n(vec2(u.x*140.,u.y*8.),140.)*.4;float hgt=gap*(.45+.3*g+.15*r);vec3 c=mix(vec3(.17,.10,.052),vec3(.56,.37,.205),g*.8+r*.3)*mix(.4,1.,gap);return vec4(c,hgt);`,
  roof: `vec2 g=u*vec2(7.,9.);float row=floor(g.y);g.x+=mod(row,2.)*.5;vec2 f=fract(g);vec2 id=vec2(mod(floor(g.x),7.),mod(row,9.));float r=hh(id+.2,9.);float ex=smoothstep(0.,.07,min(f.x,1.-f.x));float lip=smoothstep(0.,.08,f.y-.04*r);float hgt=(.25+.5*(1.-f.y)+.12*r)*ex*lip+.1*fb(u*16.,16.);vec3 c=mix(vec3(.36,.36,.38),vec3(.74,.72,.70),r*.7+.4*fb(u*10.,10.));c=mix(c,vec3(.45,.56,.30),smoothstep(.62,.80,fb(u*4.+1.,4.))*.5);return vec4(c*mix(.45,1.,ex*lip),hgt);`,
  cloth: `float wr=rg(u*4.+fb(u*4.,4.)*.8*0.,4.);float th=.5+.5*sin(u.x*6.2831*64.)*sin(u.y*6.2831*64.);float ro=n(vec2(u.x*64.,u.y*16.),16.)*.5+n(vec2(u.x*16.,u.y*64.),16.)*.5;float hgt=.42+.10*wr+.16*th+.14*ro;vec3 c=vec3(.56)*(.72+.30*th*.7+.38*ro)*(.86+.22*fb(u*6.,6.));return vec4(c,hgt);`,
  leather: `vec4 v=vo(u*26.,26.);vec4 v2=vo(u*9.,9.);float g=smoothstep(.0,.30,v.y-v.x);float cr=smoothstep(.0,.05,abs(n(u*7.,7.)-.5));float w=fb(u*5.,5.);float hgt=.34+.20*g+.14*cr+.2*w;vec3 c=mix(vec3(.24),vec3(.54),.35*g+.6*w)*(.75+.25*cr);c=mix(c,c*vec3(1.25,1.1,.9),smoothstep(.5,.75,fb(u*3.+4.,3.)));return vec4(c,hgt);`,
  metal: `float s=fb(u*vec2(4.,4.),4.);vec4 v=vo(u*9.,9.);float ham=smoothstep(.0,.6,v.x);float sc=smoothstep(.86,.95,n(vec2(u.x*90.+u.y*0.,u.y*5.),90.));float hgt=.5+ham*.12+s*.2-sc*.12;vec3 c=mix(vec3(.30,.295,.31),vec3(.60,.59,.59),s);c=mix(c,vec3(.34,.18,.09),smoothstep(.60,.80,fb(u*7.+2.,7.))*.4);c+=sc*.12;return vec4(c,hgt);`,
};
const ROUGH = { rock: [.82, .2], grass: [.85, .1], dirt: [.9, .1], sand: [.93, .05], ash: [.75, .2], brick: [.8, .18], bark: [.92, .08], wood: [.78, .15], roof: [.8, .15], metal: [.38, .35], cloth: [.86, .08], leather: [.56, .3] };
const BUMP = { rock: 3.2, grass: 2.2, dirt: 2.4, sand: 1.4, ash: 3.4, brick: 3, bark: 3, wood: 1.8, roof: 3, metal: 1, cloth: .7, leather: 1.1 };

/** Photographed sets in assets/mat and the painted set that replaces each one if it is missing. */
const PHOTO = { rock: 'rock', cliff: 'rock', grass: 'grass', dirt: 'dirt', sand: 'sand', ash: 'ash', brick: 'brick', ivory: 'brick', pave: 'brick', cobble: 'brick', flag: 'brick', smooth: 'sand', bark: 'bark', wood: 'wood', planks: 'wood', roof: 'roof', plaster: 'sand', cloth: 'cloth', silk: 'cloth', leather: 'leather', metal: 'metal', snow: 'sand', forest: 'dirt', slabs: 'pave', crag: 'cliff', rubble: 'cobble', boards: 'planks' };
/** Sets that only the filmed realms wear: fetched on the way there, older surfaces stand in until then. */
const LATE = ['slabs', 'crag', 'rubble', 'boards']; let late = null;
export const loadLate = (renderer, size) => late ||= (async () => { await Promise.all([loadMaterials(null, LATE), loadExtras(Math.min(8, renderer.capabilities.getMaxAnisotropy()))]); bakeTextures(renderer, size, LATE); })();
const SMALL = new Set(['cloth', 'silk', 'leather', 'metal', 'snow']);
const pics = {};
/** Cut-out sheets: `card` ground plants (2x4 cells), `leaf` tree foliage (2x2), `leafN` its normals. Null when a picture is missing. */
export const PLANT = { card: null, leaf: null, leafN: null };
/** Fetch and decode the pictures; onStep reports 0..1. */
export async function loadMaterials(onStep, keys) {
  const L = keys || Object.keys(PHOTO).filter(k => !LATE.includes(k)), one = f => loadPicture(new URL('../../assets/mat/' + f, import.meta.url)); let n = 0;
  const cut = Promise.all((keys ? [] : [['card', 'plants.webp'], ['leaf', 'leaves.webp'], ['leafN', 'leaves_n.jpg']]).map(async ([k, f]) => { try { PLANT[k] = new THREE.Texture(await one(f)); } catch { } }));
  const work = L.slice(), run = async () => { for (let k; (k = work.shift());) { try { pics[k] = await Promise.all([one(k + '.webp'), one(k + '_n.jpg'), one(k + '_h.jpg')]); } catch { delete pics[k]; } onStep?.(++n / L.length); } }; await Promise.all([run(), run(), run(), run(), run(), run(), cut]);
}
export const TEX = {};
/** Set from the quality preset before any material compiles. */
export const DETAIL = { on: 0 };
export function bakeTextures(renderer, size = 1024, keys = null) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q);
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const ani = Math.min(size > 512 ? 16 : 4, renderer.capabilities.getMaxAnisotropy());
  const map = im => { const t = new THREE.Texture(im); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
  if (!keys) for (const k in PLANT) if (PLANT[k]) { const t = PLANT[k]; t.colorSpace = k === 'leafN' ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = Math.min(8, ani); t.needsUpdate = true; }
  for (const k of keys || Object.keys(PHOTO)) {
    const P = pics[k]; if (P) {
      const z = SMALL.has(k) ? Math.max(256, size / 2) : size, mk = () => new THREE.WebGLRenderTarget(z, z, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: ani }), a = mk(), n = mk(), T = P.map(map), U = { c: { value: T[0] }, n: { value: T[1] }, h: { value: T[2] } }, draw = (rt, f) => { q.material = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, uniforms: U, fragmentShader: `varying vec2 vUv;uniform sampler2D c,n,h;void main(){gl_FragColor=${f};}` }); renderer.setRenderTarget(rt); renderer.render(sc, cam); q.material.dispose(); };
      draw(a, 'vec4(texture2D(c,vUv).rgb,texture2D(h,vUv).r)'); draw(n, 'vec4(texture2D(n,vUv).rgb,texture2D(h,vUv).g)'); T.forEach(t => t.dispose()); delete pics[k]; TEX[k] = { a: a.texture, n: n.texture }; continue;
    }
    const src = PHOTO[k]; if (src !== k && TEX[src]) { TEX[k] = TEX[src]; continue; }
    const mk = () => { const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: ani }); return t; };
    const a = mk(), n = mk();
    q.material = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, fragmentShader: `varying vec2 vUv;${PN} vec4 f(vec2 u){${KINDS[src]}} void main(){vec4 c=f(vUv);gl_FragColor=vec4(sqrt(clamp(c.rgb,0.,1.)),clamp(c.a,0.,1.));}` });
    renderer.setRenderTarget(a); renderer.render(sc, cam); q.material.dispose();
    q.material = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, uniforms: { t: { value: a.texture } }, fragmentShader: `varying vec2 vUv;uniform sampler2D t;void main(){float e=1./${size}.;float h=texture2D(t,vUv).a;float hx=texture2D(t,vUv+vec2(e,0.)).a-texture2D(t,vUv-vec2(e,0.)).a,hy=texture2D(t,vUv+vec2(0.,e)).a-texture2D(t,vUv-vec2(0.,e)).a;float av=textureLod(t,vUv,5.).a;
      vec2 n=vec2(-hx,-hy)*${(BUMP[src] * size / 256).toFixed(2)};n/=sqrt(1.+dot(n,n));gl_FragColor=vec4(n*.5+.5,clamp(${ROUGH[src][0]}+(.5-h)*${ROUGH[src][1]}*2.,.05,1.),clamp(.55+(h-av)*1.6+.35,0.,1.));}` });
    renderer.setRenderTarget(n); renderer.render(sc, cam); q.material.dispose();
    TEX[k] = { a: a.texture, n: n.texture };
  }
  renderer.setRenderTarget(null);
}

/**
 * Triplanar PBR material sampled in object space, safe for instanced and skinned meshes.
 * opts: tex, scale, color, metal, rough, bump, moss, glow(color), glowK, dissolve
 */
export function triMat(opts) {
  const o = { tex: 'rock', scale: .3, color: 0xffffff, metal: 0, rough: 1, bump: 1, paint: 0, moss: 0, mossCol: 0x7fae35, glow: null, glowK: 1, ...opts };
  const m = new THREE.MeshStandardMaterial({ color: o.color, metalness: o.metal, roughness: o.rough, vertexColors: !!o.vertexColors, side: o.side ?? THREE.FrontSide });
  const u = m.userData.u = {
    tA: { value: TEX[o.tex].a }, tN: { value: TEX[o.tex].n }, uS: { value: o.scale }, uB: { value: o.bump }, uMoss: { value: o.moss }, uMossC: { value: new THREE.Color(o.mossCol) },
    uGlow: { value: new THREE.Color(o.glow ?? 0) }, uGlowK: { value: o.glow ? o.glowK : 0 }, uDis: { value: 0 }, uFrost: { value: 0 }, uHit: { value: 0 }, uTime: G.uTime, uToon: G.uToon, uPaint: { value: o.paint }, uRim: { value: o.rim ?? 0 }, uRimC: G.uHorizon,
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP,vON;varying mat3 vO2V;')
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
      vON=normal;vOP=position;mat3 mm=mat3(1.);
      #ifdef USE_SKINNING
      mm=mat3(skinMatrix);
      #endif
      #ifdef USE_INSTANCING
      float isc=length(instanceMatrix[0].xyz);mm=mat3(instanceMatrix)/isc;vOP=position*isc+instanceMatrix[3].xyz*.37;
      #endif
      #ifdef USE_BATCHING
      float bsc=length(batchingMatrix[0].xyz);mm=mat3(batchingMatrix)/bsc;vOP=position*bsc+batchingMatrix[3].xyz*.37;
      #endif
      vO2V=normalMatrix*mm;vO2V/=max(length(vO2V[0]),1e-6);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP,vON;varying mat3 vO2V;uniform sampler2D tA,tN;uniform float uToon,uPaint,uS,uB,uMoss,uGlowK,uDis,uFrost,uHit,uTime,uRim;uniform vec3 uMossC,uGlow,uRimC;vec4 tnV;float tH;vec3 tD;float mossW;
      float hx3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float nx3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hx3(i),hx3(i+vec3(1,0,0)),f.x),mix(hx3(i+vec3(0,1,0)),hx3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hx3(i+vec3(0,0,1)),hx3(i+vec3(1,0,1)),f.x),mix(hx3(i+vec3(0,1,1)),hx3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <map_fragment>', `
      vec3 wn=normalize(vON);vec3 w=pow(abs(wn),vec3(5.));w/=w.x+w.y+w.z;vec3 P=vOP*uS;bool tz=abs(wn.x)>abs(wn.z);vec2 pt=ROOF==1&&tz?P.zx:P.xz;
      float tb=uToon*1.3;vec4 al=texture2D(tA,P.zy,tb)*w.x+texture2D(tA,pt,tb)*w.y+texture2D(tA,P.xy,tb)*w.z;
      vec4 nx=texture2D(tN,P.zy),ny=texture2D(tN,pt),nz=texture2D(tN,P.xy);al.rgb=mix(al.rgb,textureLod(tA,vec2(.5),8.).rgb*1.04,uPaint);tnV=nx*w.x+ny*w.y+nz*w.z;tH=al.a;
      nx.xy=nx.xy*2.-1.;ny.xy=ny.xy*2.-1.;nz.xy=nz.xy*2.-1.;if(ROOF==1&&tz)ny.xy=ny.yx;tD=vec3(0.,nx.y,nx.x)*w.x+vec3(ny.x,0.,ny.y)*w.y+vec3(nz.xy,0.)*w.z;
      
      #if DETAIL_ON
      {float dz=smoothstep(26.,4.,length(vViewPosition));if(dz>.01){vec3 Q=P*4.7+.37;vec4 e1=texture2D(tN,Q.zy),e2=texture2D(tN,Q.xz),e3=texture2D(tN,Q.xy);tD+=(vec3(0.,e1.y*2.-1.,e1.x*2.-1.)*w.x+vec3(e2.x*2.-1.,0.,e2.y*2.-1.)*w.y+vec3(e3.xy*2.-1.,0.)*w.z)*.30*dz;float da=e1.a*w.x+e2.a*w.y+e3.a*w.z;al.rgb*=mix(1.,.78+.27*da,dz*(1.-uToon));}}
      #endif
      float mac=nx3(vOP*uS*.23+7.);diffuseColor.rgb*=al.rgb*al.rgb*(.72+.56*mac);
      mossW=0.;if(uMoss>0.){mossW=smoothstep(.80,1.08,wn.y*.42+nx3(vOP*uS*1.7)*.62+nx3(vOP*uS*6.)*.22-(tH-.5)*.25)*uMoss;diffuseColor.rgb=mix(diffuseColor.rgb,uMossC*(.35+.9*tH)*(.7+.6*nx3(vOP*9.)),mossW);}
      if(uFrost>0.){float fr=clamp(uFrost*1.4-(1.-tH)*.4,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.78,.95),fr*.85);}
      diffuseColor.rgb*=mix(1.,tnV.a,.55);
      if(uDis>0.){float dn=nx3(vOP*5.)*.7+tH*.3;if(dn<uDis)discard;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*tnV.b;roughnessFactor=mix(roughnessFactor,.95,mossW);roughnessFactor=mix(roughnessFactor,.18,uFrost);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+vO2V*tD*uB*.55*(1.-mossW*.6)*(1.-uToon*.45));')
      .replace('#include <emissivemap_fragment>', `if(uGlowK>0.){float gk=smoothstep(.42,.12,tH)*(.65+.35*sin(uTime*2.+vOP.y*2.+vOP.x));totalEmissiveRadiance+=uGlow*gk*uGlowK*(1.-uFrost);}
      totalEmissiveRadiance+=vec3(1.,.85,.7)*uHit;if(uRim>0.){float rm=pow(1.-clamp(dot(normalize(vViewPosition),nonPerturbedNormal),0.,1.),3.5);totalEmissiveRadiance+=uRimC*rm*uRim*(.35+.65*clamp(normal.y*.5+.6,0.,1.));totalEmissiveRadiance+=(diffuseColor.rgb*.8+.012)*(uRimC*.5+.2*dot(uRimC,vec3(.33)))*uRim*(.45+.55*clamp(dot(normalize(vViewPosition),normal),0.,1.));}if(uDis>0.){float dn2=nx3(vOP*5.)*.7+tH*.3;totalEmissiveRadiance+=mix(uGlow,vec3(1.,.4,.1),.3)*smoothstep(uDis+.10,uDis,dn2)*7.;}`);
  };
  m.defines.DETAIL_ON = DETAIL.on; m.defines.ROOF = o.tex === 'roof' ? 1 : 0; m.customProgramCacheKey = () => 'tri' + DETAIL.on;
  return m;
}
