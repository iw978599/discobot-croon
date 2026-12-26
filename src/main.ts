import '@fontsource/bagel-fat-one';
import '@fontsource-variable/figtree';
import './style.css';
import { download, fileName, h } from './dom';
import { Engine, type Stereo } from './engine';
import { drawFace, type Pose } from './face';
import { BEFORE, mix, type Sung } from './mix';
import { projectOf } from './project';
import { FIRST, LONGEST, MOST, PEOPLE, checked, inKey, linesOf, nearest, newTune, packed, partsOf, rewritten, scaleOf, tuneFor, unpacked, type Line, type Part, type Song } from './song';
import { dice } from './voice/dice';
import { FRAME, sing, type Film } from './voice/voice';
import { readDictionary, type Dictionary, type Syllable } from './words/words';
import { wavOf } from './wav';

const KEY = 'discobot_croon_v1', KEYS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], HIGHEST = 84, LOWEST = 24;
const engine = new Engine(), chance = () => Math.floor(Math.random() * 1e9);
let dictionary: Dictionary = new Map(), song: Song, lines: Line[] = [], parts: Part[] = [], made: Array<{ sound: Float32Array; lead: number; film: Film } | undefined> = [], mixed: Stereo | null = null, asked = 0, wanted = false;
const past: string[] = [];
const say = (words: string) => { note.textContent = words; };
const remember = () => { const now = JSON.stringify(song); if (past.at(-1) !== now) past.push(now); if (past.length > 80) past.shift(); };
let storing = 0; const store = () => { clearTimeout(storing); storing = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(song)); } catch { /* not kept */ } }, 300); };

// ---- singing, off the page's thread
const worker = new Worker(new URL('./singer.ts', import.meta.url), { type: 'module' });
worker.onmessage = ({ data }: MessageEvent<{ id: number; index: number; of: number; sound: Float32Array; lead: number; film: Film }>) => {
  if (data.id !== asked) return; made[data.index] = data; const count = made.filter(Boolean).length; play.style.setProperty('--done', String(count / data.of));
  if (count < data.of) return;
  const all: Sung[] = parts.map((part, index) => ({ sound: made[index]!.sound, lead: made[index]!.lead, from: part.from, voice: Math.floor(index / lines.length) })); mixed = mix(all); document.documentElement.dataset.sung = String(asked);
  if (engine.playing) engine.play(mixed); else if (wanted) start(); wanted = false; shown();
};
let waiting = 0;
function changed(soon = 140) { store(); lines = linesOf(song, dictionary); draw(); clearTimeout(waiting); waiting = window.setTimeout(() => { parts = partsOf(song, dictionary); made = Array(parts.length).fill(undefined); mixed = null; asked++; if (parts.length) worker.postMessage({ id: asked, parts }); shown(); }, soon); }
const act = (change: () => void) => { remember(); change(); changed(); };

function start(from = 0) { if (!mixed) { wanted = true; return; } engine.play(mixed, from); shown(); requestAnimationFrame(run); }
const toggle = () => { engine.wake(); if (engine.playing) engine.stop(); else start(); shown(); };
const shown = () => { play.textContent = engine.playing ? 'Stop' : 'Sing It'; play.setAttribute('aria-pressed', String(engine.playing)); play.disabled = !lines.length; play.classList.toggle('busy', !mixed && lines.length > 0); undo.disabled = !past.length; };
engine.onEnd = () => { shown(); };

