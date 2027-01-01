// The series: three books, eighteen episodes. Recaps, title cards, staged conversations, travelling companions and the extra chapters between the old ones.
import * as THREE from 'three';
import { V, rand, clamp, lerp, TAU, angDiff, ease, HUE } from '../core/util.js';
import { NPC } from './npc.js';
import { MASTERS, SAGE, FOLK, LIAN, ZIORA } from '../enemies/person.js';
import { SPAR } from '../enemies/masters.js';
import { teach, t as tr } from '../core/i18n.js';
import { limbGeo, rockGeo, merge } from '../world/geo.js';
import { PAL, T } from '../fx/fx.js';
import { EP, WHO } from './script.js';
import { titles } from './titles.js';

const EL = { B: 'earth', L: 'air', N: 'water', T: 'storm', S: 'fire' };
const face = k => k === 'Z' ? ZIORA : k === 'L' ? LIAN : EL[k] ? MASTERS[EL[k]] : k === 'Y' ? SAGE : FOLK[2];
const flat = (a, b) => V(b.x - a.x, 0, b.z - a.z).normalize();

// ================================================================ talking
/** Look around the hero for a clear half circle where everybody can stand. */
function spot(g, n) {
  const P = g.player, L = g.level, best = { s: -1e9, y: 0 }, c = V(P.pos.x, P.pos.y + 1.3, P.pos.z), y0 = Math.atan2(P.flat.x, P.flat.z);
  for (let i = 0; i < 16; i++) { const a = y0 + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * TAU / 16; let s = -Math.abs(angDiff(a, y0)) * .4; for (const [da, d, w] of [[0, 3.4, 3], [-.6, 3, 2], [.6, 3, 2], [1.57, 5.5, 2.4], [-1.57, 5.5, 1.6], [2.4, 3, .6]]) { const q = V(Math.sin(a + da), 0, Math.cos(a + da)), r = L.ray(c, q, d, {}, .3); s -= r.type ? w * (1 - r.d / d) * 2 + w * .4 : 0; const h = L.ground(c.x + q.x * d, c.z + q.z * d, P.pos.y + 1.4, 1).h; if (d < 4) s -= Math.min(3, Math.abs(h - P.pos.y)) * w * .8; if (L.water && h < L.water.y - .3 && d < 4) s -= 3; } if (s > best.s) { best.s = s; best.y = a; } }
  return best.y;
}
/** A conversation cut like an episode: a wide shot, then the camera goes to whoever speaks, always on the same side of the line. */
export function* talk(M, g, lines, o = {}) {
  const C = g.cine, P = g.player, L = g.level, who = [...new Set(lines.map(l => l[0]).concat(o.cast || []))].filter(k => k && k !== 'A' && WHO[k] && k !== 'K'), up = V(0, 1, 0);
  g.scripts.stop('dlg'); if (P.mount) { const m = P.mount; m.free?.(P); m.gone2 = true; P.spawn(...(M.def.stages[M.i]?.cp || [P.pos.x, P.pos.z, 0])); } if (!P.grounded || P.flying) { P.stopFly(); const h = L.ground(P.pos.x, P.pos.z, P.pos.y + .5, 1).h; if (P.pos.y - h > 4 && M.def.stages[M.i]?.cp) P.spawn(...M.def.stages[M.i].cp); else P.pos.y = h; } g.ui.fade(1, .2); yield .24;
  const hid = g.enemies.allies.filter(e => e.rig.root.visible); hid.forEach(e => { e.rig.root.visible = false; e.away = true; }); const folk = (g.crowd?.list || []).filter(q => q.pos.distanceTo(P.pos) < 9); folk.forEach(q => { q.rig.root.visible = false; }); const a0 = spot(g, who.length), cast = {}, n = who.length;
  who.forEach((k, i) => { const a = a0 + (i - (n - 1) / 2) * (n > 3 ? .5 : .66), r = 2.5 + (n > 3 ? .5 : 0), q = new NPC(g, k === 'Y' ? 'warden' : 'cast', P.pos.x + Math.sin(a) * r, P.pos.z + Math.cos(a) * r, { person: face(k), scale: k === 'B' ? 1.1 : k === 'L' ? .95 : 1, y: L.ground(P.pos.x + Math.sin(a) * r, P.pos.z + Math.cos(a) * r, P.pos.y + 1.2, .8).h, yaw: a + Math.PI }); q.a = 1; q.blue = k === 'Z'; q.look0 = i; cast[k] = q; M.npcs.push(q); });
  P.close = true; P.yaw = a0 + Math.PI; const f = V(Math.sin(a0), 0, Math.cos(a0)), side = V(f.z, 0, -f.x), mid = P.pos.clone().addScaledVector(f, 1.3).add(V(0, 1.15, 0)); { const l = L.ray(mid, side, 6, {}, .3), r = L.ray(mid, side.clone().negate(), 6, {}, .3); if ((l.type ? l.d : 9) < (r.type ? r.d : 9) - .5) side.negate(); }
  const hy = (r, d) => { const b = r?.bones?.Head; if (!b) return d; r.root.updateWorldMatrix(true, true); return b.getWorldPosition(V()).y - r.root.position.y + .075; }, HY = { A: 0 }; for (const k in cast) { cast[k].update(1e-3); HY[k] = clamp(hy(cast[k].rig, 1.6), 1.3, 2.1); } const head = k => k === 'A' ? P.pos.clone().add(V(0, HY.A ||= 1.60, 0)) : cast[k].pos.clone().add(V(0, HY[k] + (cast[k].kind === 'warden' ? .14 : 0), 0)), clear = (a, b) => { const d = V().subVectors(b, a), l = d.length(), r = L.ray(a, d.divideScalar(l), l, {}, .25); return r.type && r.d < l ? a.clone().addScaledVector(d, Math.max(.7, r.d - .3)) : b; };
  yield* C.play((function* () {
    g.ui.fade(0, .4); let last = who[0] || 'A', c = 0; C.shake = .16;
    for (const [k, text] of lines) {
      for (const q in cast) cast[q].talk = q === k ? 1 : 0; const d = clamp(1.3 + tr(text).length * .056, 1.9, 8); C.say(WHO[k] ?? '', text, d + .3); const sp = k && (k === 'A' || cast[k]) ? k : null, to = sp === 'A' ? last : 'A';
      P.talk = sp === 'A'; const turn = t => { const w = sp === 'A' ? to : sp || last; if (cast[w]) { const q = cast[w].pos; P.yaw += angDiff(P.yaw, Math.atan2(-(q.x - P.pos.x), -(q.z - P.pos.z))) * .12; } if (o.fn) o.fn(t); };
      let wide = !sp || c === 0; if (wide) { const W = z => clear(mid, mid.clone().addScaledVector(side, z * 4).addScaledVector(f, -1)).distanceTo(mid); if (W(1) < 3) { if (W(-1) > 3) side.negate(); else if (sp) wide = false; } } if (wide) { const R = 4.6 + n * .5, p0 = clear(mid, mid.clone().addScaledVector(side, R).addScaledVector(f, -1.2).add(V(0, .7, 0))), p1 = clear(mid, mid.clone().addScaledVector(side, R * .8).addScaledVector(f, .6).add(V(0, .35, 0))); yield* C.shot(d, { p: [p0, p1], l: [mid.clone().add(V(0, .1, 0))], fov: [44, 38], fn: turn, e: ease.linear }); }
      else {
        const h = head(sp), H = head(to), dir = flat(h, H), z = (c % 4 === 3 ? .10 : 0); if (c % 3 === 2 && n) { const q = H.clone().addScaledVector(dir, .62).addScaledVector(side, .52).add(V(0, .10, 0)); yield* C.shot(d, { p: [clear(h, q), clear(h, q.clone().addScaledVector(dir, -.18))], l: [h.clone().add(V(0, -.04, 0))], fov: [41, 37], fn: turn, e: ease.linear }); }
        else { const q = h.clone().addScaledVector(dir, 1.32).addScaledVector(side, .62).add(V(0, -.06 + z, 0)); yield* C.shot(d, { p: [clear(h, q), clear(h, q.clone().addScaledVector(dir, -.22))], l: [h.clone().addScaledVector(side, -.05).add(V(0, -.03, 0))], fov: [40, 35], fn: turn, e: ease.linear, roll: c % 5 === 4 ? [.03, .05] : [0, 0] }); }
      }
      if (sp && sp !== 'A') last = sp; c++;
    }
    if (o.end) yield* o.end(cast, C);
  })()); C.shake = .25; P.talk = P.close = false; for (const k in cast) M.drop(cast[k]); folk.forEach(q => { q.rig.root.visible = true; }); hid.forEach(e => { e.away = false; e.rig.root.visible = true; });
}

