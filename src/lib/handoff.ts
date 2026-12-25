import { haversine } from "./format";
import type { LatLng, Mode, RouteOption, Spot } from "./types";

const GOOGLE_MAPS_MODE: Record<Mode, string> = {
  DRIVE: "driving",
  TWO_WHEELER: "two-wheeler",
  TRANSIT: "transit",
  BICYCLE: "bicycling",
  WALK: "walking",
};

/** Up to `count` points spread evenly along a path. */
function sample(path: LatLng[], count: number): LatLng[] {
  if (path.length <= count) return path;
  const step = (path.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => path[Math.round(i * step)]);
}

/**
 * The point on `chosen` that lies farthest from `usual`: the stretch of road
 * that makes the chosen route a different route. Null when the two never
 * part by a meaningful distance.
 */
export function partingPoint(chosen: RouteOption, usual: RouteOption): LatLng | null {
  const theirs = sample(usual.path, 150);
  let best: LatLng | null = null;
  let bestGap = 150; // metres; closer than this is the same road
  for (const point of sample(chosen.path, 150)) {
    let gap = Infinity;
    for (const other of theirs) {
      gap = Math.min(gap, haversine(point, other));
      if (gap < bestGap) break;
    }
    if (gap > bestGap) {
      bestGap = gap;
      best = point;
    }
  }
  return best;
}

export interface Handoff {
  url: string;
  /** True when a pass-through stop was added to hold Google Maps to the route. */
  pinned: boolean;
}

/**
 * A Google Maps link that starts directions for this trip.
 *
 * Google Maps picks its own route, which is the first one it gave us. To make
 * it follow another of the routes, the link adds one stop on the stretch of
 * road that sets that route apart. Transit cannot take stops.
 */
export function googleMapsHandoff(
  origin: Spot,
  target: Spot,
  mode: Mode,
  chosen: RouteOption | undefined,
  routes: RouteOption[],
): Handoff {
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.location.lat},${origin.location.lng}`,
    destination: `${target.location.lat},${target.location.lng}`,
    travelmode: GOOGLE_MAPS_MODE[mode],
  });
  if (origin.placeId) params.set("origin_place_id", origin.placeId);
  if (target.placeId) params.set("destination_place_id", target.placeId);

  const usual = routes[0];
  const via =
    chosen && usual && chosen.id !== usual.id && mode !== "TRANSIT"
      ? partingPoint(chosen, usual)
      : null;
  if (via) params.set("waypoints", `${via.lat.toFixed(6)},${via.lng.toFixed(6)}`);

  return { url: `https://www.google.com/maps/dir/?${params}`, pinned: via !== null };
}
