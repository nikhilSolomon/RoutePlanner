// Google Places (new Place class in the Maps JavaScript API):
// search-as-you-type, destination details, and parking near a point.

import { haversine } from "./format";
import { count } from "./usage";
import type {
  LatLng,
  OpenPeriod,
  ParkingFacts,
  ParkingPlace,
  PlaceDetails,
  Spot,
} from "./types";

export interface Suggestion {
  placeId: string;
  main: string;
  secondary: string;
  resolve: () => Promise<Spot>;
}

export function newSessionToken(): google.maps.places.AutocompleteSessionToken {
  return new google.maps.places.AutocompleteSessionToken();
}

export async function suggestPlaces(
  input: string,
  sessionToken: google.maps.places.AutocompleteSessionToken,
  bias?: LatLng,
): Promise<Suggestion[]> {
  const request: google.maps.places.AutocompleteRequest = {
    input,
    sessionToken,
  };
  if (bias) request.locationBias = { center: bias, radius: 50_000 };

  const { suggestions } =
    await google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions(
      request,
    );
  count("search");

  const out: Suggestion[] = [];
  for (const s of suggestions) {
    const p = s.placePrediction;
    if (!p) continue;
    out.push({
      placeId: p.placeId,
      main: p.mainText?.text ?? p.text.text,
      secondary: p.secondaryText?.text ?? "",
      resolve: async () => {
        const place = p.toPlace();
        await place.fetchFields({
          fields: ["displayName", "formattedAddress", "location"],
        });
        count("places");
        if (!place.location) throw new Error("That place has no location.");
        return {
          placeId: place.id,
          name: place.displayName ?? p.text.text,
          address: place.formattedAddress ?? undefined,
          location: place.location.toJSON(),
        };
      },
    });
  }
  return out;
}

const PARKING_LABELS: [keyof google.maps.places.ParkingOptions, string][] = [
  ["hasFreeParkingLot", "Free parking lot"],
  ["hasPaidParkingLot", "Paid parking lot"],
  ["hasFreeGarageParking", "Free garage"],
  ["hasPaidGarageParking", "Paid garage"],
  ["hasFreeStreetParking", "Free street parking"],
  ["hasPaidStreetParking", "Paid street parking"],
  ["hasValetParking", "Valet parking"],
];

function parkingFacts(place: google.maps.places.Place): ParkingFacts {
  const options = place.parkingOptions;
  const available: string[] = [];
  let anyAnswer = false;
  if (options) {
    for (const [key, label] of PARKING_LABELS) {
      const value = options[key];
      if (value === true) available.push(label);
      if (value === true || value === false) anyAnswer = true;
    }
  }
  if (place.accessibilityOptions?.hasWheelchairAccessibleParking) {
    available.push("Wheelchair-accessible parking");
  }
  return { available, noneListed: anyAnswer && available.length === 0 };
}

const WEEK_MINUTES = 7 * 24 * 60;

/** Works out "open now" from the weekly hours, in the place's own time zone. */
function openFromHours(place: google.maps.places.Place): boolean | undefined {
  const periods = place.regularOpeningHours?.periods;
  const offset = place.utcOffsetMinutes;
  if (!periods?.length || offset === null || offset === undefined) return undefined;
  const local = new Date(Date.now() + offset * 60_000);
  const now =
    local.getUTCDay() * 1440 + local.getUTCHours() * 60 + local.getUTCMinutes();
  for (const period of periods) {
    if (!period.close) return true; // no closing time: open around the clock
    const start = period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
    let end = period.close.day * 1440 + period.close.hour * 60 + period.close.minute;
    if (end <= start) end += WEEK_MINUTES; // runs past the end of the week
    if (now >= start && now < end) return true;
    if (now + WEEK_MINUTES >= start && now + WEEK_MINUTES < end) return true;
  }
  return false;
}

/** The weekly hours as minutes of the week, for checking an arrival time. */
function periodsOf(place: google.maps.places.Place): OpenPeriod[] | undefined {
  try {
    const periods = place.regularOpeningHours?.periods;
    if (!periods?.length) return undefined;
    return periods.map((period) => {
      const open = period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
      if (!period.close) return { open, close: null };
      let close = period.close.day * 1440 + period.close.hour * 60 + period.close.minute;
      if (close <= open) close += WEEK_MINUTES; // runs past the end of the week
      return { open, close };
    });
  } catch {
    return undefined;
  }
}

