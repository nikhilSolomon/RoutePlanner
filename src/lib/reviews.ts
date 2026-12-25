// Picks out what a place's reviews say about parking, so the lines that
// matter for the trip are not buried in the Reviews tab. Works on the reviews
// already loaded with the place, so it costs nothing extra.

import type { PlaceReview } from "./types";

// English words only: reviews in other languages are not matched.
const PARKING_WORDS =
  /\b(parking|parked|car\s?parks?|valet|garages?|(?:to|can|could|cannot|can't|couldn't) park|park (?:your|my|the|our|a) (?:car|bike|vehicle|scooter|two[- ]wheeler))\b/gi;

const MAX_SENTENCE = 240;
const MAX_PER_REVIEW = 2;

export interface TextPart {
  text: string;
  /** True for the word or phrase about parking. */
  hit: boolean;
}

export interface ParkingMention {
  review: PlaceReview;
  /** The sentences that mention parking, each split around the matching words. */
  lines: TextPart[][];
}

function split(sentence: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  // matchAll starts from the pattern's lastIndex, which earlier tests move.
  PARKING_WORDS.lastIndex = 0;
  for (const match of sentence.matchAll(PARKING_WORDS)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: sentence.slice(last, start), hit: false });
    parts.push({ text: match[0], hit: true });
    last = start + match[0].length;
  }
  if (last < sentence.length) parts.push({ text: sentence.slice(last), hit: false });
  return parts;
}

/** Shortens a long sentence around its first mention of parking. */
function trim(sentence: string): string {
  if (sentence.length <= MAX_SENTENCE) return sentence;
  PARKING_WORDS.lastIndex = 0;
  const at = PARKING_WORDS.exec(sentence)?.index ?? 0;
  PARKING_WORDS.lastIndex = 0;
  const start = Math.max(0, Math.min(at - 60, sentence.length - MAX_SENTENCE));
  const cut = sentence.slice(start, start + MAX_SENTENCE).trim();
  return `${start > 0 ? "…" : ""}${cut}${start + MAX_SENTENCE < sentence.length ? "…" : ""}`;
}

/** The reviews that mention parking, with just the sentences that do. */
export function parkingMentions(reviews: PlaceReview[]): ParkingMention[] {
  const out: ParkingMention[] = [];
  for (const review of reviews) {
    const sentences = review.text.match(/[^.!?\n]+[.!?]*/g) ?? [];
    const lines = sentences
      .map((s) => s.trim())
      .filter((s) => {
        PARKING_WORDS.lastIndex = 0;
        return PARKING_WORDS.test(s);
      })
      .slice(0, MAX_PER_REVIEW)
      .map((s) => split(trim(s)));
    PARKING_WORDS.lastIndex = 0;
    if (lines.length > 0) out.push({ review, lines });
  }
  return out;
}
