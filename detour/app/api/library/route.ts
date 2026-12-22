import { answer } from "@/lib/api.ts";
import { keepImages } from "@/lib/db.ts";
import { startWith } from "@/lib/drift.ts";
import { libraryEntry, saveUpload } from "@/lib/embed.ts";
import type { SourceImage } from "@/lib/types.ts";
import { FriendlyError, mapLimit } from "@/lib/util.ts";

/** Add your own images to the library, with an optional link to where they came from. */
export const POST = (req: Request) => answer(async () => {
  const form = await req.formData().catch(() => null);
  const files = (form?.getAll("file") ?? []).filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new FriendlyError("No image received.");
  if (files.length > 40) throw new FriendlyError("Add up to 40 images at a time.");

  let from: URL | undefined;
  const link = String(form!.get("link") ?? "").trim();
  if (link) {
    try { from = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`); }
    catch { throw new FriendlyError("That source link doesn't look right. Fix it or leave it empty."); }
  }
  const host = from?.hostname.replace(/^www\./, "");
  const added = await mapLimit(files, 3, async (file) => {
    try {
      if (file.size > 15 * 1024 * 1024) return;
      const id = await saveUpload(Buffer.from(await file.arrayBuffer()));
      const image: SourceImage = {
        id: `upload:${id}`,
        source: host === "cosmos.so" ? "Cosmos" : host ?? "Your image",
        title: file.name.replace(/\.[^.]+$/, "").slice(0, 120) || "Untitled",
        thumb: `/api/uploads/${id}`, large: `/api/uploads/${id}`,
        pageUrl: from?.href ?? `/api/uploads/${id}`,
      };
      const ready = await startWith(image);
      keepImages([libraryEntry(image)]);
      return ready;
    } catch {
      return; // reported below
    }
  });
  const images = added.flatMap((x) => x ?? []);
  if (!images.length) throw new FriendlyError("Couldn't read that as an image. Try a JPG or PNG under 15 MB.");
  return { images, skipped: files.length - images.length };
});
