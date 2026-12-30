// The rules of the world. No screen, no sound, no clock: the same input always gives the same result,
// in the browser and in node alike. Math.sin and friends are avoided, engines round them differently.
//
// Every thing has its own time. A thing lives only while the light covers its heart.
// The state of a thing is a node that never changes; a new node points back at the one before it.
// That makes a snapshot of the whole world a handful of references, and lets light run time backwards.

export const DT = 1 / 60, COLS = 10, ROWS = 16;
export const LIGHT = 2.3;
const G = 30, FALL = 13, WALK = 3.4, JUMP = 10.1;
const HW = 0.29, HH = 0.4;                       // half the hero
export const HERO_W = HW * 2, HERO_H = HH * 2;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = t => t * t * (3 - 2 * t);
// a wave from 0 to 1 and back, period 1
const wave = t => { t -= Math.floor(t); return t < 0.5 ? smooth(t * 2) : smooth(2 - t * 2); };

// ---------------------------------------------------------------- things
// solid: 0 air, 1 blocks from every side, 2 only holds what comes from above
// body: falls and rests on things
export const KINDS = {
  rock:   { w: 1, h: 1, solid: 1, body: 1 },
  leaf:   { w: 1.6, h: 0.3, solid: 2 },           // sinks slowly while it lives
  plat:   { w: 2, h: 0.4, solid: 2 },             // goes along its path
  gate:   { w: 1, h: 2, solid: 1 },               // the same, but blocks the way
  arrow:  { w: 1.5, h: 0.24, solid: 2 },
  flower: { w: 1.5, h: 0.3, solid: 2 },           // lifts its cap, may wither later
  ice:    { w: 1, h: 1, solid: 1 },
  bomb:   { w: 0.8, h: 0.8, solid: 1, body: 1 },
  fire:   { w: 0.8, h: 0.5, solid: 0 },
  saw:    { w: 1.1, h: 1.1, solid: 0 },
  beast:  { w: 0.9, h: 0.74, solid: 0, body: 1 },
  bell:   { w: 0.8, h: 0.8, solid: 0, dead: 1 },   // dead: has no time of its own
  glass:  { w: 0.7, h: 0.9, solid: 0, dead: 1 },
};

// a level written as text becomes a level the machine can run
export function compile(def) {
  const cols = COLS, rows = def.map.length;
  const L = { def, cols, rows, solid: new Uint8Array(cols * rows), crackId: new Int8Array(cols * rows).fill(-1),
    cracks: [], sparks: [], ents: [], start: null, exit: null, R: def.R || LIGHT, twin: def.twin || null, endless: false };
  def.map.forEach((row, y) => {
    if (row.length !== cols) throw new Error(`${def.id}: row ${y} is ${row.length} wide`);
    for (let x = 0; x < cols; x++) {
      const c = row[x], i = y * cols + x;
      if (c === '#') L.solid[i] = 1;
      else if (c === '^') L.solid[i] = 3;
      else if (c === '-') L.solid[i] = 2;
      else if (c === '%') { L.solid[i] = 4; L.crackId[i] = L.cracks.length; L.cracks.push({ x, y }); }
      else if (c === '*') L.sparks.push({ x: x + 0.5, y: y + 0.5 });
      else if (c === 'M') L.start = { x: x + 0.5, y: y + 1 - HH };
      else if (c === 'E') L.exit = { x: x + 0.5, y: y + 0.5 };
      else if (c !== '.' && c !== ' ') {
        const e = def.ents && def.ents[c];
        if (!e) throw new Error(`${def.id}: nothing called ${c}`);
        L.ents.push(thing(e, x, y));
      }
    }
  });
  if (!L.start || !L.exit) throw new Error(`${def.id}: no start or no exit`);
  if (L.cracks.length > 30) throw new Error(`${def.id}: too many cracks`);
  return L;
}

