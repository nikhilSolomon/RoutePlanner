import { useEffect, useRef } from "react";
import { MAP_ID } from "../lib/google";
import { count } from "../lib/usage";
import type { LatLng } from "../lib/types";
import {
  ROUTE_ALT,
  ROUTE_CASING,
  ROUTE_COLOR,
  TRAFFIC_COLORS,
  type MapProps,
} from "./mapTypes";

type Marker = google.maps.marker.AdvancedMarkerElement;

function markerContent(className: string, text = ""): HTMLElement {
  const el = document.createElement("div");
  el.className = className;
  el.textContent = text;
  return el;
}

export function MapView(props: MapProps) {
  const {
    origin,
    destination,
    parkAt,
    routes,
    selectedRouteId,
    onSelectRoute,
    parking,
    activeParkingId,
    onPickParking,
    showTraffic,
    focus,
    viewpoint,
    walkPath,
  } = props;

  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const trafficRef = useRef<google.maps.TrafficLayer | null>(null);
  const linesRef = useRef<google.maps.Polyline[]>([]);
  const markersRef = useRef<Marker[]>([]);
  const parkingEls = useRef(new Map<string, HTMLElement>());

  // Handlers change every render; overlays read the latest through refs.
  const onSelectRouteRef = useRef(onSelectRoute);
  onSelectRouteRef.current = onSelectRoute;
  const onPickParkingRef = useRef(onPickParking);
  onPickParkingRef.current = onPickParking;

  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    // On narrow screens the page itself scrolls, so a wheel or one-finger
    // swipe over the map must scroll the page, not zoom the map.
    const narrow = window.matchMedia("(max-width: 900px)");
    const gestures = () => (narrow.matches ? "cooperative" : "greedy");
    narrow.addEventListener("change", () =>
      mapRef.current?.setOptions({ gestureHandling: gestures() }),
    );
    mapRef.current = new google.maps.Map(elRef.current, {
      center: { lat: 20, lng: 10 },
      zoom: 2,
      mapId: MAP_ID,
      colorScheme: google.maps.ColorScheme.FOLLOW_SYSTEM,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      clickableIcons: false,
      gestureHandling: gestures(),
    });
    count("maps");
    trafficRef.current = new google.maps.TrafficLayer();
  }, []);

  useEffect(() => {
    trafficRef.current?.setMap(showTraffic ? mapRef.current : null);
  }, [showTraffic]);

  // Route lines: alternatives in grey underneath, the chosen one on top,
  // coloured by traffic where Google reports it.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    linesRef.current.forEach((l) => l.setMap(null));
    linesRef.current = [];
    const add = (options: google.maps.PolylineOptions) => {
      const line = new google.maps.Polyline({ map, ...options });
      linesRef.current.push(line);
      return line;
    };

    const selected = routes.find((r) => r.id === selectedRouteId) ?? routes[0];
    for (const route of routes) {
      if (route === selected) continue;
      const line = add({
        path: route.path,
        strokeColor: ROUTE_ALT,
        strokeOpacity: 0.85,
        strokeWeight: 6,
        zIndex: 1,
      });
      line.addListener("click", () => onSelectRouteRef.current(route.id));
    }
    if (selected) {
      add({ path: selected.path, strokeColor: ROUTE_CASING, strokeOpacity: 1, strokeWeight: 9, zIndex: 2, clickable: false });
      add({ path: selected.path, strokeColor: ROUTE_COLOR, strokeOpacity: 1, strokeWeight: 6, zIndex: 3, clickable: false });
      for (const span of selected.traffic) {
        if (span.speed === "NORMAL") continue;
        add({
          path: selected.path.slice(span.start, span.end + 1),
          strokeColor: TRAFFIC_COLORS[span.speed],
          strokeOpacity: 1,
          strokeWeight: 6,
          zIndex: 4,
          clickable: false,
        });
      }
    }
    // The walk from the car park to the door: a line of dots, as walking
    // routes are usually drawn.
    if (walkPath && walkPath.length > 1) {
      add({
        path: walkPath,
        strokeOpacity: 0,
        zIndex: 5,
        clickable: false,
        icons: [
          {
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              scale: 3.2,
              fillColor: ROUTE_COLOR,
              fillOpacity: 1,
              strokeColor: "#ffffff",
              strokeWeight: 1.5,
            },
            offset: "0",
            repeat: "13px",
          },
        ],
      });
    }
  }, [routes, selectedRouteId, walkPath]);

  // Markers: start, destination, and parking places.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => (m.map = null));
    markersRef.current = [];
    parkingEls.current.clear();

    const add = (
      position: LatLng,
      content: HTMLElement,
      title: string,
      zIndex: number,
      onClick?: () => void,
    ) => {
      const marker = new google.maps.marker.AdvancedMarkerElement({
        map,
        position,
        content,
        title,
        zIndex,
        gmpClickable: Boolean(onClick),
      });
      if (onClick) marker.addEventListener("gmp-click", onClick);
      markersRef.current.push(marker);
    };

    for (const p of parking) {
      const el = markerContent("map-marker map-marker-parking", "P");
      if (parkAt?.id === p.id) el.classList.add("is-chosen");
      parkingEls.current.set(p.id, el);
      add(p.location, el, p.name, 5, () => onPickParkingRef.current(p.id));
    }
    if (origin) {
      add(origin.location, markerContent("map-marker map-marker-origin"), origin.name, 8);
    }
    if (destination) {
      add(
        destination.location,
        markerContent("map-marker map-marker-destination"),
        destination.name,
        9,
      );
    }
  }, [origin, destination, parking, parkAt]);

  useEffect(() => {
    parkingEls.current.forEach((el, id) =>
      el.classList.toggle("is-active", id === activeParkingId),
    );
  }, [activeParkingId, parking, parkAt]);

  // Where the Street View on show was taken from.
  const viewLat = viewpoint?.lat;
  const viewLng = viewpoint?.lng;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || viewLat === undefined || viewLng === undefined) return;
    const marker = new google.maps.marker.AdvancedMarkerElement({
      map,
      position: { lat: viewLat, lng: viewLng },
      content: markerContent("map-marker map-marker-viewpoint"),
      title: "Street View is taken from here",
      zIndex: 7,
    });
    return () => {
      marker.map = null;
    };
  }, [viewLat, viewLng]);

  // Frame the trip whenever the set of routes or the endpoints change.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (routes.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      for (const route of routes) route.path.forEach((p) => bounds.extend(p));
      if (origin) bounds.extend(origin.location);
      if (destination) bounds.extend(destination.location);
      map.fitBounds(bounds, 56);
    } else if (destination) {
      map.setCenter(destination.location);
      map.setZoom(16);
    } else if (origin) {
      map.setCenter(origin.location);
      map.setZoom(14);
    }
  }, [routes, origin, destination]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    map.panTo(focus);
    if ((map.getZoom() ?? 0) < 17) map.setZoom(17);
  }, [focus]);

  return <div ref={elRef} className="map-canvas" />;
}
