import { DEFAULT_DRUM_FX, DEFAULT_EFFECTS_LOOP, DEFAULT_PARAMS, createDefaultDrumState } from '@app/studio/studioState';
import { buildSampleSong, type Placed, type SampleSong } from '@app/services/sampleSong';
import { createBuiltInPresets } from '@app/services/builtInPresets';
import { toBase64 } from '@app/services/projectSamples';
import { linesOf, scaleOf, type Line, type Song } from './song';
import type { Dictionary } from './words/words';
import { RATE } from './voice/tract';
import { wavOf } from './wav';

// The song as a Discobot project: the singing as clips on an audio track, one for each line, over a scene for each line which
// holds its tune as notes and a plain accompaniment to change or throw away.

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], nameOf = (midi: number) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
export const barsFor = (line: Line) => [1, 2, 4, 8].find(bars => bars * 16 >= line.long) ?? 8;
// Which of the scale's plain chords goes best with a bar of the tune; the first bar and the last lean towards home.
export function chordFor(notes: Array<{ midi: number; long: number }>, song: Pick<Song, 'home' | 'minor'>, end: boolean): number[] {
  const scale = scaleOf(song.minor); let best = 0, most = -1;
  for (const degree of [0, 3, 4, 5]) { const tones = [0, 2, 4].map(step => (scale[(degree + step) % 7] + song.home) % 12), fits = notes.reduce((sum, { midi, long }) => sum + (tones.includes(midi % 12) ? long : 0), 0) + (degree === 0 ? (end ? 4 : 1) : 0); if (fits > most) { most = fits; best = degree; } }
  return [0, 2, 4].map(step => scale[(best + step) % 7] + 12 * Math.floor((best + step) / 7) + song.home);
}
export function toSampleSong(song: Song, dictionary: Dictionary): SampleSong {
  const lines = linesOf(song, dictionary);
  return {
    id: 'croon', name: (song.words.trim().split('\n')[0] ?? '').slice(0, 50) || 'Croon', genre: '', hint: '', tempo: song.tempo, kit: 'recorded', drumVolume: 0.5, level: 0.8,
    lanes: [{ preset: 'builtin-keys-suitcase', name: 'Chords', sound: { fxSends: { reverb: 0.3, delay: 0, drive: 0, phaser: 0, chorus: 0 } } }, { preset: 'builtin-bass-pluck', name: 'Bass', sound: {} }, { preset: 'builtin-pluck-marimba', name: 'Tune', sound: {} }],
    effects: { reverb: { enabled: true, decay: 1.8, mix: 0.35 } },
    scenes: lines.map((line, index) => {
      const bars = barsFor(line), tune: Placed[][] = Array.from({ length: bars }, () => []), under: Array<Array<{ midi: number; long: number }>> = Array.from({ length: bars }, () => []); let at = 0;
      line.syllables.forEach((_, n) => { const note = song.notes[line.first + n], bar = Math.floor(at / 16), left = Math.min(note.long, bars * 16 - at); if (left > 0) tune[bar].push([at % 16, nameOf(note.midi), left, 0.8]); for (let step = at; step < at + left; step++) { const last = under[Math.floor(step / 16)]; last.push({ midi: note.midi, long: 1 }); } at += note.long; });
      const chords = under.map((notes, bar) => chordFor(notes, song, index === lines.length - 1 && bar === bars - 1));
      return { id: `line-${index + 1}`, name: `Line ${index + 1}`, color: ['pink', 'teal', 'blue', 'violet'][index % 4], bars, mutes: { lanes: [3], drums: [] },
        lanes: { 1: chords.map((chord): Placed[] => [[0, chord.map(tone => nameOf(48 + (tone % 12) + (tone % 12 < 5 ? 12 : 0))), 14, 0.55]]), 2: chords.map(([root]): Placed[] => [[0, nameOf(36 + root % 12), 6, 0.8], [8, nameOf(36 + root % 12), 4, 0.65]]), 3: tune },
        drums: chords.map(() => ({ kick: [[0, 0.8], [8, 0.6]], snare: [[4, 0.5], [12, 0.55]], closedHH: [0, 2, 4, 6, 8, 10, 12, 14].map((step): [number, number] => [step, step % 4 ? 0.3 : 0.45]) })) };
    }),
    order: lines.map((_, index): [string, number] => [`line-${index + 1}`, 1]),
  } as SampleSong;
}
const blank = () => { const pattern = { id: 'blank', name: 'Blank', steps: Array.from({ length: 16 }, () => ({ active: false, velocity: 0.7 })), bars: 1 }; return { format: 'discobot-project', formatVersion: 1, project: { version: 1, revision: 0, savedPatterns: [], name: 'Blank', tempo: 120, drumState: createDefaultDrumState(), effectsLoop: DEFAULT_EFFECTS_LOOP, drumFx: DEFAULT_DRUM_FX, synths: [{ synthId: 1, pattern, patterns: [pattern], synthParams: DEFAULT_PARAMS, synthModelId: 'generic', synthModelParams: {} }], scenes: [], song: { entries: [], loop: false } } }; };

