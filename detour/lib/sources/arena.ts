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

type Channel = { slug: string; title: string; visibility: string; counts: { blocks: number } };

async function ask<T>(path: string): Promise<T> {
  const token = process.env.ARENA_TOKEN?.trim();
  const contact = process.env.ARENA_CONTACT?.trim();
  const res = await fetch(`https://api.are.na/v3${path}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "User-Agent": `Detour/0.1${contact ? ` (+${contact})` : ""}`,
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 401) throw new FriendlyError("Are.na didn't accept the token. Check ARENA_TOKEN in .env.local.");
  if (res.status === 403) {
    throw new FriendlyError(path.startsWith("/search")
      ? "Are.na search needs a Premium account. Check the account that made the token."
      : "Are.na wouldn't share that image.");
  }
  if (res.status === 404) throw new FriendlyError("Are.na has nothing at that link.");
  if (res.status === 429) throw new FriendlyError("Are.na asked us to slow down. Wait a minute, then try again.");
  if (!res.ok) throw new Error(`Are.na answered ${res.status}`);
  return res.json() as Promise<T>;
}

export const arena: ImageSource = {
  id: "arena",
  name: "Are.na",
  enabled: () => Boolean(process.env.ARENA_TOKEN?.trim()),
  async search(query, limit) {
    const { data } = await ask<{ data: Block[] }>(`/search?${new URLSearchParams({ query, type: "Image", per: String(limit) })}`);
    return data.flatMap((b) => toImage(b) ?? []);
  },
  idFromUrl: (url) => (/(^|\.)are\.na$/.test(url.hostname) ? url.pathname.match(/^\/block\/(\d+)/)?.[1] : undefined),
  lookup: async (id) => toImage(await ask<Block>(`/blocks/${id}`)),
  /** The channels an image sits in, and what else is there. No key needed. Three requests at most. */
  async neighbours(id) {
    const { data } = await ask<{ data: Channel[] }>(`/blocks/${id}/connections?per=24`);
    const channels = data
      .filter((c) => c.visibility !== "private" && c.counts.blocks >= 8)
      // Smaller channels tend to be more considered than catch-all ones.
      .sort((a, b) => a.counts.blocks - b.counts.blocks)
      .slice(0, 2);
    // Use the channel's name, as Are.na's own links do. Its firewall refuses bare numbers here.
    const pages = await Promise.all(channels.map((c) => ask<{ data: Block[] }>(`/channels/${encodeURIComponent(c.slug)}/contents?per=40`)));
    return pages.flatMap((p, i) =>
      p.data.flatMap((b) => {
        const image = toImage(b);
        return image && String(b.id) !== id ? [{ image, channel: channels[i].title }] : [];
      }).slice(0, 24),
    );
  },
};
