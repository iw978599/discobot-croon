import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEFAULT_DRUM_FX, DEFAULT_EFFECTS_LOOP, DEFAULT_PARAMS, createDefaultDrumState } from '@app/studio/studioState';
import { localService } from '@app/services/localService';
import { readEmbeddedSamples } from '@app/services/projectSamples';
import { mix } from '../src/mix';
import { projectOf } from '../src/project';
import { FIRST, LONGEST, PEOPLE, checked, inKey, linesOf, packed, partsOf, rewritten, unpacked } from '../src/song';
import { MOUTHS } from '../src/voice/mouths';
import { plan } from '../src/voice/plan';
import { RATE } from '../src/voice/tract';
import { FRAME, SINGER, leadIn, sing, type Film } from '../src/voice/voice';
import { byRule, readDictionary, readWords } from '../src/words/words';
import { answer, rings } from '../tools/ring';

const dictionary = readDictionary(readFileSync('public/words.txt', 'utf8')), said = (text: string) => readWords(text, dictionary).map(one => one.phones.join(' ')).join('.'), song = checked({ words: FIRST, who: 'velvet', tempo: 96, home: 9, minor: true }, dictionary)!;
const loud = (sound: Float32Array, from: number, to: number) => { let sum = 0; const a = Math.max(0, Math.round(from * RATE)), b = Math.min(sound.length, Math.round(to * RATE)); for (let at = a; at < b; at++) sum += sound[at] ** 2; return Math.sqrt(sum / (b - a)); };
// How often it goes round in a second, from how well the sound matches itself a little later.
const pitch = (sound: Float32Array, at: number) => { const start = Math.round(at * RATE); let best = 0, most = -Infinity; for (let lag = 80; lag < 900; lag++) { let sum = 0; for (let n = 0; n < 2000; n++) sum += sound[start + n] * sound[start + n + lag]; if (sum > most * 1.02) { most = sum; best = lag; } } return RATE / best; };

