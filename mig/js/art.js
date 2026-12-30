// Everything that is seen is painted here by code, with a wobbling hand: gouache shapes under an ink line.
export const INK = '#2a2233';
let seed = 1;
export const reseed = s => { seed = (s * 7919 + 13) % 2147483647 || 1; };
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a, b) => a + (b - a) * rnd(), PI = Math.PI;

export const PAL = [
  { // roofs in the morning
    sky: ['#58bccb', '#a9e0d6', '#ffe9c9'], far: ['#86c3cf', '#6aa9bd', '#4f8ba6'], sun: '#fff4cf', wall: '#f3dcb9', wall2: '#dcb48c', cap: '#dd5a3f', cap2: '#b23c30', trim: '#fff6e2', win: '#35708c', win2: '#ffd98a',
    rock: '#8593b4', rock2: '#5d6a90', wood: '#c08046', wood2: '#8b5330', leaf: '#f08c2e', leaf2: '#d15e1e', steel: '#c6d3de', hub: '#e2483d', paper: '#e4ded5', ink: '#38333f', glow: '#fffbe6' },
  { // the garden
    sky: ['#8ed8b4', '#d6f0ba', '#fff8d2'], far: ['#a9dca6', '#7fc58d', '#56a676'], sun: '#fffbe0', wall: '#9b6847', wall2: '#6f4531', cap: '#5fb543', cap2: '#3d8a37', trim: '#d6f27a', win: '#c98d5d', win2: '#7f5138',
    rock: '#9aa3a0', rock2: '#6b7675', wood: '#d79a55', wood2: '#9b6433', leaf: '#8ed047', leaf2: '#4f9a35', steel: '#d7dfd9', hub: '#ef4f86', paper: '#e6e2d3', ink: '#33372f', glow: '#fffde0' },
  { // the winter harbour
    sky: ['#3f78c4', '#93bfe6', '#ffd2bd'], far: ['#8fb4de', '#6d95cb', '#4e76b2'], sun: '#ffe1c4', wall: '#7f93bd', wall2: '#566a99', cap: '#f6fbff', cap2: '#b9d3ec', trim: '#ffffff', win: '#33467a', win2: '#ffb45e',
    rock: '#6f7690', rock2: '#474c66', wood: '#b3714b', wood2: '#774430', leaf: '#e9f4ff', leaf2: '#a3c6e6', steel: '#c9d8ea', hub: '#ff6a3a', paper: '#dfe2e6', ink: '#2f3443', glow: '#ffffff' },
  { // the street of mirrors
    sky: ['#5c4a9c', '#c36fa6', '#ffb59a'], far: ['#a87bb8', '#8560a6', '#634a8c'], sun: '#ffe0c0', wall: '#a5506f', wall2: '#75345a', cap: '#2fa79b', cap2: '#1d7479', trim: '#ffe7cf', win: '#ffd37c', win2: '#4a2a55',
    rock: '#8d8bb0', rock2: '#5f5b86', wood: '#cf8758', wood2: '#8f4f41', leaf: '#ff8f7a', leaf2: '#cf5168', steel: '#d3cfe6', hub: '#ff5a6e', paper: '#e3dcde', ink: '#352c40', glow: '#fff3ea' },
  { // the clock tower at night
    sky: ['#28357e', '#6a58b8', '#f0a0b4'], far: ['#6f6fc0', '#5557a4', '#3f4288'], sun: '#fff0d0', wall: '#5d6fae', wall2: '#3d4a82', cap: '#c9704f', cap2: '#91443f', trim: '#ffdcb8', win: '#ffcf7a', win2: '#272b5e',
    rock: '#9a94c0', rock2: '#686194', wood: '#d08a5c', wood2: '#8c5145', leaf: '#8fd6d0', leaf2: '#4a9aa6', steel: '#dcd6ea', hub: '#ff6b57', paper: '#dedbe2', ink: '#2c2a44', glow: '#f6f0ff' },
];

// ---------------------------------------------------------------- the hand
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function wob(pts, closed, j) {
  const o = []; const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(d / 0.34));
    for (let q = 0; q < k; q++) { const t = q / k; o.push([a[0] + (b[0] - a[0]) * t + R(-j, j), a[1] + (b[1] - a[1]) * t + R(-j, j)]); }
  }
  if (!closed) o.push(pts[n - 1]);
  return o;
}
function trace(c, p, closed) {
  c.beginPath(); const n = p.length;
  if (n < 3) { c.moveTo(p[0][0], p[0][1]); c.lineTo(p[n - 1][0], p[n - 1][1]); return; }
  if (closed) { let m = mid(p[n - 1], p[0]); c.moveTo(m[0], m[1]); for (let i = 0; i < n; i++) { m = mid(p[i], p[(i + 1) % n]); c.quadraticCurveTo(p[i][0], p[i][1], m[0], m[1]); } c.closePath(); }
  else { c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < n - 1; i++) { const m = mid(p[i], p[i + 1]); c.quadraticCurveTo(p[i][0], p[i][1], m[0], m[1]); } c.lineTo(p[n - 1][0], p[n - 1][1]); }
}
export const oval = (x, y, a, b, n = 14, r = 0) => Array.from({ length: n }, (_, i) => { const t = i / n * PI * 2, u = Math.cos(t) * a, v = Math.sin(t) * b; return [x + u * Math.cos(r) - v * Math.sin(r), y + u * Math.sin(r) + v * Math.cos(r)]; });
export const box = (l, t, r, b, k = 0.08) => [[l + k, t], [r - k, t], [r, t + k], [r, b - k], [r - k, b], [l + k, b], [l, b - k], [l, t + k]];
// strokes of a dry brush inside whatever is clipped
function brush(c, l, t, r, b, n, light, dark) {
  for (let i = 0; i < n; i++) { const x = R(l, r), y = R(t, b), w = R(.1, .5), a = R(-.3, .3); c.strokeStyle = rnd() < .5 ? light : dark; c.globalAlpha = R(.05, .16); c.lineWidth = R(.03, .1); c.beginPath(); c.moveTo(x - w / 2, y - a * w); c.quadraticCurveTo(x, y + R(-.06, .06), x + w / 2, y + a * w); c.stroke(); }
  c.globalAlpha = 1;
}
export function line(c, pts, w, col, j = 0.012) { c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col || INK; const p = wob(pts, false, j); c.lineWidth = w; trace(c, p); c.stroke(); }
// a painted shape with an ink edge
export function shape(c, pts, fill, o = {}) {
  const j = o.j === undefined ? 0.014 : o.j, p = wob(pts, true, j); c.lineCap = c.lineJoin = 'round';
  trace(c, p, true); c.fillStyle = fill; c.fill();
  c.save(); trace(c, p, true); c.clip(); if (o.in) o.in(c);
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
  if (o.brush !== 0) brush(c, l, t, r, b, Math.min(260, Math.ceil((r - l) * (b - t) * (o.brush || 16) + 4)), '#fff', '#201030'); c.restore();
  if (o.w !== 0) { const w = o.w || 0.05; c.strokeStyle = o.ink || INK; trace(c, p, true); c.lineWidth = w; c.stroke(); trace(c, wob(pts, true, j * 1.6), true); c.lineWidth = w * .45; c.stroke(); }
}
const poly = (c, pts, fill, a = 1) => { c.globalAlpha = a; c.fillStyle = fill; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.fill(); c.globalAlpha = 1; };
const disc = (c, x, y, r, fill, a = 1) => { c.globalAlpha = a; c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); c.globalAlpha = 1; };

