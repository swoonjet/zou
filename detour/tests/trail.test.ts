import { test } from "node:test";
import assert from "node:assert/strict";
import { lookOf } from "../lib/look.ts";
import { chooseSteps, movesBetween, yearText, type Traits } from "../lib/moves.ts";
import { arrange, pathTo } from "../lib/tree.ts";

const S = 224;
/** A plain backdrop with one box on it. */
function picture(back: number[], box: number[], [x0, y0, x1, y1]: number[]) {
  const p = new Uint8Array(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    p.set(x >= x0 && x < x1 && y >= y0 && y < y1 ? box : back, (y * S + x) * 3);
  }
  return p;
}
const grey = [200, 200, 200], red = [190, 30, 30], blue = [30, 50, 190];
const tall = [90, 30, 134, 200], wide = [20, 130, 204, 180];
const look = (b: number[], shape: number[]) => lookOf(picture(grey, b, shape), S);
const dir = (...v: number[]) => { const l = Math.hypot(...v); return new Float32Array(v.map((x) => x / l)); };
const start: Traits = { id: "a", vector: dir(1, 0), look: look(red, tall), year: 1889, place: "Dutch" };

test("each step is labelled by what really stays and changes", () => {
  const names = (t: Partial<Traits>) => movesBetween(start, { id: "b", vector: dir(0.3, 1), look: look(blue, wide), ...t }).map((m) => m.move);
  assert.deepEqual(names({ look: look(red, wide) }), ["colour-subject"]);
  assert.deepEqual(names({ look: look(blue, tall) }), ["shape-subject"]);
  assert.deepEqual(names({ vector: dir(1, 0.1) }), ["subject-colour"]);
  assert.deepEqual(names({}), []);
  assert.deepEqual(names({ channel: "Red things" }), ["channel-subject"]);
});

test("a picture that fills its frame has no shape to compare", () => {
  const full = look(red, [0, 0, S, 120]);
  const m = movesBetween({ ...start, look: full }, { id: "b", vector: dir(0.3, 1), look: look(blue, [0, 0, S, 120]) });
  assert.ok(!m.some((x) => x.kept === "shape"));
});

test("era and place only appear when both images have them", () => {
  const to = { id: "b", vector: dir(0.3, 1), look: look(blue, tall) };
  const era = movesBetween(start, { ...to, year: -350, place: "Greek" }).find((m) => m.move === "shape-era");
  assert.equal(era?.changes, "1889 to 350 BC");
  assert.ok(!movesBetween(start, to).some((m) => m.move.includes("era")));
  assert.equal(yearText(79), "AD 79");
});

test("a set of steps never repeats an image or a kind of step, or offers a copy", () => {
  const pool: Traits[] = Array.from({ length: 60 }, (_, i) => ({
    id: `p${i}`, vector: dir(Math.cos(i / 20), Math.sin(i / 20)), look: look(i % 2 ? red : blue, i % 3 ? tall : wide), year: 1000 + i * 20, place: i % 5 ? "French" : "Dutch",
  }));
  const steps = chooseSteps(start, pool);
  assert.equal(steps.length, 4);
  assert.equal(new Set(steps.map((s) => s.id)).size, 4);
  assert.equal(new Set(steps.map((s) => s.move)).size, 4);
  assert.ok(!steps.some((s) => s.id === "p0"));
});

test("a dead end says it's a jump instead of pretending", () => {
  const steps = chooseSteps({ ...start, year: undefined }, [{ id: "z", vector: dir(0.1, 1), look: look(blue, wide) }]);
  assert.deepEqual(steps.map((s) => s.stays), ["Loosely related"]);
});

test("branches get their own rows and never share a spot", () => {
  const stops = [null, 0, 1, 1, 0, 3, 4, 3].map((parent) => ({ parent }));
  const { spots, rows, cols } = arrange(stops);
  assert.equal(new Set(spots.map((s) => `${s.col},${s.row}`)).size, stops.length);
  assert.deepEqual([rows, cols], [4, 4]);
  assert.deepEqual(pathTo(stops, 5), [0, 1, 3, 5]);
});
