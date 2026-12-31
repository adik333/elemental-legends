// Colours. Two numbers that make a full drop together wear one colour: a light one and a deep one. Later the game takes this help away.
import { rgb } from './look.js';
const PAIR = [['#ff7a86', '#ea2f4e'], ['#ffb347', '#f4760f'], ['#43dd9a', '#0aa36b'], ['#5cb2ff', '#1c69ee'], ['#ab6bff', '#9147f5']].map(p => p.map(rgb));
const OWN = ['#ff6f91', '#19b8b0', '#ff9a1f', '#4c8dff', '#a35cff', '#26b85a', '#f0483e', '#d14fd0', '#2f6de0'].map(rgb), GOLD = rgb('#ffc22e'), KIND = { w: rgb('#2f93ff'), o: rgb('#ffa51c'), s: rgb('#ffffff') };
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export function colour(d, target, o = {}) {
  if (o.kinds) return KIND[d.k]; const n = ((Math.abs(d.v) % target) + target) % target; if (!n) return GOLD; const f = n / target;
  if (o.alone) { const x = f * 10 - 1, i = Math.max(0, Math.min(8, Math.floor(x))), j = Math.min(8, i + 1); return mix(OWN[i], OWN[j], Math.max(0, Math.min(1, x - i))); }
  const m = Math.min(f, 1 - f) * 10 - 1, i = Math.max(0, Math.min(4, Math.floor(m))), j = Math.min(4, i + 1), t = Math.max(0, Math.min(1, m - i)), deep = f > .5 ? 1 : 0; return mix(PAIR[i][deep], PAIR[j][deep], t);
}
export const GOLDEN = GOLD;
export const GROUNDS = [
  ['#2fd0dc', '#0d86bd', '#fff4c4'], ['#ffbe45', '#f2703a', '#fff0b8'], ['#5fd6b0', '#15898a', '#fbffd8'], ['#ff9d8c', '#e2506f', '#fff0d2'], ['#8fd4ff', '#2f74d6', '#f2fbff'], ['#b9a2f5', '#6a48c4', '#fbeaff'], ['#3d3a86', '#171448', '#8f9bff'],
].map(g => ({ top: rgb(g[0]), low: rgb(g[1]), sun: rgb(g[2]), css: g }));