// ---- the face
const face = h('canvas', { class: 'face', role: 'img', 'aria-label': 'The inside of the singer’s mouth, moving as it sings' }), REST = Array.from({ length: 44 }, (_, n) => [0.8, 1.4, 1.5, 1.6, 1.7, 1.7, 1.4, 0.8, 0.06][Math.min(8, Math.round(n / 43 * 8))]);
let trial: { film: Film; from: number } | null = null, lit: Element | null = null;
function poseNow(): Pose {
  let film: Film | undefined, at = 0;
  if (engine.playing && parts.length) { const now = engine.place - BEFORE; for (let index = 0; index < lines.length; index++) { const one = made[index]; if (one && now >= parts[index].from - one.lead && now < parts[index].from - one.lead + one.sound.length / 44100) { film = one.film; at = now - parts[index].from + one.lead; } } }
  else if (trial) { film = trial.film; at = (performance.now() - trial.from) / 1000; if (at > film.frames.length / (film.tubes + 2) * FRAME) { trial = null; film = undefined; } }
  if (!film) return { wide: REST, from: 0, tubes: 44, nose: 0.4, loud: 0 };
  const each = film.tubes + 2, frame = Math.max(0, Math.min(film.frames.length / each - 1, Math.floor(at / FRAME))) * each; return { wide: film.frames, from: frame, tubes: film.tubes, nose: film.frames[frame + film.tubes], loud: film.frames[frame + film.tubes + 1] };
}
function run() {
  drawFace(face, poseNow());
  const beat = 15 / song.tempo, now = (engine.place - BEFORE) / beat; let here: Element | null = null;
  if (engine.playing) for (const line of lines) { let at = line.from; if (now < at || now >= at + line.long) continue; for (let n = 0; n < line.syllables.length; n++) { const { long } = song.notes[line.first + n]; if (now >= at && now < at + long) here = sheet.querySelector(`[data-note="${line.first + n}"]`); at += long; } }
  if (here !== lit) { lit?.classList.remove('now'); here?.classList.add('now'); lit = here; }
  if (engine.playing || trial) requestAnimationFrame(run);
}
function tryNote(index: number) {
  if (engine.playing) return; const line = lines.find(one => index >= one.first && index < one.first + one.syllables.length)!, one = line.syllables[index - line.first], { midi, long } = song.notes[index], film: Film = { frames: [], tubes: Math.round(song.singer.length) };
  const phones = one.phones.length ? one.phones : ['AH']; engine.hear(sing([{ at: 0, seconds: Math.max(0.25, Math.min(0.8, long * 15 / song.tempo)), midi, phones }], song.singer, 0.1, film)); const was = trial; trial = { film, from: performance.now() }; if (!was) requestAnimationFrame(run);
}

