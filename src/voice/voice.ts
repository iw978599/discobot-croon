import { plan, type Sung } from './plan';
import { EVERY, Voice, type Singer } from './singing';
import { RATE } from './tract';
export type { Singer } from './singing';

// What the mouth did, for drawing: every FRAME seconds, how wide each of the tubes was, then how open the nose and how loud the voice.
export interface Film { frames: number[]; tubes: number }
export const FRAME = 0.01;
export const SINGER: Singer = { length: 42, effort: 0.55, breath: 0.12, vibrato: 0.35, glide: 0.05 };

// Sings a whole line. One plain function, so it is the same every time, in a page or in a test.
export function sing(notes: Sung[], singer: Singer = SINGER, tail = 0.4, film?: Film): Float32Array {
  if (!notes.length) return new Float32Array(1);
  const said = plan(notes), early = Math.max(0, -said[0].from + 0.02), last = notes[notes.length - 1], length = Math.ceil((early + last.at + last.seconds + tail) * RATE), out = new Float32Array(length), voice = new Voice(singer, notes[0].midi), { count, tract } = voice; voice.said = said; voice.many = said.length;
  for (let start = 0; start < length; start += EVERY) {
    const time = start / RATE - early; let now = voice.now; while (now + 1 < said.length && said[now + 1].from <= time) now++;
    const here = said[now], note = notes[here.note], on = here.before && time < note.at - 0.03 && here.note > 0 ? notes[here.note - 1] : note;
    voice.shape(time, on.midi, time - note.at, note.strength ?? 0.9);
    if (film && start >= film.frames.length / (count + 2) * FRAME * RATE) { for (let n = 0; n < count; n++) film.frames.push(Math.round(tract.wide[n] * 100) / 100); film.frames.push(voice.velum, voice.loud); }
    for (let at = 0; at < EVERY && start + at < length; at++) out[start + at] = voice.next();
  }
  return out;
}
export const leadIn = (notes: Sung[]) => (notes.length ? Math.max(0, -plan(notes)[0].from + 0.02) : 0);
