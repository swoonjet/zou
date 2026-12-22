"use client";
import { useCallback, useSyncExternalStore } from "react";

const EVENT = "detour-remember";

/** Like useState, but kept in this browser and shared by everything on the page. */
export function useRemembered<T>(key: string, empty: T): [T, (v: T) => void] {
  const raw = useSyncExternalStore(
    (changed) => {
      window.addEventListener("storage", changed);
      window.addEventListener(EVENT, changed);
      return () => { window.removeEventListener("storage", changed); window.removeEventListener(EVENT, changed); };
    },
    () => { try { return localStorage.getItem(key); } catch { return null; } },
    () => null,
  );
  let value = empty;
  try { if (raw) value = JSON.parse(raw) as T; } catch { /* damaged: start fresh */ }
  const set = useCallback((v: T) => {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage is full or off */ }
    window.dispatchEvent(new Event(EVENT));
  }, [key]);
  return [value, set];
}
