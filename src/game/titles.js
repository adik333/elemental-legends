// The opening titles: five masters in ink before five painted suns, and the one who carries them all.
import * as THREE from 'three';
import { G, NOISE } from '../core/shaderlib.js';
import { PAL } from '../fx/fx.js';
import { MASTERS, LIAN } from '../enemies/person.js';
import { SPAR } from '../enemies/masters.js';
import { V, rand, clamp, lerp, ease, smooth } from '../core/util.js';

const Y = 560, R = 46;
/** paper above, paper below, sun, ink; h: height of the sun, r: its size */
const LOOK = {
  fire: { a: 0xffd08a, b: 0xf08a3c, s: 0xd42a16, i: 0x5a1408, h: .125, r: .30 }, earth: { a: 0xefe3b4, b: 0xc2b06a, s: 0x5f8a3c, i: 0x2c3a14, h: .115, r: .32 }, water: { a: 0xd2ecf6, b: 0x74b6dc, s: 0xf8fdff, i: 0x10406e, h: .135, r: .28 },
  air: { a: 0xfff0cc, b: 0xf6c878, s: 0xf49422, i: 0x7a4410, h: .125, r: .33 }, storm: { a: 0xd6ccf4, b: 0x8470cc, s: 0x3c2296, i: 0x1a0e48, h: .13, r: .30 }, all: { a: 0x2c4c94, b: 0x1a2c62, s: 0xffc23c, i: 0x060c24, h: .15, r: .36 } };
const PAINT = `uniform vec3 uP,uB,uS,uI;uniform float uH,uRd,uK,uSeed,uAz;
 float fb(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}
 vec3 paper(vec2 q){float g=fb(q*vec2(3.,26.)+uSeed),d=vn(q*190.);return mix(uB,uP,clamp(smoothstep(-.06,.62,q.y)+(g-.5)*.22,0.,1.))*(.965+.07*d);}`;
