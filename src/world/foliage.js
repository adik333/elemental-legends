// Ground plants cut from photographed scans: grass, meadow flowers and ferns, all placed on the GPU around the player.
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { PLANT } from './textures.js';

/** Alpha that keeps thin blades alive in small mips; SIZE is the atlas side in pixels. */
export const CUT = /* glsl */`float cutA(float a,vec2 uv,float size){vec2 p=uv*size,x=dFdx(p),y=dFdy(p);return a*(1.+max(0.,.5*log2(max(dot(x,x),dot(y,y))+1e-6))*.28);}`;
/** Three quads crossed at 60 degrees, two segments high: x = side, y = height, z = quad. */
function clump(quads) {
  const P = [], I = []; let v = 0; for (let q = 0; q < quads; q++) { for (let s = 0; s <= 2; s++) P.push(-.5, s / 2, q, .5, s / 2, q); for (let s = 0; s < 2; s++) { const a = v + s * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } v += 6; }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
const HM = (H, C, N) => `vec4 hm(vec2 p){vec2 u=(p+${H.toFixed(1)})/${C.toFixed(6)};ivec2 i=ivec2(clamp(floor(u),vec2(0.),vec2(${N - 1}.)));vec2 f=u-vec2(i);return mix(mix(texelFetch(tHm,i,0),texelFetch(tHm,i+ivec2(1,0),0),f.x),mix(texelFetch(tHm,i+ivec2(0,1),0),texelFetch(tHm,i+ivec2(1,1),0),f.x),f.y);}`;

/**
 * A square of plants that follows the camera, pushed forward so few of them lie behind it.
 * o: { count, R, inner, quads, size, flowers:[colours]|null, a2c }
 */
export function plantRing(ter, N, o) {
  if (!PLANT.card) return null; const g = clump(o.quads), R = o.R, HS = R * .72; o.count = Math.round(o.count * .52); const off = new Float32Array(o.count * 3); for (let i = 0; i < o.count; i++) off.set([Math.random() * 2 * HS, Math.random() * 2 * HS, Math.random()], i * 3);
  g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 3)); g.instanceCount = o.count; const fl = !!o.flowers;
  const u = { ...ter.gu, tPl: { value: PLANT.card } }; if (fl) u.uF = { value: o.flowers.map(c => new THREE.Color(c)) };
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .82, alphaTest: .4 }); m.alphaToCoverage = !!o.a2c;
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(gl_FragColor.a>.4)gl_FragColor.a=8.;'); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 off;uniform sampler2D tHm,tScar;uniform float uTime,uGH;uniform vec3 uCam,uWind;uniform vec2 uFw;uniform float uRift;varying float vNt;varying vec2 vPu;varying vec4 vG;varying float vCell;${NOISE}${HM(ter.half, ter.cell, N)}`)
      .replace('#include <beginnormal_vertex>', `
      float RR=${R.toFixed(1)};vec2 bc=uCam.xz+uFw*RR*.42;vec2 bp=bc+mod(off.xy-bc,RR*1.44)-RR*.72;vec2 jit=(h22(off.xy*3.1+position.z*7.7)-.5)*${(o.jit ?? 1.1).toFixed(2)};vec4 H=hm(bp+jit);vec4 sc=texture2D(tScar,bp/${ter.size.toFixed(1)}+.5);float r1=h21(off.xy*1.7),r2=h21(off.yx*2.3),r3=h21(off.xy*.9+4.+position.z*2.7),ds=distance(bp,uCam.xz);
      float fade=smoothstep(RR,RR*.74,ds)${o.inner ? `*smoothstep(${(o.inner * .6).toFixed(1)},${(o.inner * .95).toFixed(1)},ds)` : ''};float dn=vn(bp*.16),pt=vn(bp*.07+7.);
      ${fl ? `float on=step(off.z*.95+.03,H.g*(smoothstep(.50,.72,vn(bp*.085+3.))+.05)*fade)*(1.-smoothstep(.15,.4,sc.r+sc.g*.5));float cell=4.+floor(fract(vn(bp*.045+9.)*2.7+r1*.35)*2.999);float hgt=(cell<4.5?.62:.40)*(.75+.5*r2);`
        : `float on=step(off.z*.9+.05,H.g*fade*1.2);float dry=smoothstep(.52,.66,pt+(r3-.5)*.22);float cell=dry>.5?2.+step(.55,r1):step(.62,r1+smoothstep(.55,.7,dn)*.25);
      float hgt=uGH*(.62+.55*r2)*(.62+.62*dn)*(cell>.5?1.35:1.)*${(o.size || 1).toFixed(2)};hgt*=(1.-.85*smoothstep(.15,.5,sc.r))*(1.-.7*sc.a);`}
      {float up=cameraPosition.y-H.r;on*=step(r2*.8+.1,1.-smoothstep(.34,.80,up/(distance(bp,cameraPosition.xz)+.5))*smoothstep(4.,9.,up));}float t=position.y,a=r3*6.283;vec2 sd=vec2(cos(a),sin(a)),nd=vec2(-sd.y,sd.x);float w=hgt*${o.wide ? o.wide.toFixed(2) : '2.0'};
      bp+=jit;hgt*=smoothstep(.9,2.4,distance(vec3(bp.x,H.r+.3,bp.y),cameraPosition));vec2 aw=bp-uCam.xz;float pl=smoothstep(1.25,.2,length(aw))*step(uCam.y-H.r,3.);hgt*=1.-pl*.5;
      float wv=sin(uTime*1.7+bp.x*.35+bp.y*.22)*.5+vn(bp*.13-uTime*uWind.xz*.9)*1.7+sin(uTime*5.3+r1*40.)*.12;vec2 bend=uWind.xz*wv*.17+nd*(r2-.5)*.5+normalize(aw+.001)*pl*.9;
      vec2 ox=sd*position.x*w;float ny=sqrt(max(.2,1.-H.b*H.b-H.a*H.a));vec3 gp=vec3(bp.x,H.r-.035-.04*hgt,bp.y);gp.xz+=ox+bend*t*t*hgt;gp.y+=t*hgt*(1.-.2*dot(bend,bend)*t)-dot(ox,H.ba)/ny;if(on<.5)gp=vec3(0.,-1e4,0.);
      vPu=vec2((mod(cell,2.)+.004+.992*(position.x+.5))*.5,1.-(floor(cell*.5+.01)+1.-(.004+.99*t))*.25);vG=vec4(t,r1,smoothstep(.1,.5,sc.r),ds);vCell=cell;vNt=uRift*smoothstep(-10.,10.,(bp.x-bp.y)*.70711+(vn(bp*.045)-.5)*26.);vec3 objectNormal=normalize(vec3(H.b*1.1+nd.x*.38*(r1>.5?1.:-1.),1.,H.a*1.1+nd.y*.38));
      #ifdef USE_TANGENT
      vec3 objectTangent=vec3(1.,0.,0.);
      #endif`).replace('#include <begin_vertex>', 'vec3 transformed=gp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tPl;uniform vec3 uCA,uCB,uCD,uSunDir,uSunCol;${fl ? 'uniform vec3 uF[5];' : ''}varying vec2 vPu;varying vec4 vG;varying float vCell,vNt;${CUT}`)
      .replace('#include <map_fragment>', `vec4 tx=texture2D(tPl,vPu);diffuseColor.a=cutA(tx.a,vPu,2048.)*smoothstep(.35,1.1,length(vViewPosition));float lm=dot(tx.rgb,vec3(.3,.6,.1));
      ${fl ? `vec3 gc=mix(tx.rgb*1.5,mix(uCA,uCB,.35+.4*vG.x)*clamp(lm/.07,.3,2.2),.45);float fm=vCell<4.5?smoothstep(.0,.08,tx.b-tx.g*.8)*smoothstep(1.05,1.4,tx.r/(tx.g+.001)):vCell<5.5?smoothstep(1.5,2.1,tx.r/(tx.g+.004))*smoothstep(.12,.25,tx.r):smoothstep(.95,1.12,tx.r/(tx.g+.004))*smoothstep(.22,.36,tx.r);
      int id=int(mod(floor(vG.y*4.99+vCell),5.));vec3 pc=id==0?uF[0]:id==1?uF[1]:id==2?uF[2]:id==3?uF[3]:uF[4];float ref=vCell<4.5?.16:vCell<5.5?.26:.42;gc=mix(gc,pc*clamp(lm/ref,.35,1.35)*.86,fm);`
        : `vec3 tc=mix(uCA,mix(uCB,uCD,smoothstep(.6,1.,vG.y)*.8),clamp(vG.x*.9+.12,0.,1.));if(vCell>1.5)tc=mix(tc,uCD*.62,.35);vec3 gc=mix(tc*clamp(lm/(vCell>1.5?.16:.062),.22,2.4),tx.rgb*(vCell>1.5?1.:2.1),.34);`}
      gc*=.58+.52*smoothstep(0.,.55,vG.x);if(vNt>.01){float q=dot(gc,vec3(.3,.6,.1));gc=mix(gc,mix(vec3(q)*vec3(.95,.42,1.9),vec3(q)*vec3(1.7,.35,1.05),step(.72,vG.y)),vNt*.92);}gc=mix(gc,vec3(.01),vG.z);diffuseColor.rgb=gc;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', 'float bl=pow(max(dot(normalize(-vViewPosition),normalize((viewMatrix*vec4(uSunDir,0.)).xyz)),0.),4.);totalEmissiveRadiance+=gc*uSunCol*bl*vG.x*.6;if(vNt>.01)totalEmissiveRadiance+=vec3(.30,.07,.75)*vNt*pow(vG.x,3.)*step(.80,vG.y)*(1.-vG.z)*.6;');
  };
  m.customProgramCacheKey = () => 'plant' + [R, o.inner, o.quads, o.size, o.wide, fl, ter.size, ter.half].join(); const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.receiveShadow = true; q.userData.noFar = true; return q;
}
/** Real blades close to the camera: tufts of thin, folded, drooping leaves. o: { count, R, blades } */
export function bladeRing(ter, N, o) {
  const P = [], I = [], SG = 3; let v = 0; for (let b = 0; b < o.blades; b++) { for (let s = 0; s < SG; s++) P.push(-1, s / SG, b, 1, s / SG, b); P.push(0, 1, b); for (let s = 0; s < SG - 1; s++) { const a = v + s * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const a = v + SG * 2 - 2; I.push(a, a + 1, a + 2); v += SG * 2 + 1; }
  const g = new THREE.InstancedBufferGeometry(), R = o.R, HS = R * .72; o.count = Math.round(o.count * .52); const off = new Float32Array(o.count * 3); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); for (let i = 0; i < o.count; i++) off.set([Math.random() * 2 * HS, Math.random() * 2 * HS, Math.random()], i * 3); g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 3)); g.instanceCount = o.count;
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .62 });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=8.;'); Object.assign(s.uniforms, ter.gu);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 off;uniform sampler2D tHm,tScar;uniform float uTime,uGH;uniform vec3 uCam,uWind;uniform vec2 uFw;uniform float uRift;varying float vNt;varying vec4 vG;varying float vSide;${NOISE}${HM(ter.half, ter.cell, N)}`)
      .replace('#include <beginnormal_vertex>', `
      float RR=${R.toFixed(1)};vec2 bc=uCam.xz+uFw*RR*.42;vec2 cp=bc+mod(off.xy-bc,RR*1.44)-RR*.72;float b=position.z;vec2 k1=h22(off.xy*2.3+b*3.17),k2=h22(off.yx*1.9+b*5.31);float tuft=h21(off.xy*1.7),ds=distance(cp,uCam.xz);
      float ra=k1.x*6.283,rr=sqrt(k1.y);vec2 fd=vec2(cos(ra),sin(ra));vec2 bp=cp+fd*rr*(.10+.24*tuft);vec4 H=hm(bp);vec4 sc=texture2D(tScar,bp/${ter.size.toFixed(1)}+.5);
      float fade=smoothstep(RR,RR*.7,ds),on=step(off.z*.92+.04,H.g*1.15*smoothstep(RR,RR*.6,ds+tuft*3.));float dn=vn(cp*.16);
      float hgt=uGH*(.42+.62*k2.x)*(.55+.75*dn)*(.75+.45*tuft)*(1.-.35*rr)*on;hgt*=(1.-.88*smoothstep(.15,.5,sc.r))*(1.-.7*sc.a);
      hgt*=smoothstep(.7,2.,distance(vec3(bp.x,H.r+.3,bp.y),cameraPosition));vec2 aw=bp-uCam.xz;float pl=smoothstep(1.1,.15,length(aw))*step(uCam.y-H.r,3.);hgt*=1.-pl*.45;float t=position.y;
      float wv=sin(uTime*1.7+bp.x*.35+bp.y*.22)*.5+vn(bp*.13-uTime*uWind.xz*.9)*1.7+sin(uTime*4.7+k2.y*30.)*.10;vec2 bend=uWind.xz*wv*.20+fd*(.20+.75*rr*k2.y+.35*k2.x)+normalize(aw+.001)*pl*1.2;
      vec2 sd=normalize(vec2(-fd.y,fd.x)+(k2-.5)*.9);float w=(.0058+.0045*k2.y)*(1.+1.1*smoothstep(4.,14.,ds))*(1.-t*t*.85)*step(.001,hgt);float bb=dot(bend,bend);
      vec3 gp=vec3(bp.x,H.r-.02,bp.y);gp.xz+=sd*position.x*w+bend*t*t*hgt;gp.y+=hgt*(t-.34*min(bb,1.4)*t*t*t);if(on<.5)gp=vec3(0.,-1e4,0.);
      vG=vec4(t,k1.x,smoothstep(.1,.5,sc.r),tuft);vSide=position.x;vNt=uRift*smoothstep(-10.,10.,(bp.x-bp.y)*.70711+(vn(bp*.045)-.5)*26.);vec2 nf=-fd*t*.8*bb;vec3 objectNormal=normalize(vec3(H.b*1.1+fd.x*.34+sd.x*position.x*.45,1.,H.a*1.1+fd.y*.34+sd.y*position.x*.45));
      #ifdef USE_TANGENT
      vec3 objectTangent=vec3(1.,0.,0.);
      #endif`).replace('#include <begin_vertex>', 'vec3 transformed=gp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCA,uCB,uCD,uSunDir,uSunCol;varying vec4 vG;varying float vSide,vNt;')
      .replace('#include <map_fragment>', `vec3 gc=mix(uCA,uCB,clamp(.12+vG.x*.75+.18*vG.y,0.,1.));gc=mix(gc,uCD*.75,smoothstep(.80,.97,vG.y)*.8+smoothstep(.75,1.,vG.x)*step(.55,vG.w)*.45);gc*=(.70+.85*smoothstep(0.,.75,vG.x))*(.80+.36*fract(vG.y*7.7))*(1.-.22*smoothstep(.45,.0,abs(vSide)));if(vNt>.01){float q=dot(gc,vec3(.3,.6,.1));gc=mix(gc,mix(vec3(q)*vec3(.95,.42,1.9),vec3(q)*vec3(1.7,.35,1.05),step(.72,vG.y)),vNt*.92);}gc=mix(gc,vec3(.01),vG.z);diffuseColor.rgb=gc;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', 'float bl=pow(max(dot(normalize(-vViewPosition),normalize((viewMatrix*vec4(uSunDir,0.)).xyz)),0.),4.);totalEmissiveRadiance+=gc*uSunCol*bl*vG.x*.7;if(vNt>.01)totalEmissiveRadiance+=vec3(.30,.07,.75)*vNt*pow(vG.x,3.)*step(.80,vG.y)*(1.-vG.z)*.6;');
  };
  m.customProgramCacheKey = () => 'blade' + [R, o.blades, ter.size, ter.half].join(); const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.receiveShadow = true; q.userData.noFar = true; return q;
}
/** Fallen leaves and petals on any dry ground, lying in drifts; a few of them skip along with the wind. o: { count, R, col: [three colours], size, water } */
export function litterRing(ter, N, o) {
  const g = new THREE.InstancedBufferGeometry(), R = o.R, HS = R * .72, off = new Float32Array(o.count * 3); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, -.46, .30, -.1, 0, 0, 1, .46, .30, -.1, 0, 0, 0], 3)); g.setIndex([0, 1, 4, 1, 2, 4, 0, 4, 3, 4, 2, 3]); for (let i = 0; i < o.count; i++) off.set([Math.random() * 2 * HS, Math.random() * 2 * HS, Math.random()], i * 3); g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 3)); g.instanceCount = o.count;
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8 }), u = { ...ter.gu, uL: { value: o.col.map(c => new THREE.Color(c)) }, uWl: { value: o.water ?? -1e3 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=8.;').replace('#include <common>', '#include <common>\nuniform vec3 uL[3];varying vec2 vL;').replace('#include <map_fragment>', 'vec3 lc=vL.x<.45?uL[0]:vL.x<.8?uL[1]:uL[2];diffuseColor.rgb=lc*(.62+.55*fract(vL.x*17.3))*(1.-.35*vL.y);');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 off;uniform sampler2D tHm,tScar;uniform float uTime,uWl;uniform vec3 uCam,uWind;uniform vec2 uFw;varying vec2 vL;${NOISE}${HM(ter.half, ter.cell, N)}`)
      .replace('#include <beginnormal_vertex>', `
      float RR=${R.toFixed(1)};float r1=h21(off.xy*1.7),r2=h21(off.yx*2.3),r3=h21(off.xy*.9+4.);float go=step(.93,r3),ph=uTime*(.5+.5*r1)+r2*40.;vec2 of2=off.xy+go*(uWind.xz*uTime*(.7+.8*r1)+vec2(sin(ph),cos(ph*1.3))*.5);
      vec2 bc=uCam.xz+uFw*RR*.42;vec2 bp=bc+mod(of2-bc,RR*1.44)-RR*.72;vec4 H=hm(bp);vec4 sc=texture2D(tScar,bp/${ter.size.toFixed(1)}+.5);float ds=distance(bp,uCam.xz);
      float drift=smoothstep(.36,.62,vn(bp*.33)*.6+vn(bp*.085+5.)*.4),on=step(off.z*.97+.02,(.10+.90*drift)*smoothstep(RR,RR*.6,ds)*(1.-.55*H.g))*step(uWl+.12,H.r)*step(sc.r,.3)*step(dot(H.ba,H.ba),.22);
      float an=r1*6.283+go*ph*2.,fl=go*abs(sin(ph*2.3)),sz=${(o.size || .062).toFixed(3)}*(.6+.9*r2)*(1.+.8*smoothstep(6.,20.,ds))*on;vec3 q=position;q.y*=(r3>.5?1.:-.4);float tl=(r2-.5)*.7+go*ph*3.;q.yz=mat2(cos(tl),sin(tl),-sin(tl),cos(tl))*q.yz;q.xz=mat2(cos(an),sin(an),-sin(an),cos(an))*q.xz;
      float ny=sqrt(max(.2,1.-H.b*H.b-H.a*H.a));vec3 gp=vec3(bp.x,H.r+.022+fl*.28,bp.y)+q*sz;gp.y-=dot(q.xz*sz,H.ba)/ny;if(on<.5)gp=vec3(0.,-1e4,0.);vL=vec2(fract(r2*7.1+r1),step(abs(position.x),.01));
      vec3 objectNormal=normalize(vec3(H.b,1.,H.a)+vec3(q.x,0.,q.z)*.35);
      #ifdef USE_TANGENT
      vec3 objectTangent=vec3(1.,0.,0.);
      #endif`).replace('#include <begin_vertex>', 'vec3 transformed=gp;');
  };
  m.customProgramCacheKey = () => 'litter' + [R, o.size, ter.size, ter.half].join(); const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.receiveShadow = true; q.userData.noFar = true; return q;
}
/** Fern crowns: bent cards leaning outwards. Unit scale is about 1.3 m wide. */
export function fernGeo() {
  const P = [], N = [], U = [], I = []; let v = 0; for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI + .3, c = Math.cos(a), s = Math.sin(a), f = i % 2 ? 1 : -1; for (let k = 0; k <= 3; k++) for (let x = -1; x <= 1; x++) { const t = k / 3, o = f * (.05 + t * t * .16), y = t * .62 * (1 - .10 * x * x); P.push(c * x * .64 - s * o, y - .03, s * x * .64 + c * o); const n = new THREE.Vector3(c * x * .6 - s * o * 2, 1, s * x * .6 + c * o * 2).normalize(); N.push(n.x, n.y, n.z); U.push((1.004 + (x + 1) / 2 * .992) / 2, (.004 + t * .99) / 4); if (k < 3 && x < 1) { const q = v + k * 3 + x + 1; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } } v += 12; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
