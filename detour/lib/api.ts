import { FriendlyError } from "./util.ts";

/** Run a request, turning problems into a message that's fine to show. */
export async function answer(work: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await work());
  } catch (e) {
    if (e instanceof FriendlyError) return Response.json({ message: e.message }, { status: 400 });
    console.error(e);
    return Response.json({ message: "Something went wrong. Try again." }, { status: 500 });
  }
}
