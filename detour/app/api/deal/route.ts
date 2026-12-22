import { answer } from "@/lib/api.ts";
import { KINDS, type Card } from "@/lib/cards.ts";
import { deal } from "@/lib/deal.ts";
import { FriendlyError } from "@/lib/util.ts";

export const maxDuration = 150;

export const POST = (req: Request) => answer(async () => {
  const body = await req.json().catch(() => null);
  const brief = typeof body?.brief === "string" ? body.brief.trim() : "";
  if (!brief) throw new FriendlyError("Paste in a brief first.");
  if (brief.length > 12_000) throw new FriendlyError("That brief is very long. Trim it to the parts that matter, about 2,000 words at most.");
  const keep = (Array.isArray(body.keep) ? body.keep : []).filter(
    (c: Card) => KINDS.includes(c?.kind) && typeof c.text === "string" && c.text.length <= 130,
  ) as Card[];
  if (keep.length > 2) throw new FriendlyError("Unlock a card to deal a new one.");
  const seen = (Array.isArray(body.seen) ? body.seen : []).filter((s: unknown) => typeof s === "string").slice(-40).map((s: string) => s.slice(0, 130));
  return deal(brief, keep, seen);
});
