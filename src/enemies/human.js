// Real people: scanned-quality heads, hands, eyes and hair (CC0 MakeHuman data built by tools/people.py), with skin, eye and hair shading.
import { loadPicture } from '../core/util.js';
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { TEX } from '../world/textures.js';

let D = null, IMG = {}, texCache = new Map(), geoCache = new Map();
const TYPE = { i16: Int16Array, u16: Uint16Array, i8: Int8Array, u8: Uint8Array, u32: Uint32Array, f32: Float32Array };
const arr = n => { const [t, o, l] = D.a[n]; return new TYPE[t](D.b, D.o + o, l); };
const url = f => new URL('../../assets/people/' + f, import.meta.url);
const aniso = { v: 4 };
const picture = f => loadPicture(url(f));
/** Unpack the data. Pictures load on first use and are kept. */
export async function loadPeople(renderer) {
  if (D) return; aniso.v = Math.min(8, renderer?.capabilities.getMaxAnisotropy() || 4);
  const s = atob((await import('../../assets/people.js')).default), z = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  const b = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  D = { b, o: 4 + n, ...h };
}
export const heads = () => Object.keys(D.m.heads);
export const headInfo = n => D.m.heads[n];
/** A texture that starts as a flat colour and fills in when its picture arrives. */
function tex(f, srgb = true, flat = [150, 110, 90, 255]) {
  let t = texCache.get(f); if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = `rgba(${flat[0]},${flat[1]},${flat[2]},${flat[3] / 255})`; x.fillRect(0, 0, 4, 4);
  t = new THREE.Texture(c); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso.v; t.needsUpdate = true; texCache.set(f, t); IMG[f] = picture(f).then(i => { t.dispose(); t.image = i; t.needsUpdate = true; }).catch(() => {}); return t;
}
export const pictures = () => Promise.all(Object.values(IMG));
/** Fetch every face, eye and hair picture up front, so nobody walks in bald. */
export function preload() { for (const k of heads()) { tex(`skin_${k}.jpg`); for (const h of D.m.heads[k].hair) tex(`hair_${h}.webp`, false, [100, 100, 100, 0]); } tex('eye.jpg', true, [220, 214, 208, 255]); tex('cards.jpg', false, [0, 0, 0, 255]); return pictures(); }