// x, y: the tile whose top left corner the thing starts from
export function thing(e, x, y) {
  const k = KINDS[e.k];
  if (!k) throw new Error('unknown kind ' + e.k);
  const d = { ...e, w: e.w || k.w, h: e.h || k.h, solid: k.solid, body: k.body || 0, dead: k.dead || 0 };
  const sits = d.body || e.k === 'ice' || e.k === 'bell' || e.k === 'glass' || (e.k === 'fire' && !e.dir);
  // wide things start at the left edge of the tile, small ones stand in its middle
  d.x0 = x + (d.w > 1 ? d.w / 2 : 0.5) + (e.ox || 0);
  d.y0 = (sits ? y + 1 - d.h / 2 : e.k === 'flower' ? y + 0.95 + d.h / 2 : e.k === 'gate' || e.k === 'plat' || e.k === 'leaf' ? y + d.h / 2 : y + 0.5) + (e.oy || 0);
  if (e.k === 'fire') { d.dir = e.dir || 'u'; d.len = e.len || 2; d.on = e.on || 1; d.off = e.off || 1; }
  if (e.k === 'arrow') { d.sp = e.sp || 7; d.face = e.face || 1; }
  if (e.k === 'plat' || e.k === 'gate' || e.k === 'saw') { d.dx = e.dx || 0; d.dy = e.dy || 0; d.T = e.T || 3; d.mode = e.mode || (e.k === 'gate' ? 'once' : 'ping'); d.ph = e.ph || 0; }
  if (e.k === 'flower') { d.rise = e.rise || 3; d.T = e.T || 1.6; d.stay = e.stay || 0; d.fade = e.fade || 1.2; }
  if (e.k === 'ice') d.T = e.T || 2;
  if (e.k === 'bomb') { d.T = e.T || 2; d.r = e.r || 2; }
  if (e.k === 'leaf') d.vy = e.vy || 1.3;
  if (e.k === 'beast') d.sp = e.sp || 4.3;
  return d;
}

export function firstNode(e) {
  const s = { p: null, x: e.x0, y: e.y0, vx: 0, vy: 0, t: 0, m: 0, b: 0 };
  if (e.k === 'beast') s.vx = 0;
  place(e, s);
  return s;
}

export function init(L) {
  const w = { n: 0, h: { x: L.start.x, y: L.start.y, vx: 0, vy: 0, on: -1, g: 1, air: 0, dir: 1, cd: 0, st: 0 },
    o: L.ents.map(firstNode), br: 0, sp: 0, pulse: 0, rev: L.def.rev ? 1 : 0, touch: 0, dead: 0, win: 0, lit: [], hl: 0, ev: [] };
  // some things have already lived before the story starts
  L.ents.forEach((e, i) => {
    for (let k = 0; k < (e.pre || 0); k++) w.o[i] = advance(L, w, e, i, w.o[i]);
  });
  w.ev = [];
  return w;
}

// a thing whose place depends only on its own time
function place(e, s) {
  if (e.k === 'plat' || e.k === 'gate' || e.k === 'saw') {
    let u;
    if (e.mode === 'once') u = smooth(clamp(s.t / e.T, 0, 1));
    else if (e.mode === 'loop') { u = s.t / e.T + e.ph; u -= Math.floor(u); }
    else u = wave(s.t / e.T + e.ph);
    s.x = e.x0 + e.dx * u; s.y = e.y0 + e.dy * u;
  } else if (e.k === 'flower') {
    let u = smooth(clamp(s.t / e.T, 0, 1));
    if (e.stay && s.t > e.T + e.stay) u = 1 - smooth(clamp((s.t - e.T - e.stay) / e.fade, 0, 1));
    s.y = e.y0 - e.rise * u;
  }
}

export const iceLeft = (e, s) => clamp(1 - s.t / e.T, 0, 1);
export const fireOn = (e, s) => { const c = e.on + e.off; let t = s.t + (e.ph || 0) * c; t -= Math.floor(t / c) * c; return t < e.on; };
export const heartX = (e, s) => s.x + (e.hx || 0);
export const heartY = (e, s) => e.k === 'flower' ? e.y0 + (e.hy || 0) : s.y + (e.hy || 0);

function gone(e, s) { return s.m === 9 || (e.k === 'ice' && s.t >= e.T * 0.93); }
export { gone };

// the box a thing takes up; null when it takes up nothing
export function boxOf(e, s) {
  if (!e.solid || gone(e, s)) return null;
  let t = s.y - e.h / 2, b = s.y + e.h / 2;
  if (e.k === 'ice') b = t + e.h * iceLeft(e, s);         // melts from below, what stands on it stays level
  return { l: s.x - e.w / 2, r: s.x + e.w / 2, t, b, one: e.solid === 2 };
}

