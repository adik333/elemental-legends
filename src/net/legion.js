// The marching legions: hundreds of polygons, one draw call for each kind of soldier. Limbs move in the shader, so a full wave costs next to nothing.
import * as THREE from 'three';
import { limbGeo, spikeGeo, rockGeo, crystalGeo, xf } from '../world/geo.js';
import { G, NOISE } from '../core/shaderlib.js';
import { V, clamp } from '../core/util.js';
import { toonShade } from '../enemies/human.js';

// limbs: 0 trunk, 1 head, 2/3 left thigh and shin, 4/5 right, 6/7 left arm, 8/9 right arm with the weapon
const POSE = `attribute float aP;attribute vec3 aM;attribute vec4 iA;attribute vec4 iB;varying vec3 vM;varying vec4 vS;varying vec3 vO;
mat3 rX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}mat3 rZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void turn(mat3 m,vec3 o,inout vec3 p,inout vec3 n){p=m*(p-o)+o;n=m*n;}
void pose(inout vec3 p,inout vec3 n){float k=floor(aP+.5),ph=iA.x,mv=iA.y,at=iA.z,sd=(k<4.||(k>5.5&&k<7.5))?1.:-1.;float wd=smoothstep(0.,.38,at)*(1.-smoothstep(.40,.56,at)),ht=smoothstep(.40,.56,at)*(1.-smoothstep(.70,1.,at));float idle=sin(uTime*1.7+iB.w*6.)*(1.-mv);
if(k>1.5&&k<5.5){float s=sin(ph)*sd;if(k==3.||k==5.)turn(rX((max(0.,cos(ph)*sd)*1.05+.10)*mv+.12),vec3(sd*.13,.50,.0),p,n);turn(rX(-s*.72*mv-.05+ht*sd*.35),vec3(sd*.12,.94,0.),p,n);}
else if(k>5.5){float s=-sin(ph)*sd;if(k<7.5){turn(rX(-.95-.12*idle),vec3(.30,1.17,0.),p,n);turn(rZ(.16)*rX(-s*.32*mv-.18+wd*.5),vec3(.25,1.44,0.),p,n);}else{turn(rX(iB.z>.5?-.75+ht*.55:-.55-wd*.9+ht*.35),vec3(-.30,1.17,0.),p,n);turn(rZ(-.13-wd*.25)*rX(-s*.36*mv-.16-wd*2.0-ht*1.05),vec3(-.25,1.44,0.),p,n);}}
else if(k==1.)turn(rX(.05*idle-.12*mv-ht*.2),vec3(0.,1.52,0.),p,n);
else if(p.y<.92){float w=(.92-p.y)*(.5+mv);p.z+=sin(ph+p.x*4.)*.10*w-.12*w*mv;p.x+=cos(ph*1.+p.z*5.)*.05*w;}
if(k<1.5||k>5.5){turn(rX(.10*mv+ht*.32-wd*.14),vec3(0.,.94,0.),p,n);p.y+=.012*idle;}p.y+=abs(cos(ph))*.055*mv;if(iA.w>0.){float d=min(1.,iA.w*2.6);turn(rX(-1.5*d*d*(3.-2.*d)),vec3(0.,.12,0.),p,n);}}`;
const mats = {};
/** Soldiers are lit like everything else; aM carries metal, roughness and glow. */
function soldier(glow) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), u = { uTime: G.uTime, uSunCol: G.uSunCol, uGl: { value: new THREE.Color(glow) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;${POSE}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(normal);vec3 pP=vec3(position);vO=pP;pose(pP,objectNormal);vM=aM;vS=vec4(iA.w,iB.xyw);').replace('#include <begin_vertex>', 'vec3 transformed=pP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM;varying vec4 vS;varying vec3 vO;uniform vec3 uGl,uSunCol;${NOISE}`)
      .replace('#include <map_fragment>', '{float a=vn3(vO*9.),b=vn3(vO*34.);diffuseColor.rgb*=(.74+.34*a)*(.9+.2*b)*(.94+.12*vS.w);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.74,.92),vS.z*.75);if(vS.x>.45&&vn3(vO*7.)*.75+vn3(vO*19.)*.25<(vS.x-.45)*1.9)discard;}')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vM.y+(vn3(vO*21.)-.5)*.25,.12,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uGl*vM.z*(2.2+.6*sin(vS.w*40.+vO.y*3.))*(1.-vS.x)+vec3(1.,.8,.6)*vS.y*.7;{float r=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);totalEmissiveRadiance+=diffuseColor.rgb*r*uSunCol*.25;}if(vS.x>.45)totalEmissiveRadiance+=uGl*smoothstep(.12,0.,vn3(vO*7.)*.75+vn3(vO*19.)*.25-(vS.x-.45)*1.9)*5.;'); toonShade(s);
  }; m.customProgramCacheKey = () => 'legion'; return m;
}
const depthMat = () => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.uTime = G.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;${POSE}`).replace('#include <begin_vertex>', 'vec3 transformed=vec3(position);vec3 nn=vec3(normal);vM=aM;vS=iA;vO=position;pose(transformed,nn);'); }; m.customProgramCacheKey = () => 'legiond'; return m; };

class Parts {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.m = []; }
  add(g, part, col, metal = 0, rough = .7, glow = 0) { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal || g !== q) q.computeVertexNormals(); const P = q.attributes.position, N = q.attributes.normal, C = new THREE.Color(col); for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(C.r, C.g, C.b); this.a.push(part); this.m.push(metal, rough, glow); } return this; }
  /** Smooth round things keep their own normals. */
  round(g, ...r) { g.computeVertexNormals(); const q = g.toNonIndexed(), a = Parts.prototype.add; const P = q.attributes.position, N = q.attributes.normal, [part, col, metal = 0, rough = .7, glow = 0] = r, C = new THREE.Color(col); for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(C.r, C.g, C.b); this.a.push(part); this.m.push(metal, rough, glow); } return this; }
  build() { const g = new THREE.BufferGeometry(), s = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); s('position', this.p, 3); s('normal', this.n, 3); s('color', this.c, 3); s('aP', this.a, 1); s('aM', this.m, 3); return g; }
}
const lathe = (p, s = 14) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), s), sph = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 12, b = 9) => xf(new THREE.SphereGeometry(r, a, b), x, y, z, 0, 0, 0, sx, sy, sz), tube = (P, R, n = 9) => limbGeo(P.map(p => V(...p)), R, n, 0), box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => xf(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
const PALL = [
  { cloth: 0xe8dcc0, cloth2: 0x2a5a9a, plate: 0xf2ead8, trim: 0xe0a838, dark: 0x6a4a28, skin: 0xd8a078, plume: 0x2a6ac0, wood: 0x7a5230, blade: 0xe8eef4, metal: .55, stone: 0xe6dcc6, stone2: 0xc8b890 },
  { cloth: 0x3a2450, cloth2: 0x7a1c4a, plate: 0x2c2438, trim: 0x8a4cc0, dark: 0x18121e, skin: 0x6a5a8a, plume: 0xb02848, wood: 0x241a24, blade: 0x9a8ab8, metal: .6, stone: 0x2c2638, stone2: 0x4a3a62 },
  { stone: 0x7a8468, stone2: 0x4c7a34, trim: 0x9adc4c, dark: 0x3a3a30, metal: 0 }];

/** A foot soldier with shield; Light carries a spear, Dark a hooked sword. */
function footman(t) {
  const c = PALL[t], S = new Parts(), g = t ? 1 : 0;
  for (const s of [1, -1]) { const a = s > 0 ? 2 : 4; S.round(tube([[s * .12, .98, 0], [s * .135, .74, .015], [s * .13, .48, .01]], [.095, .088, .062]), a, c.cloth2, 0, .85); S.round(tube([[s * .13, .55, .012], [s * .13, .40, -.015], [s * .13, .12, .0]], [.074, .080, .052]), a + 1, c.plate, c.metal, .35); S.round(sph(.075, s * .13, .52, .045, 1, 1.1, .8), a + 1, c.trim, .9, .3); S.round(tube([[s * .13, .10, -.07], [s * .13, .07, .06], [s * .13, .04, .20]], [.055, .062, .035]), a + 1, c.dark, 0, .6); }
  S.round(lathe([[.0, .86], [.20, .86], [.205, 1.0], [.185, 1.14], [.225, 1.33], [.215, 1.44], [.12, 1.52], [0, 1.53]], 16).scale(1, 1, .72), 0, c.plate, c.metal, .34); S.round(xf(new THREE.TorusGeometry(.200, .026, 6, 20), 0, .97, 0, Math.PI / 2, 0, 0, 1, .74, 1), 0, c.trim, .9, .3); S.round(xf(new THREE.TorusGeometry(.13, .030, 6, 16), 0, 1.49, 0, Math.PI / 2, 0, 0, 1, .8, 1), 0, c.trim, .9, .3);
  S.round(lathe([[.20, .97], [.235, .84], [.28, .66], [.265, .66], [.20, .9]], 18).scale(1, 1, .82), 0, c.cloth, 0, .9); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; S.add(box(.10, .26, .018, Math.sin(a) * .235, .82, Math.cos(a) * .19, -.16, a, 0), 0, i % 2 ? c.cloth2 : c.plate, i % 2 ? 0 : c.metal, .5); }
  S.round(xf(new THREE.CylinderGeometry(.055, .045, .05, 12), 0, 1.28, .155, Math.PI / 2, 0, 0), 0, c.trim, .4, .3, .55); S.add(xf(new THREE.BoxGeometry(.40, .62, .02, 4, 5, 1), 0, 1.13, -.175, .10, 0, 0), 0, c.cloth2, 0, .9);
  S.round(sph(.105, 0, 1.635, .005, .92, 1.15, 1), 1, t ? 0x140e18 : c.skin, 0, .6); S.round(lathe([[.128, 1.56], [.132, 1.66], [.118, 1.75], [.06, 1.81], [0, 1.82]], 16), 1, c.plate, .75, .28); S.round(lathe([[.150, 1.555], [.134, 1.60], [.128, 1.60]], 16), 1, c.trim, .9, .3);
  if (t) { for (const s of [1, -1]) { S.round(tube([[s * .10, 1.74, .02], [s * .22, 1.80, .0], [s * .27, 1.92, .03], [s * .23, 2.06, .07]], [.036, .032, .022, .004], 7), 1, 0x120c14, .2, .4); S.add(box(.055, .018, .02, s * .045, 1.655, .125, 0, s * .3, s * .25), 1, 0x000000, 0, .5, 1.6); } S.add(spikeGeo(4, 4).scale(.05, .22, .05).translate(0, 1.80, 0), 1, c.trim, .8, .3); }
  else { S.add(box(.02, .16, .03, 0, 1.63, .128), 1, c.trim, .9, .3); for (let i = 0; i < 7; i++) S.round(tube([[0, 1.79 + .02 * Math.cos(i), .10 - i * .034], [0, 1.95 - i * .012, .06 - i * .05], [0, 1.93 - i * .045, -.06 - i * .055]], [.022, .034, .008], 6), 1, c.plume, 0, .85); }
  for (const s of [1, -1]) { const a = s > 0 ? 6 : 8; S.round(sph(.115, s * .27, 1.435, 0, 1.05, .85, 1), a, c.plate, c.metal, .32); S.round(xf(new THREE.TorusGeometry(.098, .016, 5, 14), s * .29, 1.38, 0, Math.PI / 2, s * .5, 0), a, c.trim, .9, .3); S.round(tube([[s * .27, 1.44, 0], [s * .29, 1.30, 0], [s * .30, 1.16, 0]], [.062, .062, .048]), a, c.cloth, 0, .85); S.round(tube([[s * .30, 1.18, 0], [s * .305, 1.05, .004], [s * .305, .92, .01]], [.056, .058, .040]), a + 1, c.plate, c.metal, .36); S.round(sph(.052, s * .305, .87, .015), a + 1, t ? c.dark : c.skin, 0, .6); }
  // shield on the left forearm, weapon in the right hand
  const sh = lathe(t ? [[0, .10], [.10, .085], [.34, .02], [.36, 0], [.34, -.02], [0, .03]] : [[0, .11], [.09, .095], [.12, .07], [.30, .05], [.37, 0], [.35, -.02], [0, .03]], t ? 6 : 24).rotateX(Math.PI / 2); if (t) sh.scale(.92, 1.25, 1); sh.rotateY(1.25).translate(.40, 1.02, .05); S.round(sh, 7, t ? 0x2a2036 : 0xf0e6d0, .5, .4); S.round(xf(new THREE.TorusGeometry(.345, .024, 6, t ? 6 : 26).rotateZ(t ? Math.PI / 6 : 0), .40, 1.02, .05, 0, 1.25, 0, t ? .95 : 1, t ? 1.28 : 1, 1), 7, c.trim, .9, .3); S.round(xf(new THREE.SphereGeometry(.075, 12, 8), .475, 1.02, .075), 7, c.trim, .5, .3, .9);
  if (t) { S.round(tube([[-.305, .87, -.06], [-.305, .87, .10]], [.02, .02], 7), 9, c.wood, 0, .7); S.add(box(.05, .16, .03, -.305, .87, .12), 9, c.trim, .8, .35); S.add(tube([[-.305, .87, .12], [-.305, .89, .45], [-.305, .97, .78], [-.305, 1.12, 1.02]], [.045, .055, .060, .004], 4).scale(1, 1, 1), 9, c.blade, .85, .22); S.add(spikeGeo(2, 4).scale(.035, .20, .035).rotateX(-.5).translate(-.305, .93, .62), 9, c.blade, .85, .25, .25); }
  else { S.round(tube([[-.305, .87, -.75], [-.305, .87, .2], [-.305, .87, 1.10]], [.018, .021, .018], 7), 9, c.wood, 0, .7); S.add(xf(new THREE.ConeGeometry(.062, .34, 4), -.305, .87, 1.28, Math.PI / 2, 0, 0, 1, 1, .4), 9, c.blade, .9, .2, .12); S.round(xf(new THREE.TorusGeometry(.034, .014, 5, 12), -.305, .87, 1.10), 9, c.trim, .9, .3); S.add(box(.012, .15, .30, -.305, .78, .92), 9, c.cloth2, 0, .9); }
  return S.build();
}
/** A robed caster with a staff of light or of dusk. */
function caster(t) {
  const c = PALL[t], S = new Parts(), main = t ? 0x2e1a48 : 0xf0e8d4, sec = t ? 0x6a1c50 : 0xd89a30;
  S.round(lathe([[.0, 1.50], [.13, 1.49], [.21, 1.40], [.19, 1.22], [.155, 1.05], [.20, .82], [.27, .50], [.34, .16], [.355, .05], [.33, .05], [.24, .5], [.15, 1.0]], 20).scale(1, 1, .82), 0, main, 0, .88); S.round(lathe([[.36, .05], [.352, .16], [.366, .16], [.376, .05]], 20).scale(1, 1, .82), 0, sec, .4, .5); S.round(xf(new THREE.TorusGeometry(.165, .028, 6, 18), 0, 1.05, 0, Math.PI / 2, 0, 0, 1, .82, 1), 0, sec, .5, .45); S.add(box(.13, .78, .02, 0, .66, .235, -.20, 0, 0), 0, sec, .1, .7); S.round(lathe([[.0, 1.54], [.15, 1.52], [.29, 1.42], [.31, 1.30], [.28, 1.31], [.14, 1.44]], 18).scale(1, 1, .8), 0, sec, .25, .55);
  S.round(sph(.10, 0, 1.63, .015, .92, 1.15, 1), 1, t ? 0x0a0610 : c.skin, 0, .6); S.round(xf(lathe([[.150, 1.53], [.150, 1.64], [.125, 1.75], [.06, 1.84], [.0, 1.90]], 16), 0, 0, -.028, 0, 0, 0), 1, main, 0, .9); S.round(xf(new THREE.TorusGeometry(.118, .020, 6, 18), 0, 1.64, .095, -.12, 0, 0, .9, 1.12, 1), 1, sec, .5, .4); for (const s of [1, -1]) if (t) S.add(box(.04, .018, .02, s * .04, 1.645, .11, 0, 0, s * .3), 1, 0, 0, .5, 1.8); else S.round(xf(new THREE.TorusGeometry(.20, .010, 5, 28), 0, 1.80, -.12, .25, 0, 0), 1, sec, .8, .3, .5);
  for (const s of [1, -1]) { const a = s > 0 ? 6 : 8; S.round(tube([[s * .22, 1.43, 0], [s * .28, 1.30, 0], [s * .30, 1.15, 0]], [.082, .080, .085]), a, main, 0, .88); S.round(tube([[s * .30, 1.19, 0], [s * .305, 1.04, 0], [s * .31, .90, .0]], [.082, .095, .125]), a + 1, main, 0, .88); S.round(xf(new THREE.TorusGeometry(.120, .016, 5, 14), s * .31, .905, 0, Math.PI / 2, 0, 0), a + 1, sec, .5, .4); S.round(sph(.046, s * .305, .86, .012), a + 1, t ? 0x4a3a62 : c.skin, 0, .6); }
  S.round(tube([[-.305, .86, -.55], [-.305, .86, .2], [-.305, .87, .92]], [.02, .024, .02], 7), 9, c.wood, .1, .6); S.round(xf(new THREE.TorusGeometry(.115, .020, 6, 20, 4.6), -.305, .87, 1.05, Math.PI / 2, 0, -.7), 9, c.trim, .8, .3); S.add(xf(new THREE.OctahedronGeometry(.075, 1), -.305, .87, 1.05), 9, t ? 0xa050ff : 0xffd070, 0, .2, 2.6); return S.build();
}
/** A walking siege engine of living stone. */
function giant(t) {
  const c = PALL[t], S = new Parts(), r = (seed, x, y, z, sx, sy, sz, p, col = c.stone, gl = 0) => S.add(xf(rockGeo(seed + t * 20, 2, 7, .16), x, y, z, seed, seed * 2, 0, sx, sy, sz), p, col, 0, .82, gl);
  r(1, 0, 1.24, 0, .40, .34, .29, 0); r(2, 0, .98, .02, .25, .18, .21, 0, c.stone2); r(3, .20, 1.42, -.05, .24, .19, .22, 0); r(4, -.20, 1.42, -.05, .24, .19, .22, 0); r(5, 0, 1.62, .13, .14, .15, .14, 1); r(6, 0, 1.70, .10, .16, .06, .15, 1, c.stone2);
  for (const s of [1, -1]) { const a = s > 0 ? 2 : 4, b = s > 0 ? 6 : 8, k = s > 0 ? 0 : 5; r(7 + k, s * .15, .72, 0, .15, .24, .16, a); r(8 + k, s * .15, .30, 0, .14, .24, .15, a + 1, c.stone2); r(9 + k, s * .15, .07, .06, .16, .08, .21, a + 1); r(10 + k, s * .40, 1.36, 0, .18, .19, .18, b); r(11 + k, s * .42, 1.10, 0, .13, .17, .13, b, c.stone2); r(12 + k, s * .43, .86, .03, .17, .20, .18, b + 1); r(13 + k, s * .43, .66, .06, .19, .15, .20, b + 1); S.add(box(.045, .022, .02, s * .05, 1.64, .265, 0, 0, s * .2), 1, 0, 0, .5, 2); }
  for (let i = 0; i < 5; i++) S.add(xf(crystalGeo(i + 3), (i - 2) * .15, 1.45 + (i % 2) * .06, -.20, -.7, 0, (2 - i) * .22, .10, .34 + (i % 2) * .16, .10), 0, c.trim, 0, .25, .55); S.add(xf(new THREE.OctahedronGeometry(.10, 1), 0, 1.24, .27, 0, 0, 0, 1, 1.3, .5), 0, c.trim, 0, .2, 2.2); for (const [x, y, a] of [[.16, 1.32, .8], [-.17, 1.30, -.7], [.12, 1.08, -.5]]) S.add(box(.028, .24, .03, x, y, .245, 0, 0, a), 0, c.trim, 0, .4, 1.2); return S.build();
}
/** kind -> scale, and the shape each side sends */
export const KINDS = { foot: { s: 1.12, f: footman, n: 34 }, mage: { s: 1.12, f: caster, n: 18, ranged: 1 }, siege: { s: 1.75, f: giant, n: 12 }, wild: { s: 1.45, f: giant, n: 20 } };
const GLOW = [0xffb84a, 0xa848ff, 0x9ae04a], geos = {};

export class Legion {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group); this.sets = {}; const dm = depthMat(); for (const [k, t] of [['foot', 0], ['foot', 1], ['mage', 0], ['mage', 1], ['siege', 0], ['siege', 1], ['wild', 2]]) { const D = KINDS[k], g = (geos[k + t] ||= D.f(t)).clone(), m = new THREE.InstancedMesh(g, mats[t] ||= soldier(GLOW[t]), D.n), A = new THREE.InstancedBufferAttribute(new Float32Array(D.n * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(D.n * 4), 4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', A); g.setAttribute('iB', B); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = dm; m.userData.noFar = true; m.count = 0; this.group.add(m); this.sets[k + t] = { m, A, B, n: 0, N: D.n }; }
    this.dm = dm; this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.up = V(0, 1, 0); this.sc = V();
    // bars of health
    const N = this.nb = 256, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); this.bp = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.bc = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this.bp); g.setAttribute('iC', this.bc);
    this.bars = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 iP,iC;varying vec2 u;varying vec4 c;varying float w;void main(){u=position.xy+.5;c=iC;vec4 m=viewMatrix*vec4(iP.xyz,1.);float z=max(0.,-m.z-14.),s=1.+z*.036,h=.13+min(z*.002,.17),W=mix(iP.w,min(iP.w,1.5),min(z/120.,1.));w=W/h;m.xy+=position.xy*vec2(W,h)*s;m.y+=h*.5*s;m.z+=.4;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 u;varying vec4 c;varying float w;void main(){vec2 e=min(u,1.-u)*vec2(w,1.);float b=step(.16,min(e.x,e.y));float f=step(u.x,c.a);vec3 k=mix(vec3(.02),c.rgb*(.75+.5*u.y),f)*b;gl_FragColor=vec4(k,.94);}' })); this.bars.frustumCulled = false; this.bars.renderOrder = 7; this.bars.userData.noFar = true; this.bars.layers.set(1); this.group.add(this.bars);
  }
  begin() { for (const k in this.sets) this.sets[k].n = 0; this.b = 0; }
  /** e: { set, pos, yaw, size, ph, mv, at, dead 0..1, hit, ice, seed } */
  put(e) { const s = this.sets[e.set]; if (!s || s.n >= s.N) return; const i = s.n++, k = KINDS[e.kind].s * (e.size || 1); this.q.setFromAxisAngle(this.up, e.yaw); this.M.compose(e.pos, this.q, this.sc.setScalar(k)); s.m.setMatrixAt(i, this.M); s.A.setXYZW(i, e.ph, e.mv, e.at, e.fall); s.B.setXYZW(i, e.hitT || 0, e.st.freeze > 0 ? 1 : 0, e.kind === 'mage' ? 1 : 0, e.seed); }
  bar(x, y, z, w, k, col) { if (this.b >= this.nb) return; const i = this.b++; this.bp.setXYZW(i, x, y, z, w); this.bc.setXYZW(i, col[0], col[1], col[2], clamp(k)); }
  end() { for (const k in this.sets) { const s = this.sets[k]; s.m.count = s.n; s.m.visible = s.n > 0; if (s.n) { s.m.instanceMatrix.needsUpdate = s.A.needsUpdate = s.B.needsUpdate = true; } } this.bars.geometry.instanceCount = this.b; this.bars.visible = this.b > 0; this.bp.needsUpdate = this.bc.needsUpdate = true; }
  dispose() { this.group.removeFromParent(); for (const k in this.sets) { this.sets[k].m.geometry.dispose(); this.sets[k].m.dispose(); } this.bars.geometry.dispose(); this.bars.material.dispose(); this.dm.dispose(); }
}
