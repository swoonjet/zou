"use client";
import { useState } from "react";

type Named = { id: string; name: string };
type Props = {
  what: "recipe" | "trail";
  path: "/r/" | "/t/";
  suggestion: string;
  saved: Named | null;
  parent?: Named;
  blocked: boolean;
  /** Saves under this name and answers with the new id. Throws an Error with a message to show. */
  save: (name: string) => Promise<string>;
  onSaved: (r: Named) => void;
  children?: React.ReactNode;
};

export async function post<T>(url: string, body: unknown): Promise<T> {
  const init = body instanceof FormData ? { body } : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const res = await fetch(url, { method: "POST", ...init }).catch(() => {
    throw new Error("Couldn't reach the app's server. Check it's still running, then try again.");
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ?? "Something went wrong. Try again.");
  return data as T;
}

export function Saver({ what, path, suggestion, saved, parent, blocked, save, onSaved, children }: Props) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const id = await save(name);
      setNaming(false);
      setNote("");
      onSaved({ id, name: name.trim() });
    } catch (err) {
      setNote((err as Error).message);
    }
  }
  async function copy() {
    const url = `${location.origin}${path}${saved!.id}`;
    try { await navigator.clipboard.writeText(url); setNote("Link copied"); }
    catch { setNote(url); } // some browsers block copying, so show it instead
  }

  return (
    <div className="saver">
      <div className="named">
        {children}
        {saved && <strong>{saved.name}</strong>}
        {parent && <span>from <a href={`${path}${parent.id}`}>{parent.name}</a></span>}
      </div>
      {note && <span role="status" className="note">{note}</span>}
      {saved ? (
        <button type="button" onClick={copy}>Copy link</button>
      ) : naming ? (
        <form onSubmit={submit}>
          <input type="text" aria-label={`Name this ${what}`} value={name} maxLength={120} autoFocus
            onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setNaming(false); }} />
          <button disabled={!name.trim() || blocked}>Save</button>
        </form>
      ) : (
        <button type="button" disabled={blocked} onClick={() => { setName(suggestion.slice(0, 120)); setNote(""); setNaming(true); }}>Save {what}</button>
      )}
    </div>
  );
}
