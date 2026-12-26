# Croon

Type words, draw a tune, and a throat sings them: https://iw978599.github.io/discobot-croon/

There are no recordings of anyone in it. A voice is worked out as air going down a pipe of about forty short tubes, from the voice box to the lips, with another pipe through the nose. Moving the tongue changes how wide the tubes are, and that is all that turns a buzz into *ah* or *ee*. The head on the page is drawn from those same widths while it sings.

- Write the words. Each syllable is given a note. `_` holds the last syllable over one more.
- Drag a syllable up or down for its note, or by its right edge for how long it lasts. With the keyboard, the arrow keys do both; hold Shift to leave the key.
- Choose who sings, and change the length of the throat, the effort, the breath and the vibrato. One, two or three can sing, the others in thirds and sixths under the tune.
- Take away a WAV, a link with the whole song in it, or a [Discobot](https://iw978599.github.io/discobot/) project: the singing as clips on an audio track, over a scene for each line holding the tune, chords, a bass and a beat.

Your words stay on your device. The page fetches nothing from anywhere else.

## How the voice was made

`src/voice/tract.ts` is the pipe. The shapes of the vowels in `mouths.ts` were found by `tools/find-mouths.ts`, which changes the widths until the pipe rings where people's mouths do (the averages Peterson and Barney measured in 1952).

Consonants are places where the pipe is squeezed or shut, with air hissing through. How tight, how long and how loud each is was tuned by ear, though not a person's: `tools/tune.ts` has a speech recogniser listen, asks how likely it finds the words that were really sung, and keeps the changes that make them likelier. Sentences it was never tuned on are used to check that it learned something and did not only learn the sentences. No recogniser is used by the page.

Every word is looked up in the Carnegie Mellon Pronouncing Dictionary, so it speaks like a North American; a word that is not there is sounded out by rule.

It sings English only. It is a machine and sounds like one.

## Running it

Node 22 or later, and `git clone --recurse-submodules`, since the Discobot project is made with Discobot's own code.

```
npm ci
npm run dev
npm test
npm run test:browser
```

## Licence

GPL-3.0. The dictionary is Carnegie Mellon University's, under the licence in `public/words-licence.txt`. The typefaces are Bagel Fat One and Figtree, under the SIL Open Font License.
