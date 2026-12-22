"use client";
import { useRef, useState } from "react";
import type { Ingredient } from "@/lib/types.ts";

type Props = {
  value: Ingredient | null;
  onChange: (v: Ingredient | null) => void;
  label: string;
  placeholder: string;
  autoFocus?: boolean;
};

/** One side of a collision: type words, or choose, drop or paste an image. */
export function IngredientInput({ value, onChange, label, placeholder, autoFocus }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const [over, setOver] = useState(false);

  async function take(f: File | undefined | null) {
    if (!f) return;
    setNote("Adding image…");
    try {
      const body = new FormData();
      body.append("file", f);
      const res = await fetch("/api/upload", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) return setNote(data.message);
      setNote("");
      onChange({ kind: "image", uploadId: data.uploadId, label: f.name.replace(/\.[^.]+$/, "") || "Image" });
    } catch {
      setNote("The image didn't upload. Try again.");
    }
  }

  return (
    <div
      className={`ingredient${over ? " over" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}
    >
      {value?.kind === "image" ? (
        <div className="picked">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/uploads/${value.uploadId}`} alt={value.label} />
          <button type="button" className="quiet" onClick={() => onChange(null)}>Remove</button>
        </div>
      ) : (
        <>
          <input
            type="text" aria-label={label} placeholder={placeholder} autoFocus={autoFocus} maxLength={200}
            autoComplete="off" enterKeyHint="go"
            value={value?.text ?? ""}
            onChange={(e) => { setNote(""); onChange(e.target.value ? { kind: "text", text: e.target.value } : null); }}
            onPaste={(e) => {
              const f = e.clipboardData.files[0];
              if (f) { e.preventDefault(); take(f); }
            }}
          />
          <button type="button" className="quiet" onClick={() => file.current?.click()}>
            {note || "Use an image"}
          </button>
        </>
      )}
      <input ref={file} type="file" accept="image/*" hidden aria-label={`${label}: image file`}
        onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
