// The hero's body: animated rig, arms that follow the first-person clips through IK, flight, swimming and a simulated cape.
import * as THREE from 'three';
import { TEX } from '../world/textures.js';
import { Humanoid } from '../enemies/rigs.js';
import { HERO, CLOTH } from '../enemies/person.js';
import { G } from '../core/shaderlib.js';
import { PAL, T } from '../fx/fx.js';
import { Jet } from '../fx/jet.js';
import { Acro } from './acro.js';
import { Ride } from './ride.js';
import { move } from './moves.js';
import { pickMove, STAND, HAND, LEAD, TRICK } from './style.js';
import { V, clamp, damp, lerp, rand, smooth, angDiff, TAU } from '../core/util.js';

const GW = 9, GH = 13, CAPE_W = .40, CAPE_L = 1.18;
const PALM = { fist: [1.18, 1.22, 1.22, 1.2, .95, 0], open: [.04, .02, .04, .08, .05, .4], claw: [.62, .6, .62, .66, .45, .5], cup: [.42, .46, .5, .55, .3, .2], blade: [.03, .03, .05, .08, .55, -.05], point: [.02, .06, 1.05, 1.1, .7, .02], grip: [.8, .85, .9, .95, .7, .1] }, FN = ['Index', 'Middle', 'Ring', 'Pinky'], CK = [1, 1.15, .8];
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

