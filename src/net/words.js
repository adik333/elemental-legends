// Small shared words of the network: whole numbers, clean names, names of bots.
export const int = (v, lo, hi, d = 0) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
export const cleanName = v => String(v ?? '').replace(/[\p{C}<>&"`]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
export const BOTS = ['Asha', 'Borun', 'Kiri', 'Tavin', 'Olen', 'Mirel', 'Dovak', 'Sena', 'Ruun', 'Ilko'];