// ---------------------------------------------------------------- the sheet of small pictures
export function common(S) {
  reseed(3); const c0 = '#fff';
  S.add('white', .2, .2, c => { c.fillStyle = '#fff'; c.fillRect(-1, -1, 2, 2); });
  S.add('dot', .3, .3, c => disc(c, 0, 0, .13, c0));
  S.add('soft', 1, 1, c => { const g = c.createRadialGradient(0, 0, 0, 0, 0, .5); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-.5, -.5, 1, 1); });
  S.add('ring', 1, 1, c => { c.strokeStyle = '#fff'; c.lineWidth = .05; c.beginPath(); c.arc(0, 0, .44, 0, PI * 2); c.stroke(); });
  for (let k = 0; k < 4; k++) S.add('splat' + k, .7, .7, c => { c.fillStyle = '#fff'; trace(c, Array.from({ length: 11 }, (_, i) => { const a = i / 11 * PI * 2, r = i % 2 ? R(.08, .14) : R(.17, .3); return [Math.cos(a) * r, Math.sin(a) * r]; }), true); c.fill(); for (let i = 0; i < 4; i++) { const a = R(0, 6.3), r = R(.2, .3); disc(c, Math.cos(a) * r, Math.sin(a) * r, R(.02, .045), '#fff'); } });
  S.add('puff', .8, .8, c => { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.3; disc(c, Math.cos(a) * .17, Math.sin(a) * .17, .17, '#fff', 1); } });
  S.add('chip', .3, .3, c => shape(c, [[-.09, -.06], [.02, -.1], [.1, -.01], [.04, .09], [-.08, .07]], '#fff', { w: .035, brush: 0 }));
  S.add('bit', .3, .24, c => shape(c, [[-.12, 0], [0, -.07], [.12, 0], [0, .07]], '#fff', { w: .02, brush: 0 }));
  S.add('drop', .2, .3, c => shape(c, [[0, -.12], [.07, .02], [.05, .1], [-.05, .1], [-.07, .02]], '#fff', { w: .02, brush: 0 }));
  S.add('strip', .3, .3, c => { c.fillStyle = '#fff'; c.fillRect(-1, -.11, 2, .22); });
  S.add('speed', .7, .7, c => { for (const [x, l] of [[-.2, .3], [0, .5], [.2, .34]]) line(c, [[x, .3], [x, .3 - l]], .035); });
  S.add('point', .16, .16, c => disc(c, 0, 0, .05, INK));
  S.add('spark', .8, .8, c => { shape(c, Array.from({ length: 8 }, (_, i) => { const a = i / 8 * PI * 2 - PI / 2, r = i % 2 ? .13 : .34; return [Math.cos(a) * r, Math.sin(a) * r]; }), '#ffcf3a', { w: .045, j: .004, in: q => { poly(q, [[-.4, -.4], [.4, -.4], [-.4, .4]], '#ffe88f', .8); } }); });
  S.add('sparkGone', .8, .8, c => { c.setLineDash([.05, .06]); line(c, Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI * 2 - PI / 2, r = i % 2 ? .13 : .3; return [Math.cos(a) * r, Math.sin(a) * r]; }), .03, INK, 0); c.setLineDash([]); });
  // the heart of a thing: a small dial
  S.add('dial', .56, .56, c => { shape(c, oval(0, 0, .21, .21), '#fffaf0', { w: .045, j: .004, brush: 0 }); for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; disc(c, Math.cos(a) * .145, Math.sin(a) * .145, .018, INK); } });
  S.add('dialOn', .56, .56, c => { shape(c, oval(0, 0, .21, .21), '#ff6f61', { w: .045, j: .004, brush: 0 }); for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; disc(c, Math.cos(a) * .145, Math.sin(a) * .145, .02, '#fff'); } });
  S.add('hand', .1, .36, c => { line(c, [[0, 0], [0, -.135]], .05, INK, 0); disc(c, 0, 0, .035, INK); });
  for (let i = 1; i <= 8; i++) S.add('pie' + i, .44, .44, c => { c.fillStyle = '#ffb3a4'; c.globalAlpha = .95; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, .185, -PI / 2, -PI / 2 + PI * 2 * i / 8); c.fill(); c.globalAlpha = 1; });
  // Mig himself
  const Y = '#ffc62e';
  S.add('mBody', 1.1, 1.1, c => shape(c, [[0, -.38], [.2, -.35], [.34, -.18], [.37, .06], [.31, .28], [.16, .37], [-.16, .37], [-.31, .28], [-.37, .06], [-.34, -.18], [-.2, -.35]], Y, { w: .05, j: .004, brush: 10, in: q => { poly(q, [[.1, -.5], [.6, -.5], [.6, .6], [-.3, .6], [.12, .3], [.24, 0]], '#f59a1b', .55); q.save(); q.translate(-.17, -.2); q.rotate(-.6); q.scale(1, .55); disc(q, 0, 0, .09, '#fff6c4', .9); q.restore(); } }));
  S.add('mEye', .3, .34, c => shape(c, oval(0, 0, .1, .125, 12), '#fff', { w: .03, j: 0, brush: 0 }));
  S.add('mPupil', .2, .2, c => { disc(c, 0, 0, .062, INK); disc(c, -.02, -.025, .02, '#fff'); });
  S.add('mBlink', .3, .2, c => line(c, [[-.09, -.01], [0, .04], [.09, -.01]], .04, INK, 0));
  S.add('mFoot', .3, .24, c => shape(c, oval(0, 0, .095, .065, 10), '#e2483d', { w: .04, j: 0, brush: 0 }));
  S.add('mSmile', .3, .2, c => line(c, [[-.07, -.02], [0, .035], [.07, -.02]], .035, INK, 0));
  S.add('mOh', .2, .2, c => { shape(c, oval(0, 0, .045, .055, 10), '#8c2f3b', { w: .025, j: 0, brush: 0 }); });
  S.add('mWow', .3, .24, c => shape(c, [[-.085, -.05], [.085, -.05], [.06, .06], [0, .085], [-.06, .06]], '#b23a45', { w: .03, j: 0, brush: 0 }));
  S.add('mCheek', .2, .14, c => { c.scale(1, .7); disc(c, 0, 0, .06, '#ff7d5e', .75); });
  S.add('mHand', .24, .6, c => { line(c, [[0, .24], [0, -.05]], .045, INK, 0); shape(c, [[0, -.25], [.075, -.06], [0, -.1], [-.075, -.06]], '#e2483d', { w: .035, j: 0, brush: 0 }); });
  S.add('scarf', .3, .3, c => { c.fillStyle = '#e2483d'; c.fillRect(-1, -.12, 2, .24); c.fillStyle = '#b92f33'; c.fillRect(-1, .03, 2, .09); });
}

