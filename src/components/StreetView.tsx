import { useEffect, useRef, useState } from "react";
import { bearing, formatDistance, haversine } from "../lib/format";
import { setStreetViewInApp, streetViewInApp } from "../lib/settings";
import type { LatLng } from "../lib/types";
import { count } from "../lib/usage";
import { ExternalIcon } from "./icons";

interface Props {
  target: LatLng;
  label: string;
  /** False while another tab is showing; the panorama is kept, not rebuilt. */
  visible: boolean;
  live: boolean;
  /** Told where the camera of the view on show stood, for the map. */
  onViewpoint?: (from: LatLng | null) => void;
}

/** One place near the target where Street View imagery was taken. */
interface View {
  pano: string;
  from: LatLng;
  heading: number;
  imageDate?: string;
  offsetMeters: number;
  /** False for a visitor's photo sphere rather than Google's own imagery. */
  byGoogle: boolean;
  /** Taken from a road: its links to neighbouring panoramas name a street. */
  onRoad: boolean;
  /** Google's short name for where the camera stood, often a street address. */
  name?: string;
}

type Status =
  | { kind: "loading" }
  | { kind: "ok"; views: View[] }
  | { kind: "none" }
  | { kind: "error" };

type Source = "GOOGLE" | "OUTDOOR";
type Preference = "BEST" | "NEAREST";

// The view closest to the pin opens first, because that is the place itself.
// It is often inside the building or an old visitor photo, which says little
// about parking, so the views around it are offered as one-tap choices: the
// nearest outdoor one, and Google's best match at several distances, which is
// usually taken from a road. Looking these up costs nothing.
const ROAD_RADII = [60, 120, 200, 300, 500];
const MAX_VIEWS = 5;
/** Two views closer together than this show much the same thing. */
const SAME_SPOT_M = 40;

/** Closest first, without near-duplicates. */
function arrange(found: View[]): View[] {
  const sorted = [...found].sort((x, y) => x.offsetMeters - y.offsetMeters);
  const views: View[] = [];
  for (const v of sorted) {
    const repeat = views.some(
      (k) => k.pano === v.pano || haversine(k.from, v.from) < SAME_SPOT_M,
    );
    if (!repeat) views.push(v);
  }
  // A visitor's photo only leads if Google has nothing about as close.
  const first = views[0];
  if (first && !first.byGoogle) {
    const i = views.findIndex(
      (v) => v.byGoogle && v.offsetMeters - first.offsetMeters < 30,
    );
    if (i > 0) views.unshift(...views.splice(i, 1));
  }
  return views.slice(0, MAX_VIEWS);
}

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

/** How far the camera stood from the pin, and on which side of it. */
function distanceLabel(view: View): string {
  if (view.offsetMeters <= 15) return "at the pin";
  // `heading` looks from the camera to the pin; the camera is the other way.
  const side = COMPASS[Math.round(((view.heading + 180) % 360) / 45) % 8];
  return `${formatDistance(view.offsetMeters)} ${side}`;
}

function describe(view: View): string {
  return [
    view.byGoogle ? "Google street imagery" : "Visitor photo sphere",
    view.imageDate && ` from ${view.imageDate}`,
    view.offsetMeters > 15 && `, taken ${distanceLabel(view)} of the pin`,
  ]
    .filter(Boolean)
    .join("");
}

function formatImageDate(value?: string): string | undefined {
  if (!value) return undefined;
  const [year, month] = value.split("-").map(Number);
  if (!year) return undefined;
  if (!month) return String(year);
  return new Date(year, month - 1, 1).toLocaleDateString([], {
    month: "long",
    year: "numeric",
  });
}

/** Google Maps link that opens this exact panorama, already facing the place. */
function googleMapsStreetViewUrl(found: View): string {
  const params = new URLSearchParams({
    api: "1",
    map_action: "pano",
    pano: found.pano,
    viewpoint: `${found.from.lat},${found.from.lng}`,
    heading: found.heading.toFixed(0),
    pitch: "0",
    fov: "90",
  });
  return `https://www.google.com/maps/@?${params}`;
}

/**
 * The way out when the viewer shows Google's error instead of Street View (a
 * key without billing). A reload is the only way to clear that error from the
 * map as well.
 */
