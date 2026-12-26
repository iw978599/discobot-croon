import { leadIn, sing, type Film } from './voice/voice';
import type { Part } from './song';
// Away from the page's own thread. A line that has been sung before is not sung again.
const known = new Map<string, { sound: Float32Array; lead: number; film: Film }>();
let newest = 0;
onmessage = async ({ data }: MessageEvent<{ id: number; parts: Part[] }>) => {
  newest = data.id;
  for (let index = 0; index < data.parts.length; index++) {
    const { notes, singer } = data.parts[index], key = JSON.stringify([notes, singer]); let made = known.get(key);
    if (!made) {
      // Room for a newer request to be heard before a long job goes on.
      await new Promise(resolve => setTimeout(resolve)); if (newest !== data.id) return;
      const film: Film = { frames: [], tubes: Math.round(singer.length) }; made = { sound: sing(notes, singer, 0.35, film), lead: leadIn(notes), film };
    } else known.delete(key);
    known.set(key, made); if (known.size > 80) known.delete(known.keys().next().value!);
    postMessage({ id: data.id, index, of: data.parts.length, ...made });
  }
};
