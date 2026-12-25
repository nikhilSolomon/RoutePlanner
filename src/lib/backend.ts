// The planner talks to a Backend, so the same UI runs on live Google data
// or on the built-in sample trip (demo mode, no key needed).

import {
  fetchPlaceDetails,
  newSessionToken,
  searchParkingNear,
  suggestPlaces,
  type Suggestion,
} from "./places";
import { computeRoutes } from "./routes";
import {
  spotKey,
  type LatLng,
  type Mode,
  type ParkingPlace,
  type PlaceDetails,
  type RouteOption,
  type Spot,
} from "./types";

export interface Backend {
  /** False for the sample-data demo. */
  live: boolean;
  suggest(input: string, bias?: LatLng): Promise<Suggestion[]>;
  routes(
    origin: Spot,
    destination: Spot,
    mode: Mode,
    departAt: Date | null,
    signal: AbortSignal,
  ): Promise<RouteOption[]>;
  details(placeId: string): Promise<PlaceDetails>;
  parking(center: LatLng): Promise<ParkingPlace[]>;
}

const STORE_PREFIX = "routePlanner.cache.v1.";

/**
 * Finished results kept in the tab's session storage, so reloading the page
 * within their lifetime asks Google for nothing. Closing the tab clears them.
 */
function stored<T>(name: string, maxAgeMs: number, maxEntries: number) {
  type Entries = Record<string, { at: number; value: T }>;
  const storageKey = STORE_PREFIX + name;
  let entries: Entries = {};
  try {
    entries = JSON.parse(sessionStorage.getItem(storageKey) ?? "{}") as Entries;
  } catch {
    /* unreadable or unavailable: start empty */
  }
  return {
    get(key: string): { at: number; value: T } | undefined {
      const hit = entries[key];
      return hit && Date.now() - hit.at < maxAgeMs ? hit : undefined;
    },
    set(key: string, value: T): void {
      entries[key] = { at: Date.now(), value };
      const fresh = Object.entries(entries)
        .filter(([, e]) => Date.now() - e.at < maxAgeMs)
        .sort(([, a], [, b]) => b.at - a.at)
        .slice(0, maxEntries);
      entries = Object.fromEntries(fresh);
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(entries));
      } catch {
        // Full or unavailable: carry on with the in-memory copy alone.
        try {
          sessionStorage.removeItem(storageKey);
        } catch {
          /* nothing more to do */
        }
      }
    },
  };
}

/**
 * Remembers results so going back to a place or a route already looked up,
 * or reloading the page, costs no Google request. Failed lookups are
 * forgotten so they can be retried.
 */
function remember<T>(name: string, maxAgeMs: number, maxEntries: number) {
  const cache = new Map<string, { at: number; value: Promise<T> }>();
  const kept = stored<T>(name, maxAgeMs, maxEntries);
  return (key: string, load: () => Promise<T>): Promise<T> => {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < maxAgeMs) return hit.value;
    const earlier = kept.get(key);
    if (earlier) {
      const value = Promise.resolve(earlier.value);
      cache.set(key, { at: earlier.at, value });
      return value;
    }
    const value = load();
    cache.set(key, { at: Date.now(), value });
    value.then(
      (result) => kept.set(key, result),
      () => {
        if (cache.get(key)?.value === value) cache.delete(key);
      },
    );
    return value;
  };
}

export function liveBackend(apiKey: string): Backend {
  // One autocomplete session runs from the first keystroke to the pick.
  let token: google.maps.places.AutocompleteSessionToken | null = null;

  const HOUR = 60 * 60 * 1000;
  const detailsCache = remember<PlaceDetails>("details", HOUR, 12);
  const parkingCache = remember<ParkingPlace[]>("parking", HOUR, 12);
  // Traffic moves, so "leave now" routes are only reused for a few minutes.
  // Route lines are bulky, so only the last two trips' worth are kept.
  const routesCache = remember<RouteOption[]>("routes", 5 * 60 * 1000, 10);

  return {
    live: true,
    async suggest(input, bias) {
      token ??= newSessionToken();
      const items = await suggestPlaces(input, token, bias);
      return items.map((item) => ({
        ...item,
        resolve: async () => {
          const spot = await item.resolve();
          token = null;
          return spot;
        },
      }));
    },
    // Shared lookups are not tied to one caller's abort signal; a caller that
    // has moved on simply ignores the answer.
    routes: (origin, destination, mode, departAt) =>
      routesCache(
        [spotKey(origin), spotKey(destination), mode, departAt?.toISOString() ?? "now"].join("|"),
        () => computeRoutes(apiKey, origin, destination, mode, departAt),
      ),
    details: (placeId) => detailsCache(placeId, () => fetchPlaceDetails(placeId)),
    parking: (center) =>
      parkingCache(`${center.lat.toFixed(5)},${center.lng.toFixed(5)}`, () =>
        searchParkingNear(center),
      ),
  };
}
