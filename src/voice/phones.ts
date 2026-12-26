import type { Mouth } from './mouths';

// What a mouth does for each sound of English, by the names the Carnegie Mellon dictionary gives them.
export interface Vowel { mouths: Mouth[]; long?: boolean }
export const VOWELS: Record<string, Vowel> = {
  IY: { mouths: ['iy'] }, IH: { mouths: ['ih'] }, EH: { mouths: ['eh'] }, AE: { mouths: ['ae'] }, AA: { mouths: ['aa'] }, AO: { mouths: ['ao'] }, UH: { mouths: ['uh'] }, UW: { mouths: ['uw'] }, AH: { mouths: ['ah'] }, AX: { mouths: ['ax'] }, ER: { mouths: ['er'] },
  EY: { mouths: ['ey', 'iy'] }, OW: { mouths: ['ow', 'uw'] }, AY: { mouths: ['aa', 'iy'] }, AW: { mouths: ['aa', 'uw'] }, OY: { mouths: ['ao', 'iy'] },
  // The beginnings of two of those by themselves, for a vowel held over several notes.
  E: { mouths: ['ey'] }, O: { mouths: ['ow'] },
};
export interface Consonant {
  // where the way is narrowed, from 0 at the voice box to 1 at the lips, how much of its length, and how wide it is left (centimetres)
  at: number; over: number; gap: number;
  voice: number; seconds: number;
  hiss?: number; tone?: number; nose?: boolean; burst?: number; breath?: number;
  // `tone` is where its hiss or its burst begins to fade, in Hz
  // a mouth it brings with it, in place of its neighbours'
  mouth?: Mouth;
}
const LIPS = 0.985, RIDGE = 0.9, TEETH = 0.955, ROOF = 0.8, BACK = 0.66;
export const CONSONANTS: Record<string, Consonant> = {
  P: { at: LIPS, over: 0.03, gap: 0, voice: 0, seconds: 0.085, burst: 0.5, tone: 1500, breath: 0.05 }, B: { at: LIPS, over: 0.03, gap: 0, voice: 0.3, seconds: 0.07, burst: 0.15, tone: 1000 },
  T: { at: RIDGE, over: 0.05, gap: 0, voice: 0, seconds: 0.08, burst: 0.9, tone: 4500, breath: 0.05 }, D: { at: RIDGE, over: 0.05, gap: 0, voice: 0.3, seconds: 0.06, burst: 0.25, tone: 4000 },
  K: { at: BACK, over: 0.09, gap: 0, voice: 0, seconds: 0.085, burst: 1, tone: 2200, breath: 0.055 }, G: { at: BACK, over: 0.09, gap: 0, voice: 0.3, seconds: 0.07, burst: 0.3, tone: 2000 },
  M: { at: LIPS, over: 0.03, gap: 0, voice: 0.85, seconds: 0.08, nose: true }, N: { at: RIDGE, over: 0.05, gap: 0, voice: 0.85, seconds: 0.075, nose: true }, NG: { at: BACK, over: 0.09, gap: 0, voice: 0.85, seconds: 0.09, nose: true },
  F: { at: LIPS, over: 0.03, gap: 0.22, voice: 0, seconds: 0.11, hiss: 0.3, tone: 6000 }, V: { at: LIPS, over: 0.03, gap: 0.26, voice: 0.6, seconds: 0.07, hiss: 0.1, tone: 5000 },
  TH: { at: TEETH, over: 0.035, gap: 0.24, voice: 0, seconds: 0.1, hiss: 0.18, tone: 6000 }, DH: { at: TEETH, over: 0.035, gap: 0.3, voice: 0.6, seconds: 0.055, hiss: 0.05, tone: 5000 },
  S: { at: 0.88, over: 0.035, gap: 0.2, voice: 0, seconds: 0.12, hiss: 0.38, tone: 4500 }, Z: { at: 0.88, over: 0.035, gap: 0.22, voice: 0.5, seconds: 0.09, hiss: 0.2, tone: 4500 },
  SH: { at: ROOF, over: 0.07, gap: 0.26, voice: 0, seconds: 0.125, hiss: 0.8, tone: 1800, mouth: 'uh' }, ZH: { at: ROOF, over: 0.07, gap: 0.28, voice: 0.5, seconds: 0.09, hiss: 0.4, tone: 1800, mouth: 'uh' },
  HH: { at: 0.5, over: 0.01, gap: 9, voice: 0.05, seconds: 0.08, breath: 1 },
  L: { at: RIDGE, over: 0.045, gap: 0.55, voice: 0.85, seconds: 0.08, mouth: 'ow' }, R: { at: 0.6, over: 0.05, gap: 0.5, voice: 0.9, seconds: 0.09, mouth: 'er' },
  W: { at: LIPS, over: 0.05, gap: 0.42, voice: 0.9, seconds: 0.08, mouth: 'uw' }, Y: { at: 0.72, over: 0.1, gap: 0.5, voice: 0.9, seconds: 0.07, mouth: 'iy' },
};
// How quickly things move, in seconds, and how strong the air is.
export const HABITS = { closing: 0.035, sliding: 0.06, opening: 0.03, tongue: 0.022, after: 0.016, starting: 0.012, stopping: 0.02, burst: 0.016, air: 0.16, hiss: 1.2, nose: 0.9 };
// The two that are really two each.
export const PAIRS: Record<string, string[]> = { CH: ['T', 'SH'], JH: ['D', 'ZH'] };
export const beginningOf = (vowel: string) => ({ EY: 'E', OW: 'O', AY: 'AA', AW: 'AA', OY: 'AO' })[vowel] ?? vowel;
export const isVowel = (phone: string) => phone in VOWELS;
