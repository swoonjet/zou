import { answer } from "@/lib/api.ts";
import { getImage } from "@/lib/db.ts";
import { drift } from "@/lib/drift.ts";
import { FriendlyError } from "@/lib/util.ts";

export const maxDuration = 120;

export const POST = (req: Request) => answer(async () => {
  const body = await req.json().catch(() => null);
  const image = getImage(String(body?.id ?? ""));
  if (!image) throw new FriendlyError("That image is no longer in the library. Start again from another one.");
  const avoid = Array.isArray(body.avoid) ? body.avoid.slice(0, 400).map(String) : [];
  return { steps: await drift(image, avoid) };
});
