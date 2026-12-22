import type { ImageSource } from "./source.ts";
import type { SourceImage } from "../types.ts";
import { FriendlyError } from "../util.ts";

// Docs: https://www.are.na/developers/explore (API v3)
// Search is Premium only. Limits are per account, so results are cached.
type Version = { src: string; src_2x?: string };
type Block = {
  id: number;
  type: string;
  title: string | null;
  visibility?: string;
  user?: { name?: string } | null;
  source?: { url: string } | null;
  image?: { small: Version; large: Version };
};

export function toImage(b: Block): SourceImage | undefined {
  // A token can see its owner's private blocks. Share links must never show those.
  if (b.type !== "Image" || !b.image || b.visibility !== "public") return;
  return {
    id: `arena:${b.id}`,
    source: "Are.na",
    title: b.title || "Untitled",
    credit: b.user?.name ? `Added by ${b.user.name}` : undefined,
    thumb: b.image.small.src_2x || b.image.small.src,
    large: b.image.large.src,
    pageUrl: `https://www.are.na/block/${b.id}`,
    originUrl: b.source?.url && /^https?:/i.test(b.source.url) ? b.source.url : undefined,
  };
}

export const arena: ImageSource = {
  id: "arena",
  name: "Are.na",
  enabled: () => Boolean(process.env.ARENA_TOKEN?.trim()),
  async search(query, limit) {
    const url = `https://api.are.na/v3/search?${new URLSearchParams({ query, type: "Image", per: String(limit) })}`;
    const contact = process.env.ARENA_CONTACT?.trim();
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${process.env.ARENA_TOKEN!.trim()}`,
        "User-Agent": `Detour/0.1${contact ? ` (+${contact})` : ""}`,
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status === 401) throw new FriendlyError("Are.na didn't accept the token. Check ARENA_TOKEN in .env.local.");
    if (res.status === 403) throw new FriendlyError("Are.na search needs a Premium account. Check the account that made the token.");
    if (res.status === 429) throw new FriendlyError("Are.na asked us to slow down. Wait a minute, then try again.");
    if (!res.ok) throw new Error(`Are.na answered ${res.status}`);
    const body = (await res.json()) as { data: Block[] };
    return body.data.flatMap((b) => toImage(b) ?? []);
  },
};