const QI = () => 1 / D.m.Q;
/** Keep the neck inside the collar. */
const tuck = a => { const p = a.array; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (Math.abs(x) > .4 || y > 1.53 || z > .072) continue; const w = .061 + (1.53 - y) * .25; if (Math.abs(x) > w) p[i] = Math.sign(x) * w; if (y < 1.50) p[i + 2] = Math.max(-.072, Math.min(.052, z)); } return a; };
const pos = n => { const a = arr(n), o = new Float32Array(a.length), k = QI(); for (let i = 0; i < a.length; i += 3) { o[i] = a[i] * k; o[i + 1] = a[i + 1] * k + 1.5; o[i + 2] = a[i + 2] * k; } return new THREE.BufferAttribute(o, 3); };
const nor = n => new THREE.BufferAttribute(arr(n), 3, true), uvs = n => new THREE.BufferAttribute(arr(n), 2, true);
const remap = (src, names, ix) => { const o = new Uint8Array(src.length); for (let i = 0; i < src.length; i++) o[i] = ix[names[src[i]]] ?? 0; return new THREE.BufferAttribute(o, 4); };
const rigid = (n, ix, bone = 'Head') => { const I = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { I[i * 4] = ix[bone]; W[i * 4] = 255; } return [new THREE.BufferAttribute(I, 4), new THREE.BufferAttribute(W, 4, true)]; };
const SH = {}; // buffers every head shares
function shared(ix) {
  if (SH.uv) return SH; SH.uv = uvs('skin.uv'); SH.si = remap(arr('skin.ix'), D.m.bones, ix); SH.sw = new THREE.BufferAttribute(arr('skin.w'), 4, true); const y = arr('hero.p'), hid = i => Math.abs(y[i * 3]) < .4 * D.m.Q && y[i * 3 + 1] < -.05 * D.m.Q; SH.lod = ['skin.tri', 'skin.tri1', 'skin.tri2'].map(k => { const t = arr(k), o = []; for (let i = 0; i < t.length; i += 3) if (!hid(t[i]) || !hid(t[i + 1]) || !hid(t[i + 2])) o.push(t[i], t[i + 1], t[i + 2]); return new THREE.BufferAttribute(new Uint16Array(o), 1); });
  const count = SH.uv.count; SH.morph = D.m.morph.map(m => { const o = new Float32Array(count * 3), i = arr(`m.${m}.i`), d = arr(`m.${m}.d`), k = QI(); for (let j = 0; j < i.length; j++) { o[i[j] * 3] = d[j * 3] * k; o[i[j] * 3 + 1] = d[j * 3 + 1] * k; o[i[j] * 3 + 2] = d[j * 3 + 2] * k; } return new THREE.BufferAttribute(o, 3); }); return SH;
}
export function headGeos(name, ix) {
  let g = geoCache.get(name); if (g) return g; const S = shared(ix), mk = () => new THREE.BufferGeometry(), H = D.m.heads[name]; g = { info: H };
  const sp = tuck(pos(name + '.p')), sn = nor(name + '.n'); g.skins = S.lod.map((ix, l) => { const s = mk(); s.setAttribute('position', sp); s.setAttribute('normal', sn); s.setAttribute('uv', S.uv); s.setAttribute('skinIndex', S.si); s.setAttribute('skinWeight', S.sw); s.setIndex(ix); if (l < 2) { s.morphAttributes.position = S.morph; s.morphTargetsRelative = true; } return s; }); g.skin = g.skins[0];
  const e = g.eye = mk(); e.setAttribute('position', pos(name + '.ep')); e.setAttribute('normal', nor(name + '.en')); e.setAttribute('uv', uvs('eye.uv')); e.setIndex(new THREE.BufferAttribute(arr('eye.tri'), 1)); { const [a, b] = rigid(e.attributes.position.count, ix); e.setAttribute('skinIndex', a); e.setAttribute('skinWeight', b); }
  const c = g.cards = mk(); c.setAttribute('position', pos(name + '.cp')); c.setAttribute('normal', nor(name + '.cn')); c.setAttribute('uv', uvs(name + '.cu')); c.setIndex(new THREE.BufferAttribute(arr(name + '.ct'), 1)); { const [a, b] = rigid(c.attributes.position.count, ix); c.setAttribute('skinIndex', a); c.setAttribute('skinWeight', b); } c.morphAttributes.position = D.m.morph.map(m => { const a = arr(`${name}.c.${m}`), o = new Float32Array(a.length), k = QI(); for (let i = 0; i < a.length; i++) o[i] = a[i] * k; return new THREE.BufferAttribute(o, 3); }); c.morphTargetsRelative = true;
  g.hair = {}; for (const h of H.hair) { const q = g.hair[h] = mk(), k = `${name}.${h}`; q.setAttribute('position', pos(k + '.p')); q.setAttribute('normal', nor(k + '.n')); q.setAttribute('uv', uvs(`h.${h}.uv`)); q.setIndex(new THREE.BufferAttribute(arr(`h.${h}.tri`), 1)); const w = arr(k + '.w'), n = w.length, I = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { I[i * 4] = ix.Head; I[i * 4 + 1] = ix.Spine2; W[i * 4] = 255 - w[i]; W[i * 4 + 1] = w[i]; } q.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); }
  if (H.beard) { const q = g.beard = mk(); q.setAttribute('position', pos(name + '.bp')); q.setAttribute('normal', nor(name + '.bn')); q.setAttribute('uv', uvs(name + '.bu')); q.setIndex(new THREE.BufferAttribute(arr(name + '.bt'), 1)); const P = q.attributes.position, n = P.count, I = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const k = Math.round(255 * Math.min(.85, Math.max(0, (1.50 - P.getY(i)) / .14))); I[i * 4] = ix.Head; I[i * 4 + 1] = ix.Spine2; W[i * 4] = 255 - k; W[i * 4 + 1] = k; } q.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); }
  geoCache.set(name, g); return g;
}

