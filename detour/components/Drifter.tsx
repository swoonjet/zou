"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Step, Stop, Trail, TrailImage } from "@/lib/types.ts";
import { pathTo } from "@/lib/tree.ts";
import { Nav } from "./Nav.tsx";
import { post, Saver } from "./Saver.tsx";
import { TrailMap } from "./TrailMap.tsx";

const LONGEST = 20;
const PAUSE = 2600; // how long each image stays up while drifting by itself
type State = { stops: Stop[]; active: number };

export function Drifter({ trail, from }: { trail?: Trail; from?: string }) {
  const [{ stops, active }, setState] = useState<State>({ stops: trail?.stops ?? [], active: trail?.active ?? 0 });
  // Next steps for each stop, remembered so going back shows the same choices.
  const [ways, setWays] = useState<Record<number, Step[]>>({});
  const [error, setError] = useState("");
  const [auto, setAuto] = useState(false);
  const [saved, setSaved] = useState<{ id: string; name: string } | null>(trail ?? null);
  const [parent, setParent] = useState(trail?.parent);
  const main = useRef<HTMLDivElement>(null);
  const flight = useRef<DOMRect | null>(null);

  const stop = stops[active] as Stop | undefined;
  const depth = stops.length ? pathTo(stops, active).length - 1 : 0;
  const ended = depth >= LONGEST;
  const steps = ways[active];

  const begin = useCallback((image: TrailImage) => {
    setWays({});
    setError("");
    setState({ stops: [{ image, parent: null }], active: 0 });
  }, []);

  // Look for ways on from wherever we are.
  const [again, setAgain] = useState(0);
  const id = stop?.image.id;
  useEffect(() => {
    if (!id || ended || steps) return;
    let current = true;
    setError("");
    post<{ steps: Step[] }>("/api/drift", { id, avoid: stops.map((s) => s.image.id) })
      .then((r) => current && setWays((w) => ({ ...w, [active]: r.steps })))
      .catch((e: Error) => { if (current) { setError(e.message); setAuto(false); } });
    return () => { current = false; };
    // Only a new place (or a retry) should trigger another search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, active, ended, again]);

  function take(step: Step, el: Element | null) {
    flight.current = el?.getBoundingClientRect() ?? null;
    const known = stops.findIndex((s) => s.parent === active && s.image.id === step.image.id);
    if (known >= 0) return setState({ stops, active: known });
    if (saved) { setParent(saved); setSaved(null); history.replaceState(null, "", "/current"); }
    setState({ stops: [...stops, { ...step, parent: active }], active: stops.length });
  }
  function go(i: number, el: Element) {
    setAuto(false);
    if (i === active) return;
    flight.current = el.getBoundingClientRect();
    setState({ stops, active: i });
  }

  // The chosen picture travels from where you clicked it to the front.
  useLayoutEffect(() => {
    const a = flight.current;
    flight.current = null;
    if (!a || !main.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const b = main.current.getBoundingClientRect();
    main.current.animate(
      [{ transformOrigin: "0 0", transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` },
        { transformOrigin: "0 0", transform: "none" }],
      { duration: 620, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
  }, [active, stops]);

  // Drifting by itself: avoid repeating the last kind of step.
  useEffect(() => {
    if (!auto) return;
    if (ended) return setAuto(false);
    if (!steps?.length) return;
    const timer = setTimeout(() => {
      const fresh = steps.filter((s) => s.move !== stop?.move);
      const choice = (fresh.length ? fresh : steps)[Math.floor(Math.random() * (fresh.length || steps.length))];
      take(choice, document.querySelector(`[data-step="${CSS.escape(choice.image.id)}"]`));
    }, PAUSE);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, steps, active]);

  if (!stop) return <Begin onBegin={begin} from={from} />;

  const { image } = stop;
  return (
    <main className="current">
      <section className="here" aria-label="Where you are">
        <div className="frame">
          <div className="pic" ref={main} style={{ "--a": image.aspect } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={image.id} src={image.large} alt={image.title} referrerPolicy="no-referrer" style={{ backgroundImage: `url("${image.thumb}")` }} />
          </div>
        </div>
        <div className="about">
          <h1>{image.title}</h1>
          <p>{image.credit && <>{image.credit} · </>}<a href={image.pageUrl} target="_blank" rel="noreferrer">{image.source}</a></p>
        </div>
      </section>

      <section key={active} className="ways" aria-label="Ways on" aria-busy={!steps && !error && !ended}>
        {ended ? (
          <p className="hush">Twenty steps. Save the trail, or go back to any stop and branch.</p>
        ) : error ? (
          <p className="hush" role="alert">{error} <button type="button" onClick={() => setAgain((n) => n + 1)}>Try again</button></p>
        ) : !steps ? (
          <p className="hush" role="status">Looking for ways on</p>
        ) : (
          steps.map((s, i) => (
            <button key={`${active}-${s.image.id}`} type="button" className="way" style={{ animationDelay: `${i * 70}ms` }}
              onClick={(e) => { setAuto(false); take(s, e.currentTarget.querySelector(".pic")); }}>
              <span className="frame">
                <span className="pic" data-step={s.image.id} style={{ "--a": s.image.aspect } as React.CSSProperties}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.image.thumb} alt={s.image.title} referrerPolicy="no-referrer" />
                </span>
              </span>
              <span className="label">
                <strong>{s.stays}</strong>
                <span>{s.changes}</span>
                {/colour/.test(s.move) && (
                  <span className="swatches" aria-hidden>{s.image.swatches.map((c, n) => <i key={n} style={{ background: c }} />)}</span>
                )}
                <small>{s.image.source}</small>
              </span>
            </button>
          ))
        )}
      </section>

      <footer>
        <div className="bar">
          <span>{depth ? `Step ${depth} of ${LONGEST}` : "Start"}</span>
          <button type="button" disabled={ended} aria-pressed={auto} onClick={() => setAuto(!auto)}>{auto ? "Stop drifting" : "Let it drift"}</button>
        </div>
        <TrailMap stops={stops} active={active} onGo={go} />
        <Saver
          what="trail" path="/t/" suggestion={`From ${stops[0].image.title}`} saved={saved} parent={parent} blocked={stops.length < 2}
          save={async (name) => {
            setAuto(false);
            return (await post<{ id: string }>("/api/trails", {
              name, active, parentId: parent?.id, stops: stops.map((s) => ({ id: s.image.id, parent: s.parent })),
            })).id;
          }}
          onSaved={(t) => { setSaved(t); history.replaceState(null, "", `/t/${t.id}`); document.title = t.name; }}
        >
          <Nav here="Current" />
        </Saver>
      </footer>
    </main>
  );
}

/** The first screen: one image, from a file or a link. */
function Begin({ onBegin, from }: { onBegin: (i: TrailImage) => void; from?: string }) {
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const shelf = useRef<HTMLInputElement>(null);
  const [origin, setOrigin] = useState("");
  const [added, setAdded] = useState("");

  const start = useCallback(async (work: () => Promise<TrailImage>) => {
    setBusy(true);
    setNote("Opening the image");
    try { onBegin(await work()); } catch (e) { setNote((e as Error).message); }
    setBusy(false);
  }, [onBegin]);

  useEffect(() => {
    if (from) start(() => post<TrailImage>("/api/start", { id: from }));
  }, [from, start]);

  async function add(files: FileList | File[], source = "") {
    const body = new FormData();
    [...files].forEach((f) => body.append("file", f));
    body.append("link", source);
    return post<{ images: TrailImage[]; skipped: number }>("/api/library", body);
  }
  const open = (files: FileList | null) => {
    if (files?.length) start(async () => (await add(files)).images[0]);
  };

  return (
    <main className="start begin"
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); open(e.dataTransfer.files); }}
      onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); open(e.clipboardData.files); } }}>
      <Nav here="Current" />
      <div className="first">
        <button type="button" className={`drop${over ? " over" : ""}`} disabled={busy} onClick={() => file.current?.click()}>Start with an image</button>
        <form onSubmit={(e) => { e.preventDefault(); if (link.trim()) start(() => post<TrailImage>("/api/start", { link })); }}>
          <input type="text" inputMode="url" aria-label="Link to an Are.na image or a Met object" placeholder="or paste an Are.na or Met link" value={link} onChange={(e) => setLink(e.target.value)} />
          <button className="primary" disabled={busy || !link.trim()}>Go</button>
        </form>
        <p role="status">{note}</p>
      </div>
      <section className="shelf">
        <h2>Add your own images to the library</h2>
        <p>Current can drift into them. If they came from somewhere, like Cosmos or a designer’s site, add the link so it’s credited.</p>
        <div>
          <input type="text" inputMode="url" aria-label="Where the images came from" placeholder="Source link, if there is one" value={origin} onChange={(e) => setOrigin(e.target.value)} />
          <button type="button" disabled={busy} onClick={() => shelf.current?.click()}>Choose images</button>
        </div>
        <p role="status">{added}</p>
      </section>
      <input ref={file} type="file" accept="image/*" hidden aria-label="Starting image" onChange={(e) => { open(e.target.files); }} />
      <input ref={shelf} type="file" accept="image/*" multiple hidden aria-label="Images for the library"
        onChange={async (e) => {
          const input = e.target;
          if (!input.files?.length) return;
          setAdded("Adding");
          try {
            const r = await add(input.files, origin);
            setAdded(`Added ${r.images.length} ${r.images.length === 1 ? "image" : "images"}${r.skipped ? `. ${r.skipped} couldn’t be read` : ""}.`);
          } catch (err) { setAdded((err as Error).message); }
          input.value = "";
        }} />
    </main>
  );
}
