// Sings lines to WAV files, for a listener or a speech recogniser: npx tsx tools/say.ts <folder> [singer as JSON]
import { mkdirSync, writeFileSync } from 'node:fs';
import { SINGER, sing } from '../src/voice/voice';
import { RATE } from '../src/voice/tract';
import type { Sung } from '../src/voice/plan';
// Syllables are parted by spaces, sounds by dots.
export const LINES: Array<[string, string]> = [
  ['hello how are you today', 'HH.AH L.OW HH.AW AA.R Y.UW T.AH D.EY'], ['the rain is falling on my window', 'DH.AH R.EY.N IH.Z F.AO L.IH.NG AA.N M.AY W.IH.N D.OW'], ['give me a little more time', 'G.IH.V M.IY AH L.IH T.AH.L M.AO.R T.AY.M'],
  ['she sells sea shells by the shore', 'SH.IY S.EH.L.Z S.IY SH.EH.L.Z B.AY DH.AH SH.AO.R'], ['dancing all night under the moon', 'D.AE.N S.IH.NG AO.L N.AY.T AH.N D.ER DH.AH M.UW.N'], ['take me home before the sun comes up', 'T.EY.K M.IY HH.OW.M B.IH F.AO.R DH.AH S.AH.N K.AH.M.Z AH.P'],
  ['five big dogs jumped over the fence', 'F.AY.V B.IH.G D.AO.G.Z JH.AH.M.P.T OW V.ER DH.AH F.EH.N.S'], ['what do you want to do with your life', 'W.AH.T D.UW Y.UW W.AA.N.T T.UW D.UW W.IH.TH Y.AO.R L.AY.F'],
];
export const lineOf = (phones: string, midi = 45, each = 0.3): Sung[] => { const tune = [0, 2, 3, 2, 0, -2, 0, 3, 2, 0]; return phones.split(' ').map((one, n) => ({ at: n * each, seconds: each, midi: midi + tune[n % tune.length], phones: one.split('.') })); };
export function wav(sound: Float32Array): Buffer { let peak = 0; for (const value of sound) peak = Math.max(peak, Math.abs(value)); const out = Buffer.alloc(44 + sound.length * 2); out.write('RIFF', 0); out.writeUInt32LE(36 + sound.length * 2, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(RATE, 24); out.writeUInt32LE(RATE * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(sound.length * 2, 40); for (let at = 0; at < sound.length; at++) out.writeInt16LE(Math.round(sound[at] / (peak || 1) * 29000), 44 + at * 2); return out; }
const [folder, extra] = process.argv.slice(2);
if (process.argv[1]?.endsWith('say.ts') && folder) { mkdirSync(folder, { recursive: true }); const options = JSON.parse(extra ?? '{}'); for (const [words, phones] of LINES) { const was = Date.now(), sound = sing(lineOf(phones, options.midi ?? 45, options.each ?? 0.3), { ...SINGER, ...options }); let peak = 0; for (const value of sound) peak = Math.max(peak, Math.abs(value)); writeFileSync(`${folder}/${words}.wav`, wav(sound)); console.log(words, (sound.length / RATE).toFixed(1), 's in', Date.now() - was, 'ms, peak', peak.toFixed(2)); } }
