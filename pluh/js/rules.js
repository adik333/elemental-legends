// The rules, and nothing else. Above is a number, below are drops with numbers: collect drops that make exactly this number.
// The next number is one bigger, and so on without an end. How far you have counted is your record.
export const drop = v => ({ v });
export const FIRST = 3, SAFE = 10;   // counting starts here; up to SAFE there is no clock

// every set of drops (as bits) that makes the number
export function sets(v, target) { const out = [], n = v.length; for (let m = 1; m < 1 << n; m++) { let s = 0; for (let i = 0; i < n; i++) if (m >> i & 1) s += v[i]; if (s === target) out.push(m); } return out; }
const without = (v, m) => v.filter((_, i) => !(m >> i & 1));
// can the number still be made this many times?
export const solvable = (v, target, times = 1) => times < 1 || sets(v, target).some(m => solvable(without(v, m), target, times - 1));

// the next good step for drops { v, parts }: join two of them, or break one that fits nowhere
export function hint(list, target, times = 1) {
  const v = list.map(d => d.v), big = list.findIndex(d => d.parts > 1), good = sets(v, target).filter(m => solvable(without(v, m), target, times - 1)), m = good.find(m => big >= 0 && m >> big & 1) ?? (big < 0 ? good.sort((a, b) => size(a) - size(b))[0] : undefined);
  if (m === undefined) return big < 0 ? null : { split: big }; const at = v.map((_, i) => i).filter(i => m >> i & 1).sort((a, b) => (b === big) - (a === big) || v[b] - v[a]); return { join: [at[0], at[1]] };
}
const size = m => { let n = 0; for (; m; m >>= 1) n += m & 1; return n; };

// ---- boards. The same number has the same board for everybody
const HAND = { 3: [1, 2], 4: [3, 1, 2], 5: [2, 4, 3], 6: [3, 1, 2], 7: [5, 4, 6, 3], 8: [6, 5, 1, 3], 9: [4, 7, 3, 2], 10: [6, 5, 8, 4, 3] };
export const seconds = (N, n, times) => N <= SAFE ? 0 : 20 + n * 4 + (N >= 20 ? 6 : 0) + (N >= 40 ? 8 : 0) + (N >= 70 ? 8 : 0) + (N >= 100 ? 12 : 0) + (N >= 200 ? 12 : 0) + (times - 1) * 16;
// the run of the day: the same boards for everybody on that day, small numbers first
export const LAP = 60;
export function sprint(date, i) {
  let s = 7; for (const c of `${date}/${i}`) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)); for (let q = 0; q < 5; q++) rnd();
  const n = 5 + Math.floor(i * 1.25) + int(0, 3), k = i > 4 && i % 3 === 2 ? 3 : 2, want = i < 4 ? 3 : i < 10 ? 4 : 5;
  for (let q = 0; ; q++) {
    const v = []; let left = n; for (let p = k; p > 1; p--) { const x = int(1, left - p + 1); v.push(x); left -= x; } v.push(left); while (v.length < want) v.push(int(1, n - 1));
    if (q < 300 && (new Set(v).size < want || sets(v, n).length > 2 || (n > 9 && Math.min(...v) < 2))) continue; for (let a = v.length - 1; a > 0; a--) { const b = int(0, a); [v[a], v[b]] = [v[b], v[a]]; } return { n, times: 1, v, time: LAP };
  }
}
export function make(N) {
  if (HAND[N]) return { n: N, times: 1, v: HAND[N], time: 0 };
  let s = (N * 2654435761) >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)); for (let i = 0; i < 5; i++) rnd();
  const u = (N % 10) / 9, times = N % 5 === 0 && N >= 15 ? 2 : 1, tier = N < 20 ? 0 : N < 40 ? 1 : N < 70 ? 2 : N < 100 ? 3 : N < 200 ? 4 : 5; let best = null;
  // cut the number into k different-looking parts, none of them tiny
  const cut = k => { const least = Math.max(1, Math.round(N * (k > 3 ? .07 : .10))); for (let q = 0; q < 60; q++) { const p = []; let left = N; for (let i = 0; i < k - 1; i++) { const mean = left / (k - i), x = Math.round(mean * (.35 + rnd() * 1.3)); p.push(x); left -= x; } p.push(left); if (p.every(x => x >= least) && new Set(p).size === k) return p; } return null; };
  for (let q = 0; q < 900; q++) {
    const parts = times > 1 ? [cut(tier > 2 && rnd() < .5 ? 3 : 2 + (rnd() < .4)), cut(tier < 1 ? 2 : 2 + (rnd() < .5))] : [cut(tier < 1 ? (u > .45 ? 3 : 2) : u < .25 ? int(2, 3) : tier > 3 && u > .6 ? 4 : int(3, tier > 1 ? 4 : 3))]; if (parts.some(p => !p)) continue; const v = parts.flat(), want = times > 1 ? v.length + (tier > 1 ? 1 : 0) : Math.max(v.length + 1, [5, 5 + (u > .5), 6, 6 + (u > .5), 7, 8][tier]); if (want > 8) continue;
    while (v.length < want) { const like = v[int(0, v.length - 1)], x = Math.max(1, Math.min(N - 1, rnd() < .45 ? like + (rnd() < .5 ? -1 : 1) * int(1, 3) : int(Math.max(1, Math.round(N * .10)), Math.round(N * .62)))); v.push(x); } if (v.some(x => x >= N || x < 1) || v.some(x => v.filter(y => y === x).length > 1 + (N < 20))) continue;
    // after any right set the rest must still work, so nobody is punished for finding another way
    const all = sets(v, N); if (times > 1 ? !all.every(m => solvable(without(v, m), N, times - 1)) : all.length > (tier < 2 ? 3 : 2)) continue;
    let near = 0; for (let m = 1; m < 1 << v.length; m++) { let x = 0; for (let i = 0; i < v.length; i++) if (m >> i & 1) x += v[i]; if (Math.abs(x - N) === 1 || Math.abs(x - N) === 10) near++; } let left = N; for (const x of [...v].sort((a, b) => b - a)) if (x <= left) left -= x; const lazy = left === 0; if (lazy && tier > 0 && u > .2 && times < 2) continue;
    const hard = near + (lazy ? 0 : 3) + all.map(size).reduce((a, b) => Math.min(a, b), 9) * 2, aim = 5 + u * 5 + tier * .6, off = Math.abs(hard - aim); if (!best || off < best.off) best = { off, v }; if (best.off < .8) break;
  }
  const v = best.v; for (let i = v.length - 1; i > 0; i--) { const j = int(0, i); [v[i], v[j]] = [v[j], v[i]]; } return { n: N, times, v, time: seconds(N, v.length, times) };
}