test('a plain pipe as long as a throat rings where physics says: 500, 1500, 2500', () => {
  const found = rings(answer(Array(8).fill(1.6))).map(one => one.hz); [500, 1500, 2500].forEach((hz, n) => assert.ok(Math.abs(found[n] / hz - 1) < 0.06, `${found}`));
});
test('each vowel rings in its own places', () => {
  const places = Object.entries(MOUTHS).map(([name, points]) => [name, rings(answer(points)).map(one => one.hz)] as const), of = (name: string) => places.find(one => one[0] === name)![1];
  assert.ok(of('iy')[1] > 2 * of('uw')[1]); assert.ok(of('aa')[0] > 1.8 * of('iy')[0]); for (const [name, found] of places) assert.ok(found.length >= 2 && found[0] < 900, name);
});
test('words are read, split into syllables, and unknown ones sounded out', () => {
  assert.equal(said("don't you"), 'D OW N T.Y UW'); assert.equal(said('singing'), 'S IH NG.IH NG'); assert.equal(said('strawberry'), 'S T R AO.B EH.R IY'); assert.equal(said('7'), 'S EH.V AX N'); assert.equal(said('ah __'), 'AA..');
  assert.equal(byRule('snorgle').join(' '), 'S N AO R G AX L'); assert.equal(byRule('thrace').join(' '), 'TH R EY S'); assert.deepEqual(readWords('… — !!', dictionary), []); assert.ok(readWords('naïve café', dictionary).length === 4);
});
test('a vowel lands on its note, with its consonants before it', () => {
  const said = plan([{ at: 1, seconds: 0.5, midi: 57, phones: ['S', 'T', 'AA', 'P'] }]), core = said.find(one => one.phone === 'AA')!; assert.ok(Math.abs(core.from - 1) < 0.03); assert.ok(said.filter(one => one.before).every(one => one.to <= core.from + 0.03)); assert.ok(leadIn([{ at: 0, seconds: 0.5, midi: 57, phones: ['S', 'T', 'AA'] }]) > 0.08);
});
test('it sings the note it is given, the same every time', () => {
  const singer = { ...SINGER, vibrato: 0 };
  for (const midi of [45, 57, 64]) { const notes = [{ at: 0, seconds: 0.8, midi, phones: ['AA'] }], one = sing(notes, singer), hz = 440 * 2 ** ((midi - 69) / 12); assert.ok(Math.abs(12 * Math.log2(pitch(one, leadIn(notes) + 0.4) / hz)) < 0.4, `${midi}: ${pitch(one, 0.4)} for ${hz}`); assert.deepEqual(one, sing(notes, singer)); }
});
test('a held vowel goes on over the next note, and the word ends there', () => {
  const said = plan([{ at: 0, seconds: 0.5, midi: 57, phones: ['N', 'AY', 'T'] }, { at: 0.5, seconds: 0.5, midi: 60, phones: [] }]); assert.ok(said.filter(one => one.phone === 'T').every(one => one.from > 0.7)); assert.equal(said.filter(one => one.phone === 'T').length, 1);
});
test('no sound is far too loud or lost, for any singer', () => {
  for (const person of PEOPLE) { const notes = linesOf(song, dictionary)[0].syllables.map((one, n) => ({ at: n * 0.35, seconds: 0.34, midi: person.low + 7, phones: one.phones })), film: Film = { frames: [], tubes: person.length }, sound = sing(notes, { ...SINGER, length: person.length }, 0.3, film), lead = leadIn(notes); assert.ok(sound.every(Number.isFinite)); const levels = notes.map(note => loud(sound, lead + note.at + 0.05, lead + note.at + 0.25)); assert.ok(Math.max(...levels) / Math.min(...levels) < 12, `${person.name} ${levels}`); assert.ok(Math.abs(film.frames.length / (person.length + 2) * FRAME - sound.length / RATE) < 0.05); }
});
test('a song keeps its tune where its words are kept', () => {
  const lines = linesOf(song, dictionary); assert.equal(lines.length, 4); assert.ok(lines.every(line => line.from % 16 === 0 && line.long % 16 === 0)); assert.ok(song.notes.every(note => inKey(note.midi, song.home, song.minor)));
  const words = song.words.split('\n'), next = rewritten(song, [words[0], 'a new line altogether', ...words.slice(1)].join('\n'), dictionary, 3), now = linesOf({ words: [words[0], 'a new line altogether', ...words.slice(1)].join('\n'), notes: next }, dictionary);
  assert.deepEqual(next.slice(0, lines[1].first), song.notes.slice(0, lines[1].first)); assert.deepEqual(next.slice(now[2].first), song.notes.slice(lines[1].first));
});
test('a link holds the whole song, and a bad one holds nothing', () => {
  assert.deepEqual(unpacked(packed(song), dictionary), song); assert.equal(unpacked('nonsense', dictionary), null);
  const odd = checked({ words: 'la la', notes: [{ midi: 9999, long: -4 }, null], tempo: 'fast', singer: { length: 900 }, voices: 40 }, dictionary)!; assert.equal(odd.notes.length, 2); assert.ok(odd.notes.every(note => note.midi <= 84 && note.long >= 1 && note.long <= LONGEST)); assert.equal(odd.singer.length, 47); assert.equal(odd.voices, 3); assert.equal(checked({}, dictionary), null);
});
test('the parts sing together in the key', () => {
  const parts = partsOf({ ...song, voices: 3 }, dictionary); assert.equal(parts.length, 12); parts[0].notes.forEach((note, n) => { const under = parts[4].notes[n].midi, lowest = parts[8].notes[n].midi; assert.ok(note.midi - under >= 2 && note.midi - under <= 5); assert.ok(lowest < under && inKey(lowest, song.home, song.minor)); });
});
test('Discobot takes the song: a clip for each line, its vowels on the beat', async () => {
  localService.setDefaults({ synthParams: DEFAULT_PARAMS, drumState: createDefaultDrumState(), effectsLoop: DEFAULT_EFFECTS_LOOP, drumFx: DEFAULT_DRUM_FX });
  const parts = partsOf(song, dictionary), sung = parts.map(part => ({ sound: sing(part.notes, part.singer), lead: leadIn(part.notes) })), { file, left } = await projectOf(song, dictionary, sung), text = JSON.parse(JSON.stringify(file)), read = localService.readProjectFile(text); assert.ok(read.ok, JSON.stringify(read)); assert.equal(left, 0);
  const { samples, dropped } = await readEmbeddedSamples(text), project = read.project as any; assert.equal(dropped, 0); assert.equal(samples.length, 4); assert.equal(project.scenes.length, 4); assert.equal(project.audioTracks[0].clips.length, 4); assert.equal(project.tempo, 96);
  assert.equal(project.scenes[0].name, 'Line 1'); const { left: l, right: r } = mix(sung.map((one, n) => ({ ...one, from: parts[n].from, voice: 0 }))); let peak = 0; for (const one of l) peak = Math.max(peak, Math.abs(one)); assert.ok(peak > 0.5 && peak < 0.9); assert.equal(l.length, r.length);
});
