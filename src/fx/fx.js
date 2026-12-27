// High-level effects: explosions, ambience, dynamic lights, shockwaves, debris, lightning, telegraphs, weather.
import * as THREE from 'three';
import { Particles, T, bakeAtlas } from './particles.js';
import { Volumes } from './volume.js';
import { Bolts } from './bolt.js';
import { G, NOISE, ATMOS_PARS, atmosUniforms } from '../core/shaderlib.js';
import { LAYER } from '../core/pipeline.js';
import { rockGeo } from '../world/geo.js';
import { triMat } from '../world/textures.js';
import { rand, clamp, TAU, V, lerp, HUE } from '../core/util.js';

export const PAL = {
  fire: { c: 0xff7a22, hot: [5.6, 1.9, .36, 1], mid: [4, .95, .14, .95], cool: [1.4, .15, .02, 0], mid0: [4, .95, .14, 0], light: new THREE.Color(1, .45, .12) },
  earth: { c: 0xc98f4a, hot: [.42, .33, .24, .9], mid: [.33, .26, .19, .8], cool: [.25, .2, .15, 0], light: new THREE.Color(1, .7, .35) },
  water: { c: 0x4fc3ff, hot: [.8, 1.25, 1.5, .8], mid: [.35, .8, 1.15, .7], cool: [.2, .5, .8, 0], light: new THREE.Color(.25, .65, 1) },
  air: { c: 0xd8fff2, hot: [1.1, 1.5, 1.45, .55], mid: [.7, 1.05, 1.05, .4], cool: [.5, .8, .85, 0], light: new THREE.Color(.65, 1, .9) },
  metal: { c: 0xd8e2f0, hot: [2.6, 2.4, 2.2, .9], mid: [1.4, 1.4, 1.5, .8], cool: [.5, .5, .55, 0], light: new THREE.Color(1, .85, .6) },
  ice: { c: 0xa8e4ff, hot: [.8, 1.5, 2.1, .7], mid: [.6, 1.3, 1.9, .8], cool: [.4, .8, 1.2, 0], light: new THREE.Color(.45, .8, 1) },
  dark: { c: 0xb04aff, hot: [3.4, .8, 6, .9], mid: [1.6, .3, 3.2, .8], cool: [.3, .02, .6, 0], light: new THREE.Color(.6, .2, 1) },
  storm: { c: 0x9ab8ff, hot: [4, 5.4, 9, 1], mid: [1.8, 2.6, 5, .9], cool: [.3, .5, 1.2, 0], light: new THREE.Color(.55, .7, 1) },
};
/** Light of the blue flame. */
export const BLUE = new THREE.Color(.05, .24, .85);
const SMOKE0 = [.05, .045, .042, .75], SMOKE1 = [.12, .115, .11, 0], DUST0 = [.33, .27, .2, .55], DUST1 = [.4, .34, .26, 0], STEAM0 = [.75, .8, .85, .45], STEAM1 = [.9, .93, .95, 0];
const d3 = () => { const z = rand(-1, 1), a = rand(TAU), r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };

