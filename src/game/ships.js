// The Ember Fleet: great sky-ships that burn from below and can be brought down out of the air.
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { limbGeo, blockGeo, xf, clean } from '../world/geo.js';
import { PAL, T } from '../fx/fx.js';
import { V, clamp, rand, pick, TAU, angDiff } from '../core/util.js';

let GEO = null;
const paint = (g, c, c2) => { g = clean(g); const p = g.attributes.position, C = new Float32Array(p.count * 3), a = new THREE.Color(c), b = new THREE.Color(c2 ?? c), t = new THREE.Color(); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, h = Math.max(.01, g.boundingBox.max.y - y0); for (let i = 0; i < p.count; i++) { t.copy(b).lerp(a, (p.getY(i) - y0) / h); C[i * 3] = t.r; C[i * 3 + 1] = t.g; C[i * 3 + 2] = t.b; } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.deleteAttribute('uv'); return g; };

/** One hull shared by the whole fleet, about 40 metres from beak to tail, nose towards +Z. */
function hull() {
  if (GEO) return GEO; const P = [], RED = 0xd8301e, DK = 0x8a1a20, GOLD = 0xffc04a, IRON = 0x54464e, WOOD = 0x9a5230; const prof = z => 5.2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z) / 20, 2.3)), .62) + .02;
  // envelope: a ribbed lantern of silk and iron
  const nu = 28, nv = 36, pos = [], idx = []; for (let j = 0; j <= nv; j++) { const z = (j / nv * 2 - 1) * 20, r = prof(z); for (let i = 0; i <= nu; i++) { const a = i / nu * TAU, k = 1 + .045 * Math.abs(Math.cos(a * 7)); pos.push(Math.cos(a) * r * k, Math.sin(a) * r * k * .86 + 4.6, z); } } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; idx.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2); }
  const E = new THREE.BufferGeometry(); E.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); E.setIndex(idx); E.computeVertexNormals(); P.push(paint(E, RED, DK));
  for (const z of [-14.5, -9, -3, 3, 9, 14.5]) P.push(paint(xf(new THREE.TorusGeometry(prof(z) * 1.045, .17, 6, 36), 0, 4.6, z, 0, 0, 0, 1, .86, 1), GOLD)); P.push(paint(xf(new THREE.ConeGeometry(1.5, 5, 10), 0, 4.6, 21.3, Math.PI / 2), GOLD, 0xa86a1c));
  // horned beak
  for (const s of [-1, 1]) P.push(paint(limbGeo([V(s * .8, 5, 18.6), V(s * 3.4, 6.4, 21), V(s * 3.8, 8.8, 23.6)], [.5, .34, .05], 6), GOLD));
  // gondola
  const deck = (z0, z1, w, h, y, c) => P.push(paint(xf(blockGeo(w, h, z1 - z0, .06, 3), 0, y, (z0 + z1) / 2), c, IRON)); deck(-9, 9, 4.4, 2.2, -2.3, WOOD); deck(-7, 10.6, 5.2, .35, -1.05, GOLD); deck(-5, 4, 3.4, 1.8, -.2, 0x8a2420); for (const s of [-1, 1]) for (const z of [-6, 0, 6]) P.push(paint(limbGeo([V(s * 2.1, -1.2, z), V(s * 3, .9, z)], [.12, .12], 5), IRON)); P.push(paint(xf(new THREE.ConeGeometry(2.1, 5, 4), 0, -2.4, 11, Math.PI / 2, 0, 0, 1, 1, .55), DK, IRON));
  // fins and engine pods
  for (const [a, l] of [[0, 1], [Math.PI / 2, 1], [-Math.PI / 2, 1], [Math.PI, .7]]) { const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(0, 9); f.quadraticCurveTo(-3.5, 7.4, -6 * l, 8.4); f.quadraticCurveTo(-4.6, 4, -3 * l, 0); const g = new THREE.ExtrudeGeometry(f, { depth: .3, bevelEnabled: false }); g.translate(0, 1.4, -.15); g.rotateY(-Math.PI / 2); g.rotateZ(a); g.translate(0, 4.6, -12); P.push(paint(g, GOLD, RED)); }
  for (const s of [-1, 1]) { P.push(paint(xf(new THREE.CylinderGeometry(.9, 1.25, 5, 12), s * 5.6, .2, -5, Math.PI / 2), IRON, 0x1c1416)); P.push(paint(xf(new THREE.TorusGeometry(1.2, .2, 6, 18), s * 5.6, .2, -7.4), GOLD)); P.push(paint(limbGeo([V(s * 2, 0, -5), V(s * 5, .2, -5)], [.24, .24], 5), IRON)); }
  // lantern eyes and belly mouth are drawn bright
  const L = []; for (const s of [-1, 1]) { L.push(paint(xf(new THREE.SphereGeometry(.75, 12, 8), s * 2.9, 5.9, 16.4), 0xffd060)); for (let i = 0; i < 5; i++) L.push(paint(xf(new THREE.BoxGeometry(.06, .55, .8), s * 1.74, -.2, -4 + i * 1.7), 0xffb040)); L.push(paint(xf(new THREE.CircleGeometry(.95, 14), s * 5.6, .2, -7.52, 0, Math.PI), 0xff7020)); } L.push(paint(xf(new THREE.CylinderGeometry(1.1, 1.3, .3, 16), 0, -3.5, 2), 0xff6a18));
  GEO = [mergeGeometries(P, false), mergeGeometries(L, false)]; GEO[0].computeVertexNormals(); return GEO;
}
let MATS = null;
const lit = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 wn = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), viewMatrix); totalEmissiveRadiance += vColor.rgb * (.42 + .2 * wn.y) + vColor.rgb * vec3(2.2, .8, .25) * smoothstep(.1, -.9, wn.y) * .9; }`); }; return m; };
const mats = () => MATS ||= [lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .05, side: THREE.DoubleSide })), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3.2, 3.2, 3.2) })];

export class SkyShip {
  /** o: { c:[x,z] centre, R, y, a, sp, hp, s, fire:seconds between shots, bomb } */
  constructor(g, o) {
    this.g = g; this.o = o; const [h, l] = hull(), [m, b] = mats(), G = this.m = new THREE.Group(); const H = new THREE.Mesh(h, m); H.castShadow = true; G.add(H, new THREE.Mesh(l, b)); this.s = o.s ?? 1; G.scale.setScalar(this.s); g.level.group.add(G); this.a = o.a || 0; this.ft = rand(1, 4); this.bt = rand(1, 3); this.dead = false; this.p = G.position; this.t = rand(9); this.yaw = this.a; this._path(0);
    const B = this.b = { x: 0, y: 0, z: 0, r: 7.5 * this.s, hh: 5, mesh: G, hp: o.hp ?? 5, kind: 'pylon', ship: this, story: true, onBreak: () => this.fall() }; g.level.breakables.push(B); g.level.ships = true; this.max = B.hp; g.spells.add(dt => this.update(dt), { end: () => { this.gone = true; G.removeFromParent(); g.level.breakables = g.level.breakables.filter(q => q !== B); } });
  }
  get hp() { return this.b.hp / this.max; }
  _path(dt) { const o = this.o; this.a += dt * (o.sp ?? 9) / o.R; const x = o.c[0] + Math.cos(this.a) * o.R, z = o.c[1] + Math.sin(this.a) * o.R; this.p.set(x, o.y + Math.sin(this.t * .4) * 2.5, z); const w = Math.sign(o.sp ?? 9), y = Math.atan2(-Math.sin(this.a) * w, Math.cos(this.a) * w); this.yaw = y; this.m.rotation.set(Math.sin(this.t * .5) * .03, y, Math.sin(this.t * .37) * .05 - .08 * w, 'YXZ'); this.m.updateMatrixWorld(); }
  at(x, y, z) { return V(x, y, z).applyMatrix4(this.m.matrixWorld); }
  update(dt) {
    const g = this.g, F = g.fx, B = this.b, s = this.s; this.t += dt; if (this.dead) return this.sinking(dt); this._path(dt); B.x = this.p.x; B.z = this.p.z; B.y = this.p.y + 2 * s; const P = g.player, d = P.pos.distanceTo(this.p), far = g.camera.position.distanceTo(this.p); if (far < 500) for (const q of [-1, 1]) { const c = this.at(q * 5.6, .2, -7.6), v = V(0, 0, -1).applyQuaternion(this.m.quaternion); for (let i = 0; i < 46 * dt * F.k || Math.random() < 46 * dt * F.k % 1 && i < 1; i++) F.p.emit(c.x, c.y, c.z, v.x * 15 + rand(-1, 1), v.y * 15 + rand(-1, 1), v.z * 15 + rand(-1, 1), rand(.25, .5), 1.5 * s, .5, pick([T.FLAME, T.FLAME2]), PAL.fire.hot, PAL.fire.cool, 0, .5, 1); F.light(c, PAL.fire.light, 14, 18, .15); }
    const k = this.hp; if (k < .7 && Math.random() < dt * 14 * (1.2 - k) * F.k) { const c = this.at(rand(-3, 3), rand(3, 8), rand(-14, 14)); F.p.emit(c.x, c.y, c.z, rand(-1, 1), rand(1, 4), rand(-1, 1), rand(1.4, 2.6), 1.6, 5, T.SMOKE ?? T.DUST, [.14, .11, .11, .6], [.3, .28, .28, 0], -.5); F.p.emit(c.x, c.y, c.z, 0, 3, 0, .7, 1.8, .6, T.FLAME, PAL.fire.hot, PAL.fire.cool, 0, .4, 1); }
    if (g.state !== 'play' || g.cine.active) return; this.ft -= dt; if (this.o.fire && this.ft < 0 && d < 130 && !P.dead) { this.ft = this.o.fire * rand(.7, 1.3); const from = this.at(0, -4, 6); for (let i = 0; i < 3; i++) g.spells.add((dt, e) => { if (e.t < i * .22) return; if (!this.dead && !P.dead) g.enemies.bolt({ dmgK: 1 + .085 * (g.enemyLevel - 1) }, this.at(0, -4, 6), 'fire', { speed: 40, dmg: 9, k: 3, r: .7, lead: .8, big: true, spread: rand(-.03, .03) }); return false; }); F.flash(from, PAL.fire.light, 40, 30, .3); }
    if (this.o.bomb && (this.bt -= dt) < 0) { this.bt = rand(2.6, 5); const c = this.at(0, -4.4, 2), v = V(rand(-2, 2), -6, rand(-2, 2)); g.audio.play('ignite', c, .7); g.spells.add(dt => { v.y -= 16 * dt; c.addScaledVector(v, dt); for (let i = 0; i < 2; i++) F.p.emit(c.x + rand(-.4, .4), c.y + rand(-.4, .4), c.z + rand(-.4, .4), 0, 2, 0, rand(.3, .7), 2, .5, T.FLAME, PAL.fire.hot, PAL.fire.cool, 0, .4, 1); const h = g.level.h(c.x, c.z); if (c.y < Math.max(h, g.level.water?.y ?? -99) + .5 || g.level.ground(c.x, c.z, c.y + .5, .8).h > c.y - .3) { F.explosion(c, 2.6, 'fire'); g.audio.play('explode', c, 1); g.shakeAt(c, .4, 40); if (c.distanceTo(P.pos) < 6) g.hurtPlayerAt(c, 5, 22 * (1 + .06 * g.enemyLevel), 'fire'); return false; } }); }
  }
  fall() { const g = this.g, F = g.fx, c = this.p.clone().add(V(0, 4 * this.s, 0)); this.dead = true; this.t = 0; g.level.group.add(this.m); this.v = V(0, 0, 1).applyQuaternion(this.m.quaternion).multiplyScalar(Math.abs(this.o.sp ?? 9)); F.explosion(c, 7 * this.s, 'fire'); F.shock(c, 40, 4, .9); F.explosion(this.at(0, 4, 11), 4 * this.s, 'fire'); F.explosion(this.at(0, 4, -11), 4 * this.s, 'fire'); g.audio.play('bigboom', c, 1.5); g.audio.play('explode', c, 1.2); g.shakeAt(c, .9, 160); this.o.onFall?.(this); }
  sinking(dt) {
    const g = this.g, F = g.fx, m = this.m, v = this.v; v.y -= 7 * dt; v.multiplyScalar(1 - dt * .1); this.p.addScaledVector(v, dt); m.rotation.x += dt * .16; m.rotation.z += dt * .2; m.updateMatrixWorld(); for (let i = 0; i < 4; i++) { const c = this.at(rand(-4, 4), rand(0, 9), rand(-16, 16)); F.p.emit(c.x, c.y, c.z, rand(-1, 1), rand(2, 7), rand(-1, 1), rand(.5, 1.1), 3.4, 1.4, pick([T.FLAME, T.FLAME2]), PAL.fire.hot, PAL.fire.cool, 0, .5, 1); if (i < 1) F.p.emit(c.x, c.y, c.z, 0, 5, 0, rand(2, 4), 2.5, 9, T.SMOKE ?? T.DUST, [.13, .1, .1, .6], [.3, .28, .28, 0], -.6); }
    F.light(this.p, PAL.fire.light, 90, 60, .2); if (Math.random() < dt * 2.4) { const c = this.at(rand(-3, 3), rand(1, 8), rand(-14, 14)); F.explosion(c, 3 * this.s, 'fire'); g.audio.play('explode', c, .7); }
    const y = Math.max(g.level.h(this.p.x, this.p.z), g.level.water?.y ?? -99); if (this.p.y < y + 3 || this.t > 14) { const c = this.p.clone().setY(y + 2); F.explosion(c, 9 * this.s, 'fire'); F.dust(c, 30, 4, 12, 4); F.shock(c, 40, 4, .9); g.audio.play('bigboom', c, 1.6); g.shakeAt(c, 1, 140); g.level.terrain.paint(c.x, c.z, 12, 0, 1); return false; }
  }
}