// ---------------------------------------------------------------- shading
/** Damage flash, frost and dissolve shared by every material a character wears. */
const fxU = () => ({ uHit: { value: 0 }, uFrost: { value: 0 }, uDis: { value: 0 }, uGlow: { value: new THREE.Color(0) } });
const FX_PARS = `varying vec3 vBP;uniform float uHit,uFrost,uDis,uToon;uniform vec3 uGlow;${NOISE}`;
const FX_MAP = 'if(uDis>0.&&vn3(vBP*9.)*.7+vn3(vBP*31.)*.3<uDis)discard;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.72,.90),uFrost*.75);';
const FX_EM = 'totalEmissiveRadiance+=vec3(1.,.85,.7)*uHit;if(uDis>0.)totalEmissiveRadiance+=mix(uGlow,vec3(1.,.4,.1),.3)*smoothstep(uDis+.10,uDis,vn3(vBP*9.)*.7+vn3(vBP*31.)*.3)*7.;';
/** Light that bends around soft surfaces: k is how far each colour travels past the shadow edge. */
export const softLight = k => THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `{float nl=dot(geometryNormal,directLight.direction);vec3 sw=${k};vec3 sd=clamp((nl+sw)/((1.+sw)*(1.+sw)),0.,1.);
 if(uToon>.5)sd=mix(sd*.12,vec3(1.),smoothstep(vec3(-.03)-sw*.12,vec3(.07),vec3(nl))*(.80+.20*smoothstep(.55,.62,nl)));
 reflectedLight.directDiffuse+=sd*directLight.color*BRDF_Lambert(material.diffuseColor);}`).replace('reflectedLight.directSpecular += irradiance * BRDF_GGX', 'reflectedLight.directSpecular += (1.-uToon*.7)*irradiance * BRDF_GGX');
