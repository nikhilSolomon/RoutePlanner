import { useEffect, useMemo, useState } from "react";
import { formatDistance, walkMinutes } from "../lib/format";
import { arrivalLabel, arrivalTone, openAt } from "../lib/hours";
import { PARKING_RADIUS_M } from "../lib/places";
import { parkingMentions } from "../lib/reviews";
import {
  KIND_LABEL,
  forgetPlace,
  savePlace,
  savedKind,
  useSaved,
  type SavedKind,
} from "../lib/saved";
import { countOnce } from "../lib/usage";
import type {
  LatLng,
  OpenPeriod,
  ParkingPlace,
  PlaceDetails,
  PlacePhoto,
  Spot,
} from "../lib/types";
import { ChevronIcon, CloseIcon, ExternalIcon, Stars } from "./icons";
import { StreetView } from "./StreetView";

export type Loadable<T> =
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "none" }
  | { status: "error"; message: string };

export type PanelTab = "street" | "photos" | "reviews" | "parking";

export interface StreetTarget {
  location: LatLng;
  label: string;
}

interface Props {
  destination: Spot;
  details: Loadable<PlaceDetails>;
  parking: Loadable<ParkingPlace[]>;
  parkAt: ParkingPlace | null;
  onParkAt: (place: ParkingPlace | null) => void;
  activeParkingId: string | null;
  onHoverParking: (id: string | null) => void;
  onLocateParking: (place: ParkingPlace) => void;
  /** Set when Street View is showing a parking place instead of the destination. */
  street: StreetTarget | null;
  onStreet: (target: StreetTarget | null) => void;
  /** Told where the Street View on show was taken from. */
  onViewpoint: (from: LatLng | null) => void;
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  live: boolean;
  /** When the trip reaches the destination's door, once a route is chosen. */
  arriveAt: Date | null;
  /** When the trip reaches the car parks nearby (the end of the drive). */
  parkArriveAt: Date | null;
}

function OpenChip({ open }: { open: boolean | undefined }) {
  if (open === undefined) return null;
  return (
    <span className={`chip ${open ? "chip-good" : "chip-bad"}`}>
      {open ? "Open now" : "Closed now"}
    </span>
  );
}

/**
 * Whether the place is open at the moment the trip gets there. Falls back to
 * "open now" when there is no route yet or Google lists no hours for it.
 */
export function ArrivalChip({
  place,
  arrival,
}: {
  place: { openNow?: boolean; periods?: OpenPeriod[]; utcOffsetMinutes?: number };
  arrival: Date | null;
}) {
  const check = arrival ? openAt(place.periods, place.utcOffsetMinutes, arrival) : undefined;
  if (!check) return <OpenChip open={place.openNow} />;
  return <span className={`chip chip-${arrivalTone(check)}`}>{arrivalLabel(check)}</span>;
}

/** Keeps the place as Home, Work or a favourite, for one-tap trips later. */
function SaveControl({ spot }: { spot: Spot }) {
  const kind = savedKind(useSaved(), spot);
  const [choosing, setChoosing] = useState(false);

  if (kind) {
    return (
      <button
        type="button"
        className="save-button is-saved"
        title="Remove from saved places"
        onClick={() => forgetPlace(spot)}
      >
        ★ {KIND_LABEL[kind]}
      </button>
    );
  }
  if (!choosing) {
    return (
      <button type="button" className="save-button" onClick={() => setChoosing(true)}>
        ☆ Save
      </button>
    );
  }
  const choices: [SavedKind, string][] = [
    ["home", "Home"],
    ["work", "Work"],
    ["star", "Favourite"],
  ];
  return (
    <span className="save-choices" role="group" aria-label="Save this place as">
      Save as
      {choices.map(([value, label]) => (
        <button
          key={value}
          type="button"
          className="save-button"
          onClick={() => {
            savePlace(spot, value);
            setChoosing(false);
          }}
        >
          {label}
        </button>
      ))}
    </span>
  );
}

