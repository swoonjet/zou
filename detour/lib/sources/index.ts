import type { ImageSource } from "./source.ts";
import type { SourceImage } from "../types.ts";
import { getImage, keepImages, readResponse, writeResponse } from "../db.ts";
import { libraryEntry } from "../embed.ts";
import { FriendlyError } from "../util.ts";
import { arena } from "./arena.ts";
import { met } from "./met.ts";
import { cosmos } from "./cosmos.ts";

const ALL: ImageSource[] = [arena, met, cosmos];
const DAY = 24 * 60 * 60 * 1000;

export const activeSources = () => ALL.filter((s) => s.enabled());

/** Search one source, reusing any answer from the last day. */
export async function cachedSearch(source: ImageSource, query: string, limit: number): Promise<SourceImage[]> {
  const key = `v2|${source.id}|${limit}|${query.toLowerCase()}`;
  const hit = readResponse(key, DAY) as SourceImage[] | undefined;
  if (hit) return hit;
  const images = await source.search(query, limit);
  keepImages(images.map(libraryEntry));
  writeResponse(key, images);
  return images;
}

/** Find one image by our id ("met:123"), from the library or its source. */
export async function findImage(id: string): Promise<SourceImage | undefined> {
  const known = getImage(id);
  if (known) return known;
  const [, sourceId, rest] = id.match(/^([a-z]+):(\d+)$/) ?? [];
  const image = await ALL.find((s) => s.id === sourceId)?.lookup?.(rest);
  if (image) keepImages([libraryEntry(image)]);
  return image;
}

/** Turn a pasted web address into one of our ids. */
export function idFromLink(link: string): string {
  let url: URL;
  try { url = new URL(/^https?:/i.test(link) ? link : `https://${link}`); }
  catch { throw new FriendlyError("That doesn't look like a link."); }
  if (/(^|\.)cosmos\.so$/.test(url.hostname)) {
    throw new FriendlyError("Cosmos doesn't let apps fetch images. Save the image yourself and add it here instead.");
  }
  for (const s of ALL) {
    const id = s.idFromUrl?.(url);
    if (id) return `${s.id}:${id}`;
  }
  throw new FriendlyError("Paste a link to one Are.na image or one Met object. For anything else, add the image itself.");
}

/** Images that people keep in the same channels as this one. */
export async function neighboursOf(image: SourceImage) {
  const [sourceId, rest] = image.id.split(":");
  const source = ALL.find((s) => s.id === sourceId);
  if (!source?.neighbours) return [];
  const key = `v2|neighbours|${image.id}`;
  const hit = readResponse(key, DAY) as Awaited<ReturnType<typeof source.neighbours>> | undefined;
  if (hit) return hit;
  const found = await source.neighbours(rest);
  keepImages(found.map((f) => libraryEntry(f.image)));
  writeResponse(key, found);
  return found;
}