export const spriteId = e => (e.skin || e.k) + `${e.w}x${e.h}` + (e.k === 'arrow' && e.face < 0 ? 'l' : '');
export function things(S, P, ents) {
  // the way out: a small arch with a clock over it
  reseed(11);
  S.add('door', 1.5, 1.9, c => {
    shape(c, [[-.52, .72], [-.52, -.2], [-.42, -.5], [-.2, -.68], [.2, -.68], [.42, -.5], [.52, -.2], [.52, .72]], P.trim, { w: .055, in: q => poly(q, [[.2, -1], [1, -1], [1, 1], [.2, 1]], P.wall2, .35) });
    shape(c, [[-.34, .72], [-.34, -.1], [-.24, -.32], [0, -.42], [.24, -.32], [.34, -.1], [.34, .72]], '#3a2b4f', { w: .045, brush: 4 });
    shape(c, oval(0, -.66, .2, .2), '#fffaf0', { w: .045, j: 0, brush: 0 }); line(c, [[0, -.66], [0, -.79]], .035, INK, 0); line(c, [[0, -.66], [.07, -.62]], .035, INK, 0);
  });
  S.add('doorLeaf', .8, 1.3, c => { shape(c, [[-.32, .58], [-.32, -.25], [-.22, -.46], [0, -.56], [.22, -.46], [.32, -.25], [.32, .58]], P.cap, { w: .045, in: q => { for (const x of [-.12, .1]) line(q, [[x, -.6], [x, .6]], .025, P.cap2); } }); disc(c, .2, .08, .045, '#ffe08a'); });
  reseed(17);
  S.add('crack', 1.12, 1.12, c => { shape(c, box(-.5, -.5, .5, .5, .06), P.wall2, { w: .045, in: q => { poly(q, [[-.5, -.5], [.5, -.5], [.5, -.36], [-.5, -.36]], P.wall, .8); } }); line(c, [[-.5, -.12], [-.2, -.05], [-.08, .12], [.14, .06], [.2, .26], [.5, .3]], .04); line(c, [[-.1, -.5], [-.02, -.24], [-.2, -.05]], .035); line(c, [[.14, .06], [.3, -.1], [.28, -.3], [.44, -.48]], .035); line(c, [[-.08, .12], [-.16, .3], [-.06, .5]], .035); });
  for (const e of ents) {
    const w = e.w, h = e.h, id = spriteId(e); reseed(w * 31 + h * 7 + 5);
    if (e.k === 'rock') S.add(id, w + .16, h + .16, c => {
      const k = .16, a = w / 2, b = h / 2;
      shape(c, [[-a + k, -b], [-a * .2, -b + .02], [a - k, -b], [a, -b + k], [a - .01, b * .2], [a, b - k * .7], [a - k * .7, b], [0, b], [-a + k * .7, b], [-a, b - k * .7], [-a + .01, -b * .3], [-a, -b + k]], P.rock, { w: .055, in: q => {
        poly(q, [[-a, -b], [a, -b], [a - .2, -b + .2], [-a + .24, -b + .22], [-a + .2, b], [-a, b]], '#ffffff', .28); poly(q, [[a, -b], [a, b], [-a, b], [-a + .3, b - .18], [a - .2, b - .2], [a - .18, -b + .2]], P.rock2, .75);
        for (let i = 0; i < w * h * 2; i++) { const x = R(-a + .2, a - .2), y = R(-b + .25, b - .2); line(q, [[x, y], [x + R(.08, .2), y + R(-.08, .08)]], .025, P.rock2); }
      } });
    });
    if (e.k === 'leaf') S.add(id, 2.1, .95, c => { c.scale(w / 1.6, 1);
      shape(c, [[-.92, .02], [-.6, -.13], [-.2, -.17], [.3, -.16], [.68, -.1], [.95, -.2], [.8, .06], [.5, .26], [.05, .36], [-.42, .28], [-.75, .14]], P.leaf, { w: .05, in: q => { poly(q, [[-1, .06], [-.4, .02], [.3, .03], [1, -.1], [1, 1], [-1, 1]], P.leaf2, .75); } });
      line(c, [[-.86, .02], [-.3, .04], [.3, .04], [.86, -.12]], .03, P.leaf2); for (const x of [-.45, -.1, .25, .55]) line(c, [[x, .04], [x + .14, .2]], .022, P.leaf2); line(c, [[.9, -.16], [1, -.28]], .05, P.leaf2); });
    if (e.skin === 'drop') { S.add(id, w + .3, 1.5, c => { const a = w / 2; // a fat raindrop, flat enough to stand on
      shape(c, [[-a * .3, -.24], [a * .3, -.24], [a * .82, -.17], [a, .06], [a * .86, .36], [a * .45, .58], [0, .64], [-a * .45, .58], [-a * .86, .36], [-a, .06], [-a * .82, -.17]], '#8fdcf2', { w: .055, brush: 5, in: q => { poly(q, [[-a, .3], [0, .5], [a, .2], [a, 1], [-a, 1]], '#4fa9dd', .75); poly(q, [[-a * .8, -.12], [a * .8, -.14], [a * .7, -.05], [-a * .7, -.03]], '#fff', .9); q.save(); q.translate(-a * .55, .2); q.rotate(-.5); q.scale(1, .5); disc(q, 0, 0, .15, '#fff', .8); q.restore(); disc(q, a * .5, .38, .05, '#fff', .7); } });
      for (const x of [-.3, 0, .3]) line(c, [[x * a * 1.6, -.44], [x * a * 1.6, -.64 - (x ? 0 : .06)]], .035, '#5b9fc4'); }); continue; }
    if (e.skin === 'wasp') { S.add(id, w + .5, 1.25, c => { const a = w / 2; c.scale(e.face, 1);
      for (const [x, r] of [[-.3, -.5], [.12, -.25]]) shape(c, oval(x * a, -.33, .15, .32, 11, r), '#eefaff', { w: .035, brush: 0 });
      shape(c, [[-a + .22, 0], [-a * .55, -.17], [0, -.2], [a * .3, -.17], [a * .36, .02], [a * .2, .2], [-a * .3, .22], [-a * .65, .14]], '#ffc93a', { w: .05, brush: 4, in: q => { for (const x of [-.62, -.3, .02]) poly(q, [[x * a, -.4], [x * a + .13, -.4], [x * a + .09, .4], [x * a - .05, .4]], '#3a2b3f', .95); poly(q, [[-a, .08], [a, .08], [a, .4], [-a, .4]], '#e2761f', .4); } });
      shape(c, oval(a * .5, .02, .23, .21, 12), '#ffd95e', { w: .045 }); disc(c, a * .5 + .08, -.03, .07, '#fff'); disc(c, a * .5 + .105, -.02, .035, INK); line(c, [[a * .5 - .04, -.12], [a * .5 + .15, -.17]], .035);
      line(c, [[a * .5 + .02, -.18], [a * .5 + .12, -.36]], .03); line(c, [[a * .5 + .1, -.15], [a * .5 + .25, -.3]], .03);
      shape(c, [[a * .5 + .2, -.06], [a, 0], [a * .5 + .2, .1]], P.steel, { w: .04, j: 0 }); for (const x of [-.2, .05, .25]) line(c, [[x * a, .18], [x * a + .07, .36]], .035); }); continue; }
    if (e.k === 'plat') S.add(id, w + .2, .95, c => { const a = w / 2;
      for (const x of [-a * .55, a * .55]) shape(c, [[x - .11, .05], [x + .11, .05], [x + .05, .4], [x - .05, .4]], P.wood2, { w: .035 });
      shape(c, box(-a, -.2, a, .2, .06), P.wood, { w: .055, in: q => { poly(q, [[-a, .06], [a, .06], [a, .3], [-a, .3]], P.wood2, .7); poly(q, [[-a, -.2], [a, -.2], [a, -.13], [-a, -.13]], '#fff', .35); for (let x = -a + .5; x < a; x += .5) line(q, [[x, -.2], [x, .2]], .025, P.wood2); } });
      for (const s of [-1, 1]) shape(c, box(s * a - .09 - (s > 0 ? .06 : -.06), -.23, s * a + .09 - (s > 0 ? .06 : -.06), .23, .03), P.steel, { w: .035 }); });
    if (e.k === 'gate') S.add(id, w + .16, h + .16, c => { const a = w / 2, b = h / 2; shape(c, box(-a, -b, a, b, .06), P.wood2, { w: .06, in: q => { for (let y = -b; y < b; y += .5) { poly(q, [[-a, y + .04], [a, y + .04], [a, y + .3], [-a, y + .3]], P.wood, .8); } } }); for (const y of [-b + .24, b - .24]) shape(c, box(-a - .02, y - .11, a + .02, y + .11, .03), P.steel, { w: .04 }); for (const y of [-b + .24, b - .24]) for (const x of [-a + .14, a - .14]) disc(c, x, y, .04, INK); });
    if (e.k === 'arrow') S.add(id, w + .3, .7, c => { const a = w / 2; c.scale(e.face, 1); line(c, [[-a + .1, 0], [a - .2, 0]], .17, INK, 0); line(c, [[-a + .1, 0], [a - .2, 0]], .1, P.wood, 0); shape(c, [[a - .34, -.17], [a, 0], [a - .34, .17], [a - .27, 0]], P.steel, { w: .045, j: 0 }); for (const s of [-1, 1]) shape(c, [[-a, s * .2], [-a + .3, s * .2], [-a + .46, 0], [-a + .14, 0]], P.hub, { w: .04, j: 0 }); });
    if (e.k === 'flower') {
      S.add(id, w + .5, 1.1, c => { const a = w / 2; for (const x of [-.78, -.42, 0, .42, .78]) shape(c, oval(x * a, .1 - (1 - Math.abs(x)) * .02, .24, .3, 10, x * .5), x === 0 || Math.abs(x) > .7 ? P.hub : '#ff86ad', { w: .045 }); shape(c, [[-a, -.15], [0, -.17], [a, -.15], [a * .8, .06], [0, .12], [-a * .8, .06]], '#ffe07a', { w: .045, in: q => { for (let i = 0; i < 16; i++) disc(q, R(-a, a), R(-.12, .06), .025, '#e79a2f'); } }); });
      S.add('sprout', 1.3, .7, c => { shape(c, [[0, .3], [-.2, .02], [-.55, -.14], [-.5, .14], [-.2, .32]], P.leaf, { w: .045 }); shape(c, [[0, .3], [.2, -.02], [.55, -.18], [.5, .12], [.2, .32]], P.leaf2, { w: .045 }); });
    }
    if (e.k === 'ice') S.add(id, w + .12, h + .12, c => { const a = w / 2, b = h / 2; shape(c, box(-a, -b, a, b, .1), '#a5e6f5', { w: .05, brush: 5, in: q => { poly(q, [[-a, -b], [a, -b], [a, -b + .12], [-a + .12, -b + .12], [-a + .12, b], [-a, b]], '#fff', .75); poly(q, [[a, -b], [a, b], [-a, b], [a - .3, b - .2]], '#5fb4dc', .6); for (let i = 0; i < 2 + w * h; i++) { const x = R(-a, a), y = R(-b, b); poly(q, [[x, y], [x + .1, y], [x - .2, y + .45], [x - .3, y + .45]], '#fff', .5); } } }); });
    if (e.k === 'bomb') S.add(id, 1.1, 1.25, c => { c.translate(0, .16); line(c, [[.06, -.4], [.16, -.6], [.32, -.6]], .06, '#c9945a'); shape(c, box(-.13, -.5, .19, -.34, .03), '#6b5b86', { w: .04 }); shape(c, oval(0, .02, .39, .38), '#453a63', { w: .05, j: .004, in: q => { poly(q, [[.1, -.5], [.6, -.5], [.6, .5], [-.3, .5], [.2, .2]], '#251d3d', .7); q.save(); q.translate(-.17, -.15); q.rotate(-.6); q.scale(1, .55); disc(q, 0, 0, .1, '#b9a9e0', .9); q.restore(); } }); });
    if (e.k === 'fire') { S.add('stove', 1, .7, c => { shape(c, [[-.42, .26], [-.36, -.08], [-.26, -.2], [.26, -.2], [.36, -.08], [.42, .26]], '#5a5672', { w: .05, in: q => poly(q, [[.05, -.5], [.6, -.5], [.6, .5], [.05, .5]], '#3a3650', .6) }); shape(c, box(-.24, -.27, .24, -.14, .02), '#8b86a8', { w: .04 }); });
      for (let k = 0; k < 3; k++) S.add('flame' + k, .8, 1.1, c => { shape(c, [[0, -.5 + k * .03], [.1, -.26], [.27, -.12 + k * .03], [.31, .14], [.2, .38], [0, .46], [-.2, .38], [-.31, .16], [-.22, -.08 - k * .03], [-.09, -.2]], '#ff6a2b', { w: .04, j: .02, brush: 3 }); shape(c, [[.01, -.18], [.13, .04], [.17, .22], [.08, .37], [-.08, .37], [-.17, .22], [-.1, .05]], '#ffd451', { w: 0, j: .02, brush: 0 }); }); }
    if (e.k === 'saw') S.add(id, w + .3, w + .3, c => { const n = 12, r = w / 2; shape(c, Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * PI * 2 + (i % 2 ? .1 : 0), q = i % 2 ? r * .78 : r * 1.08; return [Math.cos(a) * q, Math.sin(a) * q]; }), P.steel, { w: .045, j: .002, in: q => { poly(q, [[0, 0], [2, -1], [2, 2], [-1, 2]], '#7f93ab', .5); q.strokeStyle = '#7f93ab'; q.lineWidth = .03; q.beginPath(); q.arc(0, 0, r * .6, 0, 7); q.stroke(); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + .5; disc(q, Math.cos(a) * r * .46, Math.sin(a) * r * .46, .07, INK); } } }); });
    if (e.k === 'beast') {
      const eye = (c, x, y, o) => { if (o) { shape(c, [[x - .08, y - .03], [x + .04, y - .07], [x + .08, y + .03], [x - .02, y + .06]], '#fff3a8', { w: 0, j: 0, brush: 0 }); disc(c, x + .02, y, .025, '#b4163a'); } else line(c, [[x - .07, y - .01], [x, y + .035], [x + .07, y - .01]], .03, '#cbbbe8', 0); };
      const D = '#3b2d5c', D2 = '#241a3d';
      S.add('beastSleep', 1.3, 1, c => { shape(c, [[-.5, .37], [-.52, .12], [-.38, -.08], [-.1, -.16], [.1, -.12], [.17, -.3], [.27, -.13], [.37, -.13], [.48, -.28], [.52, -.04], [.52, .2], [.46, .37]], D, { w: .05, in: q => poly(q, [[-.6, .2], [.6, .12], [.6, .6], [-.6, .6]], D2, .8) }); shape(c, [[-.5, .34], [-.3, .22], [.1, .26], [.16, .34], [.05, .39], [-.4, .4]], D2, { w: .035 }); eye(c, .24, .08); eye(c, .42, .07); });
      for (let k = 0; k < 2; k++) S.add('beastRun' + k, 1.5, 1.1, c => { const f = k ? 1 : -1; for (const [x, s] of [[-.34, f], [-.2, -f], [.2, f], [.34, -f]]) shape(c, [[x - .07, .1], [x + .08, .1], [x + .1 * s + .09, .38], [x + .1 * s - .06, .38]], D2, { w: .035 }); line(c, [[-.42, -.02], [-.6, -.14 + f * .05], [-.62, -.34]], .11, D2); shape(c, [[-.48, .1], [-.46, -.08], [-.2, -.18], [.12, -.16], [.2, -.4], [.31, -.24], [.41, -.24], [.53, -.38], [.56, -.1], [.6, .02], [.48, .14], [.2, .2], [-.3, .22]], D, { w: .05 }); eye(c, .3, -.08, 1); eye(c, .47, -.08, 1); poly(c, [[.36, .06], [.41, .13], [.45, .06], [.49, .12], [.53, .04]], '#fff'); });
    }
    if (e.k === 'bell') { S.add('bellPost', 1.2, 1.3, c => { line(c, [[-.36, .6], [-.36, -.5], [.36, -.5], [.36, .6]], .13, INK, .01); line(c, [[-.36, .6], [-.36, -.5], [.36, -.5], [.36, .6]], .07, P.wood, .01); });
      S.add('bell', .8, .9, c => { disc(c, 0, .3, .075, INK); shape(c, [[-.3, .24], [-.2, .08], [-.17, -.14], [-.08, -.28], [.08, -.28], [.17, -.14], [.2, .08], [.3, .24]], '#f2b53c', { w: .05, j: .004, in: q => poly(q, [[.05, -.5], [.5, -.5], [.5, .5], [0, .5]], '#c97a23', .55) }); line(c, [[0, -.28], [0, -.4]], .05); }); }
    if (e.k === 'glass') S.add('glass', .9, 1.1, c => { shape(c, [[-.24, -.36], [.24, -.36], [.2, -.14], [.04, 0], [.2, .14], [.24, .36], [-.24, .36], [-.2, .14], [-.04, 0], [-.2, -.14]], '#e9ddff', { w: .045, j: .004, brush: 0, in: q => { poly(q, [[-.2, .36], [-.16, .2], [.16, .2], [.2, .36]], '#8d5be0'); poly(q, [[-.13, -.18], [.13, -.18], [0, 0]], '#8d5be0'); } }); for (const y of [-.4, .4]) shape(c, box(-.3, y - .055, .3, y + .055, .02), '#6b46b8', { w: .04 }); });
  }
}