const mkMat = (fs, side) => new THREE.ShaderMaterial({ side, uniforms: { uTime: G.uTime, uP: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uS: { value: new THREE.Color() }, uI: { value: new THREE.Color() }, uH: { value: .2 }, uRd: { value: .36 }, uK: { value: 0 }, uSeed: { value: 0 }, uAz: { value: 0 }, uO: { value: new THREE.Vector4() } }, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vP;uniform float uTime;uniform vec4 uO;${NOISE}${PAINT}void main(){vec3 c;${fs}gl_FragColor=vec4(c,1.);}` });

/** A hall of paper high above the land: nobody sees it until the titles begin. */
class Hall {
  constructor(g) {
    this.g = g; this.G = new THREE.Group(); this.G.position.set(0, Y, 0); g.scene.add(this.G); this.col = g.level.cyl(0, 0, R, Y - 30, Y); const wall = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), mkMat(`vec3 d=normalize(vP);vec2 q=vec2(atan(d.x,-d.z),asin(d.y));c=paper(q);
 vec2 s=q-vec2(uAz,uH);float n=fb(vec2(atan(s.y,s.x)*3.,length(s)*5.)+uSeed),r=length(s)+(n-.5)*.05,dry=vn(vec2(s.x*5.+uSeed,s.y*64.)),rad=uRd*smoothstep(0.,1.,uK);float disc=smoothstep(rad,rad-.012,r)*(1.-.34*smoothstep(.60,.72,dry)*smoothstep(rad*.35,rad,r));c=mix(c,uS*(.94+.12*vn(s*vec2(9.,40.))),disc);c+=uS*.20*smoothstep(rad*1.9,rad,r)*(1.-disc);
 for(int i=0;i<3;i++){float f=float(i),h=.015+.075*(2.-f)*(.35+fb(vec2(q.x*(2.1+f*.9)+uSeed*3.+f*9.,f)))-.02*f;float m=smoothstep(h+.004,h-.004,q.y+(vn(q*vec2(60.,40.))-.5)*.012);vec3 k=mix(mix(uB,uI,.20+.17*f),uB,smoothstep(h,h-.11,q.y)*.85);c=mix(c,k,m*.92);}`, THREE.BackSide)); wall.frustumCulled = false; wall.renderOrder = -5;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R - .2, 48).rotateX(-Math.PI / 2), mkMat(`float l=length(vP.xz)/${R.toFixed(1)};vec2 q=vP.xz;float st=fb(vec2(q.x*.35+uSeed,q.y*2.6)),dry=smoothstep(.56,.66,vn(vec2(q.x*.8,q.y*9.)+uSeed));c=mix(uB,uP,.30*st)*(.97+.06*vn(q*22.));c=mix(c,mix(uB,uI,.34),dry*.35*(1.-smoothstep(.10,.5,l)));c=mix(c,uS,.20*smoothstep(8.,0.,abs(q.x+uAz*q.y))*smoothstep(-2.,-24.,q.y));
 vec2 o=(q-uO.xy)*vec2(.62,1.7);float b=length(o)+(fb(q*2.3)-.5)*.5;c=mix(c,uI,.72*smoothstep(1.02,.72,b)*uO.z);c=mix(c,uB,smoothstep(.55,1.,l));`, THREE.DoubleSide)); this.G.add(wall, floor); this.m = [wall.material, floor.material]; this.w = wall; this.f = floor;
  }
  look(k, seed = rand(9), az = 0) { const L = LOOK[k]; for (const m of this.m) { const u = m.uniforms; u.uP.value.set(L.a); u.uB.value.set(L.b); u.uS.value.set(L.s); u.uI.value.set(L.i); u.uH.value = L.h; u.uRd.value = L.r; u.uSeed.value = seed; u.uK.value = 0; u.uAz.value = az; } }
  set(k, v) { for (const m of this.m) m.uniforms[k].value = v; }
  foot(x, z, k = 1) { this.m[1].uniforms.uO.value.set(x, z, k, 0); }
  end() { this.G.removeFromParent(); this.col.y0 = this.col.y1 = -1e4; this.w.geometry.dispose(); this.f.geometry.dispose(); this.m.forEach(m => m.dispose()); }
}
/** Turns a painted hero into an ink figure; returns the way back. */
function ink(body, k = .05) {
  const M = [...body.rig.mats, body.cape.material].filter(Boolean), was = M.map(m => [m.color?.clone(), m.envMapIntensity, m.roughness]); M.forEach((m, i) => { if (was[i][0]) m.color.multiplyScalar(k); m.envMapIntensity = 0; if (m.roughness !== undefined) m.roughness = 1; }); return () => M.forEach((m, i) => { if (was[i][0]) m.color.copy(was[i][0]); m.envMapIntensity = was[i][1]; m.roughness = was[i][2]; });
}
const ACTS = [
  { el: 'fire', line: 'Fire lives in the breath. It forgives no lie.', T: 4.0, x: -2.1, az: -.36, yaw: 1.35, do: [[.55, 'flameWave'], [1.6, 'fireball', .45], [2.6, 'fireBlast']], p: [[-.5, .8, 5.6], [.5, 1.0, 5.2]], l: [[-.7, 1.35, 0], [-.3, 1.45, 0]] },
  { el: 'earth', line: 'Stone waits. It has never once been late.', T: 4.0, x: -2.3, az: -.40, yaw: 1.62, do: [[.45, 'spikes'], [1.9, 'quake']], p: [[.5, .7, 6], [-.3, 1.0, 6.6]], l: [[-.6, 1.4, 0], [-.9, 1.6, 0]] },
  { el: 'water', line: 'Water gives way, and wins.', T: 4.0, x: -2.1, az: -.36, yaw: 1.62, do: [[.35, 'whip'], [1.55, 'freeze']], p: [[-.4, .8, 5.6], [.3, .9, 6.2]], l: [[-.7, 1.35, 0], [-.3, 1.4, 0]] },
  { el: 'air', line: 'The wind belongs to nobody. That is its whole secret.', T: 4.2, x: -1.9, az: -.34, yaw: 1.5, do: [[.4, 'tornado'], [2.2, 'sphere']], p: [[.4, .6, 5.6], [-.2, .8, 8.2]], l: [[-.6, 1.5, 0], [.1, 2.3, 0]] },
  { el: 'storm', line: 'And lightning comes to those who are no longer afraid.', T: 4.0, x: -2.1, az: -.36, yaw: 1.5, do: [[.35, 'chain'], [1.1, 'bolt', .5], [2.3, 'surge']], p: [[-.5, .8, 5.4], [.4, .8, 5.8]], l: [[-.7, 1.45, 0], [-.3, 1.5, 0]] },
];
/** The titles as a script; the camera is already in the hands of the director. */
export function* titles(g, C, o = {}) {
  const P = g.player, E = g.enemies, S = g.spells, F = g.fx, home = { p: P.pos.clone(), yaw: P.yaw, el: P.el, third: P.third }, H = new Hall(g), at = ([x, y, z]) => V(x, Y + y, z); let who = null, back = null, said = false; const off = () => { back?.(); back = null; if (who) { who.remove(); E.allies = E.allies.filter(e => e !== who); who = null; } };
  const free = C.freeze; C.freeze = false; g._titles = () => { g._titles = null; off(); H.end(); g.ui.logo(false); P.abil.uni?.(); S.clear(); F.clear(); P.hidden = false; P.third = home.third; P.pos.copy(home.p); P.sy = home.p.y; P.yaw = home.yaw; P.vel.set(0, 0, 0); P.abil.select(home.el); C.freeze = free; };
  P.pos.set(0, Y, 30); P.vel.set(0, 0, 0); P.hidden = true;
  try {
    for (const A of ACTS) { if (C.ff) return;
      off(); S.clear(); F.clear(); H.look(A.el, A.x * 3.1 + A.T, A.az); const pal = A.el === 'air' ? LIAN : MASTERS[A.el]; who = E.spawn(SPAR[A.el][1], A.x, 0, { team: 0, tag: 'titles', y: Y, name: '', person: pal, skill: 1, fly: false, powK: 1, master: true }); who.brain = () => { }; who.pos.set(A.x, Y, 0); who.yaw = A.yaw; const M = who.mage; M.yaw = A.yaw + Math.PI; M.body.yaw = A.yaw; back = ink(M.body); H.foot(A.x, 0);
      let t = 0, i = 0, hold = 0; C.say('', A.line, A.T - .3); g.audio.play('bigboom', null, .5); g.ui.fade(0, .18);
      yield* C.shot(A.T, { p: A.p.map(at), l: A.l.map(at), fov: [46, 50], e: ease.out, fn: (u, dt) => { t += dt; H.set('uK', ease.out(clamp(t / .55))); who.yaw = A.yaw; M.yaw = A.yaw + Math.PI; M.en = 999; if (hold > 0 && (hold -= dt) <= 0) M.abil.want = false; const d = A.do[i]; if (d && t >= d[0]) { i++; M.abil.busy = 0; M.abil.cd = {}; M.abil.want = !!d[2]; hold = d[2] || 0; M.abil.try(d[1], true); } H.foot(who.pos.x, who.pos.z); if (t > A.T - .22) g.ui.fade(1, .2); } });
    }
    if (C.ff) return; off(); S.clear(); F.clear(); H.look('all', 4.4, 0); P.hidden = false; P.third = 1; P.pos.set(0, Y, 0); P.sy = Y; P.vel.set(0, 0, 0); P.yaw = Math.PI; P.pitch = 0; P.abil.select('fire'); back = ink(g.body); H.foot(0, 0); P.grounded = true; g.ui.fade(0, .2); C.say('', 'Once, one pair of hands held them all.', 3.6); g.audio.play('ultimate', null, .9); P.abil._unison(8);
    yield* C.shot(4.6, { p: [at([-2.2, .7, 7.4]), at([1.5, 1.8, 5.0]), at([.30, 2.72, 1.75])], l: [at([0, 1.7, 0]), at([0, 2.2, 0]), at([0, 2.66, 0])], fov: [50, 36], e: ease.io, fn: u => { H.set('uK', ease.out(clamp(u * 6))); if (u > .62 && !said) { said = true; C.say('', 'A hundred years later they are opening again.', 2.6); } } });
    g.audio.play('explode', null, .8); g.post.flash = .6; g.ui.subtitle(null); g.ui.logo(true); yield* C.shot(4.2, { p: [at([0, .9, 9]), at([0, 1.2, 11.5])], l: [at([0, 4.3, 0]), at([0, 4.9, 0])], fov: [48, 50], e: ease.out }); g.ui.fade(1, .5); yield .5;
  } finally { g._titles?.(); }
}
