// The trailer. The game films itself: every shot is played live by the engine, with real spells, real dragons and no video files.
import { V, TAU, ease, clamp, lerp, smooth } from '../core/util.js';
import { ZIORA } from '../enemies/person.js';
import { ride, actor } from './missions3.js';
import { SkyShip } from './ships.js';
import { flame } from '../enemies/drake.js';
import { titles } from './titles.js';

const down = (g, k, on) => { const I = g.input, c = I.keys[k] || k; I.down[c] = on; if (on) I.pressed[c] = true; };
/** The hero's hands, moved by the director. */
const act = (g, el, key, hold = .06) => { const P = g.player; if (P.el !== el) P.abil.select(el); P.abil.cd = {}; P.abil.busy = 0; P.en = g.prog.maxEn; down(g, key, true); g.scripts.run((function* () { yield hold; down(g, key, false); })(), 'reel'); };
const at = (g, x, z, yaw, y = null) => { const P = g.player; P.spawn(x, z, yaw, y); P.yaw = yaw; P.pitch = 0; };
/** A shot whose first frame is held while the scene is being set. */
const take = function* (C, lead, T, o, go) { yield* C.shot(lead, { p: [o.p[0]], l: [o.l[0]], fov: [o.fov[0], o.fov[0]], e: ease.linear }); go?.(); yield* C.shot(T, o); };
/** A point seen from the hero: right, up, forward. */
const by = (g, r, u, f) => { const P = g.player, s = Math.sin(P.yaw), c = Math.cos(P.yaw); return V(P.pos.x + c * r - s * f, P.pos.y + u, P.pos.z - s * r - c * f); };
const crowd = (g, kinds, d = 9, w = 2.4, hp = 1) => kinds.map((k, i) => { const p = by(g, (i - (kinds.length - 1) / 2) * w, 0, d + (i % 2) * 1.6), e = g.enemies.spawn(k, p.x, p.z, { tag: 'reel' }); e.yaw = Math.atan2(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z); e.maxHp = e.hp = hp; e.poise = 1; return e; });
/** Already at full speed on the ride of this element. */
const dashOff = (g, el, x, z, yaw) => { const P = g.player, W = g.level.water; at(g, x, z, yaw, Math.max(g.level.h(x, z), (W?.y ?? -99) + .1)); P.swim = false; P.sy = P.pos.y; P.abil.select(el); P.vel.set(-Math.sin(yaw) * 13, 0, -Math.cos(yaw) * 13); P.grounded = true; const s = g.body.sk; s.off(); s.T = 1.1; s.on = true; s.k = g.body.skim = 1; g.body.yaw = yaw + Math.PI; down(g, 'fwd', true); down(g, 'sprint', true); };
const sky = (g, k) => { g.celest.next = 1e9; g.celest.start(k, 1e9, { now: true, hold: true }); };

