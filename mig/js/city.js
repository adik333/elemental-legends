// The town is the map. It stands still like everything else: a touch wakes it for a while, a finished level for good.
import { MODE, Sheet } from './gl.js';
import { PAL, common, backdrop, shape, line, oval, box, gear, hex, INK, reseed, rnd } from './art.js';
const { obj, world, dial, glow, lens, flat } = MODE, PI = Math.PI, D = 16, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const poly = (c, pts, fill, a = 1) => { c.globalAlpha = a; c.fillStyle = fill; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.fill(); c.globalAlpha = 1; };
const dot = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

// where the ten lamps of a part of the town hang
export const node = n => { const k = Math.floor(n / 10), i = n % 10, top = (4 - k) * D; return { x: 5 + 3.2 * Math.sin(i * 1.12 + k * 1.7 + .4), y: top + D - 1.7 - i * 1.42 }; };

// things that live in the town: kind, x, y inside their part, size
const LIFE = [
  [['laundry', 2.7, 12.7, 1], ['laundry', 7.1, 8.4, .9], ['bird', 6.2, 4.5, 1], ['bird', 3.2, 4.1, .8], ['bird', 7.4, 1.6, .9], ['smoke', 1.1, 7, 1], ['smoke', 9, 11, 1], ['vane', 9.1, 7.6, 1], ['cat', 1.3, 11, 1], ['man', 4.4, 14.2, 1, 'sweep']],
  [['swing', 7.9, 11, 1], ['pin', 1.2, 13.4, 1], ['pin', 4.6, 6.4, .8], ['fly', 5, 10.7, 1], ['fly', 8.3, 4, .9], ['fly', 6.2, 13.4, .8], ['bush', 1.7, 7.6, 1], ['bush', 9, 13.3, .8], ['bird', 6.2, 2.6, .8], ['man', 1, 9.6, 1, 'garden']],
  [['boat', 7.4, 12.3, 1.2], ['boat', 2.5, 9, .9], ['bird', 3.6, 2.4, 1], ['bird', 7.6, 5.6, .8], ['bird', 8.4, 3.8, .9], ['snow', 5, 6, 1], ['man', 8.8, 14.2, 1, 'wave'], ['man', 5.8, 13.9, 1, 'skate'], ['fire', 1, 14.6, 1]],
  [['dance', 4.2, 11.3, 1.1], ['man', 1.5, 11.6, 1, 'rain'], ['man', 8.8, 8.3, .9, 'fiddle'], ['fount', 8.4, 14, 1], ['lamps', 5, 3.6, 1], ['bird', 2.6, 2.6, .7], ['cat', 1.2, 5.2, 1]],
  [['gear', 1.6, 12.6, 1.5], ['gear', 3.05, 13.9, 1], ['gear', 8.6, 9.3, 1.6], ['pend', 5.1, 14, 1], ['owl', 1, 6.4, 1], ['star', 9, 2.6, 1], ['star', 5.2, 5, .8], ['star', 1.2, 4.2, .7], ['clock', 5, -1.1, 1]],
];

function folk(c, o) { // small people in big coats
  const { coat, hat, skin = '#ffd9b5' } = o;
  for (const x of [-.12, .12]) shape(c, box(x - .07, .42, x + .09, .56, .04), '#4a3550', { w: .03, brush: 0 });
  shape(c, [[-.14, -.12], [.14, -.12], [.27, .3], [.25, .46], [-.25, .46], [-.27, .3]], coat, { w: .04, in: q => poly(q, [[.02, -.2], [.4, -.2], [.4, .6], [.06, .6]], '#301030', .18) });
  shape(c, oval(0, -.28, .2, .2, 12), skin, { w: .04, j: .003, brush: 0 }); dot(c, -.07, -.28, .022, INK); dot(c, .07, -.28, .022, INK); line(c, [[-.045, -.2], [0, -.18], [.045, -.2]], .022, INK, 0); c.globalAlpha = .5; dot(c, -.12, -.22, .035, '#ff8a70'); dot(c, .12, -.22, .035, '#ff8a70'); c.globalAlpha = 1;
  if (hat === 'top') { shape(c, box(-.15, -.72, .15, -.42, .02), '#3a3148', { w: .035 }); shape(c, box(-.26, -.45, .26, -.39, .02), '#3a3148', { w: .035 }); }
  if (hat === 'straw') { shape(c, [[-.36, -.38], [0, -.46], [.36, -.38], [0, -.33]], '#ffd76a', { w: .035 }); shape(c, [[-.17, -.42], [-.1, -.6], [.1, -.6], [.17, -.42]], '#ffd76a', { w: .035 }); }
  if (hat === 'wool') { shape(c, [[-.21, -.34], [-.18, -.5], [0, -.56], [.18, -.5], [.21, -.34]], '#e2483d', { w: .035 }); dot(c, 0, -.6, .07, INK); dot(c, 0, -.6, .045, '#fff'); }
  if (hat === 'bow') { shape(c, [[-.2, -.3], [-.2, -.46], [0, -.52], [.2, -.46], [.2, -.3], [.1, -.4], [-.1, -.4]], '#8b4a2f', { w: .035 }); shape(c, [[.02, -.5], [.16, -.62], [.18, -.44]], '#e2483d', { w: .03, brush: 0 }); }
}