/** Drawn style: flat two-tone light, and a mark in alpha that tells the ink pass "this is a character". */
export const toonShade = (s, mark = true, k = 'vec3(.12)') => { s.uniforms.uToon = G.uToon; if (k) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', softLight(k)); if (!/uniform float[^;]*uToon/.test(s.fragmentShader)) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uToon;'); if (mark) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(uToon>.5)gl_FragColor.a=2.;'); };
const bp = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP=position;'); };
export function skinMat(name, o = {}) {
  const t = tex(`skin_${name}.jpg`), m = new THREE.MeshPhysicalMaterial({ map: t, bumpMap: t, bumpScale: o.bump ?? 1.6, color: o.tint ?? 0xffffff, roughness: .52, metalness: 0, ior: 1.4, specularIntensity: .85 }), u = m.userData.u = { ...fxU(), uGlowK: { value: 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); bp(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FX_PARS}uniform float uGlowK;`).replace('#include <lights_physical_pars_fragment>', softLight('vec3(.40,.17,.10)'))  .replace('#include <map_fragment>', `#include <map_fragment>\nif(uToon>.5){vec3 lo=texture2D(map,vMapUv,3.5).rgb;float dl=dot(diffuseColor.rgb-lo,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,lo,.6)*(1.+clamp(dl*3.2,-.55,.10))*vec3(1.05,1.02,.98);}\n${FX_MAP}`).replace('#include <emissivemap_fragment>', `${FX_EM}{float rm=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.55,.42)*rm*.10;totalEmissiveRadiance+=uGlow*uGlowK*smoothstep(.70,.86,abs(vBP.x))*(.06+.5*rm+.25*smoothstep(.5,.8,vn3(vBP*60.)));}`)
    .replace('#include <roughnessmap_fragment>', 'float sl=dot(diffuseColor.rgb,vec3(.33));float roughnessFactor=clamp(roughness+(.42-sl)*.22+(vn(vMapUv*vec2(420.,580.))-.5)*.16+uToon*.3,.34,1.);'); toonShade(s, true, null); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if(uToon>.5){vec3 al=max(diffuseColor.rgb,vec3(.02)),li=outgoingLight/al;li=mix(li,vec3(dot(li,vec3(.3,.5,.2))),.5);float mx=max(li.r,max(li.g,li.b));li/=1.+max(0.,mx-1.1)*.75;outgoingLight=al*li;}\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'skin'; return m;
}
export function eyeMat(name, color, glow = 0) {
  const c = D.m.heads[name].eye, m = new THREE.MeshPhysicalMaterial({ map: tex('eye.jpg', true, [220, 214, 208, 255]), roughness: .16, metalness: 0, clearcoat: 1, clearcoatRoughness: .04 }), u = m.userData.u = { ...fxU(), uIris: { value: new THREE.Color(color) }, uC: { value: new THREE.Vector3(...c) }, uLook: { value: new THREE.Vector2() }, uShut: { value: 0 }, uLit: { value: glow }, uAwake: { value: 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP;uniform vec3 uC;uniform float uShut;uniform vec2 uLook;vec3 trn(vec3 p){float a=uLook.x,b=uLook.y;p.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.yz;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;return p;}').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=trn(objectNormal);').replace('#include <begin_vertex>', 'vec3 ec=vec3(sign(position.x)*uC.x,uC.yz);vec3 transformed=trn(position-ec)+ec;vBP=transformed-ec;transformed.z-=uShut*.0075;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FX_PARS}uniform vec3 uIris;uniform float uLit,uAwake;float irisK;`).replace('#include <map_fragment>', `#include <map_fragment>
      {float d=min(distance(vMapUv,vec2(.706,.297)),distance(vMapUv,vec2(.287,.710)));irisK=smoothstep(.122,.108,d);float pu=smoothstep(.040,.046,d);vec3 ir=uIris*(.35+2.4*dot(diffuseColor.rgb,vec3(.33)))*mix(.55,1.25,smoothstep(.11,.055,d));ir*=mix(1.,.35,smoothstep(.095,.118,d));diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.88,.86,.84),ir*pu+.004,irisK);
      if(uToon>.5){float dk=smoothstep(.150,.138,d),rg=smoothstep(.112,.124,d),p2=smoothstep(.050,.056,d);vec3 iw=uIris*mix(.95,.30,rg)*mix(1.25,.65,smoothstep(-.006,.006,vBP.y));diffuseColor.rgb=mix(vec3(.90,.89,.86),mix(vec3(.01),iw,p2),dk);irisK=dk*p2;diffuseColor.rgb*=mix(1.,.45,smoothstep(.004,.0075,vBP.y));}else{diffuseColor.rgb*=mix(1.,.34,smoothstep(-.001,.0105,vBP.y))*mix(1.,.6,smoothstep(.006,.013,abs(vBP.x)));irisK*=pu;}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),uAwake);}${FX_MAP}`).replace('#include <emissivemap_fragment>', `${FX_EM}totalEmissiveRadiance+=uIris*irisK*(uLit+uToon*.18)*(1.-uAwake)+vec3(2.6,4.6,5.2)*uAwake;`); toonShade(s); };
  m.customProgramCacheKey = () => 'eye'; return m;
}
export function cardMat(color, a2c) {
  const m = new THREE.MeshStandardMaterial({ alphaMap: tex('cards.jpg', false, [0, 0, 0, 255]), color, roughness: .8, alphaTest: a2c ? .18 : .32, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), u = m.userData.u = fxU(); m.alphaToCoverage = a2c;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); bp(s); s.uniforms.uToon = G.uToon; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FX_PARS}`).replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\nif(uToon>.5){diffuseColor.a=min(1.,diffuseColor.a*2.6);diffuseColor.rgb*=.35;}').replace('#include <map_fragment>', FX_MAP).replace('#include <emissivemap_fragment>', FX_EM).replace('#include <opaque_fragment>', 'if(uToon>.5)outgoingLight=min(outgoingLight,diffuseColor.rgb*1.6);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'cards'; return m;
}
export function hairMat(style, color, a2c, tip) {
  const t = tex(`hair_${style}.webp`, false, [100, 100, 100, 0]), m = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.2, color, roughness: .42, alphaTest: a2c ? .28 : .42, side: THREE.DoubleSide }), u = m.userData.u = { ...fxU(), uSway: { value: new THREE.Vector3() }, uSunDir: G.uSunDir, uSunCol: G.uSunCol }; m.alphaToCoverage = a2c;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); bp(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uSway;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{float k=smoothstep(1.62,1.18,position.y);transformed+=uSway*k*k;}'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FX_PARS}uniform vec3 uSunDir,uSunCol;float strand;`).replace('#include <lights_physical_pars_fragment>', softLight('vec3(.35)')).replace('#include <map_fragment>', `{vec4 q=texture2D(map,vMapUv);strand=q.r;diffuseColor.rgb*=.22+q.r*1.4+q.r*q.r*1.1;diffuseColor.a*=q.a;}${FX_MAP}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+(.45-strand)*.5,.28,.85);').replace('#include <emissivemap_fragment>', `${FX_EM}{vec3 V=normalize(-vViewPosition);float b=pow(max(dot(V,normalize((viewMatrix*vec4(uSunDir,0.)).xyz)),0.),5.);float rm=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);totalEmissiveRadiance+=(diffuseColor.rgb+.015)*uSunCol*b*rm*1.2;}`); toonShade(s, !a2c, null); };
  m.customProgramCacheKey = () => 'hair'; return m;
}

