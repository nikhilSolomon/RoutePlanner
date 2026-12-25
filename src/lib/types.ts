export interface LatLng {
  lat: number;
  lng: number;
}

/** A point the user picked: a Google place, or raw coordinates (my location). */
export interface Spot {
  placeId?: string;
  name: string;
  address?: string;
  location: LatLng;
}

/** Identifies a spot: its Google place, or its coordinates to about a metre. */
export function spotKey(spot: Spot): string {
  return spot.placeId ?? `${spot.location.lat.toFixed(5)},${spot.location.lng.toFixed(5)}`;
}

export type Mode = "DRIVE" | "TWO_WHEELER" | "TRANSIT" | "BICYCLE" | "WALK";

export const MODES: { id: Mode; label: string; traffic: boolean }[] = [
  { id: "DRIVE", label: "Car", traffic: true },
  { id: "TWO_WHEELER", label: "Motorbike", traffic: true },
  { id: "TRANSIT", label: "Transit", traffic: false },
  { id: "BICYCLE", label: "Cycle", traffic: false },
  { id: "WALK", label: "Walk", traffic: false },
];

export type TrafficSpeed = "NORMAL" | "SLOW" | "TRAFFIC_JAM";

export interface TrafficSpan {
  start: number;
  end: number;
  speed: TrafficSpeed;
}

export interface TransitLeg {
  kind: "walk" | "ride";
  /** Line short name or name for rides. */
  line?: string;
  vehicle?: string;
  color?: string;
  textColor?: string;
  from?: string;
  to?: string;
  stops?: number;
  headsign?: string;
  durationSec: number;
}

export interface RouteOption {
  id: string;
  mode: Mode;
  distanceMeters: number;
  /** Travel time, including live or predicted traffic where the mode has it. */
  durationSec: number;
  /** Travel time with no traffic at all. */
  staticDurationSec: number;
  description: string;
  labels: string[];
  warnings: string[];
  path: LatLng[];
  traffic: TrafficSpan[];
  transit: TransitLeg[];
  fare?: string;
}

export type ModeResult =
  | { status: "loading" }
  | { status: "ok"; routes: RouteOption[] }
  | { status: "none"; message: string }
  | { status: "error"; message: string };

export interface ParkingFacts {
  /** Human-readable facts Google lists for a place, e.g. "Free parking lot". */
  available: string[];
  /** True when Google lists parking data and none of it is positive. */
  noneListed: boolean;
}

export interface PlacePhoto {
  url: string;
  thumb: string;
  credit?: string;
  creditUrl?: string;
}

export interface PlaceReview {
  author: string;
  authorUrl?: string;
  authorPhoto?: string;
  rating?: number;
  text: string;
  when?: string;
}

/**
 * One stretch of opening time in a place's week, in minutes from Sunday 00:00
 * at the place. `close` is always after `open` and runs past the end of the
 * week when the stretch does; null means it never closes.
 */
export interface OpenPeriod {
  open: number;
  close: number | null;
}

export interface PlaceDetails {
  id: string;
  name: string;
  address?: string;
  location: LatLng;
  kind?: string;
  summary?: string;
  rating?: number;
  ratingCount?: number;
  openNow?: boolean;
  hours?: string[];
  /** The weekly hours in a form that can be checked against an arrival time. */
  periods?: OpenPeriod[];
  /** The place's offset from UTC, in minutes. */
  utcOffsetMinutes?: number;
  phone?: string;
  website?: string;
  mapsUrl?: string;
  closedPermanently: boolean;
  photos: PlacePhoto[];
  reviews: PlaceReview[];
  parking: ParkingFacts;
}

export interface ParkingPlace {
  id: string;
  name: string;
  address?: string;
  location: LatLng;
  distanceMeters: number;
  rating?: number;
  ratingCount?: number;
  openNow?: boolean;
  periods?: OpenPeriod[];
  utcOffsetMinutes?: number;
  mapsUrl?: string;
  facts: string[];
}
