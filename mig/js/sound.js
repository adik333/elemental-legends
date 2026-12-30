// All sound is made here. The music is a tape that only runs while the light is on: let go, and it winds down.
const N = m => 440 * Math.pow(2, (m - 69) / 12);
// chords as notes, tune as steps of the scale; each part of the town has its own
const SONGS = [
  { bpm: 104, ch: [[48, 64, 67, 71], [45, 60, 64, 67], [53, 60, 65, 69], [43, 59, 62, 67]], sc: [60, 62, 64, 67, 69, 72, 74, 76, 79, 81], tune: [4, -1, 6, 5, -1, 4, 3, -1, 4, -1, 7, 6, -1, 5, -1, -1, 3, -1, 5, 4, -1, 3, 2, -1, 3, -1, 4, 2, -1, -1, -1, -1], lead: 'box' },
  { bpm: 96, ch: [[50, 62, 66, 69], [47, 62, 66, 71], [43, 59, 62, 67], [45, 61, 64, 69]], sc: [62, 64, 66, 69, 71, 74, 76, 78, 81, 83], tune: [2, 3, 4, -1, 6, -1, 4, -1, 5, -1, 4, 3, -1, 2, -1, -1, 1, 2, 3, -1, 5, -1, 3, -1, 4, -1, 2, 1, -1, 2, -1, -1], lead: 'kalimba' },
  { bpm: 88, ch: [[45, 60, 64, 69], [41, 57, 60, 65], [48, 60, 64, 67], [43, 59, 62, 67]], sc: [69, 71, 72, 76, 79, 81, 83, 84, 88, 91], tune: [3, -1, -1, 4, -1, 3, -1, 2, 1, -1, -1, 2, -1, -1, -1, -1, 0, -1, -1, 1, -1, 3, -1, 2, 1, -1, -1, 1, -1, -1, -1, -1], lead: 'bell' },
  { bpm: 112, ch: [[46, 62, 65, 69], [43, 58, 62, 65], [51, 58, 63, 67], [41, 57, 60, 63]], sc: [58, 60, 62, 65, 67, 70, 72, 74, 77, 79], tune: [5, -1, 5, 6, -1, 4, -1, 2, 5, -1, 5, 7, -1, 6, -1, -1, 4, -1, 4, 5, -1, 3, -1, 1, 4, -1, 3, 2, -1, 0, -1, -1], lead: 'kalimba' },
  { bpm: 92, ch: [[42, 61, 66, 69], [50, 62, 66, 69], [45, 61, 64, 69], [40, 59, 64, 68]], sc: [66, 68, 69, 73, 76, 78, 80, 81, 85, 88], tune: [3, -1, 4, -1, 5, -1, 4, 3, 2, -1, 3, -1, 1, -1, -1, -1, 3, -1, 4, -1, 6, -1, 5, 4, 3, -1, 2, -1, 3, -1, -1, -1], lead: 'box' },
];

