// Four rival masters who come with the comet, the moon and the storm. They fight with the same arts as the hero.
import { TYPES } from './enemy.js';
import { Bender } from './bender.js';
import { MASTERS, DARK, COMETLORD, ZIORA, LIAN } from './person.js';
import { PAL, T } from '../fx/fx.js';
import { G } from '../core/shaderlib.js';
import { V, clamp, rand, TAU, pick, over, ease, HUE } from '../core/util.js';
export { ZIORA, LIAN };

const ZI = { kind: 'flamecaller', el: 'fire', blue: true, yields: true, person: ZIORA };
const DEF = {
  ziora: { ...ZI, id: 'ziora', name: 'Ziora, the Blue Flame', title: 'The last of her house', hp: 1250, powK: .52, intro: ['You burn like a kitchen stove, little coal.', 'I will show you what fire is for.'], mid: ['You are better than the last one. He cried.', 'Stop dodging and be impressed!'], end: 'Enough. You are… annoyingly hard to put out.' },
  ziora2: { ...ZI, id: 'ziora2', name: 'Ziora, the Blue Flame', title: 'Under the comet', hp: 2200, powK: 1.05, intro: ['Do not hold back. He is watching, and he will know.', 'I am sorry, Arlan.'], mid: ['Why will you not hate me? It would be so much easier!', 'He said I was made of ashes. Then BURN!'], end: 'I cannot do it. I had the shot, and I cannot do it. Go. GO, before he sees.' },
  sorga: { id: 'sorga', kind: 'flamecaller', name: 'Sorga, the Cinder Marshal', title: 'Commander of the Ember Fleet', el: 'fire', hp: 2300, powK: 1.05, person: { ...DARK.fire, mask: 0, helm: 1, plume: 0xffa030, armor: 1, beard: .7 }, intro: ['Look up, little one. My lord’s star is here, and tonight every flame on this earth is mine.', 'Kneel, or be kindling.'], mid: ['Your water is steam. Your stone is slag!', 'The comet burns for ME!'], end: 'He is already in the sky… You cannot put out a star.' },
  ilmara: { id: 'ilmara', kind: 'tidecaller', name: 'Ilmara, Weaver of Tides', title: 'She who moves the blood', el: 'water', hp: 2500, powK: 1.0, person: { ...MASTERS.water, hair: 0xe8f0ff, main: 0x22285e, second: 0x141a44, second2: 0xbfe0ff, trim: 0xdff2ff, skin: 0xe8d0c8, sleeve: 'wide', len: .9, halo: 1, seed: 52 }, intro: ['The moon is full, and you are mostly water.', 'Stand still. It hurts less.'], mid: ['Dance for me, little puppet!', 'I can hear your heart. Shall I stop it?'], end: 'She… is letting go of me. The moon. How quiet it is.' },
  vorrik: { id: 'vorrik', kind: 'stormcaller', name: 'Vorrik, Tongue of the Storm', title: 'He who was struck a hundred times', el: 'storm', hp: 2500, powK: 1.0, person: { ...MASTERS.storm, hair: 0x20203a, main: 0x1c1a3c, second: 0x5a4ac0, second2: 0xffe87a, trim: 0xffe87a, beard: .8, armor: .6, plate: 0x2c2a5c, seed: 53 }, intro: ['A hundred times it struck me. A hundred times I stood up.', 'Shall we count yours?'], mid: ['Louder! The sky is listening!', 'Everything between us is lightning!'], end: 'A hundred… and one.' },
  kharzan: { id: 'kharzan', kind: 'flamecaller', name: 'Kharzan, Lord of the Comet', title: 'The last fire', el: 'fire', hp: 2900, powK: 1.1, sky: true, scale: 1.12, person: COMETLORD, intro: ['A hundred years I waited for one night. You thought the Guardian was the danger?', 'I will burn the four from the world until only one is left. Come. Show me the sky!'], mid: ['You fly well, for something I am about to burn.', 'ENOUGH! Let the whole sky be fire!'], end: 'It is… passing. The star is passing. And you are still here.' },
};
const say = (g, who, text) => g.ui.subtitle(who, text, clamp(1.6 + text.length * .06, 2.6, 7));

