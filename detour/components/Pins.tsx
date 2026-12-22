"use client";
import type { Card } from "@/lib/cards.ts";
import { useRemembered } from "./remember.ts";

const NONE: Card[] = [];
export const usePins = () => useRemembered<Card[]>("detour.pins", NONE);

/** Pinned limits, along the top of every tool. */
export function Pins() {
  const [pins, setPins] = usePins();
  if (!pins.length) return null;
  return (
    <ul className="pins" aria-label="Pinned limits">
      {pins.map((p) => (
        <li key={p.text}>
          {p.text}
          <button type="button" aria-label={`Unpin: ${p.text}`} onClick={() => setPins(pins.filter((x) => x.text !== p.text))}>Unpin</button>
        </li>
      ))}
    </ul>
  );
}
