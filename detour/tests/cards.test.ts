import { test } from "node:test";
import assert from "node:assert/strict";
import { HOUSE_CARDS, KINDS, pickCards, requestFor, shuffled, type Card } from "../lib/cards.ts";

test("a hand never repeats a kind, a kept card or one already seen", () => {
  const keep: Card[] = [{ kind: "colour", text: "Two colours. Paper counts as one." }];
  for (let i = 0; i < 200; i++) {
    const seen = shuffled(HOUSE_CARDS).slice(0, 8).map((c) => c.text);
    const hand = pickCards(shuffled(HOUSE_CARDS), keep, seen, 2);
    assert.equal(hand.length, 2);
    assert.equal(new Set([...keep, ...hand].map((c) => c.kind)).size, 3);
    assert.ok(hand.every((c) => !seen.includes(c.text)));
  }
});

test("suggestions, questions, essays and near repeats are thrown out", () => {
  const options: Card[] = [
    { kind: "frame", text: "Try a wide shot of the harbour." },
    { kind: "sound", text: "What if it were silent?" },
    { kind: "words", text: "word ".repeat(40) },
    { kind: "type", text: "one typeface — one size" },
    { kind: "scale", text: "It must work at the size of a coin." },
  ];
  assert.deepEqual(pickCards(options, [], ["One typeface, one size."], 3).map((c) => c.kind), ["scale"]);
});

test("the ready-made set passes its own rules and has no repeats", () => {
  for (const c of HOUSE_CARDS) assert.equal(pickCards([c], [], [], 1).length, 1, c.text);
  assert.equal(new Set(HOUSE_CARDS.map((c) => c.text)).size, HOUSE_CARDS.length);
  assert.ok(KINDS.every((k) => HOUSE_CARDS.some((c) => c.kind === k)));
});

test("kept cards take their kind out of the running", () => {
  const r = requestFor("Launch a tea brand", [{ kind: "sound", text: "No music." }], ["Nothing shiny."], 4);
  assert.match(r, /Write 4 new cards/);
  assert.doesNotMatch(r.split("Kinds you can use:")[1], /sound/);
});
