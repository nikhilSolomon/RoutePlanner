// Sample trip for demo mode. Everything here is invented and labelled as
// sample data in the UI: no real place, review or traffic reading.

import type { Backend } from "./backend";
import { haversine } from "./format";
import type {
  LatLng,
  Mode,
  ParkingPlace,
  PlaceDetails,
  RouteOption,
  Spot,
  TransitLeg,
} from "./types";

export const DEMO_ORIGIN: Spot = {
  placeId: "demo-home",
  name: "Sample Apartments",
  address: "4 Example Lane, Sampletown",
  location: { lat: 10.0, lng: 20.0 },
};

export const DEMO_DESTINATION: Spot = {
  placeId: "demo-cafe",
  name: "Sample Café & Bakery",
  address: "12 Example Street, Sampletown",
  location: { lat: 10.046, lng: 20.062 },
};

const DEMO_PLACES: Spot[] = [
  DEMO_ORIGIN,
  DEMO_DESTINATION,
  {
    placeId: "demo-museum",
    name: "Sample City Museum",
    address: "1 Placeholder Square, Sampletown",
    location: { lat: 10.03, lng: 20.02 },
  },
];

function curve(a: LatLng, b: LatLng, bend: number, wiggle = 0): LatLng[] {
  const points: LatLng[] = [];
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const off = bend * Math.sin(Math.PI * t) + wiggle * Math.sin(4 * Math.PI * t);
    points.push({ lat: a.lat + dy * t + dx * off, lng: a.lng + dx * t - dy * off });
  }
  return points;
}

function length(path: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += haversine(path[i - 1], path[i]);
  return total;
}

interface Shape {
  bend: number;
  wiggle?: number;
  description: string;
  /** Metres per second with no traffic. */
  speed: number;
  /** Extra seconds from traffic. */
  delay?: number;
  labels?: string[];
  warnings?: string[];
}

const SHAPES: Record<Mode, Shape[]> = {
  DRIVE: [
    { bend: 0.1, description: "Ring Road", speed: 11, delay: 420, labels: ["DEFAULT_ROUTE"] },
    { bend: -0.22, wiggle: 0.03, description: "Harbour Avenue", speed: 9.5, delay: 300 },
    { bend: 0.34, description: "Old Mill Road", speed: 9, delay: 30, labels: ["FUEL_EFFICIENT"] },
  ],
  TWO_WHEELER: [
    { bend: 0.06, description: "Ring Road", speed: 10.5, delay: 240 },
    { bend: -0.18, wiggle: 0.04, description: "Market Street", speed: 9.5, delay: 60 },
  ],
  TRANSIT: [
    { bend: 0.14, description: "", speed: 5.2 },
    { bend: -0.12, description: "", speed: 4.4 },
  ],
  BICYCLE: [
    { bend: -0.05, wiggle: 0.03, description: "Canal Path", speed: 4.4 },
    { bend: 0.2, description: "Ring Road", speed: 4.1, warnings: ["Part of this route shares a busy road."] },
  ],
  WALK: [{ bend: 0.02, wiggle: 0.02, description: "Canal Path", speed: 1.35 }],
};

const TRANSIT_LEGS: TransitLeg[][] = [
  [
    { kind: "walk", durationSec: 240 },
    { kind: "ride", line: "42", vehicle: "BUS", color: "#0f766e", textColor: "#ffffff", from: "Example Lane", to: "Central Station", stops: 6, durationSec: 780 },
    { kind: "ride", line: "Blue", vehicle: "SUBWAY", color: "#1d4ed8", textColor: "#ffffff", from: "Central Station", to: "Example Street", stops: 3, durationSec: 420 },
    { kind: "walk", durationSec: 180 },
  ],
  [
    { kind: "walk", durationSec: 420 },
    { kind: "ride", line: "7A", vehicle: "BUS", color: "#b45309", textColor: "#ffffff", from: "Mill Corner", to: "Example Street", stops: 14, durationSec: 1500 },
    { kind: "walk", durationSec: 120 },
  ],
];

