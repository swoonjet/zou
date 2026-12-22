"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlacedImage } from "@/lib/types.ts";
import { layout } from "@/lib/layout.ts";

type Props = {
  images: PlacedImage[];
  position: number; // 0..1 along the line
  onPosition: (p: number) => void;
  onOpen: (image: PlacedImage) => void;
};
type Spot = { x: number; y: number };

const clamp = (x: number) => Math.min(1, Math.max(0, x));

export function CollisionMap({ images, position, onPosition, onOpen }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const nodes = useRef(new Map<string, HTMLElement>());
  const now = useRef({ camera: position, spots: new Map<string, Spot>() });
  const latest = useRef({ position, onPosition });
  latest.current = { position, onPosition };
  const wake = useRef(() => {});

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(stage.current!);
    return () => watch.disconnect();
  }, []);

  const { boxes, span } = useMemo(
    () => (size.w && size.h ? layout(images, size.w, size.h) : { boxes: [], span: 1 }),
    [images, size],
  );

  // One loop moves everything: the view along the line, and images to new places.
  useEffect(() => {
    if (!boxes.length) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const old = now.current.spots;
    const spots = new Map<string, Spot>();
    images.forEach((img, i) => {
      // New images start on the centre line and spread out from there.
      spots.set(img.id, old.get(img.id) ?? { x: span / 2, y: (size.h - boxes[i].h) / 2 });
    });
    now.current.spots = spots;

    let frame = 0;
    let last = 0;
    const tick = (time: number) => {
      const dt = last ? Math.min(50, time - last) : 16;
      last = time;
      const ease = still ? 1 : 1 - Math.exp(-dt / 130);
      const n = now.current;
      let moving = Math.abs(latest.current.position - n.camera);
      n.camera += (latest.current.position - n.camera) * (moving < 0.0002 ? 1 : ease);
      const centre = n.camera * span;
      images.forEach((img, i) => {
        const node = nodes.current.get(img.id);
        const box = boxes[i];
        const s = spots.get(img.id)!;
        const gap = Math.max(Math.abs(box.x - s.x), Math.abs(box.y - s.y));
        s.x += (box.x - s.x) * (gap < 0.3 ? 1 : ease);
        s.y += (box.y - s.y) * (gap < 0.3 ? 1 : ease);
        moving = Math.max(moving, gap < 0.3 ? 0 : 1);
        if (!node) return;
        // Whatever is in front of you is full size; the rest falls back a little.
        const away = Math.min(1, Math.abs(s.x + box.w / 2 - centre) / (size.w * 0.75));
        node.style.transform = `translate3d(${s.x - centre + size.w / 2}px, ${s.y}px, 0) scale(${1 - 0.3 * away * away})`;
      });
      if (moving > 0.0002) frame = requestAnimationFrame(tick);
      else { frame = 0; last = 0; }
    };
    wake.current = () => { if (!frame) frame = requestAnimationFrame(tick); };
    wake.current();
    return () => { cancelAnimationFrame(frame); wake.current = () => {}; };
  }, [images, boxes, span, size]);

  useEffect(() => wake.current(), [position]);

  // Drag, swipe or scroll to move along the line.
  const drag = useRef({ x: 0, from: 0, id: -1, moved: false });
  useEffect(() => {
    const el = stage.current!;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // leave pinch zoom alone
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      latest.current.onPosition(clamp(latest.current.position + (d * (e.deltaMode ? 20 : 1)) / span));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [span]);

  const inOrder = useMemo(() => images.map((img, i) => ({ img, i })).sort((a, b) => a.img.t - b.img.t), [images]);

  return (
    <div
      ref={stage} className="stage"
      onPointerDown={(e) => { if (e.button === 0) drag.current = { x: e.clientX, from: position, id: e.pointerId, moved: false }; }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d.id !== e.pointerId) return;
        const dx = e.clientX - d.x;
        if (!d.moved && Math.abs(dx) > 6) { d.moved = true; stage.current!.setPointerCapture(e.pointerId); }
        if (d.moved) onPosition(clamp(d.from - dx / span));
      }}
      onPointerUp={() => { drag.current.id = -1; }}
      onPointerCancel={() => { drag.current.id = -1; }}
      onClickCapture={(e) => { if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); drag.current.moved = false; } }}
      onDragStart={(e) => e.preventDefault()}
    >
      {boxes.length > 0 && inOrder.map(({ img, i }) => (
        <figure
          key={img.id} style={{ width: boxes[i].w }}
          ref={(n) => { if (n) nodes.current.set(img.id, n); else nodes.current.delete(img.id); }}
        >
          <button
            type="button" style={{ height: boxes[i].h }} aria-label={`Open ${img.title}`}
            onClick={() => onOpen(img)}
            onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onPosition(clamp((boxes[i].x + boxes[i].w / 2) / span)); }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.thumb} alt="" draggable={false} referrerPolicy="no-referrer"
              onLoad={(e) => e.currentTarget.classList.add("in")}
              ref={(n) => { if (n?.complete) n.classList.add("in"); }} />
          </button>
          <figcaption>
            <a href={img.pageUrl} target="_blank" rel="noreferrer" tabIndex={-1}>{img.source}</a>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