// ---- the tune, a line of words to a row
const sheet = h('div', { class: 'sheet', role: 'group', 'aria-label': 'The tune' });
// A word's spelling shared out among its syllables, near enough to read.
function spellings(syllables: Syllable[]): string[] {
  const out: string[] = []; for (let n = 0; n < syllables.length;) { let end = n + 1; while (end < syllables.length && !syllables[end].first && syllables[end].word !== '_') end++; const { word } = syllables[n], count = end - n;
    if (word === '_') { out.push('~'); n++; continue; } if (count === 1) { out.push(word); n = end; continue; }
    const cuts = [0]; for (let part = 1; part < count; part++) { let at = Math.max(cuts[part - 1] + 1, Math.round(word.length * part / count)); if (/[aeiouy]/i.test(word[at] ?? '') && !/[aeiouy]/i.test(word[at - 1] ?? 'a') && at - 1 > cuts[part - 1]) at--; cuts.push(at); }
    cuts.forEach((at, part) => out.push(word.slice(at, cuts[part + 1] ?? word.length) + (part < count - 1 ? '-' : ''))); n = end; } return out;
}
let low = 40, high = 60; const ROWS = () => high - low + 1;
function draw() {
  const heights = song.notes.map(one => one.midi); if (!holding) { low = Math.min(...heights, 200) - 2; high = Math.max(...heights, 0) + 2; if (!heights.length) { low = 40; high = 52; } while (high - low < 13) { high++; if (high - low < 13) low--; } }
  if (sheet.children.length !== lines.length) sheet.replaceChildren(...lines.map((_, row) => h('div', { class: 'row' }, h('div', { class: 'notes' }), h('button', { class: 'again', 'aria-label': `Another tune for line ${row + 1}`, title: 'Another tune for this line', onClick: () => retune(row) }, 'New'))));
  const longest = Math.max(16, ...lines.map(line => line.long));
  lines.forEach((line, row) => {
    const area = sheet.children[row].firstElementChild as HTMLElement, words = spellings(line.syllables); area.style.width = `${line.long / longest * 100}%`; area.style.setProperty('--beats', String(line.long / 4)); area.style.setProperty('--rows', String(ROWS()));
    if (area.children.length !== line.syllables.length || Number((area.firstElementChild as HTMLElement | null)?.dataset.note) !== line.first) area.replaceChildren(...line.syllables.map((_, n) => h('button', { 'data-note': line.first + n }, h('span'), h('i'))));
    let at = 0; line.syllables.forEach((_, n) => { const { midi, long } = song.notes[line.first + n], button = area.children[n] as HTMLElement, off = !inKey(midi, song.home, song.minor); button.style.left = `${at / line.long * 100}%`; button.style.width = `${long / line.long * 100}%`; button.style.top = `${(high - midi) / ROWS() * 100}%`; button.style.height = `${100 / ROWS()}%`; button.firstElementChild!.textContent = words[n]; button.classList.toggle('off', off); button.setAttribute('aria-label', `${words[n].replace(/-$/, '')}, ${KEYS[midi % 12]} ${Math.floor(midi / 12) - 1}, ${long} sixteenth${long === 1 ? '' : 's'}`); at += long; });
  });
  controls();
}
let holding = false;
sheet.addEventListener('pointerdown', event => {
  const button = (event.target as HTMLElement).closest<HTMLElement>('[data-note]'); if (!button || event.button) return; event.preventDefault(); button.focus({ preventScroll: true });
  const index = Number(button.dataset.note), was = { ...song.notes[index] }, box = button.getBoundingClientRect(), area = button.parentElement!.getBoundingClientRect(), line = lines.find(one => index >= one.first && index < one.first + one.syllables.length)!, edge = event.clientX > box.right - Math.min(14, box.width * 0.35), tall = area.height / ROWS(), wide = area.width / line.long, x = event.clientX, y = event.clientY; let moved = false; holding = true; tryNote(index);
  const move = (now: PointerEvent) => {
    const next = { ...was }; if (edge) next.long = Math.max(1, Math.min(LONGEST, was.long + Math.round((now.clientX - x) / wide))); else { const to = Math.max(LOWEST, Math.min(HIGHEST, was.midi - Math.round((now.clientY - y) / tall))); next.midi = to === was.midi ? to : now.shiftKey ? to : nearest(to, song.home, song.minor); }
    const have = song.notes[index]; if (next.midi === have.midi && next.long === have.long) return; if (!moved) { remember(); moved = true; } const higher = next.midi !== have.midi; song.notes[index] = next; changed(); if (higher) tryNote(index);
  };
  const done = () => { holding = false; removeEventListener('pointermove', move); removeEventListener('pointerup', done); removeEventListener('pointercancel', done); draw(); };
  addEventListener('pointermove', move); addEventListener('pointerup', done); addEventListener('pointercancel', done);
});
sheet.addEventListener('keydown', event => {
  const index = Number((event.target as HTMLElement).dataset.note); if (Number.isNaN(index)) return; const { midi, long } = song.notes[index], up = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0, on = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0; if (!up && !on) return; event.preventDefault();
  let to = midi; if (up) { do to += up; while (!event.shiftKey && !inKey(to, song.home, song.minor)); if (to < LOWEST || to > HIGHEST) return; } act(() => { song.notes[index] = { midi: to, long: Math.max(1, Math.min(LONGEST, long + on)) }; }); if (up) tryNote(index);
});
const lowOf = () => PEOPLE.find(one => one.id === song.who)!.low + 3;
const retune = (row: number) => act(() => { const line = lines[row]; song.notes.splice(line.first, line.syllables.length, ...tuneFor(line.syllables, song, lowOf(), row, dice(chance()))); });

