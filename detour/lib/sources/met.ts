import type { ImageSource } from "./source.ts";
import type { SourceImage } from "../types.ts";
import { mapLimit } from "../util.ts";

// Docs: https://metmuseum.github.io/ (search moved to v1.1 in October 2026). No key needed.
const BASE = "https://collectionapi.metmuseum.org/public/collection";
type Obj = {
  objectID: number; title: string; artistDisplayName: string; objectDate: string;
  objectBeginDate: number; objectEndDate: number; culture: string; country: string; artistNationality: string;
  tags: { term: string }[] | null; primaryImage: string; primaryImageSmall: string; objectURL: string;
};

/** The Met turns away bursts of requests, so wait a moment and ask again. */
async function ask(path: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(BASE + path, { signal: AbortSignal.timeout(15_000) });
    if (res.ok || res.status === 404 || attempt === 3) return res;
    await new Promise((r) => setTimeout(r, attempt * 1200));
  }
}

/** Only trust a date when the Met is reasonably sure of it. */
function yearOf(o: Obj) {
  const [a, b] = [o.objectBeginDate, o.objectEndDate];
  return o.objectDate && Number.isFinite(a) && Number.isFinite(b) && b - a <= 150 ? Math.round((a + b) / 2) : undefined;
}
// The Met says "Japan" for objects but "Japanese" for people. Settle on one form.
const PEOPLE: Record<string, string> = {
  Japan: "Japanese", China: "Chinese", India: "Indian", France: "French", Italy: "Italian", Germany: "German", Spain: "Spanish",
  Egypt: "Egyptian", Greece: "Greek", Iran: "Iranian", Turkey: "Turkish", Korea: "Korean", Mexico: "Mexican", Peru: "Peruvian",
  England: "British", Britain: "British", "Great Britain": "British", "United Kingdom": "British", Netherlands: "Dutch", "The Netherlands": "Dutch",
  Switzerland: "Swiss", Austria: "Austrian", Russia: "Russian", Belgium: "Belgian", Portugal: "Portuguese", Tibet: "Tibetan", Nepal: "Nepalese",
  Thailand: "Thai", Vietnam: "Vietnamese", Indonesia: "Indonesian", Syria: "Syrian", Ghana: "Ghanaian", Nigeria: "Nigerian",
  "United States": "American",
};
const plain = (s?: string) => s && (PEOPLE[s] ?? s);
const placeOf = (o: Obj) => plain((o.culture || o.artistNationality || o.country || "").split(/[,;|(]/)[0].replace(/\b(probably|possibly)\b/gi, "").trim()) || undefined;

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
      year: yearOf(o),
      place: placeOf(o),
      tags: o.tags?.slice(0, 3).map((t) => t.term.toLowerCase()),
    };
  } catch {
    return "failed"; // one bad answer should not spoil the search
  }
}

export const met: ImageSource = {
  id: "met",
  name: "The Met",
  enabled: () => true,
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
  idFromUrl: (url) => (/(^|\.)metmuseum\.org$/.test(url.hostname) ? url.pathname.match(/\/search\/(\d+)/)?.[1] : undefined),
  async lookup(id) {
    const o = await getObject(Number(id));
    return o === "failed" ? undefined : o;
  },
};
