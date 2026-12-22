import type { Collision, Ingredient, SourceImage } from "./types.ts";
import { saveCollision } from "./db.ts";
import { download, embedPictures, embedTexts, isUploadId, readUpload, similarity } from "./embed.ts";
import { place } from "./place.ts";
import { activeSources, cachedSearch } from "./sources/index.ts";
import { FriendlyError } from "./util.ts";
import { keywords, VISUAL_WORDS } from "./words.ts";

/** Check what the browser sent. Fewer than two ingredients is refused on purpose. */
export function parseIngredients(input: unknown): Ingredient[] {
  if (!Array.isArray(input) || input.length < 2 || input.length > 3) throw new FriendlyError("A collision takes two things.");
  return input.map((x) => {
    if (x?.kind === "text" && typeof x.text === "string" && x.text.trim()) {
      return { kind: "text", text: x.text.trim().replace(/\s+/g, " ").slice(0, 200) };
    }
    if (x?.kind === "image" && isUploadId(x.uploadId)) {
      return { kind: "image", uploadId: x.uploadId, label: String(x.label || "Image").slice(0, 80) };
    }
    throw new FriendlyError("A collision takes two things.");
  });
}

type Prepared = { vector: Float32Array; queries: string[] };

async function prepare(i: Ingredient): Promise<Prepared> {
  if (i.kind === "text") {
    const [vector] = await embedTexts([`a picture of ${i.text}`]);
    return { vector, queries: [...new Set([i.text, ...keywords(i.text)])] };
  }
  const [picture] = await embedPictures([{ key: `upload:${i.uploadId}`, read: () => readUpload(i.uploadId) }]);
  if (!picture) throw new FriendlyError("That image couldn't be read. Try another one.");
  // Sources only understand words, so describe the picture in a few.
  const words = await embedTexts(VISUAL_WORDS.map((w) => `a picture of ${w}`));
  const best = words
    .map((v, n) => ({ word: VISUAL_WORDS[n], score: similarity(v, picture.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return { vector: picture.vector, queries: best.map((b) => b.word) };
}

const PER_QUERY = 24;
const ENOUGH = 30; // images per ingredient before we stop asking

export async function collide(ingredients: Ingredient[], say: (stage: string) => void): Promise<Collision> {
  const sources = activeSources();
  say("Reading the ingredients");
  const prepared: Prepared[] = [];
  for (const i of ingredients) prepared.push(await prepare(i));

  say(`Looking through ${sources.map((s) => s.name).join(" and ")}`);
  const pool = new Map<string, SourceImage>();
  let failure: unknown;
  await Promise.all(
    sources.map(async (source) => {
      const ask = async (query: string) => {
        const found = await cachedSearch(source, query, PER_QUERY);
        found.forEach((img) => pool.set(img.id, img));
        return found.length;
      };
      try {
        await ask(prepared.map((p) => p.queries[0]).join(" ")); // all together
        await Promise.all(
          prepared.map(async (p) => {
            let count = 0;
            for (const q of p.queries) if (count < ENOUGH) count += await ask(q);
          }),
        );
      } catch (e) {
        console.error(`${source.name} search failed:`, e);
        failure = e;
      }
    }),
  );
  if (!pool.size && failure) {
    throw failure instanceof FriendlyError ? failure : new FriendlyError("The image source didn't answer. Try again in a moment.");
  }

  const candidates = [...pool.values()];
  say(`Placing ${candidates.length} images`);
  const pictures = await embedPictures(candidates.map((c) => ({ key: c.thumb, read: () => download(c.thumb) })));

  // Leave out unreadable images and near-identical copies.
  const usable: { image: SourceImage; vector: Float32Array; aspect: number }[] = [];
  candidates.forEach((image, i) => {
    const p = pictures[i];
    if (p && !usable.some((u) => similarity(u.vector, p.vector) > 0.975)) usable.push({ image, ...p });
  });
  if (usable.length < 6) {
    throw new FriendlyError("Not enough images between these two. Try plainer or broader words.");
  }

  const placed = place(usable.map((u) => prepared.map((p) => similarity(u.vector, p.vector))));
  return saveCollision(
    ingredients,
    placed.map(({ index, t, strength, third }) => ({
      ...usable[index].image, aspect: usable[index].aspect, t, strength, third,
    })),
  );
}
