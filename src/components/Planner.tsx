import { useEffect, useMemo, useRef, useState } from "react";
import type { Backend } from "../lib/backend";
import { DEMO_DESTINATION, DEMO_ORIGIN } from "../lib/demo";
import { formatClock, formatDistance, formatDuration, walkMinutes } from "../lib/format";
import { clearApiKey, envKey } from "../lib/google";
import { googleMapsHandoff } from "../lib/handoff";
import { arrivalWarning, openAt } from "../lib/hours";
import { useOnline } from "../lib/online";
import { RoutesError } from "../lib/routes";
import {
  KIND_LABEL,
  forgetTrip,
  recordPlace,
  recordTrip,
  useSaved,
} from "../lib/saved";
import { loadTrip, saveTrip } from "../lib/settings";
import {
  MODES,
  type LatLng,
  type Mode,
  type ModeResult,
  type ParkingPlace,
  type PlaceDetails,
  type RouteOption,
  type Spot,
  spotKey,
} from "../lib/types";
import { DemoMap } from "./DemoMap";
import {
  ArrivalChip,
  DestinationPanel,
  type Loadable,
  type PanelTab,
  type StreetTarget,
} from "./DestinationPanel";
import { CloseIcon, ExternalIcon, KeyIcon, LocateIcon, LogoMark, ModeIcon, SwapIcon } from "./icons";
import { MapView } from "./MapView";
import { ROUTE_COLOR } from "./mapTypes";
import { ModeCompare } from "./ModeCompare";
import { PlaceInput, type Shortcut } from "./PlaceInput";
import { RouteList } from "./RouteList";
import { UsageMeter } from "./UsageMeter";

type Results = Record<Mode, ModeResult>;

/** The ways of travelling that leave a vehicle to park. */
const PARKED_MODES: Mode[] = ["DRIVE", "TWO_WHEELER", "BICYCLE"];

function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function allLoading(): Results {
  return Object.fromEntries(
    MODES.map((m) => [m.id, { status: "loading" }]),
  ) as Results;
}

