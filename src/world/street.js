// What makes a street feel lived in: paper windows, silk lanterns, goods stacked by the doors, signs and flags.
import * as THREE from 'three';
import { blockGeo, xf, clean } from './geo.js';
import { NOISE, G } from '../core/shaderlib.js';
import { TAU, rng } from '../core/util.js';

const lathe = (p, s = 12) => clean(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), s));
const WP = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;').replace('#include <begin_vertex>', `#include <begin_vertex>
  {vec4 q=vec4(transformed,1.);vec3 n=normal;
  #ifdef USE_BATCHING
  q=batchingMatrix*q;n=mat3(batchingMatrix)*n;
  #endif
  q=modelMatrix*q;vWp=q.xyz;vWn=mat3(modelMatrix)*n;}`); };
const mats = new Map(), keep = (k, f) => { let m = mats.get(k); if (!m) { mats.set(k, m = f()); m.userData.keep = true; } return m; };

/** Oiled paper behind a carved lattice, lit softly from inside. k: strength of the lamp. */
export const paperMat = (col, k = .8) => keep('p' + col + k, () => {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 }), u = { uLamp: { value: new THREE.Color(col) }, uK: { value: k }, uTime: G.uTime };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); WP(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp,vWn;uniform vec3 uLamp;uniform float uK,uTime;float pW,pG;${NOISE}`)
    .replace('#include <map_fragment>', `{vec3 n=normalize(vWn);vec2 p=vec2(dot(vWp,normalize(cross(vec3(0.,1.,0.),n)+vec3(1e-5,0.,0.))),vWp.y);float aw=fwidth(p.x)+fwidth(p.y);vec2 c=p/.29,q=abs(fract(c)-.5)*.29;float w=.0075;
      #define LN(d) smoothstep(w+aw*.7,w,abs(d))
      float b=max(LN(.145-max(q.x,q.y)),LN(max(q.x,q.y)-.062));b=max(b,step(.062,max(q.x,q.y))*max(LN(q.x),LN(q.y)));pW=b*smoothstep(.055,.015,aw);
      float cl=vn(floor(p*vec2(.55,.45)+.5)*7.3+floor(vWp.xz*.13));pG=(.42+.58*smoothstep(.15,.85,vn(p*1.4+7.)))*(.55+.75*cl);vec3 pa=vec3(.80,.70,.52)*(.82+.3*vn(p*24.));diffuseColor.rgb=diffuse*mix(pa,vec3(.10,.045,.025),pW);if(aw>.055)diffuseColor.rgb*=.75;}`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uLamp*uK*pG*(1.-pW);'); };
  m.customProgramCacheKey = () => 'paper'; return m;
});
/** Silk lantern: ribs, a hot heart and darker rims. */
export const lampMat = (col, k = 1) => keep('l' + col + k, () => {
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: .55 }), u = { uLamp: { value: new THREE.Color(col) }, uK: { value: k }, uTime: G.uTime };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); WP(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;uniform vec3 uLamp;uniform float uK,uTime;')
    .replace('#include <emissivemap_fragment>', `{float nv=clamp(dot(normalize(vViewPosition),normal),0.,1.),aw=fwidth(vWp.y),r=smoothstep(.10,.32,abs(fract(vWp.y/.062)-.5));r=mix(r,.8,smoothstep(.01,.03,aw));float fl=.9+.1*sin(uTime*7.+vWp.x*3.)*sin(uTime*4.3+vWp.z*2.);
      vec3 rim=uLamp*uLamp*.55,hot=uLamp*1.5+vec3(.35,.22,.06);totalEmissiveRadiance+=mix(rim,hot,pow(nv,2.2))*(.55+.45*r)*uK*fl;diffuseColor.rgb*=.5+.5*r;}`); };
  m.customProgramCacheKey = () => 'lamp'; return m;
});

