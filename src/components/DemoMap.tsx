// Stand-in for the Google map in demo mode: a schematic drawing of the
// sample routes, so the layout can be tried without a key.

import type { LatLng } from "../lib/types";
import {
  ROUTE_ALT,
  ROUTE_CASING,
  ROUTE_COLOR,
  TRAFFIC_COLORS,
  type MapProps,
} from "./mapTypes";

const W = 1000;
const H = 620;
const PAD = 90;

export function DemoMap(props: MapProps) {
  const { origin, destination, parkAt, routes, selectedRouteId, onSelectRoute, parking, activeParkingId, onPickParking, showTraffic, walkPath } = props;

  const all: LatLng[] = [
    ...routes.flatMap((r) => r.path),
    ...parking.map((p) => p.location),
    ...(origin ? [origin.location] : []),
    ...(destination ? [destination.location] : []),
  ];
  if (all.length === 0) {
    return (
      <div className="map-canvas demo-map demo-map-empty">
        <p>Pick a start and a destination to see routes here.</p>
      </div>
    );
  }

  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const p of all) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  const span = Math.max(maxLat - minLat, maxLng - minLng, 0.002);
  const scale = Math.min((W - 2 * PAD) / span, (H - 2 * PAD) / span);
  const cx = (minLng + maxLng) / 2;
  const cy = (minLat + maxLat) / 2;
  const x = (p: LatLng) => W / 2 + (p.lng - cx) * scale;
  const y = (p: LatLng) => H / 2 - (p.lat - cy) * scale;
  const line = (path: LatLng[]) => path.map((p) => `${x(p).toFixed(1)},${y(p).toFixed(1)}`).join(" ");

  const selected = routes.find((r) => r.id === selectedRouteId) ?? routes[0];

  return (
    <div className="map-canvas demo-map">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label="Schematic of the sample routes">
        <defs>
          <pattern id="demo-grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M50 0H0V50" fill="none" stroke="var(--line)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#demo-grid)" />

        {routes
          .filter((r) => r !== selected)
          .map((r) => (
            <polyline
              key={r.id}
              points={line(r.path)}
              fill="none"
              stroke={ROUTE_ALT}
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="demo-alt"
              onClick={() => onSelectRoute(r.id)}
            />
          ))}
        {selected && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points={line(selected.path)} stroke={ROUTE_CASING} strokeWidth="11" />
            <polyline points={line(selected.path)} stroke={ROUTE_COLOR} strokeWidth="7" />
            {showTraffic &&
              selected.traffic
                .filter((s) => s.speed !== "NORMAL")
                .map((s, i) => (
                  <polyline
                    key={i}
                    points={line(selected.path.slice(s.start, s.end + 1))}
                    stroke={TRAFFIC_COLORS[s.speed]}
                    strokeWidth="7"
                  />
                ))}
          </g>
        )}

        {walkPath && walkPath.length > 1 && (
          <polyline
            points={line(walkPath)}
            fill="none"
            stroke={ROUTE_COLOR}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray="0.1 12"
          />
        )}

        {parking.map((p) => {
          const active = p.id === activeParkingId || p.id === parkAt?.id;
          return (
            <g
              key={p.id}
              transform={`translate(${x(p.location)},${y(p.location)})`}
              className="demo-parking"
              onClick={() => onPickParking(p.id)}
            >
              <rect x="-13" y="-13" width="26" height="26" rx="6" fill={active ? "#1d4ed8" : "#3b82f6"} stroke="#fff" strokeWidth={active ? 3 : 2} />
              <text textAnchor="middle" y="5" fontSize="15" fontWeight="700" fill="#fff">P</text>
            </g>
          );
        })}
        {origin && (
          <circle cx={x(origin.location)} cy={y(origin.location)} r="9" fill="#fff" stroke="#111827" strokeWidth="4" />
        )}
        {destination && (
          <g transform={`translate(${x(destination.location)},${y(destination.location)})`}>
            <path d="M0 0C-4-9-13-14-13-24a13 13 0 0 1 26 0C13-14 4-9 0 0Z" fill="#dc2626" stroke="#fff" strokeWidth="2" />
            <circle cy="-24" r="4.500" fill="#fff" />
          </g>
        )}
      </svg>
      <p className="demo-map-note">Schematic of sample routes. The live app shows a Google map here.</p>
    </div>
  );
}