function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
}: {
  photos: PlacePhoto[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const photo = photos[index];
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndex((index + 1) % photos.length);
      if (e.key === "ArrowLeft") onIndex((index - 1 + photos.length) % photos.length);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, photos.length, onIndex, onClose]);

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Photo" onClick={onClose}>
      <button type="button" className="lightbox-close" aria-label="Close photo" onClick={onClose}>
        <CloseIcon size={22} />
      </button>
      {photos.length > 1 && (
        <button
          type="button"
          className="lightbox-nav lightbox-prev"
          aria-label="Previous photo"
          onClick={(e) => {
            e.stopPropagation();
            onIndex((index - 1 + photos.length) % photos.length);
          }}
        >
          <ChevronIcon dir="left" />
        </button>
      )}
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={photo.url} alt="" onLoad={() => countOnce("photos", photo.url)} />
        <figcaption>
          {index + 1} of {photos.length}
          {photo.credit && ` · Photo by ${photo.credit}`}
        </figcaption>
      </figure>
      {photos.length > 1 && (
        <button
          type="button"
          className="lightbox-nav lightbox-next"
          aria-label="Next photo"
          onClick={(e) => {
            e.stopPropagation();
            onIndex((index + 1) % photos.length);
          }}
        >
          <ChevronIcon dir="right" />
        </button>
      )}
    </div>
  );
}