// ================================================================ recap, title and teaser
/** Painted memories of the last episode, with a voice over them. */
export function* recap(M, g) { const E = M.def.ep; if (!E?.prev || g.settings.recap === false) return; yield* g.cine.play((function* () { g.ui.fade(1, 0); yield .1; g.ui.fade(0, .6); g.ui.story(null, E.id === 1 ? 'Long ago' : 'Previously'); yield 1.5; for (const [img, text] of E.prev) { const d = clamp(1.8 + tr(text).length * .058, 3, 8); g.ui.story(img, text); yield d; } g.ui.fade(1, .3); yield .35; g.ui.story(false); })(), { cut: true }); g.ui.story(false); if (E.id === 1) yield* opening(g); }
/** The opening of the series: once, before the first episode. */
function* opening(g) { yield* g.cine.play(titles(g, g.cine), { cut: true }); g.ui.fade(1, 0); }
export function title(M, g) { const E = M.def.ep; if (E) g.ui.episode(E.book, E.n, E.title); }
export function* teaser(M, g) { const E = M.def.ep; if (!E?.tease) return; yield* talk(M, g, E.tease, { cast: E.teaseCast }); yield* g.cine.play((function* () { g.ui.fade(1, 0); g.ui.story(null, E.last ? 'The end of the book' : 'To be continued'); g.audio.play('stinger', null, .6); g.ui.fade(0, .5); yield 2.2; g.ui.fade(1, .3); yield .35; g.ui.story(false); })(), { cut: true }); g.ui.story(false); }

