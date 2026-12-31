// Voices and music, all made here. A laugh is built the way a throat does it: a buzzing cord, a breath, and the shape of a mouth.
const VOWEL = { a: [[820, 1], [1300, .55], [2700, .22]], i: [[340, 1], [2350, .5], [3100, .35]], o: [[500, 1], [900, .6], [2500, .12]], e: [[540, 1], [1900, .5], [2650, .25]] }, STEP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28], hz = n => 440 * 2 ** ((n - 69) / 12), RATE = 24000;
// one laugh as a row of numbers: f pitch, v vowel, size of the head, n syllables, pace in syllables a second
export function laugh({ f = 260, v = 'a', size = 1.15, n = 5, pace = 7, noise = 1 }, rnd = Math.random) {
  const len = Math.round(RATE * (n / pace + .16)), out = new Float32Array(len), bank = VOWEL[v].map(([q, g]) => { const w = 2 * Math.PI * Math.min(q * size, RATE * .45) / RATE, r = Math.exp(-Math.PI * (70 + q * .06) / RATE); return { a: 2 * r * Math.cos(w), b: -r * r, g: g * (1 - r) * 2.2, y: 0, z: 0 }; }); let ph = 0, top = 0;
  for (let i = 0; i < len; i++) {
    const t = i / RATE, s = t * pace, k = Math.min(n - 1, Math.floor(s)), u = s - k, live = s < n + .9 ? 1 : 0, fall = 1 - k / n * .55; const h = u < .34 ? Math.sin(u / .34 * Math.PI) : 0, vo = u > .24 ? Math.min(1, (u - .24) * 9) * Math.exp(-(u - .24) * 2.6) : 0; const f0 = f * (1.12 - .05 * k) * (1 + .10 * Math.exp(-Math.max(0, u - .24) * 7)) * (1 + .012 * Math.sin(t * 38)); ph += f0 / RATE; ph -= Math.floor(ph);
    const cord = (ph < .42 ? Math.sin(ph / .42 * Math.PI) ** 2 : 0) - .21, x = (cord * vo * 1.5 + (rnd() * 2 - 1) * (h * .16 + vo * .025) * noise) * fall * live; let y = 0; for (const q of bank) { const o = x + q.a * q.y + q.b * q.z; q.z = q.y; q.y = o; y += o * q.g; } out[i] = y; top = Math.max(top, Math.abs(y));
  } const edge = RATE * .02; for (let i = 0; i < len; i++) out[i] *= .9 / (top || 1) * Math.min(1, (len - i) / edge); return out;
}
export class Sound {
  constructor() { this.vol = { music: 1, fx: 1 }; this.ok = false; this.tick = 0; this.at = 0; this.mood = 0; this.party = 0; }
  // must be called while a finger is being lifted, phones allow it only then
  start() {
    if (this.ok) { if (this.x.state !== 'running') this.x.resume?.(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      const x = this.x = new C({ latencyHint: 'interactive' }), g = v => { const n = x.createGain(); n.gain.value = v; return n; }, c = x.createDynamicsCompressor(); c.threshold.value = -15; c.ratio.value = 5; c.attack.value = .004; c.release.value = .16; this.out = g(.85); this.out.connect(c); c.connect(x.destination); this.mus = g(this.vol.music); this.sfx = g(this.vol.fx); this.duck = g(1); this.mus.connect(this.duck); this.duck.connect(this.out); this.sfx.connect(this.out);
      const len = Math.floor(x.sampleRate * 1.1), ir = x.createBuffer(2, len, x.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.6 - .4 * k); d[i] = lp * (1 - k) ** 3; } } const r = x.createConvolver(); r.buffer = ir; this.wet = g(.30); this.wet.connect(r); r.connect(this.out); const nl = x.sampleRate; this.noise = x.createBuffer(1, nl, nl); const nd = this.noise.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
      this.throats = []; for (const [v, size] of [['a', 1.12], ['i', 1.25], ['o', 1.0], ['e', 1.2]]) for (const m of [48, 55, 62, 69, 75]) { const f = hz(m); for (const n of [4, 6]) { const d = laugh({ f, v, size: size * (.92 + (m - 48) * .011), n, pace: 5 + (m - 48) * .045 + (n === 6 ? .5 : 0) }), b = x.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); this.throats.push({ b, m, v, n }); } }
      this.ok = true; if (x.state !== 'running') x.resume?.(); this.at = x.currentTime + .1; setInterval(() => this.play(), 40);
    } catch { this.ok = false; }
  }
  volume(k, v) { this.vol[k] = v; if (this.ok) (k === 'music' ? this.mus : this.sfx).gain.setTargetAtTime(v, this.x.currentTime, .04); }
  hush(on) { if (!this.ok) return; on ? this.x.suspend?.() : this.x.resume?.(); }
  now() { return this.x.currentTime + .002; }
  tone(f, t, o = {}) { const x = this.x, s = x.createOscillator(), g = x.createGain(), v = o.v ?? .2, d = o.d ?? .3; s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.from || f, t); if (o.from) s.frequency.exponentialRampToValueAtTime(f, t + (o.bend || .07)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(g); g.connect(o.bus || this.sfx); if (o.wet) { const w = x.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(this.wet); } s.start(t); s.stop(t + d + .05); return s; }
  hiss(t, d, f, o = {}) { const x = this.x, s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; s.loop = true; b.type = o.type || 'bandpass'; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); b.Q.value = o.q ?? 1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v ?? .2, t + (o.a || .003)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(o.bus || this.sfx); if (o.wet) { const w = x.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(this.wet); } s.start(t, Math.random() * .8); s.stop(t + d + .05); }

  // ---- people. note: how far the wave has run, who: a number from 0 to 1 that never changes for one person
  ha(note = 0, who = .5, v = .4, type = 'n', pan = 0, long = false, t = 0) {
    if (!this.ok) return; const x = this.x, low = type === 'g', loud = type === 'l'; let m = (low ? 43 : 55) + STEP[note < 8 ? note : 5 + note % 4] * (low ? .5 : 1) + (who > .66 ? 7 : who < .2 && !low ? -5 : 0); m = Math.max(43, Math.min(76, Math.round(m))); const vow = low ? 'o' : 'aieo'[Math.floor(who * 3.99)], c = this.throats.filter(q => q.v === (loud ? 'a' : vow) && q.n === (long ? 6 : 4)).sort((a, b) => Math.abs(a.m - m) - Math.abs(b.m - m))[0]; const s = x.createBufferSource(), g = x.createGain(); s.buffer = c.b; s.playbackRate.value = 2 ** ((m - c.m) / 12); g.gain.value = v * (loud ? 1.5 : vow === 'i' ? .75 : 1); s.connect(g); let end = g; if (x.createStereoPanner) { const p = x.createStereoPanner(); p.pan.value = pan * .7; g.connect(p); end = p; } end.connect(this.sfx); const w = x.createGain(); w.gain.value = .35; end.connect(w); w.connect(this.wet); s.start(this.now() + t);
    this.duck.gain.setTargetAtTime(.45, x.currentTime, .02); this.duck.gain.setTargetAtTime(1, x.currentTime + .5 + t, .3);
  }
  // everybody at once, in one chord
  chorus(n = 12, d = 1.5) { if (!this.ok) return; const chord = [0, 2, 3, 5, 7, 8, 10]; for (let i = 0; i < Math.min(18, 5 + n); i++) this.ha(chord[i % 7] % 10, (i * .381) % 1, .15, i % 9 === 8 ? 'g' : 'n', (i % 5 - 2) / 2, true, Math.random() * d * .7); for (let i = 0; i < 16; i++) this.hiss(this.now() + .1 + Math.random() * d, .05, 1300 + Math.random() * 1200, { v: .10, q: 1.2, wet: .4 }); }
  win() { if (!this.ok) return; const t = this.now(); [[0, 60], [.11, 64], [.22, 67], [.36, 72]].forEach(([a, n], i) => { for (const [q, v] of [[0, .13], [7, .05], [12, .06]]) this.tone(hz(n + q), t + a, { type: 'triangle', v, d: i === 3 ? .8 : .2, wet: .5 }); }); this.tone(hz(36), t + .36, { v: .3, d: .6 }); this.hiss(t + .36, .7, 6500, { type: 'highpass', v: .10, wet: .4 }); }
  pop(k = 0) { if (this.ok) this.tone(hz(72 + STEP[k % 8]), this.now(), { from: hz(60 + STEP[k % 8]), bend: .04, v: .13, d: .10 }); }
  tap() { if (this.ok) this.tone(520, this.now(), { from: 300, bend: .03, v: .14, d: .07 }); }
  turn(d = 0) { if (this.ok) { const t = this.now(), f = [330, 247, 294, 392][d] || 330; this.tone(f * 1.5, t, { type: 'triangle', from: f * .8, bend: .09, v: .17, d: .14, wet: .2 }); this.hiss(t, .07, 1400, { to: 3000, v: .05 }); } }
  joke() { if (!this.ok) return; const t = this.now(); for (let i = 0; i < 5; i++) this.tone(260 + Math.random() * 240, t + i * .045, { type: 'triangle', v: .09, d: .05, from: 220 + Math.random() * 300, bend: .03 }); }
  no() { if (this.ok) { const t = this.now(); this.tone(120, t, { type: 'triangle', from: 170, bend: .09, v: .2, d: .15 }); this.tone(100, t + .10, { type: 'triangle', from: 150, bend: .09, v: .18, d: .17 }); } }
  // the last laughs run out, and somebody coughs
  aww() { if (this.ok) { const t = this.now(); [[0, 311], [.17, 294], [.34, 277], [.52, 233]].forEach(([a, f], i) => this.tone(f, t + a, { type: 'sawtooth', from: f * 1.03, bend: .05, v: .055, d: i === 3 ? .55 : .17, wet: .4 })); } }
  hushAll() { if (!this.ok) return; const t = this.now(); for (let i = 0; i < 9; i++) this.tone(2350 + (i % 2) * 260, t + i * .032, { v: .11, d: .05 }); this.hiss(t + .30, .62, 6200, { type: 'highpass', v: .30, a: .05, q: .7, wet: .2 }); this.duck.gain.setTargetAtTime(.02, t, .01); this.duck.gain.setTargetAtTime(1, t + 1.5, .3); }
  tock(k) { if (this.ok) this.tone(k ? 1100 : 820, this.now(), { v: .12, d: .05 }); }
  end() { if (this.ok) { const t = this.now(); this.hiss(t, 1.3, 700, { v: .22, q: .5, wet: .6 }); [48, 55, 60, 64].forEach((n, i) => this.tone(hz(n), t + i * .03, { type: 'triangle', v: .12, d: 1.1, wet: .4 })); } }

  // ---- music: a tiptoeing bass and snapping fingers; when the crowd laughs it becomes a street band
  play() { if (!this.ok || this.x.state !== 'running') return; const x = this.x, bpm = this.party ? 126 : 108, six = 60 / bpm / 4; if (this.at < x.currentTime) this.at = x.currentTime + .05; while (this.at < x.currentTime + .16) { const s = this.tick % 64; this.beat(s, s % 16, this.at + (s % 2 ? six * .30 : 0), six); this.tick++; this.at += six; } }
  beat(s, q, t, six) {
    const m = this.mus, bar = Math.floor(s / 16), root = [45, 45, 50, 40][bar], line = [0, null, null, 3, null, null, 5, null, 6, null, null, 7, null, null, 3, null][q], up = this.party; const pluck = (n, v, d) => { this.tone(hz(n), t, { type: 'triangle', v, d, bus: m, from: hz(n) * 1.02, bend: .03 }); this.tone(hz(n), t, { v: v * .7, d: d * 1.2, bus: m }); };
    if (line !== null && !(bar === 3 && q > 10)) pluck(root - 12 + (up && line === 3 ? 4 : line === 6 && up ? 7 : line), .17, six * 2.6); if (q === 4 || q === 12) { this.hiss(t, .045, 2300, { v: .15, q: 2.2, bus: m, wet: .5 }); this.hiss(t + .008, .03, 1500, { v: .09, q: 3, bus: m }); }
    const tune = [[0, 72], [3, 75], [6, 74], [22, 69], [24, 72], [27, 71], [32, 77], [35, 76], [38, 74], [40, 72], [50, 68], [52, 71], [56, 76]].find(([a]) => a === s); if (tune && Math.floor(this.tick / 64) % 2) { this.tone(hz(tune[1] + (up ? 0 : 0)), t, { type: 'triangle', v: .055, d: .16, bus: m, wet: .6 }); this.tone(hz(tune[1] + 12), t, { v: .02, d: .07, bus: m }); }
    if (up) { if (q % 8 === 0) this.tone(50, t, { from: 130, bend: .05, v: .26, d: .14, bus: m }); if (q % 4 === 2) this.hiss(t, .03, 8000, { type: 'highpass', v: .05, bus: m }); if (q % 8 === 6) for (const n of [0, 4, 7]) this.tone(hz(root + 12 + n), t, { type: 'sawtooth', v: .018, d: .10, bus: m }); }
  }
}
