import { test } from "node:test";
import assert from "node:assert/strict";
import { place } from "../lib/place.ts";
import { layout, CAPTION } from "../lib/layout.ts";
import { keywords } from "../lib/words.ts";
import { toImage } from "../lib/sources/arena.ts";

const noise = (i: number) => ((i * 7919) % 101) / 101;

test("images closer to the first ingredient land on the left", () => {
  const out = place([[0.9, 0.1], [0.5, 0.5], [0.1, 0.9]]);
  const t = (i: number) => out.find((o) => o.index === i)!.t;
  assert.ok(t(0) < t(1) && t(1) < t(2));
  assert.ok(Math.abs(t(1) - 0.5) < 0.01);
});

test("words and pictures can collide although their scores differ in size", () => {
  // Second ingredient scores far higher across the board, as pictures do.
  const out = place(Array.from({ length: 40 }, (_, i) => [0.2 + noise(i) * 0.05, 0.6 + noise(i + 37) * 0.3]));
  const mean = out.reduce((s, o) => s + o.t, 0) / out.length;
  assert.ok(Math.abs(mean - 0.5) < 0.1, `mean was ${mean}`);
});

test("identical scores don't break the map", () => {
  for (const o of place([[0.2, 0.2], [0.2, 0.2]])) assert.ok(Number.isFinite(o.t) && o.t >= 0 && o.t <= 1);
});

test("no overlaps, nothing off the top or bottom, on desktop and phone", () => {
  for (const [w, h] of [[1440, 700], [390, 520]]) {
    for (const third of [false, true]) {
      const items = Array.from({ length: 48 }, (_, i) => ({
        t: noise(i), strength: noise(i + 13), aspect: 0.4 + noise(i + 29) * 2, third: third ? noise(i + 51) : undefined,
      }));
      const { boxes, span } = layout(items, w, h);
      boxes.forEach((p, i) => {
        assert.ok(p.y >= 0 && p.y + p.h + CAPTION <= h + 0.01);
        boxes.slice(i + 1).forEach((q) =>
          assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h + CAPTION <= q.y || q.y + q.h + CAPTION <= p.y));
      });
      const drift = boxes.map((p, i) => Math.abs((p.x + p.w / 2) / span - items[i].t)).sort((a, b) => a - b);
      assert.ok(drift[24] < 0.06, `typical drift ${drift[24]}`);
      assert.ok(drift[47] < 0.2, `worst drift ${drift[47]}`);
    }
  }
});

test("a headline is reduced to words worth searching", () => {
  assert.deepEqual(keywords("The quiet ones are the ones that win"), ["quiet", "ones", "win"]);
  assert.deepEqual(keywords("コンビニ"), ["コンビニ"]);
});

test("private Are.na blocks never come through", () => {
  const v = { src: "https://x/s", src_2x: "https://x/s2" };
  const block = { id: 1, type: "Image", title: null, visibility: "public", image: { small: v, large: v }, source: { url: "javascript:alert(1)" } };
  assert.equal(toImage(block)?.pageUrl, "https://www.are.na/block/1");
  assert.equal(toImage(block)?.originUrl, undefined);
  assert.equal(toImage({ ...block, visibility: "private" }), undefined);
});