export class Sound {
  constructor() { this.ok = false; this.song = SONGS[0]; this.pos = 0; this.speed = 0; this.want = 0; this.dir = 1; this.live = 0; this.vol = { music: 1, fx: 1 }; this.bars = 0; }
  // browsers let sound begin only under a finger
  start() {
    if (this.ok) { if (this.x.state !== 'running') this.x.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try {
      const x = this.x = new A({ latencyHint: 'interactive' }); this.out = x.createGain(); this.out.gain.value = .9; const cmp = x.createDynamicsCompressor(); cmp.threshold.value = -14; cmp.ratio.value = 5; cmp.attack.value = .004; cmp.release.value = .16; this.out.connect(cmp); cmp.connect(x.destination);
      this.mus = x.createGain(); this.mus.gain.value = this.vol.music; this.lp = x.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 300; this.lp.Q.value = .5; this.mus.connect(this.lp); this.lp.connect(this.out);
      this.sfx = x.createGain(); this.sfx.gain.value = this.vol.fx; this.sfx.connect(this.out);
      // a room made of noise
      const n = Math.floor(x.sampleRate * 2.4), ir = x.createBuffer(2, n, x.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += ((Math.random() * 2 - 1) - l) * (.75 - t * .6); d[i] = l * Math.pow(1 - t, 3.2); } }
      const cv = x.createConvolver(); cv.buffer = ir; this.wet = x.createGain(); this.wet.gain.value = .5; this.wet.connect(cv); cv.connect(this.out);
      const ms = x.createGain(); ms.gain.value = .45; this.lp.connect(ms); ms.connect(this.wet);
      // every note of the music leans on this one number, so the whole tape can slow down
      this.bend = x.createConstantSource(); this.bend.offset.value = -2400; this.bend.start();
      const nb = this.noise = x.createBuffer(1, x.sampleRate, x.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.ok = true; if (x.state !== 'running') x.resume?.();
    } catch { this.ok = false; }
  }
  volume(k, v) { this.vol[k] = v; if (this.ok) (k === 'music' ? this.mus : this.sfx).gain.setTargetAtTime(v, this.x.currentTime, .03); }
  part(i) { const s = SONGS[i % SONGS.length]; if (s !== this.song) { this.song = s; this.pos = 0; } }
  hush(on) { if (!this.ok) return; on ? this.x.suspend?.() : this.x.resume?.(); }

  // ---- the tape
  wake() { this.want = 1; if (!this.ok) return; const t = this.x.currentTime; this.bend.offset.cancelScheduledValues(t); this.bend.offset.setTargetAtTime(0, t, .05); this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setTargetAtTime(7200, t, .06); }
  sleep() { this.want = 0; if (!this.ok) return; const t = this.x.currentTime; this.bend.offset.cancelScheduledValues(t); this.bend.offset.setTargetAtTime(-2600, t, .16); this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setTargetAtTime(260, t, .14); }
  rewind(on) { this.dir = on ? -1 : 1; if (!this.ok) return; const t = this.x.currentTime; if (on) { this.want = 1; this.bend.offset.setTargetAtTime(700, t, .12); this.lp.frequency.setTargetAtTime(2400, t, .05); this.hiss = this.nz(this.sfx, 2.5, 'bandpass', 1800, 3, .1, { hold: true }); } else { this.sleep(); this.hiss?.(); this.hiss = null; } }
  tick(dt, live) {
    this.live = live; if (!this.ok) return; const S = this.song; this.speed += (this.want - this.speed) * (1 - Math.exp(-dt * (this.want ? 14 : 7))); if (this.speed < .03 && !this.want) return;
    const a = this.pos, st = S.bpm / 60 * 4; this.pos += dt * st * this.speed * (this.dir < 0 ? -2.2 : 1); const L = 64 * 2; if (this.pos < 0) this.pos += L; if (this.pos >= L) { this.pos -= L; this.bars++; }
    if (Math.floor(a) !== Math.floor(this.pos)) this.beat(Math.floor(this.pos));
  }
  beat(i) {
    const S = this.song, bar = Math.floor(i / 16) % 4, q = i % 16, ch = S.ch[bar], T = 60 / S.bpm / 4, live = this.live, more = Math.min(3, live);
    if (q === 0) { for (let k = 1; k < 4; k++) this.pad(ch[k], T * 17, .032); this.bass(ch[0] - 0, T * 6, .2); }
    if (q === 8 || (q === 14 && bar === 3)) this.bass(ch[0] + (q === 14 ? 7 : 0), T * 4, .14);
    const n = S.tune[(i >> 1) % 32]; if (!(i & 1) && n >= 0) this.pluck(S.sc[n], .13, S.lead);
    if (i >= 64 && q % 4 === 2) this.pluck(ch[1 + (q >> 2) % 3] + 12, .045, 'box');
    // the more things live in the light, the more instruments play
    if (more > 0 && q % 4 === 0) this.tock(q % 8 === 0 ? 1500 : 1150, .05);
    if (more > 1 && q % 2 === 1) this.shake(.022 + (q % 4 === 3 ? .016 : 0));
    if (more > 1 && (q === 0 || q === 10)) this.drum(.24);
    if (more > 2 && q % 8 === 4) this.clap(.07);
  }
  osc(type, f, t0, len, peak, to, att = .004, bend = true) { const x = this.x, o = x.createOscillator(), g = x.createGain(); o.type = type; o.frequency.value = f; if (bend) this.bend.connect(o.detune); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + att); g.gain.exponentialRampToValueAtTime(.0004, t0 + len); o.connect(g); g.connect(to); o.start(t0); o.stop(t0 + len + .03); o.onended = () => { g.disconnect(); if (bend) try { this.bend.disconnect(o.detune); } catch { /* already gone */ } }; return o; }
  pluck(m, v, kind) { const t = this.x.currentTime + .004, f = N(m), O = this.mus; if (kind === 'box') { this.osc('sine', f * 2, t, 1.1, v, O); this.osc('sine', f * 5.4, t, .18, v * .22, O); this.osc('triangle', f, t, .7, v * .35, O); } else if (kind === 'kalimba') { this.osc('sine', f, t, .8, v * 1.2, O); this.osc('sine', f * 2.98, t, .14, v * .4, O); this.osc('triangle', f * 2, t, .35, v * .3, O); } else { this.osc('sine', f, t, 1.6, v, O); this.osc('sine', f * 2.76, t, .9, v * .3, O); this.osc('sine', f * 5.4, t, .4, v * .14, O); } }
  pad(m, len, v) { const t = this.x.currentTime, f = N(m); for (const d of [.997, 1.004]) { const o = this.osc('triangle', f * d, t, len, v, this.mus, len * .3); void o; } }
  bass(m, len, v) { const t = this.x.currentTime; this.osc('triangle', N(m), t, len, v, this.mus, .012); this.osc('sine', N(m), t, len, v * .8, this.mus, .012); }
  tock(f, v) { const t = this.x.currentTime; this.osc('sine', f, t, .05, v, this.mus, .001); this.osc('triangle', f * 1.5, t, .025, v * .6, this.mus, .001); }
  shake(v) { this.nz(this.mus, .045, 'highpass', 6500, .7, v); }
  clap(v) { this.nz(this.mus, .12, 'bandpass', 1500, 1.2, v * 2); }
  drum(v) { const t = this.x.currentTime, o = this.osc('sine', 110, t, .22, v, this.mus, .002); o.frequency.exponentialRampToValueAtTime(48, t + .12); }