export class Rival extends Bender {
  constructor(game, mgr, x, z, D, o = {}) {
    super(game, mgr, D.kind, x, z, { def: { ...TYPES[D.kind], ...D, poise: 260, heavy: 1, dodge: .9, xp: 0, speed: 7 }, skill: .95, fly: true, master: true, person: D.person, powK: (D.powK ?? 1) * (D.raw ? 1 : might(game)), y: D.y, name: D.name, ...o }); if (D.blue) this.blue = this.mage.blue = true;
    this.boss = true; this.title = D.title; this.state = 'wait'; this.phase = 1; this.maxHp = this.hp = D.hp * ({ story: .7, normal: 1, master: 1.3 })[game.settings.difficulty]; this.hp *= 1 - (game.resolve || 0); /* the last fight has tired them too */ mgr.boss = this; this.dmgK = 1; this.adds = D.adds; this.mage.fav = 1;
  }
  begin() { this.ceil = this.pos.y + 34; if (this.D.sky) this.floor = this.pos.y - 10; this.state = 'chase'; this.g.ui.boss(this); this.nextT = .8; if (this.D.sky) this.startFly(); }
  /** A rival can close only so many wounds before each new phase. */
  heal(n) { n = Math.min(n * .4, this.maxHp * .1 * this.phase - (this.healed || 0)); if (n > 0) { this.healed = (this.healed || 0) + n; super.heal(n); } }
  /** The lord of the sky never falls out of it, not even when stunned. */
  physics(dt, limp) { if (this.floor && !this.dead && !this.over && this.pos.y < this.floor + 5) { limp = false; if (!this.flying) { this.startFly(); this.vel.set(this.vel.x * .3, 12, this.vel.z * .3); } } return super.physics(dt, limp); }
  relocate() { this.stuck = 0; return false; } alert() { }
  get foe() { return this.target && !this.target.dead ? this.target : this.g.player; }
  damage(o) { if (this.state === 'wait' || this.over || this.immune > 0) return 0; return super.damage({ ...o, knock: (o.knock || 0) * .4, lift: (o.lift || 0) * .4 }); }
  stagger(t) { if (this.over || this.stag > .1 || this.immune > 0) return; this.g.ui.toast('Guard broken', 'Strike now for heavy damage'); this.g.audio.play('break', this.pos); if (this.flying) this.stopFly(); super.stagger(t ? t * 1.6 : 1.5); }
  brain(dt) {
    if (this.state === 'wait' || this.over) { this.steer.set(0, 0, 0); return; } if (this.immune > 0) { this.immune -= dt; this.steer.set(0, 0, 0); this.burst(dt); return; }
    const k = this.hp / this.maxHp; if (this.phase < 3 && k < (this.phase === 1 ? .66 : .33)) return this.next(); if (this.D.sky && this.flyT < 1) this.flyT = 6; super.brain(dt);
  }
  /** A new phase: the master draws breath, the ground gives way and help arrives. */
  next() {
    const g = this.g, p = this.pos; this.phase++; this.immune = 2.1; this.interrupt(); if (this.air || this.flying) { this.flying = true; this.air = false; (this.flyV ||= V()).set(0, 2, 0); } this.st.burn = this.st.freeze = this.st.stun = 0; this.mage.en = this.mage.maxEn; this.mage.powK *= 1.16; this.nextT = .4; this.skill = 1; this.mage.body.acro.play('rise'); say(g, this.D.name.split(',')[0], this.D.mid[this.phase - 2]); g.audio.play('stinger', null, .7); g.fx.shock(this.center(V()), 22, 3, .7); g.shakeAt(p, .8, 50); g.fx.ring(p.clone().add(V(0, .4, 0)), 16, PAL[this.elm].c, .9, .16);
    const P = g.player, d = P.pos.distanceTo(p); if (d < 12 && P.dashT <= 0) { P.vel.addScaledVector(V().subVectors(P.pos, p).setY(0).normalize(), 14); P.vel.y = Math.max(P.vel.y, 5); P.grounded = false; } if (this.D.sky) g.celest.start('comet', 240); this.onPhase?.(this.phase);
  }
  burst(dt) { const F = this.g.fx, c = this.center(V()), C = PAL[this.elm]; F.light(c, C.light, 50, 30, .2); for (let i = 0; i < 200 * dt; i++) { const a = rand(TAU), r = 3.4 * (this.immune / 2.1) + .5; F.p.emit(c.x + Math.cos(a) * r, c.y + rand(-1, 1.4), c.z + Math.sin(a) * r, -Math.sin(a) * 9, rand(1, 6), Math.cos(a) * 9, rand(.35, .7), .3, .9, this.elm === 'fire' ? T.FLAME : this.elm === 'water' ? T.DROP : T.WISP, C.hot, C.cool, 0, .8, this.elm === 'water' ? 1 : 0); } }
  die(dir, o) { if (this.dead || this.yielded) return; this.over = true; if (this.D.yields) { const g = this.g; this.yielded = true; this.hp = 1; this.state = 'over'; this.interrupt?.(); this.mage.abil.cancel(); if (this.flying) this.stopFly(); this.steer.set(0, 0, 0); g.player.inv = 5; for (const e of g.enemies.list) if (e !== this && !e.dead) e.damage({ dmg: 1e6, el: 'end', dir: V(0, 1, 0) }); g.spells.projs.forEach(p => { if (p.foe || p.by?.team) p.life = 0; }); return; } this.g.player.inv = Math.max(this.g.player.inv, 4); this.state = 'over'; const g = this.g; super.die(dir, o); for (const e of g.enemies.list) if (e !== this && !e.dead) e.damage({ dmg: 1e6, el: 'end', dir: V(0, 1, 0) }); g.spells.projs.forEach(p => { if (p.foe || p.by?.team) p.life = 0; }); }
  /** The fallen master lies still until the farewell has been spoken. */
  dying(dt) { super.dying(dt); if (!this.fade) { this.deadT = Math.min(this.deadT, .7); this.mage.fade = 0; } }
  *intro(C) {
    const g = this.g, p = this.pos.clone(), f = this.fwd(V()), s = V(f.z, 0, -f.x), at = (a, b, y) => p.clone().addScaledVector(f, a).addScaledVector(s, b).add(V(0, y, 0)), F = g.fx, col = PAL[this.elm], n = this.D.name.split(',')[0]; g.audio.play('stinger'); C.say(n, this.D.intro[0]);
    yield* C.shot(4.2, { p: [at(9, 5, .7), at(5, 1.5, 1.2)], l: [at(0, 0, 1.5), at(0, 0, 1.45)], fov: [56, 40], fn: t => { F.light(at(1, 0, 2), col.light, 30 * t, 20); for (let i = 0; i < 3; i++) { const a = rand(TAU), r = 2.6; F.p.emit(p.x + Math.cos(a) * r, p.y + rand(.1, .5), p.z + Math.sin(a) * r, -Math.sin(a) * 3, rand(1, 4), Math.cos(a) * 3, .8, .25, .1, this.elm === 'fire' ? T.FLAME : T.WISP, col.hot, col.cool, 0, .5, 0); } } });
    this.mage.body.acro.play('rise'); F.explosion(this.center(V()), 4, this.elm === 'storm' ? 'storm' : this.elm); F.shock(this.center(V()), 24, 3, .8); g.audio.play('bigboom', p, 1); g.audio.play('select_' + this.elm, null, 1.3); if (this.elm === 'storm' || this.elm === 'fire') for (let i = 0; i < 3; i++) F.lightning(p.clone().add(V(rand(-14, 14), 50, rand(-14, 14))), p.clone().add(V(rand(-4, 4), 0, rand(-4, 4))), 0xcfe0ff, .5, .6); g.shake(.7); g.ui.bossCard(this.D.name, this.D.title); C.say(n, this.D.intro[1]);
    yield* C.shot(3.6, { p: [at(3.2, -2.2, .5), at(6, -4, .8)], l: [at(0, 0, 1.9), at(0, 0, 2.4)], fov: [48, 62], roll: [.08, -.03] });
  }
  /** She is beaten, not broken: a last word, and away on four jets. */
  *yield(C) {
    const g = this.g, F = g.fx, L = g.level, p = this.pos; if (this.air) { p.y = L.ground(p.x, p.z, p.y, 1).h; this.vel.set(0, 0, 0); this.air = false; } this.mage.downT = 0; const P = g.player, a = Math.atan2(P.pos.x - p.x, P.pos.z - p.z), f = V(Math.sin(a), 0, Math.cos(a)), s = V(f.z, 0, -f.x), at = (u, w, y) => p.clone().addScaledVector(f, u).addScaledVector(s, w).add(V(0, y, 0)), h = HUE.on; this.yaw = a; this.mage.yaw = a + Math.PI;
    C.say(this.D.name.split(',')[0], this.D.end); yield* C.shot(4.6, { p: [at(3.4, 1.4, 1.1), at(2.2, 1, 1.5)], l: [at(0, 0, 1.35), at(0, 0, 1.5)], fov: [46, 34] });
    HUE.on = 1; F.explosion(p.clone().add(V(0, .6, 0)), 2.2, 'fire'); F.ring(p.clone().add(V(0, .3, 0)), 12, 0xff7a22, .8, .2); HUE.on = h; g.shake(.6); g.audio.play('explode', p, 1); this.flying = true; (this.flyV ||= V()).set(0, 0, 0); let v = 0; const q = p.clone(); this.gone2 = true;
    yield* C.shot(2.4, { p: [at(6, 3, .9)], l: [() => this.pos.clone().add(V(0, 1, 0))], fov: [52, 40], fn: (t, dt) => { v += dt * 26; this.vel.copy(f).multiplyScalar(-v * .5).setY(v); this.pos.addScaledVector(this.vel, dt); } }); this.gone = true;
  }
  *defeat(C) { if (this.D.yields) return yield* this.yield(C); const g = this.g; g.timeScale = .35; const c = V(), f = this.fwd(V()), s = V(f.z, 0, -f.x); g.fx.explosion(this.center(c), 4, this.elm); g.fx.shock(c, 26, 3, .8); g.shake(1); yield* C.shot(1.1, { p: [() => this.center(V()).addScaledVector(f, 7).addScaledVector(s, 3).add(V(0, 1.4, 0))], l: [() => this.center(V())], fov: [62, 54] }); g.timeScale = 1; { let t = 0; yield () => (t += g.dt) > 2.2 || !this.air && this.vel.lengthSq() < 1; } C.say(this.D.name.split(',')[0], this.D.end); yield* C.shot(4.4, { p: [() => this.pos.clone().addScaledVector(f, 4).addScaledVector(s, 2).add(V(0, 1.6, 0)), () => this.pos.clone().addScaledVector(f, 2.6).addScaledVector(s, 2.4).add(V(0, 2.3, 0))], l: [() => this.pos.clone().add(V(0, .4, 0))], fov: [48, 42] }); this.fade = 1; yield 1.6; }
}
/** A master's blows grow with the hero, so the same fight is fair for a novice and for a veteran. */
const might = g => Math.min(.62, .16 + g.prog.level * .022);
const cls = d => class extends Rival { constructor(g, m, x, z) { super(g, m, x, z, { ...d, y: g.level.arena?.y !== undefined ? g.level.arena.y + 1 : undefined }); } };
export const RIVALS = Object.fromEntries(Object.entries(DEF).map(([k, d]) => [k, cls(d)]));
/** A friendly master for training bouts. */
export const SPAR = { fire: ['Senna of the Hearth', 'flamecaller'], earth: ['Boro the Patient', 'stonecaller'], water: ['Narei of the Canal', 'tidecaller'], air: ['Lian Windstep', 'windcaller'], storm: ['Tesk the Struck', 'stormcaller'] };
export const sparring = (g, el, x, z, y, hp) => new Rival(g, g.enemies, x, z, { id: 'spar_' + el, kind: SPAR[el][1], name: SPAR[el][0], title: '', el, hp, raw: true, powK: .62 + g.prog.level * .028, person: MASTERS[el], y, mid: ['Good. Again, faster!', 'Now I stop holding back.'], intro: ['', ''], end: '' });
