"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { labelOf, type CollideEvent, type Collision, type Ingredient, type PlacedImage, type Recipe } from "@/lib/types.ts";
import { CollisionMap } from "./CollisionMap.tsx";
import { IngredientInput } from "./IngredientInput.tsx";

type Slot = Ingredient | null;
const filled = (s: Slot): s is Ingredient => Boolean(s && (s.kind === "image" || s.text.trim()));
const same = (a: Ingredient[], b: Ingredient[]) =>
  JSON.stringify(a.map((i) => (i.kind === "text" ? i.text.trim() : i.uploadId))) ===
  JSON.stringify(b.map((i) => (i.kind === "text" ? i.text.trim() : i.uploadId)));

export function Collider({ recipe }: { recipe?: Recipe }) {
  const [collision, setCollision] = useState<Collision | null>(recipe?.collision ?? null);
  const [slots, setSlots] = useState<Slot[]>([0, 1, 2].map((i) => recipe?.collision.ingredients[i] ?? null));
  const [thirdOpen, setThirdOpen] = useState(Boolean(recipe?.collision.ingredients[2]));
  const [position, setPosition] = useState(0.5); // the middle is the interesting part
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState<PlacedImage | null>(null);
  const [saved, setSaved] = useState<{ id: string; name: string } | null>(recipe ?? null);
  const [parent, setParent] = useState(recipe?.parent);

  const set = (n: number) => (v: Slot) => setSlots((s) => s.map((old, i) => (i === n ? v : old)));
  const ready = filled(slots[0]) && filled(slots[1]);
  const wanted = slots.filter(filled);
  const changed = !collision || !same(wanted, collision.ingredients);

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    if (!ready || stage || !changed) return;
    setError("");
    setStage("Reading the ingredients");
    let finished = false;
    const handle = (event: CollideEvent) => {
      if (event.type === "stage") setStage(event.text);
      else if (event.type === "error") { finished = true; setError(event.message); }
      else {
        finished = true;
        // Changing an opened recipe makes a new one; the original stays as it was.
        if (saved) { setParent(saved); setSaved(null); }
        setCollision(event.collision);
        setPosition(0.5);
        history.replaceState(null, "", "/");
        document.title = event.collision.ingredients.map(labelOf).join(" + ");
      }
    };
    try {
      const res = await fetch("/api/collide", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ingredients: wanted }),
      });
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += value;
        const lines = text.split("\n");
        text = lines.pop()!;
        lines.filter(Boolean).forEach((l) => handle(JSON.parse(l)));
      }
      if (!finished) setError("The connection dropped. Try again.");
    } catch {
      setError("Couldn't reach the app's server. Check it's still running, then try again.");
    }
    setStage("");
  }

  if (!collision) {
    return (
      <main className="start">
        <h1>Collision</h1>
        <form onSubmit={run}>
          <IngredientInput label="First thing" placeholder="Swiss modernism" value={slots[0]} onChange={set(0)} autoFocus />
          <span className="plus" aria-hidden>+</span>
          <IngredientInput label="Second thing" placeholder="Japanese convenience store" value={slots[1]} onChange={set(1)} />
          <div className="go">
            <button className="primary" disabled={!ready || Boolean(stage)}>Collide</button>
            <p role="status">
              {error || stage || (ready ? "" : wanted.length ? "It takes two. Add something to collide it with." : "A word, a phrase, a headline or an image on each side.")}
            </p>
          </div>
        </form>
      </main>
    );
  }

  const [a, b, c] = collision.ingredients;
  return (
    <main className="collision">
      <form className="ends" onSubmit={run}>
        <IngredientInput label="First thing" placeholder="First thing" value={slots[0]} onChange={set(0)} />
        <div className="third">
          {thirdOpen ? (
            <IngredientInput label="Third thing" placeholder="A third thing" value={slots[2]} onChange={set(2)} autoFocus={!c} />
          ) : (
            <button type="button" className="quiet add" onClick={() => setThirdOpen(true)}>Add a third</button>
          )}
          {changed && ready && !stage && <button className="primary">Collide</button>}
        </div>
        <IngredientInput label="Second thing" placeholder="Second thing" value={slots[1]} onChange={set(1)} />
      </form>

      <div className={`field${stage ? " busy" : ""}`}>
        <CollisionMap images={collision.images} position={position} onPosition={setPosition} onOpen={setOpen} />
        {(stage || error) && <p className="stage-note" role="status">{stage || error}</p>}
      </div>

      <footer>
        <div className="line">
          <input
            type="range" min={0} max={1} step={0.001} value={position}
            aria-label={`Position between ${labelOf(a)} and ${labelOf(b)}`}
            aria-valuetext={`${Math.round(position * 100)}% of the way to ${labelOf(b)}`}
            onChange={(e) => setPosition(Number(e.target.value))}
          />
        </div>
        <Saver
          key={collision.id} collision={collision} saved={saved} parent={parent} blocked={changed || Boolean(stage)}
          onSaved={(r) => { setSaved(r); history.replaceState(null, "", `/r/${r.id}`); document.title = r.name; }}
        />
      </footer>
      {open && <Detail image={open} onClose={() => setOpen(null)} />}
    </main>
  );
}

type SaverProps = {
  collision: Collision; saved: { id: string; name: string } | null; parent?: { id: string; name: string };
  blocked: boolean; onSaved: (r: { id: string; name: string }) => void;
};
function Saver({ collision, saved, parent, blocked, onSaved }: SaverProps) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(collision.ingredients.map(labelOf).join(" + ").slice(0, 120));
  const [note, setNote] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/recipes", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, collisionId: collision.id, parentId: parent?.id }),
      });
      const data = await res.json();
      if (!res.ok) return setNote(data.message);
      setNaming(false);
      setNote("");
      onSaved({ id: data.id, name: name.trim() });
    } catch {
      setNote("That didn't save. Try again.");
    }
  }
  async function copy() {
    const url = `${location.origin}/r/${saved!.id}`;
    try { await navigator.clipboard.writeText(url); setNote("Link copied"); }
    catch { setNote(url); } // some browsers block copying, so show it instead
  }

  return (
    <div className="saver">
      <div className="named">
        {saved && <strong>{saved.name}</strong>}
        {parent && <span>from <a href={`/r/${parent.id}`}>{parent.name}</a></span>}
      </div>
      {note && <span role="status" className="note">{note}</span>}
      {saved ? (
        <button type="button" onClick={copy}>Copy link</button>
      ) : naming ? (
        <form onSubmit={save}>
          <input type="text" aria-label="Recipe name" value={name} maxLength={120} autoFocus
            onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setNaming(false); }} />
          <button disabled={!name.trim() || blocked}>Save</button>
        </form>
      ) : (
        <button type="button" disabled={blocked} onClick={() => setNaming(true)}>Save recipe</button>
      )}
      <Link href="/" onClick={(e) => { e.preventDefault(); location.href = "/"; }}>Start over</Link>
    </div>
  );
}

function Detail({ image, onClose }: { image: PlacedImage; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="detail" aria-label={image.title} onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.large} alt={image.title} referrerPolicy="no-referrer" />
      <div>
        <h2>{image.title}</h2>
        {image.credit && <p>{image.credit}</p>}
        <p className="links">
          <a href={image.pageUrl} target="_blank" rel="noreferrer">See it on {image.source}</a>
          {image.originUrl && <a href={image.originUrl} target="_blank" rel="noreferrer">Original page</a>}
        </p>
        <button type="button" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}
