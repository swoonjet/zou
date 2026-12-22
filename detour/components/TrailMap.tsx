"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Stop } from "@/lib/types.ts";
import { arrange, pathTo } from "@/lib/tree.ts";

type Props = { stops: Stop[]; active: number; onGo: (i: number, from: HTMLElement) => void };

/** The whole trail, branches and all. Thumbnails shrink so it keeps fitting. */
export function TrailMap({ stops, active, onGo }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const { spots, rows, cols } = useMemo(() => arrange(stops), [stops]);
  const path = useMemo(() => new Set(pathTo(stops, active)), [stops, active]);
  const small = width < 700;
  const pitch = Math.max(small ? 40 : 34, Math.min(small ? 52 : 76, (width - 4) / Math.max(cols, small ? 1 : 12), (small ? 110 : 160) / rows));
  const size = pitch * 0.8;
  const at = (i: number) => ({ x: spots[i].col * pitch, y: spots[i].row * pitch });

  // Keep the current stop in sight when the trail is longer than the screen.
  useEffect(() => {
    const { x, y } = at(active);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current!.scrollTo({ left: x - width / 2, top: y - pitch, behavior: still ? "auto" : "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, stops, width]);

  return (
    <div ref={box} className="trail" role="group" aria-label="Trail">
      <div style={{ width: cols * pitch, height: rows * pitch }}>
        <svg width={cols * pitch} height={rows * pitch} aria-hidden>
          {stops.map((s, i) => {
            if (s.parent === null) return null;
            const a = at(s.parent), b = at(i), h = size / 2;
            return (
              <path key={i} className={path.has(i) ? "on" : ""}
                d={a.y === b.y ? `M${a.x + h} ${a.y + h}H${b.x + h}` : `M${a.x + h} ${a.y + h}V${b.y + h}H${b.x + h}`} />
            );
          })}
        </svg>
        {width > 0 && stops.map((s, i) => (
          <button
            key={i} type="button" className={path.has(i) ? "on" : ""} aria-current={i === active ? "step" : undefined}
            aria-label={`Go to step ${spots[i].col}: ${s.image.title}`} title={s.stays ? `${s.stays}, ${s.changes}` : "Start"}
            style={{ width: size, height: size, transform: `translate(${at(i).x}px, ${at(i).y}px)` }}
            onClick={(e) => onGo(i, e.currentTarget)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image.thumb} alt="" referrerPolicy="no-referrer" />
          </button>
        ))}
      </div>
    </div>
  );
}