// ---- words and settings
const words = h('textarea', { id: 'words', rows: 5, spellcheck: false, maxlength: 3000, onInput: () => { if (!typing) { remember(); typing = true; } const was = { ...song }; song = { ...song, words: words.value, notes: rewritten(was, words.value, dictionary, 77) }; changed(350); say(song.notes.length >= MOST ? 'That is as many words as it can hold in one breath of a song.' : ''); }, onChange: () => { typing = false; } }); let typing = false;
const play = h('button', { class: 'play', onClick: toggle }, 'Sing It'), undo = h('button', { onClick: () => { const was = past.pop(); if (!was) return; song = JSON.parse(was); words.value = song.words; changed(); } }, 'Undo');
type Slide = { row: HTMLElement; show: (value: number) => void };
function slide(name: string, min: number, max: number, step: number, tell: (value: number) => string, set: (value: number) => void): Slide {
  let held = false; const id = name.toLowerCase().replace(/\W+/g, '-'), out = h('output', { for: id }), input = h('input', { id, type: 'range', min, max, step, onInput: () => { if (!held) { remember(); held = true; } const value = Number(input.value); out.textContent = tell(value); set(value); changed(); }, onChange: () => { held = false; } });
  return { row: h('div', { class: 'slide' }, h('label', { for: id }, name), input, out), show: value => { input.value = String(value); out.textContent = tell(value); } };
}
const percent = (value: number) => `${Math.round(value * 100)}%`;
const slides = { tempo: slide('Tempo', 40, 200, 1, String, value => { song.tempo = value; }), length: slide('Throat', 32, 47, 1, value => `${(value * 0.397).toFixed(1)} cm`, value => { song.singer.length = value; }), effort: slide('Effort', 0, 1, 0.05, percent, value => { song.singer.effort = value; }), breath: slide('Breath', 0, 1, 0.05, percent, value => { song.singer.breath = value; }), vibrato: slide('Vibrato', 0, 1, 0.05, percent, value => { song.singer.vibrato = value; }), glide: slide('Slide', 0.005, 0.3, 0.005, value => `${Math.round(value * 1000)} ms`, value => { song.singer.glide = value; }) };
const people = h('div', { class: 'choice', role: 'group', 'aria-label': 'Who sings' }, ...PEOPLE.map(person => h('button', { 'data-who': person.id, onClick: () => act(() => { song.who = person.id; const { length, effort, breath, vibrato } = person; song.singer = { length, effort, breath, vibrato, glide: song.singer.glide }; const middle = song.notes.reduce((sum, one) => sum + one.midi, 0) / (song.notes.length || 1); let by = 0; while (middle + by < person.low + 3) by += 12; while (middle + by > person.low + 16) by -= 12; song.notes = song.notes.map(one => ({ ...one, midi: one.midi + by })); }) }, person.name)));
const voices = h('div', { class: 'choice', role: 'group', 'aria-label': 'How many sing' }, ...['Alone', 'In Two', 'In Three'].map((name, n) => h('button', { 'data-voices': n + 1, onClick: () => act(() => { song.voices = n + 1; }) }, name)));
const home = h('select', { 'aria-label': 'Key', onChange: () => rekey(Number(home.value), song.minor) }, ...KEYS.map((name, n) => h('option', { value: n }, name))), scale = h('select', { 'aria-label': 'Major or minor', onChange: () => rekey(song.home, scale.value === 'minor') }, h('option', { value: 'major' }, 'major'), h('option', { value: 'minor' }, 'minor'));
// A new key carries the tune with it, step for step.
function rekey(to: number, minor: boolean) { act(() => { const by = ((to - song.home + 18) % 12) - 6, from = scaleOf(song.minor), into = scaleOf(minor); song.notes = song.notes.map(one => { const place = ((one.midi - song.home) % 12 + 12) % 12, step = from.indexOf(place); return { ...one, midi: one.midi + by + (step >= 0 ? into[step] - from[step] : 0) }; }); song.home = to; song.minor = minor; }); }
function controls() { for (const [name, one] of Object.entries(slides)) one.show(name === 'tempo' ? song.tempo : song.singer[name as 'length']); for (const button of people.children) button.setAttribute('aria-pressed', String((button as HTMLElement).dataset.who === song.who)); for (const button of voices.children) button.setAttribute('aria-pressed', String(Number((button as HTMLElement).dataset.voices) === song.voices)); home.value = String(song.home); scale.value = song.minor ? 'minor' : 'major'; undo.disabled = !past.length; }

