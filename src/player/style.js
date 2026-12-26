// Five arts, five ways to fight: fire strikes and kicks like karate, earth digs in its heels, water flows like tai chi, air leaps and spins, storm cuts with open hands.
const m = (n, o = {}) => ({ n, ...o });
const A = a => ({ acro: a });
/** at: seconds from the cast to the blow; hop: the body leaves the ground; foot: needs both legs, so it is not used on the run; full: takes the legs even on the run; limb: where the art leaves the body; hand: finger pose. */
export const STYLE = {
  fireball: [m('punchR', { hand: 'fist' }), m('punchL', { hand: 'fist' }), m('kickF', { foot: 1, limb: 'RF' }), m('punchR', { hand: 'fist', s: -1 }), m('kickR', { foot: 1, limb: 'RF' }), m('punchL', { hand: 'fist', s: -1 }), m('kickS', { foot: 1, limb: 'RF' })],
  flameWave: [m('kickR', { foot: 1, limb: 'RF', at: .14 }), m('kickJ', { hop: 5.2, limb: 'LF', at: .16, full: 1 }), m('kickR', { foot: 1, limb: 'RF', at: .14, s: -1 })], fireBlast: [A('leap')], meteor: [m('back', { hop: 8.4, sp: .84, full: 1 })], beam: null, inferno: null,
  lightning: [m('point', { hand: 'point' }), m('cutR', { hand: 'point' })],
  rock: [m('drive', { hand: 'fist' }), m('lunge', { hand: 'fist' }), m('low', { hand: 'fist' }), m('drive', { hand: 'fist', s: -1 })], wall: [m('stomp', { foot: 1, at: .17, hand: 'claw' }), m('low', { at: .17, hand: 'fist' })], spikes: [A('leap')], quake: [A('leap')], armor: [m('low', { hand: 'fist', at: .2 })], metal: [m('drive', { hand: 'fist' })], spears: [A('rise')],
  water: [m('flowL', { hand: 'open' }), m('flowC', { hand: 'open' }), m('flowL', { hand: 'open', s: -1 }), m('flowR', { hand: 'open' })], whip: [m('flowW', { hand: 'blade', at: .4 })], freeze: [m('flowS', { hand: 'open', at: .3 })], wave: [A('rise')], healing: null, shield: null, blood: null,
  gust: [m('sweep', { hand: 'open', at: .11 }), m('open', { hand: 'open', at: .11 }), m('spinJ', { hop: 4.6, at: .2, full: 1, hand: 'open' }), m('sweep', { hand: 'open', at: .11, s: -1 })], blade: [m('cutR', { hand: 'blade' }), m('jete', { hop: 5.6, at: .3, full: 1, hand: 'open' }), m('cutL', { hand: 'blade' }), m('spinJ', { hop: 4.6, at: .2, full: 1, hand: 'blade', s: -1 })], tornado: [m('whirl', { hop: 7, at: .45, full: 1, hand: 'open' })], sphere: [m('turn', { hand: 'open', foot: 1 }), m('back2', { hop: 7.4, sp: .85, full: 1 })], tempest: [A('rise')], grip: null,
  bolt: [m('jabR', { hand: 'point' }), m('jabL', { hand: 'point' }), m('cutR', { hand: 'point' }), m('point', { hand: 'point' }), m('cutL', { hand: 'point' })], chain: [m('cutL', { hand: 'blade' }), m('point', { hand: 'point' })], thunder: [A('rise')], surge: [A('rise')], stasis: null, absorb: null, convergence: [A('rise')],
};
/** A blow saved up to the end is thrown with the whole body. */
export const FULL = { fireball: [m('kickJ', { hop: 5.6, limb: 'LF', full: 1 })], rock: [A('leap')], water: [m('flowW', { hand: 'open' })], bolt: [m('back', { hop: 7.8, sp: .88, full: 1, hand: 'point' }), m('cutR', { hand: 'point', s: -1 })] };
/** How each art stands while it waits for its moment. */
export const STAND = { fire: 'sFire', earth: 'sEarth', water: 'sWater', air: 'sAir', storm: 'sStorm' }, HAND = { fire: 'fist', earth: 'claw', water: 'cup', air: 'open', storm: 'blade' };
/** Projectiles wait for the arm or the leg to be thrown out, so that the art leaves the body with the blow. */
export const LEAD = { fireball: .1, rock: .1, water: .11, bolt: .07, lightning: .08 };
/** Dodges and mid-air tricks. */
export const TRICK = {
  roll: [m('roll', { sp: 1.45, full: 1, root: 0 }), m('roll2', { sp: 1.5, full: 1, root: 0 })], back: [m('back', { sp: .95, full: 1, hop: 5.6 }), m('back2', { sp: .95, full: 1, hop: 5.6 })], side: [m('cart', { sp: 1.35, full: 1 }), m('cart2', { sp: 1.6, full: 1 })],
  flip: [m('front', { sp: .95, full: 1 }), m('layout', { sp: 1, full: 1 }), m('twist', { sp: 1.2, full: 1, from: .35 })], spin: [m('spinJ', { sp: 1.05, full: 1, from: .22 }), m('jete', { sp: 1.1, full: 1, from: .3 })],
};
export const pickMove = (id, n, c, run, fly) => { const L = (c > .75 && FULL[id] || STYLE[id])?.filter(e => e.acro || !(fly && (e.foot || e.hop)) && !(run && e.foot && !e.hop)); return L?.length ? L[n % L.length] : null; };
