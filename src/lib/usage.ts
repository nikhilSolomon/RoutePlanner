// A running count of the Google requests this browser has made today, shown
// against the daily caps set on the Google project. It is the app's own tally:
// requests made from another browser or device are not in it, and Google's
// console (Google Maps Platform > Quotas) has the exact figures.

import { useSyncExternalStore } from "react";

export type Meter =
  | "routes"
  | "places"
  | "parking"
  | "photos"
  | "search"
  | "maps"
  | "streetView";

/**
 * Daily caps, matching the quotas set in the Google Cloud console. Change
 * them here when they are changed there. Null means Google offers no cap.
 *
 * Routes is 80 because that is the most that keeps a 31-day month inside the
 * 1,000 free car and motorbike requests (two of every five). The setup guide
 * recommends the same numbers.
 */
export const METERS: { id: Meter; label: string; cap: number | null; what: string }[] = [
  { id: "routes", label: "Routes", cap: 80, what: "Five per trip search, one for each way of travelling. Choosing a car park searches again, plus one for the walk from it." },
  { id: "places", label: "Place lookups", cap: 32, what: "One when you pick a search result, one for the destination's details." },
  { id: "parking", label: "Parking searches", cap: 32, what: "One per destination." },
  { id: "photos", label: "Photos", cap: 32, what: "One per photo shown." },
  { id: "search", label: "Search as you type", cap: 300, what: "One per pause while typing a place." },
  { id: "maps", label: "Map loads", cap: 300, what: "One each time the page loads." },
  { id: "streetView", label: "Street View", cap: null, what: "One each time the app opens with Street View set to show in this app. Google has no daily cap for it." },
];

type Counts = Partial<Record<Meter, number>>;

export interface Usage {
  /** The day the counts belong to, in Pacific time, which is when Google resets. */
  day: string;
  counts: Counts;
}

const KEY = "routePlanner.usage";
const PACIFIC = "America/Los_Angeles";

function pacificDay(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: PACIFIC }).format(now);
}

function read(): Usage {
  const day = pacificDay();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Usage;
      if (stored.day === day && stored.counts) return stored;
    }
  } catch {
    /* unreadable: start the day fresh */
  }
  return { day, counts: {} };
}

let usage = read();
const listeners = new Set<() => void>();
const counted = new Set<string>();

function publish(next: Usage): void {
  usage = next;
  listeners.forEach((fn) => fn());
}

/** Adds to today's tally for one kind of request. */
export function count(meter: Meter, by = 1): void {
  // Read again first: another tab of the app may have counted since.
  const now = read();
  const next = {
    day: now.day,
    counts: { ...now.counts, [meter]: (now.counts[meter] ?? 0) + by },
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: the tally lasts for this page only */
  }
  publish(next);
}

/** Counts a request once per page, e.g. an image the browser then caches. */
export function countOnce(meter: Meter, id: string): void {
  const key = `${meter}:${id}`;
  if (counted.has(key)) return;
  counted.add(key);
  count(meter);
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) publish(read());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshot(): Usage {
  // Roll over to a new day without waiting for the next request.
  if (usage.day !== pacificDay()) usage = { day: pacificDay(), counts: {} };
  return usage;
}

export function useUsage(): Usage {
  return useSyncExternalStore(subscribe, snapshot);
}

/** When Google's daily counters next reset: midnight Pacific time. */
export function nextReset(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const elapsed = part("hour") * 3600 + part("minute") * 60 + part("second");
  return new Date(now.getTime() + (86_400 - elapsed) * 1000);
}
