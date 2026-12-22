import type { ImageSource } from "./source.ts";
import type { SourceImage } from "../types.ts";
import { readResponse, writeResponse } from "../db.ts";
import { arena } from "./arena.ts";
import { met } from "./met.ts";
import { cosmos } from "./cosmos.ts";

const ALL: ImageSource[] = [arena, met, cosmos];
const DAY = 24 * 60 * 60 * 1000;

export const activeSources = () => ALL.filter((s) => s.enabled());

/** Search one source, reusing any answer from the last day. */
export async function cachedSearch(source: ImageSource, query: string, limit: number): Promise<SourceImage[]> {
  const key = `${source.id}|${limit}|${query.toLowerCase()}`;
  const hit = readResponse(key, DAY) as SourceImage[] | undefined;
  if (hit) return hit;
  const images = await source.search(query, limit);
  writeResponse(key, images);
  return images;
}
