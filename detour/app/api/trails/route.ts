import { answer } from "@/lib/api.ts";
import { getImage, getStep, saveTrail } from "@/lib/db.ts";
import { startWith } from "@/lib/drift.ts";
import type { Stop } from "@/lib/types.ts";
import { FriendlyError } from "@/lib/util.ts";

/**
 * The page sends only which images were visited and in what order. Images and
 * labels are looked up here, so a shared trail can't carry anything made up.
 */
export const POST = (req: Request) => answer(async () => {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
  if (!name) throw new FriendlyError("Give the trail a name.");
  const sent = body.stops;
  if (!Array.isArray(sent) || sent.length < 2 || sent.length > 300) throw new FriendlyError("Take at least one step before saving.");

  const stops: Stop[] = [];
  for (const [i, s] of sent.entries()) {
    const image = getImage(String(s?.id));
    const from = i ? stops[s?.parent] : undefined; // always an earlier stop
    const step = image && from && getStep(from.image.id, image.id);
    if (!image || (i > 0 && !step)) throw new FriendlyError("Part of this trail is no longer in the library, so it can't be saved.");
    stops.push({ image: await startWith(image), parent: i ? s.parent : null, ...step });
  }
  const active = Number.isInteger(body.active) && stops[body.active] ? body.active : stops.length - 1;
  return { id: saveTrail(name, stops, active, typeof body.parentId === "string" ? body.parentId : undefined) };
});
