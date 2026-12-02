"use client";
// Bu tarayıcıda oluşturulan kitlerin kısa listesi (localStorage; sunucuya gitmez).
// Ana sayfadaki "Son kitlerin" listesi buradan beslenir.
import { useSyncExternalStore } from "react";

export interface RecentKit {
  id: string;
  name: string;
  platform: string;
  price: number | null;
  rating: number | null;
  imageUrl?: string;
  status: "running" | "done" | "error";
  updatedAt: number;
}

const KEY = "builders:kits";
const EVENT = "builders:storage";
const EMPTY: RecentKit[] = [];

function read(): RecentKit[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RecentKit[]) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function write(list: RecentKit[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(EVENT));
  } catch {}
}

// useSyncExternalStore aynı içerik için aynı referansı ister (yoksa sonsuz render).
let cache: { raw: string | null; value: RecentKit[] } = { raw: null, value: EMPTY };
function snapshot(): RecentKit[] {
  const raw = window.localStorage.getItem(KEY);
  if (raw !== cache.raw) cache = { raw, value: read() };
  return cache.value;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useRecentKits(): RecentKit[] {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

export function saveRecentKit(k: RecentKit) {
  write([k, ...read().filter((x) => x.id !== k.id)].slice(0, 50));
}

export function removeRecentKit(id: string) {
  write(read().filter((x) => x.id !== id));
}