export class Hero {
  constructor(game, o = {}) {
    this.g = game; this.npc = !!o.npc; this.acro = new Acro(); this.rig = new Humanoid({ person: o.person || HERO, stone: 1, glow: 0xff7a2a, glowK: 0, eye: o.eye ?? 0xffa050, rim: .5, scale: o.scale });
    this.vel = V(); this.st = { freeze: 0, burn: 0 }; this.stag = 0; this.state = 'idle'; this.dead = false; this.lean = 0; this.look = 0; this.back = false; this.fast = 2.1;
    this.yaw = 0; this.pitch = 0; this.w = { r: 0, l: 0 }; this.airK = 0; this.flyK = 0; this.swimK = 0; this.ready = 0; this.rollK = 0; this.vis = -1; this.root = this.rig.root; this.root.rotation.order = 'YXZ'; game.scene.add(this.root); this.jets = null; this.ride = new Ride(game, this); this.down = 0; this.heldK = 0; this.hero = true; this.mv = this.rig.mv; this.nMove = {}; this.nTrick = {}; this.stK = 0; this.stT = rand(9); this.leanX = this.leanZ = 0; this.pv = V(); this.acc = V(); this.fo = { Right: 0, Left: 0 }; this.pel = 0; this.fk = { r: 0, l: 0 }; this.limbT = 0; this._cape(); this.setElement('fire'); this.len = null;
  }
  _cape() {
    const g = new THREE.PlaneGeometry(1, 1, GW - 1, GH - 1); g.attributes.position.setUsage(THREE.DynamicDrawUsage); this.uC = { value: new THREE.Color() }; this.uK = { value: 0 }; this.uE = { value: new THREE.Color() };
    const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, metalness: 1, side: THREE.DoubleSide, sheen: 1, sheenRoughness: .5, sheenColor: 0x333333 }); m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uC: this.uC, uK: this.uK, uE: this.uE, tC: { value: TEX.cloth.a }, tCn: { value: TEX.cloth.n } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=uv;');
      // two woven scarf tails: hemmed edges, a band of gold brocade near the pointed ends
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;uniform vec3 uC,uE;uniform float uK;uniform sampler2D tC,tCn;float cR,cM;vec2 cN;').replace('#include <map_fragment>', `
        float sd=vQ.x<.5?0.:1.,d=1.-vQ.y,x=vQ.x<.5?vQ.x*2.:2.-vQ.x*2.;float len=mix(1.,.86,sd),e=d/len;float hi=1.-smoothstep(.0,1.,e)*.16-smoothstep(.88,1.,e)*abs(.1),lo=.02+max(0.,e-.90)*3.2;float ed=min(x-lo,hi-x);if(ed<0.||e>1.)discard;
        vec2 cu=vec2(x*.9,d*4.2);vec4 w=texture2D(tC,cu),wn=texture2D(tCn,cu),w2=texture2D(tC,cu*.23+.4);float pf=length(fwidth(cu));cN=(wn.xy*2.-1.)*smoothstep(.03,.004,pf);cR=mix(.72,.9,w.a);cM=0.;
        diffuseColor.rgb=uE*(.62+.55*w.a)*(.74+.5*w2.a);diffuseColor.rgb*=1.-.35*smoothstep(.10,.0,ed);
        float hem=smoothstep(.055,.045,ed)*smoothstep(.0,.012,ed),band=step(.80,e)*step(e,.865);vec2 bq=vec2(x*9.,e*110.);float mo=smoothstep(.10,.03,abs(abs(fract(bq.x)-.5)-abs(fract(bq.y*.14+.1)-.5)))+step(.92,fract(e*31.));float th=.6+.4*sin(cu.y*260.)*smoothstep(.01,.002,pf);
        float au=max(hem,band*clamp(mo+.18,0.,1.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.52,.16)*th,au);cM=au*.75;cR=mix(cR,.38,au);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cM;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+vec3(cN,0.)*.35);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uC*uK*.25*smoothstep(.3,1.,1.-vQ.y);');
    };
    const c = this.cape = new THREE.Mesh(g, m); c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; this.g.scene.add(c); this.cp = new Float32Array(GW * GH * 3); this.cq = new Float32Array(GW * GH * 3); this.capeInit = false;
  }
  _mkJets() { return this.jets ||= ['r', 'l', 'R', 'L'].map(k => { const j = new Jet(this.g.scene); j.id = k; return j; }); }
  dispose() { this.cape.removeFromParent(); this.cape.geometry.dispose(); this.cape.material.dispose(); this.jets?.forEach(j => { j.g.removeFromParent(); }); this.ride.dispose(); this.rig.dispose(); }
  setElement(el) { this.el = el; const c = PAL[el].light, u = this.rig.body.userData.u; this.uC.value.copy(c); u.uGlow.value.copy(c); this.rig.sashM?.color.setHex(CLOTH[el]); this.uE.value.setHex(CLOTH[el]); this.rig.eyeM.color.copy(c).multiplyScalar(3.2); }
  /** 0 hidden, 1 shadow only (first person), 2 visible. */
  show(v) { if (v === this.vis) return; this.vis = v; this.root.visible = this.cape.visible = v > 0; const f = m => { if (m) { m.colorWrite = m.depthWrite = v === 2; } }; this.rig.mats.forEach(f); f(this.cape.material); f(this.rig.eyeM); for (const o of this.rig.glowOnly) o.visible = v === 2; if (v === 2) this.capeInit &&= this.wasV; }
  /** World position of a palm. */
  palm(k, out = V()) { const B = this.rig.bones, on = k === 'r' && this.limbT > 0; if (on && this.limb.endsWith('Foot')) return B[this.limb].getWorldPosition(out).lerp(B[this.limb.replace('Foot', 'ToeBase')].getWorldPosition(this._pm ||= V()), .8); const n = on ? this.limb.slice(0, -4) : k === 'r' ? 'Right' : 'Left'; B[n + 'Hand'].getWorldPosition(out); const m = B[n + 'HandMiddle1']; if (m) out.lerp(m.getWorldPosition(this._pm ||= V()), .9); return out; }
  get busy() { return !!this.acro.a || this.mv.on; }
  _go(e, o) { this.limb = e.limb ? ((e.limb[0] === 'R') === !(e.s < 0) ? 'Right' : 'Left') + (e.limb[1] === 'F' ? 'Foot' : 'Hand') : ((e.n.endsWith('L') && !/^(whirl|sweep)/.test(e.n) || e.n === 'sweep' || e.n === 'open' || e.n === 'low' || e.n === 'flowC') === !(e.s < 0) ? 'Left' : 'Right') + 'Hand'; this.limbP = e.limb; return this.mv.play(e.n, { sp: e.sp, s: e.s, full: e.full, root: e.root, from: e.from, hand: e.hand, ...o }); }
  _pick(id, c, P) { const n = this.nMove[id] = (this.nMove[id] ?? -1) + 1; return pickMove(id, n, c, Math.hypot(P.vel.x, P.vel.z) > 3.4 || !P.grounded, P.flying); }
  /** Draw back for the blow and stay coiled until it is let go. */
  wind(id, P) { if (P.swim) return; const e = this._pick(id, 0, P); this.coil = null; if (!e || e.acro) return; const h = move(e.n).hit; if (h == null) return; this.coil = e; this._go(e, { from: Math.max(0, h - .5), wait: Math.max(.02, h - .21), in: .13, full: 0 }); }
  relax() { if (this.coil) { this.mv.stop(.25); this.coil = null; } }
  /** The blow itself; answers with the chosen move so the caller can add the leap. */
  strike(id, c, P) {
    let e = this.coil; this.coil = null; const d = LEAD[id]; if (!e || c > .75) e = this._pick(id, c, P); else { const a = this.mv.a; if (a && a.name === e.n) { a.full = e.full; this.mv.strike(d || e.at || .1); this._limb(d || .1); return e; } } if (!e) return null; if (e.acro) { this.mv.stop(.12); this.acro.play(e.acro, this.nMove[id] % 2 ? -1 : 1); return { ...e, hop: this.acro.a?.hop }; }
    const M = move(e.n), at = d || e.at || .1; if (e.full && M.hit == null) { this._go(e, { in: .08 }); return e; } this._go(e, { from: Math.max(0, (M.hit ?? at) - Math.max(.2, at * 1.6)), in: .07 }); this.mv.strike(at); this._limb(at); return e;
  }
  _limb(t) { this.limbT = t + .16; }
  /** Rolls, cartwheels, flips. */
  trick(k, s = 1) { const L = TRICK[k], n = this.nTrick[k] = (this.nTrick[k] ?? -1) + 1, e = L[n % L.length]; this.coil = null; this._go(e, { s, in: .07, out: .22 }); this.limbT = 0; return e; }
  /** Midpoint of the soles, where flight flames start. */
  feet() { const B = this.rig.bones, o = this._ft ||= V(); return B.LeftFoot.getWorldPosition(o).lerp(B.RightFoot.getWorldPosition(this._f2 ||= V()), .5); }
  update(dt, P) {
    const g = this.g, R = this.rig, H = P.hands || g.hands, vis = this.npc ? (P.hidden ? 0 : 2) : P.third > .02 ? (P.camD > .8 && (!g.cine.active || g.camera.position.distanceTo(P.eye) > 1.3) ? 2 : g.cine.active ? 0 : 1) : g.cine.active || P.dead ? 0 : 1; this.show(vis); if (!vis) { this.capeInit = false; this.jets?.forEach(j => { j.k = 0; j.g.visible = false; }); this.ride.off(); return; }
    const holding = !!P.abil.hold; this.acro.update(dt, holding); this.mv.update(P.st?.freeze > 0 ? 0 : dt); this.limbT -= dt; if (P.grounded && P.land > (this.ld || 0) + .2 && P.land > .5 && !P.dead && !P.downed && !this.mv.a && Math.hypot(P.vel.x, P.vel.z) > 3.5) this.trick('roll'); this.ld = P.land;
    const aimY = P.yaw + Math.PI, hs = Math.hypot(P.vel.x, P.vel.z), fly = P.flying, swim = P.swim && !fly, air = !P.grounded && !fly && !swim, clip = H.clip && H.name !== 'fly', surf = fly && (this.el === 'earth' || this.el === 'water'), far = this.npc && P.pos.distanceToSquared(g.camera.position) > 2600;
    this.flyK = damp(this.flyK, fly ? 1 : 0, 7, dt); this.swimK = damp(this.swimK, swim ? 1 : 0, 6, dt); this.airK = damp(this.airK, air ? 1 : 0, air ? 9 : 14, dt); if (clip || P.abil.hold) this.ready = 1.6; else this.ready -= dt;
    // facing: run where you move, square up to the aim while fighting
    const fight = this.ready > 0 || P.third < .02 || this.npc && P.engaged, my = Math.atan2(P.vel.x, P.vel.z), off = angDiff(aimY, my); let want = fight || hs < .6 ? (hs < .6 && !fight && P.third > .02 && Math.abs(angDiff(this.yaw, aimY)) < .9 ? this.yaw : aimY) : my; this.back = false;
    if (fight && hs > .8 && !fly && !swim) { if (Math.abs(off) < 1.9) want = aimY + clamp(off, -1.05, 1.05); else { want = my + Math.PI; this.back = true; } } if ((fly || swim) && hs > 2) want = holding || clip && fly ? aimY : my; if (P.dead || P.downed || P.heldBy) want = this.yaw; this.yaw += angDiff(this.yaw, want) * (1 - Math.exp(-dt * 11)); const tw = clamp(angDiff(this.yaw, aimY), -1.25, 1.25);
    // whole-body pitch for flight and swimming
    const sp = P.vel.length(), upA = sp > .5 ? Math.acos(clamp(P.vel.y / sp, -1, 1)) : 0, tp = surf ? clamp(sp / 26) * (this.el === 'water' ? .42 : .16) : fly && holding ? .28 : fly ? lerp(.10, clamp(upA, .15, 2.5) * .88, clamp((sp - 2) / 13)) : swim ? lerp(.2, 1.32, clamp(hs / 2.4)) : 0; this.pitch = damp(this.pitch, tp, 5, dt); this.rollK = damp(this.rollK, fly ? clamp(angDiff(this.yaw, my) * 1.2 - P.lookX * .012, -.7, .7) : 0, 4, dt);
    const r = this.root, C = this._c ||= V(), C2 = this._c2 ||= V(); r.rotation.set(this.pitch, this.yaw, this.rollK * this.flyK); this.down = damp(this.down, P.downed && !P.dead ? 1 : 0, P.downed ? 9 : 6, dt); if (this.down > .3 || P.dead) this.acro.a = null; const drop = this.acro.root(r); this.state = P.downed ? 'down' : 'idle'; this.wasAir = air;
    { const a = this._ac ||= V(), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw); if (dt > 0) { a.copy(P.vel).sub(this.pv).multiplyScalar(1 / dt).clampLength(0, 60); this.pv.copy(P.vel); this.acc.lerp(a, 1 - Math.exp(-dt * 7)); } const on = P.grounded && !swim && !P.dead && !P.downed && !this.mv.a?.full && P.dashT <= 0 ? 1 : 0, f = this.acc.x * sn + this.acc.z * cs, l = this.acc.x * cs - this.acc.z * sn; this.leanX = damp(this.leanX, on * clamp(f * .0085, -.17, .2), 9, dt); this.leanZ = damp(this.leanZ, on * clamp(-l * .010, -.24, .24), 8, dt); r.rotation.x += this.leanX; r.rotation.z += this.leanZ; } this.heldK = damp(this.heldK, P.heldBy ? 1 : 0, 9, dt); if (this.heldK > .02) { const q = this.heldK, tm = G.uTime.value; r.rotation.x += (-.42 + Math.sin(tm * 5.1) * .12) * q; r.rotation.z += Math.sin(tm * 3.7) * .22 * q; }
    C.set(0, .98, 0); C2.copy(C).applyEuler(r.rotation); r.position.set(P.pos.x, P.grounded ? P.sy : P.pos.y, P.pos.z).add(C).sub(C2); { const f = this.acro.fwd; if (f) { r.position.x += Math.sin(this.yaw) * f; r.position.z += Math.cos(this.yaw) * f; } } { const x = -Math.sin(this.leanZ) * .95, z = Math.sin(this.leanX) * .95, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw); r.position.x += x * cs + z * sn; r.position.z += z * cs - x * sn; } r.position.y += drop + (P.grounded ? Math.abs(Math.sin(this.acro.a?.low ? this.acro.u * Math.PI : 0)) * .1 : 0) + (P.lift || 0); if (swim) r.position.y += .12;
    this.vel.set(0, 0, 0); if (P.grounded || P.dead) this.vel.copy(P.vel); if (this.vel.lengthSq() < .05) this.vel.set(0, 0, 0); this.dead = P.dead; this.stag = P.hurtT < .3 && !P.dead ? .3 - P.hurtT : 0; this.lean = (P.grounded && !fight ? clamp((hs - 5) / 9) * .28 : 0) + P.land * .5; if (P.dashT > 0) this.lean = .5;
    if (P.st) this.st = P.st; const ice = this.st.freeze > 0; R.update(dt, this); if (P.dead && !ice) this.mv.apply(1); else if (!ice) this._pose(dt, P, H, tw, fly, swim, clip, sp, surf);
    R.model.updateWorldMatrix(true, true); this._jets(dt, P, fly && this.el === 'fire', clip, sp); this.ride.update(dt, P, fly && this.el !== 'fire', sp); if (!far) this._fx(dt, P); this.cape.visible = !far; if (!far) this._sim(dt, P); else this.capeInit = false;
    if (R.stone) { const a = H.armor; R.stone.visible = a > .02 && vis === 2; if (R.stone.visible) R.stone.material.userData.u.uDis.value = 1 - a; }
    R.body.userData.u.uGlowK.value = P.castGlow * 1.6; this.uK.value = P.castGlow; this.wasV = vis === 2;
  }
  _pose(dt, P, H, tw, fly, swim, clip, sp, surf) {
    const R = this.rig, t = G.uTime.value, B = R.bones, pt = P.pitch, a = this.airK * (1 - this.flyK) * (1 - this.swimK), up = clamp(P.vel.y / 8, -1, 1), hold = this.ready > 0 && !fly && !swim ? .55 * clamp(this.ready * 2) : 0;
    R.root.updateWorldMatrix(true, false); R.model.updateWorldMatrix(false, true);
    if (a > .02) { const k = (up + 1) / 2, dr = clamp((-P.vel.y - 7) / 9) * (1 - k), w1 = Math.sin(t * 6.5) * .22, w2 = Math.cos(t * 5.7) * .22; R._aim('RightUpLeg', mix3([-.12, -1, .25], [-.1, -.45, .85], k), a * .9); R._aim('RightLeg', mix3([-.05, -1, -.2], [-.05, -1, -.3], k), a * .9); R._aim('LeftUpLeg', mix3([.16, -1, .45], [.1, -1, -.15], k), a * .9); R._aim('LeftLeg', mix3([.08, -1, -.35], [.06, -.75, -.75], k), a * .9); R._aim('RightArm', [-.85, -.35 + .5 * (1 - k), .1 - .5 * k], a * .75); R._aim('RightForeArm', [-.9, -.2, .5], a * .6); R._aim('LeftArm', [.85, -.35 + .5 * (1 - k), .1 - .5 * k], a * .75); R._aim('LeftForeArm', [.9, -.2, .5], a * .6); if (dr > .01) { const q = a * dr * .85; R._aim('RightUpLeg', [-.30, -.75, .55 + w1], q); R._aim('RightLeg', [-.12, -.85, -.55], q); R._aim('LeftUpLeg', [.28, -.95, -.05 - w1], q); R._aim('LeftLeg', [.06, -.55, -.85], q); R._aim('RightArm', [-.9, .30 + w2, -.15 + w1], q); R._aim('RightForeArm', [-.75, .55, .35 + w2], q); R._aim('LeftArm', [.9, .22 - w2, .05 - w1], q); R._aim('LeftForeArm', [.8, .45, .4 - w2], q); R._twist('Spine', .16 * q, 0, 0); } }
    // flight: upright on four jets when hovering, stretched into the wind like an arrow at speed
    const f = this.flyK, fast = surf ? 0 : clamp((sp - 3) / 12), bo = this.boK = damp(this.boK || 0, fly && P.boost ? 1 : 0, 5, dt); this.surfK = damp(this.surfK || 0, surf ? 1 : 0, 6, dt); if (f > .02 && this.surfK > .5) { // riding stone or a wave like a board
      const s = Math.sin(t * 2.1) * .05, q = f * this.surfK; R._aim('RightUpLeg', [-.45, -.86, .52 + s], q); R._aim('RightLeg', [-.10, -1, -.22], q); R._aim('LeftUpLeg', [.45, -.86, -.42 - s], q); R._aim('LeftLeg', [.12, -1, -.30], q); R._aim('RightArm', [-.9, -.28 + s, .5], q * .9); R._aim('RightForeArm', [-.5, .10, 1], q * .9); R._aim('LeftArm', [.9, -.15 - s, -.45], q * .9); R._aim('LeftForeArm', [.85, .25, .15], q * .9); }
    else if (f > .02) { const s = Math.sin(t * 2.3) * .06, s2 = Math.cos(t * 1.9) * .06, buf = Math.sin(t * 31) * .012 * fast; R._aim('RightUpLeg', [lerp(-.10, -.035, fast), -1, lerp(.62, .0, fast) + s + buf], f); R._aim('RightLeg', [-.02, -1, lerp(-.80, -.05, fast) + s2], f); R._aim('LeftUpLeg', [lerp(.12, .035, fast), -1, lerp(.06, -.05, fast) - s - buf], f); R._aim('LeftLeg', [.02, -1, lerp(-.22, -.10, fast) - s2], f);
      for (const S of [-1, 1]) { const n = S < 0 ? 'Right' : 'Left'; R._aim(n + 'Arm', [S * lerp(.95, lerp(.62, .34, bo), fast), lerp(-.62, -1, fast), lerp(-.10, -.42, fast) + s * S + buf], f); R._aim(n + 'ForeArm', [S * lerp(.62, lerp(.42, .22, bo), fast), -1, lerp(.18, -.30, fast)], f); R._aim(n + 'Hand', [S * .35, -1, lerp(.55, -.1, fast)], f * .8); R._aim(n + 'Foot', [0, -1, lerp(.45, .12, fast)], f * .9); } R._twist('Spine1', -.16 * f * fast, 0, 0); }
    const w = this.swimK; if (w > .02) { const go = clamp(Math.hypot(P.vel.x, P.vel.z) / 2), ph = t * lerp(2, 5.2, go), kk = Math.sin(t * lerp(4, 11, go)) * lerp(.35, .3, go); for (const S of [-1, 1]) { const n = S < 0 ? 'Right' : 'Left', q = ph + (S > 0 ? Math.PI : 0), k = S * kk; R._aim(n + 'Arm', mix3([S * .9, -.25 + Math.sin(ph) * .2, .45], [S * .3, Math.cos(q), Math.sin(q) + .1], go), w); R._aim(n + 'ForeArm', mix3([S * .8, -.1, .6 + Math.cos(ph) * .3], [S * .08, Math.cos(q - .5), Math.sin(q - .5) + .25], go), w); R._aim(n + 'UpLeg', [S * .12, -1, k + .08], w); R._aim(n + 'Leg', [S * .08, -1, k * .6 - .22], w); } }
    if (this.heldK > .02) { const k = this.heldK, j = n => Math.sin(t * 19 + n * 2.3) * .12 + Math.sin(t * 7 + n) * .2; R._twist('Spine', -.45 * k, j(1) * k, j(2) * .6 * k); R._twist('Head', -.45 * k, j(3) * k, 0); R._aim('RightArm', [-1, .35 + j(4), -.35 + j(5)], k); R._aim('RightForeArm', [-.35 + j(6), 1, .35], k); R._aim('LeftArm', [1, .25 + j(7), -.45 + j(8)], k); R._aim('LeftForeArm', [.75, .9 + j(9), .3], k); R._aim('RightUpLeg', [-.25, -1, .25 + j(10)], k); R._aim('RightLeg', [-.1, -.8, -.75], k); R._aim('LeftUpLeg', [.22, -1, -.20 + j(11)], k); R._aim('LeftLeg', [.1, -1, -.30], k); }
    this.acro.pose(R); const hs = Math.hypot(P.vel.x, P.vel.z), A = this.mv.a, mw = Math.max(0, ...this.mv.L.map(a => a.w)), still = P.grounded && !fly && !swim ? 1 - smooth(1.2, 3.6, hs) : 0, calm = this.heldK < .1 && !P.downed && !this.acro.a;
    this.stK = damp(this.stK, this.ready > 0 && still > .3 && calm ? 1 : 0, this.ready > 0 ? 7 : 3.5, dt); this.stT += dt; const far = this.g.camera.position.distanceToSquared(P.pos) > 8100 && !P.downed && !this.rig.fell; if (this.stK > .01 && !far) this.mv.put(move(STAND[this.el]), this.stT, this.stK * (1 - this.w.r * .0), this.stK * still, tw, 0); if (!far) this.mv.apply(this.limbP && A && this.limb.endsWith('Foot') && !fly ? 1 : still, A?.full && !A.c.hit ? 0 : tw);
    const own = 1 - mw, ak = this.acro.arms * (1 - this.heldK) * (1 - this.down) * own;
    // torso and head follow the aim
    const lv = 1 - Math.max(this.flyK, this.swimK) * .5, cast = clip || P.abil.hold || hold > 0; this.tw = damp(this.tw || 0, (cast ? tw : tw * .35) * ak * (1 - this.stK), 12, dt); const tp = cast && !fly && !swim ? pt * .55 : 0; this.tp = damp(this.tp || 0, tp, 12, dt); if (Math.abs(this.tw) + Math.abs(this.tp) > .01) { R._twist('Spine', -this.tp * .5, this.tw * .45 * lv, 0); R._twist('Spine2', -this.tp * .5, this.tw * .45 * lv, 0); }
    R._twist('Head', clamp(-pt * .5 - this.pitch * .55 + this.tp * .3, -1, .6), clamp(tw - this.tw * .9, -.8, .8) * .7 * own * (1 - this.stK), 0);
    { const b = Math.sin(t * 1.7 + this.stT) * .014 * (1 - this.flyK); R._twist('Spine1', -b, 0, 0); }
    // hands trace the first-person clip, so each ability has its own body language
    const q = this._q ||= new THREE.Quaternion(), S0 = this._s0 ||= V(), T0 = this._t0 ||= V(), E = this._e ||= V(), D = this._d ||= V(), Hd = this._h ||= V(), iq = this._iq ||= new THREE.Quaternion(), cq = this._cq ||= new THREE.Quaternion(), eu = this._eu ||= new THREE.Euler(0, 0, 0, 'YXZ'); R.root.getWorldQuaternion(iq).invert(); cq.setFromEuler(eu.set(pt * .85, P.yaw, 0)); B.Neck.getWorldPosition(Hd); Hd.y += .1;
    if (!this.len) { const wp = n => B[n].getWorldPosition(V()); this.len = [wp('RightArm').distanceTo(wp('RightForeArm')), wp('RightForeArm').distanceTo(wp('RightHand'))]; }
    for (const k of ['r', 'l']) {
      const s = H.side[k]; if (!s) continue; const moved = Math.abs(s.pos.x - (k === 'r' ? .25 : -.25)) + Math.abs(s.pos.y + .25) + Math.abs(s.pos.z + .44) > .05; this.w[k] = damp(this.w[k], clip && (moved || H.clip?.hold) ? 1 : hold * (1 - this.stK), 14, dt); const wt = this.w[k] * ak; if (wt < .02) continue;
      const n = k === 'r' ? 'Right' : 'Left', side = k === 'r' ? 1 : -1, [la, lb] = this.len; T0.set(s.pos.x * 1.2, s.pos.y * 1.45 + .08, (s.pos.z + .2) * 1.38 - H.kick * .0 - .04).applyQuaternion(cq).add(Hd); B[n + 'Arm'].getWorldPosition(S0); D.subVectors(T0, S0); let L = D.length(); const mx = (la + lb) * .985; if (L > mx) { D.multiplyScalar(mx / L); L = mx; T0.copy(S0).add(D); } if (L < .16) L = .16; D.divideScalar(D.length() || 1);
      const ca = clamp((la * la + L * L - lb * lb) / (2 * la * L), -1, 1), sa = Math.sqrt(1 - ca * ca); E.set(side * .75, -1, .25).applyQuaternion(cq); E.addScaledVector(D, -E.dot(D)).normalize(); E.multiplyScalar(la * sa).addScaledVector(D, la * ca); const u = this._u ||= V(); u.copy(E).applyQuaternion(iq); R._aim(n + 'Arm', [u.x, u.y, u.z], wt); u.copy(T0).sub(S0).sub(E).applyQuaternion(iq); R._aim(n + 'ForeArm', [u.x, u.y, u.z], wt);
      u.set(-Math.sin(s.rot.y) * .6, Math.sin(s.rot.x), -Math.cos(s.rot.x)).applyQuaternion(cq).applyQuaternion(iq); R._aim(n + 'Hand', [u.x, u.y, u.z], wt * .85);
    }
    const near = this.g.camera.position.distanceToSquared(P.pos); if (near < 700 && this.vis === 2) this._fingers(dt, H, clip || P.abil.hold, A); if (near < 1400) this._feet(dt, P, fly, swim, A);
  }
  /** Fists, blades and open palms. */
  _fingers(dt, H, cast, A) {
    const B = this.rig.bones, q = this._fq ||= new THREE.Quaternion(), q2 = this._fq2 ||= new THREE.Quaternion(), X = this._fx1 ||= V(0, 0, 1), Y = this._fy1 ||= V(0, 1, 0);
    for (const k of ['r', 'l']) {
      const n = k === 'r' ? 'Right' : 'Left', S = k === 'r' ? 1 : -1, o = H['_o' + k], c = this.fc?.[k] || ((this.fc ||= {})[k] = [.3, .34, .4, .46, .25, .1]), rec = A && !A.c.air ? PALM[A.hand] || PALM[HAND[this.el]] : null, on = rec || cast && o || this.stK > .3; this.fk[k] = damp(this.fk[k], on ? 1 : 0, 12, dt); const w = this.fk[k]; if (w < .02) continue; this.rig.fing = 2; const to = rec || (cast && o ? null : PALM[HAND[this.el]]); for (let i = 0; i < 6; i++) c[i] = damp(c[i], to ? to[i] : o[6 + i], 20, dt);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const b = B[n + 'Hand' + FN[i] + (j + 1)]; if (!b) continue; q.setFromAxisAngle(X, S * c[i] * CK[j]); if (!j) q.premultiply(q2.setFromAxisAngle(Y, S * c[5] * [.45, .1, -.2, -.5][i])); b.quaternion.slerp(q, w); } for (let j = 0; j < 3; j++) { const b = B[n + 'HandThumb' + (j + 1)]; if (b) b.quaternion.slerp(q.setFromAxisAngle(Y, -S * c[4] * [.35, .6, .8][j]), w); }
    }
  }
  /** Both feet find the ground under them, the hips sink to let them reach it, and a landing is taken by the knees. */
  _feet(dt, P, fly, swim, A) {
    const on = P.grounded && !fly && !swim && !P.downed && !A?.full && !this.acro.a?.air && !(this.acro.a?.hop) && this.acro.a?.low !== 1 && this.heldK < .1; this.ftK = damp(this.ftK ?? 0, on ? 1 : 0, on ? 12 : 20, dt); const w = this.ftK; if (w < .02) { this.pel = 0; return; }
    const R = this.rig, B = R.bones, L = this.g.level, base = R.root.position.y, O = this._O ||= { Right: { a: V(), q: new THREE.Quaternion() }, Left: { a: V(), q: new THREE.Quaternion() } }; let lo = 0;
    for (const n in O) { const o = O[n], f = B[n + 'Foot']; f.updateWorldMatrix(true, false); f.getWorldPosition(o.a); f.getWorldQuaternion(o.q); const h = L.ground(o.a.x, o.a.z, P.pos.y + .05, .45, .06).h, d = clamp(h - P.sy, -.42, .42); this.fo[n] = damp(this.fo[n], d, 16, dt); if (this.fo[n] < lo) lo = this.fo[n]; }
    this.pel = damp(this.pel, lo - clamp(P.land) * .34, 16, dt); const dy = this.pel * w; if (Math.abs(dy) < .004 && Math.abs(this.fo.Right) + Math.abs(this.fo.Left) < .012) return; B.Hips.position.y += dy * 100 / R.scale; B.Hips.updateWorldMatrix(false, false);
    const H = this._ih ||= V(), K = this._ik ||= V(), F = this._if ||= V(), T = this._it ||= V(), D = this._id ||= V(), E = this._ie ||= V(), N = this._in ||= V();
    for (const n in O) {
      const o = O[n], u = B[n + 'UpLeg'], l = B[n + 'Leg'], f = B[n + 'Foot']; u.updateWorldMatrix(false, false); l.updateWorldMatrix(false, false); f.updateWorldMatrix(false, false); u.getWorldPosition(H); l.getWorldPosition(K); f.getWorldPosition(F); T.copy(o.a); T.y += this.fo[n] * w; const a = H.distanceTo(K), b = K.distanceTo(F); D.subVectors(T, H); let d = D.length(); const mx = (a + b) * .998; if (d > mx) { D.multiplyScalar(mx / d); d = mx; T.copy(H).add(D); } D.divideScalar(d || 1);
      E.subVectors(K, H); E.addScaledVector(D, -E.dot(D)); if (E.lengthSq() < 1e-5) E.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); E.normalize(); const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1); N.copy(H).addScaledVector(D, a * c).addScaledVector(E, a * Math.sqrt(1 - c * c)); this._turn(u, K.sub(H), E.subVectors(N, H)); l.updateWorldMatrix(true, false); f.updateWorldMatrix(false, false); f.getWorldPosition(F); this._turn(l, F.sub(N), T.sub(N)); l.updateWorldMatrix(false, false);
      const q = this._tq ||= new THREE.Quaternion(), pq = this._tp ||= new THREE.Quaternion(), pl = 1 - smooth(.12, .28, o.a.y - base - .085); if (pl > .05 && this.g.level.terrain?.normal) { L.terrain.normal(o.a.x, o.a.z, D); if (D.y > .6 && Math.abs(L.terrain.height(o.a.x, o.a.z) - (P.sy + this.fo[n])) < .12) { q.setFromUnitVectors(E.set(0, 1, 0), D); q.slerp(pq.identity(), 1 - pl * w * .85); o.q.premultiply(q); } } l.getWorldQuaternion(pq); f.quaternion.copy(pq.invert()).multiply(o.q);
    }
  }
  /** Turn a bone so that a world direction it carries becomes another. */
  _turn(b, from, to) { const q = this._t1 ||= new THREE.Quaternion(), p = this._t2 ||= new THREE.Quaternion(), v = this._t3 ||= V(), u = this._t4 ||= V(); q.setFromUnitVectors(v.copy(from).normalize(), u.copy(to).normalize()); b.parent.getWorldQuaternion(p); b.quaternion.premultiply(p).premultiply(q).premultiply(p.invert()); }
  /** Fire flight: jets from both palms and both soles, a burning wake and light on everything below. */
  _jets(dt, P, fly, clip, sp) {
    if (!fly && !(this.jets && this.jets.some(j => j.k > .01 || j.g.visible))) return; this._mkJets(); const on = fly && this.vis === 2, F = this.g.fx, B = this.rig.bones, fast = clamp(sp / 16), bo = this.boK || 0, d = this._jd ||= V(), p = this._jp ||= V(), q = this._jq ||= V(), bend = this._jb ||= V(), vn = this._jv ||= V(); vn.copy(P.vel).multiplyScalar(-1 / Math.max(sp, .01)); const pv = this._pv ||= P.vel.clone(); bend.subVectors(pv, P.vel).multiplyScalar(.06); bend.clampLength(0, .5); pv.lerp(P.vel, 1 - Math.exp(-dt * 4));
    for (const j of this.jets) {
      const foot = j.id === 'R' || j.id === 'L', n = j.id === 'r' || j.id === 'R' ? 'Right' : 'Left'; if (foot) { B[n + 'Foot'].getWorldPosition(p); B[n + 'Leg'].getWorldPosition(q); d.subVectors(p, q).normalize(); p.addScaledVector(d, .06); } else { this.palm(j.id, p); B[n + 'ForeArm'].getWorldPosition(q); d.subVectors(p, q).normalize(); p.addScaledVector(d, .03); }
      d.addScaledVector(vn, .9 * fast); d.y -= .9 * (1 - fast); d.normalize(); const k = !on ? 0 : foot ? lerp(.62, 1, fast) : clip ? 0 : lerp(.5, .9, fast), L = (foot ? lerp(.95, 1.7, fast) : lerp(.7, 1.15, fast)) * (1 + bo * .85), fl = 1 + Math.sin(G.uTime.value * 41 + j.id.charCodeAt(0)) * .08; j.set(dt, p, d, k, L * fl, (foot ? .17 : .125) * (1 + bo * .28), bend);
      if (j.k > .1) { const N = (foot ? 58 : 34) * (.5 + fast * .8 + bo) * dt * F.k * (sp > 1 ? 1 : .6); for (let i = 0; i < N || Math.random() < N - i; i++) { if (i > 12) break; const u = Math.random() * dt, o = L * rand(.35, .9), sv = lerp(5, 9, fast); F.p.emit(p.x + d.x * o - P.vel.x * u + rand(-.05, .05), p.y + d.y * o - P.vel.y * u + rand(-.05, .05), p.z + d.z * o - P.vel.z * u + rand(-.05, .05), d.x * sv + P.vel.x * .25 + rand(-.6, .6), d.y * sv + P.vel.y * .25 + rand(-.5, .9), d.z * sv + P.vel.z * .25 + rand(-.6, .6), rand(.12, .34) + bo * .16, foot ? .19 : .125, (foot ? .15 : .10) * (1 + bo * .8), (Math.random() < .5 ? T.FLAME : T.FLAME2) + 900, PAL.fire.mid, PAL.fire.cool, -.4, 1.6, 1); } if (Math.random() < dt * 9 * F.k) F.p.emit(p.x, p.y, p.z, d.x * 7 + rand(-2, 2), d.y * 7 + rand(-1, 2), d.z * 7 + rand(-2, 2), rand(.5, 1.1), .02, .006, T.SPARK ?? T.GLOW, [7, 3, .7, 1], [3, .4, .05, 0], 1.5, 1.2, 1, .1); }
    }
    if (on) { const m = this.feet(); F.light(q.copy(m).addScaledVector(vn, .7 * fast).setY(m.y - .7 * (1 - fast)), PAL.fire.light, .9 + bo, 11, .35); }
  }
  /** Elemental matter around the hands, in the world rather than on the lens. */
  _fx(dt, P) {
    if (this.vis !== 2 || this.g.cine.active && !this.npc) return; const F = this.g.fx, p = F.p, el = this.el, cg = P.castGlow * (this.npc ? .6 : 1), can = P.avail?.[el] !== false, w = this._w ||= V(), ch = P.abil.charge || 0; if (!can || (P.flying && cg < .05)) return;
    for (const k of ['r', 'l']) {
      this.palm(k, w); if (el === 'storm') { if (Math.random() < dt * (5 + cg * 26) * F.k) { const a = rand(TAU), l = .16 + cg * .25; F.lightning(w, V(w.x + Math.cos(a) * l, w.y + rand(-l, l), w.z + Math.sin(a) * l), 0x8fb4ff, .008 + cg * .008, .08, { jag: .25, br: 1 }); } if (cg > .05) F.light(w, PAL.storm.light, cg * .9, 4, .6); continue; }
      const n = (el === 'fire' ? (this.npc ? 14 : 34) + cg * 90 : 5 + cg * 40) * dt * F.k; for (let i = 0; i < n || Math.random() < n - i; i++) { if (i > 10) break; const j = .045 + ch * .05, u = Math.random() * dt, x = w.x + rand(-j, j) - P.vel.x * u, y = w.y + rand(-j, j) - P.vel.y * u, z = w.z + rand(-j, j) - P.vel.z * u;
        if (el === 'fire') p.emit(x, y, z, P.vel.x * .92 + rand(-.1, .1), P.vel.y * .8 + rand(.4, 1.1), P.vel.z * .92 + rand(-.1, .1), rand(.18, .38), .05 + cg * .05 + ch * .06, .1 + cg * .09 + ch * .1, Math.random() < .5 ? T.FLAME : T.FLAME2, PAL.fire.mid, PAL.fire.cool, -.1, 1, 1);
        else if (el === 'water') p.emit(x, y, z, P.vel.x * .92 + rand(-.3, .3), rand(-.1, .5), P.vel.z * .92 + rand(-.3, .3), rand(.3, .6), .03 + ch * .03, .015, T.DROP, [.8, .95, 1.05, .9], [.6, .8, .95, .2], 3, 0, 0);
        else if (el === 'air') p.emit(x, y, z, P.vel.x * .92 + rand(-.8, .8), rand(-.2, .5), P.vel.z * .92 + rand(-.8, .8), rand(.25, .5), .06, .2, T.WISP, [.8, 1.15, 1.1, .5], [.6, .9, .9, 0], 0, 1.5, .8);
        else p.emit(x, y, z, P.vel.x * .92 + rand(-.3, .3), rand(-.3, .3), P.vel.z * .92 + rand(-.3, .3), rand(.5, .9), .03, .08, T.DUST, [.3, .25, .19, .3], [.35, .3, .23, 0], .1); }
      if (cg > .05 || el === 'fire' && !this.npc) F.light(w.addScaledVector(P.flat, .28), PAL[el].light, .025 + cg * .7, 3 + cg * 4, .3);
    }
  }
  _sim(dt, P) {
    const B = this.rig.bones, a = this._a ||= V(), b = this._b ||= V(), bk = this._bk ||= V(), qw = this._qw ||= new THREE.Quaternion(), p = this.cp, o = this.cq; B.LeftArm.getWorldPosition(a); B.RightArm.getWorldPosition(b); this.root.getWorldQuaternion(qw); bk.set(0, 0, -1).applyQuaternion(qw).applyAxisAngle(V(0, 1, 0), (this.tw || 0) * .8);
    const A = (i, out) => { const u = i / (GW - 1), s = u * 2 - 1; out.lerpVectors(a, b, .20 + u * .60).addScaledVector(bk, .075 + .02 * (1 - s * s)); out.y += .062 - .01 * s * s; return out; }, t = this._t ||= V(), dy = CAPE_L / (GH - 1);
    A(4, t); if (!this.capeInit || Math.hypot(t.x - p[12], t.y - p[13], t.z - p[14]) > 2) { this.capeInit = true; for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { A(i, t); const k = (j * GW + i) * 3; p[k] = o[k] = t.x + bk.x * j * .012; p[k + 1] = o[k + 1] = t.y - j * dy; p[k + 2] = o[k + 2] = t.z + bk.z * j * .012; } }
    const h = Math.min(dt, .04) / 2, tm = G.uTime.value, W = G.uWind.value, caps = this._caps ||= [['Hips', 'Neck', .185], ['LeftUpLeg', 'LeftFoot', .2], ['RightUpLeg', 'RightFoot', .2], ['LeftArm', 'RightArm', .13]].map(([x, y, r]) => ({ x, y, r, a: V(), b: V() })); for (const c of caps) { B[c.x].getWorldPosition(c.a); B[c.y].getWorldPosition(c.b); }
    if (dt > 0) { const mx = P.vel.x * dt * .92, my = (P.grounded ? 0 : P.vel.y) * dt * .96, mz = P.vel.z * dt * .92; for (let k = 0; k < p.length; k += 3) { p[k] += mx; o[k] += mx; p[k + 1] += my; o[k + 1] += my; p[k + 2] += mz; o[k + 2] += mz; } }
    if (dt > 0) for (let s = 0; s < 2; s++) {
      const dr = Math.exp(-h * 3), gu = .5 + .5 * Math.sin(tm * 1.3) * Math.sin(tm * .7 + 2); for (let j = 1; j < GH; j++) for (let i = 0; i < GW; i++) { const k = (j * GW + i) * 3, n = Math.sin(tm * 5 + j * .7 + i * .5) * .8 + Math.sin(tm * 8.3 - j * .9) * .4, x = p[k], y = p[k + 1], z = p[k + 2]; const ax = W.x * (1.1 + gu * 2) + bk.x * n - P.vel.x * .85, az = W.z * (1.1 + gu * 2) + bk.z * n - P.vel.z * .85, ay = -11 - P.vel.y * .35; p[k] = x + (x - o[k]) * dr + ax * h * h; p[k + 1] = y + (y - o[k + 1]) * dr + ay * h * h; p[k + 2] = z + (z - o[k + 2]) * dr + az * h * h; o[k] = x; o[k + 1] = y; o[k + 2] = z; }
      for (let i = 0; i < GW; i++) { A(i, t); const k = i * 3; p[k] = t.x; p[k + 1] = t.y; p[k + 2] = t.z; }
      const con = (u, v, L) => { u *= 3; v *= 3; const x = p[v] - p[u], y = p[v + 1] - p[u + 1], z = p[v + 2] - p[u + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-5, m = (d - L) / d, wu = u < GW * 3 ? 0 : .5, wv = v < GW * 3 ? 0 : wu ? .5 : 1; p[u] += x * m * wu; p[u + 1] += y * m * wu; p[u + 2] += z * m * wu; p[v] -= x * m * wv; p[v + 1] -= y * m * wv; p[v + 2] -= z * m * wv; };
      for (let it = 0; it < 5; it++) {
        for (let j = 1; j < GH; j++) { const wd = CAPE_W * (.62 + .75 * j / (GH - 1)) / (GW - 1); for (let i = 0; i < GW; i++) { const k = j * GW + i; con(k - GW, k, dy); if (i) con(k - 1, k, wd); if (j > 1) con(k - 2 * GW, k, dy * 2); } }
        if (it % 2 === 0) for (const c of caps) { const ex = c.b.x - c.a.x, ey = c.b.y - c.a.y, ez = c.b.z - c.a.z, ee = ex * ex + ey * ey + ez * ez || 1; for (let k = GW * 3; k < p.length; k += 3) { const qx = p[k] - c.a.x, qy = p[k + 1] - c.a.y, qz = p[k + 2] - c.a.z, u = clamp((qx * ex + qy * ey + qz * ez) / ee), dx = qx - ex * u, dY = qy - ey * u, dz = qz - ez * u, d2 = dx * dx + dY * dY + dz * dz; if (d2 < c.r * c.r) { const d = Math.sqrt(d2) || 1e-4, m = (c.r - d) / d; p[k] += dx * m; p[k + 1] += dY * m; p[k + 2] += dz * m; } } }
      }
      { B.Spine1.getWorldPosition(t); const n = P.flying || P.swim ? GH : 8; for (let j = 1; j < n; j++) for (let i = 0; i < GW; i++) { const k = (j * GW + i) * 3, d = (p[k] - t.x) * bk.x + (p[k + 1] - t.y) * bk.y + (p[k + 2] - t.z) * bk.z, m = .13 - d; if (m > 0) { p[k] += bk.x * m; p[k + 1] += bk.y * m; p[k + 2] += bk.z * m; } } }
      { const y = Math.max(p[1], p[13]) + (P.flying ? .5 : .02); for (let k = GW * 3 + 1; k < p.length; k += 3) if (p[k] > y) p[k] = y; }
      if (P.grounded) { const y = P.pos.y + .04; for (let k = GW * 3 + 1; k < p.length; k += 3) if (p[k] < y) p[k] = y; }
    }
    const g = this.cape.geometry; g.attributes.position.array.set(p); g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  }
}
