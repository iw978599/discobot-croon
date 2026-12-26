// How loud each sound of the mouth is beside the vowel after it, in decibels, and how high the middle of its sound is.
import { CONSONANTS } from '../src/voice/phones';
import { plan } from '../src/voice/plan';
import { RATE } from '../src/voice/tract';
import { SINGER, leadIn, sing } from '../src/voice/voice';
export function levelOf(phone: string): { db: number; hz: number; burst: number } {
  const notes = [{ at: 0, seconds: 0.4, midi: 45, phones: ['AA'] }, { at: 0.4, seconds: 0.4, midi: 45, phones: [phone, 'AA'] }], sound = sing(notes, { ...SINGER, vibrato: 0 }), lead = leadIn(notes), one = plan(notes).find(item => item.phone === phone)!;
  const part = (from: number, to: number) => sound.subarray(Math.round((from + lead) * RATE), Math.round((to + lead) * RATE)), power = (piece: Float32Array) => piece.reduce((sum, value) => sum + value * value, 0) / piece.length;
  const middle = part(one.from + 0.02, one.to - 0.012), vowel = power(part(0.55, 0.7)); let turns = 0; for (let at = 1; at < middle.length; at++) if (middle[at] * middle[at - 1] < 0) turns++;
  const last = part(one.to - 0.07, one.to), pieces = Array.from({ length: 14 }, (_, n) => power(last.subarray(n * 220, n * 220 + 220)));
  return { db: 10 * Math.log10(power(middle) / vowel + 1e-9), hz: turns / 2 / (middle.length / RATE), burst: 10 * Math.log10(Math.max(...pieces) / vowel + 1e-9) };
}
if (process.argv[1]?.endsWith('levels.ts')) for (const phone of Object.keys(CONSONANTS)) { const { db, hz, burst } = levelOf(phone); console.log(phone.padEnd(3), db.toFixed(1).padStart(6), 'dB', hz.toFixed(0).padStart(6), 'Hz  loudest 5 ms near its end', burst.toFixed(1)); }