export class FX {
  constructor(game) {
    this.game = game; const q = game.quality, sh = game.pipeline.shared; bakeAtlas(game.pipeline.renderer);
    this.k = q.particles; this.group = new THREE.Group(); game.scene.add(this.group);
    this.p = new Particles(q.maxParticles, sh); this.d = new Particles(700, sh, 'distort'); this.vm = new Particles(2600, sh, 'color', true); this.group.add(this.p.mesh, this.d.mesh);
    this.lights = Array.from({ length: q.lights }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 1.8); l.layers.enableAll(); this.group.add(l); return l; }); this.req = []; this.flashes = [];
    // expanding shock domes / rings
    this.rings = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color() }, uW: { value: .2 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float uT,uW;uniform vec3 uC;${NOISE}void main(){float r=length(p);float a=atan(p.y,p.x);float n=vn(vec2(a*5.,r*6.-uT*4.));float w=uW*(1.-uT*.5);float s=smoothstep(w,0.,abs(r-(1.-w)))*(.5+n)+smoothstep(.02,0.,abs(r-(1.-w)))*.8;gl_FragColor=vec4(uC*s*pow(1.-uT,1.5)*2.5,1.);}` })); m.layers.set(LAYER.FX); m.visible = false; m.renderOrder = 6; this.group.add(m); return { m, t: 1, dur: 1, r: 1 }; });
    // ground-conforming telegraphs
    this.tele = Array.from({ length: 22 }, () => { const A = 40, R = 7, P = [], U = [], I = []; for (let i = 0; i <= R; i++) for (let a = 0; a <= A; a++) { const r = i / R, t = a / A * TAU; P.push(Math.cos(t) * r, 0, Math.sin(t) * r); U.push(r, a / A); } for (let i = 0; i < R; i++) for (let a = 0; a < A; a++) { const k = i * (A + 1) + a, m = k + A + 1; I.push(k, k + 1, m, k + 1, m + 1, m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color() }, uTime: G.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float uT,uTime;uniform vec3 uC;${NOISE}void main(){float r=u.x;float e=smoothstep(.06,0.,abs(r-.96))*1.6;float f=step(r,uT)*.32*(.5+.8*vn(vec2(u.y*60.,r*8.-uTime*3.)))+smoothstep(.05,0.,abs(r-uT))*.7;float s=(e+f)*smoothstep(0.,.1,uT)*(1.-smoothstep(.97,1.,uT));gl_FragColor=vec4(uC*s*1.5,1.);}` })); m.layers.set(LAYER.FX); m.visible = false; m.frustumCulled = false; m.renderOrder = 4; this.group.add(m); return { m, base: new Float32Array(P), t: 1, dur: 1 }; });
    // tumbling rock debris
    const N = this.nDeb = q.debris; this.deb = Array.from({ length: N }, () => ({ on: false, p: V(), v: V(), r: V(), w: V(), s: 1, life: 0 })); this.debMesh = new THREE.InstancedMesh(rockGeo(4, 1, 9, .05), triMat({ tex: 'rock', scale: .5 }), N); this.debMesh.frustumCulled = false; this.debMesh.castShadow = true; this.debMesh.count = 0; this.group.add(this.debMesh); this.debI = 0; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = V();
    this.bolts = new Bolts(game, this.group); this.vol = new Volumes(game, this.group);
    this._rain();
  }
  // ---- lights ----------------------------------------------------------
  /** Request a light for this frame. */
  light(p, col, I, R, flick = 0) { if (HUE.on && col === PAL.fire.light) col = BLUE; const c = this.game.camera.position, d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z); if (d > R + 60) return; this.req.push({ x: p.x, y: p.y, z: p.z, col, I: I * (1 - flick + flick * (Math.sin(G.uTime.value * 13 + p.x * 3) * .35 + Math.sin(G.uTime.value * 23.7 + p.z) * .25 + .6)), R, s: I * R / (d * d + 25) }); }
  /** One-shot flash light. */
  flash(p, col, I, R, dur = .4) { if (HUE.on && col === PAL.fire.light) col = BLUE; this.flashes.push({ p: V(p.x, p.y, p.z), col, I, R, t: 0, dur }); }
  update(dt) {
    const now = G.uTime.value;
    this.flashes = this.flashes.filter(f => { f.t += dt; const k = 1 - f.t / f.dur; if (k <= 0) return false; this.light(f.p, f.col, f.I * k * k, f.R); return true; });
    this.req.sort((a, b) => b.s - a.s); this.lights.forEach((l, i) => { const r = this.req[i]; if (r) { l.position.set(r.x, r.y, r.z); if (r.col.isColor) l.color.copy(r.col); else l.color.set(r.col); l.intensity = r.I * 5.5; l.distance = r.R * 1.6; } else l.intensity = 0; }); this.req.length = 0;
    for (const r of this.rings) if (r.t < 1) { r.t += dt / r.dur; if (r.t >= 1) { r.m.visible = false; continue; } const k = 1 - (1 - r.t) ** 2.4; r.m.scale.setScalar(Math.max(.01, r.r * k)); r.m.material.uniforms.uT.value = r.t; }
    for (const t of this.tele) if (t.t < 1) { t.t += dt / t.dur; if (t.t >= 1) t.m.visible = false; else t.m.material.uniforms.uT.value = t.t; }
    this.bolts.update(dt); this.vol.update(dt);
    const L = this.game.level; let n = 0; for (const o of this.deb) if (o.on) {
      o.life -= dt; if (o.life <= 0) { o.on = false; continue; } if (!o.rest) { o.v.y -= 22 * dt; o.p.addScaledVector(o.v, dt); o.r.addScaledVector(o.w, dt); const g = L ? L.ground(o.p.x, o.p.z, o.p.y + .4, .4).h : 0; if (o.p.y < g + o.s * .4) { o.p.y = g + o.s * .4; if (Math.abs(o.v.y) > 2.5) { o.v.y *= -.32; o.v.x *= .6; o.v.z *= .6; o.w.multiplyScalar(.5); } else o.rest = true; } }
      const sc = o.s * Math.min(1, o.life * 1.5); this._e.set(o.r.x, o.r.y, o.r.z); this.debMesh.setMatrixAt(n++, this._m.compose(o.p, this._q.setFromEuler(this._e), this._s.set(sc, sc * .8, sc)));
    } this.debMesh.count = n; if (n) this.debMesh.instanceMatrix.needsUpdate = true;
    if (this.weather) this._weather(dt);
    this.p.flush(); this.d.flush(); this.vm.flush();
  }
  clear() { this.bolts.clear(); this.vol.clear(); this.p.clear(); this.d.clear(); this.vm.clear(); this.deb.forEach(d => d.on = false); this.flashes.length = 0; this.rings.forEach(r => { r.t = 1; r.m.visible = false; }); this.tele.forEach(r => { r.t = 1; r.m.visible = false; }); }
  // ---- primitives ------------------------------------------------------
  ring(p, r, col, dur = .6, w = .22, up = null) { if (HUE.on && (col >> 16) > (col & 255) * 1.5) col = 0x4aa0ff; const o = this.rings.reduce((a, b) => b.t > a.t ? b : a); o.t = 0; o.dur = dur; o.r = r; o.m.position.set(p.x, p.y, p.z); o.m.quaternion.identity(); if (up) o.m.quaternion.setFromUnitVectors(V(0, 1, 0), up); o.m.material.uniforms.uC.value.set(col); o.m.material.uniforms.uW.value = w; o.m.visible = true; }
  telegraph(x, z, r, dur, col = 0xff3a12, y0 = null) { const o = this.tele.reduce((a, b) => b.t > a.t ? b : a), g = o.m.geometry.attributes.position, L = this.game.level; o.t = 0; o.dur = dur; for (let i = 0; i < g.count; i++) { const X = x + o.base[i * 3] * r, Z = z + o.base[i * 3 + 2] * r; g.setXYZ(i, X, (y0 ?? L.ground(X, Z, L.h(x, z) + 6, 3).h) + .12, Z); } g.needsUpdate = true; o.m.material.uniforms.uC.value.set(col); o.m.visible = true; return o; }
  debris(p, n, speed = 7, size = .3, up = 6, life = 5) { for (let i = 0; i < n * Math.min(1, this.k + .3); i++) { const o = this.deb[this.debI++ % this.nDeb], a = rand(TAU), s = rand(.3, 1) * speed; o.on = true; o.rest = false; o.p.set(p.x + rand(-.3, .3), p.y + rand(.3), p.z + rand(-.3, .3)); o.v.set(Math.cos(a) * s, rand(.4, 1) * up, Math.sin(a) * s); o.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); o.r.set(rand(6), rand(6), rand(6)); o.s = size * rand(.4, 1.3); o.life = life * rand(.6, 1.2); } }
  lightning(a, b, col = 0xa8c8ff, w = .16, dur = .28, o) { return this.bolts.strike(a, b, col, w, dur, o); }
  haze(x, y, z, s, life = .7, a = .8, vy = 1.5) { this.d.emit(x, y, z, 0, vy, 0, life, s * .6, s * 1.4, T.SMOKE, [1, 1, 1, a], [1, 1, 1, 0], 0, 0); }
  shock(p, r, a = 1.6, dur = .45) { this.d.emit(p.x, p.y, p.z, 0, 0, 0, dur, r * .1, r, T.RING, [1, 1, 1, a], [1, 1, 1, 0]); }
  sparks(p, n, speed, col, size = .05, up = 0, life = .8, g = 12, dir = null, spread = 1) { const c1 = [col[0] * .3, col[1] * .15, col[2] * .15, 0]; for (let i = 0; i < n * this.k; i++) { const d = d3(), s = rand(.25, 1) * speed; let x = d[0], y = d[1], z = d[2]; if (dir) { x = dir.x + x * spread; y = dir.y + y * spread; z = dir.z + z * spread; } this.p.emit(p.x, p.y, p.z, x * s, y * s + up, z * s, rand(.4, 1) * life, size, size * .2, T.STREAK, col, c1, g, 1.2, 1, 0, .28); } }
  smoke(p, n, size, speed = 1, col = SMOKE0, col1 = SMOKE1, life = 2.2, r = .4, up = 1.3) { for (let i = 0; i < Math.max(1, n * this.k); i++) { const d = d3(); this.p.emit(p.x + d[0] * r, p.y + d[1] * r * .5, p.z + d[2] * r, d[0] * speed, Math.abs(d[1]) * speed * .6 + up, d[2] * speed, life * rand(.6, 1.2), size * .5, size * rand(1.3, 2.2), i & 1 ? T.SMOKE : T.SMOKE2, col, col1, 0, 1.6, 0, .12); } }
  dust(p, n = 10, size = 1, speed = 3, r = .5) { for (let i = 0; i < n * this.k; i++) { const a = rand(TAU), s = rand(.3, 1) * speed; this.p.emit(p.x + Math.cos(a) * r, p.y + rand(.3), p.z + Math.sin(a) * r, Math.cos(a) * s, rand(.3, 1.6), Math.sin(a) * s, rand(.9, 2.2), size * .5, size * 2, T.DUST, DUST0, DUST1, 0, 2.2, 0, .08); } }
  steam(p, n = 14, size = 1.2, speed = 3) { this.smoke(p, n, size, speed, STEAM0, STEAM1, 2.2, .6, 2); }
  splash(p, n = 16, s = 1, col = PAL.water) { for (let i = 0; i < n * this.k; i++) { const a = rand(TAU), q = rand(.3, 1) * 5 * s; this.p.emit(p.x, p.y, p.z, Math.cos(a) * q * .7, rand(.4, 1.1) * 6.5 * s, Math.sin(a) * q * .7, rand(.5, 1), .10 * s, .05 * s, T.DROP, [.8, .95, 1.05, .85], [.6, .8, .95, .2], 15, .4, 0, 0, .12); } for (let i = 0; i < 5 * this.k; i++) this.p.emit(p.x + rand(-.3, .3), p.y + .2, p.z + rand(-.3, .3), rand(-1, 1), rand(1, 3) * s, rand(-1, 1), rand(.35, .7), .4 * s, 1.5 * s, T.SPLASH, [.75, .9, .98, .75], [.8, .92, 1, 0], 3, 1, 0); }
  // ---- composite effects ----------------------------------------------
  explosion(p, s = 1, el = 'fire') {
    const P = PAL[el], k = this.k, F = this.p;
    if (el === 'fire') {
      const big = s > 1.05; F.emit(p.x, p.y, p.z, 0, 0, 0, .16, s * 1.2, s * 4.2, T.GLOW, [9, 4, 1.2, 1], [4, 1, .2, 0]); F.emit(p.x, p.y, p.z, 0, 0, 0, .14, s, s * 5, T.FLARE, [9, 5, 2, 1], [4, 1, .2, 0]);
      if (big) this.vol.blast(p.clone().add(V(0, s * .35, 0)), s * 1.75, 1.15 + s * .22);
      for (let i = 0; i < (big ? 3 : 2); i++) { const d = d3(); F.emit(p.x + d[0] * s * .35, p.y + d[1] * s * .25, p.z + d[2] * s * .35, d[0] * s, d[1] * s + .9 * s, d[2] * s, rand(.75, 1.15) + s * .1, s * 1.1, s * rand(1.7, 2.3), T.BLAST, P.hot, [P.hot[0], P.hot[1], P.hot[2], 0], -.5, 2, 1, 0, 0, i * .05); }
      for (let i = 0; i < 16 * k; i++) { const d = d3(), v = rand(2, 7.5) * s; F.emit(p.x + d[0] * s * .4, p.y + d[1] * s * .4, p.z + d[2] * s * .4, d[0] * v, d[1] * v + 1.6 * s, d[2] * v, rand(.4, .9), s * .3, s * rand(.7, 1.25), T.LICK, P.hot, P.mid0, -1, 3.4, 1, 0, 0, rand(.06)); }
      for (let i = 0; i < 8 * k; i++) { const d = d3(), v = rand(1, 3.6) * s; F.emit(p.x + d[0] * s * .5, p.y + d[1] * s * .4 + .2, p.z + d[2] * s * .5, d[0] * v, Math.abs(d[1]) * v + 1.4, d[2] * v, rand(1.4, 3.2), s * .8, s * rand(1.7, 2.7), T.PUFF, SMOKE0, SMOKE1, -.4, 2, 0, .1, 0, .16); }
      this.sparks(p, 40 * Math.min(2.4, s), 12 * Math.sqrt(s), [9, 3.4, .7, 1], .045, 3, 1.4, 11); for (let i = 0; i < 20 * k; i++) F.emit(p.x + rand(-s, s), p.y, p.z + rand(-s, s), rand(-2, 2), rand(1, 4), rand(-2, 2), rand(1.4, 3.4), .035, .015, T.GLOW, [8, 2.6, .5, 1], [3, .4, .05, 0], -.3, .5, 1, .9);
      this.shock(p, s * 4.2); for (let i = 0; i < 3; i++) this.haze(p.x + rand(-s, s) * .6, p.y + rand(s), p.z + rand(-s, s) * .6, s * 1.3, 1.1, .7);
    } else if (el === 'water') { for (let i = 0; i < 2 + (s > 1 ? 2 : 0); i++) F.emit(p.x + rand(-s, s) * .3, p.y - s * .3, p.z + rand(-s, s) * .3, 0, 0, 0, rand(.7, 1) + s * .1, s * 1.3, s * rand(1.7, 2.4), T.BURST, [.34, .74, .95, .95], [.5, .85, 1, 0], 1.5, 0, 0, 0, 0, i * .05); this.splash(p, 34 * s, 1.1 * Math.sqrt(s)); this.steam(p, 6 * s, .8 * s, 2 * s); this.shock(p, s * 3, 1.2); F.emit(p.x, p.y, p.z, 0, 0, 0, .25, s, s * 2.6, T.SPLASH, [.9, 1.3, 1.5, .9], [.5, .9, 1.1, 0], 0, 0, .3); }
    else if (el === 'earth') { this.dust(p, 14 * s, 1.1 * s, 5 * s, s * .5); for (let i = 0; i < 3; i++) F.emit(p.x + rand(-s, s) * .4, p.y + s * .4, p.z + rand(-s, s) * .4, rand(-1, 1) * s, rand(.8, 1.8) * s, rand(-1, 1) * s, rand(1.4, 2.4), s * 1.2, s * rand(2, 2.8), T.PUFF, [.44, .36, .27, .9], DUST1, 0, 1.6, 0, .05); this.debris(p, 10 * s, 6 * Math.sqrt(s), .22 * Math.sqrt(s), 7); for (let i = 0; i < 16 * k; i++) { const d = d3(), v = rand(2, 7) * s; F.emit(p.x, p.y, p.z, d[0] * v, Math.abs(d[1]) * v + 2, d[2] * v, rand(.6, 1.3), .09 * s, .06 * s, T.ROCK, [.3, .25, .2, 1], [.25, .2, .16, 1], 14, .5, 0); } }
    else if (el === 'ice') { for (let i = 0; i < 26 * k; i++) { const d = d3(), v = rand(2, 8) * s; F.emit(p.x, p.y, p.z, d[0] * v, d[1] * v + 2, d[2] * v, rand(.5, 1.2), .16 * s, .08 * s, T.SHARD, [.9, 1.5, 1.9, .95], [.6, 1, 1.4, 0], 10, 1, .35); } this.smoke(p, 8, 1.2 * s, 2 * s, [.7, .88, 1, .5], [.8, .95, 1, 0], 1.6, .5, .3); this.shock(p, s * 2.5, 1); }
    else if (el === 'air') { this.shock(p, s * 5, 2.4, .4); for (let i = 0; i < 18 * k; i++) { const d = d3(), v = rand(4, 11) * s; F.emit(p.x, p.y, p.z, d[0] * v, d[1] * v * .5, d[2] * v, rand(.3, .6), s * .5, s * 1.2, T.WISP, P.hot, P.cool, 0, 3, .8); } this.dust(p, 8 * s, s, 6 * s); }
    else { F.emit(p.x, p.y, p.z, 0, 0, 0, .25, s, s * 3.4, T.GLOW, P.hot, P.cool); for (let i = 0; i < 24 * k; i++) { const d = d3(), v = rand(2, 7) * s; F.emit(p.x, p.y, p.z, d[0] * v, d[1] * v, d[2] * v, rand(.4, .9), s * .4, s * 1.2, i & 1 ? T.SMOKE : T.FLAME, P.mid, P.cool, 0, 2.5, 1); } this.sparks(p, 20 * s, 9, P.hot, .05, 0, .9, 4); this.shock(p, s * 3.5); }
    this.flash(p, P.light, el === 'earth' ? 0 : 26 * s, 9 + 8 * s, .45);
  }
  /** Continuous flame for braziers, burning houses and burning enemies. */
  flame(e, dt, d = 0) { const s = e.s || 1; e.acc = (e.acc || 0) + dt * 26 * this.k * (d > 40 ? .4 : 1); while (e.acc > 1) { e.acc--; const r = .38 * s; this.p.emit(e.x + rand(-r, r), e.y + rand(.1) * s, e.z + rand(-r, r), rand(-.2, .2), rand(1.1, 2.3) * s ** .5, rand(-.2, .2), rand(.5, .95), .42 * s, .95 * s, Math.random() < .5 ? T.FLAME : T.FLAME2, PAL.fire.mid, PAL.fire.cool, -.8, .5, 1, .1); if (Math.random() < .10) this.p.emit(e.x + rand(-r, r), e.y + .4 * s, e.z + rand(-r, r), rand(-.4, .4), rand(1.5, 3.5), rand(-.4, .4), rand(1.2, 2.6), .028, .012, T.GLOW, [8, 2.6, .5, 1], [3, .4, .05, 0], -.2, .3, 1, .7); if (Math.random() < .12) this.p.emit(e.x, e.y + 1.1 * s, e.z, rand(-.2, .2), rand(1, 1.8), rand(-.2, .2), rand(2, 3.6), .5 * s, 2 * s, T.SMOKE, [.05, .05, .05, .32], SMOKE1, -.15, .2, 0, .14); if (Math.random() < .06 && d < 25) this.haze(e.x, e.y + 1.2 * s, e.z, .9 * s, .8, .35); } if (!e.noLight) this.light(e, PAL.fire.light, 9 * s, 9 + 5 * s, .45); }
  chimney(e, dt) { if (Math.random() < dt * 3 * this.k) this.p.emit(e.x, e.y, e.z, rand(-.1, .1) + G.uWind.value.x * .5, rand(.7, 1.2), G.uWind.value.z * .5, rand(5, 8), .4, 2.6, T.SMOKE, [.28, .27, .27, .3], [.4, .4, .42, 0], 0, .05, 0, .06); }
  fountain(e, dt) { for (let i = 0; i < 90 * dt * this.k + Math.random(); i++) { const a = rand(TAU); this.p.emit(e.x, e.y, e.z, Math.cos(a) * rand(.5, 1), rand(2.6, 3.6), Math.sin(a) * rand(.5, 1), rand(.7, .95), .06, .05, T.DROP, [.75, .92, 1, .8], [.7, .9, 1, .3], 9.8, 0, 0, 0, .1); } }
  mist(e, dt) { if (Math.random() < dt * (e.rate || 7) * this.k) this.p.emit(e.x + rand(-1, 1) * e.w, e.y, e.z + rand(-1, 1) * (e.d || e.w * .4), rand(-.5, .5), rand(.3, 1.4), rand(-.5, .5), rand(2, 4), 1, rand(3, 5), T.SMOKE, [.75, .85, .9, .26], [.85, .92, .95, 0], .1, .4, 0, .1); }
  // ---- weather ---------------------------------------------------------
  _rain() { const n = 3200, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = new Float32Array(n * 3).map(() => Math.random()); g.setAttribute('off', new THREE.InstancedBufferAttribute(o, 3)); g.instanceCount = n; this.rainN = n;
    this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...atmosUniforms(), uCam: G.uPlayer, uWind: G.uWind, uA: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec3 off;uniform float uTime;uniform vec3 uCam,uWind;varying float a;void main(){vec3 B=vec3(36.,26.,36.);vec3 v=vec3(uWind.x*3.,-26.-off.x*7.,uWind.z*3.);vec3 p=off*B+v*uTime;p=mod(p-uCam,B)-B*.5+uCam;vec3 up=normalize(-v);vec3 s=normalize(cross(up,p-cameraPosition));p+=s*position.x*.008+up*position.y*(.55+.4*off.z);a=position.y*smoothstep(18.,8.,distance(p.xz,uCam.xz))*smoothstep(1.2,4.5,distance(p,cameraPosition));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `varying float a;uniform float uA;${ATMOS_PARS}void main(){gl_FragColor=vec4((uHorizon*.8+uZenith*.4+uFlash*2.)+.06,a*.34*uA);}` })); this.rain.frustumCulled = false; this.rain.layers.set(LAYER.FX); this.rain.renderOrder = 12; this.rain.visible = false; this.group.add(this.rain); }
  setWeather(w) { this.weather = w; this.rain.visible = !!w?.rain; if (w?.rain) { this.rain.material.uniforms.uA.value = w.rain; this.rain.geometry.instanceCount = this.rainN * Math.min(1, w.rain) * this.k | 0; } }
  _weather(dt) {
    const w = this.weather, c = this.game.camera.position, F = this.p, W = G.uWind.value, L = this.game.level, n = (r) => { const q = r * dt * this.k; return (q | 0) + (Math.random() < q % 1 ? 1 : 0); };
    if (w.rain) for (let i = n(60 * w.rain); i-- > 0;) { const x = c.x + rand(-9, 9), z = c.z + rand(-9, 9), g = L.ground(x, z, c.y, 3).h, y = L.water ? Math.max(g, L.water.surface(x, z)) : g; F.emit(x, y + .05, z, 0, .5, 0, .22, .04, .14, T.SPLASH, [.6, .7, .75, .4], [.6, .7, .75, 0], 0, 0, 0); }
    for (let i = n(w.leaves || 0); i-- > 0;) F.emit(c.x + rand(-22, 22) - W.x * 6, c.y + rand(2, 12), c.z + rand(-22, 22) - W.z * 6, W.x * rand(.8, 2), rand(-1.4, -.5), W.z * rand(.8, 2), rand(5, 8), .09, .09, T.LEAF, w.leafCol || [.35, .30, .06, 1], w.leafCol || [.35, .25, .05, 1], 0, 0, 0, .5);
    for (let i = n(w.motes || 0); i-- > 0;) F.emit(c.x + rand(-14, 14), c.y + rand(-1.5, 5), c.z + rand(-14, 14), rand(-.2, .2), rand(-.05, .2), rand(-.2, .2), rand(3, 6), .018, .018, T.GLOW, w.moteCol || [1.6, 1.3, .7, .8], [1, .8, .4, 0], 0, 0, 1, .25);
    for (let i = n(w.embers || 0); i-- > 0;) F.emit(c.x + rand(-24, 24), c.y + rand(-4, 3), c.z + rand(-24, 24), W.x * 1.5 + rand(-.5, .5), rand(.8, 2.6), W.z * 1.5 + rand(-.5, .5), rand(3, 6), .035, .02, T.GLOW, [7, 2, .35, 1], [3, .4, .05, 0], -.1, 0, 1, .5);
    for (let i = n(w.ash || 0); i-- > 0;) F.emit(c.x + rand(-20, 20), c.y + rand(3, 10), c.z + rand(-20, 20), W.x + rand(-.3, .3), rand(-1, -.4), W.z, rand(6, 10), .04, .04, T.DUST, w.ashCol || [.35, .33, .32, .8], [.3, .3, .3, .5], 0, 0, 0, .3);
    for (let i = n(w.mist || 0); i-- > 0;) { const x = c.x + rand(-45, 45), z = c.z + rand(-45, 45); F.emit(x, Math.max(L.h(x, z), L.water?.y ?? -99) + rand(.4, 1.6), z, W.x * .7, 0, W.z * .7, rand(7, 11), 4, rand(7, 11), T.DUST, w.mistCol || [.6, .66, .7, .11], [.6, .66, .7, 0], 0, 0, 0, .04); }
  }
}
export { T };