async function openNow(
  place: google.maps.places.Place,
): Promise<boolean | undefined> {
  try {
    // isOpen() is not in every release channel, and can come back empty.
    if (typeof place.isOpen === "function") {
      const open = await place.isOpen();
      if (typeof open === "boolean") return open;
    }
  } catch {
    /* fall through to the weekly hours */
  }
  try {
    return openFromHours(place);
  } catch {
    return undefined;
  }
}

const DETAIL_FIELDS = [
  "displayName",
  "formattedAddress",
  "location",
  "rating",
  "userRatingCount",
  "photos",
  "reviews",
  "parkingOptions",
  "accessibilityOptions",
  "regularOpeningHours",
  "utcOffsetMinutes",
  "businessStatus",
  "googleMapsURI",
  "websiteURI",
  "editorialSummary",
  "primaryTypeDisplayName",
  "nationalPhoneNumber",
];

export async function fetchPlaceDetails(placeId: string): Promise<PlaceDetails> {
  const place = new google.maps.places.Place({ id: placeId });
  await place.fetchFields({ fields: DETAIL_FIELDS });
  count("places");
  if (!place.location) throw new Error("That place has no location.");

  const photos = (place.photos ?? []).slice(0, 12).map((photo) => {
    const author = photo.authorAttributions?.[0];
    return {
      url: photo.getURI({ maxWidth: 1600, maxHeight: 1200 }),
      thumb: photo.getURI({ maxWidth: 480, maxHeight: 360 }),
      credit: author?.displayName ?? undefined,
      creditUrl: author?.uri ?? undefined,
    };
  });

  const reviews = (place.reviews ?? [])
    .filter((r) => (r.text ?? "").trim().length > 0)
    .map((r) => ({
      author: r.authorAttribution?.displayName ?? "Google user",
      authorUrl: r.authorAttribution?.uri ?? undefined,
      authorPhoto: r.authorAttribution?.photoURI ?? undefined,
      rating: r.rating ?? undefined,
      text: r.text ?? "",
      when: r.relativePublishTimeDescription ?? undefined,
    }));

  return {
    id: place.id,
    name: place.displayName ?? "Destination",
    address: place.formattedAddress ?? undefined,
    location: place.location.toJSON(),
    kind: place.primaryTypeDisplayName ?? undefined,
    summary: place.editorialSummary ?? undefined,
    rating: place.rating ?? undefined,
    ratingCount: place.userRatingCount ?? undefined,
    openNow: await openNow(place),
    hours: place.regularOpeningHours?.weekdayDescriptions ?? undefined,
    periods: periodsOf(place),
    utcOffsetMinutes: place.utcOffsetMinutes ?? undefined,
    phone: place.nationalPhoneNumber ?? undefined,
    website: place.websiteURI ?? undefined,
    mapsUrl: place.googleMapsURI ?? undefined,
    closedPermanently: place.businessStatus === "CLOSED_PERMANENTLY",
    photos,
    reviews,
    parking: parkingFacts(place),
  };
}

const PARKING_FIELDS = [
  "displayName",
  "formattedAddress",
  "location",
  "rating",
  "userRatingCount",
  "regularOpeningHours",
  "utcOffsetMinutes",
  "businessStatus",
  "googleMapsURI",
  "parkingOptions",
];

export const PARKING_RADIUS_M = 800;

/** Parking lots and garages near a point, nearest first. */
export async function searchParkingNear(center: LatLng): Promise<ParkingPlace[]> {
  const { places } = await google.maps.places.Place.searchNearby({
    fields: PARKING_FIELDS,
    locationRestriction: { center, radius: PARKING_RADIUS_M },
    // Primary type only: plain includedTypes also returns garages, car
    // accessory shops and other businesses that merely have parking.
    includedPrimaryTypes: ["parking", "parking_lot", "parking_garage"],
    maxResultCount: 15,
    rankPreference: google.maps.places.SearchNearbyRankPreference.DISTANCE,
  });
  count("parking");

  const results = await Promise.all(
    places
      .filter((p) => p.location && p.businessStatus !== "CLOSED_PERMANENTLY")
      .map(async (p): Promise<ParkingPlace> => {
        const location = p.location!.toJSON();
        return {
          id: p.id,
          name: p.displayName ?? "Parking",
          address: p.formattedAddress ?? undefined,
          location,
          distanceMeters: haversine(center, location),
          rating: p.rating ?? undefined,
          ratingCount: p.userRatingCount ?? undefined,
          openNow: await openNow(p),
          periods: periodsOf(p),
          utcOffsetMinutes: p.utcOffsetMinutes ?? undefined,
          mapsUrl: p.googleMapsURI ?? undefined,
          facts: parkingFacts(p).available,
        };
      }),
  );
  return results.sort((a, b) => a.distanceMeters - b.distanceMeters);
}
