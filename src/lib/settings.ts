// Small per-browser preferences and the trip in progress.

import type { Spot } from "./types";

const STREET_VIEW_KEY = "routePlanner.streetViewInApp";
const TRIP_KEY = "routePlanner.trip";

/**
 * Whether Street View opens inside the app. Off by default: the interactive
 * panorama needs a key with billing, and on a key without it (Google's free
 * Demo Key) opening one makes Google disable the map on the page as well.
 */
export function streetViewInApp(): boolean {
  try {
    return localStorage.getItem(STREET_VIEW_KEY) === "1";
  } catch {
    return false;
  }
}

export function setStreetViewInApp(on: boolean): void {
  try {
    if (on) localStorage.setItem(STREET_VIEW_KEY, "1");
    else localStorage.removeItem(STREET_VIEW_KEY);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
}

export interface Trip {
  origin: Spot | null;
  destination: Spot | null;
}

/** The trip survives a page reload within the same tab. */
export function loadTrip(): Trip {
  try {
    const raw = sessionStorage.getItem(TRIP_KEY);
    if (raw) {
      const trip = JSON.parse(raw) as Trip;
      return { origin: trip.origin ?? null, destination: trip.destination ?? null };
    }
  } catch {
    /* unreadable: start fresh */
  }
  return { origin: null, destination: null };
}

export function saveTrip(trip: Trip): void {
  try {
    sessionStorage.setItem(TRIP_KEY, JSON.stringify(trip));
  } catch {
    /* storage unavailable */
  }
}
