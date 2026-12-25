import { formatClock, formatDistance, formatDuration } from "../lib/format";
import { trafficDelayMinutes, trafficLevel } from "../lib/routes";
import { MODES, type RouteOption, type TransitLeg } from "../lib/types";

interface Props {
  routes: RouteOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  departAt: Date | null;
}

const LABELS: Record<string, string> = {
  FUEL_EFFICIENT: "Fuel-efficient",
  SHORTER_DISTANCE: "Shorter",
};

const VEHICLES: Record<string, string> = {
  BUS: "Bus",
  INTERCITY_BUS: "Bus",
  TROLLEYBUS: "Trolleybus",
  SUBWAY: "Metro",
  METRO_RAIL: "Metro",
  RAIL: "Train",
  HEAVY_RAIL: "Train",
  COMMUTER_TRAIN: "Train",
  HIGH_SPEED_TRAIN: "Train",
  LONG_DISTANCE_TRAIN: "Train",
  LIGHT_RAIL: "Light rail",
  MONORAIL: "Monorail",
  TRAM: "Tram",
  FERRY: "Ferry",
  CABLE_CAR: "Cable car",
  GONDOLA_LIFT: "Gondola",
  FUNICULAR: "Funicular",
  SHARE_TAXI: "Shared taxi",
};

function TransitLegs({ legs }: { legs: TransitLeg[] }) {
  const firstRide = legs.find((l) => l.kind === "ride");
  return (
    <>
      <span className="legs">
        {legs.map((leg, i) => (
          <span key={i} className="leg-wrap">
            {i > 0 && <span className="leg-sep" aria-hidden="true">›</span>}
            {leg.kind === "walk" ? (
              <span className="leg leg-walk">Walk {formatDuration(leg.durationSec)}</span>
            ) : (
              <span
                className="leg leg-ride"
                style={
                  leg.color
                    ? { background: leg.color, color: leg.textColor || "#fff" }
                    : undefined
                }
              >
                {(leg.vehicle && VEHICLES[leg.vehicle]) || "Ride"} {leg.line}
              </span>
            )}
          </span>
        ))}
      </span>
      {firstRide?.from && (
        <span className="route-note">
          Board at {firstRide.from}
          {firstRide.stops ? ` · ${firstRide.stops} stops` : ""}
        </span>
      )}
    </>
  );
}

export function RouteList({ routes, selectedId, onSelect, departAt }: Props) {
  if (routes.length === 0) return null;
  const start = departAt ?? new Date();
  const hasTraffic = MODES.find((m) => m.id === routes[0].mode)?.traffic ?? false;
  const fastest = Math.min(...routes.map((r) => r.durationSec));
  const shortest = Math.min(...routes.map((r) => r.distanceMeters));
  const selected = routes.find((r) => r.id === selectedId) ?? routes[0];

  return (
    <ul className="routes" aria-label="Routes">
      {routes.map((route, i) => {
        const delay = hasTraffic ? trafficDelayMinutes(route) : 0;
        const tags: string[] = [];
        if (routes.length > 1 && route.durationSec === fastest) tags.push("Fastest");
        if (routes.length > 1 && route.distanceMeters === shortest && route.durationSec !== fastest) {
          tags.push("Shortest");
        }
        for (const l of route.labels) if (LABELS[l] && !tags.includes(LABELS[l])) tags.push(LABELS[l]);
        const extra = route.durationSec - fastest;

        return (
          <li key={route.id}>
            <button
              type="button"
              className={`route${route === selected ? " is-selected" : ""}`}
              aria-pressed={route === selected}
              onClick={() => onSelect(route.id)}
            >
              <span className="route-top">
                <span className="route-name">
                  {route.description
                    ? `via ${route.description}`
                    : route.mode === "TRANSIT"
                      ? `Option ${i + 1}`
                      : `Route ${i + 1}`}
                </span>
                <span className="route-time">{formatDuration(route.durationSec)}</span>
              </span>
              <span className="route-meta">
                <span>
                  {formatDistance(route.distanceMeters)}
                  {hasTraffic &&
                    (delay >= 1 ? (
                      <span className={`traffic traffic-${trafficLevel(route)}`}>
                        {" "}· +{delay} min traffic
                      </span>
                    ) : (
                      <span className="traffic traffic-clear"> · No delays</span>
                    ))}
                  {route.fare && ` · ${route.fare}`}
                </span>
                <span>
                  Arrive {formatClock(new Date(start.getTime() + route.durationSec * 1000))}
                </span>
              </span>
              {route.transit.length > 0 && <TransitLegs legs={route.transit} />}
              {(tags.length > 0 || extra >= 60) && (
                <span className="route-tags">
                  {tags.map((t) => (
                    <span key={t} className={`badge${t === "Fastest" ? " badge-good" : ""}`}>
                      {t}
                    </span>
                  ))}
                  {extra >= 60 && (
                    <span className="route-note">{formatDuration(extra)} slower</span>
                  )}
                </span>
              )}
              {route.warnings.map((w) => (
                <span key={w} className="route-note route-warning">
                  {w}
                </span>
              ))}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