export function tileAt(L, w, x, y) {
  if (L.endless) return x < 0 || x >= COLS ? 1 : y >= L.floor ? 1 : 0;
  if (x < 0 || x >= L.cols) return 1;
  if (y < 0 || y >= L.rows) return 0;
  const i = y * L.cols + x, c = L.solid[i];
  if (c === 4) return (w.br >> L.crackId[i]) & 1 ? 0 : 1;
  return c;
}

const breakAt = (L, w, x, y) => {
  if (L.endless || x < 0 || x >= L.cols || y < 0 || y >= L.rows) return 0;
  const id = L.crackId[y * L.cols + x];
  if (id < 0 || (w.br >> id) & 1) return 0;
  w.ev.push(['break', x + 0.5, y + 0.5]);
  return 1 << id;
};

// How far a body may fall. Returns the height of the floor its feet meet, or null.
function floorUnder(L, w, x, hw, feet, next, self, minTop) {
  let best = null, on = -1;
  const l = Math.floor(x - hw + 0.001), r = Math.floor(x + hw - 0.001);
  for (let ty = Math.floor(feet - 0.001); ty <= Math.floor(next + 0.001); ty++) {
    if (ty < feet - 0.05) continue;
    for (let tx = l; tx <= r; tx++) {
      const c = tileAt(L, w, tx, ty);
      if (c === 1 || c === 2) { if (best === null || ty < best) { best = ty; on = -1; } }
    }
    if (best !== null) break;
  }
  for (let i = 0; i < L.ents.length; i++) {
    if (i === self || !L.ents[i].solid) continue;
    const s = w.o[i];
    if (Math.abs(s.y - feet) > 6) continue;
    const b = boxOf(L.ents[i], s);
    if (!b || b.r <= x - hw + 0.02 || b.l >= x + hw - 0.02) continue;
    if (b.t >= feet - (b.one ? minTop || 0.06 : Math.min(0.1, minTop || 0.06)) && b.t <= next + 0.001 && (best === null || b.t < best)) { best = b.t; on = i; }
  }
  return best === null ? null : { y: best, on };
}

function sideBlocked(L, w, x, y, hw, hh, self) {
  const l = Math.floor(x - hw), r = Math.floor(x + hw), t = Math.floor(y - hh + 0.02), b = Math.floor(y + hh - 0.02);
  for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) if (tileAt(L, w, tx, ty) === 1) return true;
  for (let i = 0; i < L.ents.length; i++) {
    if (i === self || L.ents[i].solid !== 1) continue;
    const s = w.o[i];
    if (Math.abs(s.y - y) > 6) continue;
    const q = boxOf(L.ents[i], s);
    if (q && q.r > x - hw + 0.001 && q.l < x + hw - 0.001 && q.b > y - hh + 0.02 && q.t < y + hh - 0.02) return true;
  }
  return false;
}

