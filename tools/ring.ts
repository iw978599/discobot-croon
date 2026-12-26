// Where a mouth of some shape rings, found by striking it and listening, and a search for the shape that rings where wanted.
import { RATE, Tract, spread } from '../src/voice/tract';

const SIZE = 4096;
export function answer(points: ArrayLike<number>, count = 44, velum = 0): Float64Array {
  const tract = new Tract(count); spread(points, count, tract.wide); tract.velum = velum; tract.shaped(); tract.shaped();
  const out = new Float64Array(SIZE);
  for (let at = 0; at < 1800; at++) { tract.step(at === 0 ? 1 : 0, 0, 0, 1); let sum = tract.lips + tract.nostrils; tract.step(0, 0, 0, 1); sum += tract.lips + tract.nostrils; out[at] = sum; }
  return out;
}
const cosines = Float64Array.from({ length: SIZE / 2 }, (_, n) => Math.cos(2 * Math.PI * n / SIZE)), sines = Float64Array.from({ length: SIZE / 2 }, (_, n) => -Math.sin(2 * Math.PI * n / SIZE));
const flipped = Uint16Array.from({ length: SIZE }, (_, at) => { let out = 0; for (let bit = 1, to = SIZE >> 1; to; bit <<= 1, to >>= 1) if (at & bit) out |= to; return out; });
const LONG = 1800, soft = Float64Array.from({ length: LONG }, (_, at) => 0.5 + 0.5 * Math.cos(Math.PI * at / LONG));
export function loudness(sound: Float64Array, upTo = 4200): Float64Array {
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE); for (let at = 0; at < LONG; at++) re[flipped[at]] = sound[at] * soft[at];
  for (let half = 1; half < SIZE; half *= 2) for (let group = 0, skip = SIZE / (half * 2); group < SIZE; group += half * 2) for (let at = 0; at < half; at++) {
    const a = group + at, b = a + half, c = cosines[at * skip], s = sines[at * skip], x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
  }
  return Float64Array.from({ length: Math.floor(upTo / (RATE / SIZE)) }, (_, bin) => Math.hypot(re[bin], im[bin]));
}
export function rings(sound: Float64Array): Array<{ hz: number; wide: number }> {
  const size = loudness(sound), found: Array<{ hz: number; wide: number }> = [], hz = RATE / SIZE;
  for (let bin = 2; bin < size.length - 1; bin++) if (size[bin] > size[bin - 1] && size[bin] >= size[bin + 1]) {
    const a = Math.log(size[bin - 1]), b = Math.log(size[bin]), c = Math.log(size[bin + 1]), off = 0.5 * (a - c) / (a - 2 * b + c || 1), half = size[bin] * Math.SQRT1_2; let low = bin, high = bin;
    while (low > 0 && size[low] > half) low--; while (high < size.length - 1 && size[high] > half) high++;
    let left = bin, right = bin; while (left > 1 && size[left - 1] < size[left]) left--; while (right < size.length - 2 && size[right + 1] < size[right]) right++;
    // A ripple is not a ring.
    if (size[bin] < 1.12 * Math.max(size[left], size[right]) || bin * hz < 150) continue;
    found.push({ hz: (bin + off) * hz, wide: (high - low) * hz });
  }
  return found;
}
