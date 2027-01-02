// The upper sky: drifting cumulus towers, a sea of cloud that closes beneath high flyers, and a temple that floats above it.
import * as THREE from 'three';
import { NOISE, ATMOS_PARS, atmosUniforms, G } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import * as K from './kit.js';
import { rockGeo, xf, clean, treeGeo } from './geo.js';
import { rng, smooth, lerp, TAU, V, clamp } from '../core/util.js';

export const CLOUD_Y = 430;
const lathe = (p, s = 14) => clean(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), s));

function puffs(q) {
  const r = rng(515), C = []; const n = q.grass >= .9 ? 64 : q.grass >= .5 ? 46 : 26;
  for (let i = 0; i < n; i++) { const a = i / n * TAU * 7.3 + r(), R = 240 + 2300 * Math.sqrt((i + .5) / n), w = r.range(110, 230), tall = i % 5 ? r.range(.5, 1.3) : r.range(1.9, 2.9), cx = Math.cos(a) * R, cz = Math.sin(a) * R, y = CLOUD_Y + r.range(-10, 60), m = 9 + (r() * 6 | 0) + (tall > 1.8 ? 7 : 0); for (let j = 0; j < m; j++) { const b = r() * TAU, d = Math.sqrt(r()) * w, k = 1 - d / w; C.push([cx + Math.cos(b) * d * 1.3, y + k * k * w * tall * r.range(.4, 1), cz + Math.sin(b) * d, r.range(.5, .8) * w * (.6 + .5 * k), r()]); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new THREE.InstancedBufferAttribute(new Float32Array(C.length * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(C.length), 1); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', A); g.setAttribute('aS', B); g.instanceCount = C.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: atmosUniforms(), transparent: true, depthWrite: false, vertexShader: `attribute vec4 aP;attribute float aS;uniform float uTime;varying vec2 vU;varying vec3 vW,vR,vF,vC;varying float vS,vK;
    void main(){vec3 c=aP.xyz;c.xz+=vec2(1.,.35)*uTime*1.6;c.xz=mod(c.xz-cameraPosition.xz+3000.,6000.)-3000.+cameraPosition.xz;vec3 f=normalize(cameraPosition-c);vec3 r=normalize(vec3(f.z,0.,-f.x));vec3 u=cross(f,r);vU=position.xy;vS=aS;vR=r;vF=f;vC=u;vec3 w=c+(r*position.x+u*position.y)*aP.w;vW=w;float d=distance(cameraPosition,c);vK=smoothstep(aP.w*.35,aP.w*1.5,d)*smoothstep(2900.,2100.,d);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec2 vU;varying vec3 vW,vR,vF,vC;varying float vS,vK;uniform float uTime;${NOISE}${ATMOS_PARS}
    void main(){float r=length(vU);if(r>1.||vK<.004)discard;vec2 q=vU*1.7+vS*37.;float n=fbm(q+vec2(uTime*.012,0.)),n2=vn(q*5.3+n*2.),big=vn(q*.95+11.);float e=1.-r-(1.-n)*.62-(1.-n2)*.13+(big-.62)*.62*smoothstep(1.,.75,r);float a=smoothstep(-.02,.24,e);if(a<.004)discard;
     vec2 bump=(vec2(fbm(q+vec2(.12,0.)),fbm(q+vec2(0.,.12)))-n)*4.2;float z=sqrt(max(0.,1.-r*r));vec3 N=normalize(vR*(vU.x-bump.x)+vC*(vU.y-bump.y)+vF*(z+.25));
     float l=dot(N,uSunDir)*.5+.5;float b=smoothstep(.36,.52,l)*.62+smoothstep(.62,.76,l)*.38;b*=mix(.72,1.,smoothstep(-.8,.5,vU.y));vec3 c=mix(mix(uCloudDark,uCloudLit,.34)*.96+uZenith*.05,uCloudLit*1.06,b);
     float s=max(dot(normalize(vW-cameraPosition),uSunDir),0.);c+=uSunCol*pow(s,9.)*(1.-smoothstep(0.,.35,e))*1.3;c+=vec3(.6,.7,1.)*uFlash*.7;
     vec3 D=vW-cameraPosition;float d=length(D);D/=d;c=applyFog(c,cameraPosition,D,d);c=mix(c,skyBase(normalize(vec3(D.x,max(D.y,0.)*.6+.015,D.z))),smoothstep(700.,2700.,d)*.72);gl_FragColor=vec4(c,a*vK*.97);}` }));
  m.frustumCulled = false; m.layers.set(LAYER.FX); m.renderOrder = -14; const tmp = C.map(c => ({ c, d: 0 })); let last = V(1e9, 0, 0);
  // sort far to near, only after real movement
  m.userData.sort = (p, t) => { if (last.distanceToSquared(p) < 900) return; last.copy(p); const w = t * 1.6, W = (x, o) => ((x - o + 3000) % 6000 + 6000) % 6000 - 3000; for (const q of tmp) { const x = W(q.c[0] + w, p.x), z = W(q.c[2] + w * .35, p.z), y = q.c[1] - p.y; q.d = x * x + y * y + z * z; } tmp.sort((a, b) => b.d - a.d); tmp.forEach((q, i) => { A.setXYZW(i, q.c[0], q.c[1], q.c[2], q.c[3]); B.setX(i, q.c[4]); }); A.needsUpdate = B.needsUpdate = true; };
  m.userData.sort(V(0, 0, 0), 0); return m;
}
function sea() {
  const g = new THREE.RingGeometry(0, 1, 72, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), k = r > 0 ? r * r * 6800 / r : 0; p.setXYZ(i, x * k, 0, -y * k); }
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...atmosUniforms(), uK: { value: 0 }, uC0: { value: new THREE.Vector2() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec3 vW;varying float vH;uniform float uTime;${NOISE}float H(vec2 p){return fbm(p*.0021+uTime*.004)*.75+vn(p*.0105+uTime*.01)*.25;}void main(){vec4 w=modelMatrix*vec4(position,1.);float d=length(position.xz);vH=H(w.xz);w.y+=(vH-.5)*190.*smoothstep(9000.,600.,d);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW;varying float vH;uniform float uTime,uK;uniform vec2 uC0;${NOISE}${ATMOS_PARS}float H(vec2 p){return fbm(p*.0021+uTime*.004)*.75+vn(p*.0105+uTime*.01)*.25;}float W(vec2 p){return fbm(p*.018-uTime*.02);}
    void main(){vec3 D=vW-cameraPosition;float d=length(D);D/=d;vec2 p=vW.xz;float lod=smoothstep(2600.,500.,d);const float e=14.;float h=H(p);vec2 gd=vec2(H(p+vec2(e,0.))-h,H(p+vec2(0.,e))-h)*230./e;float w=W(p);if(lod>.01)gd+=vec2(W(p+vec2(3.,0.))-w,W(p+vec2(0.,3.))-w)*3.2*lod;vec3 N=normalize(vec3(-gd.x,1.,-gd.y));
     float l=dot(N,uSunDir)*.5+.5;float b=smoothstep(.55,.70,l)*.6+smoothstep(.76,.90,l)*.4;vec3 c=mix(uCloudDark*.80+uZenith*.10,uCloudLit*.98,b*(.55+.45*smoothstep(.34,.62,h)));float s=max(dot(D,uSunDir),0.);c+=uSunCol*pow(s,8.)*.35+vec3(.6,.7,1.)*uFlash*.7;
     float r=length(p);float t=mix(.78,.20,smoothstep(0.,.8,uK))-.42*smoothstep(500.,1500.,r)*smoothstep(0.,.12,uK);float a=smoothstep(t,t+.13,h+(w-.5)*.30)*smoothstep(0.,.05,uK)*smoothstep(8.,90.,d);c=mix(c,skyBase(normalize(vec3(D.x,.015,D.z))),smoothstep(1100.,5200.,d)*.9);gl_FragColor=vec4(c,a);}` }));
  m.frustumCulled = false; m.layers.set(LAYER.FX); m.renderOrder = -15; m.visible = false; m.position.y = CLOUD_Y - 26; return m;
}
/** A walkable island above the clouds with a shrine worth the climb. */
function skyTemple(L, x, y, z, seed) {
  const s = 34, rk = rockGeo(seed, 4, 16, .08), p = rk.attributes.position; for (let i = 0; i < p.count; i++) { const Y = p.getY(i), k = Y < 0 ? 1 - Math.min(.86, (-Y) ** 1.3) : 1; p.setXYZ(i, p.getX(i) * k, Y < 0 ? Y * 1.7 : Y * .05, p.getZ(i) * k); } rk.computeVertexNormals(); const m = new THREE.Mesh(rk, L.mat('rockSky')); m.scale.setScalar(s); m.position.set(x, y, z); L.group.add(m); const g = new THREE.Mesh(clean(new THREE.CylinderGeometry(s * .86, s * .92, 2.6, 40)), L.mat('leafy')); g.position.set(x, y + .9, z); g.receiveShadow = true; L.group.add(g);
  const Y = y + 2.2; L.cyl(x, z, s * .87, y - 8, Y); L.add('ivory', xf(lathe([[0, 0], [15, 0], [15, .5], [13.6, .5], [13.6, .9], [0, .9]], 48), x, Y, z)); L.cyl(x, z, 15, Y - 1, Y + .5); L.cyl(x, z, 13.6, Y, Y + .9);
  K.tower(L, x, z - 5, 4.6, 30, { y: Y + .9, roof: 1, mat: 'ivory' }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; K.stoneLantern(L, x + Math.cos(a) * 14.3, z + Math.sin(a) * 14.3, 1.3, { y: Y + .5 }); K.column(L, x + Math.cos(a + .39) * 21, z + Math.sin(a + .39) * 21, 8, .6, { y: Y, broken: i % 3 === 1 }); } K.arch(L, x, z + 21, 0, 5.4, 6, { y: Y - .2 });
  const lm = L.leafMat(0xff9cc8), bm = L.mats['trunkbroad'] || L.mat('bark'), tg = treeGeo('broad', 1), M4 = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .6, k = .8 + (i % 3) * .2; M4.push(new THREE.Matrix4().compose(V(x + Math.cos(a) * 26, Y - .1, z + Math.sin(a) * 26), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i * 2.1), V(k, k, k))); } L.inst(tg.trunk, bm, M4); if (tg.leaves) L.inst(tg.leaves, lm, M4).receiveShadow = false;
  L.skyTemple = { x, y: Y + .9, z };
}
export class HighSky {
  constructor(L) { this.L = L; this.p = puffs(L.q); this.s = sea(); this.k = 0; L.group.add(this.s, this.p); const a = (L.def.seed || 1) * 1.7; skyTemple(L, Math.cos(a) * 300, 760 + (L.def.id % 3) * 90, Math.sin(a) * 300, 40 + L.def.id); L.updaters.push(dt => this.update(dt)); }
  update() { const c = this.L.game.camera.position; this.p.visible = !G.uSkyOn.value || c.y > 160; this.p.userData.sort(c, G.uTime.value); const k = smooth(CLOUD_Y - 20, CLOUD_Y + 420, c.y); this.s.visible = k > .001; this.s.material.uniforms.uK.value = k; this.s.position.x = c.x; this.s.position.z = c.z; }
}