// one step in the life of a thing
function advance(L, w, e, i, s) {
  const n = { p: L.forget ? null : s, x: s.x, y: s.y, vx: s.vx, vy: s.vy, t: s.t + DT, m: s.m, b: 0 };
  if (s.m === 9) return s;
  switch (e.k) {
    case 'plat': case 'gate': case 'saw': case 'flower': place(e, n); break;
    case 'leaf': n.y = s.y + e.vy * DT; if (e.max && n.y > e.y0 + e.max) n.y = e.y0 + e.max; {
      const f = floorUnder(L, w, n.x, e.w / 2 - 0.1, s.y + e.h / 2, n.y + e.h / 2, i);
      if (f) n.y = f.y - e.h / 2;
    } break;
    case 'ice': if (s.t < e.T && n.t >= e.T * 0.93 && s.t < e.T * 0.93) w.ev.push(['melt', s.x, s.y]); break;
    case 'arrow': {
      if (s.m) break;                                   // already stuck
      n.x = s.x + e.face * e.sp * DT;
      const tip = n.x + e.face * e.w / 2;
      let hit = tileAt(L, w, Math.floor(tip), Math.floor(n.y)) === 1;
      for (let j = 0; !hit && j < L.ents.length; j++) {
        if (j === i || L.ents[j].solid !== 1) continue;
        const q = boxOf(L.ents[j], w.o[j]);
        if (q && tip > q.l && tip < q.r && n.y > q.t && n.y < q.b) hit = true;
      }
      if (hit) { n.m = 1; n.x += e.face * 0.12; w.ev.push(['stick', tip, n.y]); }
      break;
    }
    case 'fire': if (fireOn(e, n) && !fireOn(e, s)) w.ev.push(['flame', s.x, s.y]); break;
    case 'rock': case 'bomb': case 'beast': {
      const hh = e.h / 2, hw = e.w / 2;
      if (e.k === 'beast') {
        const d = w.h.x - s.x;
        const want = Math.abs(d) > 0.35 ? Math.sign(d) * e.sp : 0;
        n.vx = s.vx + clamp(want - s.vx, -0.5, 0.5);
        const nx = s.x + n.vx * DT;
        if (sideBlocked(L, w, nx, s.y - 0.05, hw * 0.9, hh * 0.8, i)) {
          n.vx = 0;                                      // it leaps on a step, but it is afraid of gaps no more than of the dark
          if (s.vy === 0 && want && s.t > 0.1 && !sideBlocked(L, w, s.x + Math.sign(want) * 0.3, s.y - 1.1, hw * 0.9, hh * 0.8, i)) s = { ...s, vy: -9 };
        } else n.x = nx;
      }
      // carried by whatever holds it
      n.vy = Math.min(FALL, s.vy + G * DT);
      const feet = s.y + hh, next = feet + n.vy * DT;
      const f = n.vy < 0 ? null : floorUnder(L, w, n.x, hw - 0.04, feet, next, i, 0.09);
      if (f) {
        if (s.vy > 5) {
          w.ev.push([e.k === 'beast' ? 'step' : 'thud', n.x, f.y, s.vy]);
          if (e.k === 'rock') {                          // a heavy landing breaks cracked stone
            const ty = Math.round(f.y);
            for (let tx = Math.floor(n.x - hw + 0.05); tx <= Math.floor(n.x + hw - 0.05); tx++) n.b |= breakAt(L, w, tx, ty);
            w.br |= n.b;
          }
        }
        n.y = f.y - hh; n.vy = n.b ? s.vy * 0.5 : 0;
      } else n.y = s.y + n.vy * DT;
      if (tileAt(L, w, Math.floor(n.x), Math.floor(n.y + hh * 0.5)) === 3 || (!L.endless && n.y > L.rows + 2)) {
        if (e.k === 'beast') { n.m = 9; w.ev.push(['poof', n.x, n.y]); }
      }
      if (e.k === 'bomb' && n.t >= e.T) {
        n.m = 9; w.ev.push(['boom', n.x, n.y, e.r]);
        for (let ty = Math.floor(n.y - e.r); ty <= n.y + e.r; ty++) for (let tx = Math.floor(n.x - e.r); tx <= n.x + e.r; tx++) {
          const dx = tx + 0.5 - n.x, dy = ty + 0.5 - n.y;
          if (dx * dx + dy * dy < e.r * e.r + 0.3) n.b |= breakAt(L, w, tx, ty);
        }
        w.br |= n.b; n.blast = 1;
      }
    }
  }
  return n;
}

function retreat(L, w, e, s) {
  if (s.p) { if (s.b) { w.br &= ~s.b; w.ev.push(['mend', s.x, s.y]); } return s.p; }
  if (s.t <= 0 && (e.k === 'plat' || e.k === 'saw' || e.k === 'fire') && e.mode !== 'once') {   // endless motions have no first moment
    const n = { p: null, x: s.x, y: s.y, vx: 0, vy: 0, t: s.t - DT, m: 0, b: 0 }; place(e, n); return n;
  }
  return s;
}

