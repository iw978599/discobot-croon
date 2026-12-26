import { dice } from './dice';
import { MOUTHS, type Mouth } from './mouths';
import { CONSONANTS, HABITS, VOWELS } from './phones';
import { plan, type Said, type Sung } from './plan';
import { RATE, Tract, spread } from './tract';

export interface Singer {
  // the length of the throat in tubes: 44 is a big man, 38 most women, 33 a child
  length: number;
  // 0 soft and airy, 1 pressed and bright
  effort: number;
  breath: number; vibrato: number;
  // seconds to slide from one note to the next
  glide: number;
}
// What the mouth did, for drawing: every FRAME seconds, how wide each of the tubes was, then how open the nose and how loud the voice.
export interface Film { frames: number[]; tubes: number }
export const FRAME = 0.01;
export const SINGER: Singer = { length: 42, effort: 0.55, breath: 0.12, vibrato: 0.35, glide: 0.05 };

const EVERY = 48, TICK = EVERY / RATE, hzOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12), ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

// Sings a whole line. One plain function, so it is the same every time, in a page or in a test.
export function sing(notes: Sung[], singer: Singer = SINGER, tail = 0.4, film?: Film): Float32Array {
  if (!notes.length) return new Float32Array(1);
  const said = plan(notes), early = Math.max(0, -said[0].from + 0.02), last = notes[notes.length - 1], length = Math.ceil((early + last.at + last.seconds + tail) * RATE), out = new Float32Array(length);
  const count = Math.round(singer.length), tract = new Tract(count), chance = dice(11), points = new Float64Array(9).fill(1.5), slow = new Float64Array(9).fill(1.5);
  const wants = (index: number): Said | undefined => said[index];
  let now = 0, pitch = notes[0].midi, loud = 0, breath = 0, velum = 0, hiss = 0, hissAt = 1, tone = 5000, phase = 0, tilt = 0, low = 0, held = 0, jitter = 0, shimmer = 1, first = true, wet = 0, damp = 0, dull = 0, duller = 0;
  const lead = singer.glide;
  for (let start = 0; start < length; start += EVERY) {
    const time = start / RATE - early;
    while (now + 1 < said.length && said[now + 1].from <= time) now++;
    // The vowel the tongue is making for: this one, or the one that is coming if a consonant is being said.
    const here = said[now], mouth = mouthAt(said, now, time);
    for (let n = 0; n < 9; n++) { if (first) slow[n] = points[n] = mouth[n]; slow[n] += (mouth[n] - slow[n]) * TICK / HABITS.tongue; points[n] += (slow[n] - points[n]) * TICK / HABITS.after; }
    spread(points, count, tract.wide);
    let voiced = 0, airy = 0, hissing = 0, nose = 0;
    const over = time >= here.to && (!said[now + 1] || said[now + 1].from > here.to + 0.04), sounding = time >= here.from - 0.001 && !over;
    for (let index = Math.max(0, now - 2); index <= now + 1; index++) {
      const one = wants(index); if (!one) continue; const shape = CONSONANTS[one.phone]; if (!shape) continue;
      // Closing takes a moment, and so does opening; a stop lets go all at once.
      const stop = shape.gap === 0 && !shape.nose, released = one.phone === 'HH' ? one.to : one.to - (stop ? airAfter(said, index) : 0), closing = one.phone === 'R' || one.phone === 'W' || one.phone === 'Y' || one.phone === 'L' ? HABITS.sliding : HABITS.closing, opening = stop ? HABITS.opening : closing;
      const shut = time < one.from ? ease(1 - (one.from + 0.008 - time) / closing) : time < released ? 1 : ease(1 - (time - released) / opening); if (shut <= 0) continue;
      if (shape.gap < 5) {
        const at = shape.at === 0.66 ? backAt(mouth) : shape.at, middle = at * (count - 1), span = Math.max(0.8, shape.over * count), firm = stop && time >= released ? shut * 0.8 : shut;
        for (let n = Math.max(1, Math.floor(middle - span * 3)); n < count; n++) { const far = Math.abs(n - middle) / span, pull = far < 1 ? 1 : Math.max(0, 1 - (far - 1) / 2) ** 2; if (pull > 0 && tract.wide[n] > shape.gap) tract.wide[n] += (Math.max(shape.gap, 0.0001) - tract.wide[n]) * firm * pull; }
        if (shape.hiss && time >= one.from - 0.01 && time < one.to + 0.01) { hissing = shape.hiss; tone = shape.tone ?? 5000; hissAt = Math.min(count - 1, Math.round(middle + span)); }
        if (stop && time >= released && time < released + HABITS.burst) { hissing = Math.max(hissing, (shape.burst ?? 0) * (1 - (time - released) / HABITS.burst)); tone = shape.tone ?? 3000; hissAt = Math.min(count - 1, Math.round(middle + span)); }
      }
      if (shape.nose) nose = Math.max(nose, shut);
      if (index === now && sounding) { voiced = shape.voice; if (stop && time >= released) { voiced = shape.voice > 0 ? 0.8 : 0; airy = shape.voice > 0 ? 0 : 0.8; } if (one.phone === 'HH') airy = 0.9; }
    }
    if (sounding && VOWELS[here.phone]) voiced = 1;
    // A note's own shape: into it quickly, and dying away at its end if nothing follows.
    const note = notes[here.note]; voiced *= note.strength ?? 0.9;
    loud += (voiced - loud) * TICK / (voiced > loud ? HABITS.starting : HABITS.stopping); breath += (airy - breath) * TICK / 0.008; hiss += (hissing - hiss) * TICK / (hissing > hiss ? 0.006 : 0.008); velum += (nose - velum) * TICK / 0.015;
    if (loud < 1e-4) loud = 0;
    const on = here.before && time < note.at - 0.03 && here.note > 0 ? notes[here.note - 1] : note, aim = on.midi; pitch += (aim - pitch) * Math.min(1, TICK * 3 / Math.max(0.004, lead));
    const since = time - note.at, sway = singer.vibrato * ease((since - 0.25) / 0.4) * Math.sin(2 * Math.PI * 5.4 * time) * 0.9; jitter += ((chance() - 0.5) * 0.25 - jitter) * 0.05;
    if (film && start >= film.frames.length / (count + 2) * FRAME * RATE) { for (let n = 0; n < count; n++) film.frames.push(Math.round(tract.wide[n] * 100) / 100); film.frames.push(velum, loud); }
    const hz = hzOf(pitch + sway + jitter); tract.velum = velum; tract.shaped(); if (first) { tract.shaped(); first = false; }

    const effort = singer.effort, open = 0.78 - 0.34 * effort, bright = 1 - Math.exp(-2 * Math.PI * (900 * 7 ** effort) / (2 * RATE)), air = singer.breath, soft = 1 - Math.exp(-2 * Math.PI * tone / (2 * RATE)), spot = Math.max(1, hissAt);
    for (let at = 0; at < EVERY && start + at < length; at++) {
      let sum = 0;
      for (let half = 0; half < 2; half++) {
        phase += hz / (2 * RATE); if (phase >= 1) { phase -= 1; shimmer = 1 + (chance() - 0.5) * 0.06; }
        // How fast the air through the voice box is changing: it swells while the folds part and is cut off as they meet.
        const x = phase / open, flow = phase < open ? x * x * (1 - x) * 6.75 : 0, source = phase < open ? (2 * x - 3 * x * x) : 0;
        tilt += (source - tilt) * bright; const noise = chance() * 2 - 1; low += (noise - low) * 0.35;
        const glottis = tilt * loud * shimmer * 0.5 + low * (0.05 * air * loud * (0.3 + flow) * 2 + HABITS.air * breath);
        dull += (noise - dull) * soft; duller += (dull - duller) * soft; damp += (duller - damp) * 0.06; const sharp = (duller - damp) * hiss * HABITS.hiss * (loud > 0.05 ? 0.5 + flow * 0.7 : 1);
        tract.step(glottis, sharp, spot, (at + half / 2) / EVERY); sum += tract.lips + tract.nostrils * HABITS.nose;
      }
      // Nothing under the voice itself, so doors do not slam.
      held += (sum - held) * 0.006; wet = sum - held; out[start + at] = wet * 0.32;
    }
  }
  return out;
}
export const leadIn = (notes: Sung[]) => (notes.length ? Math.max(0, -plan(notes)[0].from + 0.02) : 0);