// ---- goods; every function draws at the origin into q (a Level or a Stock)
const crate = (q, x, y, z, s, ry) => { const p = (g, a, b, c) => { xf(g, a, b, c); xf(g, x, y, z, 0, ry, 0, s); return g; }; q.add('wood', p(blockGeo(.92, .92, .92, .01), 0, .5, 0)); const e = .47; for (const a of [-e, e]) for (const b of [-e, e]) { q.add('woodDark', p(clean(new THREE.BoxGeometry(.11, 1.02, .11)), a, .5, b)); q.add('woodDark', p(clean(new THREE.BoxGeometry(.98, .1, .1)), 0, .5 + a, b)); q.add('woodDark', p(clean(new THREE.BoxGeometry(.1, .1, .98)), a, .5 + b, 0)); } for (const b of [-1, 1]) { const g = clean(new THREE.BoxGeometry(1.2, .09, .05)); g.rotateZ(.78 * b); q.add('woodDark', p(g, 0, .5, b * .47)); } };
const barrel = (q, x, y, z, s = 1) => { q.add('wood', xf(lathe([[0, 0], [.30, 0], [.38, .28], [.40, .5], [.38, .72], [.30, 1], [.27, 1], [.27, .95], [0, .95]], 14), x, y, z, 0, 0, 0, s)); for (const [r, h] of [[.352, .16], [.395, .38], [.395, .62], [.352, .84]]) q.add('metal', xf(lathe([[r - .01, h - .03], [r + .015, h - .03], [r + .015, h + .03], [r - .01, h + .03]], 14), x, y, z, 0, 0, 0, s)); };
const jar = (q, x, y, z, s, k) => { q.add(k, xf(lathe([[0, 0], [.2, 0], [.34, .22], [.4, .5], [.33, .78], [.2, .9], [.19, .98], [.25, 1.02], [.25, 1.06], [.17, 1.06], [.16, .9], [0, .8]], 16), x, y, z, 0, 0, 0, s)); };
const lid = (q, x, y, z, s) => { q.add('cloth', xf(lathe([[0, 1.14], [.2, 1.1], [.29, .98], [.27, .97], [.2, 1.06]], 12), x, y, z, 0, 0, 0, s)); q.add('sack', xf(lathe([[.22, .96], [.24, .98], [.22, 1]], 10), x, y, z, 0, 0, 0, s)); };
const sack = (q, x, y, z, s, ry) => { const g = new THREE.SphereGeometry(.4, 12, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); const t = Y / .4; X *= 1 + .18 * Math.max(0, -t); Z *= .8 + .15 * Math.max(0, -t); Y = Math.max(Y, -.3); if (t > .72) { X *= .55; Z *= .55; Y += .10; } p.setXYZ(i, X + Math.sin(Y * 14 + X * 5) * .012, Y + .3, Z); } g.computeVertexNormals(); q.add('sack', xf(clean(g), x, y, z, 0, ry, 0, s)); };
const basket = (q, x, y, z, s, k) => { q.add('straw', xf(lathe([[0, 0], [.26, 0], [.36, .28], [.39, .30], [.37, .33], [.33, .30], [.3, .2], [0, .2]], 14), x, y, z, 0, 0, 0, s)); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? .1 + .13 * (i > 4) : 0; q.add(k, xf(new THREE.SphereGeometry(.085, 8, 6), x + Math.cos(a) * r * s, y + (.28 + (i < 5 ? .07 : 0)) * s, z + Math.sin(a) * r * s, 0, 0, 0, s)); } };
/** Hanging board with brush-like gold strokes: an invented script. */
export function sign(q, x, y, z, ry, w = .62, h = 2.1, seed = 1) {
  const r = rng(seed * 77 + 5), put = (k, g, a, b, c) => { xf(g, a, b, c); q.add(k, xf(g, x, y, z, 0, ry)); }; put('woodBlack', blockGeo(w, h, .09, .01), 0, 0, 0); for (const s of [-1, 1]) { put('gold', clean(new THREE.BoxGeometry(.05, h + .1, .13)), s * w / 2, 0, 0); put('gold', clean(new THREE.BoxGeometry(w + .1, .05, .13)), 0, s * h / 2, 0); }
  const n = Math.max(1, Math.round(h / (w * .95))); for (let i = 0; i < n; i++) { const cy = h / 2 - (i + .5) * h / n, u = w * .32; for (let k = 0; k < 6; k++) { const v = r() < .5, L = u * r.range(.7, 1.7), g = clean(new THREE.BoxGeometry(v ? .035 : L, v ? L : .035, .02)); if (r() < .3) g.rotateZ(r.range(-.8, .8)); for (const f of [-1, 1]) put('gold', g.clone(), r.range(-.6, .6) * u, cy + r.range(-.75, .75) * u, f * .052); } }
}
/** Tall street flag: hemmed cloth with a gold ring, a crossbar and tassels. */
export function flagpole(q, t, k, seed = 0) {
  q.add(t.post, xf(lathe([[0, 0], [.34, 0], [.3, .5], [.17, .8], [.13, 9.4], [0, 9.5]], 10), 0, 0, 0)); q.add('smooth', xf(lathe([[0, 0], [.62, 0], [.62, .22], [.5, .3], [.46, .62], [0, .62]], 8), 0, 0, 0)); q.add('gold', xf(new THREE.SphereGeometry(.24, 10, 8), 0, 9.6, 0)); q.add('gold', xf(new THREE.ConeGeometry(.09, .5, 8), 0, 10, 0)); q.add(t.post, xf(blockGeo(2.5, .14, .14, .01), 0, 8.62, 0));
  for (const s of [-1, 1]) for (const f of [1, -1]) { const w = .98, h = 5.2, z = .02 * f, m = (kk, W, H, X, Y, o = 0) => { const g = new THREE.PlaneGeometry(W, H, 4, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const Q = (5.95 + h / 2 - (Y + p.getY(i))) / h; p.setZ(i, (Math.sin(Q * 5 + (X + p.getX(i)) * 2.2 + seed + s) * .10 * Q + o) * f); } g.computeVertexNormals(); if (f < 0) { g.scale(-1, 1, 1); g.rotateY(0); const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } g.computeVertexNormals(); } q.add(kk, xf(clean(g), X, Y, z)); };
    const X = s * .68, Y = 5.95; m(k, w, h, X, Y); m('clothGold', .07, h, X - w / 2 + .05, Y, .012); m('clothGold', .07, h, X + w / 2 - .05, Y, .012); m('clothGold', w, .09, X, Y - h / 2 + .1, .012); m('clothGold', w, .05, X, Y - h / 2 + .32, .012);
    const e = Y + h * .24; q.add('gold', xf(new THREE.TorusGeometry(.27, .028, 5, 22), X, e, f * .06)); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 1.57, g = new THREE.TorusGeometry(.12, .022, 4, 10, 3.6); g.rotateZ(a + .6); q.add('gold', xf(g, X + Math.cos(a) * .115, e + Math.sin(a) * .115, f * .06)); }
    if (f > 0) for (let i = 0; i < 5; i++) q.add('cloth', xf(new THREE.ConeGeometry(.045, .34, 5), X - .4 + i * .2, Y - h / 2 - .14, Math.sin(5 + X * 2.2 + seed + s) * .1, Math.PI)); }
  q.cyl(0, 0, .3, 0, 9);
}
/** Little arrangements for the space in front of a house. */
export const CLUTTER = {
  crates: q => { crate(q, -.5, 0, 0, .9, .1); crate(q, .52, 0, .1, .8, -.2); crate(q, -.1, .92, 0, .7, .5); barrel(q, 1.35, 0, -.05, .95); q.solid(0, 0, 0, 2, 1.5, 1); },
  barrels: q => { barrel(q, -.45, 0, 0); barrel(q, .42, 0, .1); barrel(q, 0, 0, .75, .85); sack(q, 1.15, 0, .2, 1, .4); q.solid(0, 0, .2, 1.8, 1, 1.2); },
  jars: q => { jar(q, -.8, 0, 0, 1, 'clay'); lid(q, -.8, 0, 0, 1); jar(q, 0, 0, .1, .85, 'glaze'); jar(q, .72, 0, 0, 1.05, 'clay'); jar(q, .3, 0, .72, .55, 'glaze'); jar(q, -.4, 0, .66, .6, 'clay'); lid(q, .72, 0, 0, 1.05); q.solid(0, 0, 0, 2.2, 1, .8); },
  sacks: q => { sack(q, -.4, 0, 0, 1.05, .2); sack(q, .42, 0, .06, 1, 1.3); sack(q, 0, .48, 0, .95, .8); basket(q, 1.2, 0, .1, 1.1, 'clothGold'); basket(q, -1.15, 0, .2, 1, 'cloth'); q.solid(0, 0, 0, 1.7, .9, .9); },
  bench: q => { q.add('woodDark', xf(blockGeo(2, .09, .46, .01), 0, .46, 0)); for (const s of [-1, 1]) { q.add('woodDark', xf(blockGeo(.1, .44, .4, .01), s * .8, .22, 0)); } q.add('woodDark', xf(blockGeo(1.6, .07, .07, .01), 0, .2, 0)); jar(q, 1.35, 0, .05, .55, 'glaze'); basket(q, -.55, .5, 0, .7, 'clothTeal'); q.solid(0, 0, 0, 2, .5, .5); },
  handcart: q => { const p = (k, g, x, y, z, rx = 0, rz = 0) => q.add(k, xf(clean(g), x, y, z, rx, 0, rz)); p('wood', blockGeo(2.1, .1, 1.1, .02), 0, .78, 0); for (const s of [-1, 1]) { p('woodDark', blockGeo(2.1, .3, .08, .01), 0, .95, s * .54); p('woodDark', blockGeo(3.3, .09, .09, .01), .6, .7, s * .42); const w = new THREE.TorusGeometry(.5, .055, 6, 24); p('woodDark', w, -.2, .52, s * .72); p('metal', new THREE.CylinderGeometry(.09, .09, .2, 10).rotateX(Math.PI / 2), -.2, .52, s * .72); for (let i = 0; i < 4; i++) p('woodDark', new THREE.BoxGeometry(.05, .96, .05), -.2, .52, s * .72, 0, i / 4 * Math.PI); } sack(q, -.55, .82, 0, .9, .3); sack(q, .2, .82, .1, .85, 1); basket(q, .75, .83, -.1, .9, 'clothGold'); q.solid(0, 0, 0, 2.2, 1.1, 1.3); },
  pots: q => { for (const [x, z, s] of [[-.7, 0, 1], [.1, .1, 1.25], [.85, -.05, .9]]) { q.add('clay', xf(lathe([[0, 0], [.2, 0], [.3, .36], [.33, .38], [.33, .44], [.27, .44], [.25, .38], [0, .36]], 14), x, 0, z, 0, 0, 0, s)); (q.pots ||= []).push([x, z, s]); } },
};
