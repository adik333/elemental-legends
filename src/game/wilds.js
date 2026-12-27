// Life in the wide country: villages to visit, camps to clear, beacons to light, running stones and old giants. Each gives a mark that makes the hero stronger for good.
import { V, clamp, rand, TAU } from '../core/util.js';
import { teach } from '../core/i18n.js';
import { NPC } from './npc.js';
import * as K from '../world/kit.js';

const T = {}; const q = (en, ru) => { T[en] = ru; return en; };
const KIND = { village: q('Village', 'Деревня'), camp: q('Raider camp', 'Лагерь налётчиков'), beacon: q('Watch beacon', 'Сторожевой маяк'), stones: q('Running stones', 'Бегущие камни'), giant: q('Stone giant', 'Каменный исполин') };
const NAME = {
  1: { village: q('Reedwater', 'Камышовый Брод'), camp: q('The Bell Thieves', 'Похитители колокола'), beacon: q('The Old Watch', 'Старая Стража'), stones: q('The Hare’s Ring', 'Заячий круг'), giant: q('The First Keeper', 'Первый хранитель') },
  2: { village: q('Millbrook', 'Мельничный Ручей'), camp: q('Wolfherd Camp', 'Стан волчьих пастухов'), beacon: q('Harvest Tower', 'Башня Урожая'), stones: q('The Fox’s Ring', 'Лисий круг'), giant: q('The Sleeping Smith', 'Спящий кузнец') },
  3: { village: q('Snowlatch', 'Снежный Засов'), camp: q('The Frozen Banner', 'Замёрзшее знамя'), beacon: q('Windwatch', 'Дозор Ветра'), stones: q('The Snow Cat’s Ring', 'Круг снежной кошки'), giant: q('She Who Listens', 'Та, что слушает') },
  4: { village: q('Shellhaven', 'Ракушечная Гавань'), camp: q('Wreckers’ Shore', 'Берег мародёров'), beacon: q('The Drowned Light', 'Утонувший свет'), stones: q('The Otter’s Ring', 'Круг выдры'), giant: q('The Tide Singer', 'Певица прилива') },
  5: { village: q('Cinder Hearth', 'Тёплый Очаг'), camp: q('Ember Host Outpost', 'Застава Огненного Воинства'), beacon: q('The Red Eye', 'Красное Око'), stones: q('The Salamander’s Ring', 'Круг саламандры'), giant: q('The General Who Refused', 'Генерал, что отказался') },
  6: { village: q('Lastlight', 'Последний Свет'), camp: q('The Hollow Court', 'Двор Пустоты'), beacon: q('Star Tower', 'Звёздная башня'), stones: q('The Moon Moth’s Ring', 'Круг лунной бабочки'), giant: q('The Four in One', 'Четверо в одном') },
};
const FOES = { 1: ['raider', 'raider', 'raider', 'hexer'], 2: ['raider', 'raider', 'wolf', 'wolf', 'hexer'], 3: ['raider', 'raider', 'windcaller', 'knight'], 4: ['tideborn', 'tideborn', 'tidecaller', 'raider', 'raider'], 5: ['flamecaller', 'flamecaller', 'knight', 'raider', 'raider'], 6: ['champion', 'stormcaller', 'hexer', 'raider', 'raider', 'knight'] };
/** Villagers: who, and what they say when you stop. The first of them knows about the camp. */
const FOLK = {
  1: [[q('Elder Osha', 'Старейшина Оша'), q('Raiders carried off our bell. We do not need the metal, child, we need the sound. They camp in the hills to the west.', 'Налётчики унесли наш колокол. Нам не металл нужен, дитя, а звон. Их лагерь в холмах на западе.')], [q('Fisher Pell', 'Рыбак Пелл'), q('The river used to tell me when it would rain. Now it only hums. Is that you doing that?', 'Река раньше говорила мне, когда будет дождь. А теперь только мурлычет. Это из‑за тебя?')], [q('Little Wen', 'Малышка Вэн'), q('I can make fire too! …No I can’t. But I can make the face.', 'Я тоже умею делать огонь! …Нет, не умею. Зато лицо делаю точно такое же.')]],
  2: [[q('Miller Bram', 'Мельник Брам'), q('Somebody is feeding those wolves. Meat, from OUR smokehouse. Look past the western fields.', 'Кто‑то кормит этих волков. Мясом. Из НАШЕЙ коптильни. Поищи за западными полями.')], [q('Baker Ilse', 'Пекарь Ильза'), q('Boro was born here. He was the size of a loaf. Then he ate all the loaves.', 'Боро родился здесь. Был размером с буханку. А потом съел все буханки.')], [q('Old Hask', 'Старый Хаск'), q('In my day the ground stayed where you put it.', 'В моё время земля лежала там, где её положили.')]],
  3: [[q('Keeper Dorje', 'Хранитель Дорже'), q('They planted a banner on the holy ice, and the ice has not slept since. Will you ask them to leave? Loudly?', 'Они воткнули знамя в священный лёд, и лёд с тех пор не спит. Попросишь их уйти? Погромче?')], [q('Yak girl Suri', 'Погонщица Сури'), q('Lian taught me to jump off the roof. I am not allowed to talk to Lian any more.', 'Лиан учила меня прыгать с крыши. Мне больше нельзя разговаривать с Лиан.')], [q('Monk Teo', 'Монах Тео'), q('I took a vow of silence. It went badly.', 'Я дал обет молчания. Вышло так себе.')]],
  4: [[q('Mother Sefa', 'Матушка Сефа'), q('Wreckers light false lamps on the west shore. Boats believe them. Put them out for us.', 'Мародёры жгут ложные огни на западном берегу. Лодки им верят. Погаси их ради нас.')], [q('Netmaker Ro', 'Сетевяз Ро'), q('Narei pulled my son out of the water with one hand. She was nine.', 'Нарей вытащила моего сына из воды одной рукой. Ей было девять.')], [q('Diver Kai', 'Ныряльщик Кай'), q('There is a whole palace down there. Terrible damp problem.', 'Там внизу целый дворец. Сырость ужасная.')]],
  5: [[q('Captain Yara', 'Капитан Яра'), q('We deserted the Ember Host. Forty of us, and one goat. The outpost to the west is still looking for the goat.', 'Мы сбежали из Огненного Воинства. Сорок человек и одна коза. Застава на западе до сих пор ищет козу.')], [q('Cook Dun', 'Повар Дун'), q('Ziora used to steal my dumplings when she was six. Tell her there are more.', 'Зиора в шесть лет таскала у меня пельмени. Передай ей: ещё есть.')], [q('Smith Orlo', 'Кузнец Орло'), q('Fire is for soup and horseshoes. Anything more is showing off.', 'Огонь нужен для супа и подков. Остальное — хвастовство.')]],
  6: [[q('Watcher Nim', 'Смотрительница Ним'), q('We live here because the stars are close. The Hollow lives here because we are. Go north‑west, and hurry.', 'Мы живём здесь, потому что близко звёзды. Пустота живёт здесь, потому что близко мы. Иди на северо‑запад, скорее.')], [q('Star child', 'Звёздное дитя'), q('One of the stars moved last night. I waved, and it waved back.', 'Прошлой ночью одна звезда сдвинулась. Я ей помахал, и она помахала в ответ.')], [q('Gardener Fay', 'Садовница Фэй'), q('Nothing grows on ash? Everything grows on ash. Eventually.', 'На пепле ничего не растёт? На пепле растёт всё. Просто не сразу.')]],
};
const STONE = {
  1: q('I kept the four apart so that nobody would be strong enough to be alone.', 'Я держал четыре силы порознь, чтобы никто не стал настолько сильным, чтобы остаться один.'),
  2: q('He forged swords for three kings and ploughs for one. Only the ploughs are still in use.', 'Он ковал мечи для трёх королей и плуги для одного. В деле до сих пор только плуги.'),
  3: q('She could hear a feather land in the next valley. She never once said what she heard about you.', 'Она слышала, как в соседней долине падает перо. И ни разу никому не сказала, что слышала о тебе.'),
  4: q('When the sea came for the city, she sang to it all night, and it waited until the children were on the roofs.', 'Когда море пришло за городом, она пела ему всю ночь, и оно ждало, пока дети заберутся на крыши.'),
  5: q('Ordered to burn the village, he sat down in the road. They carved him sitting. The sculptor was afraid, and stood him up.', 'Ему приказали сжечь деревню, и он сел посреди дороги. Его хотели изваять сидящим, но скульптор испугался и поставил его на ноги.'),
  6: q('Four hands, one heart. It is not the hands that get tired.', 'Четыре руки, одно сердце. Устают не руки.'),
};
teach({ 'Mark of the wild': 'Знак странника', '{} of {}. Health and energy raised for good.': '{} из {}. Здоровье и энергия выросли навсегда.', Talk: 'Поговорить', 'Light the beacon': 'Зажечь маяк', 'Read the stone': 'Прочесть надпись', 'Wake the stones': 'Разбудить камни', 'Run! Touch every stone before the light goes out.': 'Беги! Коснись каждого камня, пока свет не погас.', 'The light went out': 'Свет погас', 'Try the stones again': 'Попробуй ещё раз', 'Clear the camp': 'Очисти лагерь', 'The beacon burns': 'Маяк горит', 'Every place in this land now shows on your compass.': 'Все места этой земли теперь видны на компасе.', ...T });
export const WILD_TOTAL = 30;

