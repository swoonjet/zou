import { saveRecipe } from "@/lib/db.ts";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
  if (!name || typeof body?.collisionId !== "string") {
    return Response.json({ message: "Give the recipe a name." }, { status: 400 });
  }
  const id = saveRecipe(name, body.collisionId, typeof body.parentId === "string" ? body.parentId : undefined);
  if (!id) return Response.json({ message: "That collision is gone. Run it again, then save." }, { status: 404 });
  return Response.json({ id });
}
