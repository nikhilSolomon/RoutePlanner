// Places and trips kept in this browser, so a regular trip is one tap and
// costs no search or lookup requests.

import { useSyncExternalStore } from "react";
import { spotKey, type Spot } from "./types";

export type SavedKind = "home" | "work" | "star";

export const KIND_LABEL: Record<SavedKind, string> = {
  home: "Home",
  work: "Work",
  star: "Saved",
};

export interface SavedPlace {
  kind: SavedKind;
  spot: Spot;
}

export interface RecentTrip {
  origin: Spot;
  destination: Spot;
}

export interface Saved {
  places: SavedPlace[];
  /** Places picked lately, newest first. */
  recent: Spot[];
  /** Trips looked up lately, newest first. */
  trips: RecentTrip[];
}

const KEY = "routePlanner.saved";
const MAX_RECENT = 6;
const MAX_TRIPS = 5;
const EMPTY: Saved = { places: [], recent: [], trips: [] };

function read(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Partial<Saved>;
      return {
        places: stored.places ?? [],
        recent: stored.recent ?? [],
        trips: stored.trips ?? [],
      };
    }
  } catch {
    /* unreadable: start empty */
  }
  return EMPTY;
}

let saved = read();
const listeners = new Set<() => void>();

function write(next: Saved): void {
  saved = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: kept for this page only */
  }
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    saved = read();
    listeners.forEach((l) => l());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSaved(): Saved {
  return useSyncExternalStore(subscribe, () => saved);
}

const same = (a: Spot, b: Spot) => spotKey(a) === spotKey(b);
const sameTrip = (a: RecentTrip, b: RecentTrip) =>
  same(a.origin, b.origin) && same(a.destination, b.destination);

/** How a place is saved, if it is. */
export function savedKind(all: Saved, spot: Spot): SavedKind | undefined {
  return all.places.find((p) => same(p.spot, spot))?.kind;
}

/** Saves a place. There is one Home and one Work; saving another replaces it. */
export function savePlace(spot: Spot, kind: SavedKind): void {
  const others = saved.places.filter(
    (p) => !same(p.spot, spot) && (kind === "star" || p.kind !== kind),
  );
  const order: SavedKind[] = ["home", "work", "star"];
  const places = [...others, { kind, spot }].sort(
    (a, b) => order.indexOf(a.kind) - order.indexOf(b.kind),
  );
  write({ ...saved, places });
}

export function forgetPlace(spot: Spot): void {
  write({ ...saved, places: saved.places.filter((p) => !same(p.spot, spot)) });
}

/** Notes a place the user picked. Only real places: "my location" goes stale. */
export function recordPlace(spot: Spot): void {
  if (!spot.placeId) return;
  if (saved.recent[0] && same(saved.recent[0], spot)) return;
  const recent = [spot, ...saved.recent.filter((s) => !same(s, spot))].slice(0, MAX_RECENT);
  write({ ...saved, recent });
}

export function recordTrip(origin: Spot, destination: Spot): void {
  if (!origin.placeId || !destination.placeId) return;
  const trip = { origin, destination };
  if (saved.trips[0] && sameTrip(saved.trips[0], trip)) return;
  const trips = [trip, ...saved.trips.filter((t) => !sameTrip(t, trip))].slice(0, MAX_TRIPS);
  write({ ...saved, trips });
}

export function forgetTrip(trip: RecentTrip): void {
  write({ ...saved, trips: saved.trips.filter((t) => !sameTrip(t, trip)) });
}
