import { saveUpload } from "@/lib/embed.ts";

export async function POST(req: Request) {
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return Response.json({ message: "No image received." }, { status: 400 });
  if (file.size > 15 * 1024 * 1024) return Response.json({ message: "That image is over 15 MB. Try a smaller one." }, { status: 413 });
  try {
    return Response.json({ uploadId: await saveUpload(Buffer.from(await file.arrayBuffer())) });
  } catch {
    return Response.json({ message: "That file couldn't be read as an image. Try a JPG or PNG." }, { status: 415 });
  }
}
