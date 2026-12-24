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
import { V, clamp, damp, lerp, rand, angDiff, TAU } from '../core/util.js';

const GW = 9, GH = 13, CAPE_W = .40, CAPE_L = 1.18;
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

export class Hero {
  constructor(game, o = {}) {
    this.g = game; this.npc = !!o.npc; this.acro = new Acro(); this.rig = new Humanoid({ person: o.person || HERO, stone: 1, glow: 0xff7a2a, glowK: 0, eye: o.eye ?? 0xffa050, rim: .5, scale: o.scale });
    this.vel = V(); this.st = { freeze: 0, burn: 0 }; this.stag = 0; this.state = 'idle'; this.dead = false; this.lean = 0; this.look = 0; this.back = false; this.fast = 2.1;
    this.yaw = 0; this.pitch = 0; this.w = { r: 0, l: 0 }; this.airK = 0; this.flyK = 0; this.swimK = 0; this.ready = 0; this.rollK = 0; this.vis = -1; this.root = this.rig.root; this.root.rotation.order = 'YXZ'; game.scene.add(this.root); this.jets = null; this.ride = new Ride(game, this); this.down = 0; this.heldK = 0; this._cape(); this.setElement('fire'); this.len = null;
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
  palm(k, out = V()) { const B = this.rig.bones, n = k === 'r' ? 'Right' : 'Left'; B[n + 'Hand'].getWorldPosition(out); const m = B[n + 'HandMiddle1']; if (m) out.lerp(m.getWorldPosition(this._pm ||= V()), .9); return out; }
  /** Midpoint of the soles, where flight flames start. */
  feet() { const B = this.rig.bones, o = this._ft ||= V(); return B.LeftFoot.getWorldPosition(o).lerp(B.RightFoot.getWorldPosition(this._f2 ||= V()), .5); }
  update(dt, P) {
    const g = this.g, R = this.rig, H = P.hands || g.hands, vis = this.npc ? (P.hidden ? 0 : 2) : P.third > .02 ? (P.camD > .8 && (!g.cine.active || g.camera.position.distanceTo(P.eye) > 1.3) ? 2 : g.cine.active ? 0 : 1) : g.cine.active || P.dead ? 0 : 1; this.show(vis); if (!vis) { this.capeInit = false; this.jets?.forEach(j => { j.k = 0; j.g.visible = false; }); this.ride.off(); return; }
    const holding = !!P.abil.hold; this.acro.update(dt, holding);
    const aimY = P.yaw + Math.PI, hs = Math.hypot(P.vel.x, P.vel.z), fly = P.flying, swim = P.swim && !fly, air = !P.grounded && !fly && !swim, clip = H.clip && H.name !== 'fly', surf = fly && (this.el === 'earth' || this.el === 'water'), far = this.npc && P.pos.distanceToSquared(g.camera.position) > 2600;
    this.flyK = damp(this.flyK, fly ? 1 : 0, 7, dt); this.swimK = damp(this.swimK, swim ? 1 : 0, 6, dt); this.airK = damp(this.airK, air ? 1 : 0, air ? 9 : 14, dt); if (clip || P.abil.hold) this.ready = 1.6; else this.ready -= dt;
    // facing: run where you move, square up to the aim while fighting
    const fight = this.ready > 0 || P.third < .02 || this.npc && P.engaged, my = Math.atan2(P.vel.x, P.vel.z), off = angDiff(aimY, my); let want = fight || hs < .6 ? (hs < .6 && !fight && P.third > .02 && Math.abs(angDiff(this.yaw, aimY)) < .9 ? this.yaw : aimY) : my; this.back = false;
    if (fight && hs > .8 && !fly && !swim) { if (Math.abs(off) < 1.9) want = aimY + clamp(off, -1.05, 1.05); else { want = my + Math.PI; this.back = true; } } if ((fly || swim) && hs > 2) want = holding || clip && fly ? aimY : my; if (P.dead || P.downed || P.heldBy) want = this.yaw; this.yaw += angDiff(this.yaw, want) * (1 - Math.exp(-dt * 11)); const tw = clamp(angDiff(this.yaw, aimY), -1.25, 1.25);
    // whole-body pitch for flight and swimming
    const sp = P.vel.length(), upA = sp > .5 ? Math.acos(clamp(P.vel.y / sp, -1, 1)) : 0, tp = surf ? clamp(sp / 26) * (this.el === 'water' ? .42 : .16) : fly && holding ? .28 : fly ? lerp(.10, clamp(upA, .15, 2.5) * .88, clamp((sp - 2) / 13)) : swim ? lerp(.2, 1.32, clamp(hs / 2.4)) : 0; this.pitch = damp(this.pitch, tp, 5, dt); this.rollK = damp(this.rollK, fly ? clamp(angDiff(this.yaw, my) * 1.2 - P.lookX * .012, -.7, .7) : 0, 4, dt);
    const r = this.root, C = this._c ||= V(), C2 = this._c2 ||= V(); r.rotation.set(this.pitch, this.yaw, this.rollK * this.flyK); this.down = damp(this.down, P.downed && !P.dead ? 1 : 0, P.downed ? 9 : 6, dt); r.rotation.x -= this.down * 1.42; if (this.down > .3 || P.dead) this.acro.a = null; const drop = this.acro.root(r) - this.down * .80 * (P.grounded ? 1 : .2); this.heldK = damp(this.heldK, P.heldBy ? 1 : 0, 9, dt); if (this.heldK > .02) { const q = this.heldK, tm = G.uTime.value; r.rotation.x += (-.42 + Math.sin(tm * 5.1) * .12) * q; r.rotation.z += Math.sin(tm * 3.7) * .22 * q; }
    C.set(0, .98, 0); C2.copy(C).applyEuler(r.rotation); r.position.set(P.pos.x, P.grounded ? P.sy : P.pos.y, P.pos.z).add(C).sub(C2); { const f = this.acro.fwd; if (f) { r.position.x += Math.sin(this.yaw) * f; r.position.z += Math.cos(this.yaw) * f; } } r.position.y += drop + (P.grounded ? Math.abs(Math.sin(this.acro.a?.low ? this.acro.u * Math.PI : 0)) * .1 : 0) + (P.lift || 0); if (swim) r.position.y += .12;
    this.vel.set(0, 0, 0); if (P.grounded) this.vel.copy(P.vel); if (this.vel.lengthSq() < .05) this.vel.set(0, 0, 0); this.dead = P.dead; this.stag = P.hurtT < .3 && !P.dead ? .3 - P.hurtT : 0; this.lean = (P.grounded && !fight ? clamp((hs - 5) / 9) * .28 : 0) + P.land * .5; if (P.dashT > 0) this.lean = .5;
    if (P.st) this.st = P.st; const ice = this.st.freeze > 0; R.update(dt, this); if (!P.dead && !ice) this._pose(dt, P, H, tw, fly, swim, clip, sp, surf);
    R.model.updateWorldMatrix(true, true); this._jets(dt, P, fly && this.el === 'fire', clip, sp); this.ride.update(dt, P, fly && this.el !== 'fire', sp); if (!far) this._fx(dt, P); this.cape.visible = !far; if (!far) this._sim(dt, P); else this.capeInit = false;
    if (R.stone) { const a = H.armor; R.stone.visible = a > .02 && vis === 2; if (R.stone.visible) R.stone.material.userData.u.uDis.value = 1 - a; }
    R.body.userData.u.uGlowK.value = P.castGlow * 1.6; this.uK.value = P.castGlow; this.wasV = vis === 2;
  }
  _pose(dt, P, H, tw, fly, swim, clip, sp, surf) {
    const R = this.rig, t = G.uTime.value, B = R.bones, pt = P.pitch, a = this.airK * (1 - this.flyK) * (1 - this.swimK), up = clamp(P.vel.y / 8, -1, 1), hold = this.ready > 0 && !fly && !swim ? .55 * clamp(this.ready * 2) : 0;
    R.root.updateWorldMatrix(true, false); R.model.updateWorldMatrix(false, true);
    if (a > .02) { const k = (up + 1) / 2; R._aim('RightUpLeg', mix3([-.12, -1, .25], [-.1, -.45, .85], k), a * .9); R._aim('RightLeg', mix3([-.05, -1, -.2], [-.05, -1, -.3], k), a * .9); R._aim('LeftUpLeg', mix3([.16, -1, .45], [.1, -1, -.15], k), a * .9); R._aim('LeftLeg', mix3([.08, -1, -.35], [.06, -.75, -.75], k), a * .9); R._aim('RightArm', [-.85, -.35 + .5 * (1 - k), .1 - .5 * k], a * .75); R._aim('RightForeArm', [-.9, -.2, .5], a * .6); R._aim('LeftArm', [.85, -.35 + .5 * (1 - k), .1 - .5 * k], a * .75); R._aim('LeftForeArm', [.9, -.2, .5], a * .6); }
    // flight: upright on four jets when hovering, stretched into the wind like an arrow at speed
    const f = this.flyK, fast = surf ? 0 : clamp((sp - 3) / 12), bo = this.boK = damp(this.boK || 0, fly && P.boost ? 1 : 0, 5, dt); this.surfK = damp(this.surfK || 0, surf ? 1 : 0, 6, dt); if (f > .02 && this.surfK > .5) { // riding stone or a wave like a board
      const s = Math.sin(t * 2.1) * .05, q = f * this.surfK; R._aim('RightUpLeg', [-.45, -.86, .52 + s], q); R._aim('RightLeg', [-.10, -1, -.22], q); R._aim('LeftUpLeg', [.45, -.86, -.42 - s], q); R._aim('LeftLeg', [.12, -1, -.30], q); R._aim('RightArm', [-.9, -.28 + s, .5], q * .9); R._aim('RightForeArm', [-.5, .10, 1], q * .9); R._aim('LeftArm', [.9, -.15 - s, -.45], q * .9); R._aim('LeftForeArm', [.85, .25, .15], q * .9); }
    else if (f > .02) { const s = Math.sin(t * 2.3) * .06, s2 = Math.cos(t * 1.9) * .06, buf = Math.sin(t * 31) * .012 * fast; R._aim('RightUpLeg', [lerp(-.10, -.035, fast), -1, lerp(.62, .0, fast) + s + buf], f); R._aim('RightLeg', [-.02, -1, lerp(-.80, -.05, fast) + s2], f); R._aim('LeftUpLeg', [lerp(.12, .035, fast), -1, lerp(.06, -.05, fast) - s - buf], f); R._aim('LeftLeg', [.02, -1, lerp(-.22, -.10, fast) - s2], f);
      for (const S of [-1, 1]) { const n = S < 0 ? 'Right' : 'Left'; R._aim(n + 'Arm', [S * lerp(.95, lerp(.62, .34, bo), fast), lerp(-.62, -1, fast), lerp(-.10, -.42, fast) + s * S + buf], f); R._aim(n + 'ForeArm', [S * lerp(.62, lerp(.42, .22, bo), fast), -1, lerp(.18, -.30, fast)], f); R._aim(n + 'Hand', [S * .35, -1, lerp(.55, -.1, fast)], f * .8); R._aim(n + 'Foot', [0, -1, lerp(.45, .12, fast)], f * .9); } R._twist('Spine1', -.16 * f * fast, 0, 0); }
    const w = this.swimK; if (w > .02) { const go = clamp(Math.hypot(P.vel.x, P.vel.z) / 2), ph = t * lerp(2, 5.2, go), kk = Math.sin(t * lerp(4, 11, go)) * lerp(.35, .3, go); for (const S of [-1, 1]) { const n = S < 0 ? 'Right' : 'Left', q = ph + (S > 0 ? Math.PI : 0), k = S * kk; R._aim(n + 'Arm', mix3([S * .9, -.25 + Math.sin(ph) * .2, .45], [S * .3, Math.cos(q), Math.sin(q) + .1], go), w); R._aim(n + 'ForeArm', mix3([S * .8, -.1, .6 + Math.cos(ph) * .3], [S * .08, Math.cos(q - .5), Math.sin(q - .5) + .25], go), w); R._aim(n + 'UpLeg', [S * .12, -1, k + .08], w); R._aim(n + 'Leg', [S * .08, -1, k * .6 - .22], w); } }
    if (this.heldK > .02) { const k = this.heldK, j = n => Math.sin(t * 19 + n * 2.3) * .12 + Math.sin(t * 7 + n) * .2; R._twist('Spine', -.45 * k, j(1) * k, j(2) * .6 * k); R._twist('Head', -.45 * k, j(3) * k, 0); R._aim('RightArm', [-1, .35 + j(4), -.35 + j(5)], k); R._aim('RightForeArm', [-.35 + j(6), 1, .35], k); R._aim('LeftArm', [1, .25 + j(7), -.45 + j(8)], k); R._aim('LeftForeArm', [.75, .9 + j(9), .3], k); R._aim('RightUpLeg', [-.25, -1, .25 + j(10)], k); R._aim('RightLeg', [-.1, -.8, -.75], k); R._aim('LeftUpLeg', [.22, -1, -.20 + j(11)], k); R._aim('LeftLeg', [.1, -1, -.30], k); }
    this.acro.pose(R); const ak = this.acro.arms * (1 - this.heldK) * (1 - this.down);
    // torso and head follow the aim
    const lv = 1 - Math.max(this.flyK, this.swimK) * .5, cast = clip || P.abil.hold || hold > 0; this.tw = damp(this.tw || 0, (cast ? tw : tw * .35) * ak, 12, dt); const tp = cast && !fly && !swim ? pt * .55 : 0; this.tp = damp(this.tp || 0, tp, 12, dt); if (Math.abs(this.tw) + Math.abs(this.tp) > .01) { R._twist('Spine', -this.tp * .5, this.tw * .45 * lv, 0); R._twist('Spine2', -this.tp * .5, this.tw * .45 * lv, 0); }
    R._twist('Head', clamp(-pt * .5 - this.pitch * .55 + this.tp * .3, -1, .6), clamp(tw - this.tw * .9, -.8, .8) * .7, 0);
    // hands trace the first-person clip, so each ability has its own body language
    const q = this._q ||= new THREE.Quaternion(), S0 = this._s0 ||= V(), T0 = this._t0 ||= V(), E = this._e ||= V(), D = this._d ||= V(), Hd = this._h ||= V(), iq = this._iq ||= new THREE.Quaternion(), cq = this._cq ||= new THREE.Quaternion(), eu = this._eu ||= new THREE.Euler(0, 0, 0, 'YXZ'); R.root.getWorldQuaternion(iq).invert(); cq.setFromEuler(eu.set(pt * .85, P.yaw, 0)); B.Neck.getWorldPosition(Hd); Hd.y += .1;
    if (!this.len) { const wp = n => B[n].getWorldPosition(V()); this.len = [wp('RightArm').distanceTo(wp('RightForeArm')), wp('RightForeArm').distanceTo(wp('RightHand'))]; }
    for (const k of ['r', 'l']) {
      const s = H.side[k]; if (!s) continue; const moved = Math.abs(s.pos.x - (k === 'r' ? .25 : -.25)) + Math.abs(s.pos.y + .25) + Math.abs(s.pos.z + .44) > .05; this.w[k] = damp(this.w[k], clip && (moved || H.clip?.hold) ? 1 : hold, 14, dt); const wt = this.w[k] * ak; if (wt < .02) continue;
      const n = k === 'r' ? 'Right' : 'Left', side = k === 'r' ? 1 : -1, [la, lb] = this.len; T0.set(s.pos.x * 1.2, s.pos.y * 1.45 + .08, (s.pos.z + .2) * 1.38 - H.kick * .0 - .04).applyQuaternion(cq).add(Hd); B[n + 'Arm'].getWorldPosition(S0); D.subVectors(T0, S0); let L = D.length(); const mx = (la + lb) * .985; if (L > mx) { D.multiplyScalar(mx / L); L = mx; T0.copy(S0).add(D); } if (L < .16) L = .16; D.divideScalar(D.length() || 1);
      const ca = clamp((la * la + L * L - lb * lb) / (2 * la * L), -1, 1), sa = Math.sqrt(1 - ca * ca); E.set(side * .75, -1, .25).applyQuaternion(cq); E.addScaledVector(D, -E.dot(D)).normalize(); E.multiplyScalar(la * sa).addScaledVector(D, la * ca); const u = this._u ||= V(); u.copy(E).applyQuaternion(iq); R._aim(n + 'Arm', [u.x, u.y, u.z], wt); u.copy(T0).sub(S0).sub(E).applyQuaternion(iq); R._aim(n + 'ForeArm', [u.x, u.y, u.z], wt);
      u.set(-Math.sin(s.rot.y) * .6, Math.sin(s.rot.x), -Math.cos(s.rot.x)).applyQuaternion(cq).applyQuaternion(iq); R._aim(n + 'Hand', [u.x, u.y, u.z], wt * .85);
    }
  }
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