// ================================================================ companions
/** Friends who walk with the hero. They fight, fall over and get up again; the hard part is still yours. */
export function party(M, g, list) {
  const E = g.enemies, P = g.player, A = E.allies.filter(e => e.tag === 'pal'); for (const e of A) if (!list?.includes(e.pal)) { e.remove(); E.allies = E.allies.filter(q => q !== e); }
  for (const [i, k] of (list || []).entries()) { if (E.allies.some(e => e.pal === k)) continue; const el = EL[k] || 'fire', S = SPAR[el], a = P.yaw + (i ? -.6 : .6), x = P.pos.x + Math.sin(a) * 3, z = P.pos.z + Math.cos(a) * 3; const e = E.spawn(S[1], x, z, { team: 0, tag: 'pal', y: P.pos.y + 1, name: WHO[k], person: face(k), skill: .75, hpK: 6, fly: true, powK: .34, master: true, blue: k === 'Z' }); e.pal = k; e.deathless = true; }
}

// ================================================================ extra chapters
const glow = (c, k = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
/** The nearest open, dry, level place to a wished-for point. */
export function open(L, x, z, y = null, R = 26) {
  const ok = (X, Z) => { const h = L.h(X, Z), g = L.ground(X, Z, (y ?? h) + 2.4, 1).h; if (L.water && g < L.water.y + .1) return false; if (y !== null && Math.abs(g - y) > 3 || L.def.lava !== undefined && g < L.def.lava + .4) return false; const p = V(X, g + .05, Z); L.collide(p, .8, 1.8, .5); return Math.hypot(p.x - X, p.z - Z) < .12 && L.ceiling(X, Z, g + 1.5) > g + 3; };
  if (ok(x, z)) return [x, z]; for (let r = 2; r < R; r += 2) for (let a = 0; a < TAU; a += 2 / r) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (ok(X, Z)) return [X, Z]; } return [x, z];
}
/** Enemies arrive around a point, on ground they can fight on and in sight of it. */
function around(M, g, list, x, z, r, y, o) { const L = g.level, c = V(x, y + 1.4, z); for (const k of list) { let best = null; for (let i = 0; i < 14; i++) { const a = rand(TAU), d = r * rand(.55, 1), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, h = L.ground(X, Z, y + 3, 1.5).h; if (Math.abs(h - y) > 3.2 || L.water && h < L.water.y) continue; const q = V(X, h + 1.4, Z).sub(c), l = q.length(), t = L.ray(c, q.divideScalar(l), l, {}, .3); if (t.type && t.d < l - 1) continue; best = [X, Z, h]; break; } best ||= [x + rand(-4, 4), z + rand(-4, 4), y]; g.enemies.spawn(k, best[0], best[1], { tag: 'x', sight: 99, y: best[2] + .5, ...o }); } }
/** Every extra chapter begins with both feet on the ground. */
const land = (g, cp) => { const P = g.player; if (P.mount) P.mount.free?.(P); P.freeFly = false; if (P.flying) P.stopFly(); if (P.pos.y - g.level.ground(P.pos.x, P.pos.z, P.pos.y + .5, 1).h > 5) P.spawn(...cp); };
const near = (P, l) => l.slice().sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z))[0];
/** Break a few guarded things the enemy has planted. kinds: spike, drum, beacon */
export const breaker = o => ({ cp: o.cp, xp: .06, team: o.team, pre: o.pre, post: o.post, *run(M, g, L) {
  land(g, o.cp); o.open?.(M, g, L); if (o.say) M.dlg(...o.say.map(([w, x]) => [WHO[w], x])); M.obj(o.obj); const P = g.player, S = o.at.map((at, i) => { const [x, z] = open(L, ...at), y = L.h(x, z), q = { x, z, y, ok: false }, m = new THREE.Group(), dark = L.mat('rock'); if (o.kind === 'drum') { const b = new THREE.Mesh(new THREE.CylinderGeometry(1.15, .9, 1.5, 18), new THREE.MeshStandardMaterial({ color: 0x7a2a1c, roughness: .7 })), h = new THREE.Mesh(new THREE.CylinderGeometry(1.17, 1.17, .14, 18), new THREE.MeshStandardMaterial({ color: 0xe2cfa4, roughness: .9 })); b.position.y = 1.2; h.position.y = 2; m.add(b, h); for (const a of [0, 2.1, 4.2]) { const l = new THREE.Mesh(limbGeo([V(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3), V(Math.cos(a) * .8, 1.6, Math.sin(a) * .8)], [.12, .09], 6), new THREE.MeshStandardMaterial({ color: 0x4a3020 })); m.add(l); } } else { const b = new THREE.Mesh(limbGeo([V(0, -1, 0), V(.2, 1.4, .1), V(-.15, 3, 0), V(.25, 4.6, .1)], [.75, .55, .34, .05], 9), dark), c = new THREE.Mesh(new THREE.OctahedronGeometry(.42, 0), glow(o.col || 0xb04aff)); c.position.set(0, 5.3, 0); m.add(b, c); q.c = c; } m.traverse(e => { if (e.isMesh) e.castShadow = true; }); q.b = M.prop(m, x, y, z, 1.5, 3, () => { q.ok = true; g.fx.explosion(V(x, y + 1.6, z), 1.6, o.kind === 'drum' ? 'earth' : 'dark'); g.shake(.4); g.audio.play('break', V(x, y, z), 1); g.gainXp(M.def.xp * .008); }, { solid: true }); return q; });
  let tk = 0; yield () => { const l = S.filter(q => !q.ok), n = near(P, l); tk -= g.dt; for (const q of l) { if (!q.woke && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 26) { q.woke = 1; around(M, g, o.foes[S.indexOf(q) % o.foes.length], q.x, q.z, 9, q.y, { emerge: 'ground' }); } if (q.c) q.c.rotation.y += g.dt * 2; if (tk < 0 && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 70) { g.fx.ring(V(q.x, q.y + 2, q.z), 6, o.col || 0xb04aff, 1.1, .12); if (o.kind === 'drum') g.audio.play('stomp', V(q.x, q.y, q.z), .8); } } if (tk < 0) tk = 1.5; M.way = n ? V(n.x, n.y + 4, n.z) : null; M.sub(`${S.length - l.length} of ${S.length} destroyed`); return !l.length; }; M.way = null; M.sub(''); M.obj(o.rest || 'Defeat the ones who are left'); yield M.clear('x'); M.sub('');
} });
/** Hold a circle while something inside it gathers strength. */
export const holder = o => ({ cp: o.cp, xp: .07, team: o.team, pre: o.pre, post: o.post, *run(M, g, L) {
  land(g, o.cp); if (o.say) M.dlg(...o.say.map(([w, x]) => [WHO[w], x])); const P = g.player, [x, z] = open(L, ...o.at, o.y ?? null), y = o.y ?? L.ground(x, z, L.h(x, z) + 6, 2).h, R = o.r || 9; M.obj(o.obj, V(x, y + 2.5, z)); yield () => Math.hypot(P.pos.x - x, P.pos.z - z) < R; M.way = null; let k = 0, sp = 0, w = 0, tk = 0, was = 0; yield () => { const dt = g.dt, al = g.enemies.alive('x'), ins = Math.hypot(P.pos.x - x, P.pos.z - z) < R; if (ins) k += dt / (o.t || 45); if (al < was) { k += .035 * (was - al); g.audio.play('relic', null, .18); } was = al; sp -= dt; tk -= dt; if (sp < 0 && k < .9 && al < 5) { sp = 5.5; around(M, g, o.foes[w++ % o.foes.length], x, z, R + 5, y, { emerge: o.emerge || 'portal' }); } if (tk < 0) { tk = 1; g.fx.ring(V(x, y + .25, z), R, ins ? 0xffd070 : 0x8090a0, 1.1, .08); } M.way = ins ? null : V(x, y + 2.5, z); M.sub(ins ? `${Math.min(99, Math.round(k * 100))}%` : `${Math.min(99, Math.round(k * 100))}% · Return to the circle`); return k >= 1; }; M.sub(''); if (o.burst) { g.fx.explosion(V(x, y + 1.5, z), 3, o.burst); g.fx.shock(V(x, y + 1, z), 26, 3, .8); g.shake(.7); g.audio.play('explode', V(x, y, z), 1); for (const e of g.enemies.list) if (e.tag === 'x' && !e.dead) e.damage({ dmg: 1e5, el: 'end', dir: V(0, 1, 0) }); } M.obj('Defeat the ones who are left'); yield M.clear('x');
} });
/** Walk somebody home. They stop when there is danger or when you fall behind. */
export const walker = o => ({ cp: o.cp, xp: .07, team: o.team, pre: o.pre, post: o.post, *run(M, g, L) {
  land(g, o.cp); const P = g.player, W = o.path, N = (o.folk || [3, 4]).map((i, j) => M.npc('folk', W[0][0] + j * 1.4 - .7, W[0][1] + (j % 2) * 1.3, { i, face: false })); if (o.say) M.dlg(...o.say.map(([w, x]) => [WHO[w] || w, x])); M.obj(o.obj, W.at(-1)); let i = 1; const amb = new Set(); yield () => { const h = N[0], [x, z] = W[i], foe = g.enemies.list.some(e => !e.dead && Math.hypot(e.pos.x - h.pos.x, e.pos.z - h.pos.z) < 22), far = Math.hypot(P.pos.x - h.pos.x, P.pos.z - h.pos.z) > 16; if (foe || far) { N.forEach(n => { n.to = null; n.vel.set(0, 0, 0); n.crouch = foe; }); M.sub(foe ? 'Clear the road' : 'They are waiting for you'); M.way = foe ? null : h.pos.clone().add(V(0, 2.4, 0)); } else { M.way = V(W.at(-1)[0], L.h(...W.at(-1)) + 2.5, W.at(-1)[1]); N.forEach((n, j) => { n.crouch = false; if (!n.to) n.walk(x + j * 1.3 - .6, z + (j % 2), 3.6); }); M.sub(''); if (Math.hypot(h.pos.x - x, h.pos.z - z) < 2.4) { i++; N.forEach(n => { n.to = null; }); const k = o.foes[i - 2]; if (k && !amb.has(i)) { amb.add(i); around(M, g, k, h.pos.x, h.pos.z, 13, h.pos.y, { emerge: 'portal' }); } } } return i >= W.length; }; M.sub(''); if (o.thanks) M.dlg(...o.thanks.map(([w, x]) => [WHO[w] || w, x])); yield 2; N.forEach(n => M.drop(n));
} });
/** Find people hiding in a burning place. */
export const seeker = o => ({ cp: o.cp, xp: .06, team: o.team, pre: o.pre, post: o.post, *run(M, g, L) {
  land(g, o.cp); if (o.say) M.dlg(...o.say.map(([w, x]) => [WHO[w], x])); M.obj(o.obj); const P = g.player, S = o.at.map((at, i) => { const [x, z] = open(L, ...at), n = M.npc('folk', x, z, { crouch: true, i: (o.i || 0) + i }); return { n, x: n.pos.x, z: n.pos.z, y: n.pos.y, ok: false }; }); yield () => { const l = S.filter(q => !q.ok), n = near(P, l); for (const q of l) { if (!q.woke && o.foes && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 20) { q.woke = 1; const k = o.foes[S.indexOf(q)]; if (k) around(M, g, k, q.x, q.z, 9, q.y, { emerge: 'portal' }); } if (Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 3.2 && Math.abs(P.pos.y - q.y) < 4) { g.ui.prompt(o.label || 'Help them up'); if (g.input.hit('interact')) { q.ok = true; q.n.crouch = false; q.n.lift = 1; g.audio.play('relic', null, .5); g.fx.ring(V(q.x, q.y + .3, q.z), 4, 0xffe0a0, .8, .14); g.gainXp(M.def.xp * .008); const s = o.thanks?.[S.indexOf(q) % o.thanks.length]; if (s) M.dlg([o.who || 'Villager', s]); } } } M.way = n ? V(n.x, n.y + 2.6, n.z) : null; M.sub(`${S.length - l.length} of ${S.length} found`); return !l.length; }; M.way = null; M.sub(''); yield 1.5;
} });
/** A duel with a named rival outside the boss arena. */
export const duel = o => ({ cp: o.cp, xp: .09, pre: o.pre, post: o.post, *run(M, g, L) { const A = L.arena, [x, z] = o.at, y = o.y; L.arena = { x, z, r: o.r || 24, y: y ?? L.ground(x, z, L.h(x, z) + 6, 2).h }; o.open?.(M, g, L); yield* M.boss(o.id, x, z, [x + (o.off?.[0] ?? 0), z + (o.off?.[1] ?? 14), 0, ...(y !== undefined ? [y] : [])]); g.celest.stop?.(); L.arena = A; } });

/** Put the series into the missions: extra chapters, scenes before and after stages, who walks along. */
export function weave(list) {
  const mk = { breaker, holder, walker, seeker, duel }; for (const m of list) { const E = EP[m.id]; if (!E) continue; m.ep = E; const old = m.stages.slice(), S = []; old.forEach((s, i) => { for (const [at, kind, o] of E.extra || []) if (at === i) S.push(mk[kind]({ ...o, pre: o.scene && scene(o.scene) })); const pre = E.before?.[i], post = E.after?.[i]; S.push(Object.assign(s, pre ? { pre: scene(pre) } : null, post ? { post: scene(post) } : null, E.team?.[i] ? { team: E.team[i] } : null)); }); for (const [at, kind, o] of E.extra || []) if (at >= old.length) S.push(mk[kind]({ ...o, pre: o.scene && scene(o.scene) })); m.stages = S; } return list;
}
const scene = l => function* (M, g) { yield* talk(M, g, l); };