// ---------------------------------------------------------------- stone, roofs, earth
// at(x, y): what stands there. l, t, r, b: the piece of the world to paint, in tiles
export function terrain(px, at, l, t, r, b, ch, sd) {
  const cv = document.createElement('canvas'); cv.width = Math.ceil((r - l) * px); cv.height = Math.ceil((b - t) * px);
  const c = cv.getContext('2d'), P = PAL[ch]; c.scale(px, px); c.translate(-l, -t); reseed(sd * 37 + ch + 1);
  const S = (x, y) => at(x, y) === 1;
  c.fillStyle = P.wall; c.beginPath(); for (let y = t; y < b; y++) for (let x = l; x < r; x++) if (S(x, y)) c.rect(x - .01, y - .01, 1.02, 1.02); c.fill();
  c.save(); c.beginPath(); for (let y = t; y < b; y++) for (let x = l; x < r; x++) if (S(x, y)) c.rect(x - .01, y - .01, 1.02, 1.02); c.clip();
  // courses of brick or layers of earth, deeper is darker
  for (let y = t; y < b; y++) for (let x = l; x < r; x++) if (S(x, y)) {
    let d = 0; while (d < 6 && S(x, y - d - 1)) d++;
    if (d) poly(c, [[x - .01, y - .01], [x + 1.01, y - .01], [x + 1.01, y + 1.01], [x - .01, y + 1.01]], P.wall2, Math.min(.42, d * .085));
    if (ch === 1) { for (let i = 0; i < 2; i++) if (rnd() < .6) shape(c, oval(x + R(.1, .9), y + R(.3, .9), R(.07, .16), R(.05, .1), 8), rnd() < .5 ? P.win : P.win2, { w: .025, brush: 0 }); if (rnd() < .3) line(c, [[x + R(0, .5), y + R(.2, .8)], [x + R(.5, 1), y + R(.2, .8)]], .03, P.wall2); }
    else for (let i = 0; i < 2; i++) { const yy = y + i * .5 + .25; if (rnd() < (ch === 0 ? .32 : .55)) { const xx = x + R(0, .6); line(c, [[xx, yy], [xx + R(.2, .45), yy]], .026, P.wall2); if (rnd() < .6) line(c, [[xx + .1, yy], [xx + .1, yy + .24]], .026, P.wall2); } }
  }
  brush(c, l, t, r, b, 420, '#fff', '#201030');
  // edges of light and shade
  for (let y = t; y < b; y++) for (let x = l; x < r; x++) if (S(x, y)) { if (!S(x + 1, y)) poly(c, [[x + .78, y], [x + 1, y], [x + 1, y + 1], [x + .78, y + 1]], P.wall2, .6); if (!S(x - 1, y)) poly(c, [[x, y], [x + .1, y], [x + .1, y + 1], [x, y + 1]], '#fff', .3); if (!S(x, y + 1)) poly(c, [[x, y + .82], [x + 1, y + .82], [x + 1, y + 1], [x, y + 1]], P.wall2, .7); }
  c.restore();
  // windows where the wall is deep enough
  if (ch !== 1) for (let y = t + 1; y < b; y++) for (let x = l; x < r; x++) if (S(x, y) && S(x, y - 1) && S(x, y + 1) && (S(x - 1, y) && S(x + 1, y)) && ((x * 7 + y * 13 + sd * 5) % 7 === 0)) window_(c, x + .5, y + .45, P, ch);
  // the outline
  const run = (f, g) => { };
  for (let y = t; y < b; y++) { let s = null; for (let x = l; x <= r; x++) { const e = x < r && S(x, y) && !S(x, y + 1); if (e && s === null) s = x; if (!e && s !== null) { line(c, [[s, y + 1], [x, y + 1]], .06); s = null; } } }
  for (let x = l; x <= r; x++) { let s = null; for (let y = t; y <= b; y++) { const e = y < b && S(x, y) !== S(x - 1, y); if (e && s === null) s = y; if (!e && s !== null) { line(c, [[x, s], [x, y]], .06); s = null; } } }
  // what lies on top
  for (let y = t; y < b; y++) { let s = null; for (let x = l; x <= r; x++) { const e = x < r && S(x, y) && !S(x, y - 1); if (e && s === null) s = x; if (!e && s !== null) { cap(c, s, x, y, P, ch, S(s - 1, y - 1), S(x, y - 1)); s = null; } } }
  for (let y = t; y < b; y++) { let s = null; for (let x = l; x <= r; x++) { const e = x < r && at(x, y) === 2; if (e && s === null) s = x; if (!e && s !== null) { shape(c, box(s + .02, y, x - .02, y + .2, .04), P.wood, { w: .05, in: q => poly(q, [[s, y + .1], [x, y + .1], [x, y + .3], [s, y + .3]], P.wood2, .7) }); for (let k = s; k < x; k++) line(c, [[k + .5, y + .2], [k + .5, y + .34]], .06); s = null; } } }
  return cv;
}

