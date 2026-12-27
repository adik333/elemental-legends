// First-person arms: rigged hands, forearms, element-specific dressing and a pose/keyframe animator.
import { Jet } from '../fx/jet.js';
import { bakeGiant } from '../fx/hand.js';
import { CLOTH } from '../enemies/person.js';
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/addons/GLTFLoader.js';
import { model } from '../../assets/models.js';
import { triMat } from '../world/textures.js';
import { limbGeo, blockGeo, rockGeo, merge, clean, xf } from '../world/geo.js';
import { damp, lerp, clamp, ease, rand, V, TAU, HUE } from '../core/util.js';
import { G, NOISE } from '../core/shaderlib.js';
import { PAL, T } from '../fx/fx.js';

const F = ['index', 'middle', 'ring', 'pinky'];
// curl per finger [index, middle, ring, pinky], thumb, spread
const POSE = {
  rest: { c: [.28, .36, .44, .52], t: .25, s: .1 }, open: { c: [.02, 0, .02, .05], t: .02, s: .45 }, fist: { c: [1.18, 1.22, 1.22, 1.2], t: .95, s: 0 }, claw: { c: [.62, .6, .62, .66], t: .45, s: .5 }, cup: { c: [.42, .46, .5, .55], t: .3, s: .25 }, blade: { c: [.03, .03, .05, .08], t: .55, s: -.05 }, point: { c: [.02, .9, 1.05, 1.1], t: .7, s: .05 }, grip: { c: [.8, .85, .9, .95], t: .7, s: .1 },
};
// Keyframes: t, then right [x,y,z, rx,ry,rz, pose] and optional left. Missing side holds idle.
// Space: camera local, metres. Rotations add to the neutral forward-pointing, palm-down hand.
const K = (t, r, l) => ({ t, r, l });
const R0 = [.25, -.25, -.44, .22, .12, .28, 'rest'], L0 = [-.25, -.25, -.44, .22, -.12, -.28, 'rest'];
export const CLIPS = {
  idle: [K(0, R0, L0)],
  // fire
  fireballCharge: { hold: true, keys: [K(0, R0, L0), K(.16, [.16, -.13, -.40, 1.15, -.1, .5, 'claw'], [-.18, -.2, -.42, 1.1, .3, -.6, 'cup'])] },
  fireball: [K(0, [.15, -.11, -.34, 1.2, -.1, .4, 'claw'], [-.2, -.24, -.40, .5, 0, -.3, 'rest']), K(.07, [.07, -.10, -.66, .95, .02, .1, 'open'], [-.24, -.27, -.36, .3, 0, -.3, 'fist']), K(.2, [.09, -.12, -.62, .8, .02, .1, 'open'], L0), K(.42, R0, L0)],
  beam: { hold: true, keys: [K(0, R0, L0), K(.13, [.105, -.135, -.58, 1.2, -.05, .75, 'open'], [-.105, -.135, -.58, 1.2, .05, -.75, 'open'])] },
  flameWave: [K(0, R0, L0), K(.13, [.42, -.1, -.3, .5, -.7, -.7, 'claw'], [-.3, -.2, -.4, .4, 0, -.2, 'fist']), K(.27, [-.12, -.08, -.6, .5, .8, .9, 'open'], [-.32, -.24, -.38, .3, 0, -.2, 'fist']), K(.4, [-.18, -.1, -.52, .4, 1, 1, 'open'], L0), K(.66, R0, L0)],
  fireBlast: [K(0, R0, L0), K(.18, [.12, -.17, -.3, .7, .5, .6, 'fist'], [-.12, -.17, -.3, .7, -.5, -.6, 'fist']), K(.3, [.42, -.04, -.44, 1, -.5, -.4, 'open'], [-.42, -.04, -.44, 1, .5, .4, 'open']), K(.55, [.4, -.08, -.42, .8, -.4, -.3, 'open'], [-.4, -.08, -.42, .8, .4, .3, 'open']), K(.85, R0, L0)],
  meteor: [K(0, R0, L0), K(.35, [.26, .16, -.42, 1.5, .1, .2, 'claw'], [-.26, .16, -.42, 1.5, -.1, -.2, 'claw']), K(.75, [.2, .2, -.4, 1.7, .1, .2, 'grip'], [-.2, .2, -.4, 1.7, -.1, -.2, 'grip']), K(.92, [.18, -.28, -.55, -.1, 0, .1, 'fist'], [-.18, -.28, -.55, -.1, 0, -.1, 'fist']), K(1.35, R0, L0)],
  // earth
  rockCharge: { hold: true, keys: [K(0, R0, L0), K(.14, [.22, -.36, -.42, -.35, 0, 2.6, 'claw'], [-.24, -.3, -.4, .2, 0, -.3, 'rest']), K(.34, [.21, -.13, -.44, .35, -.1, 2.75, 'claw'], [-.22, -.26, -.42, .5, .2, -.8, 'cup'])] },
  rock: [K(0, [.24, -.1, -.3, .7, -.1, 2.2, 'claw'], L0), K(.09, [.09, -.12, -.66, .9, .05, .2, 'open'], [-.26, -.28, -.36, .3, 0, -.2, 'fist']), K(.24, [.1, -.16, -.62, .6, .05, .1, 'open'], L0), K(.5, R0, L0)],
  wall: [K(0, R0, L0), K(.14, [.2, -.38, -.4, -.5, 0, .1, 'fist'], [-.2, -.38, -.4, -.5, 0, -.1, 'fist']), K(.32, [.2, .02, -.5, .9, 0, 2.9, 'claw'], [-.2, .02, -.5, .9, 0, -2.9, 'claw']), K(.6, [.21, -.02, -.5, .8, 0, 2.8, 'claw'], [-.21, -.02, -.5, .8, 0, -2.8, 'claw']), K(.92, R0, L0)],
  spikes: [K(0, R0, L0), K(.16, [.24, .08, -.36, 1.3, 0, .1, 'fist'], [-.26, -.24, -.4, .3, 0, -.2, 'open']), K(.28, [.14, -.34, -.52, -.5, 0, .1, 'fist'], [-.26, -.24, -.4, .3, 0, -.2, 'open']), K(.44, [.15, -.05, -.54, .8, 0, 1.4, 'claw'], L0), K(.8, R0, L0)],
  armor: [K(0, R0, L0), K(.2, [.16, -.12, -.36, 1.5, .8, .6, 'fist'], [-.16, -.12, -.36, 1.5, -.8, -.6, 'fist']), K(.75, [.13, -.1, -.38, 1.6, .9, .7, 'fist'], [-.13, -.1, -.38, 1.6, -.9, -.7, 'fist']), K(1.05, R0, L0)],
  quake: [K(0, R0, L0), K(.28, [.14, .14, -.36, 1.6, .3, .2, 'fist'], [-.14, .14, -.36, 1.6, -.3, -.2, 'fist']), K(.42, [.12, -.4, -.5, -.7, .1, .1, 'fist'], [-.12, -.4, -.5, -.7, -.1, -.1, 'fist']), K(.8, [.13, -.38, -.5, -.6, .1, .1, 'fist'], [-.13, -.38, -.5, -.6, -.1, -.1, 'fist']), K(1.15, R0, L0)],
  // water
  waterCharge: { hold: true, keys: [K(0, R0, L0), K(.18, [.15, -.16, -.45, .5, .5, 1.5, 'cup'], [-.15, -.16, -.45, .5, -.5, -1.5, 'cup'])] },
  water: [K(0, [.14, -.15, -.38, .6, .4, 1.4, 'cup'], [-.14, -.15, -.38, .6, -.4, -1.4, 'cup']), K(.09, [.09, -.13, -.66, 1, .1, .9, 'open'], [-.09, -.13, -.66, 1, -.1, -.9, 'open']), K(.26, [.1, -.15, -.6, .8, .1, .8, 'open'], [-.1, -.15, -.6, .8, -.1, -.8, 'open']), K(.52, R0, L0)],
  shield: { hold: true, keys: [K(0, R0, L0), K(.2, [.27, -.1, -.5, 1.1, -.3, .1, 'open'], [-.27, -.1, -.5, 1.1, .3, -.1, 'open'])] },
  whip: [K(0, R0, L0), K(.16, [.38, .1, -.28, 1.1, -.5, .2, 'grip'], [-.26, -.2, -.42, .4, 0, -.4, 'cup']), K(.32, [-.14, -.12, -.6, .3, .7, .6, 'blade'], [-.3, -.2, -.4, .4, 0, -.4, 'cup']), K(.46, [-.2, -.2, -.5, .1, .9, .8, 'blade'], L0), K(.6, [.34, -.1, -.56, .5, -.7, -.5, 'blade'], L0), K(.95, R0, L0)],
  freeze: [K(0, R0, L0), K(.22, [.1, -.14, -.4, .9, .5, 1.3, 'cup'], [-.1, -.14, -.4, .9, -.5, -1.3, 'cup']), K(.38, [.2, -.2, -.6, .4, -.1, .1, 'open'], [-.2, -.2, -.6, .4, .1, -.1, 'open']), K(.75, [.23, -.2, -.58, .35, -.1, .1, 'open'], [-.23, -.2, -.58, .35, .1, -.1, 'open']), K(1.05, R0, L0)],
  wave: [K(0, R0, L0), K(.36, [.3, -.36, -.34, -.3, -.2, 2.5, 'cup'], [-.3, -.36, -.34, -.3, .2, -2.5, 'cup']), K(.62, [.24, .1, -.42, 1.2, 0, 2.7, 'cup'], [-.24, .1, -.42, 1.2, 0, -2.7, 'cup']), K(.8, [.15, -.08, -.68, .9, 0, .1, 'open'], [-.15, -.08, -.68, .9, 0, -.1, 'open']), K(1.3, R0, L0)],
  // air
  gust: [K(0, R0, L0), K(.1, [.22, -.14, -.28, 1.1, 0, .2, 'cup'], [-.22, -.14, -.28, 1.1, 0, -.2, 'cup']), K(.19, [.16, -.12, -.66, 1.15, .1, .05, 'open'], [-.16, -.12, -.66, 1.15, -.1, -.05, 'open']), K(.36, [.18, -.15, -.6, .9, .1, .1, 'open'], [-.18, -.15, -.6, .9, -.1, -.1, 'open']), K(.62, R0, L0)],
  blade: [K(0, R0, L0), K(.09, [-.12, .02, -.36, .5, .9, 1.4, 'blade'], L0), K(.2, [.36, -.12, -.56, .2, -.7, -.2, 'blade'], L0), K(.44, R0, L0)],
  blade2: [K(0, R0, L0), K(.09, R0, [.12, .02, -.36, .5, -.9, -1.4, 'blade']), K(.2, R0, [-.36, -.12, -.56, .2, .7, .2, 'blade']), K(.44, R0, L0)],
  tornado: [K(0, R0, L0), K(.18, [.24, -.05, -.4, .7, .5, 1.9, 'claw'], [-.1, -.28, -.42, .3, -.5, -2.4, 'claw']), K(.38, [-.08, -.05, -.46, .7, .9, 2.2, 'claw'], [.1, -.28, -.42, .3, -.9, -2.4, 'claw']), K(.58, [.12, -.08, -.66, .9, 0, .2, 'open'], [-.16, -.1, -.62, .9, 0, -.2, 'open']), K(1, R0, L0)],
  dash: [K(0, R0, L0), K(.07, [.42, -.3, -.2, -.2, -.5, -.2, 'open'], [-.42, -.3, -.2, -.2, .5, .2, 'open']), K(.26, [.4, -.28, -.24, -.1, -.4, -.2, 'open'], [-.4, -.28, -.24, -.1, .4, .2, 'open']), K(.5, R0, L0)],
  tempest: [K(0, R0, L0), K(.4, [.3, .16, -.4, 1.4, -.3, 2.6, 'open'], [-.3, .16, -.4, 1.4, .3, -2.6, 'open']), K(1.1, [.34, .2, -.42, 1.5, -.3, 2.7, 'claw'], [-.34, .2, -.42, 1.5, .3, -2.7, 'claw']), K(1.28, [.2, -.3, -.55, -.1, 0, .2, 'fist'], [-.2, -.3, -.55, -.1, 0, -.2, 'fist']), K(1.7, R0, L0)],
  fly: { hold: true, keys: [K(0, R0, L0), K(.3, [.285, -.135, -.47, .10, -.35, .35, 'open'], [-.285, -.135, -.47, .10, .35, -.35, 'open'])] },
  heal: [K(0, R0, L0), K(.25, [.12, -.12, -.36, 1, .6, 1.2, 'cup'], [-.12, -.12, -.36, 1, -.6, -1.2, 'cup']), K(.8, [.1, -.08, -.34, 1.2, .6, 1.2, 'open'], [-.1, -.08, -.34, 1.2, -.6, -1.2, 'open']), K(1.1, R0, L0)],
  // high arts
  lightningCharge: { hold: true, keys: [K(0, R0, L0), K(.18, [.30, .05, -.40, .9, -.3, .4, 'point'], [-.22, -.24, -.42, .6, .3, -.5, 'point']), K(.42, [.05, .10, -.44, 1.2, .3, .8, 'point'], [-.30, -.10, -.40, .7, -.2, -.6, 'point']), K(.66, [-.05, -.14, -.46, .7, .5, 1.1, 'point'], [-.06, .06, -.44, 1.2, -.3, -.8, 'point']), K(.9, [.16, -.16, -.34, .9, .1, .4, 'point'], [.02, -.12, -.52, .6, -.4, -.6, 'point'])] },
  lightning: [K(0, [.18, -.14, -.30, .9, .1, .4, 'point'], [.02, -.12, -.5, .6, -.4, -.6, 'point']), K(.07, [.05, -.07, -.74, .55, .02, .1, 'point'], [-.34, -.16, -.22, .5, 0, -.3, 'fist']), K(.36, [.06, -.08, -.70, .5, .02, .1, 'point'], [-.34, -.18, -.24, .5, 0, -.3, 'fist']), K(.7, R0, L0)],
  boltCharge: { hold: true, keys: [K(0, R0, L0), K(.15, [.22, -.08, -.34, .9, -.1, .5, 'point'], [-.10, -.17, -.50, .7, .2, -.7, 'open'])] },
  bolt: [K(0, [.2, -.1, -.32, .9, 0, .4, 'point'], L0), K(.05, [.07, -.09, -.72, .6, .02, .1, 'point'], [-.28, -.22, -.32, .4, 0, -.3, 'fist']), K(.2, [.09, -.11, -.66, .55, .02, .1, 'point'], L0), K(.42, R0, L0)],
  bolt2: [K(0, R0, [-.2, -.1, -.32, .9, 0, -.4, 'point']), K(.05, [.28, -.22, -.32, .4, 0, .3, 'fist'], [-.07, -.09, -.72, .6, -.02, -.1, 'point']), K(.2, R0, [-.09, -.11, -.66, .55, -.02, -.1, 'point']), K(.42, R0, L0)],
  inferno: [K(0, R0, L0), K(.26, [.14, -.18, -.24, 1.1, .1, .5, 'claw'], [-.14, -.18, -.24, 1.1, -.1, -.5, 'claw']), K(.36, [.085, -.12, -.70, 1.2, -.05, .8, 'open'], [-.085, -.12, -.70, 1.2, .05, -.8, 'open']), K(2.05, [.09, -.125, -.68, 1.2, -.05, .8, 'open'], [-.09, -.125, -.68, 1.2, .05, -.8, 'open']), K(2.4, R0, L0)],
  blood: { hold: true, keys: [K(0, R0, L0), K(.16, [.24, -.02, -.52, 1.25, -.1, .1, 'claw'], [-.24, -.06, -.50, 1.25, .1, -.1, 'claw']), K(.5, [.19, .02, -.56, 1.4, -.1, .35, 'claw'], [-.22, -.03, -.52, 1.35, .1, -.35, 'claw'])] },
  grip: { hold: true, keys: [K(0, R0, L0), K(.12, [.17, -.06, -.66, .9, 0, .2, 'open'], [-.26, -.2, -.36, .5, 0, -.3, 'cup']), K(.3, [.15, -.03, -.58, 1.0, 0, .3, 'claw'], [-.26, -.18, -.36, .6, 0, -.4, 'cup'])] },
  healing: [K(0, R0, L0), K(.3, [.20, -.20, -.46, .4, .3, 2.4, 'cup'], [-.20, -.20, -.46, .4, -.3, -2.4, 'cup']), K(.9, [.13, -.06, -.42, 1.1, .4, 1.9, 'open'], [-.13, -.06, -.42, 1.1, -.4, -1.9, 'open']), K(1.7, [.12, -.10, -.40, 1.1, .5, 1.6, 'open'], [-.12, -.10, -.40, 1.1, -.5, -1.6, 'open']), K(2.2, R0, L0)],
  metal: [K(0, R0, L0), K(.10, [.30, -.12, -.26, .7, -.2, .3, 'fist'], [-.30, -.12, -.26, .7, .2, -.3, 'fist']), K(.18, [.12, -.10, -.70, .5, .05, .1, 'open'], [-.12, -.10, -.70, .5, -.05, -.1, 'open']), K(.42, [.16, -.10, -.50, .8, .05, .2, 'fist'], [-.16, -.10, -.50, .8, -.05, -.2, 'fist']), K(.9, R0, L0)],
  spears: [K(0, R0, L0), K(.2, [.20, -.38, -.40, -.4, 0, 2.7, 'claw'], [-.20, -.38, -.40, -.4, 0, -2.7, 'claw']), K(.46, [.30, .12, -.42, 1.3, -.2, .3, 'claw'], [-.30, .12, -.42, 1.3, .2, -.3, 'claw']), K(.58, [.14, -.10, -.68, .7, 0, .1, 'open'], [-.30, .08, -.42, 1.2, .2, -.3, 'claw']), K(.82, [.24, -.14, -.42, .8, 0, .1, 'open'], [-.14, -.10, -.68, .7, 0, -.1, 'open']), K(1.05, [.14, -.10, -.68, .7, 0, .1, 'open'], [-.24, -.14, -.42, .8, 0, -.1, 'open']), K(1.5, R0, L0)],
  ultimate: [K(0, R0, L0), K(.5, [.38, .04, -.44, .9, -.5, 2.4, 'claw'], [-.38, .04, -.44, .9, .5, -2.4, 'claw']), K(1.5, [.08, -.06, -.38, 1.3, .4, 1.1, 'cup'], [-.08, -.06, -.38, 1.3, -.4, -1.1, 'cup']), K(1.75, [.09, -.08, -.7, 1.2, 0, .5, 'open'], [-.09, -.08, -.7, 1.2, 0, -.5, 'open']), K(2.4, R0, L0)],
  reveal: [K(0, R0, L0), K(.5, [.13, -.1, -.4, 1, .4, 2.6, 'cup'], [-.13, -.1, -.4, 1, -.4, -2.6, 'cup']), K(2.2, [.12, -.07, -.4, 1.1, .4, 2.7, 'open'], [-.12, -.07, -.4, 1.1, -.4, -2.7, 'open']), K(2.8, R0, L0)],
};
const HAND_FIX = { r: new THREE.Quaternion(), l: new THREE.Quaternion() };

