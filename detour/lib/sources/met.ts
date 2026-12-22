import type { ImageSource } from "./source.ts";
import type { SourceImage } from "../types.ts";
import { mapLimit } from "../util.ts";
import { arena } from "./arena.ts";

// Docs: https://metmuseum.github.io/ (search moved to v1.1 in October 2026). No key needed.
const BASE = "https://collectionapi.metmuseum.org/public/collection";
type Obj = {
  objectID: number; title: string; artistDisplayName: string; objectDate: string;
  primaryImage: string; primaryImageSmall: string; objectURL: string;
};

/** The Met turns away bursts of requests, so wait a moment and ask again. */
async function ask(path: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(BASE + path, { signal: AbortSignal.timeout(15_000) });
    if (res.ok || res.status === 404 || attempt === 3) return res;
    await new Promise((r) => setTimeout(r, attempt * 1200));
  }
}

async function getObject(id: number): Promise<SourceImage | undefined | "failed"> {
  try {
    const res = await ask(`/v1/objects/${id}`);
    if (!res.ok) return res.status === 404 ? undefined : "failed";
    const o = (await res.json()) as Obj;
    if (!o.primaryImageSmall) return;
    return {
      id: `met:${o.objectID}`,
      source: "The Met",
      title: o.title || "Untitled",
      credit: [o.artistDisplayName, o.objectDate].filter(Boolean).join(", ") || undefined,
      thumb: o.primaryImageSmall,
      large: o.primaryImageSmall,
      pageUrl: o.objectURL || `https://www.metmuseum.org/art/collection/search/${o.objectID}`,
    };
  } catch {
    return "failed"; // one bad answer should not spoil the search
  }
}

export const met: ImageSource = {
  id: "met",
  name: "The Met",
  // Stands in until Are.na is connected. It becomes a full source with Current.
  enabled: () => !arena.enabled(),
  async search(query, limit) {
    const params = new URLSearchParams({ hasImages: "true", isPublicDomain: "true", q: query, limit: String(limit) });
    const res = await ask(`/v1.1/search?${params}`);
    if (!res.ok) throw new Error(`The Met answered ${res.status}`);
    const { objectIDs } = (await res.json()) as { objectIDs: number[] | null };
    const found = await mapLimit((objectIDs ?? []).slice(0, limit), 3, getObject);
    const images = found.filter((x) => typeof x === "object");
    // Mostly failures means trouble, not an empty shelf: say so, and don't cache it.
    if (found.filter((x) => x === "failed").length > found.length / 2) throw new Error("The Met refused most requests");
    return images;
  },
};
