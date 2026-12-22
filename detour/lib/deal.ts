import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { HOUSE_CARDS, INSTRUCTIONS, KINDS, pickCards, requestFor, shuffled, type Card } from "./cards.ts";
import { FriendlyError } from "./util.ts";

const Hand = z.object({ cards: z.array(z.object({ kind: z.enum(KINDS), text: z.string() })) });

/** Deal new cards. `tuned` is false when they came from the ready-made set. */
export async function deal(brief: string, keep: Card[], seen: string[]): Promise<{ cards: Card[]; tuned: boolean }> {
  const count = 3 - keep.length;
  if (!process.env.ANTHROPIC_API_KEY?.trim()) {
    const deck = shuffled(HOUSE_CARDS);
    const fresh = pickCards(deck, keep, seen, count);
    // The set is small. Once it has all been seen, start going through it again.
    return { cards: fresh.length === count ? fresh : pickCards(deck, keep, [], count), tuned: false };
  }
  const cards = pickCards(await ask(requestFor(brief, keep, seen, count + 2)), keep, seen, count);
  if (cards.length < count) throw new FriendlyError("That deal came up short. Try again.");
  return { cards, tuned: true };
}

async function ask(content: string): Promise<Card[]> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY!.trim(), timeout: 60_000, maxRetries: 1 });
  try {
    const reply = await client.beta.messages.parse({
      model: "claude-opus-5-6",
      max_tokens: 16000,
      system: INSTRUCTIONS,
      messages: [{ role: "user", content }],
      output_config: { effort: "medium", format: betaZodOutputFormat(Hand) },
      // If a safety check wrongly stops an ordinary brief, another Claude model takes over.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (reply.stop_reason === "refusal") throw new FriendlyError("Claude wouldn't write cards for this brief. Try rewording it.");
    if (reply.stop_reason !== "end_turn" || !reply.parsed_output) throw new FriendlyError("That deal didn't come through. Try again.");
    return reply.parsed_output.cards;
  } catch (e) {
    if (e instanceof FriendlyError) throw e;
    console.error("Claude request failed:", e);
    if (e instanceof Anthropic.AuthenticationError) throw new FriendlyError("Claude didn't accept the key. Check ANTHROPIC_API_KEY in .env.local.");
    if (e instanceof Anthropic.PermissionDeniedError) throw new FriendlyError("This Claude key isn't allowed to write cards. Check it in the Claude Console.");
    if (e instanceof Anthropic.RateLimitError) throw new FriendlyError("Claude is busy with your other requests. Wait a minute, then deal again.");
    if (e instanceof Anthropic.BadRequestError) throw new FriendlyError("Claude turned the request down. Check your Claude Console account has credit.");
    if (e instanceof Anthropic.APIConnectionError) throw new FriendlyError("Couldn't reach Claude. Check your internet connection.");
    throw new FriendlyError("That deal didn't come through. Try again.");
  }
}