// ---------------------------------------------------------------- clothes
const EMB = `
float pat(vec2 p,int k){ // embroidery motifs, 1 on the thread
  if(k==1){p*=vec2(1.,1.6);float r=0.;for(int i=0;i<2;i++){vec2 q=p+vec2(.5,.5)*float(i);vec2 c=vec2(floor(q.x)+.5,floor(q.y));for(int j=0;j<2;j++){float d=length(q-c-vec2(0.,float(j)-1.+1.));if(d<.5&&q.y>c.y)r=max(r,step(.5,fract(d*5.+.25)));}}return r;}
  if(k==2){vec2 q=abs(fract(p)-.5);float a=max(q.x,q.y);return max(step(.42,a),step(.16,a)*step(a,.25))*1.;}
  if(k==3){vec2 q=fract(p)-.5;q.y+=.22;float w=.26*(1.-smoothstep(-.1,.7,q.y));q.x+=sin(q.y*9.)*.06;float f=smoothstep(w+.03,w-.03,abs(q.x))*step(-.16,q.y);float g=smoothstep(w*.45+.03,w*.45-.03,abs(q.x))*step(-.06,q.y);return f*(1.-g);}
  if(k==4){vec2 q=fract(p)-.5;float a=atan(q.y,q.x),r=length(q);float s=abs(fract(r*4.2-a/6.2831)-.5);return smoothstep(.16,.24,s)*step(r,.46);}
  float r=0.;for(int i=0;i<4;i++){vec2 c=floor(p)+vec2(float(i&1),float(i>>1));r=max(r,smoothstep(.07,.03,abs(length(p-c)-.707)));}return r;}`;
