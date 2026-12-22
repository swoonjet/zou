import type { SourceImage, Step, TrailImage } from "./types.ts";
import { keepSteps, measuredImages, type Seen } from "./db.ts";
import { embedPictures, pictureOf, wordsFor } from "./embed.ts";
import { chooseSteps, type Traits } from "./moves.ts";
import { activeSources, cachedSearch, neighboursOf } from "./sources/index.ts";
import { FriendlyError } from "./util.ts";
import { VISUAL_WORDS } from "./words.ts";

const forTrail = (image: SourceImage, s: Seen): TrailImage => ({ ...image, aspect: s.aspect, swatches: s.look.swatches });

export async function measure(image: SourceImage): Promise<Seen> {
  const [seen] = await embedPictures([pictureOf(image)]);
  if (!seen) throw new FriendlyError("That image couldn't be read. Try another one.");
  return seen;
}
export const startWith = async (image: SourceImage) => forTrail(image, await measure(image));

/** Find a few small steps away from an image, leaving out ones already on the trail. */
export async function drift(image: SourceImage, avoid: string[]): Promise<Step[]> {
  const here = await measure(image);

  // Look for more of the same subject, plus something unrelated that might
  // happen to share its colour or shape. The rest comes from the library.
  const own = image.tags?.length ? [image.tags[0]] : [];
  const words = [...own, ...(await wordsFor(here.vector, 2))].slice(0, 2);
  const stray = () => VISUAL_WORDS[Math.floor(Math.random() * VISUAL_WORDS.length)];

  const channels = new Map<string, string>();
  const found = new Map<string, SourceImage>();
  const look = (list: string[]) => activeSources().flatMap((source) =>
    list.map(async (word) => { (await cachedSearch(source, word, 16)).forEach((i) => found.set(i.id, i)); }),
  );
  // One source failing is fine: the library and the others carry on.
  const settle = async (attempts: Promise<void>[]) => {
    for (const r of await Promise.allSettled(attempts)) if (r.status === "rejected") console.error("Drift search failed:", r.reason);
    await embedPictures([...found.values()].map(pictureOf));
  };
  await settle([
    ...look([...words, stray()]),
    neighboursOf(image).then((list) =>
      list.forEach((n) => { found.set(n.image.id, n.image); channels.set(n.image.id, n.channel); }),
    ),
  ]);

  const skip = new Set([...avoid, image.id]);
  const traits = (i: SourceImage, s: Seen): Traits => ({
    id: i.id, vector: s.vector, look: s.look, year: i.year, place: i.place, channel: channels.get(i.id),
  });
  let library: ReturnType<typeof measuredImages> = [];
  const choose = () => {
    library = measuredImages(3000).filter((x) => !skip.has(x.image.id));
    return chooseSteps(traits(image, here), library.map((x) => traits(x.image, x)));
  };
  let picks = choose();
  if (picks.length < 3 || picks.some((p) => p.move === "jump")) {
    await settle(look([stray(), stray()])); // slim pickings, so cast the net once more
    picks = choose();
  }
  const steps = picks.map(({ id, ...labels }) => {
    const x = library.find((l) => l.image.id === id)!;
    return { image: forTrail(x.image, x), ...labels };
  });
  if (!steps.length) throw new FriendlyError("Nothing nearby. Go back a step and try another way.");
  keepSteps(image.id, steps);
  return steps;
}