function window_(c, x, y, P, ch) {
  const lit = rnd() < .4;
  if (ch === 4 && rnd() < .5) { gear(c, x, y, .36, P.cap, P.cap2, 9); return; }
  shape(c, [[x - .24, y + .34], [x - .24, y - .14], [x - .12, y - .32], [x + .12, y - .32], [x + .24, y - .14], [x + .24, y + .34]], lit ? P.win2 : P.win, { w: .05, in: q => poly(q, [[x - .3, y + .1], [x + .3, y - .3], [x + .3, y - .1], [x - .3, y + .3]], '#fff', .25) });
  line(c, [[x, y - .3], [x, y + .34]], .035); line(c, [[x - .24, y + .02], [x + .24, y + .02]], .035); shape(c, box(x - .32, y + .32, x + .32, y + .42, .02), P.trim, { w: .035 });
}
export function gear(c, x, y, r, col, col2, n) { shape(c, Array.from({ length: n * 4 }, (_, i) => { const a = (i + .5) / (n * 4) * PI * 2, q = i % 4 < 2 ? r : r * .8; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), col, { w: .045, j: .003, in: q => poly(q, [[x, y], [x + r, y - r], [x + r, y + r], [x - r, y + r]], col2, .5) }); shape(c, oval(x, y, r * .28, r * .28, 10), col2, { w: .04, j: 0 }); }

function cap(c, a, b, y, P, ch, wl, wr) {
  const ol = wl ? 0 : .1, or = wr ? 0 : .1, l = a - ol, r = b + or;
  if (ch === 0) {          // tiles of a roof
    shape(c, box(l, y - .02, r, y + .34, .05), P.cap, { w: .055, in: q => poly(q, [[l, y + .2], [r, y + .2], [r, y + .4], [l, y + .4]], P.cap2, .7) });
    for (let x = l + .02; x < r - .1; x += .34) { const e = Math.min(r, x + .34); c.save(); c.beginPath(); c.rect(l, y - .1, r - l, .7); c.clip(); shape(c, [[x, y + .16], [e, y + .16], [e - .01, y + .36], [(x + e) / 2, y + .45], [x + .01, y + .36]], rnd() < .3 ? P.cap2 : P.cap, { w: .035, brush: 6 }); c.restore(); }
    line(c, [[l + .04, y + .03], [r - .04, y + .03]], .04, '#ffb08f');
  } else if (ch === 1) {   // grass
    const p = [[l, y + .02], [r, y + .02], [r, y + .26]]; for (let x = r; x > l; x -= .22) p.push([x - .06, y + R(.24, .44)], [x - .16, y + R(.16, .24)]); p.push([l, y + .26]);
    shape(c, p, P.cap, { w: .05, in: q => poly(q, [[l, y + .18], [r, y + .18], [r, y + .6], [l, y + .6]], P.cap2, .55) }); line(c, [[l + .05, y + .07], [r - .05, y + .07]], .05, P.trim);
    for (let x = a + .1; x < b - .05; x += R(.25, .7)) { const h = R(.08, .2); line(c, [[x, y + .02], [x + R(-.06, .06), y - h]], .035, P.cap2); if (rnd() < .25) { disc(c, x, y - h - .03, .05, INK); disc(c, x, y - h - .03, .035, rnd() < .5 ? '#ffd451' : '#ff86ad'); } }
  } else if (ch === 2) {   // snow
    const p = [[l, y + .1], [l + .12, y - .04], [r - .12, y - .04], [r, y + .1]]; for (let x = r; x > l + .1; x -= .3) p.push([x - .04, y + R(.22, .34)], [x - .2, y + R(.3, .5)]); p.push([l, y + .24]);
    shape(c, p, P.cap, { w: .05, in: q => poly(q, [[l, y + .2], [r, y + .16], [r, y + .7], [l, y + .7]], P.cap2, .8) }); for (let x = a + .2; x < b - .1; x += R(.5, 1.1)) shape(c, [[x - .05, y + .38], [x + .05, y + .38], [x, y + R(.56, .74)]], '#d5f3ff', { w: .03, brush: 0 });
  } else if (ch === 3) {   // a cornice with glass
    shape(c, box(l, y - .02, r, y + .24, .03), P.cap, { w: .055, in: q => poly(q, [[l, y + .12], [r, y + .12], [r, y + .4], [l, y + .4]], P.cap2, .8) }); shape(c, box(a, y + .24, b, y + .36, .02), P.trim, { w: .04 }); for (let x = a + .25; x < b; x += .5) shape(c, oval(x, y + .11, .07, .06, 8), P.win, { w: .03, j: 0, brush: 0 });
  } else {                 // copper and wood
    shape(c, box(l, y - .02, r, y + .3, .03), P.cap, { w: .055, in: q => poly(q, [[l, y + .16], [r, y + .16], [r, y + .4], [l, y + .4]], P.cap2, .8) }); for (let x = a + .2; x < b; x += .4) disc(c, x, y + .15, .045, INK); line(c, [[l + .05, y + .035], [r - .05, y + .035]], .035, '#ffc79f');
  }
}

// ---------------------------------------------------------------- far away
export function backdrop(px, w, h, ch, sd, o = {}) {
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * px); cv.height = Math.ceil(h * px);
  const c = cv.getContext('2d'), P = PAL[ch]; c.scale(px, px); reseed(sd * 91 + ch * 7 + 5);
  const g = c.createLinearGradient(0, 0, 0, h * .86); P.sky.forEach((q, i) => g.addColorStop(i / 2, q)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  brush(c, 0, 0, w, h, w * h * 3, '#fff', P.sky[0]);
  const sx = R(w * .2, w * .8), sy = R(h * .1, h * .26);
  if (ch >= 3) for (let i = 0; i < w * h * .55; i++) { const x = R(0, w), y = R(0, h * .55), s = R(.02, .06); poly(c, [[x, y - s * 2], [x + s * .6, y], [x, y + s * 2], [x - s * .6, y]], '#fff4d8', R(.4, .9)); }
  disc(c, sx, sy, 1.7, P.sun, .22); disc(c, sx, sy, 1.25, P.sun, .35); shape(c, oval(sx, sy, .85, .85, 20), P.sun, { w: .03, ink: P.far[1], j: .006 });
  if (ch === 4) disc(c, sx + .3, sy - .12, .7, P.sky[0], .25);
  for (let i = 0; i < 5; i++) cloud(c, R(-.5, w + .5), R(h * .06, h * .5), R(.7, 1.5), ch >= 3 ? P.far[0] : '#fffdf4', P);
  for (let k = 0; k < 3; k++) { const base = h * (.5 + k * .13); layer(c, w, h, base, k, ch, P); }
  return cv;
}
function cloud(c, x, y, s, col, P) { shape(c, [[x - s, y], [x - s * .8, y - s * .24], [x - s * .45, y - s * .3], [x - s * .2, y - s * .55], [x + s * .2, y - s * .5], [x + s * .42, y - s * .28], [x + s * .8, y - s * .24], [x + s, y]], col, { w: .028, ink: P.far[1], in: q => poly(q, [[x - s, y - s * .1], [x + s, y - s * .16], [x + s, y + .2], [x - s, y + .2]], P.far[0], .4) }); }
function layer(c, w, h, base, k, ch, P) {
  const col = P.far[k], o = { w: .03, ink: k < 2 ? P.far[Math.min(2, k + 1)] : INK, brush: 7 };
  if (ch === 1) { // hills, round trees, a glasshouse
    const p = [[-1, h + 1]]; for (let x = -1; x <= w + 1; x += 1) p.push([x, base + Math.sin(x * .8 + k * 2) * .5 + R(-.15, .15)]); p.push([w + 1, h + 1]); shape(c, p, col, o);
    for (let i = 0; i < 5; i++) { const x = R(0, w), s = R(.4, .9), y = base + .3; line(c, [[x, y + .3], [x, y - s]], .1, P.wall2); shape(c, oval(x, y - s - s * .5, s * .7, s * .75, 11), P.far[Math.min(2, k + 1)], { ...o, in: q => disc(q, x - s * .2, y - s * 1.8, s * .5, '#fff', .2) }); }
    if (k === 1) { const x = R(2, w - 3), y = base + .2; shape(c, [[x, y], [x, y - 1.2], [x + .9, y - 2], [x + 1.8, y - 1.2], [x + 1.8, y]], '#d9f3ea', o); for (const q of [.45, .9, 1.35]) line(c, [[x + q, y], [x + q, y - 1.5]], .03, P.far[2]); }
    return;
  }
  if (ch === 2) { // sea, masts, a lighthouse
    if (k === 0) { shape(c, [[-1, base], [2, base - .7], [4, base - .2], [6.5, base - 1.1], [w + 1, base - .1], [w + 1, h + 1], [-1, h + 1]], col, o); return; }
    if (k === 1) { shape(c, box(-1, base, w + 1, h + 1, .1), col, o); for (let i = 0; i < 26; i++) { const x = R(0, w), y = R(base + .2, base + 2.4); line(c, [[x, y], [x + R(.2, .6), y]], .035, '#dcecff'); }
      const x = R(1, 2.4), y = base + .1; shape(c, [[x - .3, y], [x - .18, y - 2.2], [x + .18, y - 2.2], [x + .3, y]], '#fff3ea', { ...o, in: q => { for (const v of [.4, 1.3]) poly(q, [[x - .4, y - v], [x + .4, y - v], [x + .4, y - v - .42], [x - .4, y - v - .42]], '#ff6a3a', .9); } }); shape(c, box(x - .2, y - 2.55, x + .2, y - 2.2, .03), '#ffe08a', o); shape(c, [[x - .26, y - 2.55], [x, y - 2.85], [x + .26, y - 2.55]], '#ff6a3a', o);
      for (let i = 0; i < 2; i++) { const bx = R(4, w - 1) , by = base + R(.5, 1.6), s = R(.7, 1); line(c, [[bx, by], [bx, by - 1.7 * s]], .05); shape(c, [[bx + .06, by - 1.6 * s], [bx + .8 * s, by - .35 * s], [bx + .06, by - .3 * s]], '#fff6ea', o); shape(c, [[bx - .8 * s, by - .1], [bx + .9 * s, by - .1], [bx + .6 * s, by + .32 * s], [bx - .55 * s, by + .32 * s]], '#c65a45', o); } return; }
  }
  // houses
  let x = -.6; while (x < w + .4) { const ww = R(.9, 1.9) * (1 + k * .15), hh = R(.6, 2.4) + (2 - k) * .5, y = base - hh, tall = ch === 4 && k === 1 && x < w * .5 && x + ww > w * .3;
    const H = tall ? hh + 2.6 : hh, Y = base - H; shape(c, box(x, Y, x + ww, h + 1, .03), col, o);
    const roof = P.far[Math.min(2, k + 1)], s = rnd(); if (s < .6 || tall) shape(c, [[x - .12, Y], [x + ww / 2, Y - R(.4, .9) - (tall ? .8 : 0)], [x + ww + .12, Y]], ch === 0 && k > 0 ? mix(P.cap, col, .35) : roof, o); else shape(c, box(x - .08, Y - .16, x + ww + .08, Y + .04, .02), roof, o);
    if (tall) { shape(c, oval(x + ww / 2, Y + .7, .5, .5, 16), '#fff6e0', o); line(c, [[x + ww / 2, Y + .7], [x + ww / 2, Y + .35]], .05); line(c, [[x + ww / 2, Y + .7], [x + ww / 2 + .02, Y + .42]], .06); }
    for (let yy = Y + (tall ? 1.6 : .3); yy < base + 2.2; yy += .62) for (let xx = x + .22; xx < x + ww - .24; xx += .42) if (rnd() < .5) { const on = rnd() < (ch >= 3 ? .55 : .2); c.fillStyle = on ? '#ffe2a0' : roof; c.globalAlpha = on ? .95 : .7; c.fillRect(xx, yy, .17, .28); c.globalAlpha = 1; }
    if (rnd() < .4 && ch !== 4) shape(c, box(x + ww * .65, Y - .7, x + ww * .65 + .2, Y - .05, .02), roof, o);
    x += ww + R(-.05, .12); }
}
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export function mix(a, b, t) { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round((v + (q[i] - v) * t) * 255).toString(16).padStart(2, '0')).join(''); }