/** One material for a whole costume: weave, silk, leather, metal, lacquer, gold embroidery and fur, chosen per vertex. */
export function wearMat(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: o.color ?? 0xffffff, vertexColors: true, side: THREE.DoubleSide, roughness: 1, metalness: 1, ior: 1.45 }), C = TEX.cloth, L = TEX.leather;
  const u = m.userData.u = { ...fxU(), uGlowK: { value: 0 }, tC: { value: C.a }, tCn: { value: C.n }, tL: { value: L.a }, tLn: { value: L.n }, uWorn: { value: o.worn ? 1 : 0 }, uPat: { value: o.pat ?? 0 }, uDust: { value: o.dust ?? .5 }, uGhost: { value: new THREE.Color(o.ghost ?? 0) }, uRimC: G.uHorizon };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); bp(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aU;attribute float aK;varying vec2 vU;varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aU;vK=aK;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FX_PARS}varying vec2 vU;varying float vK;uniform sampler2D tC,tCn,tL,tLn;uniform int uPat;uniform float uDust,uGlowK,uWorn;uniform vec3 uGhost,uRimC;float wR,wM,wH,wS;vec3 wN;${EMB}`)
      .replace('#include <lights_physical_pars_fragment>', softLight('vec3(.16,.13,.12)'))
      .replace('#include <map_fragment>', `
      {int k=int(vK+.5);float dist=length(vViewPosition),near=smoothstep(14.,3.,dist);vec4 ca=texture2D(tC,vU*4.5),cn=texture2D(tCn,vU*4.5),la=texture2D(tL,vU*3.2),ln=texture2D(tLn,vU*3.2);
      vec3 c=diffuseColor.rgb;float big=vn3(vBP*7.),mid=vn3(vBP*vec3(34.,13.,34.)),fin=vn3(vBP*90.);wS=0.;wM=0.;wH=0.;wN=vec3(0.);
      float pf=max(length(dFdx(vU)),length(dFdy(vU)));
      if(k==0){float t=ca.a;c*=mix(.66,1.18,t)*mix(.84,1.1,big);wR=.93;wN=vec3((cn.xy*2.-1.)*1.1,0.);wH=mid*.0045;wS=.55;}
      else if(k==1){float d=pat(vU*11.,uPat==0?4:uPat)*smoothstep(.011,.004,pf);c*=mix(.9,1.08,big)*mix(1.,1.13,d);wR=mix(.68,.50,d)+fin*.05;wN=vec3((cn.xy*2.-1.)*.30,0.);wH=mid*.0040;wS=.9;}
      else if(k==2){float t=la.a;c*=mix(.55,1.25,t)*mix(.75,1.15,big);wR=mix(.44,.72,ln.b);wN=vec3((ln.xy*2.-1.)*1.0,0.);wH=mid*.0012;}
      else if(k==3){float w=smoothstep(.35,.75,big+fin*.3-.1);c*=mix(1.,.62,w*.6);wM=1.;wR=mix(.24,.46,w)+mid*.06;wH=(mid*.0012+fin*.0004);}
      else if(k==4){float w=smoothstep(.70,.86,fin*.55+big*.55);c=mix(c*mix(.85,1.15,big),c*2.2+.03,w*.35);wR=mix(.20,.55,w)+fin*.08;wH=mid*.0006+fin*.0003;}
      else if(k==5){float fw=smoothstep(.0040,.0013,pf),d=mix(.45,pat(vU*38.,uPat),fw);c=mix(c*vec3(.20,.16,.15),c*1.15,d);wM=d*.8;wR=mix(.7,.36,d);wH=d*.0010*fw+mid*.002;wN=vec3((cn.xy*2.-1.)*.4,0.);}
      else if(k==6){float g=vn3(vBP*vec3(60.,60.,14.));c*=mix(.6,1.25,g);wR=.32;}
      else{c*=mix(.62,1.2,fin);wR=.95;wS=1.3;}
      if(uToon<.5&&k!=3){float sc=smoothstep(.50,.78,vn3(vBP*vec3(26.,8.,26.))*.62+vn3(vBP*vec3(120.,40.,120.))*.42);c*=mix(.90,1.16,sc);wR=mix(wR,min(1.,wR+.14),1.-sc);float fo=vn3(vBP*vec3(17.,4.5,17.)+vn3(vBP*9.)*1.6);float cr=1.-abs(fo*2.-1.);wH+=cr*(k==2||k==4?.0045:.011);
       if(uWorn>.5&&k<3){ // travelled leather: pressed folds, pale rubbed edges and sewn seams down the back and sides
        float f2=vn3(vBP*vec3(9.,3.2,9.)+vn3(vBP*5.)*2.3),c2=pow(1.-abs(f2*2.-1.),3.);wH+=c2*.016;c*=mix(.70,1.12,smoothstep(0.,.55,abs(f2-.5)*2.))*mix(.9,1.1,cr);c=mix(c,c*1.7+vec3(.018,.012,.008),smoothstep(.62,.9,c2*fin+.28*big)*.6);
        float sx=min(abs(vBP.x),abs(abs(vBP.x)-.105)),on=step(vBP.z,0.)*step(1.14,vBP.y)*step(vBP.y,1.42)*near;c*=1.-.55*on*smoothstep(.0045,.001,sx);wH-=on*smoothstep(.006,.0,sx)*.003;float st=on*smoothstep(.0022,.0012,abs(sx-.0085))*step(.42,fract(vBP.y*72.));c=mix(c,vec3(.30,.20,.12),st*.8);}}
      float dust=uDust*smoothstep(.55,.04,vBP.y+(big-.5)*.3)*(.4+.6*mid);c=mix(c,vec3(.16,.12,.085),dust*.55);wR=mix(wR,.95,dust*.6);if(uToon>.5){c=mix(c,diffuseColor.rgb*mix(1.12,1.,wM),.72);near*=.15;}wN*=near;wH*=mix(.45,1.,near)*(1.-uToon*.8);
      diffuseColor.rgb=c;}${FX_MAP}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(wR,.25,uFrost*.7);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=wM*(1.-uFrost);')
      .replace('#include <normal_fragment_maps>', `{vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vU),s1=dFdy(vU);vec3 N=normal,a1=cross(q1,N),a0=cross(N,q0);vec3 T=a1*s0.x+a0*s1.x,B=a1*s0.y+a0*s1.y;float dt=max(dot(T,T),dot(B,B)),sc=dt==0.?0.:inversesqrt(dt);normal=normalize(N+(T*wN.x+B*wN.y)*sc*.55);
      vec3 r1=cross(q1,normal),r2=cross(normal,q0);float D=dot(q0,r1);vec3 gr=sign(D)*(dFdx(wH)*r1+dFdy(wH)*r2);normal=normalize(abs(D)*normal-clamp(gr,-abs(D)*.9,abs(D)*.9));}`)
      .replace('#include <emissivemap_fragment>', `${FX_EM}{float nv=clamp(dot(normalize(vViewPosition),normal),0.,1.),fz=pow(1.-nv,3.);totalEmissiveRadiance+=(diffuseColor.rgb*.8+.02)*uRimC*fz*wS*.55;totalEmissiveRadiance+=uGhost*(.25+1.6*fz)+uGlow*uGlowK*fz*.5;}`); toonShade(s, true, null);
  };
  m.customProgramCacheKey = () => 'wear'; return m;
}

