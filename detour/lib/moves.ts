import type { Look } from "./look.ts";

/** The things about an image that a step can keep or change. */
export type Traits = { id: string; vector: Float32Array; look: Look; year?: number; place?: string; channel?: string };
export type Pick = { id: string; move: string; stays: string; changes: string };

const dot = (a: Float32Array, b: Float32Array) => a.reduce((s, x, i) => s + x * b[i], 0);

/**
 * How alike two images must be before we say so. Set by eye on a sheet of
 * matches: at `same` people agree, at `similar` they mostly do, and below that
 * we say nothing. `different` is where nobody would call them the same.
 */
export const BARS = {
  subject: { same: 0.82, similar: 0.75, different: 0.7 },
  colour: { same: 0.92, similar: 0.83, different: 0.62 },
  shape: { same: 0.78, similar: 0.7, different: 0 },
};
type Trait = keyof typeof BARS;

export const yearText = (y: number) => (y < 0 ? `${-y} BC` : y < 1000 ? `AD ${y}` : String(y));

/** Every honest step from one image to another, with how good each one is. */
export function movesBetween(from: Traits, to: Traits): (Pick & { score: number; kept: string })[] {
  const alike: Record<Trait, number> = {
    subject: dot(from.vector, to.vector),
    colour: dot(from.look.colour, to.look.colour),
    shape: dot(from.look.shape, to.look.shape),
  };
  const keeps = (t: Trait) => alike[t] >= BARS[t].similar;
  const differs = (t: Trait) => alike[t] <= BARS[t].different;
  const word = (t: Trait) => `${alike[t] >= BARS[t].same ? "Same" : "Similar"} ${t}`;
  const score = (t: Trait) => (alike[t] - BARS[t].similar) / (1 - BARS[t].similar) + (alike[t] >= BARS[t].same ? 0.2 : 0);

  const out: (Pick & { score: number; kept: string })[] = [];
  const add = (kept: string, changed: string, stays: string, changes: string, s: number) =>
    out.push({ id: to.id, move: `${kept}-${changed}`, kept, stays, changes, score: s });

  if (keeps("colour") && differs("subject")) add("colour", "subject", word("colour"), "different subject", score("colour"));
  if (keeps("shape") && differs("subject")) add("shape", "subject", word("shape"), "different subject", score("shape"));
  if (keeps("subject") && differs("colour")) add("subject", "colour", word("subject"), "different colour", score("subject"));

  if (from.year !== undefined && to.year !== undefined) {
    const gap = Math.abs(from.year - to.year);
    const years = `${yearText(from.year)} to ${yearText(to.year)}`;
    if (gap >= 100 && keeps("shape")) add("shape", "era", word("shape"), years, score("shape") + 0.15);
    if (gap >= 100 && keeps("subject")) add("subject", "era", word("subject"), years, score("subject") + 0.1);
    if (gap <= 15 && from.place && to.place && from.place !== to.place) {
      add("era", "place", "Same years", `${from.place} to ${to.place}`, 0.15 + alike.subject * 0.3);
    }
  }
  if (from.place && to.place && from.place !== to.place && keeps("subject")) {
    add("subject", "place", word("subject"), `${from.place} to ${to.place}`, score("subject"));
  }
  // Someone on Are.na put these two together, which no measurement can tell you.
  if (to.channel && alike.subject < BARS.subject.similar) {
    add("channel", "subject", `Same channel, “${to.channel}”`, "different subject", 0.5 + alike.colour * 0.3);
  }
  return out;
}

/** Choose a few steps that differ from each other: first by what stays, then by quality. */
export function chooseSteps(from: Traits, pool: Traits[], count = 4): Pick[] {
  const fresh = pool.filter((p) => p.id !== from.id && dot(p.vector, from.vector) < 0.93);
  const all = fresh.flatMap((p) => movesBetween(from, p)).sort((a, b) => b.score - a.score);
  const chosen: typeof all = [];
  for (const most of [1, 2]) {
    for (const m of all) {
      if (chosen.length === count) break;
      const clash = chosen.some((c) => c.id === m.id || c.move === m.move);
      if (!clash && chosen.filter((c) => c.kept === m.kept).length < most) chosen.push(m);
    }
  }
  if (chosen.length < 3) {
    // A dead end. Offer the nearest things, and say plainly that it's a jump.
    const near = fresh.filter((p) => !chosen.some((c) => c.id === p.id))
      .sort((a, b) => dot(b.vector, from.vector) - dot(a.vector, from.vector));
    for (const p of near.slice(0, 3 - chosen.length)) {
      chosen.push({ id: p.id, move: "jump", kept: "jump", stays: "Loosely related", changes: "a bigger jump", score: 0 });
    }
  }
  return chosen.map(({ id, move, stays, changes }) => ({ id, move, stays, changes }));
}