// `sung` is each line by itself, all its voices together, and how long before the line's own beginning its first consonant starts.
export async function projectOf(song: Song, dictionary: Dictionary, sung: Array<{ sound: Float32Array; lead: number }>): Promise<{ file: any; left: number }> {
  const file: any = buildSampleSong(blank(), createBuiltInPresets(), toSampleSong(song, dictionary)); if (!file) throw new Error('The song could not be made into a project.');
  const lines = linesOf(song, dictionary), clips: unknown[] = [], samples: unknown[] = []; let tick = 0, room = 11.5e6, left = 0, loudest = 0; for (const { sound } of sung) for (const value of sound) loudest = Math.max(loudest, Math.abs(value));
  for (const [index, line] of lines.entries()) {
    const { sound, lead } = sung[index], begins = Math.max(0, tick - Math.ceil(lead * song.tempo / 60 * 8)), ahead = (tick - begins) * 60 / song.tempo / 8, skip = Math.max(0, lead - ahead);
    // Discobot places clips on ticks, so a little silence before the first consonant brings the vowel onto its beat.
    const quiet = Math.round((ahead - lead + skip) * RATE), whole = new Float32Array(quiet + sound.length); for (let at = 0; at < sound.length; at++) whole[quiet + at] = sound[at] * 0.9 / (loudest || 1);
    const size = 44 + whole.length * 2; tick += barsFor(line) * 32; if (size > room || samples.length >= 30) { left++; continue; } room -= size;
    const id = crypto.randomUUID(), name = `Line ${index + 1}`; samples.push({ id, name: `${name}.wav`, type: 'audio/wav', data: await toBase64(new Uint8Array(monoWav(whole))) }); clips.push({ id: crypto.randomUUID(), sampleId: id, at: begins, length: whole.length / RATE - skip, ...(skip > 0 ? { offset: skip } : {}), name });
  }
  file.project.audioTracks = [{ id: crypto.randomUUID(), name: 'Singer', volume: 0.95, sends: { reverb: 0.25 }, clips }]; file.samples = samples; return { file, left };
}
function monoWav(sound: Float32Array): ArrayBuffer { const both = new DataView(wavOf([sound, sound], RATE, false, true)), out = new DataView(new ArrayBuffer(44 + sound.length * 2)); for (let at = 0; at < 44; at++) out.setUint8(at, both.getUint8(at)); out.setUint32(4, 36 + sound.length * 2, true); out.setUint16(22, 1, true); out.setUint32(28, RATE * 2, true); out.setUint16(32, 2, true); out.setUint32(40, sound.length * 2, true); for (let at = 0; at < sound.length; at++) out.setInt16(44 + at * 2, both.getInt16(44 + at * 4, true), true); return out.buffer as ArrayBuffer; }
