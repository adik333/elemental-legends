// The rules, and nothing else. A drop is { v, k, ice }: a number, what it is made of, and how many splashes it stays frozen.
// k: 'w' water, 'o' oil, 's' soap. Water and oil do not join, soap joins with both.
export const WATER = 'w', OIL = 'o', SOAP = 's';
export const drop = (v, k = WATER, ice = 0) => ({ v, k, ice });

export const canJoin = (a, b) => !a.ice && !b.ice && (a.k === b.k || a.k === SOAP || b.k === SOAP);
export const joined = (a, b) => drop(a.v + b.v, a.k === SOAP || b.k === SOAP ? SOAP : a.k);

// a cut halves the number; an odd one gives two neighbours: 7 is 4 and 3
export const canCut = a => !a.ice && Math.abs(a.v) >= 2;
export const halves = a => {
  const big = Math.sign(a.v) * Math.ceil(Math.abs(a.v) / 2);
  return [drop(big, a.k), drop(a.v - big, a.k)];
};

// what happens to a list of drops after a move: a full one bursts, nothing (0) vanishes, every burst melts the ice a little
export function settle(list, target) {
  let out = list, bursts = 0;
  for (;;) {
    const i = out.findIndex(d => !d.ice && (d.v === target || d.v === 0));
    if (i < 0) return { list: out, bursts };
    const full = out[i].v === target; if (full) bursts++;
    out = out.filter((_, j) => j !== i).map(d => full && d.ice ? drop(d.v, d.k, d.ice - 1) : d);
  }
}

// ---- the solver ---------------------------------------------------------------------------------------------------------
const key = (list, cuts) => cuts + '|' + list.map(d => d.v + d.k + d.ice).sort().join(',');

export function moves(list, cuts, target) {
  const out = [], seen = new Set();
  const add = (move, next, c) => { const s = settle(next, target).list, id = key(s, c); if (!seen.has(id)) { seen.add(id); out.push({ ...move, list: s, cuts: c, id }); } };
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) if (canJoin(list[i], list[j])) add({ join: [i, j] }, [...list.filter((_, n) => n !== i && n !== j), joined(list[i], list[j])], cuts);
    if (cuts > 0 && canCut(list[i])) add({ cut: i }, [...list.filter((_, n) => n !== i), ...halves(list[i])], cuts - 1);
  }
  return out;
}

// true when everything can still be burst. memo is shared between calls on one puzzle
export function solvable(list, cuts, target, memo = new Map(), cap = 60000) {
  if (!list.length) return true;
  const id = key(list, cuts); if (memo.has(id)) return memo.get(id);
  if (memo.size > cap) return undefined;
  const sum = list.reduce((s, d) => s + d.v, 0); memo.set(id, false);
  if (sum % target !== 0 || sum < 0) return false;
  let doubt = false;
  for (const m of moves(list, cuts, target)) { const r = solvable(m.list, m.cuts, target, memo, cap); if (r) { memo.set(id, true); return true; } if (r === undefined) doubt = true; }
  if (doubt) { memo.delete(id); return undefined; }
  return false;
}

// the next good move, preferring one that bursts something
export function hint(list, cuts, target) {
  const memo = new Map(), good = moves(list, cuts, target).filter(m => solvable(m.list, m.cuts, target, memo));
  return good.sort((a, b) => a.list.length - b.list.length || b.cuts - a.cuts)[0] || null;
}
