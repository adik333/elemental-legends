// The wind mage's glider: two fans of saffron silk on bamboo ribs. They snap open in the air, belly in the wind, bank with the body and fold away on landing.
import * as THREE from 'three';
import { toonShade } from '../enemies/human.js';
import { V, clamp, damp, lerp, TAU } from '../core/util.js';

/** Ribs of one wing: angle from the sideways axis (positive: toward the head) and length. */
const RIB = [[.20, 2.35], [-.10, 2.42], [-.42, 2.18], [-.76, 1.80], [-1.10, 1.38], [-1.42, 1.02]], SEG = 4, RAD = 7, NR = RIB.length, NA = (NR - 1) * SEG + 1;
let art = null;
function silk() {
  if (art) return art; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), H = 470, g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f6b21c'); g.addColorStop(.55, '#f79a16'); g.addColorStop(1, '#e8641a'); x.fillStyle = g; x.fillRect(0, 0, 512, H);
  x.fillStyle = '#fff1cf'; x.fillRect(0, H * .70, 512, H * .085); x.fillStyle = '#b92a1c'; x.fillRect(0, H * .925, 512, H * .08); x.fillRect(0, H * .69, 512, 5); x.fillRect(0, H * .785, 512, 5);
  // curls of wind along the silk
  x.strokeStyle = '#fff1cf'; x.lineCap = 'round'; const curl = (a, b, r, s) => { x.lineWidth = r * .24; x.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, an = t * 9.2, q = r * (1 - t * .86), X = a + Math.cos(an) * q * s, Y = b + Math.sin(an) * q; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); x.beginPath(); x.moveTo(a + r * s, b); x.quadraticCurveTo(a + r * 1.2 * s, b - r * 2.1, a - r * .5 * s, b - r * 2.7); x.stroke(); };
  curl(92, 246, 40, 1); curl(206, 200, 32, -1); curl(330, 236, 38, 1); curl(440, 196, 28, -1); x.fillStyle = '#b92a1c'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(28 + i * 57, H * .742, 9, 0, TAU); x.fill(); }
  x.strokeStyle = 'rgba(120,40,8,.35)'; x.lineWidth = 3; for (let i = 1; i < NR - 1; i++) { x.beginPath(); x.moveTo(512 * i / (NR - 1), 0); x.lineTo(512 * i / (NR - 1), H); x.stroke(); } x.fillStyle = '#5a3218'; x.fillRect(0, H + 4, 512, 60); x.fillStyle = '#8a5a2c'; x.fillRect(0, H + 14, 512, 10);
  art = new THREE.CanvasTexture(c); art.flipY = false; art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 8; return art;
}
export class Wings {
  constructor(scene) {
    const n = 2 * (NA * (RAD + 1) + NR * 8), P = this.P = new Float32Array(n * 3), uv = [], I = [], W = 470 / 512; for (let s = 0; s < 2; s++) { const o = s * (NA * (RAD + 1) + NR * 8); for (let a = 0; a < NA; a++) for (let r = 0; r <= RAD; r++) { uv.push(a / (NA - 1), r / RAD * W); if (a < NA - 1 && r < RAD) { const k = o + a * (RAD + 1) + r, m = k + RAD + 1; I.push(k, k + 1, m, k + 1, m + 1, m); } } const b = o + NA * (RAD + 1); for (let i = 0; i < NR; i++) for (let j = 0; j < 8; j++) { uv.push(.5, j % 2 ? .955 : .985); if (j < 4) { const k = b + i * 8, q = (j + 1) % 4; I.push(k + j, k + q, k + 4 + j, k + q, k + 4 + q, k + 4 + j); } } }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); const m = new THREE.MeshPhysicalMaterial({ map: silk(), roughness: .8, side: THREE.DoubleSide, sheen: .6, emissive: 0xffffff, emissiveMap: silk(), emissiveIntensity: .16 }); m.onBeforeCompile = s => toonShade(s); m.customProgramCacheKey = () => 'wings';
    this.m = new THREE.Mesh(g, m); this.m.castShadow = true; this.m.frustumCulled = false; scene.add(this.m); this.k = 0; this.t = 0; this.ph = 0; this.tip = [V(), V()];
  }
  /** open 0..1, flap: strength of the beat, fast 0..1 */
  update(dt, root, open, flap, fast) {
    this.k = damp(this.k, open, open > this.k ? 6 : 8, dt); const k = this.k, P = this.P, t = this.t += dt; this.m.visible = k > .02; if (k <= .02) return; this.ph += dt * (3.2 + flap * 7); const beat = Math.sin(this.ph) * (.05 + flap * .42), over = k + Math.sin(Math.min(1, k) * Math.PI) * .10; let o = 0; this.m.position.copy(root.position); this.m.quaternion.copy(root.quaternion);
    for (let s = 0; s < 2; s++) {
      const S = s ? 1 : -1, put = (i, a, r, bow, th) => { // a: angle, r: distance, bow: how far the silk bellies
        const an = lerp(-1.50, a, over), lat = Math.cos(an) * r * lerp(.35, 1, over), up = Math.sin(an) * r, d = .10 + beat * (.4 + .6 * r / 2.4) + (r / 2.4) ** 2 * .16; P[i] = S * (.10 + lat * Math.cos(d)); P[i + 1] = 1.36 + up; P[i + 2] = -.17 - lat * Math.sin(d) - bow + th; };
      for (let a = 0; a < NA; a++) { const j = Math.min(NR - 2, a / SEG | 0), f = a / SEG - j, an = lerp(RIB[j][0], RIB[j + 1][0], f), sc = Math.sin(f * Math.PI), L = lerp(RIB[j][1], RIB[j + 1][1], f) * (1 - .085 * sc * sc); for (let r = 0; r <= RAD; r++) { const q = r / RAD, fl = Math.sin(t * 23 + a * .8 + q * 4 + s) * .018 * q * (.4 + fast); put(o, an, .10 + (L - .10) * q, (sc * .15 * Math.sin(q * Math.PI * .8) * (.5 + .5 * fast) + fl) * k, 0); o += 3; } }
      for (let i = 0; i < NR; i++) for (let j = 0; j < 8; j++) { const end = j > 3, c = j % 4, w = (end ? .010 : .024); put(o, RIB[i][0] + ((c === 1 || c === 2) ? w : -w) / (end ? RIB[i][1] : .3), end ? RIB[i][1] * 1.015 : .06, -.012, c > 1 ? w : -w); o += 3; }
      const q = (s * (NA * (RAD + 1) + NR * 8) + SEG * (RAD + 1) + RAD) * 3; this.tip[s].set(P[q], P[q + 1], P[q + 2]).applyQuaternion(root.quaternion).add(root.position);
    }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}