/** A hasty topknot: the bun loses its roundness and loose strands stick out of it and of the temples. */
const wild = new WeakMap(); function tousle(g) {
  let o = wild.get(g); if (o) return o; const P = g.attributes.position, Nn = g.attributes.normal, n = P.count, ix = g.index, names = Object.keys(g.attributes), at = {}; for (const k of names) at[k] = Array.from(g.attributes[k].array.slice(0, n * g.attributes[k].itemSize)); const I = ix ? Array.from(ix.array) : Array.from({ length: n }, (_, i) => i);
  let zm = 1e9; for (let i = 0; i < n; i++) zm = Math.min(zm, P.getZ(i)); const c = [0, 0, 0]; let m = 0; for (let i = 0; i < n; i++) if (P.getZ(i) < zm + .05) { c[0] += P.getX(i); c[1] += P.getY(i); c[2] += P.getZ(i); m++; } for (let i = 0; i < 3; i++) c[i] /= m;
  const bun = [], rest = [], R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), w = (x, y, z) => Math.sin(x * 71 + y * 43) * Math.sin(y * 89 - z * 57 + 1) + .6 * Math.sin(z * 131 + x * 97 + 2);
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = Math.hypot(x - c[0], y - c[1], z - c[2]), k = Math.max(0, Math.min(1, (.095 - d) / .035)), q = w(x, y, z), e = 1 + k * (.16 * q + .05), f = .0022 * q * (1 - k); (k > .5 ? bun : rest).push(i);
    at.position[i * 3] = c[0] + (x - c[0]) * e + Nn.getX(i) * f; at.position[i * 3 + 1] = c[1] + (y - c[1]) * (e + k * .12) + Nn.getY(i) * f; at.position[i * 3 + 2] = c[2] + (z - c[2]) * e + Nn.getZ(i) * f; }
  for (let s = 0; s < 120 && bun.length && rest.length; s++) { // ribbons of hair: root on the surface, out along the normal, then down
    const b = s < 78, r = b ? bun[Math.floor(R() * bun.length)] : rest[Math.floor(R() * rest.length)], N = [Nn.getX(r), Nn.getY(r), Nn.getZ(r)], a = [0, 1, 2].map(k => at.position[r * 3 + k]), t = [R() - .5, R() - .3, R() - .5], L = b ? .035 + R() * .075 : .03 + R() * .05, W = .0016 + R() * .0026, sx = [N[1] * t[2] - N[2] * t[1], N[2] * t[0] - N[0] * t[2], N[0] * t[1] - N[1] * t[0]], sl = Math.hypot(...sx) || 1, v0 = at.position.length / 3;
    for (let j = 0; j < 5; j++) for (const e of [-1, 1]) { const u = j / 4, h = W * (1 - u * .92) * e; for (const k of names) { const z = g.attributes[k].itemSize; if (k === 'position') for (let q = 0; q < 3; q++) at.position.push(a[q] + (N[q] * (b ? .75 : .3) + t[q] * 1.1) * L * u + (q === 1 ? -L * .8 * u * u : 0) + sx[q] / sl * h); else if (k === 'uv') at.uv.push(at.uv[r * 2] + e * .002, at.uv[r * 2 + 1]); else for (let q = 0; q < z; q++) at[k].push(at[k][r * z + q]); } }
    for (let j = 0; j < 4; j++) { const q = v0 + j * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  o = new THREE.BufferGeometry(); for (const k of names) { const q = g.attributes[k]; o.setAttribute(k, new THREE.BufferAttribute(new q.array.constructor(at[k]), q.itemSize, q.normalized)); } o.setIndex(I); o.boundingSphere = g.boundingSphere; wild.set(g, o); return o;
}
// ---------------------------------------------------------------- a living head
/** Camera position and lens, set once a frame, so every person can pick its own level of detail. */
export const VIEW = { p: new THREE.Vector3(), k: 1, a2c: true };
const M = { blink: 0, frown: 1, open: 2, smile: 3, raise: 4 };
export class Face {
  /** add(geo, mat, shadow) puts a skinned mesh on the body; mats collects materials for damage effects. */
  constructor(p, o, ix, add, mats) {
    const g = this.g = headGeos(p.face, ix), own = m => { mats.push(m); return m; }, ha = VIEW.a2c, hc = o.ghost ? 0xffffff : p.hc ?? 0x1a1210; this.w = [0, 0, 0, 0, 0]; this.t = Math.random() * 3; this.b = 1; this.lk = [0, 0]; this.lt = 0; this.masked = !!p.mask; this.sway = new THREE.Vector3(); this.t0 = Math.random() * 6;
    this.skin = own(skinMat(p.face, { tint: o.tint ?? p.tint })); this.head = add(g.skins[0], this.skin); this.head.morphTargetInfluences = this.w; this.lod = 0; this.parts = [];
    if (!p.mask) {
      this.eye = own(eyeMat(p.face, p.eye ?? 0x4a3018)); this.parts.push(add(g.eye, this.eye, false)); const c = add(g.cards, own(cardMat(new THREE.Color(hc).lerp(new THREE.Color(0x100c0a), .3), ha)), false); c.morphTargetInfluences = this.w; this.parts.push(c);
      if (g.beard) this.parts.push(add(g.beard, own(hairMat('long01', p.bc ?? hc, ha))));
      if (p.hair && g.hair[p.hair]) { const m = own(hairMat(p.hair, hc, ha)); this.uSway = m.userData.u.uSway; this.parts.push(add(p.katana ? tousle(g.hair[p.hair]) : g.hair[p.hair], m)); this.hairOn = !p.hat && !p.scarfHead; }
    }
    if (o.ghost) for (const m of [this.skin, ...this.parts.map(x => x.material)]) { m.emissive = new THREE.Color(o.ghost); m.emissiveIntensity = .5; }
  }
  /** Hair trails behind the movement and stirs in the wind. v: velocity, yaw: heading of the body. */
  blow(dt, v, yaw) { const u = this.uSway; if (!u || this.lod) return; const c = Math.cos(yaw), s = Math.sin(yaw), t = G.uTime.value, x = v.x * c - v.z * s, z = v.x * s + v.z * c, k = 1 - Math.exp(-dt * 6), sp = Math.min(1, Math.hypot(v.x, v.y, v.z) / 9), m = .010 + .022 * sp, f = q => Math.max(-.15, Math.min(.15, q)); const S = this.sway; S.x += (f(-x * .022) + Math.sin(t * (2.1 + 7 * sp) + this.t0) * m - S.x) * k; S.y += (f(-v.y * .012) + sp * .02 - S.y) * k; S.z += (f(-z * .022) + Math.sin(t * (1.6 + 6 * sp) + 1.3 + this.t0) * m - S.z) * k; u.value.copy(S); }
  /** Eyes open at once, for a photo. */
  wake() { this.b = 1; this.w[0] = 0; this.w[2] *= .3; if (this.eye) this.eye.userData.u.uShut.value = 0; }
  /** Blink, glance around, frown in battle, shout on the blow. mood: 0 calm .. 1 fight; shout 0..1; pain 0..1. */
  update(dt, d2, mood, shout, pain, dead) {
    const near = d2 < 90 ? 0 : d2 < 700 ? 1 : 2; if (near !== this.lod) { this.lod = near; this.head.geometry = this.g.skins[near]; for (const p of this.parts) p.visible = near < 2 || p !== this.parts[1]; } if (near === 2 || this.masked) return;
    this.t -= dt; if (this.t < 0) { this.t = 1.6 + Math.random() * 4; this.b = 0; } this.b = Math.min(1, this.b + dt * 7); const bl = dead ? 1 : Math.max(Math.sin(this.b * Math.PI), pain * .8), w = this.w, k = 1 - Math.exp(-dt * 14); w[0] = bl; w[1] += (Math.min(1, mood * .75 + shout * .5 + pain) - w[1]) * k; w[2] += (Math.min(1, shout + pain * .5 + (dead ? .25 : 0)) - w[2]) * k; w[3] += ((1 - mood) * .18 - w[3]) * k; w[4] += (shout * .2 - w[4]) * k;
    this.lt -= dt; if (this.lt < 0) { this.lt = .5 + Math.random() * 2.2; this.lx = (Math.random() - .5) * .5 * (1 - mood); this.ly = (Math.random() - .5) * .16 * (1 - mood); } this.eye.userData.u.uShut.value = bl * bl * (1 - this.eye.userData.u.uAwake.value); const L = this.eye.userData.u.uLook.value; L.x += (this.lx - L.x) * Math.min(1, dt * 22); L.y += (this.ly - L.y) * Math.min(1, dt * 22);
  }
}
