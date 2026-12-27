// XP, levels, ability unlocks, the skill tree and saving.
export const ELEMENTS = ['fire', 'earth', 'water', 'air', 'storm'];
export const MAX_LEVEL = 20;
/** slot: key hint. hold: channelled; charge: hold to empower. */
export const ABILITIES = {
  fireball: { el: 'fire', slot: 'Mouse0', name: 'Fireball', lvl: 1, cost: 7, cd: .38, charge: true, desc: 'Hurl an explosive orb. Hold to charge a far larger blast.' },
  beam: { el: 'fire', slot: 'Mouse2', name: 'Fire Beam', lvl: 5, cost: 17, cd: .3, hold: true, desc: 'Channel a continuous lance of fire that sets everything alight.' },
  flameWave: { el: 'fire', slot: 's1', name: 'Flame Wave', lvl: 6, cost: 24, cd: 6, desc: 'Sweep a rolling front of flame along the ground.' },
  fireBlast: { el: 'fire', slot: 's2', name: 'Fire Blast', lvl: 3, cost: 26, cd: 8, desc: 'Detonate the air around you and throw enemies back.' },
  meteor: { el: 'fire', slot: 's3', name: 'Meteor Strike', lvl: 11, cost: 52, cd: 24, desc: 'Call a burning mountain down on the place you are looking at.' },
  rock: { el: 'earth', slot: 'Mouse0', name: 'Rock Throw', lvl: 1, cost: 8, cd: .5, charge: true, desc: 'Tear stone from the ground and launch it. Hold to raise a boulder.' },
  wall: { el: 'earth', slot: 'Mouse2', name: 'Earth Wall', lvl: 2, cost: 18, cd: 3.5, desc: 'Raise a bulwark that stops blades, bolts and even boss attacks.' },
  spikes: { el: 'earth', slot: 's1', name: 'Earth Spikes', lvl: 4, cost: 22, cd: 6, desc: 'Drive a line of stone spikes up beneath your enemies.' },
  armor: { el: 'earth', slot: 's2', name: 'Earth Armor', lvl: 12, cost: 30, cd: 26, desc: 'Sheathe your arms in stone. Greatly reduces damage taken.' },
  quake: { el: 'earth', slot: 's3', name: 'Earthquake', lvl: 8, cost: 45, cd: 18, desc: 'Strike the ground and send a shockwave tearing outward.' },
  water: { el: 'water', slot: 'Mouse0', name: 'Water Blast', lvl: 1, cost: 6, cd: .42, charge: true, desc: 'Fire a crushing bolt of water. Soaks targets.' },
  shield: { el: 'water', slot: 'Mouse2', name: 'Water Shield', lvl: 4, cost: 9, cd: .6, hold: true, desc: 'Hold a spinning barrier that absorbs and deflects attacks.' },
  whip: { el: 'water', slot: 's1', name: 'Water Whip', lvl: 7, cost: 20, cd: 4.5, desc: 'Lash a wide arc twice, dragging enemies toward you.' },
  freeze: { el: 'water', slot: 's2', name: 'Ice Transformation', lvl: 10, cost: 28, cd: 9, desc: 'Flash-freeze a cone. Turns water to walkable ice.' },
  wave: { el: 'water', slot: 's3', name: 'Water Wave', lvl: 13, cost: 48, cd: 20, desc: 'Drive a towering wave through enemy formations.' },
  gust: { el: 'air', slot: 'Mouse0', name: 'Wind Blast', lvl: 1, cost: 9, cd: .7, desc: 'A pressure wave that hurls enemies away.' },
  blade: { el: 'air', slot: 'Mouse2', name: 'Air Blade', lvl: 3, cost: 6, cd: .3, desc: 'Fast crescents of compressed air. Pierces enemies.' },
  tornado: { el: 'air', slot: 's1', name: 'Air Tornado', lvl: 7, cost: 34, cd: 13, desc: 'A travelling vortex that drags enemies in. Ignite it with fire.' },
  dash: { el: 'air', slot: 's2', name: 'Wind Dash', lvl: 2, cost: 10, cd: 1.4, desc: 'Burst in any direction, untouchable while moving. Also on C.' },
  tempest: { el: 'air', slot: 's3', name: 'Tempest', lvl: 14, cost: 54, cd: 26, desc: 'Lift every nearby enemy into a storm, then slam them down.' },
  lightning: { el: 'fire', slot: 's4', name: 'Lightning Bolt', lvl: 9, cost: 30, cd: 5, charge: true, desc: 'Split the energy within and loose a blinding bolt. Hold to make it leap between foes.' },
  inferno: { el: 'fire', slot: 's5', name: 'River of Fire', lvl: 14, cost: 46, cd: 16, desc: 'Both hands, one endless torrent. Under the comet it reaches the horizon.' },
  metal: { el: 'earth', slot: 's4', name: 'Metal Bonds', lvl: 9, cost: 24, cd: 9, desc: 'Steel cables whip out, wrap around a foe and hold it fast.' },
  spears: { el: 'earth', slot: 's5', name: 'Iron Rain', lvl: 13, cost: 40, cd: 14, desc: 'Forge a dozen spears from the ore below and hurl them one after another.' },
  healing: { el: 'water', slot: 's5', name: 'Healing Waters', lvl: 6, cost: 34, cd: 15, desc: 'Luminous water winds around you and closes wounds. Heals friends nearby too.' },
  blood: { el: 'water', slot: 's4', name: 'Blood Control', lvl: 15, cost: 13, cd: 8, hold: true, max: 5, desc: 'Hold to seize a foe by the water in its veins. Move it with your gaze; let go to smash it down.' },
  grip: { el: 'air', slot: 's4', name: 'Hand of the Wind', lvl: 5, cost: 11, cd: 7, hold: true, max: 5, desc: 'Hold to catch a foe in a giant hand of air. Lift, carry, then release to drive it into the ground.' },
  sphere: { el: 'air', slot: 's5', name: 'Air Sphere', lvl: 12, cost: 30, cd: 14, desc: 'A sphere of racing wind turns every attack back, then bursts.' },
  bolt: { el: 'storm', slot: 'Mouse0', name: 'Thunderbolt', lvl: 8, cost: 8, cd: .42, charge: true, desc: 'An instant bolt. Hold to charge one that leaps from foe to foe.' },
  absorb: { el: 'storm', slot: 'Mouse2', name: 'Lightning Rod', lvl: 8, cost: 9, cd: 1.2, hold: true, desc: 'Drink in attacks; let go to give it all back in one discharge.' },
  chain: { el: 'storm', slot: 's1', name: 'Chain Lightning', lvl: 9, cost: 24, cd: 6, desc: 'Lightning that leaps through as many as seven foes.' },
  flash: { el: 'storm', slot: 's2', name: 'Flash Step', lvl: 10, cost: 14, cd: 3, desc: 'Become lightning for an instant and strike everything on the way.' },
  thunder: { el: 'storm', slot: 's3', name: 'Wrath of the Sky', lvl: 13, cost: 52, cd: 24, desc: 'Mark the ground, and the whole storm falls on it.' },
  stasis: { el: 'storm', slot: 's4', name: 'Storm Cage', lvl: 11, cost: 12, cd: 8, hold: true, max: 4.5, desc: 'Hold to lift a foe in a cage of arcs, let go to hurl it down.' },
  surge: { el: 'storm', slot: 's5', name: 'Overcharge', lvl: 15, cost: 36, cd: 26, desc: 'Become the storm: faster arts, and arcs that strike anyone near.' },
  soar: { el: 'air', slot: 'fly', name: 'Air Flight', lvl: 7, cost: 4, cd: .5, desc: 'Ride the wind itself. Press F while wielding air.' },
  airjump: { el: 'air', slot: 'jump', name: 'Air Jump', lvl: 3, cost: 6, cd: 0, desc: 'Jump again in mid-air.' },
  flight: { el: 'fire', slot: 'fly', name: 'Fire Flight', lvl: 16, cost: 5, cd: .5, desc: 'Ride jets of flame. Shift to accelerate; dive into the ground to detonate.' },
  storm: { el: 'air', slot: 'fly', name: 'Advanced Flight', lvl: 18, cost: 0, cd: 0, desc: 'Air feeds the fire: faster, cheaper flight with a sonic burst.' },
  convergence: { el: 'all', slot: 'ult', name: 'Convergence', lvl: 17, cost: 80, cd: 60, desc: 'Unite all five elements in a single cataclysm.' },
};
const n = (id, el, x, y, name, max, lvl, req, desc, fx) => ({ id, el, x, y, name, max, lvl, req, desc, fx });
/** fx: stat -> value per rank. x,y: position on the constellation (percent). */
export const SKILLS = [
  n('f1', 'fire', 50, 88, 'Kindled Heart', 5, 1, [], r => `Fire damage +${r * 8}%`, { fire: .08 }), n('f2', 'fire', 26, 70, 'Volatile Core', 3, 3, ['f1'], r => `Fireball and Fire Blast radius +${r * 15}%`, { fireRad: .15 }), n('f3', 'fire', 74, 70, 'Lingering Burn', 3, 3, ['f1'], r => `Burning lasts ${r} s longer and hurts ${r * 20}% more`, { burn: .2, burnT: 1 }), n('f4', 'fire', 18, 47, 'Twin Embers', 1, 7, ['f2'], () => 'Fireball releases two extra homing embers', { twin: 1 }), n('f5', 'fire', 50, 52, 'White Heat', 3, 6, ['f2', 'f3'], r => `Fire Beam damage +${r * 20}%, cost −${r * 10}%; lightning damage +${r * 6}%`, { beam: .2, beamCost: .1, storm: .06 }), n('f6', 'fire', 82, 47, 'Pyre March', 2, 8, ['f3'], r => `Flame Wave travels ${r * 30}% farther and burns the ground`, { fwave: .3 }), n('f7', 'fire', 30, 25, 'Skybreaker', 2, 12, ['f4', 'f5'], r => `Meteor Strike drops ${r} additional meteor${r > 1 ? 's' : ''}`, { meteor: 1 }), n('f8', 'fire', 70, 25, 'Phoenix Wings', 3, 16, ['f5', 'f6'], r => `Flight cost −${r * 20}%, speed +${r * 10}%`, { flyCost: .2, flySpd: .1 }), n('f9', 'fire', 50, 8, 'Inferno Ascendant', 1, 18, ['f7', 'f8'], () => 'Killing a burning enemy detonates it', { deathfire: 1 }),
  n('e1', 'earth', 50, 88, 'Bedrock', 5, 1, [], r => `Earth damage +${r * 8}%`, { earth: .08 }), n('e2', 'earth', 26, 70, 'Heavy Hands', 3, 3, ['e1'], r => `Rock Throw stagger +${r * 25}%`, { rockP: .25 }), n('e3', 'earth', 74, 70, 'Deep Foundations', 3, 3, ['e1'], r => `Earth Wall health +${r * 40}%, lasts ${r * 3} s longer`, { wall: .4, wallT: 3 }), n('e4', 'earth', 18, 47, 'Splinter', 1, 7, ['e2'], () => 'Rocks burst into shrapnel', { splinter: 1 }), n('e5', 'earth', 50, 52, 'Stonewright', 3, 6, ['e2', 'e3'], r => `Spikes and Earthquake reach +${r * 15}%`, { quake: .15 }), n('e6', 'earth', 82, 47, 'Shatterwall', 1, 9, ['e3'], () => 'Walls explode when they fall', { wallBoom: 1 }), n('e7', 'earth', 30, 25, 'Aftershock', 2, 11, ['e4', 'e5'], r => `Earthquake sends ${r} more shockwave${r > 1 ? 's' : ''}`, { after: 1 }), n('e8', 'earth', 70, 25, 'Living Stone', 3, 13, ['e5', 'e6'], r => `Earth Armor lasts ${r * 3} s longer and heals ${r * 2} per second`, { armorT: 3, armorH: 2 }), n('e9', 'earth', 50, 8, 'Mountain\u2019s Will', 1, 18, ['e7', 'e8'], () => 'You cannot be staggered; +60 health', { unstop: 1, hp: 60 }),
  n('w1', 'water', 50, 88, 'Undertow', 5, 1, [], r => `Water damage +${r * 8}%`, { water: .08 }), n('w2', 'water', 26, 70, 'Pressure', 3, 3, ['w1'], r => `Water Blast knockback +${r * 25}%`, { wblast: .25 }), n('w3', 'water', 74, 70, 'Tidal Ward', 3, 4, ['w1'], r => `Shield cost −${r * 15}%; absorbed hits restore ${r * 4} energy`, { shCost: .15, shRest: 4 }), n('w4', 'water', 18, 47, 'Deep Spring', 2, 6, ['w2'], r => `Healing Waters restore ${r * 20}% more`, { healK: .2 }), n('w5', 'water', 50, 52, 'Deep Chill', 3, 10, ['w2', 'w3'], r => `Freeze lasts ${r} s longer`, { freezeT: 1 }), n('w6', 'water', 82, 47, 'Mirror Pool', 1, 9, ['w3'], () => 'Shield returns projectiles to their sender', { reflect: 1 }), n('w7', 'water', 30, 25, 'Glacial Spike', 1, 12, ['w4', 'w5'], () => 'Charged Water Blast becomes a freezing lance', { lance: 1 }), n('w8', 'water', 70, 25, 'Leviathan\u2019s Breath', 2, 14, ['w5', 'w6'], r => `Water Wave is ${r * 25}% larger and stronger`, { wwave: .25 }), n('w9', 'water', 50, 8, 'Lifespring', 1, 18, ['w7', 'w8'], () => 'Water damage heals you for 6% of the damage dealt', { leech: .06 }),
  n('a1', 'air', 50, 88, 'Light Step', 5, 1, [], r => `Move speed +${r * 3}%, air damage +${r * 6}%`, { speed: .03, air: .06 }), n('a2', 'air', 26, 70, 'Gale Force', 3, 3, ['a1'], r => `Wind Blast range and force +${r * 15}%`, { gust: .15 }), n('a3', 'air', 74, 70, 'Slipstream', 2, 3, ['a1'], r => `Wind Dash cooldown −${r * 25}%`, { dashCd: .25 }), n('a4', 'air', 18, 47, 'Twin Crescents', 1, 7, ['a2'], () => 'Air Blade throws two crescents', { blade2: 1 }), n('a5', 'air', 50, 52, 'Eye of the Storm', 3, 8, ['a2', 'a3'], r => `Tornado lasts ${r * 1.5} s longer with a wider pull`, { torn: 1 }), n('a6', 'air', 82, 47, 'Skywalker', 1, 8, ['a3'], () => 'One more Air Jump', { jump: 1 }), n('a7', 'air', 30, 25, 'Chain Lightning', 2, 15, ['a4', 'a5'], r => `Tempest calls ${r * 3} more bolts; lightning damage +${r * 12}%`, { bolts: 3, storm: .12 }), n('a8', 'air', 70, 25, 'Featherfall', 2, 11, ['a5', 'a6'], r => `Cooldowns recover ${r * 8}% faster`, { cdr: .08 }), n('a9', 'air', 50, 8, 'Zephyr Unbound', 1, 18, ['a7', 'a8'], () => 'Energy regeneration +50%', { regen: .5 }),
  n('s1', 'storm', 50, 88, 'Living Current', 5, 8, [], r => `Lightning damage +${r * 8}%`, { storm: .08 }), n('s2', 'storm', 26, 66, 'Long Arc', 3, 8, ['s1'], r => `Lightning leaps to ${r} more foe${r > 1 ? 's' : ''}`, { arc: 1 }), n('s3', 'storm', 74, 66, 'Deep Rod', 3, 9, ['s1'], r => `Lightning Rod stores and returns ${r * 25}% more, and gives back ${r * 6} energy`, { rod: .25 }), n('s4', 'storm', 26, 38, 'Quickening', 3, 11, ['s2'], r => `Flash Step reaches ${r * 15}% farther and strikes ${r * 20}% harder`, { flashK: .15 }), n('s5', 'storm', 74, 38, 'Open Sky', 3, 13, ['s3'], r => `Wrath of the Sky calls ${r * 2} more bolts`, { sky: 2 }), n('s6', 'storm', 50, 12, 'Heart of the Storm', 1, 16, ['s4', 's5'], () => 'Overcharge lasts 4 s longer; lightning stuns for half again as long', { heart: 1 }),
];
export const xpFor = l => Math.round(90 + 46 * l + 13 * l * l);

