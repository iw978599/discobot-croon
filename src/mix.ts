import { RATE } from './voice/tract';
// The lines one after another, each voice in its own place, in a small room.
export interface Sung { sound: Float32Array; from: number; lead: number; voice: number }
export const BEFORE = 0.35;
export function mix(parts: Sung[], room = 0.16): { left: Float32Array; right: Float32Array } {
  const length = Math.ceil((BEFORE + Math.max(0, ...parts.map(part => part.from - part.lead + part.sound.length / RATE)) + 0.9) * RATE), left = new Float32Array(length), right = new Float32Array(length);
  for (const { sound, from, lead, voice } of parts) { const start = Math.max(0, Math.round((BEFORE + from - lead) * RATE)), pan = [0, -0.55, 0.55][voice], level = voice ? 0.62 : 1, l = level * Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, r = level * Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2; for (let at = 0; at < sound.length; at++) { left[start + at] += sound[at] * l; right[start + at] += sound[at] * r; } }
  [left, right].forEach((channel, side) => {
    const dry = channel.slice(), lines = [1433, 1777, 2137, 2521].map(size => ({ held: new Float32Array(size + side * 53), at: 0, dull: 0 }));
    for (let at = 0; at < length; at++) { let wet = 0; const inward = at >= 900 ? dry[at - 900] : 0; for (const line of lines) { const out = line.held[line.at]; line.dull += (out - line.dull) * 0.5; line.held[line.at] = inward + line.dull * 0.82; line.at = (line.at + 1) % line.held.length; wet += out; } channel[at] += wet * room; }
  });
  let peak = 0; for (const channel of [left, right]) for (const value of channel) peak = Math.max(peak, Math.abs(value));
  if (peak > 0) for (const channel of [left, right]) for (let at = 0; at < length; at++) channel[at] *= 0.89 / peak;
  return { left, right };
}
