// Cutscene director: camera splines, letterbox, subtitles and fast-forward skipping.
import * as THREE from 'three';
import { V, lerp, ease, over, clamp } from '../core/util.js';
import { G } from '../core/shaderlib.js';
import { t as tr } from '../core/i18n.js';

const val = q => typeof q === 'function' ? q() : q;
export class Cine {
  constructor(game) { this.g = game; this.active = false; this.freeze = false; this.ff = false; this.pos = V(); this.look = V(0, 0, -1); this.fov = 60; this.roll = 0; this.shake = .25; this.avoid = false; this.tv = V(); this.canSkip = true; }
  /** Run a cutscene generator inside a mission script. */
  *play(gen, o = {}) { this.begin(o); yield* gen; yield* this.end(o); }
  begin(o = {}) { const g = this.g; this.avoid = !!o.avoid; this.active = this.freeze = true; this.canSkip = o.skip !== false; this.ff = false; g.player.abil.cancel(); g.player.stopFly(); g.player.vel.set(0, 0, 0); this.pos.copy(g.camera.position); this.look.copy(g.player.eye).add(g.player.dir); this.fov = g.camera.fov; this.roll = 0; g.timeScale = 1; g.ui.cine(true, this.canSkip); g.input.poll(0); }
  *end(o = {}) { const g = this.g; if (!o.cut) { g.ui.fade(1, .25); yield .28; } this.active = this.freeze = this.ff = false; g.timeScale = 1; g.ui.cine(false); g.ui.subtitle(null); g.ui.fade(0, .5); g.player.inv = 1.2; g.input.endFrame(); }
  abort() { this.g.ui?.story?.(false); this.active = this.freeze = this.ff = false; this.g.timeScale = 1; this.g.ui.cine(false); this.g.ui.subtitle(null); this.g.ui.fade(0, .1); }
  skip() { if (this.active && this.canSkip && !this.ff) { this.ff = true; this.g.ui.fade(1, .12); } }
  /** p, l: arrays of points (or functions returning points) for position and look-at. */
  *shot(dur, { p, l, fov, e = ease.io, fn, roll }) {
    const P = [].concat(p), Lk = [].concat(l), at = (A, t, out) => { if (A.length === 1) return out.copy(val(A[0])); if (A.length === 2) return out.lerpVectors(val(A[0]), val(A[1]), t); return new THREE.CatmullRomCurve3(A.map(val), false, 'centripetal').getPoint(t, out); };
    yield* over(dur, (t, dt) => { at(P, t, this.pos); at(Lk, t, this.look); if (this.avoid) { const d = this.tv.subVectors(this.pos, this.look), n = d.length(), r = this.g.level.ray(this.look, d.divideScalar(n || 1), n, {}, .4); if (r.type && r.d < n) this.pos.copy(this.look).addScaledVector(d, Math.max(4, r.d - .8)); } if (fov) this.fov = Array.isArray(fov) ? lerp(fov[0], fov[1], t) : fov; if (roll) this.roll = lerp(roll[0], roll[1], t); fn?.(t, dt); }, e);
  }
  say(who, text, dur = 0, voice) { this.g.ui.subtitle(who, text, dur || clamp(1.4 + tr(text).length * .055, 2, 9)); if (voice) this.g.audio.play(voice); }
  update() {
    if (!this.active) return; { const d = this.pos.distanceTo(this.look), p = this.g.post; p.focus = Math.max(1, d); p.dof = clamp((15 - d) / 11) * .46; }  const g = this.g, c = g.camera, t = G.uTime.value, s = this.shake * .02 + g.player.trauma ** 2 * .35 * g.settings.shake; c.position.copy(this.pos); const L = g.level, gy = L.ground(c.position.x, c.position.z, c.position.y + 1, 1).h + .35; if (c.position.y < gy) c.position.y = gy;
    c.up.set(0, 1, 0); c.lookAt(this.look); c.rotateZ(this.roll + Math.sin(t * 17) * s * .3); c.position.x += (Math.sin(t * 1.3) + Math.sin(t * 2.1)) * .02 + Math.sin(t * 41) * s; c.position.y += Math.sin(t * 1.7) * .02 + Math.sin(t * 37) * s; if (Math.abs(c.fov - this.fov) > .01) { c.fov = this.fov; c.updateProjectionMatrix(); }
  }
}
