// Finds the shape of the mouth for each vowel: nine widths from the voice box to the lips which ring where people's do.
// The figures are Peterson and Barney's (1952), for men. Run with the names of vowels, or none for all. Prints a table for src/voice/mouths.ts.
import { answer, rings } from './ring';
import { dice } from '../src/voice/dice';

export const WANTED: Record<string, [number, number, number]> = {
  iy: [270, 2290, 3010], ih: [390, 1990, 2550], ey: [430, 2150, 2700], eh: [530, 1840, 2480], ae: [660, 1720, 2410], aa: [730, 1090, 2440], ao: [570, 840, 2410], ow: [450, 880, 2400],
  uh: [440, 1020, 2240], uw: [300, 870, 2240], ah: [640, 1190, 2390], ax: [500, 1450, 2450], er: [490, 1350, 1690],
};
// Somewhere to begin, from how the tongue lies: high in front, low at the back, and so on.
const FROM: Record<string, number[]> = {
  iy: [0.8, 1.6, 2.6, 2.8, 2.4, 1, 0.5, 0.7, 1.4], ih: [0.8, 1.5, 2.2, 2.4, 2, 1.3, 1, 1.2, 1.6], ey: [0.8, 1.5, 2.2, 2.4, 2, 1.3, 0.9, 1.1, 1.6], eh: [0.8, 1.4, 1.8, 1.9, 1.8, 1.6, 1.5, 1.7, 1.9], ae: [0.8, 1.2, 1.4, 1.5, 1.7, 1.9, 2, 2.1, 2.2],
  aa: [0.8, 1, 0.8, 0.8, 1.3, 2.2, 2.7, 2.6, 2], ao: [0.8, 1.1, 0.9, 0.8, 1.3, 2.3, 2.7, 2.2, 1.1], ow: [0.8, 1.4, 1.4, 1.1, 1.2, 2.1, 2.5, 1.9, 0.9], uh: [0.8, 1.6, 1.9, 1.5, 1.2, 1.8, 2.2, 1.9, 1.1], uw: [0.8, 1.8, 2.3, 1.8, 1, 1.5, 2.2, 1.8, 0.7],
  ah: [0.8, 1.2, 1.2, 1.2, 1.5, 1.9, 2.1, 2, 1.7], ax: [0.8, 1.4, 1.5, 1.6, 1.6, 1.6, 1.7, 1.7, 1.6], er: [0.8, 1.4, 1.2, 1.5, 1.8, 1, 1.6, 2, 1],
};
const LOW = 0.35, HIGH = 3.2;
export function miss(points: number[], want: [number, number, number], from: number[]): number {
  const found = rings(answer(points)); if (found.length < 3) return 99;
  let out = 0; want.forEach((hz, n) => { out += (Math.log2(found[n].hz / hz) * [3, 4, 2][n]) ** 2; });
  points.forEach((value, n) => { out += 0.0012 * (value - from[n]) ** 2 + (n ? 0.0008 * (value - points[n - 1]) ** 2 : 0); }); return out;
}
if (process.argv[1]?.endsWith('find-mouths.ts')) for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(WANTED)) {
  const want = WANTED[name], from = FROM[name]; let top = [...from], topLeast = 99;
  for (let start = 1; start <= 3; start++) {
  const chance = dice(start * 7); let best = from.map(value => Math.max(LOW, value + (start > 1 ? chance() - 0.5 : 0))), least = miss(best, want, from), reach = 0.5;
  for (let go = 0; go < 1300; go++) { const next = best.map(value => (chance() < 0.4 ? Math.max(LOW, Math.min(HIGH, value + (chance() + chance() - 1) * reach)) : value)), off = miss(next, want, from); if (off < least) { best = next; least = off; reach = Math.min(0.8, reach * 1.15); } else reach = Math.max(0.03, reach * 0.995); }
  if (least < topLeast) { top = best; topLeast = least; }
  }
  const best = top;
  console.log(`  ${name}: [${best.map(value => value.toFixed(2)).join(', ')}], // ${rings(answer(best)).slice(0, 4).map(ring => `${ring.hz.toFixed(0)}(${ring.wide.toFixed(0)})`).join(' ')} for ${want.join(' ')}`);
}