export function Planner({ backend }: { backend: Backend }) {
  const live = backend.live;
  const [restored] = useState(loadTrip);
  const [origin, setOrigin] = useState<Spot | null>(live ? restored.origin : DEMO_ORIGIN);
  const [destination, setDestination] = useState<Spot | null>(
    live ? restored.destination : DEMO_DESTINATION,
  );

  // Saved and recent places are offered in both fields before any typing.
  const saved = useSaved();
  const shortcuts = useMemo<Shortcut[]>(() => {
    if (!live) return [];
    const known = saved.places.map((p) => ({
      key: spotKey(p.spot),
      tag: KIND_LABEL[p.kind],
      spot: p.spot,
    }));
    const recent = saved.recent
      .filter((spot) => !known.some((k) => k.key === spotKey(spot)))
      .map((spot) => ({ key: spotKey(spot), tag: "Recent", spot }));
    return [...known, ...recent];
  }, [live, saved]);

  useEffect(() => {
    if (live && origin) recordPlace(origin);
  }, [live, origin]);
  useEffect(() => {
    if (live && destination) recordPlace(destination);
  }, [live, destination]);

  // Keep the trip across a reload of this tab.
  useEffect(() => {
    if (live) saveTrip({ origin, destination });
  }, [live, origin, destination]);
  const [leave, setLeave] = useState<"now" | "later">("now");
  const [leaveAt, setLeaveAt] = useState(() =>
    toLocalInput(new Date(Date.now() + 60 * 60 * 1000)),
  );

  const [results, setResults] = useState<Results | null>(null);
  const [mode, setMode] = useState<Mode>("DRIVE");
  const [routeId, setRouteId] = useState<string | null>(null);

  const [details, setDetails] = useState<Loadable<PlaceDetails>>({ status: "none" });
  const [parking, setParking] = useState<Loadable<ParkingPlace[]>>({ status: "none" });
  const [parkAt, setParkAt] = useState<ParkingPlace | null>(null);
  const [walk, setWalk] = useState<Loadable<RouteOption>>({ status: "none" });
  const [activeParking, setActiveParking] = useState<string | null>(null);
  const [street, setStreet] = useState<StreetTarget | null>(null);
  const [tab, setTab] = useState<PanelTab>("street");

  const [showTraffic, setShowTraffic] = useState(true);
  const [focus, setFocus] = useState<LatLng | null>(null);
  const [viewpoint, setViewpoint] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);

  const departAt = useMemo(() => {
    if (leave !== "later" || !leaveAt) return null;
    const date = new Date(leaveAt);
    return Number.isNaN(date.getTime()) ? null : date;
  }, [leave, leaveAt]);
  const departInPast = departAt !== null && departAt.getTime() < Date.now() - 60_000;

  // Where the routes end: the chosen car park, or the destination itself.
  const target = useMemo<Spot | null>(() => {
    if (!parkAt) return destination;
    return {
      placeId: parkAt.id,
      name: parkAt.name,
      address: parkAt.address,
      location: parkAt.location,
    };
  }, [parkAt, destination]);

  // Routes for every mode, in parallel, whenever the trip changes.
  useEffect(() => {
    if (!origin || !target) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    setResults(allLoading());
    setRouteId(null);
    const timer = window.setTimeout(() => {
      for (const m of MODES) {
        backend.routes(origin, target, m.id, departAt, controller.signal).then(
          (routes) => {
            if (controller.signal.aborted) return;
            setResults((prev) => ({
              ...(prev ?? allLoading()),
              [m.id]: routes.length
                ? { status: "ok", routes }
                : { status: "none", message: "No route found" },
            }));
          },
          (err: unknown) => {
            if (controller.signal.aborted) return;
            const none = err instanceof RoutesError && err.kind === "none";
            const message = err instanceof Error ? err.message : "Routing failed.";
            setResults((prev) => ({
              ...(prev ?? allLoading()),
              [m.id]: none ? { status: "none", message } : { status: "error", message },
            }));
          },
        );
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [backend, origin, target, departAt]);

  // The walk from the chosen car park to the destination's door: one more
  // route request per car park picked, remembered like any other route.
  useEffect(() => {
    if (!parkAt || !destination) {
      setWalk({ status: "none" });
      return;
    }
    const controller = new AbortController();
    setWalk({ status: "loading" });
    const from: Spot = {
      placeId: parkAt.id,
      name: parkAt.name,
      address: parkAt.address,
      location: parkAt.location,
    };
    backend.routes(from, destination, "WALK", null, controller.signal).then(
      (found) => {
        if (controller.signal.aborted) return;
        setWalk(found[0] ? { status: "ok", data: found[0] } : { status: "none" });
      },
      () => {
        if (!controller.signal.aborted) setWalk({ status: "error", message: "" });
      },
    );
    return () => controller.abort();
  }, [backend, parkAt, destination]);

  // On a phone the plan appears far above the car park just tapped, so bring
  // it into view.
  const planRef = useRef<HTMLElement>(null);
  const parkId = parkAt?.id;
  useEffect(() => {
    if (parkId && window.matchMedia("(max-width: 900px)").matches) {
      planRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [parkId]);

  // Drawn on the map as a dotted line; a straight one until the route is known.
  const walkPath = useMemo<LatLng[] | null>(() => {
    if (!parkAt || !destination) return null;
    return walk.status === "ok" ? walk.data.path : [parkAt.location, destination.location];
  }, [parkAt, destination, walk]);

  // If the chosen mode has no route, fall back to the fastest one that does.
  useEffect(() => {
    if (!results) return;
    const settled = MODES.every((m) => results[m.id].status !== "loading");
    if (!settled || results[mode].status === "ok") return;
    let best: Mode | null = null;
    let bestTime = Infinity;
    for (const m of MODES) {
      const r = results[m.id];
      if (r.status === "ok" && r.routes[0].durationSec < bestTime) {
        best = m.id;
        bestTime = r.routes[0].durationSec;
      }
    }
    if (best) setMode(best);
  }, [results, mode]);

  // Everything about the destination itself.
  useEffect(() => {
    setParkAt(null);
    setStreet(null);
    setActiveParking(null);
    setFocus(null);
    setTab("street");
    if (!destination) {
      setDetails({ status: "none" });
      setParking({ status: "none" });
      return;
    }
    let cancelled = false;
    if (destination.placeId) {
      setDetails({ status: "loading" });
      backend.details(destination.placeId).then(
        (data) => !cancelled && setDetails({ status: "ok", data }),
        () =>
          !cancelled &&
          setDetails({
            status: "error",
            message: "Could not load details for this place. The key's daily limit may be used up, or Places API (New) is not enabled for it.",
          }),
      );
    } else {
      setDetails({ status: "none" });
    }
    setParking({ status: "loading" });
    backend.parking(destination.location).then(
      (data) => !cancelled && setParking({ status: "ok", data }),
      () =>
        !cancelled &&
        setParking({
          status: "error",
          message: "Could not search for parking. The key's daily limit may be used up, or Places API (New) is not enabled for it.",
        }),
    );
    return () => {
      cancelled = true;
    };
  }, [backend, destination]);

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocateError("This browser cannot share your location.");
      return;
    }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setOrigin({
          name: "My location",
          location: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        });
      },
      (err) => {
        setLocating(false);
        setLocateError(
          err.code === err.PERMISSION_DENIED
            ? "Location access was blocked. Allow it for this site, or type a starting point."
            : "Could not get your location. Type a starting point instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  // A trip counts as made once Google has found a route for it.
  const routed = results !== null && MODES.some((m) => results[m.id].status === "ok");
  useEffect(() => {
    if (live && routed && origin && destination) recordTrip(origin, destination);
  }, [live, routed, origin, destination]);

  const online = useOnline();
  const modeResult = results?.[mode];
  const routes = modeResult?.status === "ok" ? modeResult.routes : [];
  const chosenRoute = routes.find((r) => r.id === routeId) ?? routes[0];
  const modeLabel = MODES.find((m) => m.id === mode)?.label ?? "";
  const handoff =
    origin && target ? googleMapsHandoff(origin, target, mode, chosenRoute, routes) : null;
  const walkHandoff =
    parkAt && target && destination
      ? googleMapsHandoff(target, destination, "WALK", undefined, [])
      : null;

  // Park and walk: the chosen route ends at the car park, and the walk from
  // there finishes the trip. Until Google's walking route arrives (or if it
  // cannot be had) the walk is estimated from the straight-line distance.
  const plan = (() => {
    if (!parkAt || !destination || !chosenRoute) return null;
    const measured = walk.status === "ok";
    const walkSec = measured ? walk.data.durationSec : walkMinutes(parkAt.distanceMeters) * 60;
    const walkMeters = measured ? walk.data.distanceMeters : parkAt.distanceMeters;
    return {
      measured,
      loading: walk.status === "loading",
      walkSec,
      walkMeters,
      totalSec: chosenRoute.durationSec + walkSec,
      /** False for transit and walking, where there is nothing to park. */
      parked: PARKED_MODES.includes(mode),
    };
  })();

  // When the trip reaches the car park (the end of the chosen route) and the
  // destination's door, for checking opening hours against.
  const departure = departAt ?? new Date();
  const parkArriveAt = chosenRoute
    ? new Date(departure.getTime() + chosenRoute.durationSec * 1000)
    : null;
  const arriveAt = chosenRoute
    ? new Date(departure.getTime() + (plan?.totalSec ?? chosenRoute.durationSec) * 1000)
    : null;
  const place = details.status === "ok" ? details.data : null;
  const arrivalWarnings = [
    place && arriveAt && !place.closedPermanently
      ? arrivalWarning(openAt(place.periods, place.utcOffsetMinutes, arriveAt), place.name)
      : null,
    parkAt && parkArriveAt && plan?.parked
      ? arrivalWarning(openAt(parkAt.periods, parkAt.utcOffsetMinutes, parkArriveAt), parkAt.name)
      : null,
  ].filter((message): message is string => message !== null);
  const parkingList = parking.status === "ok" ? parking.data : [];
  const errors = results
    ? [
        ...new Set(
          MODES.map((m) => results[m.id])
            .filter((r) => r.status === "error")
            .map((r) => r.message),
        ),
      ]
    : [];

  const mapProps = {
    origin,
    destination,
    parkAt,
    routes,
    selectedRouteId: routeId,
    onSelectRoute: setRouteId,
    parking: parkingList,
    activeParkingId: activeParking,
    onPickParking: (id: string) => {
      setActiveParking(id);
      setTab("parking");
    },
    showTraffic,
    focus,
    viewpoint,
    walkPath,
  };

  return (
    <div className={`app${destination ? " has-destination" : ""}`}>
      <aside className="sidebar">
        <header className="brand">
          <LogoMark />
          <h1>Route Planner</h1>
          {live && !envKey() && (
            <button
              type="button"
              className="icon-button"
              title="Change Google Maps key"
              aria-label="Change Google Maps key"
              onClick={() => {
                if (window.confirm("Remove the saved Google Maps key from this browser?")) {
                  clearApiKey();
                  window.location.reload();
                }
              }}
            >
              <KeyIcon />
            </button>
          )}
        </header>

        {!live && (
          <p className="notice">
            <strong>Sample data.</strong> These routes, places and reviews are
            invented to show the layout. <a href={window.location.pathname}>Add a Google Maps key</a>{" "}
            for the real thing.
          </p>
        )}

        {live && !online && (
          <p className="notice notice-error" role="status">
            <strong>You're offline.</strong> Saved places and recent trips
            still open, but routes and place details need a connection.
          </p>
        )}

        <section className="card search" aria-label="Trip">
          <div className="search-fields">
            <div className="trip-stops">
            <PlaceInput
              label="Start"
              placeholder="Starting point"
              marker="origin"
              value={origin}
              onChange={setOrigin}
              shortcuts={shortcuts}
              suggest={(input) => backend.suggest(input, destination?.location)}
              action={
                live && (
                  <button
                    type="button"
                    className="icon-button"
                    title="Use my location"
                    aria-label="Use my location"
                    disabled={locating}
                    onClick={useMyLocation}
                  >
                    <LocateIcon />
                  </button>
                )
              }
            />
            <PlaceInput
              label="Destination"
              placeholder="Where to?"
              marker="destination"
              value={destination}
              onChange={setDestination}
              shortcuts={shortcuts}
              suggest={(input) => backend.suggest(input, origin?.location)}
            />
            </div>
            <button
              type="button"
              className="icon-button swap"
              title="Swap start and destination"
              aria-label="Swap start and destination"
              disabled={!origin && !destination}
              onClick={() => {
                setOrigin(destination);
                setDestination(origin);
              }}
            >
              <SwapIcon />
            </button>
          </div>
          {locating && <p className="hint">Finding your location…</p>}
          {locateError && <p className="field-error">{locateError}</p>}

          <div className="depart">
            <div className="segmented" role="group" aria-label="Departure time">
              <button type="button" aria-pressed={leave === "now"} onClick={() => setLeave("now")}>
                Leave now
              </button>
              <button type="button" aria-pressed={leave === "later"} onClick={() => setLeave("later")}>
                Leave at
              </button>
            </div>
            {leave === "later" && (
              <input
                type="datetime-local"
                aria-label="Departure date and time"
                value={leaveAt}
                min={toLocalInput(new Date())}
                onChange={(e) => setLeaveAt(e.target.value)}
              />
            )}
          </div>
          {leave === "later" && (
            <p className={departInPast ? "field-error" : "hint"}>
              {departInPast
                ? "That time has passed, so routes use current traffic."
                : "Car and motorbike times use Google's traffic forecast for that time."}
            </p>
          )}
        </section>

        {/* Door to door: the trip to the chosen car park, then the walk from it. */}
        {parkAt && destination && (
          <section ref={planRef} className="card plan" aria-labelledby="plan-heading">
            <header className="plan-head">
              <h2 id="plan-heading">Park and walk</h2>
              <button type="button" className="button button-small" onClick={() => setParkAt(null)}>
                Route to destination
              </button>
            </header>
            {plan && chosenRoute && parkArriveAt && arriveAt ? (
              <>
                <ol className="plan-steps">
                  <li>
                    <span className="plan-icon">
                      <ModeIcon mode={mode} size={18} />
                    </span>
                    <span className="plan-what">
                      <strong>
                        {modeLabel} to {parkAt.name}
                      </strong>
                      <span className="muted">
                        {formatDuration(chosenRoute.durationSec)} ·{" "}
                        {formatDistance(chosenRoute.distanceMeters)}
                      </span>
                    </span>
                    <span className="plan-clock">{formatClock(parkArriveAt)}</span>
                  </li>
                  <li>
                    <span className="plan-icon plan-icon-park" aria-hidden="true">P</span>
                    <span className="plan-what">
                      <strong>Park</strong>
                      <span className="plan-chips">
                        <ArrivalChip place={parkAt} arrival={parkArriveAt} />
                        {parkAt.facts.map((fact) => (
                          <span key={fact} className="chip chip-parking">
                            {fact}
                          </span>
                        ))}
                        {parkAt.facts.length === 0 && parkAt.periods === undefined && (
                          <span className="muted">Allow a few minutes to find a space.</span>
                        )}
                      </span>
                    </span>
                  </li>
                  <li>
                    <span className="plan-icon">
                      <ModeIcon mode="WALK" size={18} />
                    </span>
                    <span className="plan-what">
                      <strong>Walk to {destination.name}</strong>
                      <span className="muted">
                        {plan.loading
                          ? "Measuring the walk…"
                          : `${plan.measured ? "" : "about "}${formatDuration(plan.walkSec)} · ${formatDistance(plan.walkMeters)}`}
                      </span>
                    </span>
                    <span className="plan-clock">{formatClock(arriveAt)}</span>
                  </li>
                </ol>
                <p className="plan-total">
                  <strong>{formatDuration(plan.totalSec)}</strong> door to door, plus the time it
                  takes to park.
                </p>
                {!plan.parked && (
                  <p className="hint">
                    A car park matters when you drive or ride. Choose Car, Motorbike or Cycle
                    below to plan around it.
                  </p>
                )}
                {!plan.measured && !plan.loading && (
                  <p className="hint">
                    The walk is a straight-line estimate: the walking route could not be loaded.
                  </p>
                )}
                {live && walkHandoff && (
                  <a className="link plan-link" href={walkHandoff.url} target="_blank" rel="noreferrer">
                    Walking directions from the car park <ExternalIcon />
                  </a>
                )}
              </>
            ) : (
              <p className="hint">Working out the way to {parkAt.name}…</p>
            )}
          </section>
        )}

        {errors.map((message) => (
          <p key={message} className="notice notice-error" role="alert">
            {message}
          </p>
        ))}

        {results ? (
          <>
            <section aria-labelledby="compare-heading">
              <h2 id="compare-heading" className="section-title">Ways to get there</h2>
              <ModeCompare results={results} mode={mode} onSelect={(m) => { setMode(m); setRouteId(null); }} departAt={departAt} />
            </section>

            {routes.length > 0 && origin && target && (
              <section aria-labelledby="routes-heading">
                <h2 id="routes-heading" className="section-title">
                  {MODES.find((m) => m.id === mode)?.label} routes
                </h2>
                <RouteList routes={routes} selectedId={routeId} onSelect={setRouteId} departAt={departAt} />
              </section>
            )}

            {/* The chosen trip and the way out to Google Maps stay in reach. */}
            {chosenRoute && origin && target && (
              <div className="go">
                <div className="go-card">
                  <div className="go-summary">
                    <span className="go-time">
                      {formatDuration(plan?.totalSec ?? chosenRoute.durationSec)}
                    </span>
                    <span className="go-meta">
                      <span>
                        {modeLabel}
                        {plan ? " + walk" : ""} ·{" "}
                        {formatDistance(chosenRoute.distanceMeters + (plan?.walkMeters ?? 0))}
                      </span>
                      {arriveAt && <span>arrive {formatClock(arriveAt)}</span>}
                    </span>
                  </div>
                  {live && handoff ? (
                    <a
                      className="go-button"
                      href={handoff.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Start this route in Google Maps"
                    >
                      Start in Google Maps <ExternalIcon />
                    </a>
                  ) : (
                    <span
                      className="go-button is-off"
                      title="Sample data. With a Google Maps key this opens the route in Google Maps."
                    >
                      Start in Google Maps
                    </span>
                  )}
                  {arrivalWarnings.map((message) => (
                    <p key={message} className="go-note go-warning" role="status">
                      {message}
                    </p>
                  ))}
                  {live && plan && (
                    <p className="go-note">
                      Google Maps takes you to the car park. The walk from there is in the plan
                      above.
                    </p>
                  )}
                  {live && handoff?.pinned && (
                    <p className="go-note">
                      Google Maps gets one extra stop on this route so it
                      follows it instead of its own pick.
                    </p>
                  )}
                  {live && routeId && routeId !== routes[0]?.id && mode === "TRANSIT" && (
                    <p className="go-note">
                      Google Maps chooses transit options itself; pick this
                      one again there.
                    </p>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="empty sidebar-empty">
              <h2>{destination ? "Where from?" : "Where to?"}</h2>
              <p>
                {destination
                  ? "Add a starting point to compare routes by car, motorbike, transit, cycle and on foot."
                  : "Choose a destination to see its Street View, photos, reviews and nearby parking. Add a starting point to compare routes."}
              </p>
            </div>

            {live && saved.places.length > 0 && (
              <section aria-labelledby="saved-heading">
                <h2 id="saved-heading" className="section-title">
                  {destination && !origin ? "Start from" : "Saved places"}
                </h2>
                <div className="quick-places">
                  {saved.places.map((p) => (
                    <button
                      key={spotKey(p.spot)}
                      type="button"
                      className="quick-place"
                      title={p.spot.address}
                      onClick={() => (destination && !origin ? setOrigin : setDestination)(p.spot)}
                    >
                      <span className={`suggestion-tag tag-${p.kind}`}>{KIND_LABEL[p.kind]}</span>
                      {p.kind === "star" && <span className="quick-name">{p.spot.name}</span>}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {live && saved.trips.length > 0 && (
              <section aria-labelledby="trips-heading">
                <h2 id="trips-heading" className="section-title">Recent trips</h2>
                <ul className="recent-trips">
                  {saved.trips.map((trip) => (
                    <li key={`${spotKey(trip.origin)}>${spotKey(trip.destination)}`}>
                      <button
                        type="button"
                        className="recent-trip"
                        onClick={() => {
                          setOrigin(trip.origin);
                          setDestination(trip.destination);
                        }}
                      >
                        <span>{trip.origin.name}</span>
                        <span className="recent-arrow" aria-hidden="true">→</span>
                        <span>{trip.destination.name}</span>
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Forget the trip from ${trip.origin.name} to ${trip.destination.name}`}
                        title="Forget this trip"
                        onClick={() => forgetTrip(trip)}
                      >
                        <CloseIcon size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        {live && <UsageMeter />}
        <a className="guide-link" href="?guide">
          Setup, hosting and cost guide
        </a>
      </aside>

      <main className="stage">
        <div className="map-wrap">
          {live ? <MapView {...mapProps} /> : <DemoMap {...mapProps} />}
          <div className="map-controls">
            <label className="toggle">
              <input
                type="checkbox"
                checked={showTraffic}
                onChange={(e) => setShowTraffic(e.target.checked)}
              />
              Live traffic
            </label>
            {routes.some((r) => r.traffic.length > 0) && (
              <span className="legend" aria-label="Route colours">
                <span><i style={{ background: ROUTE_COLOR }} />Moving</span>
                <span><i style={{ background: "#f59e0b" }} />Slow</span>
                <span><i style={{ background: "#dc2626" }} />Jam</span>
              </span>
            )}
          </div>
        </div>

        {destination && (
          <DestinationPanel
            destination={destination}
            details={details}
            parking={parking}
            parkAt={parkAt}
            onParkAt={setParkAt}
            activeParkingId={activeParking}
            onHoverParking={setActiveParking}
            onLocateParking={(p) => {
              setActiveParking(p.id);
              setFocus({ ...p.location });
            }}
            street={street}
            onStreet={setStreet}
            onViewpoint={setViewpoint}
            tab={tab}
            onTab={setTab}
            live={live}
            arriveAt={arriveAt}
            parkArriveAt={parkArriveAt}
          />
        )}
      </main>
    </div>
  );
}
