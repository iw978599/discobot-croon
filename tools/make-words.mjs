// Makes public/words.txt from the Carnegie Mellon dictionary: a word, a space, and a letter for each of its sounds.
// npm pack cmu-pronouncing-dictionary, unpack it, then: node tools/make-words.mjs <its index.js>
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { dictionary } = await import(pathToFileURL(process.argv[2]).href);
export const LETTERS = 'AA AE AH AO AW AX AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH'.split(' '), letter = phone => String.fromCharCode(48 + LETTERS.indexOf(phone));
const lines = [];
for (const [word, said] of Object.entries(dictionary)) {
  if (!/^[a-z']+$/.test(word) || word.length > 18) continue;
  // An unstressed "uh" is a weaker sound than a stressed one.
  lines.push(`${word} ${said.split(' ').map(phone => letter(phone === 'AH0' ? 'AX' : phone.replace(/\d/, ''))).join('')}`);
}
writeFileSync('public/words.txt', lines.sort().join('\n'));
console.log(lines.length, 'words');
