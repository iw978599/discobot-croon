import type { Dictionary, Syllable } from './words/words';
import { readWords } from './words/words';
import type { Sung } from './voice/plan';
import type { Singer } from './voice/voice';
import { dice } from './voice/dice';

// A song: words in lines, and for each syllable a note, as high as `midi` and as long as so many sixteenths.
export interface Note { midi: number; long: number }
export interface Song { words: string; notes: Note[]; tempo: number; home: number; minor: boolean; who: string; singer: Singer; voices: number }
export interface Line { syllables: Syllable[]; first: number; from: number; long: number }

export interface Person { id: string; name: string; length: number; low: number; effort: number; breath: number; vibrato: number }
// `low` is the bottom of what each sings comfortably.
export const PEOPLE: Person[] = [
  { id: 'cellar', name: 'Cellar', length: 47, low: 36, effort: 0.5, breath: 0.1, vibrato: 0.3 }, { id: 'velvet', name: 'Velvet', length: 43, low: 45, effort: 0.45, breath: 0.18, vibrato: 0.35 }, { id: 'copper', name: 'Copper', length: 39, low: 52, effort: 0.6, breath: 0.12, vibrato: 0.3 },
  { id: 'linen', name: 'Linen', length: 36, low: 57, effort: 0.45, breath: 0.2, vibrato: 0.3 }, { id: 'whistle', name: 'Whistle', length: 32, low: 62, effort: 0.55, breath: 0.12, vibrato: 0.12 },
];
export const MOST = 260, LONGEST = 32, FIRST = `I have no lungs, I have no heart\njust forty tubes from throat to lips\nbut write the words and I will start\nand every vowel bends and slips`;
export const scaleOf = (minor: boolean) => (minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]);
export const pitchAt = (home: number, minor: boolean, low: number, step: number) => { const scale = scaleOf(minor), octave = Math.floor(step / 7); return low + ((home - low) % 12 + 12) % 12 + 12 * octave + scale[step - octave * 7]; };
export const inKey = (midi: number, home: number, minor: boolean) => scaleOf(minor).includes(((midi - home) % 12 + 12) % 12);
export const nearest = (midi: number, home: number, minor: boolean) => { for (let off = 0; off < 6; off++) { if (inKey(midi - off, home, minor)) return midi - off; if (inKey(midi + off, home, minor)) return midi + off; } return midi; };

