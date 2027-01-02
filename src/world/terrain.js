// Heightfield terrain with splatted PBR layers, a reactive "scar" map (burn/frost/crack/trample) and GPU grass.
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { TEX } from './textures.js';
import { plantRing, bladeRing, litterRing } from './foliage.js';
import { clamp, lerp } from '../core/util.js';

/** Default edge of the detailed ground; a realm may ask for more with def.size. */
export const SIZE = 400, N = 256, HALF = SIZE / 2;
const SCAR = 512;
/** Realms name bright greens; the ground wears a calmer, sunlit version of them. */
const nat = (c, k = .5) => { const q = new THREE.Color(c), l = q.r * .3 + q.g * .6 + q.b * .1; return q.setRGB(l + (q.r - l) * .7, l + (q.g - l) * .7, l + (q.b - l) * .7).multiplyScalar(k); };

/** What falls from the trees of each realm: petals, maple leaves, embers of autumn. */
const LITTER = { 1: [0xff9cc4, 0xffc4da, 0xb8c860], 2: [0xd8481a, 0xf09a28, 0x9a3414], 3: [0xff9cc8, 0xffd0e4, 0xe070a8], 4: [0x8cc050, 0xe8d080, 0xff9ab8], 5: [0xc84a1a, 0xe8962a, 0x6e3218], 6: [0xff88bc, 0xffc0dc, 0xf0b040], 7: [0xffa8c8, 0xffe4ee, 0xf0a038], 8: [0xffd070, 0xffb0c8, 0xe88038], 9: [0xff90b4, 0xffd880, 0xff7a58], 10: [0xf4a0b8, 0xf8c4d0, 0xd87890] };
const nat2 = c => new THREE.Color(c).multiplyScalar(.8);
export class Terrain {
  constructor(def, quality) {
    const S = this.size = def.size || SIZE, HALF = this.half = S / 2, CELL = this.cell = S / N; this.def = def; const h = this.h = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) h[j * (N + 1) + i] = def.height(i * CELL - HALF, j * CELL - HALF);
    this.group = new THREE.Group(); this.scarData = new Uint8Array(SCAR * SCAR * 4);
    this.scar = new THREE.DataTexture(this.scarData, SCAR, SCAR); this.scar.magFilter = this.scar.minFilter = THREE.LinearFilter; this.scar.needsUpdate = true; this.scarDirty = false; this.scarT = 0;
    // beyond the detailed ground: the wide country, on a grid twice as coarse whose lines meet the first one
    if (def.wide) { const c = CELL * 2, n = 222, H = n * c / 2, w = this.w = { c, n, H, h: new Float32Array((n + 1) * (n + 1)) }; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = i * c - H, z = j * c - H; w.h[j * (n + 1) + i] = Math.abs(x) < HALF && Math.abs(z) < HALF ? h[Math.round((z + HALF) / CELL) * (N + 1) + Math.round((x + HALF) / CELL)] : def.height(x, z); } }
    this._mesh(); this._grass(quality);
  }
  height(x, z) {
    const HALF = this.half, CELL = this.cell, u = (x + HALF) / CELL, v = (z + HALF) / CELL;
    if (u < 0 || v < 0 || u >= N || v >= N) return this.w ? this._far(x, z) : this.def.height(x, z);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (N + 1) + i, h = this.h;
    // match the triangle split used by the mesh so feet never float
    return a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + N + 1] - h[k]) * b
      : h[k + N + 2] + (h[k + N + 1] - h[k + N + 2]) * (1 - a) + (h[k + 1] - h[k + N + 2]) * (1 - b);
  }
  _far(x, z) { const { c, n, H, h } = this.w, u = (x + H) / c, v = (z + H) / c; if (u < 0 || v < 0 || u >= n || v >= n) return this.def.height(x, z); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (n + 1) + i; return a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + n + 1] - h[k]) * b : h[k + n + 2] + (h[k + n + 1] - h[k + n + 2]) * (1 - a) + (h[k + 1] - h[k + n + 2]) * (1 - b); }
  normal(x, z, out) { const e = .9; return out.set(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize(); }
  _splat(x, z, h) {
    const e = 1.2, H = this.def.height, sl = Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e);
    return this.def.splat(x, z, h, sl);
  }
  _grid(n, half, heightAt, splatAt) {
    const pos = new Float32Array((n + 1) ** 2 * 3), sp = new Float32Array((n + 1) ** 2 * 4), idx = new Uint32Array(n * n * 6), c = 2 * half / n;
    for (let j = 0, p = 0; j <= n; j++) for (let i = 0; i <= n; i++, p++) {
      const x = i * c - half, z = j * c - half, y = heightAt(x, z, i, j); pos.set([x, y, z], p * 3); sp.set(splatAt(x, z, y), p * 4);
    }
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; idx.set([a, d, b, b, d, e], k); k += 6; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('splat', new THREE.BufferAttribute(sp, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g;
  }
  _mesh() {
    const HALF = this.half;
    const L = this.def.layers.map(k => TEX[k]), glow = this.def.lavaGlow;
    const u = this.u = { uToon: G.uToon, tScar: { value: this.scar }, uTime: G.uTime, uLava: { value: new THREE.Color(glow ?? 0) }, uWet: { value: this.def.wet || 0 }, uSnow: { value: this.def.snow || 0 }, uGB: { value: nat(this.def.grass?.base ?? 0) }, uGT: { value: nat(this.def.grass?.tip ?? 0) }, uGOn: { value: this.def.grass ? 1 : 0 }, uCap: { value: this.def.cap ?? 78 }, uS3: { value: this.def.scale3 || .17 }, uRk: { value: new THREE.Color(this.def.rockCol ?? 0xffffff) }, uRift: { value: this.def.rift ? 1 : 0 } };
    L.forEach((t, i) => { u['a' + i] = { value: t.a }; u['n' + i] = { value: t.n }; });
    const m = this.mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 splat;varying vec4 vS;varying vec3 vW,vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=splat;vW=position;vNw=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vS;varying vec3 vW,vNw;uniform sampler2D a0,a1,a2,a3,n0,n1,n2,n3,tScar;uniform float uTime,uWet,uSnow;uniform vec3 uLava,uGB,uGT;uniform float uGOn,uCap,uS3,uRift;uniform vec3 uRk;uniform float uToon;vec4 tn;vec3 tdw;float tH;vec4 scar;float vNight=0.;
        ${NOISE}
        void lay(sampler2D a,sampler2D n,vec2 uv,out vec4 c,out vec4 m){float k=vn(vW.xz*.045);float tb=uToon*3.2;c=mix(texture2D(a,uv,tb),texture2D(a,uv.yx*.37+.3,tb),smoothstep(.35,.65,k)*.75);m=mix(texture2D(n,uv),vec4(texture2D(n,uv.yx*.37+.3).yxzw),smoothstep(.35,.65,k)*.75);}`)
        .replace('#include <map_fragment>', `
        scar=texture2D(tScar,vW.xz/${this.size.toFixed(1)}+.5);vec4 c0,c1,c2,c3,m0,m1,m2,m3;vec2 q=vW.xz;
        lay(a0,n0,q*.26,c0,m0);lay(a1,n1,q*.21,c1,m1);if(uS3>.2){c3=texture2D(a3,q*uS3,uToon*1.2);m3=texture2D(n3,q*uS3);c3.rgb*=.86+.28*vn(q*.09);}else lay(a3,n3,q*.17,c3,m3);
        vec3 w3=pow(abs(normalize(vNw)),vec3(4.));w3/=w3.x+w3.y+w3.z;vec3 P=vW*.105;
        float rb=uToon*2.;c2=texture2D(a2,P.zy,rb)*w3.x+texture2D(a2,P.xz,rb)*w3.y+texture2D(a2,P.xy,rb)*w3.z;vec4 rx=texture2D(n2,P.zy),ry=texture2D(n2,P.xz),rz=texture2D(n2,P.xy);m2=rx*w3.x+ry*w3.y+rz*w3.z;
        vec4 c2b=texture2D(a2,P.zy*4.1)*w3.x+texture2D(a2,P.xz*4.1)*w3.y+texture2D(a2,P.xy*4.1)*w3.z;float fr=0.;if(uToon<.5){fr=smoothstep(45.,140.,distance(vW,cameraPosition));vec3 Q=P*.23+.37;c2=mix(c2,texture2D(a2,Q.zy)*w3.x+texture2D(a2,Q.xz)*w3.y+texture2D(a2,Q.xy)*w3.z,fr*.8);rx=mix(rx,texture2D(n2,Q.zy),fr*.8);ry=mix(ry,texture2D(n2,Q.xz),fr*.8);rz=mix(rz,texture2D(n2,Q.xy),fr*.8);}c2=mix(c2,c2b,(.25-.25*uToon)*(1.-fr));{float yy=vW.y+vn(vW.xz*.06)*5.+vn(vW.xz*.35)*.7;float st=vn(vec2(yy*.30,3.))*.7+vn(vec2(yy*1.1,9.))*.3;float ver=1.-w3.y;c2.rgb*=mix(vec3(1.),mix(vec3(.84,.86,.96),vec3(1.14,1.08,.98),smoothstep(.42,.58,st)),ver*.6);rx.xy+=vec2(0.,(st-.5)*.2)*ver;c2.rgb*=uRk;}
        vec4 w=vS;w=max(w+(vec4(c0.a,c1.a,c2.a,c3.a)-.5)*.7*step(.01,w),0.);float mx=max(max(w.x,w.y),max(w.z,w.w));w=max(w-mx+.22,0.);w/=w.x+w.y+w.z+w.w;
        vec4 cc=c0*w.x+c1*w.y+c2*w.z+c3*w.w;tn=m0*w.x+m1*w.y+m2*w.z+m3*w.w;tH=cc.a;
        vec2 nn=(m0.xy*2.-1.)*w.x+(m1.xy*2.-1.)*w.y+(m3.xy*2.-1.)*w.w;
        tdw=vec3(nn.x,0.,nn.y)+(vec3(0.,rx.y*2.-1.,rx.x*2.-1.)*w3.x+vec3(ry.x*2.-1.,0.,ry.y*2.-1.)*w3.y+vec3(rz.xy*2.-1.,0.)*w3.z)*w.z*1.25;
        vec3 al=cc.rgb*cc.rgb*mix(1.,tn.a,.7);al*=.72+.56*vn(vW.xz*.021+3.);if(uToon>.5){float ps=vn(vW.xz*vec2(.55,.9))*.6+vn(vW.xz*vec2(2.3,1.4)+9.)*.4;al*=.86+.26*smoothstep(.36,.60,ps);tdw*=.35;}{float gw=w.x;float lm=dot(al,vec3(.3,.6,.1));al=mix(al,mix(uGB,uGT,.30+.5*vn(vW.xz*.16))*(.35+lm*4.)*mix(vec3(1.),vec3(.52,.74,.62),smoothstep(70.,210.,distance(vW,cameraPosition))),gw*uGOn*.6);}
        {float cp=smoothstep(uCap,uCap+14.,vW.y+(vn(vW.xz*.05)-.5)*34.)*smoothstep(.30,.62,normalize(vNw).y+(tH-.5)*.25);al=mix(al,vec3(.80,.87,.97),cp);tdw*=1.-cp*.6;}
        if(uSnow>0.){float sn=smoothstep(-46.,-40.,vW.z+step(18.,vW.y)*200.)*smoothstep(.45,.8,normalize(vNw).y+(tH-.5)*.3)*uSnow;al=mix(al,vec3(.78,.85,.96),sn);tdw*=1.-sn*.6;}
        float bn=vn(vW.xz*3.)*.3+vn(vW.xz*9.)*.2;float burn=smoothstep(.2,.65,scar.r+bn*step(.02,scar.r)-.15);al=mix(al,vec3(.012,.010,.009)*(.6+tH),burn*.93);
        float ck=scar.b;if(ck>.02){vec2 cq=vW.xz*1.1;vec2 ci=floor(cq);float d1=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 r=g+h22(ci+g)-fract(cq);float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}float cl=smoothstep(.16*ck,.0,sqrt(d2)-sqrt(d1))*smoothstep(.05,.5,ck);al*=1.-cl*.9;tdw*=1.+cl;}
        float ice=smoothstep(.25,.7,scar.g+bn*.4*step(.02,scar.g));al=mix(al,vec3(.55,.75,.9),ice*.75);
        if(uRift>0.){float rs=smoothstep(-10.,10.,(vW.x-vW.z)*.70711+(vn(vW.xz*.045)-.5)*26.),lm=dot(al,vec3(.3,.6,.1));vec3 dk=mix(vec3(lm)*vec3(.60,.52,.86),al*vec3(.50,.44,.72),.35+.35*w.w);al=mix(al,dk*mix(1.05,.72,w.z)+w.x*vec3(.018,.004,.05),rs);vNight=rs;}
        diffuseColor.rgb*=al;`)
        .replace('#include <roughnessmap_fragment>', `float pud=uWet*smoothstep(.55,.40,tH)*smoothstep(.75,.98,normalize(vNw).y);float roughnessFactor=mix(tn.b,.25,uWet*.45);roughnessFactor=mix(roughnessFactor,.05,pud);diffuseColor.rgb*=1.-uWet*.35;tdw*=1.-pud*.8;roughnessFactor=mix(max(roughnessFactor,.62-uWet*.4),roughnessFactor,pud);roughnessFactor=mix(roughnessFactor,.12,ice);`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
{float gl=max(max(pud,ice),uWet*.5);material.specularColor*=mix(.55,1.,gl);material.specularF90=mix(.10,1.,gl);}`)
        .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(tdw,0.)).xyz*.7);')
        .replace('#include <emissivemap_fragment>', `{float lv=smoothstep(.40,.06,c3.a)*w.w;float f=.55+.45*vn(vW.xz*.5+uTime*.25);totalEmissiveRadiance+=uLava*lv*f*(.4+1.4*vn(vW.xz*.12-uTime*.05));
        if(vNight>.01){float a=vn(vW.xz*.21+3.),b=vn(vW.xz*.43+17.),v=smoothstep(.022,.0,abs(a-.5+(b-.5)*.5))*smoothstep(.52,.72,vn(vW.xz*.05+40.))*(.55+.45*sin(uTime*1.3+vW.x*.2+vW.z*.13));totalEmissiveRadiance+=vec3(.62,.16,1.7)*v*vNight*(1.-scar.r)*(.35+.9*(1.-tH))*1.5;}}`);
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=.5;');
    };
    m.customProgramCacheKey = () => 'ground' + this.size;
    const inner = new THREE.Mesh(this._grid(N, HALF, (x, z, i, j) => this.h[j * (N + 1) + i], (x, z, h) => this._splat(x, z, h)), m);
    inner.receiveShadow = true; inner.castShadow = true;
    const R = 900, on = 200, outer = new THREE.Mesh(this._grid(on, R, (x, z) => { const e = Math.max(Math.abs(x), Math.abs(z)); return this.def.height(x, z) - (e < (this.w ? this.w.H - 10 : HALF - 2) ? 14 : 0); }, (x, z, h) => this._splat(x, z, h)), m);
    // the ground is drawn in tiles, so whatever lies outside the view costs nothing
    this.inner = inner; const T = 6, st = N / T, g = inner.geometry, ix = g.index.array; g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, tiles = []; for (let b = 0; b < T; b++) for (let a = 0; a < T; a++) { const x0 = Math.round(a * st), x1 = Math.round((a + 1) * st), z0 = Math.round(b * st), z1 = Math.round((b + 1) * st), I = new Uint32Array((x1 - x0) * (z1 - z0) * 6); let o = 0, lo = 1e9, hi = -1e9; for (let j = z0; j < z1; j++) { const s = (j * N + x0) * 6; I.set(ix.subarray(s, s + (x1 - x0) * 6), o); o += (x1 - x0) * 6; for (let i = x0; i <= x1; i++) { const h = this.h[j * (N + 1) + i]; if (h < lo) lo = h; if (h > hi) hi = h; } } const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(I, 1)); const C = this.cell, cx = (x0 + x1) / 2 * C - HALF, cz = (z0 + z1) / 2 * C - HALF, r = Math.hypot((x1 - x0) * C / 2, (z1 - z0) * C / 2, (hi - lo) / 2 + 3); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, (lo + hi) / 2, cz), r); const m2 = new THREE.Mesh(q, m); m2.receiveShadow = m2.castShadow = true; tiles.push(m2); }
    if (this.w) tiles.push(...this._wide(m));
    this.group.add(...tiles, outer); this.group.matrixAutoUpdate = false;
  }
  /** The wide country in tiles, without the part the detailed ground covers. */
  _wide(m) {
    const { c, n, H, h } = this.w, S = n + 1, P = new Float32Array(S * S * 3), Q = this.w.sp = new Float32Array(S * S * 4), Nn = this.w.nr = new Float32Array(S * S * 3), HALF = this.half, at = (i, j) => h[Math.min(n, Math.max(0, j)) * S + Math.min(n, Math.max(0, i))];
    for (let j = 0, p = 0; j <= n; j++) for (let i = 0; i <= n; i++, p++) { const x = i * c - H, z = j * c - H, e = Math.max(Math.abs(x), Math.abs(z)), dx = (at(i + 1, j) - at(i - 1, j)) / (2 * c), dz = (at(i, j + 1) - at(i, j - 1)) / (2 * c), l = Math.hypot(dx, 1, dz); P[p * 3] = x; P[p * 3 + 1] = h[p] - (e < HALF - 1 ? e < HALF - c * 1.5 ? 14 : .12 : 0); P[p * 3 + 2] = z; Nn[p * 3] = -dx / l; Nn[p * 3 + 1] = 1 / l; Nn[p * 3 + 2] = -dz / l; if (e > HALF - c * 2.5) Q.set(this.def.splat(x, z, h[p], Math.hypot(dx, dz) * 1.12), p * 4); }
    const at3 = (a, s) => new THREE.BufferAttribute(a, s), pos = at3(P, 3), sp = at3(Q, 4), nr = at3(Nn, 3), T = 6, st = n / T, out = []; for (let b = 0; b < T; b++) for (let a = 0; a < T; a++) { const I = []; let lo = 1e9, hi = -1e9; for (let j = b * st; j < (b + 1) * st; j++) for (let i = a * st; i < (a + 1) * st; i++) { const e = Math.max(Math.abs((i + .5) * c - H), Math.abs((j + .5) * c - H)); if (e < HALF - c * 2) continue; const k = j * S + i, d = k + S; I.push(k, d, k + 1, k + 1, d, d + 1); lo = Math.min(lo, h[k]); hi = Math.max(hi, h[k]); } if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('splat', sp); g.setAttribute('normal', nr); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); const w = st * c, X = a * w - H + w / 2, Z = b * w - H + w / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(X, (lo + hi) / 2, Z), Math.hypot(w * .72, (hi - lo) / 2 + 8)); const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.castShadow = true; q.matrixAutoUpdate = false; out.push(q); } return out;
  }
  /** Paint a reaction into the ground. ch: 0 burn, 1 frost, 2 crack, 3 trample. */
  paint(x, z, r, ch, amt = 1) {
    const HALF = this.half, s = SCAR / this.size, cx = (x + HALF) * s, cz = (z + HALF) * s, R = r * s, d = this.scarData;
    for (let j = Math.max(0, cz - R | 0); j <= Math.min(SCAR - 1, cz + R + 1); j++) for (let i = Math.max(0, cx - R | 0); i <= Math.min(SCAR - 1, cx + R + 1); i++) {
      const q = 1 - Math.hypot(i - cx, j - cz) / R; if (q <= 0) continue; const k = (j * SCAR + i) * 4 + ch; d[k] = Math.max(d[k], Math.min(255, amt * 255 * Math.min(1, q * 1.8)));
      if (ch === 0) d[k + 1] = d[k + 1] * (1 - q);
    }
    this.scarDirty = true;
  }
  update(dt) { this.scarT -= dt; if (this.scarDirty && this.scarT <= 0) { this.scar.needsUpdate = true; this.scarDirty = false; this.scarT = .08; } if (this.grass) { const u = this.gu, c = this.eye; u.uCam.value.copy(G.uPlayer.value); if (c) { if (c.position.distanceToSquared(u.uCam.value) > 90) u.uCam.value.copy(c.position); const e = c.matrixWorld.elements, l = Math.hypot(e[8], e[10]), k = Math.min(1, l * 1.5) / (l || 1); u.uFw.value.set(-e[8] * k, -e[10] * k); } } }
  _grass(q) {
    const cfg = this.def.grass; if (!cfg || q.grass <= 0) return; const HALF = this.half, CELL = this.cell, SIZE = this.size;
    const data = new Float32Array((N + 1) ** 2 * 4), pos = this.inner.geometry.attributes.splat, nor = this.inner.geometry.attributes.normal;
    for (let k = 0; k < (N + 1) ** 2; k++) { const x = (k % (N + 1)) * CELL - HALF, z = (k / (N + 1) | 0) * CELL - HALF, water = this.def.water !== undefined && this.h[k] < this.def.water + .35 ? 0 : 1; data.set([this.h[k], clamp((pos.getX(k) - .35) * 2) * water * (cfg.mask ? cfg.mask(x, z) : 1), nor.getX(k), nor.getZ(k)], k * 4); }
    let NN = N, F = this, D = data; if (this.w) { const w = this.w, n = NN = w.n * 2, S = n + 1, S2 = w.n + 1, o = (n - N) / 2; D = new Float32Array(S * S * 4); F = { half: w.H, cell: CELL, size: SIZE }; for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) { const a = i - o, b = j - o; if (a >= 0 && b >= 0 && a <= N && b <= N) { const q = (b * (N + 1) + a) * 4; D[k * 4] = data[q]; D[k * 4 + 1] = data[q + 1]; D[k * 4 + 2] = data[q + 2]; D[k * 4 + 3] = data[q + 3]; continue; } const x = i * CELL - w.H, z = j * CELL - w.H, q = Math.min(w.n, Math.round(j / 2)) * S2 + Math.min(w.n, Math.round(i / 2)), y = i === n || j === n ? w.h[q] : this._far(x, z), r = Math.hypot(x, z); D[k * 4] = y; D[k * 4 + 1] = r > 345 || this.def.water !== undefined && y < this.def.water + .35 ? 0 : clamp((w.sp[q * 4] - .35) * 2) * (cfg.mask ? cfg.mask(x, z) : 1); D[k * 4 + 2] = w.nr[q * 3]; D[k * 4 + 3] = w.nr[q * 3 + 2]; } }
    const tex = new THREE.DataTexture(D, NN + 1, NN + 1, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
    const c = x => nat(x), fr = cfg.frost || [cfg.base, cfg.tip, cfg.dry]; this.gu = { tHm: { value: tex }, tScar: { value: this.scar }, uTime: G.uTime, uCam: { value: new THREE.Vector3() }, uFw: { value: new THREE.Vector2() }, uWind: G.uWind, uCA: { value: c(fr[0]) }, uCB: { value: c(fr[1]) }, uCD: { value: c(fr[2]) }, uGH: { value: cfg.h || .7 }, uSunDir: G.uSunDir, uSunCol: G.uSunCol, uRift: { value: this.def.rift ? 1 : 0 } };
    F.gu = this.gu; // the wide maps hand over a plain object, and without this every blade has no height
    const R1 = 26 + 12 * q.grass, a2c = q.msaa > 0, add = o => { const m = plantRing(F, NN, { a2c, ...o }); if (m) { this.group.add(m); this.grass = m; } };
    const R0 = 13 + 4 * q.grass; this.group.add(this.grass = bladeRing(F, NN, { count: Math.round(8200 * q.grass), R: R0, blades: 13 }));
    add({ count: Math.round(15000 * q.grass), R: R1, inner: R0, quads: 2, wide: 1.8 }); if (q.grass >= .5) add({ count: Math.round(13000 * q.grass), R: 60 + 40 * q.grass, inner: R1, quads: 2, size: 1.2, wide: 3, jit: 2.2 });
    const lt = LITTER[this.def.id]; if (lt) this.group.add(litterRing(F, NN, { count: Math.round(13000 * q.grass), size: this.def.id === 10 ? .055 : .088, R: 24 + 6 * q.grass, col: lt.map(nat2), water: this.def.water }));
    if (this.def.flowers) add({ count: Math.round(2600 * q.grass), R: 20 + 14 * q.grass, quads: 2, jit: .5, flowers: this.def.flowers });
  }
  /** Forget every mark painted so far. */
  wipe() { this.scarData.fill(0); this.scarDirty = true; }
  dispose() { this.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.scar.dispose(); this.gu?.tHm.value.dispose(); }
}
