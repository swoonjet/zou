import { collide, parseIngredients } from "@/lib/collide.ts";
import { FriendlyError } from "@/lib/util.ts";
import type { CollideEvent } from "@/lib/types.ts";

export const maxDuration = 300;

/** Answers with one line of JSON per step, so the page can say what's happening. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: CollideEvent) => open && controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        const collision = await collide(parseIngredients(body?.ingredients), (text) => send({ type: "stage", text }));
        send({ type: "done", collision });
      } catch (e) {
        if (!(e instanceof FriendlyError)) console.error(e);
        send({ type: "error", message: e instanceof FriendlyError ? e.message : "Something went wrong. Try again." });
      }
      if (open) controller.close();
    },
    cancel() { open = false; },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