function demoRoutes(origin: Spot, destination: Spot, mode: Mode): RouteOption[] {
  return SHAPES[mode].map((shape, i) => {
    const path = curve(origin.location, destination.location, shape.bend, shape.wiggle);
    const distance = length(path);
    const staticDuration = distance / shape.speed;
    const delay = shape.delay ?? 0;
    const n = path.length - 1;
    return {
      id: `${mode}-${i}`,
      mode,
      distanceMeters: distance,
      durationSec: staticDuration + delay,
      staticDurationSec: staticDuration,
      description: shape.description,
      labels: shape.labels ?? [],
      warnings: shape.warnings ?? [],
      path,
      traffic:
        delay >= 240
          ? [
              { start: 0, end: Math.round(n * 0.3), speed: "NORMAL" },
              { start: Math.round(n * 0.3), end: Math.round(n * 0.45), speed: "TRAFFIC_JAM" },
              { start: Math.round(n * 0.45), end: Math.round(n * 0.62), speed: "SLOW" },
              { start: Math.round(n * 0.62), end: n, speed: "NORMAL" },
            ]
          : delay > 0
            ? [
                { start: 0, end: Math.round(n * 0.7), speed: "NORMAL" },
                { start: Math.round(n * 0.7), end: Math.round(n * 0.82), speed: "SLOW" },
                { start: Math.round(n * 0.82), end: n, speed: "NORMAL" },
              ]
            : [],
      transit: mode === "TRANSIT" ? TRANSIT_LEGS[i] ?? [] : [],
      fare: mode === "TRANSIT" ? (i === 0 ? "Sample fare 2.40" : "Sample fare 1.80") : undefined,
    };
  });
}

function demoDetails(spot: Spot): PlaceDetails {
  return {
    id: spot.placeId ?? "demo",
    name: spot.name,
    address: spot.address,
    location: spot.location,
    kind: "Sample place",
    summary: "Sample listing. With a Google Maps key this shows the real place's summary, photos and reviews.",
    rating: 4.4,
    ratingCount: 1280,
    openNow: true,
    hours: [
      "Monday: 8:00 AM – 9:00 PM",
      "Tuesday: 8:00 AM – 9:00 PM",
      "Wednesday: 8:00 AM – 9:00 PM",
      "Thursday: 8:00 AM – 9:00 PM",
      "Friday: 8:00 AM – 10:00 PM",
      "Saturday: 9:00 AM – 10:00 PM",
      "Sunday: 9:00 AM – 6:00 PM",
    ],
    closedPermanently: false,
    photos: [],
    reviews: [
      { author: "Sample reviewer A", rating: 5, when: "sample", text: "Sample review text. Real reviews from Google appear here, with the reviewer's name and how long ago they wrote it." },
      { author: "Sample reviewer B", rating: 4, when: "sample", text: "Another sample review, included to show how longer comments wrap inside the card and how several reviews sit side by side." },
      { author: "Sample reviewer C", rating: 3, when: "sample", text: "Sample review mentioning parking: the lot behind the building fills up by noon." },
    ],
    parking: {
      available: ["Paid parking lot", "Free street parking", "Wheelchair-accessible parking"],
      noneListed: false,
    },
  };
}

function demoParking(center: LatLng): ParkingPlace[] {
  const raw: [string, number, number, number | undefined, boolean | undefined, string[]][] = [
    ["Example Street Car Park", 0.0006, 0.0009, 4.1, true, ["Paid parking lot"]],
    ["Market Square Garage", -0.0019, 0.0012, 3.8, true, ["Paid garage"]],
    ["Station Park & Ride", 0.0031, -0.0027, 4.3, undefined, ["Free parking lot"]],
    ["Canal Side Parking", -0.0042, -0.0035, undefined, false, []],
  ];
  return raw
    .map(([name, dLat, dLng, rating, open, facts], i) => {
      const location = { lat: center.lat + dLat, lng: center.lng + dLng };
      return {
        id: `demo-parking-${i}`,
        name,
        address: "Sample address, Sampletown",
        location,
        distanceMeters: haversine(center, location),
        rating,
        ratingCount: rating ? 120 + i * 85 : undefined,
        openNow: open,
        facts,
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const demoBackend: Backend = {
  live: false,
  async suggest(input) {
    const q = input.trim().toLowerCase();
    return DEMO_PLACES.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || "sample".startsWith(q),
    ).map((p) => ({
      placeId: p.placeId!,
      main: p.name,
      secondary: p.address ?? "",
      resolve: async () => p,
    }));
  },
  async routes(origin, destination, mode) {
    await wait(250 + Math.random() * 400);
    return demoRoutes(origin, destination, mode);
  },
  async details(placeId) {
    await wait(300);
    return demoDetails(DEMO_PLACES.find((p) => p.placeId === placeId) ?? DEMO_DESTINATION);
  },
  async parking(center) {
    await wait(350);
    return demoParking(center);
  },
};