// How much of a stop is the air let out after it opens.
function airAfter(said: Said[], index: number): number {
  const one = said[index], shape = CONSONANTS[one.phone], next = said[index + 1], before = said[index - 1], long = one.to - one.from;
  if (!next || next.from > one.to + 0.02) return Math.min(long * 0.35, 0.03);
  const air = (shape.breath ?? 0.008) * (before && before.phone === 'S' && before.to > one.from - 0.01 ? 0.25 : VOWELS[next.phone] ? 1 : 0.4); return Math.min(long * 0.5, air);
}
// A k is said further forward before "ee" than before "oo".
const backAt = (mouth: ArrayLike<number>) => (mouth[5] < 1.4 && mouth[3] > 2 ? 0.72 : 0.64);

function mouthAt(said: Said[], now: number, time: number): number[] {
  const here = said[now], own = VOWELS[here.phone];
  if (own) {
    const [one, two] = own.mouths; if (!two) return MOUTHS[one];
    // The second half of an "ay" comes late, however long the note.
    const long = here.to - here.from, turn = Math.min(long * 0.55, 0.16), part = ease((time - (here.to - turn)) / (turn * 0.9)) * (one === 'ey' || one === 'ow' ? 0.8 : 0.85); return mixed(one, two, part);
  }
  const brings = CONSONANTS[here.phone].mouth; if (brings) return MOUTHS[brings];
  const middle = time > (here.from + here.to) / 2;
  const next = said.slice(now + 1, now + 4).find(one => VOWELS[one.phone] && one.from - here.to < 0.3), before = said.slice(Math.max(0, now - 3), now).reverse().find(one => VOWELS[one.phone] && here.from - one.to < 0.3);
  const one = middle ? next ?? before : before ?? next; if (!one) return MOUTHS.ax;
  const mouths = VOWELS[one.phone].mouths; return MOUTHS[one === next ? mouths[0] : mouths[mouths.length - 1]];
}
const mixed = (one: Mouth, two: Mouth, part: number) => MOUTHS[one].map((value, n) => value + (MOUTHS[two][n] - value) * part);
