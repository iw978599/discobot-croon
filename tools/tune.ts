// Tunes the consonants by ear: a speech recogniser's. It is given the words that were sung and says how likely it finds them;
// small changes that make them likelier are kept. Other sentences, never tuned on, say whether anything was really learned.
//   npx tsx tools/tune.ts <minutes> <python> <judge.py> <model folder> <work folder> [seed]
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { dice } from '../src/voice/dice';
import { CONSONANTS, HABITS, type Consonant } from '../src/voice/phones';
import { SINGER, sing } from '../src/voice/voice';
import { readDictionary, readWords } from '../src/words/words';
import { wav } from './say';

export const LEARN = ['hello how are you today', 'the rain is falling on my window', 'give me a little more time', 'she sells sea shells by the shore', 'dancing all night under the moon', 'take me home before the sun comes up', 'five big dogs jumped over the fence', 'what do you want to do with your life', 'my father bought a yellow boat', 'the children are playing in the garden', 'please pass the salt and pepper', 'we should visit the zoo this week', 'nobody knows the trouble with machines', 'thank you for thinking of us', 'put the book back on the shelf', 'every river runs to the sea', 'the judge gave him a choice', 'keep your voice down in church', 'they were very happy together', 'cold water is good for you', 'the ship sailed away at dawn', 'can you hear the music playing', 'a quick brown fox jumps over a lazy dog', 'half of these things are broken'];
export const HELD = ['the clouds are moving across the sky', 'i will never let you go', 'bring your coat because it is cold', 'the train was late again this morning', 'there is a light in the kitchen', 'she wrote a letter to her brother', 'the baby is sleeping upstairs', 'we walked for miles along the beach', 'my heart is beating like a drum', 'close the door when you leave', 'the teacher asked a simple question', 'birds fly south in the winter'];
const dictionary = readDictionary(readFileSync('public/words.txt', 'utf8'));
export function record(folder: string, lines: string[]): void {
  rmSync(folder, { recursive: true, force: true }); mkdirSync(folder, { recursive: true }); const tune = [0, 2, 3, 2, 0, -2, 0, 3, 2, 0];
  lines.forEach((words, index) => { const low = index % 2 === 0, notes = readWords(words, dictionary).map((one, n) => ({ at: n * 0.3, seconds: 0.3, midi: (low ? 46 : 57) + tune[n % tune.length], phones: one.phones })); writeFileSync(`${folder}/${words}.wav`, wav(sing(notes, { ...SINGER, length: low ? 44 : 38 }))); });
}
export async function judge(python: string, script: string, models: string) {
  const child = spawn(python, ['-I', script, models], { stdio: ['pipe', 'pipe', 'inherit'] }), lines = createInterface({ input: child.stdout })[Symbol.asyncIterator](); await lines.next();
  return { ask: async (folder: string) => { child.stdin.write(`${folder}\n`); return JSON.parse((await lines.next()).value) as { all: number; each: Record<string, number> }; }, end: () => child.stdin.end() };
}
if (process.argv[1]?.endsWith('tune.ts')) {
  const [minutes, python, script, models, work, seed = '1'] = process.argv.slice(2), chance = dice(Number(seed)), ear = await judge(python, script, models), began = Date.now(), least: Record<string, number> = { gap: 0.1, at: 0.45, over: 0.02 }, most: Record<string, number> = { at: 0.99, voice: 1, over: 0.15, seconds: 0.16, breath: 0.09, tone: 9000, gap: 1.2 };
  const kept = () => JSON.stringify({ CONSONANTS, HABITS }), put = (text: string) => { const was = JSON.parse(text); for (const name of Object.keys(CONSONANTS)) Object.assign(CONSONANTS[name], was.CONSONANTS[name]); Object.assign(HABITS, was.HABITS); };
  const score = async (lines: string[]) => { record(`${work}/now`, lines); return (await ear.ask(`${work}/now`)).all; };
  let best = await score(LEARN), good = kept(), tried = 0; console.log('to begin with', best.toFixed(4), 'held back', (await score(HELD)).toFixed(4));
  const spots: Array<[Record<string, any>, string]> = [...Object.entries(CONSONANTS).flatMap(([name, shape]) => (Object.keys(shape) as Array<keyof Consonant>).filter(key => typeof shape[key] === 'number' && shape[key] !== 0 && name !== 'HH').map((key): [Record<string, any>, string] => [shape, key])), ...Object.keys(HABITS).map((key): [Record<string, any>, string] => [HABITS, key])];
  while (Date.now() - began < Number(minutes) * 60000) {
    for (let n = 0; n < 5; n++) { const [where, key] = spots[Math.floor(chance() * spots.length)], was = where[key], by = key === 'at' ? was + (chance() - 0.5) * 0.06 : was * Math.exp((chance() - 0.5) * 0.9); where[key] = Math.round(Math.max(least[key] ?? 0.003, Math.min(most[key] ?? 4, by)) * 10000) / 10000; if (key === 'tone') where[key] = Math.round(Math.min(9000, by)); }
    const now = await score(LEARN); tried++;
    if (now > best) { best = now; good = kept(); console.log(tried, best.toFixed(4)); writeFileSync(`${work}/best.json`, good); } else put(good);
  }
  put(good); console.log('after', tried, best.toFixed(4), 'held back', (await score(HELD)).toFixed(4)); ear.end();
}
