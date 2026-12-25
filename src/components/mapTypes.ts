import type { LatLng, ParkingPlace, RouteOption, Spot } from "../lib/types";

export interface MapProps {
  origin: Spot | null;
  destination: Spot | null;
  /** Parking the user chose to route to instead of the destination itself. */
  parkAt: ParkingPlace | null;
  routes: RouteOption[];
  selectedRouteId: string | null;
  onSelectRoute: (id: string) => void;
  parking: ParkingPlace[];
  activeParkingId: string | null;
  onPickParking: (id: string) => void;
  showTraffic: boolean;
  /** A point to bring into view, e.g. a parking place picked from the list. */
  focus: LatLng | null;
  /** Where the Street View on show was taken from. */
  viewpoint: LatLng | null;
  /** The walk from the chosen car park to the destination, drawn dotted. */
  walkPath: LatLng[] | null;
}

// Keep --route in styles.css in step with ROUTE_COLOR.
export const ROUTE_COLOR = "#6a4dff";
export const ROUTE_CASING = "#2f1d94";
export const ROUTE_ALT = "#8b95a5";
export const TRAFFIC_COLORS = {
  NORMAL: ROUTE_COLOR,
  SLOW: "#f59e0b",
  TRAFFIC_JAM: "#dc2626",
} as const;
