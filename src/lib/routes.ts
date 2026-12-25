// Google Routes API (REST), called straight from the browser.
// One request per travel mode; each returns the best route plus alternatives.

import { count } from "./usage";
import { decodePolyline } from "./format";
import type {
  Mode,
  RouteOption,
  Spot,
  TrafficSpan,
  TrafficSpeed,
  TransitLeg,
} from "./types";

const ENDPOINT = "https://routes.googleapis.com/directions/v2:computeRoutes";

const BASE_FIELDS = [
  "routes.distanceMeters",
  "routes.duration",
  "routes.staticDuration",
  "routes.description",
  "routes.routeLabels",
  "routes.warnings",
  "routes.polyline.encodedPolyline",
];
const TRAFFIC_FIELDS = ["routes.travelAdvisory.speedReadingIntervals"];
const TRANSIT_FIELDS = [
  "routes.travelAdvisory.transitFare",
  "routes.legs.steps.travelMode",
  "routes.legs.steps.staticDuration",
  "routes.legs.steps.transitDetails",
];

const TRAFFIC_MODES: Mode[] = ["DRIVE", "TWO_WHEELER"];

export class RoutesError extends Error {
  /** "setup" = the key or project needs fixing; "none" = no route for this mode. */
  kind: "setup" | "none" | "other";
  constructor(message: string, kind: "setup" | "none" | "other" = "other") {
    super(message);
    this.kind = kind;
  }
}

function waypoint(spot: Spot) {
  if (spot.placeId) return { placeId: spot.placeId };
  return {
    location: {
      latLng: { latitude: spot.location.lat, longitude: spot.location.lng },
    },
  };
}

function seconds(value: unknown): number {
  if (typeof value !== "string") return 0;
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

function parseTransit(route: any): TransitLeg[] {
  const legs: TransitLeg[] = [];
  for (const leg of route.legs ?? []) {
    for (const step of leg.steps ?? []) {
      const dur = seconds(step.staticDuration);
      const td = step.transitDetails;
      if (td) {
        const line = td.transitLine ?? {};
        legs.push({
          kind: "ride",
          line: line.nameShort || line.name || line.vehicle?.name?.text,
          vehicle: line.vehicle?.type,
          color: line.color,
          textColor: line.textColor,
          from: td.stopDetails?.departureStop?.name,
          to: td.stopDetails?.arrivalStop?.name,
          stops: td.stopCount,
          headsign: td.headsign,
          durationSec: dur,
        });
      } else {
        const last = legs[legs.length - 1];
        if (last && last.kind === "walk") last.durationSec += dur;
        else legs.push({ kind: "walk", durationSec: dur });
      }
    }
  }
  // Drop walks too short to matter (crossing a platform).
  return legs.filter((l) => l.kind === "ride" || l.durationSec >= 60);
}

function parseTraffic(route: any, pointCount: number): TrafficSpan[] {
  const intervals: any[] = route.travelAdvisory?.speedReadingIntervals ?? [];
  return intervals
    .map((it) => ({
      start: it.startPolylinePointIndex ?? 0,
      end: it.endPolylinePointIndex ?? pointCount - 1,
      speed: (it.speed ?? "NORMAL") as TrafficSpeed,
    }))
    .filter((s) => s.end > s.start);
}

function parseFare(route: any): string | undefined {
  const fare = route.travelAdvisory?.transitFare;
  if (!fare?.currencyCode) return undefined;
  const amount = Number(fare.units ?? 0) + Number(fare.nanos ?? 0) / 1e9;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: fare.currencyCode,
    }).format(amount);
  } catch {
    return `${amount} ${fare.currencyCode}`;
  }
}

function friendlyError(status: number, body: any): RoutesError {
  const message: string = body?.error?.message ?? "";
  const code: string = body?.error?.status ?? "";
  if (
    status === 403 ||
    code === "PERMISSION_DENIED" ||
    /API key|not been used|disabled|billing/i.test(message)
  ) {
    return new RoutesError(
      /billing/i.test(message)
        ? "Google rejected the request: billing is not enabled on this key's project."
        : "Google rejected the request. Make sure the Routes API is enabled for this key and that the key allows this site.",
      "setup",
    );
  }
  if (status === 429 || code === "RESOURCE_EXHAUSTED") {
    return new RoutesError("The daily route limit set for this key was reached. It resets at midnight Pacific time.");
  }
  if (status === 400 || status === 404) {
    return new RoutesError("Not available for this trip.", "none");
  }
  return new RoutesError(message || `Routing failed (${status}).`);
}

export async function computeRoutes(
  apiKey: string,
  origin: Spot,
  destination: Spot,
  mode: Mode,
  departAt: Date | null,
  signal?: AbortSignal,
): Promise<RouteOption[]> {
  const usesTraffic = TRAFFIC_MODES.includes(mode);
  const body: Record<string, unknown> = {
    origin: waypoint(origin),
    destination: waypoint(destination),
    travelMode: mode,
    computeAlternativeRoutes: true,
    languageCode: navigator.language || "en",
  };
  if (usesTraffic) {
    body.routingPreference = "TRAFFIC_AWARE";
    body.extraComputations = ["TRAFFIC_ON_POLYLINE"];
  }
  // Google refuses departure times in the past; leaving it out means "now".
  if (departAt && departAt.getTime() > Date.now() + 60_000) {
    body.departureTime = departAt.toISOString();
  }

  const fields = [
    ...BASE_FIELDS,
    ...(usesTraffic ? TRAFFIC_FIELDS : []),
    ...(mode === "TRANSIT" ? TRANSIT_FIELDS : []),
  ];

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": fields.join(","),
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new RoutesError("Could not reach Google. Check your connection.");
  }

  const json: any = await res.json().catch(() => ({}));
  // A request refused for being over the daily cap does not use any of it.
  if (res.status !== 429) count("routes");
  if (!res.ok) throw friendlyError(res.status, json);

  const routes: any[] = json.routes ?? [];
  return routes
    .filter((r) => r.polyline?.encodedPolyline)
    .map((r, i) => {
      const path = decodePolyline(r.polyline.encodedPolyline);
      const duration = seconds(r.duration);
      return {
        id: `${mode}-${i}`,
        mode,
        distanceMeters: r.distanceMeters ?? 0,
        durationSec: duration,
        staticDurationSec: seconds(r.staticDuration) || duration,
        description: r.description ?? "",
        labels: r.routeLabels ?? [],
        warnings: r.warnings ?? [],
        path,
        traffic: usesTraffic ? parseTraffic(r, path.length) : [],
        transit: mode === "TRANSIT" ? parseTransit(r) : [],
        fare: mode === "TRANSIT" ? parseFare(r) : undefined,
      } satisfies RouteOption;
    });
}

/** Minutes lost to traffic, rounded; 0 when the mode has no traffic data. */
export function trafficDelayMinutes(route: RouteOption): number {
  return Math.round((route.durationSec - route.staticDurationSec) / 60);
}

export type TrafficLevel = "clear" | "moderate" | "heavy";

export function trafficLevel(route: RouteOption): TrafficLevel {
  const delay = route.durationSec - route.staticDurationSec;
  const ratio = route.staticDurationSec ? delay / route.staticDurationSec : 0;
  if (delay >= 600 || ratio >= 0.3) return "heavy";
  if (delay >= 180 || ratio >= 0.1) return "moderate";
  return "clear";
}
