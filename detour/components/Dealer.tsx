"use client";
import { useRef, useState } from "react";
import type { Card } from "@/lib/cards.ts";
import { Nav } from "./Nav.tsx";
import { usePins } from "./Pins.tsx";
import { useRemembered } from "./remember.ts";
import { post } from "./Saver.tsx";

type Table = { brief: string; cards: (Card & { locked: boolean })[]; seen: string[]; tuned: boolean };
const EMPTY: Table = { brief: "", cards: [], seen: [], tuned: true };

export function Dealer() {
  // Kept in this browser only, so you can visit the other tools and come back.
  const [table, setTable] = useRemembered<Table>("detour.constraint", EMPTY);
  const [pins, setPins] = usePins();
  const [dealing, setDealing] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(table);
  latest.current = table;

  const { brief, cards, seen, tuned } = table;
  const locked = cards.filter((c) => c.locked);
  const allLocked = cards.length > 0 && locked.length === cards.length;

  async function deal(e?: React.FormEvent) {
    e?.preventDefault();
    if (!brief.trim() || dealing || allLocked) return;
    setDealing(true);
    setError("");
    try {
      const r = await post<{ cards: Card[]; tuned: boolean }>("/api/deal", {
        brief, seen, keep: locked.map(({ kind, text }) => ({ kind, text })),
      });
      // Locked cards hold their place; new ones fill the gaps.
      const fresh = [...r.cards];
      const hand = cards.length
        ? cards.map((c) => (c.locked ? c : { ...fresh.shift()!, locked: false }))
        : fresh.map((c) => ({ ...c, locked: false }));
      const now = latest.current;
      setTable({ ...now, cards: hand, tuned: r.tuned, seen: [...now.seen, ...r.cards.map((c) => c.text)].slice(-40) });
    } catch (err) {
      setError((err as Error).message);
    }
    setDealing(false);
  }

  return (
    <main className={`constraint${cards.length ? "" : " empty"}`}>
      <Nav here="Constraint" />
      <form onSubmit={deal}>
        <textarea
          aria-label="Your brief" placeholder="Paste in a brief" value={brief} maxLength={12000}
          onChange={(e) => setTable({ ...table, brief: e.target.value })}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) deal(); }}
        />
        <button className="primary" disabled={!brief.trim() || dealing || allLocked}>
          {!cards.length ? "Deal three cards" : locked.length ? "Redeal the others" : "Redeal"}
        </button>
        <p className="hint" role="status">
          {error || (dealing ? "Dealing" : allLocked ? "All three are locked. Unlock one to redeal."
            : cards.length && !tuned ? "These are ready-made cards, not tuned to your brief. Add a Claude key to change that."
            : cards.length ? "" : "You’ll get limits, never ideas.")}
        </p>
      </form>
      <ul className={`hand${dealing ? " dealing" : ""}`} aria-label="Your cards">
        {cards.map((c, i) => {
          const pinned = pins.some((p) => p.text === c.text);
          return (
            <li key={`${i}-${c.text}`} className={`card${c.locked ? " locked" : ""}`} style={{ animationDelay: `${i * 90}ms` }}>
              <p>{c.text}</p>
              <div>
                <button type="button" aria-pressed={c.locked} aria-label={`${c.locked ? "Unlock" : "Lock"}: ${c.text}`} disabled={dealing}
                  onClick={() => setTable({ ...table, cards: cards.map((x, n) => (n === i ? { ...x, locked: !x.locked } : x)) })}>
                  {c.locked ? "Unlock" : "Lock"}
                </button>
                <button type="button" aria-pressed={pinned} aria-label={`${pinned ? "Unpin" : "Pin"}: ${c.text}`}
                  onClick={() => setPins(pinned ? pins.filter((p) => p.text !== c.text) : [...pins, { kind: c.kind, text: c.text }])}>
                  {pinned ? "Unpin" : "Pin to every tool"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
