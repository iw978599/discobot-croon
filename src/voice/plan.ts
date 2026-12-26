import { CONSONANTS, PAIRS, VOWELS, beginningOf, isVowel } from './phones';

// From notes with syllables to when each sound of the mouth begins. A syllable's vowel lands on its note; the consonants
// before it are fitted in just ahead, out of the end of the note before.
export interface Sung { at: number; seconds: number; midi: number; phones: string[]; strength?: number }
export interface Said { phone: string; from: number; to: number; note: number; before?: boolean }

const flat = (phones: string[]) => phones.flatMap(phone => PAIRS[phone] ?? [phone]).filter(phone => phone in VOWELS || phone in CONSONANTS);
const spoken = (phone: string, next?: string) => { const { seconds, breath = 0 } = CONSONANTS[phone]; return seconds * (next && next !== 'R' && next !== 'L' && next !== 'W' && !isVowel(next) ? 0.75 : 1) + (phone === 'HH' ? 0 : next && isVowel(next) ? breath : breath * 0.4); };

export function plan(notes: Sung[]): Said[] {
  const out: Said[] = [], parts = notes.map(note => { const phones = flat(note.phones), at = phones.findIndex(isVowel), core = at < 0 ? phones.length : at; return { head: phones.slice(0, core), core: phones.slice(core).filter(isVowel).slice(0, 1), tail: phones.slice(core + 1).filter(phone => !isVowel(phone)) }; });
  // A note with no syllable of its own carries on the vowel before it, and takes over the end of that syllable.
  notes.forEach((note, index) => { const was = parts[index - 1]; if (note.phones.length || !was) return; parts[index] = { head: [], core: was.core, tail: was.tail }; was.core = was.core.map(beginningOf); was.tail = []; });
  notes.forEach((note, index) => {
    const { head, core, tail } = parts[index], next = notes[index + 1], end = note.at + note.seconds, touching = next && next.at < end + 0.03;
    const lengths = head.map((phone, n) => spoken(phone, head[n + 1] ?? core[0])), all = lengths.reduce((sum, value) => sum + value, 0), last = notes[index - 1];
    // Never more than half of the note before.
    const room = last ? Math.max(0.03, Math.min(all, note.at - last.at - Math.min(last.seconds, note.at - last.at) * 0.45)) : all, squeeze = all ? room / all : 1;
    let at = note.at - all * squeeze; head.forEach((phone, n) => { out.push({ phone, from: at, to: at += lengths[n] * squeeze, note: index, before: true }); });
    const coming = touching ? parts[index + 1].head : [], lost = Math.min(note.seconds * 0.5, coming.reduce((sum, phone, n) => sum + spoken(phone, coming[n + 1] ?? 'AH'), 0)), stop = touching ? next.at - lost : end;
    const tails = tail.map((phone, n) => spoken(phone, tail[n + 1])), after = tails.reduce((sum, value) => sum + value, 0), pinch = after ? Math.min(1, (stop - note.at) * 0.55 / after) : 1;
    const until = stop - after * pinch; for (const phone of core) out.push({ phone, from: note.at, to: until, note: index });
    at = until; tail.forEach((phone, n) => { out.push({ phone, from: at, to: at += tails[n] * pinch, note: index }); });
  });
  return out.sort((a, b) => a.from - b.from);
}
