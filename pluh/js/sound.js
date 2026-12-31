// All sound is made here, there are no files. Every number has its own note; a full drop is the chord they all were waiting for.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36], CHORDS = [[0, 4, 7, 14], [-3, 0, 4, 7], [5, 9, 12, 16], [-5, 2, 7, 11]], ROOT = 60;
const hz = n => 440 * 2 ** ((n - 69) / 12);

export class Sound {
  constructor() { this.vol = { music: 1, fx: 1 }; this.ok = false; this.key = 0; this.style = 'pool'; this.heat = 0; this.tick = 0; this.at = 0; this.lastPick = 0; }
  // must be called while a finger is being lifted, phones allow it only then
  start() {
    if (this.ok) { if (this.x.state !== 'running') this.x.resume?.(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      const x = this.x = new C({ latencyHint: 'interactive' }), g = v => { const n = x.createGain(); n.gain.value = v; return n; }; const c = x.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 4; c.attack.value = .004; c.release.value = .18; this.out = g(.9); this.out.connect(c); c.connect(x.destination);
      this.mus = g(this.vol.music); this.sfx = g(this.vol.fx); this.duck = g(1); this.mus.connect(this.duck); this.duck.connect(this.out); this.sfx.connect(this.out); const len = Math.floor(x.sampleRate * 1.9), ir = x.createBuffer(2, len, x.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.55 - .4 * k); d[i] = lp * (1 - k) ** 2.6; } } const r = x.createConvolver(); r.buffer = ir; this.wet = g(.34); this.wet.connect(r); r.connect(this.out);
      const nl = x.sampleRate, nb = this.noise = x.createBuffer(1, nl, nl), nd = nb.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1; this.ok = true; if (x.state !== 'running') x.resume?.(); this.at = x.currentTime + .1; this.timer = setInterval(() => this.play(), 40);
    } catch { this.ok = false; }
  }
  volume(k, v) { this.vol[k] = v; if (this.ok) (k === 'music' ? this.mus : this.sfx).gain.setTargetAtTime(v, this.x.currentTime, .04); }
  hush(on) { if (!this.ok) return; on ? this.x.suspend?.() : this.x.resume?.(); }

  // ---- voices
  tone(f, t, o = {}) { // a sine with a bent beginning: bubbles, bells, basses
    const x = this.x, s = x.createOscillator(), g = x.createGain(), v = o.v ?? .2, d = o.d ?? .3; s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.from || f, t); if (o.from) s.frequency.exponentialRampToValueAtTime(f, t + (o.bend || .07)); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(g); g.connect(o.bus || this.sfx); if (o.wet !== 0) { const w = x.createGain(); w.gain.value = o.wet ?? .5; g.connect(w); w.connect(this.wet); } s.start(t); s.stop(t + d + .05); return s;
  }
  hiss(t, d, f, o = {}) { const x = this.x, s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; s.loop = true; b.type = o.type || 'bandpass'; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); b.Q.value = o.q ?? 1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v ?? .2, t + (o.a || .003)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(o.bus || this.sfx); if (o.wet) { const w = x.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(this.wet); } s.start(t, Math.random() * .8); s.stop(t + d + .05); }
  bell(n, t, v = .16, bus) { let f = hz(ROOT + this.key + n); while (f > 2300) f /= 2; const b = bus || this.sfx; this.tone(f, t, { v, d: 1.1, bus: b }); this.tone(f * 3.01, t, { v: v * .22, d: .28, bus: b }); this.tone(f * 6.2, t, { v: v * .07, d: .09, bus: b, wet: 0 }); }
  bubble(t, f, v = .12, d = .07) { this.tone(f * 1.9, t, { from: f, bend: d, v, d: d * 1.5, wet: .35 }); }
  // the note of a number: the fuller the drop, the higher
  note(f) { const i = Math.max(0, Math.min(SCALE.length - 1, Math.round(Math.abs(f) * 9))); return SCALE[i]; }
  now() { return this.x.currentTime + .002; }

  // ---- what happens on the water
  water(u = .5) { if (!this.ok) return; const t = this.now(); this.bubble(t, 480 + u * 500, .07, .05); this.bubble(t + .035, 760 + Math.random() * 400, .04, .04); }
  tap() { if (this.ok) { const t = this.now(); this.bubble(t, 520, .12, .05); } }
  pick(f) { if (!this.ok) return; const t = this.now(); this.tone(hz(ROOT + this.key + 12 + this.note(f)), t, { from: hz(ROOT + this.key + this.note(f)), bend: .06, v: .11, d: .16 }); }
  near(f) { if (!this.ok || this.x.currentTime - this.lastPick < .06) return; this.lastPick = this.x.currentTime; this.tone(hz(ROOT + this.key + 12 + this.note(f)), this.now(), { v: .05, d: .12 }); }
  drop() { if (this.ok) { const t = this.now(); this.bubble(t, 300, .09, .06); } }
  bump(v, f = .5) { if (this.ok) this.tone(150 - 60 * Math.min(1, f), this.now(), { from: 260 - 80 * Math.min(1, f), bend: .04, v: .05 + .10 * v, d: .09, wet: .1 }); }
  join(a, b, s) { if (!this.ok) return; const t = this.now(); this.tone(hz(ROOT + this.key + this.note(s)), t, { from: hz(ROOT + this.key - 12 + this.note(Math.min(Math.abs(a), Math.abs(b)))), bend: .10, v: .26, d: .34 }); this.bubble(t + .02, 340, .16, .08); this.bubble(t + .08, 620, .09, .06); if (Math.abs(s - 1) > .001) this.bell(this.note(s) + 12, t + .07, .08); }
  cut(a, b) { if (!this.ok) return; const t = this.now(); this.hiss(t, .10, 2600, { to: 7400, v: .22, q: 1.4 }); this.tone(190, t, { from: 420, bend: .05, v: .16, d: .10, wet: .1 }); this.bell(this.note(a) + 12, t + .05, .11); this.bell(this.note(b) + 12, t + .12, .11); }
  burst(k = 1) {
    if (!this.ok) return; const t = this.now(), up = SCALE[Math.min(SCALE.length - 1, (k - 1) * 1)]; this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(.55, t, .01); this.duck.gain.setTargetAtTime(1, t + .14, .16);
    this.tone(62, t, { from: 190, bend: .09, v: .5, d: .26, wet: .1 }); this.hiss(t, .30, 1500, { to: 5200, v: .28, q: .5, wet: .5 }); this.hiss(t, .06, 5200, { v: .2, q: .8 }); for (let i = 0; i < 7; i++) this.bubble(t + .02 + Math.random() * .24, 500 + Math.random() * 1500, .07, .03 + Math.random() * .04);
    [0, 4, 7, 12].forEach((n, i) => this.bell(n + 12 + (k > 1 ? up - (up > 12 ? 12 : 0) : 0), t + .03 + i * .045, .13)); if (k > 2) this.bell(24 + up % 12, t + .24, .09);
  }
  poof() { if (this.ok) { const t = this.now(); this.hiss(t, .35, 900, { to: 240, v: .16, q: .7, wet: .6 }); this.tone(hz(ROOT + this.key), t, { to: hz(ROOT + this.key - 12), v: .12, d: .4 }); } }
  ice() { if (this.ok) { const t = this.now(); for (const [i, f] of [2637, 3520, 4186].entries()) this.tone(f, t + i * .022, { v: .055, d: .20 }); } }
  melt() { if (this.ok) { const t = this.now(); [16, 19, 24, 28].forEach((n, i) => this.bell(n, t + i * .05, .07)); } }
  no() { if (this.ok) { const t = this.now(); this.tone(140, t, { from: 185, bend: .09, v: .2, d: .16, type: 'triangle', wet: .1 }); this.tone(118, t + .09, { from: 160, bend: .09, v: .18, d: .18, type: 'triangle', wet: .1 }); } }
  undo() { if (this.ok) { const t = this.now(); this.tone(300, t, { from: 760, bend: .14, v: .12, d: .18 }); this.hiss(t, .16, 2400, { to: 700, v: .07, q: 1 }); } }
  win() { if (this.ok) { const t = this.now() + .10; [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.bell(n + 12, t + i * .075, .12)); this.tone(hz(ROOT + this.key - 24), t, { v: .25, d: .9 }); } }
  step(n) { if (this.ok) this.bell(12 + SCALE[n % 10], this.now(), .09); }
  end() { if (this.ok) { const t = this.now(); [12, 9, 7, 4, 0].forEach((n, i) => this.bell(n, t + i * .13, .12)); this.tone(48, t, { from: 130, bend: .7, v: .4, d: 1.1 }); } }
  heart(v = 1) { if (this.ok) { const t = this.now(); this.tone(46, t, { from: 74, bend: .05, v: .5 * v, d: .14, wet: 0 }); this.tone(42, t + .19, { from: 66, bend: .05, v: .36 * v, d: .14, wet: 0 }); } }
  // breathing: the sea comes in and goes out
  breath(inn, d) { if (!this.ok) return; const x = this.x, t = this.now(), s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(inn ? 260 : 900, t); f.frequency.linearRampToValueAtTime(inn ? 900 : 220, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(inn ? .13 : .13, t + d * (inn ? .85 : .2)); g.gain.linearRampToValueAtTime(.0001, t + d); s.connect(f); f.connect(g); g.connect(this.sfx); g.connect(this.wet); s.start(t); s.stop(t + d + .1); this.tone(hz(inn ? 48 : 43), t, { v: .10, d: d * .95, a: d * .4 }); return () => { try { g.gain.setTargetAtTime(0, x.currentTime, .1); s.stop(x.currentTime + .5); } catch { /* already over */ } }; }

  // ---- music: made on the spot, calm in the pool; in the rain every combo brings one more player into the band
  play() {
    if (!this.ok || this.x.state !== 'running') return; const x = this.x, rain = this.style === 'rain', quiet = this.style === 'breath', bpm = rain ? 104 + Math.min(20, this.heat * 3) : 76, six = 60 / bpm / 4; if (this.at < x.currentTime) this.at = x.currentTime + .05;
    while (this.at < x.currentTime + .16) { const s = this.tick % 64, t = this.at + (s % 2 ? six * .14 : 0), c = CHORDS[Math.floor(s / 16) % 4], q = s % 16; if (!quiet) this.beat(s, q, t, c, rain, six); this.tick++; this.at += six; }
  }
  beat(s, q, t, c, rain, six) {
    const m = this.mus, k = ROOT + this.key, h = this.heat; if (q === 0) for (const [i, n] of c.entries()) this.pad(hz(k + n - (i ? 0 : 12)), t, six * 17, rain ? .020 : .042);
    const pat = rain ? [0, 3, 6, 8, 11, 14] : [0, 4, 6, 10, 14]; if (pat.includes(q) && Math.random() < (rain ? .9 : .72)) { const n = c[(s * 5 + (q >> 1)) % 4] + (Math.random() < .35 ? 12 : 0); this.bell(n, t, (rain ? .050 : .078) * (q ? .8 : 1), m); }
    if (q === 0 || q === 10 || (rain && q === 6)) this.tone(hz(k + c[0] - 24), t, { v: rain ? .20 : .13, d: six * 4, bus: m, wet: .1 });
    if (rain) { if (q % 4 === 0) this.tone(48, t, { from: 130, bend: .05, v: .30, d: .16, bus: m, wet: 0 }); if (h > 0 && q % 4 === 2) this.hiss(t, .04, 8200, { type: 'highpass', v: .055, bus: m }); if (h > 1 && q % 2) this.hiss(t, .025, 9000, { type: 'highpass', v: .03, bus: m }); if (h > 2 && q % 8 === 4) this.hiss(t, .12, 1900, { v: .13, q: .8, bus: m, wet: .4 }); if (h > 3 && q % 2 === 0) this.tone(hz(k + 24 + SCALE[(s * 3 + q) % 6]), t, { type: 'triangle', v: .035, d: .10, bus: m }); }
  }
  pad(f, t, d, v) { const x = this.x, g = x.createGain(), l = x.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d); for (const q of [-5, 6]) { const s = x.createOscillator(); s.type = 'sawtooth'; s.frequency.value = f; s.detune.value = q; s.connect(l); s.start(t); s.stop(t + d + .05); } l.connect(g); g.connect(this.mus); const w = x.createGain(); w.gain.value = .5; g.connect(w); w.connect(this.wet); }
}