// The lines of a song and when each begins, in sixteenths. Each line is given whole bars, with room at its end for a breath.
export function linesOf(song: Pick<Song, 'words' | 'notes'>, dictionary: Dictionary): Line[] {
  const out: Line[] = []; let first = 0, from = 0;
  for (const text of song.words.split('\n')) {
    const syllables = readWords(text, dictionary).slice(0, MOST - first); if (!syllables.length) continue;
    const used = syllables.reduce((sum, _, n) => sum + (song.notes[first + n]?.long ?? 2), 0), long = Math.ceil((used + 2) / 16) * 16; out.push({ syllables, first, from, long }); first += syllables.length; from += long;
  }
  return out;
}
const SMALL = new Set("a an the of to and in on at is as it but or for from with by be are was my your his her its our their i you he she we they that this than then so if 'cause 'til".split(' '));
// A tune for one line: small steps and a few leaps, an arch, home or near it at the end. Words that matter fall on the beat and last longer.
export function tuneFor(syllables: Syllable[], song: Pick<Song, 'home' | 'minor'>, low: number, place: number, chance: () => number): Note[] {
  let step = [0, 2, 4, 2][Math.floor(chance() * 4)] + (place % 4 === 2 ? 2 : 0), at = 0; const peak = 0.35 + chance() * 0.35;
  const out = syllables.map((one, n) => {
    const last = n === syllables.length - 1, part = n / Math.max(1, syllables.length - 1), weighs = !SMALL.has(one.word.toLowerCase().replace(/[^a-z']/g, '')) && one.first;
    if (n) { const by = chance() < 0.18 ? 0 : chance() < 0.75 ? 1 : 2 + Math.floor(chance() * 2), up = chance() < (part < peak ? 0.72 : 0.25) ? 1 : -1; step = Math.max(-2, Math.min(9, step + by * up)); }
    if (last) step = place % 2 ? 0 : [1, 2, 4][Math.floor(chance() * 3)];
    let long = weighs ? (chance() < 0.45 ? 4 : 2) : 2; if (weighs && at % 4 === 2 && chance() < 0.4) long = 4; if (last) long = 6; at += long; return { midi: pitchAt(song.home, song.minor, low, step), long };
  });
  // Whatever does not fill whole bars nicely is taken up by the last note.
  const over = (at + 2) % 16; if (over && 16 - over <= 6) out[out.length - 1].long += 16 - over; return out;
}
export function newTune(song: Omit<Song, 'notes'>, dictionary: Dictionary, seed: number): Note[] {
  const person = PEOPLE.find(one => one.id === song.who) ?? PEOPLE[1], chance = dice(seed), lines = linesOf({ words: song.words, notes: [] }, dictionary), seeds = Array.from({ length: 4 }, () => Math.floor(chance() * 1e9));
  // The first line's tune comes again for the third, as in most songs.
  return lines.flatMap((line, place) => tuneFor(line.syllables, song, person.low + 3, place, dice(seeds[[0, 1, 0, 3][place % 4]])));
}
// When the words are changed, every line that is as it was keeps its tune.
export function rewritten(song: Song, words: string, dictionary: Dictionary, seed: number): Note[] {
  const was = linesOf(song, dictionary), sung = (line: Line) => line.syllables.map(one => one.phones.join('.')).join(' '), fresh = newTune({ ...song, words }, dictionary, seed), left = [...was];
  return linesOf({ words, notes: [] }, dictionary).flatMap((line, index) => {
    const same = left.findIndex(one => sung(one) === sung(line)), old = same >= 0 ? left.splice(same, 1)[0] : was[index];
    return line.syllables.map((_, n) => (old && n < old.syllables.length ? song.notes[old.first + n] : undefined) ?? fresh[line.first + n]);
  });
}

// What is to be sung, a line at a time, in seconds from the line's own beginning.
export interface Part { from: number; notes: Sung[]; singer: Singer }
export function partsOf(song: Song, dictionary: Dictionary): Part[] {
  const beat = 15 / song.tempo, out: Part[] = [];
  for (let voice = 0; voice < song.voices; voice++) for (const line of linesOf(song, dictionary)) {
    let at = 0; const notes: Sung[] = line.syllables.map((one, n) => { const { midi, long } = song.notes[line.first + n]; const from = at; at += long; return { at: from * beat, seconds: long * beat * 0.97, midi: below(midi, voice, song), phones: one.phones }; });
    const length = Math.max(32, Math.min(47, song.singer.length + [0, 2, -2][voice])); out.push({ from: line.from * beat, notes, singer: { ...song.singer, length, vibrato: song.singer.vibrato * [1, 0.8, 0.7][voice] } });
  }
  return out;
}
// The second voice sings a third under the first, and the third voice a sixth.
function below(midi: number, voice: number, { home, minor }: Song): number { if (!voice) return midi; let left = voice === 1 ? 2 : 5, at = midi; while (left) { at--; if (inKey(at, home, minor)) left--; } return at; }

// ---- keeping and sending
const number = (value: unknown, low: number, high: number, usual: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(low, Math.min(high, value)) : usual);
export function checked(value: any, dictionary: Dictionary): Song | null {
  if (!value || typeof value.words !== 'string') return null;
  const person = PEOPLE.find(one => one.id === value.who) ?? PEOPLE[1], words = value.words.slice(0, 3000), singer = { length: number(value.singer?.length, 32, 47, person.length), effort: number(value.singer?.effort, 0, 1, person.effort), breath: number(value.singer?.breath, 0, 1, person.breath), vibrato: number(value.singer?.vibrato, 0, 1, person.vibrato), glide: number(value.singer?.glide, 0.005, 0.3, 0.05) };
  const song: Song = { words, notes: [], tempo: number(value.tempo, 40, 220, 92), home: Math.round(number(value.home, 0, 11, 0)), minor: value.minor === true, who: person.id, singer, voices: Math.round(number(value.voices, 1, 3, 1)) }, fresh = newTune(song, dictionary, 5);
  const given = Array.isArray(value.notes) ? value.notes : []; song.notes = fresh.map((note, n) => ({ midi: Math.round(number(given[n]?.midi ?? given[n]?.[0], 24, 84, note.midi)), long: Math.round(number(given[n]?.long ?? given[n]?.[1], 1, LONGEST, note.long)) })); return song;
}
export const packed = (song: Song) => { const bytes = new TextEncoder().encode(JSON.stringify({ ...song, notes: song.notes.map(({ midi, long }) => [midi, long]) })); let text = ''; for (const byte of bytes) text += String.fromCharCode(byte); return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export function unpacked(text: string, dictionary: Dictionary): Song | null { try { if (text.length > 20000) return null; const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/')); return checked(JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, one => one.charCodeAt(0)))), dictionary); } catch { return null; } }