// ---- taking it away
const title = () => fileName(song.words.trim().split('\n')[0] ?? ''), ready = () => { if (mixed) return true; say(lines.length ? 'Still singing it through. Try again in a moment.' : 'Write some words first.'); return false; };
const saveWav = () => { if (ready()) download(new Blob([wavOf([mixed!.left, mixed!.right], 44100)], { type: 'audio/wav' }), `${title()}.wav`); };
const saveProject = async () => {
  if (!ready()) return; const count = lines.length, sung = lines.map((_, index) => { const all = parts.flatMap((_, n) => (n % count === index ? [made[n]!] : [])), lead = Math.max(...all.map(one => one.lead)), sound = new Float32Array(Math.max(...all.map(one => one.sound.length + Math.ceil((lead - one.lead) * 44100)))); all.forEach((one, voice) => { const at = Math.round((lead - one.lead) * 44100); for (let n = 0; n < one.sound.length; n++) sound[at + n] += one.sound[n] * (voice ? 0.62 : 1); }); return { sound, lead }; });
  const { file, left } = await projectOf(song, dictionary, sung); download(new Blob([JSON.stringify(file)], { type: 'application/json' }), `${title()}.json`); say(`In Discobot, choose Import Project in the Project menu, open this file, and play it in Song mode. ${left ? `The last ${left} lines are too much for one file and are left out.` : 'The singing is on an audio track, over a scene for each line.'}`);
};
const share = async () => { const link = `${location.origin}${location.pathname}#c=${packed(song)}`; try { await navigator.clipboard.writeText(link); say('The link is copied. The whole song is in it.'); } catch { location.hash = `c=${packed(song)}`; say('The link is in the address bar. The whole song is in it.'); } };

const note = h('p', { class: 'note', role: 'status' });
document.getElementById('app')!.append(
  h('header', {}, h('h1', {}, 'Croon'), h('p', {}, 'Type words, draw a tune, and a throat sings them. There are no recordings in it: only air going down a pipe that changes shape.')),
  h('main', {},
    h('div', { class: 'stage' }, face, h('div', { class: 'bar' }, play, undo)),
    h('div', { class: 'desk' }, h('label', { for: 'words', class: 'words-label' }, 'Words'), words, h('div', { class: 'tools' }, h('button', { onClick: () => act(() => { song.notes = newTune(song, dictionary, chance()); }) }, 'New Tune'), h('label', { class: 'key' }, 'Key', home), scale), people, voices, h('div', { class: 'slides' }, ...Object.values(slides).map(one => one.row))),
    sheet, h('p', { class: 'hint' }, 'Drag a word up or down to change its note, or by its right edge to hold it longer. In the words, _ holds the last syllable over one more note.')),
  note, h('div', { class: 'out' }, h('button', { onClick: saveWav }, 'Save the Singing'), h('button', { onClick: () => void saveProject() }, 'Save as a Discobot Project'), h('button', { onClick: () => void share() }, 'Copy a Link')),
  h('footer', {}, 'Your words stay on this device. One of the things around ', h('a', { href: 'https://iw978599.github.io/discobot/' }, 'Discobot'), '. ', h('a', { href: 'https://github.com/iw978599/discobot-croon' }, 'Source')));
addEventListener('keydown', event => { const inside = event.target as HTMLElement; if (/^(TEXTAREA|INPUT|SELECT)$/.test(inside.tagName)) return; if (event.key === ' ' && inside.tagName !== 'BUTTON' && inside.tagName !== 'A') { event.preventDefault(); toggle(); } if (event.key === 'z' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); undo.click(); } });
addEventListener('resize', () => drawFace(face, poseNow()));

const begin = async () => {
  const answer = await fetch(`${import.meta.env.BASE_URL}words.txt`); if (!answer.ok) throw new Error(); dictionary = readDictionary(await answer.text());
  let was: unknown = null; try { was = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* begin afresh */ }
  const linked = /^#c=([\w-]+)$/.exec(location.hash), given = linked ? unpacked(linked[1], dictionary) : null; if (linked) history.replaceState(null, '', location.pathname);
  song = given ?? checked(was, dictionary) ?? checked({ words: FIRST, who: 'velvet', tempo: 96, home: 9, minor: true, voices: 1 }, dictionary)!; words.value = song.words; changed(0); drawFace(face, poseNow()); if (linked && !given) say('That link could not be read, so this is your own last song.');
};
void begin().catch(() => say('The dictionary could not be fetched. Reload the page to try again.')).finally(() => { document.documentElement.dataset.ready = 'true'; });
