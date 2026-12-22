import { answer } from "@/lib/api.ts";
import { startWith } from "@/lib/drift.ts";
import { findImage, idFromLink } from "@/lib/sources/index.ts";
import { FriendlyError } from "@/lib/util.ts";

/** Begin a trail from an image we know ({ id }) or a pasted address ({ link }). */
export const POST = (req: Request) => answer(async () => {
  const body = await req.json().catch(() => null);
  const id = typeof body?.link === "string" ? idFromLink(body.link.trim()) : String(body?.id ?? "");
  const image = await findImage(id);
  if (!image) throw new FriendlyError("Couldn't find a public image there. Try another one.");
  return startWith(image);
});