// light: null while the finger is off the glass, else {x, y}
export function step(L, w0, light) {
  if (w0.dead || w0.win) return w0;
  if (!light) { if (!w0.lit.length && !w0.hl && !w0.ev.length) return w0; return { ...w0, lit: [], hl: 0, ev: [] }; }
  const w = { n: w0.n + 1, h: w0.h, o: w0.o.slice(), br: w0.br, sp: w0.sp, pulse: Math.max(0, w0.pulse - 1), rev: w0.rev,
    touch: w0.touch, dead: 0, win: 0, lit: [], hl: 0, ev: [] };
  if (w0.ghost) w.ghost = 1;
  const R2 = L.R * L.R, all = w0.pulse > 0;
  const two = L.twin ? (L.twin === 'x' ? { x: COLS - light.x, y: light.y } : { x: light.x, y: L.rows - light.y }) : null;
  const inside = (x, y) => {
    if ((x - light.x) ** 2 + (y - light.y) ** 2 < R2) return 1;
    return two && (x - two.x) ** 2 + (y - two.y) ** 2 < R2 ? 2 : 0;
  };

  // things
  const near = L.endless ? 13 : 1e9;
  for (let i = 0; i < L.ents.length; i++) {
    const e = L.ents[i], s = w0.o[i];
    if (e.dead || Math.abs(s.y - w0.h.y) > near) continue;
    if (all || inside(heartX(e, s), heartY(e, s))) {
      w.lit.push(i);
      w.o[i] = w0.rev ? retreat(L, w, e, s) : advance(L, w, e, i, s);
    }
  }
  // what rests on a moving thing goes with it
  for (const i of w.lit) {
    const e = L.ents[i];
    if (!e.body || w0.rev) continue;
    const a = w0.o[i];
    for (const j of w.lit) {
      if (j === i || L.ents[j].body || !L.ents[j].solid) continue;
      const q0 = boxOf(L.ents[j], w0.o[j]), q1 = boxOf(L.ents[j], w.o[j]);
      if (!q0 || !q1) continue;
      if (Math.abs(q0.t - (a.y + e.h / 2)) < 0.08 && q0.r > a.x - e.w / 2 && q0.l < a.x + e.w / 2) {
        const n = w.o[i];
        w.o[i] = { ...n, x: n.x + (w.o[j].x - w0.o[j].x), y: q1.t - e.h / 2, vy: 0 };
        break;
      }
    }
  }

  const hi = w0.ghost ? 0 : all ? 1 : inside(w0.h.x, w0.h.y);
  if (hi) {
    w.hl = 1;
    // of two lights the hero follows the finger, and the reflection only when it alone holds him
    hero(L, w0, w, hi === 2 ? two : light);
  }

  // danger: only the living can hurt, and only the living can be hurt
  if (hi && !w.dead) {
    const h = w.h;
    if (!L.endless && h.y > L.rows + 0.6) die(w, 'fall');
    if (tileAt(L, w, Math.floor(h.x), Math.floor(h.y + HH * 0.6)) === 3) die(w, 'dark');
    for (const i of w.lit) {
      if (w.dead) break;
      const e = L.ents[i], s = w.o[i];
      if (s.m === 9 && !(s.blast && w0.o[i].m !== 9)) continue;
      const dx = Math.abs(h.x - s.x), dy = Math.abs(h.y - s.y);
      if (e.k === 'saw') { if (dx * dx + dy * dy < (e.w / 2 + 0.2) ** 2) die(w, 'saw'); }
      else if (e.k === 'beast') { if (dx < 0.62 && dy < 0.6) die(w, 'beast'); }
      else if (e.k === 'bomb') { if (s.blast && dx * dx + dy * dy < (e.r + 0.1) ** 2) die(w, 'boom'); }
      else if (e.k === 'fire') { if (fireOn(e, s) && inFlame(e, s, h)) die(w, 'fire'); }
      else if (e.k === 'arrow' && !s.m && !w0.rev) {
        const tip = s.x + e.face * e.w * 0.36;
        if (Math.abs(tip - h.x) < 0.36 && dy < 0.38 && h.on !== i) die(w, 'arrow');
      }
    }
  }
  // the dark, the falling stone and the arrow spare no beast
  for (let i = 0; i < L.ents.length; i++) {
    if (L.ents[i].k !== 'beast' || w.o[i].m === 9) continue;
    const s = w.o[i];
    for (const j of w.lit) {
      const e = L.ents[j], a = w.o[j];
      const rockHit = e.k === 'rock' && a.vy > 3 && Math.abs(a.x - s.x) < e.w / 2 + 0.3 && Math.abs(a.y - s.y) < e.h / 2 + 0.3;
      const arrowHit = e.k === 'arrow' && !a.m && Math.abs(a.x + e.face * e.w / 2 - s.x) < 0.45 && Math.abs(a.y - s.y) < 0.45;
      const blast = e.k === 'bomb' && a.blast && w0.o[j].m !== 9 && (a.x - s.x) ** 2 + (a.y - s.y) ** 2 < e.r * e.r;
      if (rockHit || arrowHit || blast) { w.o[i] = { ...s, p: L.forget ? null : s, m: 9 }; w.ev.push(['poof', s.x, s.y]); break; }
    }
  }

  if (hi && !w.dead) {
    const h = w.h;
    for (let k = 0; k < L.sparks.length; k++) {
      const p = L.sparks[k];
      if (!p || (L.endless ? p.got : (w.sp >> k) & 1)) continue;
      if (Math.abs(p.x - h.x) < 0.62 && Math.abs(p.y - h.y) < 0.68) {
        if (L.endless) p.got = 1; else w.sp |= 1 << k;
        w.ev.push(['spark', p.x, p.y, k]);
      }
    }
    let on = 0;
    for (let i = 0; i < L.ents.length; i++) {
      const e = L.ents[i];
      if (e.k !== 'bell' && e.k !== 'glass') continue;
      if (Math.abs(h.x - e.x0) < 0.6 && Math.abs(h.y - e.y0) < 0.75) {
        on = i + 1;
        if (w0.touch !== on) {
          if (e.k === 'bell') { w.pulse = Math.round((e.T || 2) * 60); w.ev.push(['bell', e.x0, e.y0]); }
          else { w.rev = w.rev ? 0 : 1; w.ev.push(['glass', e.x0, e.y0, w.rev]); }
        }
      }
    }
    w.touch = on;
    if (L.exit && Math.abs(h.x - L.exit.x) < 0.42 && Math.abs(h.y - L.exit.y) < 0.62) { w.win = 1; w.ev.push(['win', L.exit.x, L.exit.y]); }
  }
  return w;
}