const KEY = 'elemental-legends-save-v1';
export class Progression {
  constructor(game) { this.game = game; this.reset(); }
  reset() { this.level = 1; this.xp = 0; this.points = 0; this.ranks = {}; this.done = []; this.relics = []; this.best = {}; this.lore = []; this.wild = []; this.at = null; this.azure = false; this.found = false; this.cache = {}; }
  get maxHp() { return 100 + (this.level - 1) * 11 + this.v('hp') + this.relics.length * 6 + (this.wild?.length || 0) * 3; }
  get maxEn() { return 100 + (this.level - 1) * 5 + this.relics.length * 3 + (this.wild?.length || 0) * 1.5; }
  /** Summed bonus for a stat across learned skills. */
  v(stat) { if (this.cache[stat] !== undefined) return this.cache[stat]; let s = 0; for (const k of SKILLS) if (this.ranks[k.id] && k.fx[stat]) s += k.fx[stat] * this.ranks[k.id]; return this.cache[stat] = s; }
  /** Mastery of fire: every fire skill learned to the end, or the last level reached. The flame turns blue. */
  get blue() { return this.level >= MAX_LEVEL || SKILLS.every(s => s.el !== 'fire' || (this.ranks[s.id] || 0) >= s.max); }
  has(id) { return this.free || id[1] === '_' || this.level >= ABILITIES[id].lvl || this.granted === id; }
  canLearn(s) { const r = this.ranks[s.id] || 0; return this.points > 0 && r < s.max && this.level >= s.lvl && (!s.req.length || s.req.some(q => this.ranks[q])); }
  learn(s) { if (!this.canLearn(s)) return false; this.ranks[s.id] = (this.ranks[s.id] || 0) + 1; this.points--; this.cache = {}; this.save(); return true; }
  respec() { for (const k in this.ranks) this.points += this.ranks[k]; this.ranks = {}; this.cache = {}; this.save(); }
  addXp(n) { if (this.level >= MAX_LEVEL) return; this.xp += Math.round(n); while (this.level < MAX_LEVEL && this.xp >= xpFor(this.level)) { this.xp -= xpFor(this.level); this.level++; this.points++; this.game.onLevelUp(this.level, Object.entries(ABILITIES).filter(([, a]) => a.lvl === this.level)); } if (this.level >= MAX_LEVEL) this.xp = 0; }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ level: this.level, xp: this.xp, points: this.points, ranks: this.ranks, done: this.done, relics: this.relics, best: this.best, lore: this.lore, wild: this.wild, at: this.at, azure: this.azure })); } catch { /* private mode */ } }
  load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { Object.assign(this, d); this.cache = {}; this.found = true; return true; } } catch { /* corrupt or unavailable */ } return false; }
  /** Level 20 with every mission, skill and ability. The player's own journey is set aside first. */
  unlockAll() { try { if (!localStorage.getItem(KEY + '-own')) { this.save(); localStorage.setItem(KEY + '-own', localStorage.getItem(KEY)); } } catch { /* private mode */ } this.level = MAX_LEVEL; this.xp = this.points = 0; this.ranks = Object.fromEntries(SKILLS.map(s => [s.id, s.max])); this.done = Array.from({ length: 18 }, (_, i) => i + 1); this.at = null; this.cache = {}; this.save(); }
  hasOwn() { try { return !!localStorage.getItem(KEY + '-own'); } catch { return false; } }
  restoreOwn() { try { const s = localStorage.getItem(KEY + '-own'); if (s) { localStorage.setItem(KEY, s); localStorage.removeItem(KEY + '-own'); this.reset(); this.load(); } } catch { /* private mode */ } }
  dropOwn() { try { localStorage.removeItem(KEY + '-own'); } catch { /* private mode */ } }
  hasSave() { try { return !!localStorage.getItem(KEY); } catch { return false; } }
}

/** Everyone in the arena is a full master with the same strength. */
export const MASTER = { level: 12, maxHp: 520, maxEn: 160, granted: null, free: true, v: k => ({ fireRad: .15, quake: .15, gust: .15, torn: 1, regen: .6, flyCost: 1, wblast: .25, lance: 1, wall: .3, wallT: -3, cdr: .1 }[k] || 0), has: () => true };