export const REEL = [
  { map: 1, card: 'For a hundred years the four elements slept.', *run(g, L, P, C) {
    at(g, 0, 60, 0); g.crowd.fill?.(); C.say('', 'This valley has forgotten what fire can do.', 4); yield* C.shot(4.8, { p: [V(118, 58, 96), V(84, 44, 104), V(44, 30, 96)], l: [V(0, 26, 0), V(0, 18, 10), V(0, 12, 20)], fov: [62, 52], e: ease.linear });
    at(g, 0, 114, Math.PI); P.abil.select('fire'); g.body.ready = 9; yield* take(C, .1, 2.7, { p: [() => by(g, -2.6, .8, 3.2), () => by(g, -2.0, 1.1, 2.5)], l: [() => by(g, .1, 1.35, 0), () => by(g, .1, 1.4, 0)], fov: [50, 46], e: ease.linear, fn: t => { if (t > .52) down(g, 'Mouse0', true); } }); down(g, 'Mouse0', false);
    at(g, 0, 117, 0); yield* take(C, .05, 1.9, { p: [() => by(g, 2.9, .8, -3.6), () => by(g, 2.2, 1.0, -3.0)], l: [() => by(g, -1.4, 2.5, 9)], fov: [66, 58], e: ease.linear }, () => { down(g, 'Mouse0', true); }); down(g, 'Mouse0', false);
  } },
  { map: 2, card: 'Then somebody woke who carries all of them.', *run(g, L, P, C) {
    at(g, 0, 24, 0); crowd(g, ['raider', 'raider', 'knight', 'raider', 'raider'], 9); yield* take(C, .1, 1.7, { p: [() => by(g, 3.6, 1.1, -3.4), () => by(g, 4.6, 1.7, -2.8)], l: [() => by(g, -.4, 1.5, 5), () => by(g, -.6, 2.2, 8)], fov: [58, 64], e: ease.out }, () => { act(g, 'earth', 's1'); }); act(g, 'earth', 's3'); yield* C.shot(2.5, { p: [() => by(g, -4, 1.4, -4.6), () => by(g, -5.6, 4.2, -6.6)], l: [() => by(g, 0, 1.5, 3), () => by(g, 0, 1.4, 5)], fov: [58, 70], e: ease.out });
    g.enemies.clear(); g.spells.clear(); at(g, 4, 20, .5); crowd(g, ['raider', 'raider', 'knight', 'raider', 'raider', 'raider'], 10); yield* take(C, .1, 3.3, { p: [() => by(g, -3.4, .7, -3.6), () => by(g, -5.5, 1.4, -5.5)], l: [() => by(g, 0, 2.4, 8), () => by(g, 0, 7, 12)], fov: [62, 74], e: ease.out }, () => { act(g, 'air', 's1'); });
    g.enemies.clear(); g.spells.clear(); at(g, 0, 26, 0); crowd(g, ['raider', 'raider', 'raider', 'raider'], 8); yield* take(C, .1, 1.9, { p: [() => by(g, 4.4, .9, 2.4), () => by(g, 7, 1.8, 3.4)], l: [() => by(g, 0, 1.4, 1), () => by(g, 0, 1.7, 5)], fov: [56, 66], e: ease.out }, () => { act(g, 'fire', 's1'); });
  } },
  { map: 7, card: 'Five cities lit their lanterns again.', *run(g, L, P, C) {
    at(g, 0, 236, 0); P.abil.select('air'); yield* C.shot(4.6, { p: [V(5, L.h(5, 214) + 2.2, 214), V(3, L.h(3, 190) + 5, 192), V(-4, L.h(0, 160) + 26, 166)], l: [V(0, L.h(0, 170) + 5, 170), V(0, L.h(0, 120) + 9, 120), V(0, 36, 0)], fov: [66, 56], e: ease.linear });
    const fly = (x, y, z, yaw) => { P.freeFly = true; P.pos.set(x, y, z); P.vel.set(-Math.sin(yaw) * 24, 0, -Math.cos(yaw) * 24); P.flying || P.toggleFly(); P.yaw = yaw; P.pitch = 0; g.body.flyK = 1; down(g, 'fwd', true); }; fly(34, 58, 190, .28);
    yield* take(C, .2, 3.6, { p: [() => by(g, 4.6, 1.5, 5.2), () => by(g, 3.2, 2.4, -5.5)], l: [() => by(g, 0, .3, 0), () => by(g, -.6, .1, 4)], fov: [60, 72], e: ease.linear, fn: t => { P.en = 999; P.yaw = .28 - Math.sin(t * Math.PI) * .22; P.pitch = -.05 + t * .10; } });
    down(g, 'fwd', false); P.freeFly = false; if (P.flying) P.toggleFly(); at(g, 0, 196, 0); crowd(g, ['knight', 'raider', 'champion', 'raider', 'knight'], 15, 3.4); yield* take(C, .1, 1.34, { p: [() => by(g, -2.6, .6, 4.6), () => by(g, 2.2, 1.0, 4.2)], l: [() => by(g, 0, 1.7, 0), () => by(g, 0, 2.3, 0)], fov: [62, 52], e: ease.linear }, () => { act(g, 'air', 'ult'); });
    yield* C.shot(2.5, { p: [() => by(g, 2.3, .9, -4.6), () => by(g, 3.8, 1.9, -7.4)], l: [() => by(g, -.2, 2.3, 4), () => by(g, -.2, 4.2, 8)], fov: [62, 70], e: ease.out });
  } },
  { map: 4, card: 'Every element carries its master.', *run(g, L, P, C) {
    const Y = 1.963, go = (el, x = -22, z = 158) => dashOff(g, el, x, z, Y);
    go('water'); yield* take(C, .12, 2.5, { p: [() => by(g, 2.4, .5, 4.6), () => by(g, 3.4, 1.0, .6)], l: [() => by(g, 0, .9, .2), () => by(g, 0, .85, .4)], fov: [54, 62], e: ease.io });
    go('air'); yield* take(C, .12, 2.1, { p: [() => by(g, -2.0, .55, -4.2), () => by(g, -3.5, .8, 1.6)], l: [() => by(g, 0, 1.1, .6), () => by(g, 0, 1.0, .2)], fov: [62, 56], e: ease.io });
    go('earth', 5, 146.6); yield* take(C, .12, 2.1, { p: [() => by(g, 4.4, .5, 3.2), () => by(g, 4.8, 1.3, -1.6)], l: [() => by(g, 0, .9, .2), () => by(g, 0, 1.0, -.6)], fov: [56, 60], e: ease.linear });
    go('fire'); yield* take(C, .12, 2.0, { p: [() => by(g, 1.5, .5, 4.8), () => by(g, -1.9, .9, 3.4)], l: [() => by(g, 0, 1.0, 0)], fov: [56, 60], e: ease.linear });
    go('storm'); yield* take(C, .12, 1.9, { p: [() => by(g, -3.8, .6, 3.4), () => by(g, -2.8, 1.5, -4.4)], l: [() => by(g, 0, .9, 0), () => by(g, 0, 1.2, 2.2)], fov: [56, 68], e: ease.linear }); down(g, 'fwd', false); down(g, 'sprint', false);
  } },
  { map: 4, card: 'War is coming by land, by sea,', *run(g, L, P, C) {
    sky(g, 'moon'); at(g, 0, 146, 0); crowd(g, ['tideborn', 'tideborn', 'tideborn', 'tideborn', 'tideborn'], 13, 2.8); yield* take(C, .1, 3.2, { p: [() => by(g, 6.5, 2, -4), () => by(g, 9, 5, -3)], l: [() => by(g, 0, 2.4, 3), () => by(g, 0, 2, 12)], fov: [58, 68], e: ease.out }, () => { act(g, 'water', 's3'); });
    g.enemies.clear(); crowd(g, ['tideborn', 'tideborn', 'tideborn'], 7, 2.6); yield* take(C, .1, 1.9, { p: [() => by(g, 1.9, 1.2, -2.6), () => by(g, 2.4, 1.5, -3.2)], l: [() => by(g, 0, 1.4, 7)], fov: [58, 66], e: ease.out }, () => { act(g, 'storm', 's1', .5); });
  } },
  { map: 9, card: 'and out of the sky.', *run(g, L, P, C) {
    const A = L.arches; at(g, 0, 150, 0); const d = actor(g, 'ember', 1.25, [-6, L.h(0, 20) + 52, -56], 0, { to: V(12, L.h(0, 60) + 30, 160), sp: 40 }); let b = 0; d.aimAt = q => d.center(q).add(V(2, -13, 34)); g.spells.add(dt => { if (d.gone) return false; b += dt; d.fire = b > 1 ? 1 : 0; d.inhale = clamp(b); if (d.fire) flame(d, dt, 46, .9); }); d.say('roar', 1.6);
    yield* C.shot(3.3, { p: [V(16, L.h(16, 70) + 22, 70), V(12, L.h(12, 78) + 24, 78)], l: [() => d.center(V())], fov: [64, 72], fn: t => g.shake(.05 * t) }); d.gone = true;
    const S = ride(g.mission, g, L, [0, 110, 200, Math.PI], { fresh: true }); down(g, 'fwd', true); down(g, 'sprint', true); P.yaw = 0; P.pitch = -.02; const f = [actor(g, 'frost', .9, [-16, 118, 120], Math.PI, { to: V(-40, 128, -300), sp: 30 }), actor(g, 'night', .95, [24, 104, 100], Math.PI, { to: V(60, 120, -300), sp: 30 })];
    yield* take(C, .2, 2.6, { p: [() => S.pos.clone().add(V(23, 5, -20)), () => S.pos.clone().add(V(21, 8, 2))], l: [() => S.center(V()).add(V(0, 1.4, 0))], fov: [56, 64], e: ease.linear }); down(g, 'Mouse0', true); yield* C.shot(3, { p: [() => S.pos.clone().add(V(-34, 5, 4)), () => S.pos.clone().add(V(-28, 7, -12))], l: [() => S.pos.clone().add(V(0, 1, -17))], fov: [60, 66], e: ease.linear, fn: () => { P.en = 999; } }); down(g, 'Mouse0', false); f.forEach(q => { q.gone = true; });
  } },
  { map: 5, card: 'She was taught to win. He was taught to hold on.', *run(g, L, P, C) {
    sky(g, 'comet'); at(g, 0, -47, 0); P.blue = false; P.abil.select('fire'); const E = g.enemies, y = P.pos.y, B = E.spawn('flamecaller', 0, -65, { y, person: ZIORA, name: '', master: true, skill: 1, fly: false, powK: 1 }), M = B.mage; B.brain = () => { B.steer.set(0, 0, 0); M.yaw = Math.PI; M.pitch = 0; B.yaw = TAU; }; M.blue = true; B.hp = B.maxHp = 9999; const cast = (A, id) => { A.busy = 0; A.cd = {}; A.p.en = 999; A.want = false; A.try(id, true); }, z = (x, h, w) => V(x, y + h, w), hers = (x, h, d) => V(B.pos.x + x, y + h, B.pos.z + d);
    yield* take(C, .15, 2.3, { p: [z(2.6, .5, -42.2), z(1.5, .9, -43.2)], l: [z(-.4, 2.0, -52), z(-.2, 1.7, -56)], fov: [56, 46], e: ease.out }, () => { cast(M.abil, 'fireBlast'); });
    yield* take(C, .1, 1.9, { p: [hers(3.0, .7, 4.6), hers(1.7, 1.15, 3.2)], l: [hers(-.1, 1.35, 0), hers(0, 1.45, 0)], fov: [46, 40], e: ease.io }, () => { M.abil.cancel(); M.hands.play('inferno'); M.castGlow = 1; });
    g.clash.start(B, 'fire', 'fire', { auto: t => t < 4.7 ? .5 - .15 * smooth(.9, 3.2, t) + .03 * Math.sin(t * 9) : lerp(.35, .95, ease.io(clamp((t - 4.7) / .9))) });
    yield* C.shot(2.2, { p: [z(13, .9, -57), z(12.2, 1.4, -55.4)], l: [z(0, 1.9, -56), z(0, 1.9, -55.8)], fov: [50, 47], e: ease.out });
    yield* C.shot(1.3, { p: [() => by(g, 1.15, 1.42, 2.2), () => by(g, .85, 1.5, 1.75)], l: [() => by(g, 0, 1.5, .1)], fov: [40, 36], e: ease.linear }); yield* C.shot(1.3, { p: [hers(-1.15, 1.35, 2.2), hers(-.85, 1.42, 1.8)], l: [hers(0, 1.42, .1)], fov: [40, 36], e: ease.linear });
    yield* C.shot(1.15, { p: [z(-10.5, .7, -54), z(-12.5, 1.6, -51)], l: [z(0, 2.0, -57), z(0, 2.6, -60)], fov: [56, 64], e: ease.io }); g.post.flash = .7; yield* C.shot(1.9, { p: [z(5, 1.0, -41), z(4, 1.9, -43.5)], l: [() => by(g, 0, 1.2, 2), () => by(g, 0, 1.5, 1)], fov: [52, 46], e: ease.out }); g.clash.stop();
  } },
  { map: 7, card: 'The star is coming back.', *run(g, L, P, C) {
    sky(g, 'comet'); at(g, 0, 196, 0); P.blue = true; const S = [[-50, 60, 34, .4], [70, 40, 62, 2.2], [0, -20, 84, 3.6], [-90, -10, 70, 5]].map(([x, z, y, a]) => new SkyShip(g, { c: [x, z], R: 60, y: y + 26, a, sp: 7, hp: 1 }));
    yield* C.shot(3.4, { p: [V(16, 62, 170), V(10, 68, 146)], l: [V(0, 86, -60), V(0, 128, -160)], fov: [58, 70], e: ease.linear });
    P.blue = true; P.abil.select('fire'); P.freeFly = true; { let m = 0, x = 0; for (let i = -7; i <= 7; i++) { const r = L.ray(V(i * 14, 72, 170), V(0, 0, -1), 260, {}, 6); if ((r.type ? r.d : 260) > m) { m = r.type ? r.d : 260; x = i * 14; } } P.pos.set(x, 72, 170); } P.vel.set(0, 0, -30); P.flying || P.toggleFly(); P.yaw = 0; P.pitch = 0; g.body.flyK = 1; down(g, 'fwd', true); down(g, 'sprint', true); const w = t => { P.yaw = Math.sin(t * 5) * .16; P.pitch = Math.sin(t * 4) * .1; P.en = 999; };
    yield* C.shot(3, { p: [() => by(g, 3.4, .4, 5), () => by(g, 2.2, 1.6, 3.4)], l: [() => by(g, 0, .4, -1)], fov: [58, 66], e: ease.linear, fn: w }); yield* C.shot(3.4, { p: [() => by(g, 5.5, .7, 3), () => by(g, 8, 3.4, -9)], l: [() => by(g, 0, .5, 1), () => by(g, 0, 1, 7)], fov: [62, 74], e: ease.linear, fn: t => w(1 + t) });
    const s = S.map(q => q).sort((a, b) => a.p.distanceTo(P.pos) - b.p.distanceTo(P.pos))[0]; s.fall(); yield* C.shot(2.6, { p: [() => s.p.clone().add(V(34, -8, 40)), () => s.p.clone().add(V(30, 4, 44))], l: [() => s.p.clone()], fov: [60, 56], e: ease.linear });
    S.forEach(q => { q.m.visible = false; }); down(g, 'fwd', false); down(g, 'sprint', false); P.freeFly = false; if (P.flying) P.toggleFly(); at(g, 0, 60, 0, 36); crowd(g, ['knight', 'raider', 'knight', 'raider', 'knight'], 12, 3); yield* take(C, .1, 3.2, { p: [() => by(g, -3.4, 1, 3.4), () => by(g, -5.5, 1.6, 2)], l: [() => by(g, 0, 1.4, 1), () => by(g, 1, 1.8, 7)], fov: [54, 70], e: ease.io }, () => { act(g, 'fire', 's5', 1.6); });
    g.enemies.clear(); P.freeFly = true; P.pos.set(0, 150, 60); P.vel.set(0, 4, -26); P.flying || P.toggleFly(); P.yaw = 0; P.pitch = .16; g.body.flyK = 1; down(g, 'fwd', true); down(g, 'sprint', true); g.ui.logo(true); yield* C.shot(5, { p: [() => by(g, -3.4, -.6, 3), () => by(g, -9, -4, -16)], l: [() => by(g, 0, .6, 0), () => by(g, -4, 3, 6)], fov: [56, 62], e: ease.linear, fn: () => { P.en = 999; P.yaw = 0; P.pitch = .16; } });
  } },
];
/** The opening titles, on their own. */
REEL.open = { map: 1, card: 'A story about a fire that refused to go out.', *run(g, L, P, C) { yield* titles(g, C); } };
/** One chapter as a mission, so that the engine treats it like any other. */
export const reelDef = i => ({ id: REEL[i].map, lv: 20, xp: 0, trial: true, free: true, reel: i, stages: [{ cp: null, xp: 0, *run(M, g, L) {
  const C = g.cine, P = g.player; g.godMode = true; g.bossMusic = i > 0; P.third = 1; P.camD = 5; C.begin({ skip: false }); C.freeze = false; g.ui.fade(1, 0); yield .1; g.ui.story(false); g.ui.fade(0, .45); yield* REEL[i].run(g, L, P, C); g.ui.fade(1, .5); yield .55; g.input.down = {}; g.reelNext = i + 1; yield () => false; } }] });