  // ---- one-off sounds
  nz(to, len, type, f, q, v, o = {}) { if (!this.ok) return null; const x = this.x, t = x.currentTime + (o.at || 0), s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (o.f2) b.frequency.exponentialRampToValueAtTime(o.f2, t + len); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.att || .003)); if (!o.hold) g.gain.exponentialRampToValueAtTime(.0004, t + len); s.connect(b); b.connect(g); g.connect(to); if (o.wet) g.connect(this.wet); s.start(t, Math.random() * .8); if (!o.hold) { s.stop(t + len + .02); return null; } return () => { const e = x.currentTime; g.gain.cancelScheduledValues(e); g.gain.setTargetAtTime(0, e, .05); s.stop(e + .4); }; }
  tone(type, f, len, v, o = {}) { if (!this.ok) return; const t = this.x.currentTime + (o.at || 0), w = this.osc(type, f, t, len, v, this.sfx, o.att || .004, false); if (o.f2) w.frequency.exponentialRampToValueAtTime(o.f2, t + (o.ft || len)); if (o.wet) { this.osc(type, f, t, len, v * .5, this.wet, .004, false); } }
  step() { this.nz(this.sfx, .035, 'bandpass', 900 + Math.random() * 500, 2, .05); }
  jump() { this.tone('sine', 330, .16, .12, { f2: 720, ft: .12 }); this.tone('triangle', 660, .08, .03, { f2: 1200 }); }
  land(v) { this.nz(this.sfx, .07, 'lowpass', 700, 1, Math.min(.16, v * .014)); this.tone('sine', 150, .08, .1, { f2: 70 }); }
  thud(v, quiet) { const k = quiet ? .3 : 1; this.tone('sine', 120, .28, Math.min(.6, v * .05) * k, { f2: 38 }); this.nz(this.sfx, .2, 'lowpass', 500, 1, .3 * k, { f2: 90 }); }
  crack() { for (let i = 0; i < 4; i++) this.nz(this.sfx, .06, 'bandpass', 900 + Math.random() * 2200, 3, .22, { at: i * .035 }); this.tone('sine', 90, .3, .35, { f2: 36 }); }
  ice() { for (let i = 0; i < 5; i++) this.tone('sine', 1700 + Math.random() * 2600, .12, .05, { at: i * .03, wet: 1 }); this.nz(this.sfx, .2, 'highpass', 4000, 1, .1); }
  stick() { this.nz(this.sfx, .05, 'bandpass', 1800, 2, .4); this.tone('triangle', 210, .22, .25, { f2: 170 }); }
  flame() { this.nz(this.sfx, .45, 'bandpass', 420, .8, .18, { f2: 1100, att: .08 }); }
  boom() { this.tone('sine', 150, .7, .8, { f2: 28, ft: .45 }); this.nz(this.sfx, .7, 'lowpass', 2600, .7, .6, { f2: 90, wet: 1 }); }
  poof() { this.nz(this.sfx, .35, 'bandpass', 900, .7, .22, { f2: 200, wet: 1 }); this.tone('sawtooth', 190, .3, .05, { f2: 70 }); }
  spark(k) { const s = [0, 4, 7, 12, 16, 19, 24, 28][Math.max(0, k) % 8], b = N(76 + s); this.tone('sine', b, .7, .16, { wet: 1 }); this.tone('sine', b * 2, .4, .07, { at: .05, wet: 1 }); this.tone('sine', b * 3, .2, .04, { at: .09 }); }
  bell() { for (const [r, v, l] of [[1, .24, 2.4], [2.02, .14, 1.7], [2.8, .1, 1.1], [5.2, .05, .5]]) this.tone('sine', 620 * r, l, v, { wet: 1 }); }
  turn(r) { this.tone('sine', r ? 900 : 240, .5, .2, { f2: r ? 200 : 960, wet: 1 }); this.tone('triangle', r ? 1350 : 360, .5, .06, { f2: r ? 300 : 1440, wet: 1 }); }
  die(how) { this.tone('triangle', 520, .5, .25, { f2: 90 }); this.tone('sine', 260, .5, .2, { f2: 60 }); this.nz(this.sfx, .3, 'lowpass', how === 'fire' ? 3000 : 1200, 1, .25, { f2: 150 }); }
  win() { const r = this.song.ch[0][1]; [0, 4, 7, 12, 16, 19].forEach((d, i) => this.tone('sine', N(r + 12 + d), 1.3, .12, { at: i * .07, wet: 1 })); this.tone('triangle', N(r), 1.6, .12, { wet: 1 }); this.nz(this.sfx, 1.2, 'highpass', 5000, .6, .05, { att: .5 }); }
  tap() { this.tone('sine', 700, .07, .09, { f2: 900 }); this.nz(this.sfx, .02, 'highpass', 3000, 1, .05); }
  no() { this.tone('triangle', 180, .14, .14, { f2: 130 }); }
}