export function inFlame(e, s, h) {
  const len = e.len;
  if (e.dir === 'u') return Math.abs(h.x - s.x) < 0.5 && h.y + HH > s.y - e.h / 2 - len && h.y - HH < s.y;
  if (e.dir === 'd') return Math.abs(h.x - s.x) < 0.5 && h.y - HH < s.y + e.h / 2 + len && h.y + HH > s.y;
  const f = e.dir === 'r' ? 1 : -1, d = (h.x - s.x) * f;
  return Math.abs(h.y - s.y) < 0.55 && d > -0.2 && d < len + 0.4 + HW;
}

// the world goes on by itself once the way out is found
export const drift = (L, w) => step(L, { ...w, win: 0, dead: 0, rev: 0, pulse: 9, ghost: 1 }, { x: -99, y: -99 });

function die(w, how) { if (!w.dead) { w.dead = 1; w.how = how; w.ev.push(['die', w.h.x, w.h.y, how]); } }

// The hero wants to be where the light is: walks to it, hops over steps and gaps, jumps when it is high above.
function hero(L, w0, w, aim) {
  const a = w0.h, h = { x: a.x, y: a.y, vx: a.vx, vy: a.vy, on: -1, g: 0, air: a.air + 1, dir: a.dir, cd: Math.max(0, a.cd - 1), st: a.st + 1 };
  w.h = h;
  // carried by what is under the feet
  if (a.on >= 0 && a.g) {
    const e = L.ents[a.on], q0 = boxOf(e, w0.o[a.on]), q1 = boxOf(e, w.o[a.on]);
    if (q0 && q1) {
      const mx = w.o[a.on].x - w0.o[a.on].x;
      if (mx && !sideBlocked(L, w, h.x + mx, h.y - 0.03, HW, HH - 0.06, a.on)) h.x += mx;
      const ny = q1.t - HH;
      if (ny > h.y || !headHit(L, w, h.x, ny, a.on)) h.y = ny;
      else if (ny < h.y - 0.001) return die(w, 'crush');
    }
  }
  const tx = aim.x - h.x, ty = aim.y - h.y;
  const dir = Math.abs(tx) > 0.16 ? Math.sign(tx) : 0;
  const want = dir * WALK * Math.min(1, Math.abs(tx) / 0.45);
  h.vx += clamp(want - h.vx, a.g ? -0.75 : -0.42, a.g ? 0.75 : 0.42);
  if (dir) h.dir = dir;

  const canJump = (a.g || a.air < 3) && !h.cd && a.vy >= 0;
  if (canJump) {
    let jump = ty < -1.72;
    if (!jump && dir && Math.abs(tx) > 0.42) {
      const px = h.x + dir * (HW + 0.14);
      if (ty < 0.9 && (blockedAt(L, w, px, h.y + 0.2) || blockedAt(L, w, px, h.y - 0.15)) && !blockedAt(L, w, px, h.y - 1.02) && !blockedAt(L, w, h.x, h.y - 1.02)) jump = true;
      else if (ty < 0.75 && Math.abs(tx) > 0.75 && a.g) {
        const f = floorUnder(L, w, h.x + dir * 0.34, 0.06, h.y + HH, h.y + HH + 1.15, -1, 0.12);
        if (!f) jump = true;
      }
    }
    if (jump) { h.vy = -JUMP; h.cd = 10; h.air = 9; w.ev.push(['jump', h.x, h.y + HH]); }
  }

  // sideways
  let nx = h.x + h.vx * DT;
  if (nx !== h.x && sideBlocked(L, w, nx, h.y, HW, HH, -1) && !sideBlocked(L, w, h.x, h.y, HW, HH, -1)) { nx = h.x; h.vx = 0; }
  h.x = nx;

  // up and down
  h.vy = Math.min(FALL, h.vy + G * DT);
  if (h.vy < 0) {
    const ny = h.y + h.vy * DT;
    if (headHit(L, w, h.x, ny, -1)) h.vy = 0; else h.y = ny;
  } else {
    const feet = h.y + HH, next = feet + h.vy * DT + (a.g && !h.cd ? 0.04 : 0);
    const f = floorUnder(L, w, h.x, HW, feet, next, -1, a.g && !h.cd ? 0.42 : 0.1);
    if (f) {
      if (a.vy > 4 && !a.g) w.ev.push(['land', h.x, f.y, a.vy]);
      h.y = f.y - HH; h.vy = 0; h.g = 1; h.air = 0; h.on = f.on;
    } else h.y += h.vy * DT;
  }

  // something heavy came down on the hero, or a wall closed in
  for (const i of w.lit) {
    const e = L.ents[i];
    if (e.solid !== 1) continue;
    const q = boxOf(e, w.o[i]);
    if (!q || q.r <= h.x - HW + 0.04 || q.l >= h.x + HW - 0.04 || q.b <= h.y - HH + 0.06 || q.t >= h.y + HH - 0.06) continue;
    const q0 = boxOf(e, w0.o[i]) || q;
    if (q0.b <= a.y - HH + 0.25 && q.b > q0.b) {
      if (h.g || h.vy < 0 || true) return die(w, 'crush');
    }
    const left = h.x < (q.l + q.r) / 2, to = left ? q.l - HW - 0.002 : q.r + HW + 0.002;
    if (sideBlocked(L, w, to, h.y, HW, HH - 0.05, i)) return die(w, 'crush');
    h.x = to;
  }
  // the light woke him inside something solid: lift him out
  if (tileAt(L, w, Math.floor(h.x), Math.floor(h.y)) === 1) die(w, 'crush');
}

function blockedAt(L, w, x, y) {
  if (tileAt(L, w, Math.floor(x), Math.floor(y)) === 1) return true;
  for (let i = 0; i < L.ents.length; i++) {
    if (L.ents[i].solid !== 1 || Math.abs(w.o[i].y - y) > 6) continue;
    const q = boxOf(L.ents[i], w.o[i]);
    if (q && x > q.l && x < q.r && y > q.t && y < q.b) return true;
  }
  return false;
}

function headHit(L, w, x, y, skip) {
  const t = Math.floor(y - HH);
  for (let tx = Math.floor(x - HW + 0.03); tx <= Math.floor(x + HW - 0.03); tx++) if (tileAt(L, w, tx, t) === 1) return true;
  for (let i = 0; i < L.ents.length; i++) {
    if (i === skip || L.ents[i].solid !== 1 || Math.abs(w.o[i].y - y) > 6) continue;
    const q = boxOf(L.ents[i], w.o[i]);
    if (q && q.r > x - HW + 0.03 && q.l < x + HW - 0.03 && y - HH < q.b && y - HH > q.t) return true;
  }
  return false;
}