export function DestinationPanel(props: Props) {
  const {
    destination,
    details,
    parking,
    parkAt,
    onParkAt,
    activeParkingId,
    onHoverParking,
    onLocateParking,
    street,
    onStreet,
    onViewpoint,
    tab,
    onTab,
    live,
    arriveAt,
    parkArriveAt,
  } = props;
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);

  const info = details.status === "ok" ? details.data : null;
  const lots = parking.status === "ok" ? parking.data : [];
  const photos = info?.photos ?? [];
  const reviews = info?.reviews ?? [];
  const mentions = useMemo(() => parkingMentions(info?.reviews ?? []), [info]);
  // A place with thousands of ratings but no photos or reviews means Google
  // held them back, which is what its free Demo Keys do.
  const withheld =
    live && info !== null && (info.ratingCount ?? 0) > 0 && photos.length === 0 && reviews.length === 0;
  const onGoogleMaps = info?.mapsUrl && (
    <>
      {" "}
      <a className="link" href={info.mapsUrl} target="_blank" rel="noreferrer">
        See them on Google Maps <ExternalIcon />
      </a>
    </>
  );
  const streetTarget = street ?? {
    location: destination.location,
    label: destination.name,
  };

  const tabs: { id: PanelTab; label: string; count?: number }[] = [
    { id: "street", label: "Street View" },
    { id: "parking", label: "Parking", count: parking.status === "ok" ? lots.length : undefined },
    { id: "photos", label: "Photos", count: info ? photos.length : undefined },
    { id: "reviews", label: "Reviews", count: info ? reviews.length : undefined },
  ];

  return (
    <section className="panel" aria-label="About the destination">
      <header className="panel-head">
        <div className="panel-title">
          <h2>{info?.name ?? destination.name}</h2>
          <p className="panel-sub">
            {[info?.kind, info?.address ?? destination.address].filter(Boolean).join(" · ")}
          </p>
          <div className="panel-facts">
            {info?.rating !== undefined && (
              <span className="rating">
                <strong>{info.rating.toFixed(1)}</strong>
                <Stars rating={info.rating} />
                {info.ratingCount !== undefined && (
                  <span className="muted">({info.ratingCount.toLocaleString()})</span>
                )}
              </span>
            )}
            {info?.closedPermanently ? (
              <span className="chip chip-bad">Permanently closed</span>
            ) : (
              info && <ArrivalChip place={info} arrival={arriveAt} />
            )}
            {info?.parking.available.map((fact) => (
              <span key={fact} className="chip chip-parking">
                {fact}
              </span>
            ))}
            {info?.parking.noneListed && (
              <span className="chip chip-bad">No parking on site</span>
            )}
            {info?.mapsUrl && (
              <a className="link" href={info.mapsUrl} target="_blank" rel="noreferrer">
                Google Maps <ExternalIcon />
              </a>
            )}
            {info?.website && (
              <a className="link" href={info.website} target="_blank" rel="noreferrer">
                Website <ExternalIcon />
              </a>
            )}
            {live && destination.placeId && (
              <SaveControl key={destination.placeId} spot={destination} />
            )}
          </div>
        </div>
        <div className="tabs" role="tablist" aria-label="Destination details">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`tabpanel-${t.id}`}
              className={`tab${tab === t.id ? " is-selected" : ""}`}
              onClick={() => onTab(t.id)}
            >
              {t.label}
              {t.count !== undefined && <span className="tab-count">{t.count}</span>}
            </button>
          ))}
        </div>
      </header>

      {/* Street View stays mounted so switching tabs does not reload imagery. */}
      <div
        className="panel-body panel-street"
        role="tabpanel"
        id="tabpanel-street"
        aria-labelledby="tab-street"
        hidden={tab !== "street"}
      >
        {street && (
          <div className="street-bar">
            <span>
              Showing parking: <strong>{street.label}</strong>
            </span>
            <button type="button" className="button button-small" onClick={() => onStreet(null)}>
              Back to destination
            </button>
          </div>
        )}
        <StreetView
          target={streetTarget.location}
          label={streetTarget.label}
          visible={tab === "street"}
          live={live}
          onViewpoint={onViewpoint}
        />
      </div>

      {tab === "parking" && (
        <div className="panel-body panel-scroll" role="tabpanel" id="tabpanel-parking" aria-labelledby="tab-parking">
          {info && (info.parking.available.length > 0 || info.parking.noneListed) && (
            <p className="parking-own">
              <strong>At {info.name}:</strong>{" "}
              {info.parking.noneListed
                ? "Google lists no parking on site."
                : info.parking.available.join(", ") + "."}
            </p>
          )}
          {reviews.length > 0 && (
            <section className="parking-said" aria-label="What reviews say about parking">
              <h3>What reviews say about parking</h3>
              {mentions.length === 0 ? (
                <p className="muted">
                  None of the {reviews.length === 1 ? "review" : `${reviews.length} reviews`} Google
                  sent for this place {reviews.length === 1 ? "mentions" : "mention"} parking.
                </p>
              ) : (
                <>
                  <ul>
                    {mentions.map((m, i) => (
                      <li key={i}>
                        <blockquote>
                          {m.lines.map((line, j) => (
                            <p key={j}>
                              {line.map((part, k) =>
                                part.hit ? <mark key={k}>{part.text}</mark> : part.text,
                              )}
                            </p>
                          ))}
                        </blockquote>
                        <span className="parking-said-by">
                          {m.review.rating !== undefined && <Stars rating={m.review.rating} />}
                          {m.review.author}
                          {m.review.when && <span className="muted"> · {m.review.when}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="muted parking-said-note">
                    From {mentions.length} of the {reviews.length} reviews Google sent for this
                    place.{" "}
                    <button type="button" className="link-button" onClick={() => onTab("reviews")}>
                      Read them in full
                    </button>
                  </p>
                </>
              )}
            </section>
          )}
          {parking.status === "loading" && <p className="empty">Looking for parking nearby…</p>}
          {parking.status === "error" && <p className="empty">{parking.message}</p>}
          {parking.status === "ok" && lots.length === 0 && (
            <p className="empty">
              No car parks listed within {formatDistance(PARKING_RADIUS_M)}. Check
              Street View for kerbside parking.
            </p>
          )}
          {lots.length > 0 && (
            <ul className="parking-list">
              {lots.map((p) => {
                const chosen = parkAt?.id === p.id;
                return (
                  <li
                    key={p.id}
                    className={`parking-card${activeParkingId === p.id ? " is-active" : ""}${chosen ? " is-chosen" : ""}`}
                    onMouseEnter={() => onHoverParking(p.id)}
                    onMouseLeave={() => onHoverParking(null)}
                  >
                    <div className="parking-head">
                      <span className="parking-badge" aria-hidden="true">P</span>
                      <div>
                        <h3>{p.name}</h3>
                        <p className="muted">
                          {formatDistance(p.distanceMeters)} away · about{" "}
                          {walkMinutes(p.distanceMeters)} min walk
                        </p>
                      </div>
                    </div>
                    <div className="parking-facts">
                      {p.rating !== undefined && (
                        <span className="rating">
                          <strong>{p.rating.toFixed(1)}</strong>
                          <Stars rating={p.rating} />
                          {p.ratingCount !== undefined && (
                            <span className="muted">({p.ratingCount.toLocaleString()})</span>
                          )}
                        </span>
                      )}
                      <ArrivalChip place={p} arrival={parkArriveAt} />
                      {p.facts.map((f) => (
                        <span key={f} className="chip chip-parking">
                          {f}
                        </span>
                      ))}
                    </div>
                    <div className="parking-actions">
                      <button
                        type="button"
                        className="button button-small"
                        onClick={() => {
                          onStreet({ location: p.location, label: p.name });
                          onTab("street");
                        }}
                      >
                        Street View
                      </button>
                      <button type="button" className="button button-small" onClick={() => onLocateParking(p)}>
                        Show on map
                      </button>
                      <button
                        type="button"
                        className={`button button-small${chosen ? " button-primary" : ""}`}
                        aria-pressed={chosen}
                        onClick={() => onParkAt(chosen ? null : p)}
                      >
                        {chosen ? "Parking here" : "Park here"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {tab === "photos" && (
        <div className="panel-body panel-scroll" role="tabpanel" id="tabpanel-photos" aria-labelledby="tab-photos">
          {details.status === "loading" && <p className="empty">Loading photos…</p>}
          {details.status !== "loading" && photos.length === 0 && (
            <p className="empty">
              {!live
                ? "The sample place has no photos. With a Google Maps key, the destination's photos appear here."
                : withheld
                  ? "Google did not send photos for this place. Its free Demo Keys leave out photos and reviews; a key with billing includes them."
                  : "Google has no photos for this place. Street View is the best look at it."}
              {live && onGoogleMaps}
            </p>
          )}
          {photos.length > 0 && (
            <ul className="photo-grid">
              {photos.map((photo, i) => (
                <li key={photo.thumb}>
                  <button type="button" onClick={() => setPhotoIndex(i)} aria-label={`Open photo ${i + 1}`}>
                    <img
                      src={photo.thumb}
                      alt=""
                      loading="lazy"
                      onLoad={() => countOnce("photos", photo.thumb)}
                    />
                  </button>
                  {photo.credit && (
                    <span className="photo-credit">
                      {photo.creditUrl ? (
                        <a href={photo.creditUrl} target="_blank" rel="noreferrer">
                          {photo.credit}
                        </a>
                      ) : (
                        photo.credit
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "reviews" && (
        <div className="panel-body panel-scroll" role="tabpanel" id="tabpanel-reviews" aria-labelledby="tab-reviews">
          {details.status === "loading" && <p className="empty">Loading reviews…</p>}
          {details.status === "error" && <p className="empty">{details.message}</p>}
          {details.status !== "loading" && details.status !== "error" && reviews.length === 0 && (
            <p className="empty">
              {withheld
                ? "Google did not send reviews for this place. Its free Demo Keys leave out reviews and photos; a key with billing includes them."
                : "No Google reviews for this place."}
              {onGoogleMaps}
            </p>
          )}
          {info?.summary && <p className="summary">{info.summary}</p>}
          {reviews.length > 0 && (
            <ul className="review-list">
              {reviews.map((r, i) => (
                <li key={i} className="review">
                  <div className="review-head">
                    {r.authorPhoto ? (
                      <img className="avatar" src={r.authorPhoto} alt="" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="avatar avatar-blank" aria-hidden="true">
                        {r.author.charAt(0)}
                      </span>
                    )}
                    <div>
                      <strong>
                        {r.authorUrl ? (
                          <a href={r.authorUrl} target="_blank" rel="noreferrer">
                            {r.author}
                          </a>
                        ) : (
                          r.author
                        )}
                      </strong>
                      <span className="review-meta">
                        {r.rating !== undefined && <Stars rating={r.rating} />}
                        {r.when && <span className="muted">{r.when}</span>}
                      </span>
                    </div>
                  </div>
                  <p>{r.text}</p>
                </li>
              ))}
            </ul>
          )}
          {info?.mapsUrl && reviews.length > 0 && (
            <p className="more">
              <a className="link" href={info.mapsUrl} target="_blank" rel="noreferrer">
                All reviews on Google Maps <ExternalIcon />
              </a>
            </p>
          )}
          {info?.hours && (
            <details className="hours">
              <summary>Opening hours</summary>
              <ul>
                {info.hours.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {photoIndex !== null && photos[photoIndex] && (
        <Lightbox
          photos={photos}
          index={photoIndex}
          onIndex={setPhotoIndex}
          onClose={() => setPhotoIndex(null)}
        />
      )}
    </section>
  );
}
