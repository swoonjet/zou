import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import sharp from "sharp";
import { DATA_DIR, readEmbedding, readLook, writeEmbedding, writeLook, type Seen } from "./db.ts";
import { lookOf } from "./look.ts";
import type { SourceImage } from "./types.ts";
import { FriendlyError, mapLimit } from "./util.ts";
import { VISUAL_WORDS } from "./words.ts";

/**
 * CLIP turns pictures and words into lists of numbers that can be compared.
 * It is free, needs no key, and runs right here. The first use downloads it
 * into data/models. To swap in another service, change only this file.
 */
const MODEL = "Xenova/clip-vit-base-patch32";
const SIZE = 224;

async function load() {
  const t = await import("@huggingface/transformers");
  t.env.cacheDir = path.join(DATA_DIR, "models");
  const [tokenizer, text, processor, vision] = await Promise.all([
    t.AutoTokenizer.from_pretrained(MODEL),
    t.CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: "q8" }),
    t.AutoProcessor.from_pretrained(MODEL),
    t.CLIPVisionModelWithProjection.from_pretrained(MODEL, { dtype: "q8" }),
  ]);
  return { RawImage: t.RawImage, tokenizer, text, processor, vision };
}
const store = globalThis as unknown as { detourClip?: ReturnType<typeof load> };
async function clip() {
  store.detourClip ??= load();
  try {
    return await store.detourClip;
  } catch (e) {
    store.detourClip = undefined; // so the next try starts fresh
    console.error("Could not load the image matching model:", e);
    throw new FriendlyError("Couldn't download the image matching model. Check your internet connection and try again.");
  }
}

function normalise(v: Float32Array): Float32Array {
  const len = Math.hypot(...v) || 1;
  return v.map((x) => x / len);
}
const rows = (data: Float32Array, count: number) => {
  const n = data.length / count;
  return Array.from({ length: count }, (_, i) => normalise(data.slice(i * n, (i + 1) * n)));
};
export const similarity = (a: Float32Array, b: Float32Array) => a.reduce((sum, x, i) => sum + x * b[i], 0);

export async function embedTexts(texts: string[]): Promise<Float32Array[]> {
  const key = (t: string) => `${MODEL}|text|${t}`;
  const missing = texts.filter((t) => !readEmbedding(key(t)));
  if (missing.length) {
    const m = await clip();
    const input = m.tokenizer(missing, { padding: "max_length", max_length: 77, truncation: true });
    const { text_embeds } = await m.text({ input_ids: input.input_ids, attention_mask: input.attention_mask });
    rows(text_embeds.data as Float32Array, missing.length)
      .forEach((vector, i) => writeEmbedding(key(missing[i]), { vector, aspect: 1 }));
  }
  return texts.map((t) => readEmbedding(key(t))!.vector);
}

/** The plain words that fit a picture best. */
export async function wordsFor(vector: Float32Array, count: number): Promise<string[]> {
  const words = await embedTexts(VISUAL_WORDS.map((w) => `a picture of ${w}`));
  return words
    .map((v, n) => ({ word: VISUAL_WORDS[n], score: similarity(v, vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((w) => w.word);
}

const measureKey = (picture: string) => `${MODEL}|image|${picture}`;
const pictureName = (i: SourceImage) => (i.id.startsWith("upload:") ? i.id : i.thumb);
/** How to find an image's measurements in the library. */
export const libraryEntry = (image: SourceImage) => ({ image, picture: measureKey(pictureName(image)) });
/** Any image from the library or a source, ready to be measured. */
export const pictureOf = (i: SourceImage): Picture => ({
  key: pictureName(i),
  read: () => (i.id.startsWith("upload:") ? readUpload(i.id.slice(7)) : download(i.thumb)),
});

type Picture = { key: string; read: () => Promise<Buffer> };

/** Pictures that can't be read come back as undefined. */
export async function embedPictures(pictures: Picture[]): Promise<(Seen | undefined)[]> {
  const key = (p: Picture) => measureKey(p.key);
  const ready = await mapLimit(pictures.filter((p) => !readEmbedding(key(p)) || !readLook(key(p))), 8, async (p) => {
    try {
      const img = sharp(await p.read(), { limitInputPixels: 80_000_000 }).autoOrient().flatten({ background: "#fff" });
      const { width, height } = (await img.metadata()).autoOrient;
      const pixels = await img.resize(SIZE, SIZE, { fit: "cover" }).toColourspace("srgb").removeAlpha().raw().toBuffer();
      return { key: key(p), pixels, aspect: width / height };
    } catch {
      return;
    }
  });
  const good = ready.flatMap((r) => r ?? []);
  if (good.length) {
    const m = await clip();
    for (let i = 0; i < good.length; i += 8) {
      const batch = good.slice(i, i + 8);
      const images = batch.map((b) => new m.RawImage(new Uint8ClampedArray(b.pixels), SIZE, SIZE, 3));
      const { image_embeds } = await m.vision(await m.processor(images));
      rows(image_embeds.data as Float32Array, batch.length)
        .forEach((vector, j) => {
          writeEmbedding(batch[j].key, { vector, aspect: batch[j].aspect });
          writeLook(batch[j].key, lookOf(batch[j].pixels, SIZE));
        });
    }
  }
  return pictures.map((p) => {
    const e = readEmbedding(key(p));
    const look = readLook(key(p));
    return e && look && { ...e, look };
  });
}

const MAX_BYTES = 12 * 1024 * 1024;
export async function download(url: string): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!res.ok || Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error(`Skipped ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

const UPLOADS = path.join(DATA_DIR, "uploads");
export const isUploadId = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
export const readUpload = (id: string) => readFile(path.join(UPLOADS, `${id}.webp`));

export async function saveUpload(bytes: Buffer): Promise<string> {
  // Re-saving the picture also strips hidden details such as GPS location.
  const clean = await sharp(bytes, { limitInputPixels: 80_000_000 })
    .autoOrient().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  const id = createHash("sha256").update(clean).digest("hex").slice(0, 24);
  await mkdir(UPLOADS, { recursive: true });
  await writeFile(path.join(UPLOADS, `${id}.webp`), clean);
  return id;
}