/** Drawn contour: the same shape pushed out a little and seen from the inside. */
const inkHull = w => { const m = new THREE.MeshBasicMaterial({ color: 0x2a1512, side: THREE.BackSide, fog: false }); m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normalize(normal)*${w.toFixed(5)};`); }; return m; };
export class Hands {
  constructor(game) {
    this.game = game; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, .01, 12); this.rig = new THREE.Group(); this.scene.add(this.rig); this.scene.add(game.fx.vm.mesh);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.hemi = new THREE.HemisphereLight(0xffffff, 0x443322, .7); this.glow = new THREE.PointLight(0xff8844, 0, 1.6, 1.6); this.glowL = new THREE.PointLight(0xff8844, 0, 1.6, 1.6); this.scene.add(this.sun, this.sun.target, this.hemi, this.glow, this.glowL);
    this.side = { r: null, l: null }; this.clip = null; this.t = 0; this.queue = []; this.sway = V(); this.bob = 0; this.kick = 0; this.el = 'fire'; this.elK = 1; this.armor = 0; this.fingers = {}; this.vis = 1; this.lower = 0;
    this.skinU = { uTime: G.uTime, uElC: { value: new THREE.Color(1, .4, .1) }, uElK: { value: 0 }, uWet: { value: 0 } };
  }
  async load() { const L = new GLTFLoader(), [l, r] = await Promise.all(['hand_l', 'hand_r'].map(n => model(L, n))); this._side('l', l.scene); this._side('r', r.scene); bakeGiant(this.side.r); this._orbiters(); }
  _side(k, root) {
    const s = k === 'r' ? 1 : -1, g = new THREE.Group(), bones = {}; let mesh; root.updateMatrixWorld(true); root.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) mesh = o; });
    const m = new THREE.MeshStandardMaterial({ color: 0xf6c49c, roughness: .8 }); m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.skinU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform float uTime,uElK,uWet;uniform vec3 uElC;${NOISE}`).replace('#include <map_fragment>', `float sk=fbm3(vP*90.);float por=vn3(vP*900.);diffuseColor.rgb*=.95+.08*sk;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.36,.26),smoothstep(.45,.8,fbm3(vP*45.+3.))*.14);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness+por*.12,.16,uWet);')
        .replace('#include <emissivemap_fragment>', `float vein=1.-abs(vn3(vP*vec3(120.,60.,120.)+uTime*.12)*2.-1.);vein=smoothstep(.86,1.,vein)*smoothstep(.2,.7,vn3(vP*40.-uTime*.6));totalEmissiveRadiance+=uElC*(vein*.62+.02)*uElK;float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);totalEmissiveRadiance+=uElC*rim*.22*uElK;`);
    }; mesh.material = m; mesh.frustumCulled = false; g.add(root); { const o = new THREE.SkinnedMesh(mesh.geometry, inkHull(.0011)); o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false; o.renderOrder = -1; mesh.parent.add(o); o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale); }
    // find hand axes from the bind pose so clips can use one neutral convention: fingers forward (-Z), back of hand up (+Y)
    const wp = n => bones[n].getWorldPosition(V()), wr = wp('wrist'), mid = wp('middle-finger-phalanx-proximal'), idx = wp('index-finger-phalanx-proximal'), pk = wp('pinky-finger-phalanx-proximal'); const f = mid.clone().sub(wr).normalize(), side = idx.clone().sub(pk).multiplyScalar(-s).normalize(), up = V().crossVectors(side, f).normalize(); side.crossVectors(f, up);
    const M = new THREE.Matrix4().makeBasis(side, up, f.clone().negate()); const fix = new THREE.Quaternion().setFromRotationMatrix(M).invert(); root.quaternion.premultiply(fix); root.position.copy(wr.clone().negate().applyQuaternion(fix)); g.updateMatrixWorld(true);
    // finger joints: rest quaternion + curl axis (the hand's sideways axis in each bone's local frame)
    const joints = []; const addJ = (name, fi, w) => { const b = bones[name]; if (!b) return; const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(), ax = V(1, 0, 0).applyQuaternion(pq), sp = V(0, 1, 0).applyQuaternion(pq); joints.push({ b, q: b.quaternion.clone(), ax, sp, fi, w }); };
    F.forEach((n, i) => { addJ(`${n}-finger-phalanx-proximal`, i, 1); addJ(`${n}-finger-phalanx-intermediate`, i, 1.15); addJ(`${n}-finger-phalanx-distal`, i, .8); }); addJ('thumb-metacarpal', 4, .35); addJ('thumb-phalanx-proximal', 4, .7); addJ('thumb-phalanx-distal', 4, .9);
    // flat hierarchies need manual parenting for curls to cascade
    const chain = (names) => { for (let i = names.length - 1; i > 0; i--) { const a = bones[names[i - 1]], b = bones[names[i]]; if (a && b && b.parent !== a) a.attach(b); } };
    if (bones['index-finger-phalanx-intermediate'].parent !== bones['index-finger-phalanx-proximal']) { F.forEach(n => chain(['proximal', 'intermediate', 'distal'].map(p => `${n}-finger-phalanx-${p}`).concat(`${n}-finger-tip`))); chain(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']); g.updateMatrixWorld(true); for (const j of joints) { const pq = j.b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); j.q.copy(j.b.quaternion); j.ax.set(1, 0, 0).applyQuaternion(pq); j.sp.set(0, 1, 0).applyQuaternion(pq); } }
    // forearm, sleeve, bracer (extends backwards +Z)
    const arm = new THREE.Group(); const skin = new THREE.Mesh(limbGeo([V(0, .004, -.012), V(0, .0, .03), V(0, -.004, .1), V(0, -.008, .2), V(0, -.012, .34)], [.0265, .0275, .034, .043, .05], 18, .015), m); skin.scale.set(1.12, .9, 1); arm.add(skin);
    // the master's sleeve: wide cream cloth with a gold hem, linen wraps and a cord in the colour of the element
    const cloth = triMat({ tex: 'cloth', scale: 9, color: 0xf0e4c6, bump: .3, paint: .8, side: THREE.DoubleSide }), blue = triMat({ tex: 'cloth', scale: 9, color: 0x2a62b4, bump: .3, paint: .8, side: THREE.DoubleSide }), wrap = triMat({ tex: 'cloth', scale: 9, color: 0xfaf0da, bump: .4, paint: .8 }), shadeW = triMat({ tex: 'cloth', scale: 9, color: 0xd8c49c, bump: .4, paint: .8 }), gold = triMat({ tex: 'metal', scale: 8, color: 0xffc040, metal: .35, rough: .7, paint: .9 }), cord = this.cordM ||= new THREE.MeshStandardMaterial({ color: 0xf4431c, roughness: .85 });
    const put = (geo, m2, z = 0, y = 0) => { const o = new THREE.Mesh(geo, m2); o.position.set(0, y, z); arm.add(o); return o; }, tube = (z0, z1, r0, r1, m2, f = 0) => { const q = new THREE.CylinderGeometry(1, 1, 1, 28, 10, true), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) + .5, an = Math.atan2(p.getZ(i), p.getX(i)), R = r0 + (r1 - r0) * v + f * Math.sin(an * 4 + v * 5) * (1 - v); p.setXYZ(i, Math.cos(an) * R * 1.1, Math.sin(an) * R * .96 - .004 - v * .010, z0 + (z1 - z0) * v); } q.computeVertexNormals(); return put(q, m2); };
    for (let i = 0; i < 9; i++) { const z = .028 + i * .0165, r0 = .0345 + i * .0021; tube(z, z + .0175, r0 + .0022, r0 + .0032, i % 2 ? shadeW : wrap); } for (const [z, r0] of [[.046, .0405], [.120, .0500]]) { const t = put(new THREE.TorusGeometry(r0, .0042, 8, 30), cord, z, -.005); t.scale.set(1.08, .95, 1); } const knot = put(new THREE.SphereGeometry(.0085, 10, 8), cord, .046, .036); knot.scale.set(1.3, .8, 1); for (const q of [-1, 1]) { const e = put(new THREE.CylinderGeometry(.0028, .0042, .034, 6), cord, .058, .0375); e.rotation.set(Math.PI / 2 - .15, 0, q * .45, 'YXZ'); e.position.x = q * .008; }
    tube(.158, .50, .078, .108, cloth, .005); tube(.150, .176, .0795, .0805, blue, .005); for (const z of [.151, .177]) { const t = put(new THREE.TorusGeometry(.0798, .0030, 6, 34), gold, z, -.005); t.scale.set(1.1, .96, 1); } tube(.162, .30, .070, .05, shadeW);
    const gemM = new THREE.MeshBasicMaterial({ color: 0xff8844 }), gem = new THREE.Mesh(new THREE.OctahedronGeometry(.010, 1), gemM); gem.scale.set(1, .6, 1.4); gem.position.set(0, .0475, .120); arm.add(gem); g.add(arm);
    // stone armour plates (Earth Armor)
    const plates = new THREE.Group(), stone = this.stone ||= triMat({ tex: 'rock', scale: .5, glow: 0xffa040, glowK: 0 }); for (let i = 0; i < 15; i++) { const a = i * 2.4, z = .0 + i / 15 * .19, p = new THREE.Mesh(rockGeo(i + 3, 1, 9, .05), stone); p.position.set(Math.cos(a) * (.04 + z * .1), Math.sin(a) * (.036 + z * .1), z); p.userData = { h: p.position.clone(), d: rand(.0, .5) }; p.scale.set(.026, .017, .034); p.lookAt(0, 0, z); plates.add(p); } for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(rockGeo(i + 30, 1, 8, .05), stone); p.position.set((i - 1.5) * .02, .021, -.055 - (i % 2) * .012); p.userData = { h: p.position.clone(), d: .3 }; p.scale.set(.013, .010, .02); plates.add(p); } plates.visible = false; g.add(plates);
    { const hull = this.hullM ||= inkHull(.0016), L = []; arm.traverse(o => { if (o.isMesh && o !== gem && o.geometry.attributes.normal) L.push(o); }); for (const o of L) { const h = new THREE.Mesh(o.geometry, hull); h.renderOrder = -1; o.add(h); } } this.rig.add(g); this.side[k] = { g, bones, joints, arm, gemM, plates, s, pos: V(), rot: V(), curl: [0, 0, 0, 0, 0, 0], palm: V(), tips: F.map(n => bones[`${n}-finger-tip`]).concat(bones['thumb-tip']) };
  }
  _orbiters() { // small elemental objects that circle the hands
    this.peb = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(rockGeo(i + 11, 1, 8, .05), this.stone); m.visible = false; this.rig.add(m); return m; });
    const orbM = new THREE.ShaderMaterial({ uniforms: { uTime: G.uTime, uZenith: G.uZenith, uHorizon: G.uHorizon, uSunCol: G.uSunCol }, transparent: true, vertexShader: `varying vec3 n,v;uniform float uTime;${NOISE}void main(){vec3 p=position;float d=vn3(p*2.2+uTime*1.8)-.5;p+=normal*d*.42;n=normalize(normalMatrix*(normal+d*.6));vec4 q=modelViewMatrix*vec4(p,1.);v=q.xyz;gl_Position=projectionMatrix*q;}`, fragmentShader: `varying vec3 n,v;uniform vec3 uZenith,uHorizon,uSunCol;void main(){vec3 V=normalize(-v),N=normalize(n);float f=pow(1.-clamp(dot(V,N),0.,1.),2.2);vec3 c=mix(vec3(.02,.17,.25),mix(uHorizon,uZenith,N.y*.5+.5)*1.2+.15,f);c+=pow(max(dot(N,normalize(vec3(.4,.8,.5))),0.),40.)*(uSunCol+.5)*2.;gl_FragColor=vec4(c,.62+.38*f);}` });
    this.orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), orbM); this.orb.visible = false; this.rig.add(this.orb);
  }
  play(name, speed = 1) { this.clip = CLIPS[name]; this.name = name; this.speed = speed; this.t = 0; this.from = { r: this._snap('r'), l: this._snap('l') }; }
  stop(name) { if (this.name === name) { this.clip = null; this.name = null; } }
  _snap(k) { const s = this.side[k]; return s ? [...s.pos.toArray(), ...s.rot.toArray(), s.curl.slice()] : null; }
  setElement(e) { this.el = e; this.game.player?.body?.setElement(e); this.elK = 0; const c = PAL[e].light; this.cordM?.color.setHex(CLOTH[e]); this.skinU.uElC.value.copy(c); for (const k in this.side) this.side[k]?.gemM.color.copy(c).multiplyScalar(2.6); }
  _sample(k) {
    const def = k === 'r' ? R0 : L0; let a = def, b = def, u = 0, c = this.clip; if (c) { const keys = Array.isArray(c) ? c : c.keys, t = this.t; const last = keys.at(-1); if (t >= last.t) { a = b = last[k] || def; if (!c.hold) { this.clip = null; this.name = null; } } else for (let i = 0; i < keys.length - 1; i++) if (t < keys[i + 1].t) { a = keys[i][k] || def; b = keys[i + 1][k] || def; u = ease.io(clamp((t - keys[i].t) / (keys[i + 1].t - keys[i].t))); break; } }
    const o = this['_o' + k] ||= new Array(12); for (let i = 0; i < 6; i++) o[i] = lerp(a[i], b[i], u); const pa = POSE[a[6]], pb = POSE[b[6]]; for (let i = 0; i < 4; i++) o[6 + i] = lerp(pa.c[i], pb.c[i], u); o[10] = lerp(pa.t, pb.t, u); o[11] = lerp(pa.s, pb.s, u); return o;
  }
  /** Camera-local position of a palm. */
  palm(k, out = V()) { const s = this.side[k]; return out.copy(s.palm); }
  /** Palm in world space, corrected for the narrower view-model lens. */
  palmWorld(k, out = V()) { const b = this.game.player.body; if (b?.vis === 2 && !this.game.cine.active) return b.palm(k, out); this.palm(k, out); const c = this.game.camera, f = Math.tan(c.fov * Math.PI / 360) / Math.tan(this.cam.fov * Math.PI / 360); out.x *= f; out.y *= f; return out.applyMatrix4(c.matrixWorld); }
  update(dt, P) { const h = HUE.on; HUE.on = P?.abil?.blue ? 1 : 0; this._update(dt, P); HUE.on = h; }
  _update(dt, P) {
    if (!this.side.r) return; const t = G.uTime.value, g = this.game; this.t += dt * (this.speed || 1); this.kick = damp(this.kick, 0, 9, dt); this.elK = damp(this.elK, 1, 4, dt);
    const sp = P.speedK || 0; this.bob += dt * lerp(1.2, 10.5, Math.min(sp, 1)) * (P.sprint ? 1.12 : 1); const bx = Math.sin(this.bob * .5) * .011 * sp, by = Math.abs(Math.cos(this.bob * .5)) * .013 * sp; this.sway.x = damp(this.sway.x, clamp(-P.lookX * .0011, -.05, .05), 9, dt); this.sway.y = damp(this.sway.y, clamp(P.lookY * .0011, -.05, .05), 9, dt);
    this.lower = damp(this.lower, P.sprint && !this.clip ? 1 : 0, 7, dt); const fall = clamp((P.vel?.y || 0) * .004, -.045, .05);
    for (const k of ['r', 'l']) {
      const s = this.side[k], o = this._sample(k), S = s.s, q = this.clip ? 26 : 10, br = Math.sin(t * 1.5 + (k === 'l' ? .7 : 0)) * .004;
      s.pos.x = damp(s.pos.x, o[0], q, dt); s.pos.y = damp(s.pos.y, o[1], q, dt); s.pos.z = damp(s.pos.z, o[2], q, dt); s.rot.x = damp(s.rot.x, o[3], q, dt); s.rot.y = damp(s.rot.y, o[4], q, dt); s.rot.z = damp(s.rot.z, o[5], q, dt); for (let i = 0; i < 6; i++) s.curl[i] = damp(s.curl[i], o[6 + i], q, dt);
      const run = this.lower * Math.sin(this.bob * .5 + (S > 0 ? 0 : Math.PI)); s.g.position.set(s.pos.x + this.sway.x + bx + this.lower * S * .02, s.pos.y + this.sway.y - by + br - fall + run * .045 - this.lower * .035, s.pos.z + this.kick * .07 + run * .06); s.g.rotation.set(s.rot.x + this.sway.y * 1.5 + run * .25, s.rot.y + this.sway.x * 1.5, -s.rot.z + this.sway.x * 1.2, 'YXZ');
      for (const j of s.joints) { const c = j.fi === 4 ? s.curl[4] : s.curl[j.fi], tr = this.clip ? 0 : Math.sin(t * 1.3 + j.fi) * .03; const Q = this._q ||= new THREE.Quaternion(), Q2 = this._q2 ||= new THREE.Quaternion(); if (j.fi === 4) Q.setFromAxisAngle(j.sp, S * c * j.w * .7).multiply(Q2.setFromAxisAngle(j.ax, -c * j.w * .45)); else { Q.setFromAxisAngle(j.ax, -(c + tr) * j.w); if (j.w === 1) Q.multiply(Q2.setFromAxisAngle(j.sp, -S * (j.fi - 1.2) * -.16 * s.curl[5])); } j.b.quaternion.copy(j.q).premultiply(Q); }
      s.g.updateMatrixWorld(true); s.palm.set(0, -.035, -.085).applyMatrix4(s.g.matrixWorld);
      s.plates.visible = this.armor > .01; if (s.plates.visible) s.plates.children.forEach(p => { const e = clamp((this.armor * 1.5 - p.userData.d)); p.position.copy(p.userData.h).multiplyScalar(1 + (1 - ease.out(e)) * 5); p.position.y -= (1 - e) * .4; p.visible = e > .02; });
    }
    this._dress(dt, t, P); this._lights(dt, t); { const on = P.flying && this.name === 'fly', v = clamp((P.vel?.length() || 0) / 18), bo = P.boost ? 1 : 0; this.jets ||= ['r', 'l'].map(() => new Jet(this.scene, true)); ['r', 'l'].forEach((k, i) => { const d = this._jd ||= V(), S = i ? -1 : 1; d.set(-S * .16, -.80, -.50 + v * .12).normalize(); this.jets[i].set(dt, this.side[k].palm, d, on && this.el === 'fire' ? .7 + v * .3 : 0, .32 + bo * .16, .046 + bo * .016); }); }
  }
  _lights(dt, t) { const g = this.game, S = g.sky, inv = this._iq ||= new THREE.Quaternion(); inv.copy(g.camera.quaternion).invert(); this.sun.position.copy(G.uSunDir.value).applyQuaternion(inv).multiplyScalar(5); this.sun.color.copy(S.sun.color); this.sun.intensity = S.sun.intensity * (g.player.shade ?? 1) * .5; this.hemi.color.copy(S.hemi.color); this.hemi.groundColor.copy(S.hemi.groundColor); this.hemi.intensity = S.hemi.intensity * .5 + .1; this.scene.environment = g.scene.environment; this.scene.environmentIntensity = g.scene.environmentIntensity * .6; const c = PAL[this.el].light, fl = this.el === 'fire' ? .75 + .25 * Math.sin(t * 17) * Math.sin(t * 11.3) : 1, k = (.12 + (g.player.castGlow || 0)) * fl; this.glow.color.copy(c); this.glowL.color.copy(c); this.glow.intensity = k * .8; this.glowL.intensity = k * .8; this.glow.position.copy(this.side.r.palm).add(V(0, .06, -.03)); this.glowL.position.copy(this.side.l.palm).add(V(0, .06, -.03)); this.skinU.uElK.value = (.22 + (g.player.castGlow || 0) * .9) * this.elK; this.skinU.uWet.value = damp(this.skinU.uWet.value, this.el === 'water' || this.game.level?.def.weather?.rain ? .7 : 0, 3, dt); }
  /** Elemental matter living around the fingers. */
  _dress(dt, t, P) {
    const vm = this.game.fx.vm, k = this.game.fx.k, A = this.game.player.avail || {}, cg = this.game.player.castGlow || 0, can = A[this.el] !== false; const w = this._w ||= V();
    this.peb.forEach((m, i) => { const on = this.el === 'earth' && can; m.visible = on; if (!on) return; const s = this.side[i % 2 ? 'l' : 'r'], a = t * (1.1 + i * .13) + i * 2.1, r = .062 + .013 * Math.sin(i * 3 + t); m.position.copy(s.palm).add(w.set(Math.cos(a) * r, .035 + Math.sin(t * 1.6 + i) * .02 + cg * .02, Math.sin(a) * r)); m.rotation.set(t + i, t * .7, i); m.scale.setScalar(.0085 + (i % 3) * .003 + cg * .004); });
    this.orb.visible = this.el === 'water' && can; if (this.orb.visible) { const c = this.name === 'waterCharge' || this.name === 'freeze' || this.name === 'wave'; w.copy(this.side.r.palm); if (c) w.add(this.side.l.palm).multiplyScalar(.5); w.y += c ? .05 : .045; w.z -= .02; if (this.orbInit !== true) { this.orb.position.copy(w); this.orbInit = true; } this.orb.position.lerp(w, 1 - Math.exp(-dt * 16)); this.orb.scale.setScalar(damp(this.orb.scale.x, c ? .05 + cg * .035 : .024, 9, dt)); } else this.orbInit = false;
    for (const key of ['r', 'l']) {
      const s = this.side[key];
      if (this.el === 'fire') { const n = (14 + cg * 60) * dt * k * (this.name === 'fly' ? 3 : 1); for (let i = 0; i < n || Math.random() < n - i; i++) { const b = s.tips[Math.random() * 5 | 0]; b.getWorldPosition(w); const h = 1 + cg * 1.2; vm.emit(w.x, w.y, w.z, rand(-.02, .02), rand(.05, .14) * h, rand(-.01, .02), rand(.2, .42), .011 * h, .024 * h, Math.random() < .5 ? T.FLAME : T.FLAME2, PAL.fire.mid, PAL.fire.cool, -.1, 1, 1, .02); if (i > 12) break; } if (Math.random() < dt * 5) { s.tips[1].getWorldPosition(w); vm.emit(w.x, w.y, w.z, rand(-.05, .05), rand(.1, .25), rand(-.05, .05), rand(.5, 1), .0016, .001, T.GLOW, [8, 3, .6, 1], [3, .4, .05, 0], 0, 1, 1, .05); } }
      else if (this.el === 'air') { if (Math.random() < dt * (9 + cg * 40) * k) { const a = rand(TAU), r = .05; vm.emit(s.palm.x + Math.cos(a) * r, s.palm.y + .03 + rand(-.03, .03), s.palm.z + Math.sin(a) * r, -Math.sin(a) * .22, rand(-.02, .06), Math.cos(a) * .22, rand(.25, .5), .02, .055, T.WISP, [.8, 1.15, 1.1, .5], [.6, .9, .9, 0], 0, 1.5, .8); } }
      else if (this.el === 'water' && can) { if (Math.random() < dt * (7 + cg * 40) * k) { vm.emit(s.palm.x + rand(-.04, .04), s.palm.y + rand(0, .05), s.palm.z + rand(-.04, .04), rand(-.05, .05), rand(0, .12), rand(-.05, .05), rand(.3, .6), .0035, .002, T.DROP, [.8, .95, 1.05, .9], [.6, .8, .95, .2], .8, 0, 0); } }
      else if (this.el === 'earth' && can) { if (Math.random() < dt * 5 * k) vm.emit(s.palm.x + rand(-.05, .05), s.palm.y + rand(-.02, .03), s.palm.z + rand(-.04, .04), 0, rand(-.05, .02), 0, rand(.6, 1.1), .008, .022, T.DUST, [.3, .25, .19, .28], [.35, .3, .23, 0], .1); }
      else if (this.el === 'storm') { const n = (8 + cg * 50) * dt * k; for (let i = 0; i < n || Math.random() < n - i; i++) { s.tips[Math.random() * 5 | 0].getWorldPosition(w); vm.emit(w.x, w.y, w.z, rand(-.35, .35), rand(-.3, .4), rand(-.3, .3), rand(.05, .14), .010 + cg * .006, .003, T.STREAK, [3.4, 5, 9.5, 1], [.8, 1.4, 4, 0], 0, 0, 1, 0, .22); if (i > 10) break; } if (Math.random() < dt * (6 + cg * 20)) { s.tips[Math.random() * 5 | 0].getWorldPosition(w); vm.emit(w.x, w.y, w.z, 0, 0, 0, .06, .035 + cg * .04, .02, T.FLARE, [3, 4.4, 8, 1], [1, 1.6, 4, 0]); } }
    }
  }
}

/** The same choreography without the first-person model: drives the arms of rivals, bots and distant friends. */
export class ClipHands {
  constructor(mage) { this.mage = mage; const s = b => ({ pos: V(b[0], b[1], b[2]), rot: V(b[3], b[4], b[5]) }); this.side = { r: s(R0), l: s(L0) }; this.clip = null; this.name = null; this.t = 0; this.speed = 1; this.kick = 0; this.armor = 0; this.bob = 0; }
  play(name, speed = 1) { this.clip = CLIPS[name]; this.name = name; this.speed = speed; this.t = 0; }
  stop(name) { if (this.name === name) { this.clip = null; this.name = null; } }
  setElement(e) { this.mage.body?.setElement(e); }
  palmWorld(k, out = V()) { return this.mage.body.palm(k, out); }
  palm(k, out = V()) { return this.palmWorld(k, out); }
  update(dt) { this.t += dt * this.speed; this.kick = damp(this.kick, 0, 9, dt); for (const k of ['r', 'l']) { const o = Hands.prototype._sample.call(this, k), s = this.side[k], q = this.clip ? 26 : 10; s.pos.set(damp(s.pos.x, o[0], q, dt), damp(s.pos.y, o[1], q, dt), damp(s.pos.z, o[2], q, dt)); s.rot.set(damp(s.rot.x, o[3], q, dt), damp(s.rot.y, o[4], q, dt), damp(s.rot.z, o[5], q, dt)); } }
}