export class Wilds {
  constructor(g, L) { this.g = g; this.L = L; const id = this.id = L.def.id, W = g.prog.wild ||= []; this.list = (L.wild || []).map((p, i) => ({ ...p, i, key: `${id}-${i}`, name: NAME[id]?.[p.k], done: W.includes(`${id}-${i}`), npcs: [] })); this.lit = false; for (const p of this.list) { if (p.k === 'beacon' && p.done) this._light(p, true); if (p.k === 'stones' && p.done) p.pts.forEach(s => s.m.material.color.setHex(s.c).multiplyScalar(2)); } }
  /** Places the compass should show right now. */
  marks() { const P = this.g.player.pos; return this.list.filter(p => (!p.done || p.k === 'village' && !p.seen) && (this.lit || p.told || Math.hypot(p.x - P.x, p.z - P.z) < 150)); }
  update(dt) {
    const g = this.g, P = g.player; if (!this.list.length || g.arena || g.state !== 'play' || P.dead) return; const film = g.cine.active;
    for (const p of this.list) { const d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z); p.d = d; if (d < p.r + 20 && !p.seen && !film && Math.abs(P.pos.y - p.y) < 40) { p.seen = true; g.ui.toast(p.name, KIND[p.k]); g.audio.play('relic', null, .3); } this['_' + p.k](p, d, dt, film); }
  }
  _near(pt, label, r = 3) { const g = this.g, P = g.player; if (g.cine.active || Math.hypot(P.pos.x - pt.x, P.pos.z - pt.z) > r || Math.abs(P.pos.y - pt.y) > 3.4) return false; g.ui.prompt(label); return g.input.hit('interact'); }
  _mark(p) {
    if (p.done) return; p.done = true; const g = this.g, pr = g.prog, P = g.player.pos; if (!pr.wild.includes(p.key)) pr.wild.push(p.key); g.gainXp(60 + pr.level * 26); pr.save(); g.player.heal(999); g.player.en = pr.maxEn; g.audio.play('relic', null, .8); g.fx.ring(V(P.x, P.y + .2, P.z), 9, 0xffe0a0, 1.2, .2); g.fx.flash?.(V(P.x, P.y + 1.4, P.z), [9, 7, 3], 1.6);
    g.scripts.run((function* () { yield p.k === 'giant' ? 5 : 1.4; g.ui.toast('Mark of the wild', `${pr.wild.length} of ${WILD_TOTAL}. Health and energy raised for good.`); })(), 'wild');
  }
  _village(p, d, dt, film) {
    const g = this.g; if (d < 95 && !p.npcs.length) { p.npcs = FOLK[this.id].map(([who, line], i) => { const a = p.a + [.1, 2.2, -1.9][i], n = new NPC(g, 'folk', p.x + Math.cos(a) * 4.4, p.z + Math.sin(a) * 4.4, { i: this.id * 3 + i, yaw: -a + Math.PI / 2 }); n.who = who; n.line = line; return n; }); } else if (d > 130 && p.npcs.length) { p.npcs.forEach(n => n.remove()); p.npcs = []; }
    for (const n of p.npcs) { n.update(dt); if (n.talk && (n.tT -= dt) < 0) n.talk = 0; if (!film && !n.talk && this._near(n.pos, 'Talk', 2.6)) { const t = clamp(1.8 + n.line.length * .058, 3, 9); g.ui.subtitle(n.who, n.line, t); n.talk = 1; n.tT = t; g.audio.play('ui_click', n.pos, .5); this._mark(p); if (n === p.npcs[0]) { const c = this.list.find(q => q.k === 'camp'); if (c) c.told = true; } } }
  }
  _camp(p, d) {
    if (p.done) return; const g = this.g, E = g.enemies; if (!p.on && d < p.r + 32) { p.on = true; const F = FOES[this.id]; F.forEach((k, i) => { const a = i / F.length * TAU + 1; E.spawn(k, p.x + Math.cos(a) * 5.4, p.z + Math.sin(a) * 5.4, { tag: 'wild', sight: 26 }); }); }
    if (p.on) { const n = E.alive('wild'); if (n) p.fought = true; else if (p.fought) { p.on = false; const c = V(p.x, p.y + 1, p.z); g.fx.explosion(c, 2.4, 'fire'); g.shake?.(.4); this._mark(p); } else p.on = false; }
  }
  _light(p, quiet) { this.lit = true; const L = this.L; K.fire(L, p.bowl.x, p.bowl.y, p.bowl.z, 1.5); K.fire(L, p.top.x, p.top.y, p.top.z, 4.2, { range: 420 }); L.emitters.push({ x: p.top.x, y: p.top.y + 2, z: p.top.z, range: 160, fn: (dt, d, e) => this.g.fx.light(e, [9, 5, 2], 26, 46, .3) }); if (!quiet) { this.g.fx.explosion(p.bowl, 1.6, 'fire'); this.g.fx.explosion(p.top, 5, 'fire'); this.g.audio.play('explode', p.bowl, .7); } }
  _beacon(p) { if (!p.done && this._near(p.bowl, 'Light the beacon')) { this._light(p); this.g.ui.tip('Every place in this land now shows on your compass.', 6); this._mark(p); } }
  _stones(p, d, dt) {
    if (p.done) return; const g = this.g, P = g.player.pos; if (!p.run) { if (d < 5 && this._near({ x: p.x, y: P.y, z: p.z }, 'Wake the stones', 4.6)) { p.run = 17; p.left = p.pts.slice(); p.tick = 0; g.ui.tip('Run! Touch every stone before the light goes out.', 5); g.audio.play('bell', null, .7); for (const s of p.pts) s.m.material.color.setHex(s.c).multiplyScalar(3); } return; }
    p.run -= dt; if ((p.tick -= dt) < 0) { p.tick = p.run < 6 ? .5 : 1; g.audio.play('ui_click', null, .5); } const k = clamp(p.run / 17); for (const s of p.left) { s.m.material.color.setHex(s.c).multiplyScalar(.4 + 2.8 * k); s.m.scale.setScalar(1 + .16 * Math.sin(p.run * 9)); if (Math.hypot(P.x - s.x, P.z - s.z) < 2.4 && Math.abs(P.y - s.y) < 4) { s.hit = true; s.m.material.color.setHex(0xffffff).multiplyScalar(3); s.m.scale.setScalar(1.25); g.fx.ring(V(s.x, s.y + .3, s.z), 4, s.c, .7, .16); g.audio.play('relic', null, .5); } }
    p.left = p.left.filter(s => !s.hit); if (!p.left.length) { p.run = 0; this._mark(p); } else if (p.run <= 0) { p.run = 0; for (const s of p.pts) { s.hit = false; s.m.scale.setScalar(1); s.m.material.color.setHex(s.c).multiplyScalar(.35); } g.ui.toast('The light went out', 'Try the stones again'); }
  }
  _giant(p, d) { const g = this.g; if (this._near(p.read, 'Read the stone', 3.4)) { p.open = true; g.ui.lore(p.name, STONE[this.id]); g.audio.play('ui_click'); this._mark(p); } else if (p.open && Math.hypot(g.player.pos.x - p.read.x, g.player.pos.z - p.read.z) > 5) { p.open = false; g.ui.lore(null); } }
  dispose() { for (const p of this.list) p.npcs.forEach(n => n.remove()); }
}