function backToGoogleMaps() {
  setStreetViewInApp(false);
  window.location.reload();
}

/** The choice of where Street View shows. Both are always on offer. */
function ShowIn({ inApp, onChange }: { inApp: boolean; onChange: (inApp: boolean) => void }) {
  return (
    <div className="streetview-mode" role="group" aria-label="Show Street View">
      <button
        type="button"
        aria-pressed={inApp}
        title="Look around without leaving the app. Uses one Street View load from your Google key each time the app opens. The first 5,000 a month are free, and Google offers no daily limit for it."
        onClick={() => onChange(true)}
      >
        In this app
      </button>
      <button
        type="button"
        aria-pressed={!inApp}
        title="Opens Street View in Google Maps. Uses nothing from your Google key."
        onClick={() => onChange(false)}
      >
        In Google Maps
      </button>
    </div>
  );
}

export function StreetView({ target, label, visible, live, onViewpoint }: Props) {
  const elRef = useRef<HTMLDivElement>(null);
  const panoRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [choice, setChoice] = useState(0);
  const [inApp, setInApp] = useState(streetViewInApp);
  // Once the viewer exists it is kept, hidden, so switching back and forth
  // does not build (and count) another one.
  const [hasCanvas, setHasCanvas] = useState(inApp);

  function showIn(next: boolean) {
    if (next === inApp) return;
    setStreetViewInApp(next);
    setInApp(next);
    if (next) setHasCanvas(true);
    else panoRef.current?.setVisible(false);
  }
  const { lat, lng } = target;

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    setStatus({ kind: "loading" });
    setChoice(0);
    const service = new google.maps.StreetViewService();

    // Looking up where imagery exists is free on every kind of key.
    async function lookup(
      radius: number,
      sources: Source[],
      preference: Preference,
    ): Promise<View | null> {
      try {
        const { data } = await service.getPanorama({
          location: { lat, lng },
          radius,
          preference: google.maps.StreetViewPreference[preference],
          sources: sources.length
            ? sources.map((s) => google.maps.StreetViewSource[s])
            : undefined,
        });
        if (!data.location?.pano) return null;
        const from = data.location.latLng?.toJSON() ?? { lat, lng };
        return {
          pano: data.location.pano,
          from,
          // Face the camera at the destination, not down the road.
          heading: bearing(from, { lat, lng }),
          imageDate: formatImageDate(data.imageDate),
          offsetMeters: haversine(from, { lat, lng }),
          byGoogle: /google/i.test(data.copyright ?? ""),
          onRoad: (data.links ?? []).some((l) => Boolean(l?.description?.trim())),
          name: data.location.shortDescription?.trim() || undefined,
        };
      } catch (err) {
        if ((err as { code?: string }).code === "ZERO_RESULTS") return null;
        throw err;
      }
    }

    Promise.all([
      lookup(500, [], "NEAREST"),
      lookup(500, ["OUTDOOR"], "NEAREST"),
      ...ROAD_RADII.map((radius) => lookup(radius, ["GOOGLE", "OUTDOOR"], "BEST")),
    ]).then(
      (found) => {
        if (cancelled) return;
        const views = arrange(found.filter((v) => v !== null));
        setStatus(views.length ? { kind: "ok", views } : { kind: "none" });
      },
      () => {
        if (!cancelled) setStatus({ kind: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [lat, lng, live]);

  const views = status.kind === "ok" ? status.views : [];
  const view: View | undefined = views[choice] ?? views[0];
  const pano = view?.pano;

  // Show the chosen view. One viewer is reused for every view and target.
  useEffect(() => {
    if (!inApp || !live) return;
    if (!view) {
      panoRef.current?.setVisible(false);
      return;
    }
    if (!elRef.current) return;
    const pov = { heading: view.heading, pitch: 0 };
    if (!panoRef.current) {
      panoRef.current = new google.maps.StreetViewPanorama(elRef.current, {
        pano: view.pano,
        pov,
        zoom: 0,
        addressControl: false,
        motionTracking: false,
        motionTrackingControl: false,
        imageDateControl: false,
      });
      count("streetView");
    } else {
      panoRef.current.setPano(view.pano);
      panoRef.current.setPov(pov);
      panoRef.current.setZoom(0);
      panoRef.current.setVisible(true);
      // It may have been hidden since it was last laid out.
      google.maps.event.trigger(panoRef.current, "resize");
    }
    // `view` is fully determined by its panorama id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pano, inApp, live]);

  // Let the map mark where the view on show was taken from.
  const onViewpointRef = useRef(onViewpoint);
  onViewpointRef.current = onViewpoint;
  const fromLat = view?.from.lat;
  const fromLng = view?.from.lng;
  useEffect(() => {
    const report = onViewpointRef.current;
    if (!report) return;
    report(fromLat === undefined || fromLng === undefined ? null : { lat: fromLat, lng: fromLng });
    return () => report(null);
  }, [fromLat, fromLng]);

  // A panorama laid out while hidden has no size; tell it when it reappears.
  useEffect(() => {
    if (visible && panoRef.current) {
      google.maps.event.trigger(panoRef.current, "resize");
    }
  }, [visible]);

  if (!live) {
    return (
      <div className="streetview">
        <div className="streetview-placeholder">
          <strong>Street View of {label}</strong>
          <p>
            With a Google Maps key, Street View of the destination opens from
            here, already turned to face it, with the date the imagery was
            taken.
          </p>
        </div>
      </div>
    );
  }

  const imagery = view ? describe(view) : "";
  const others = views.filter((v) => v !== view);

  return (
    <div className="streetview">
      {hasCanvas && <div ref={elRef} className="streetview-canvas" hidden={!inApp} />}

      {status.kind === "loading" && (
        <div className="streetview-overlay">Finding Street View…</div>
      )}
      {status.kind === "none" && (
        <div className="streetview-overlay">
          <strong>No Street View here</strong>
          <p>Google has no street-level imagery within 500 m of {label}.</p>
        </div>
      )}
      {status.kind === "error" && (
        <div className="streetview-overlay">
          <strong>Street View could not load</strong>
          <p>Check your connection and that Maps JavaScript API is enabled for your key.</p>
        </div>
      )}

      {view && !inApp && (
        <div className="streetview-overlay streetview-link">
          <ShowIn inApp={inApp} onChange={showIn} />
          <strong>Street View of {label}</strong>
          <p>{imagery}. It opens in Google Maps, already facing the place.</p>
          <a
            className="button button-primary"
            href={googleMapsStreetViewUrl(view)}
            target="_blank"
            rel="noreferrer"
          >
            Open the closest view <ExternalIcon />
          </a>
          {others.length > 0 && (
            <p className="streetview-others">
              Other views nearby:{" "}
              {others.map((v) => (
                <a
                  key={v.pano}
                  className="text-button"
                  href={googleMapsStreetViewUrl(v)}
                  target="_blank"
                  rel="noreferrer"
                  title={describe(v)}
                >
                  {v.name ?? (v.onRoad ? "Road view" : "View")}, {distanceLabel(v)}
                </a>
              ))}
            </p>
          )}
          <p className="streetview-small">
            Opening it in Google Maps uses nothing from your Google key.
            Showing it in this app needs a key with billing, and uses one
            Street View load each time the app opens.
          </p>
        </div>
      )}

      {view && inApp && (
        <>
          <div className="streetview-top">
            {views.length > 1 && (
              <div className="streetview-views" role="group" aria-label="Street View from">
                {views.map((v, i) => (
                  <button
                    key={v.pano}
                    type="button"
                    aria-pressed={v === view}
                    title={describe(v)}
                    onClick={(e) => {
                      setChoice(i);
                      e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                    }}
                  >
                    <strong>{i === 0 ? "Closest" : (v.name ?? "View")}</strong>
                    {v.onRoad && <span className="streetview-tag">road</span>}
                    <span>{distanceLabel(v)}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="streetview-tools">
              <ShowIn inApp={inApp} onChange={showIn} />
              <a href={googleMapsStreetViewUrl(view)} target="_blank" rel="noreferrer">
                Open this view <ExternalIcon />
              </a>
              <button
                type="button"
                title="If Google says it can't load Maps correctly, your key has no billing. This switches Street View to Google Maps and reloads the app."
                onClick={backToGoogleMaps}
              >
                Not loading?
              </button>
            </div>
          </div>
          <p className="streetview-caption">{imagery}</p>
        </>
      )}
    </div>
  );
}