export class City {
  constructor(p, sound) { this.p = p; this.snd = sound; this.sheet = new Sheet(72, 2048); this.cam = 0; this.vel = 0; this.tex = []; this.sk = []; this.light = null; this.r = 0; this.lx = this.ly = 0; this.t = 0; this.things = LIFE.flatMap((l, k) => l.map(([kind, x, y, s, a]) => ({ kind, x, y: y + (4 - k) * D, s, a, k, t: rnd() * 5, life: 0 }))); this.grow = 0; this.fx = []; this.from = null; }
  // state: done(n), open(n), sparks(n), cur
  set(state) { this.s = state; }
  layout(W, H, dpr, top, bottom) {
    this.W = W; this.H = H; this.dpr = dpr; this.u = Math.min(W / 10, 64); this.cx = -(W / this.u - 10) / 2; this.vh = H / this.u; this.top = top / this.u; this.bot = bottom / this.u;
    const px = clamp(this.u * dpr, 44, 104); if (this.sheet.px !== px || !this.ready) { this.sheet.px = px; this.paint(); } for (let k = 0; k < 5; k++) { this.p.drop(this.tex[k]); this.p.drop(this.sk[k]); this.tex[k] = this.sk[k] = null; } this.scroll(0);
  }
  paint() {
    const S = this.sheet; S.reset(); common(S); reseed(5); this.ready = true;
    for (let k = 0; k < 5; k++) { const P = PAL[k]; S.add('lamp' + k, 1.3, 1.3, c => { shape(c, oval(0, 0, .5, .5, 18), '#fff7e2', { w: .06, j: .004, brush: 0, in: q => { poly(q, [[.1, -.6], [.6, -.6], [.6, .6], [-.4, .6], [.2, .2]], P.cap, .16); } }); shape(c, oval(0, 0, .39, .39, 16), [P.cap, '#ef4f86', '#3f78c4', '#2fa79b', '#6a58b8'][k], { w: .035, j: .003, brush: 8 }); }); }
    S.add('lampOff', 1.3, 1.3, c => { shape(c, oval(0, 0, .46, .46, 18), '#f7f4ee', { w: .05, j: .004, brush: 0 }); });
    S.add('halo', 1.6, 1.6, c => { c.strokeStyle = '#ffffff'; c.lineWidth = .05; c.setLineDash([.16, .1]); c.beginPath(); c.arc(0, 0, .68, 0, 7); c.stroke(); });
    S.add('lock', .5, .5, c => { line(c, [[-.09, 0], [-.09, -.1], [0, -.17], [.09, -.1], [.09, 0]], .05); shape(c, box(-.14, -.02, .14, .19, .03), '#8a819c', { w: .035, brush: 0 }); });
    for (let i = 1; i <= 10; i++) for (const [n, col] of [['n', '#fff'], ['m', INK]]) S.add(n + i, .9, .6, c => { c.fillStyle = col; c.font = '800 .46px Shantell, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.scale(.01, .01); c.font = '800 46px Shantell, sans-serif'; c.fillText(i, 0, 3); c.restore(); });
    S.add('mini', .34, .34, c => shape(c, Array.from({ length: 8 }, (_, i) => { const a = i / 8 * PI * 2 - PI / 2, r = i % 2 ? .055 : .145; return [Math.cos(a) * r, Math.sin(a) * r]; }), '#ffcf3a', { w: .03, j: 0, brush: 0 }));
    S.add('miniOff', .34, .34, c => shape(c, Array.from({ length: 8 }, (_, i) => { const a = i / 8 * PI * 2 - PI / 2, r = i % 2 ? .05 : .12; return [Math.cos(a) * r, Math.sin(a) * r]; }), '#ffffff', { w: .025, j: 0, brush: 0, ink: '#8a819c' }));
    S.add('bank', 7, 2.6, c => { for (let i = 0; i < 9; i++) { const x = -2.9 + i * .72, y = Math.sin(i * 1.7) * .22, r = .62 + .18 * Math.sin(i * 2.3); shape(c, oval(x, y, r, r * .8, 14), '#fffdf6', { w: .045, ink: '#b9b4c6', brush: 5 }); } c.fillStyle = '#fffdf6'; for (let i = 0; i < 9; i++) { const x = -2.9 + i * .72; c.beginPath(); c.ellipse(x, .1, .6, .42, 0, 0, 7); c.fill(); } poly(c, [[-3, .3], [3, .3], [2.6, .62], [-2.6, .62]], '#d8e2f0', .5); });
    // the living
    ['#e2483d', '#ffcf3a', '#58bccb', '#fff6e2'].forEach((q, i) => S.add('shirt' + i, .7, .8, c => shape(c, i % 2 ? [[-.16, -.3], [.16, -.3], [.18, .28], [.03, .28], [0, -.02], [-.03, .28], [-.18, .28]] : [[-.14, -.3], [.14, -.3], [.3, -.14], [.2, -.02], [.15, -.06], [.16, .26], [-.16, .26], [-.15, -.06], [-.2, -.02], [-.3, -.14]], q, { w: .035 })));
    S.add('birdB', .8, .5, c => { shape(c, [[-.3, .02], [-.1, -.1], [.12, -.1], [.22, -.02], [.32, .02], [.2, .07], [0, .12], [-.2, .08]], '#fffaf0', { w: .035 }); dot(c, .15, -.02, .02, INK); });
    S.add('wing', .5, .5, c => shape(c, [[0, .02], [-.12, -.2], [-.02, -.18], [.1, 0]], '#dfe7f2', { w: .035, brush: 0 }));
    S.add('vane', 1, 1, c => { line(c, [[0, .45], [0, -.1]], .05); shape(c, [[-.3, -.14], [.18, -.14], [.18, -.24], [.36, -.09], [.18, .06], [.18, -.04], [-.3, -.04]], '#ffcf3a', { w: .035 }); });
    S.add('catB', 1, .8, c => { shape(c, [[-.26, .32], [-.24, 0], [-.1, -.1], [0, -.14], [.02, -.32], [.1, -.22], [.2, -.22], [.28, -.33], [.31, -.06], [.24, .06], [.26, .32]], '#5a4d72', { w: .04 }); dot(c, .11, -.1, .025, '#ffe08a'); dot(c, .22, -.1, .025, '#ffe08a'); });
    S.add('pin', 1.1, 1.1, c => { for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; shape(c, [[0, 0], [Math.cos(a) * .42, Math.sin(a) * .42], [Math.cos(a + .55) * .3, Math.sin(a + .55) * .3]], ['#ef4f86', '#ffcf3a', '#58bccb'][i % 3], { w: .035 }); } shape(c, oval(0, 0, .07, .07, 8), '#fff', { w: .03, j: 0, brush: 0 }); });
    S.add('flyW', .4, .5, c => { shape(c, [[0, 0], [.13, -.2], [.18, -.04], [.04, .02], [.14, .12], [.06, .18]], '#ff9a3d', { w: .03, brush: 0 }); });
    S.add('bush', 1.4, 1.3, c => { shape(c, oval(0, .05, .52, .46, 12), '#58a84a', { w: .045 }); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .1 + i * .05; shape(c, oval(Math.cos(a) * r, Math.sin(a) * r, .075, .075, 7), ['#ef4f86', '#fff', '#ffcf3a'][i % 3], { w: .025, brush: 0 }); } });
    S.add('boat', 1.6, 1.6, c => { line(c, [[0, .3], [0, -.7]], .05); shape(c, [[.05, -.68], [.52, .1], [.05, .14]], '#fff6ea', { w: .04 }); shape(c, [[-.05, -.5], [-.4, .1], [-.05, .14]], '#ff8f5a', { w: .04 }); shape(c, [[-.62, .24], [.66, .24], [.46, .56], [-.42, .56]], '#b8453d', { w: .045, in: q => poly(q, [[-1, .24], [1, .24], [1, .34], [-1, .34]], '#fff', .6) }); });
    S.add('gearA', 2.1, 2.1, c => gear(c, 0, 0, .9, '#d98a5e', '#91443f', 10));
    S.add('bob', .8, 2.4, c => { line(c, [[0, -1.1], [0, .7]], .05); shape(c, oval(0, .8, .26, .26, 14), '#ffcf3a', { w: .045 }); });
    S.add('owl', .9, .9, c => { shape(c, [[-.24, .32], [-.28, -.1], [-.24, -.34], [-.1, -.24], [.1, -.24], [.24, -.34], [.28, -.1], [.24, .32]], '#8a6bb8', { w: .045 }); for (const x of [-.11, .11]) shape(c, oval(x, -.08, .1, .1, 10), '#fff6d8', { w: .03, j: 0, brush: 0 }); shape(c, [[-.04, .02], [.04, .02], [0, .1]], '#ffb13d', { w: .025, j: 0, brush: 0 }); });
    S.add('owlE', .3, .3, c => { dot(c, 0, 0, .05, INK); });
    S.add('starB', .8, .8, c => shape(c, Array.from({ length: 10 }, (_, i) => { const a = i / 10 * PI * 2 - PI / 2, r = i % 2 ? .13 : .3; return [Math.cos(a) * r, Math.sin(a) * r]; }), '#fff0b8', { w: .04 }));
    S.add('basin', 1.8, 1.1, c => { shape(c, [[-.7, .1], [.7, .1], [.5, .42], [-.5, .42]], '#c9b8e0', { w: .045 }); shape(c, box(-.09, -.3, .09, .12, .03), '#c9b8e0', { w: .04 }); shape(c, oval(0, .1, .66, .1, 14), '#8fd6e8', { w: .04 }); });
    S.add('lantern', .5, .7, c => { line(c, [[0, -.3], [0, -.16]], .035); shape(c, [[-.13, -.14], [.13, -.14], [.17, .06], [.09, .2], [-.09, .2], [-.17, .06]], '#ffb35c', { w: .035 }); });
    S.add('clockF', 4.2, 4.2, c => { shape(c, oval(0, 0, 1.85, 1.85, 40), '#c9704f', { w: .09, j: .01 }); shape(c, oval(0, 0, 1.55, 1.55, 36), '#fffaf0', { w: .06, j: .006, brush: 3 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 - PI / 2, r = 1.32; line(c, [[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * (i % 3 ? 1.2 : 1.05), Math.sin(a) * (i % 3 ? 1.2 : 1.05)]], i % 3 ? .06 : .11, INK, 0); } });
    S.add('hourH', .4, 1.9, c => shape(c, [[-.07, .12], [-.09, -.6], [0, -.85], [.09, -.6], [.07, .12]], INK, { w: .03, brush: 0, j: 0 })); S.add('minH', .4, 2.6, c => shape(c, [[-.045, .14], [-.06, -.95], [0, -1.25], [.06, -.95], [.045, .14]], '#e2483d', { w: .04, brush: 0, j: 0 }));
    const F = { sweep: ['#4a4560', 'top'], garden: ['#5fb543', 'straw'], girl: ['#ef4f86', 'bow'], wave: ['#3f78c4', 'wool'], skate: ['#ffb13d', 'wool'], rain: ['#2fa79b', 'top'], fiddle: ['#8a5ac8', 'top'], dA: ['#e2483d', 'bow'], dB: ['#35508c', 'top'], boy: ['#58bccb', 'wool'] };
    for (const [k, [coat, hat]] of Object.entries(F)) S.add('f_' + k, .9, 1.5, c => { c.translate(0, .1); folk(c, { coat, hat }); });
    S.add('arm', .5, .5, c => { line(c, [[0, .2], [0, -.16]], .13, INK, 0); line(c, [[0, .2], [0, -.12]], .075, '#ffd9b5', 0); }); S.add('cloth', .4, .4, c => shape(c, [[-.12, -.1], [.12, -.12], [.1, .1], [-.1, .12]], '#fff', { w: .03, brush: 0 }));
    S.add('brolly', 1.4, .8, c => { shape(c, [[-.55, .12], [-.42, -.16], [0, -.32], [.42, -.16], [.55, .12], [.28, .04], [0, .12], [-.28, .04]], '#e2483d', { w: .045 }); }); S.add('stick', .2, .8, c => line(c, [[0, .36], [0, -.36]], .045, INK, 0)); S.add('fiddle', .7, .5, c => { shape(c, [[-.26, 0], [-.18, -.12], [-.04, -.06], [.04, -.03], [.3, -.03], [.3, .03], [.04, .03], [-.04, .06], [-.18, .12]], '#b3714b', { w: .035 }); }); S.add('flake', .2, .2, c => dot(c, 0, 0, .055, '#ffffff'));
    for (let k = 0; k < 2; k++) S.add('fl' + k, .7, .9, c => { shape(c, [[0, -.36 + k * .05], [.12, -.1], [.22, .12], [.1, .32], [-.1, .32], [-.22, .1], [-.1, -.14 - k * .04]], '#ff6a2b', { w: .04 }); shape(c, [[0, -.06], [.09, .12], [.04, .28], [-.05, .28], [-.09, .12]], '#ffd451', { w: 0, brush: 0 }); });
    this.st = this.p.texture(S.cv, this.st);
  }
  scroll(dy) { this.cam = clamp(this.cam + dy, -3.4 - this.top, 5 * D + this.bot + .6 - this.vh); }
  look(n, now) { const y = node(n).y - this.vh * .56; if (now) { this.cam = y; this.scroll(0); this.goal = null; } else this.goal = y; this.vel = 0; }
  toWorld(x, y) { return { x: x / this.u + this.cx, y: y / this.u + this.cam }; }
  down(x, y, lift) { this.goal = null; this.vel = 0; this.lift = lift; const q = this.toWorld(x, y - lift); this.lx = q.x; this.ly = q.y; this.light = { sx: x, sy: y, x, y }; this.py = y; this.moved = 0; this.snd?.wake(); }
  move(x, y) { if (!this.light) return; const d = (this.py - y) / this.u; this.py = y; this.moved += Math.abs(d) + Math.abs(x - this.light.x) / this.u; this.scroll(d); this.vel = lerp(this.vel, d * 60, .5); this.light.x = x; this.light.y = y; }
  // a short touch on a lamp opens the level: returns its number
  up() { const l = this.light; if (!l) return -1; this.light = null; this.snd?.sleep(); if (this.moved > .28) return -1; this.vel = 0; const q = this.toWorld(l.sx, l.sy); let best = -1, bd = .85; for (let n = 0; n < 50; n++) { const a = node(n), d = Math.hypot(a.x - q.x, a.y - q.y); if (d < bd) { bd = d; best = n; } } return best; }
  walk(from, to) { this.from = { a: from, b: to, t: -.7 }; this.look(to); }
  update(dt) {
    dt = Math.min(dt, .05); this.t += dt; this.p.time += dt; if (this.goal !== null && this.goal !== undefined) { const d = this.goal - this.cam; this.cam += d * (1 - Math.exp(-dt * 4)); this.scroll(0); if (Math.abs(d) < .02) this.goal = null; } else if (!this.light && Math.abs(this.vel) > .02) { this.scroll(this.vel * dt); this.vel *= Math.exp(-dt * 3.2); }
    if (this.light) { const q = this.toWorld(this.light.x, this.light.y - this.lift), k = 1 - Math.exp(-dt * 30); this.lx = lerp(this.lx, q.x, k); this.ly = lerp(this.ly, q.y, k); } this.r += this.light ? (1.9 - this.r) * (1 - Math.exp(-dt * 12)) : -this.r * (1 - Math.exp(-dt * 8)); if (this.r < .02) this.r = 0;
    if (this.from) { this.from.t += dt * 1.1; if (this.from.t >= 1) this.from = null; }
    this.lights(); const L = this.L; for (const q of this.things) { if (Math.abs(q.y - this.cam - this.vh / 2) > this.vh / 2 + 4) continue; let on = 0; for (const l of L) if (Math.hypot(l.x - q.x, l.y - q.y) < l.r + .35) { on = 1; break; } q.life = clamp(q.life + (on ? dt * 5 : -dt * 3), 0, 1); q.t += dt * q.life; }
  }
  lights() {
    const L = this.L = [], s = this.s, y0 = this.cam - 3, y1 = this.cam + this.vh + 3; if (this.r) L.push({ x: this.lx, y: this.ly, r: this.r });
    for (let k = 0; k < 5; k++) { let all = true; for (let i = 0; i < 10; i++) if (!s.done(k * 10 + i)) { all = false; break; } const top = (4 - k) * D; if (all && top + D + 1 > y0 && top - 5 < y1) { L.push({ x: 5, y: top + D / 2 + (k === 4 ? -2 : 0), r: k === 4 ? 13 : 9.6, all: 1 }); continue; }
      for (let i = 0; i < 10; i++) { const n = k * 10 + i, a = node(n); if (a.y < y0 || a.y > y1 || !s.done(n) || L.length > 22) continue; let r = 1.15 + .22 * s.sparks(n); if (this.from && this.from.a === n) r *= clamp((this.from.t + .7) * 2, 0, 1); L.push({ x: a.x, y: a.y, r }); } }
  }
  // paints and sketches one part of the town when it comes near
  part(k) {
    const p = this.p, h = k === 4 ? D + 9 : D, vw = this.W / this.u, s = this.u * this.dpr, q = Math.min(1, 4096 / (h * s)); this.tex[k] = p.texture(backdrop(clamp(s * .6, 34, 58), 10, h, k, 3 + k), null, true); p.paper = hex(PAL[k].paper); p.ink = hex(PAL[k].ink);
    this.sk[k] = p.bake(vw * s * q, h * s * q, { x: this.cx, y: 0, s: s * q }, null, () => { p.use(this.tex[k]); p.quad([this.cx / 10, 0, (this.cx + vw) / 10, 1], this.cx + vw / 2, h / 2, vw, h, 0, .35, 1, 1, 1, 1, world); });
  }
  draw(cw, ch) {
    let made = 0; for (let k = 0; k < 5; k++) { const y = (4 - k) * D, a = k === 4 ? y - 9 : y, e = this.tex[k] ? 0 : y + D < this.cam || a > this.cam + this.vh ? 9 : 1; if (e === 1 || (e === 9 && !made && this.t > .6 && !this.light && y + D + 6 > this.cam && a - 6 < this.cam + this.vh)) { this.part(k); made = 1; } }
    const p = this.p, S = this.sheet.map, s = this.s, t = this.t, vw = this.W / this.u, vh = this.vh, L = this.L || []; p.view.s = this.u * this.dpr; p.view.x = this.cx; p.view.y = this.cam; p.rev = 0; p.wash = 0; p.nl = L.length; L.forEach((l, i) => p.light(i, l.x, l.y, l.r)); const mid = clamp(4 - Math.floor((this.cam + vh / 2) / D), 0, 4); p.paper = hex(PAL[mid].paper); p.ink = hex(PAL[mid].ink); p.glow = [1, 1, 1]; p.begin(cw, ch);
    for (let k = 0; k < 5; k++) { const y = (4 - k) * D, a = k === 4 ? y - 9 : y; if (y + D < this.cam || a > this.cam + vh) continue; const h = k === 4 ? D + 9 : D; const X = this.cx, sk = this.sk[k]; p.use(sk); p.quad([0, 1, 1, 0], X + vw / 2, a + h / 2, vw, h + .06, 0, 0, 1, 1, 1, 1, flat); p.use(this.tex[k]);
      for (const q of L) { const r = q.r + .4, l = clamp(q.x - r, X, X + vw), R = clamp(q.x + r, X, X + vw), t = clamp(q.y - r, a, a + h), b = clamp(q.y + r, a, a + h); if (R > l && b > t) p.quad([l / 10, (t - a) / h, R / 10, (b - a) / h], (l + R) / 2, (t + b) / 2, R - l, b - t, 0, 0, 1, 1, 1, 1, lens); } }
    p.use(this.st);
    for (let k = 0; k < 4; k++) { const y = (4 - k) * D; if (Math.abs(y - this.cam - vh / 2) > vh / 2 + 3) continue; const n = Math.ceil(vw / 5) + 1; for (let i = 0; i < n; i++) p.quad(S.bank, this.cx + i * 5 + Math.sin(t * .2 + i + k) * .12, y + .1 + (i % 2) * .5, 7, 2.6, 0, .8, 1, 1, 1, 1, world); }
    for (const q of this.things) if (Math.abs(q.y - this.cam - vh / 2) < vh / 2 + 4) this.thing(q, S);
    // the road
    for (let n = 1; n < 50; n++) { const a = node(n - 1), b = node(n); if (Math.min(a.y, b.y) > this.cam + vh + 1 || Math.max(a.y, b.y) < this.cam - 1) continue; const d = Math.hypot(b.x - a.x, b.y - a.y), m = Math.floor(d / .24), on = s.done(n - 1); for (let i = 1; i < m; i++) { const u = i / m; if (u * d < .62 || (1 - u) * d < .62) continue; const z = on ? .26 : .18; p.quad(S.point, lerp(a.x, b.x, u), lerp(a.y, b.y, u) + Math.sin(u * PI) * .16, z, z, 0, 1, 1, 1, 1, on ? 1 : .55, obj); } }
    for (let n = 0; n < 50; n++) { const a = node(n); if (a.y < this.cam - 1 || a.y > this.cam + vh + 1) continue; const k = Math.floor(n / 10), done = s.done(n), open = s.open(n), cur = n === s.cur, z = cur ? 1 + Math.sin(t * 3) * .05 : .88; if (cur) { p.quad(S.soft, a.x, a.y, 3, 3, 0, 0, 1, .85, .45, .55, glow); } p.quad(done || open ? S['lamp' + k] : S.lampOff, a.x, a.y, 1.3 * z, 1.3 * z, 0, done || cur ? 1 : .0, 1, 1, 1, 1, obj); if (open || done) p.quad(S[(done || cur ? 'n' : 'm') + (n % 10 + 1)], a.x, a.y, .9 * z, .6 * z, 0, 1, 1, 1, 1, 1, obj); else p.quad(S.lock, a.x, a.y, .5, .5, 0, 1, 1, 1, 1, .8, obj);
      if (done) { const c = s.sparks(n), m = s.total(n); for (let i = 0; i < m; i++) p.quad(i < c ? S.mini : S.miniOff, a.x + (i - (m - 1) / 2) * .3, a.y + .62, .36, .36, 0, 1, 1, 1, 1, 1, obj); } }
    this.mig(S, t); if (this.r > .3) p.quad([0, 0, 1, 1], this.lx, this.ly, this.r * 2.5, this.r * 2.5, 0, this.r, (t * .016) % 1 + 1, 1, 1, Math.min(1, this.r / 1.5), dial); p.flush();
  }
  mig(S, t) {
    const p = this.p; let q, hop = 0, d = 1; if (this.from) { const u = clamp(this.from.t, 0, 1), a = node(this.from.a), b = node(this.from.b), e = u * u * (3 - 2 * u); q = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) }; hop = Math.abs(Math.sin(u * PI * 3)) * .5; d = Math.sign(b.x - a.x) || 1; } else q = node(this.s.cur);
    const x = q.x, by = q.y - .78 - hop - Math.abs(Math.sin(t * 2.4)) * .04, blink = (t % 3.4) < .12; for (const k of [-1, 1]) p.quad(S.mFoot, x + k * .13, by + .35, .3, .24, 0, 1, 1, 1, 1, 1, obj); const sw = Math.sin(t * 4) * .1; p.quad(S.mHand, x + Math.sin(sw) * .2, by - .34 - Math.cos(sw) * .2, .24, .6, sw, 1, 1, 1, 1, 1, obj); p.quad(S.mBody, x, by, 1.1, 1.1, 0, 1, 1, 1, 1, 1, obj);
    for (const k of [-1, 1]) { const X = x + k * .135 + d * .03; if (blink) p.quad(S.mBlink, X, by - .05, .3, .2, 0, 1, 1, 1, 1, 1, obj); else { p.quad(S.mEye, X, by - .05, .3, .34, 0, 1, 1, 1, 1, 1, obj); let gx = d * .4, gy = .1; if (this.light) { const a = this.lx - x, b = this.ly - by, m = Math.hypot(a, b) || 1; gx = a / m; gy = b / m; } p.quad(S.mPupil, X + gx * .038, by - .05 + gy * .05, .2, .2, 0, 1, 1, 1, 1, 1, obj); } p.quad(S.mCheek, x + k * .25, by + .1, .2, .14, 0, 1, 1, 1, 1, .9, obj); } p.quad(this.from ? S.mWow : S.mSmile, x + d * .02, by + .12, .3, .2, 0, 1, 1, 1, 1, 1, obj);
  }
  thing(q, S) {
    const p = this.p, { x, y, t, s, life: l } = q, Q = (n, dx, dy, z = 1, rot = 0, sx = 1, a = 1, lf = l) => { const r = S[n]; p.quad(r, x + dx * s, y + dy * s, r.w * z * s * sx, r.h * z * s, rot, lf, 1, 1, 1, a, obj); };
    const rope = (ax, ay, bx, by, sag) => { const n = 9; let px = ax, py = ay; for (let i = 1; i <= n; i++) { const u = i / n, X = lerp(ax, bx, u), Y = lerp(ay, by, u) + Math.sin(u * PI) * sag, w = .018 * s, r = S.white; p.strip(r, x + px * s, y + py * s - w, x + px * s, y + py * s + w, x + X * s, y + Y * s - w, x + X * s, y + Y * s + w, 1, ...hex(INK), 1, obj); px = X; py = Y; } };
    switch (q.kind) {
      case 'laundry': { rope(-1.6, -.3, 1.6, -.4, .22); for (let i = 0; i < 4; i++) { const u = (i + .7) / 4.4, w = Math.sin(t * 3 + i * 1.3) * .22; Q('shirt' + i, -1.6 + 3.2 * u + w * .18, -.32 + Math.sin(u * PI) * .2 + .3, 1, w); } break; }
      case 'bird': { const f = Math.sin(t * 11), dx = Math.sin(t * .55) * 1.7, d = Math.cos(t * .55) > 0 ? 1 : -1, dy = Math.sin(t * 1.3) * .3 - f * .04; Q('birdB', dx, dy, 1, 0, d); const r = S.wing; p.quad(r, x + (dx - .02 * d) * s, y + (dy - .1 * f) * s, .5 * s * d, .5 * s * (f > 0 ? 1 : -1) * (.5 + Math.abs(f) * .6), 0, l, 1, 1, 1, 1, obj); break; }
      case 'smoke': for (let i = 0; i < 5; i++) { const u = (t * .28 + i / 5) % 1; Q('puff', Math.sin(u * 5 + i) * .16 + u * .5, -u * 2.1, .35 + u * .9, i, 1, (1 - u) * .8); } break;
      case 'vane': { const c = Math.sin(t * .9) * .9 + .1; Q('vane', 0, 0, 1.1, 0, c); break; }
      case 'cat': { let px = -.2, py = .26; for (let i = 1; i <= 6; i++) { const u = i / 6, X = -.2 - u * .36 - Math.sin(t * 2 + u * 3) * .07 * u, Y = .26 - u * .34 * (1 + Math.sin(t * 2) * .2); for (const [w, c] of [[.07, INK], [.04, '#5a4d72']]) p.strip(S.white, x + px * s - w, y + py * s, x + px * s + w, y + py * s, x + X * s - w, y + Y * s, x + X * s + w, y + Y * s, l, ...hex(c), 1, obj); px = X; py = Y; } Q('catB', 0, 0); break; }
      case 'pin': p.quad(S.strip, x, y + .7 * s, .07, 1.3 * s, 0, 1, ...hex(INK), 1, obj); Q('pin', 0, 0, 1.1, t * 2.6); break;
      case 'fly': { const f = Math.abs(Math.sin(t * 13)) * .65 + .35, dx = Math.sin(t * 1.1) * .9, dy = Math.sin(t * 2.3) * .4; for (const d of [-1, 1]) { const r = S.flyW; p.quad(r, x + (dx + d * .1 * f) * s, y + dy * s, .5 * d * f * s, .6 * s, 0, l, 1, 1, 1, 1, obj); } break; }
      case 'bush': Q('bush', 0, 0, 1 + Math.sin(t * 3) * .02, Math.sin(t * 2) * .04); break;
      case 'swing': { const a = Math.cos(t * 2) * .75, X = Math.sin(a) * 1.7, Y = Math.cos(a) * 1.7 - 1.7; for (const d of [-.16, .16]) rope(d, -1.7, X + d, Y, 0); p.quad(S.f_girl, x + X * s, y + (Y - .22) * s, .9 * s, 1.5 * s, -a * .6, l, 1, 1, 1, 1, obj); for (const d of [-.75, .75]) rope(d * .1, -1.75, d * 1.5, .75, 0); break; }
      case 'boat': Q('boat', Math.sin(t * .7) * .2, Math.sin(t * 1.6) * .08, 1.2, Math.sin(t * 1.3) * .08); break;
      case 'snow': for (let i = 0; i < 34; i++) { const u = (t * (.09 + (i % 5) * .012) + i * .137) % 1; p.quad(S.flake, ((i * 3.7 + Math.sin(t + i) * .3) % 10), y - 6 + u * 14, .2, .2, 0, 1, 1, 1, 1, .9 * l, obj); } break;
      case 'fire': Q('fl' + (Math.floor(t * 9) & 1), 0, 0, 1 + Math.sin(t * 12) * .06); if (l > .2) p.quad(S.soft, x, y, 2.6, 2.6, 0, 0, 1, .6, .2, .5 * l, glow); break;
      case 'dance': { const c = Math.cos(t * 2.2), b = Math.abs(Math.sin(t * 4.4)) * .08; Q('f_dA', c * .3, -b, 1, c * .08, Math.sin(t * 2.2) > 0 ? 1 : -1); Q('f_dB', -c * .3, -.08 + b, 1.08, -c * .08, 1); break; }
      case 'fount': Q('basin', 0, .3); for (let i = 0; i < 12; i++) { const u = (t * .9 + i / 12) % 1, d = i % 2 ? 1 : -1, X = d * u * .55, Y = -.1 - Math.sin(u * PI) * .75 + u * .45; Q('drop', X, Y, .9, d * u * 2, 1, 1); } break;
      case 'lamps': rope(-4.4, -.4, 4.4, -.4, .7); for (let i = 0; i < 6; i++) { const u = (i + .5) / 6, X = -4.4 + 8.8 * u, Y = -.4 + Math.sin(u * PI) * .7 + .3; Q('lantern', X, Y, 1.1, Math.sin(t * 1.6 + i) * .12); if (l > .1) p.quad(S.soft, x + X, y + Y, 1.6, 1.6, 0, 0, 1, .7, .3, .45 * l, glow); } break;
      case 'gear': Q('gearA', 0, 0, 1, t * .8 * (x < 2 ? 1 : -1)); break;
      case 'pend': { const a = Math.sin(t * 2) * .5; p.quad(S.bob, x - Math.sin(a) * 1.1 * -1 * s, y + (Math.cos(a) * 1.1 - 1.1) * s, .8 * s, 2.4 * s, -a, l, 1, 1, 1, 1, obj); break; }
      case 'owl': { Q('owl', 0, 0, 1.2); const b = (t % 3) < .15; for (const d of [-.13, .13]) if (!b) Q('owlE', d + Math.sin(t * .8) * .035, -.1, 1.2); break; }
      case 'star': Q('starB', 0, 0, 1 + Math.sin(t * 3 + x) * .14, Math.sin(t + x) * .2); break;
      case 'clock': { const end = this.s.done(49), m = end ? t * .35 : 0; Q('clockF', 0, 0, 1, 0, 1, 1, end ? 1 : l); p.quad(S.hourH, x + Math.sin(m / 12) * .3, y - Math.cos(m / 12) * .3, .4, 1.9, m / 12, 1, 1, 1, 1, 1, obj); p.quad(S.minH, x + Math.sin(m) * .5, y - Math.cos(m) * .5, .4, 2.6, m, 1, 1, 1, 1, 1, obj); Q('f_boy', end ? 1.35 : .42, end ? 1.6 : -1.62 + 0, .8, end ? Math.sin(t * 3) * .05 : 0); break; }
      case 'man': {
        const a = q.a; if (a === 'rain') { const X = Math.sin(t * .5) * 1.1, b = Math.abs(Math.sin(t * 5)) * .05; Q('stick', X + .1, -.5 - b, 1, 0); Q('f_rain', X, -b, 1); Q('brolly', X + .1, -.95 - b, 1, Math.sin(t * 2) * .05); break; }
        if (a === 'skate') { const X = Math.sin(t * .9) * 1.2; Q('f_skate', X, Math.abs(Math.sin(t * 1.8)) * -.05, 1, Math.cos(t * .9) * .22); break; }
        if (a === 'fiddle') { Q('f_fiddle', 0, 0, 1, Math.sin(t * 2.5) * .05); Q('fiddle', .22, -.02, 1, -.3); Q('stick', .28 + Math.sin(t * 7) * .1, -.08, .8, 1.1); break; }
        if (a === 'sweep') { const z = t % 5, sn = z > 4.5 ? 1 : 0; Q('f_sweep', 0, sn * .06, 1, z > 3.6 && !sn ? -.12 : sn * .22); if (sn) Q('puff', .5 + (z - 4.5), -.1, .5 + (z - 4.5), 0, 1, 1 - (z - 4.5) * 2); break; }
        if (a === 'garden') { Q('f_garden', 0, 0, 1, Math.sin(t * 1.5) * .03); for (let i = 0; i < 5; i++) { const u = (t * 1.2 + i / 5) % 1; Q('drop', .4 + u * .5, -.05 + u * u * .6, .7, -.6); } break; }
        Q('f_' + (a || 'wave'), 0, 0, 1); { const w = Math.sin(t * 5) * .5; p.quad(S.arm, x + (.24 + Math.sin(w) * .14) * s, y + (-.12 - Math.cos(w) * .14) * s, .5 * s, .5 * s, w, l, 1, 1, 1, 1, obj); p.quad(S.cloth, x + (.24 + Math.sin(w) * .42) * s, y + (-.12 - Math.cos(w) * .42) * s, .4 * s, .4 * s, w * 1.5, l, 1, 1, 1, 1, obj); }
      }
    }
  }
}
