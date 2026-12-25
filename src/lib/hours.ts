// Will a place be open at the moment you get there? Worked out from its
// weekly opening hours, which arrive with the place details at no extra cost.

import { formatDuration } from "./format";
import type { OpenPeriod } from "./types";

export const WEEK_MINUTES = 7 * 24 * 60;

/** Open on arrival, but shutting within this many minutes, is worth a warning. */
const CLOSING_SOON_MINUTES = 60;

export interface ArrivalCheck {
  /** open: fine. closing: open, but it shuts soon after. closed: shut on arrival. */
  state: "open" | "closing" | "closed";
  /**
   * Minutes from arrival until it closes (open, closing) or opens (closed).
   * Null when it never closes.
   */
  minutes: number | null;
  /** Clock time of that change at the place, with the weekday when it is another day. */
  at: string | null;
}

/** Minute of the week (Sunday 00:00 = 0) at the place, for a moment in time. */
function weekMinute(when: Date, utcOffsetMinutes: number): number {
  const local = new Date(when.getTime() + utcOffsetMinutes * 60_000);
  return local.getUTCDay() * 1440 + local.getUTCHours() * 60 + local.getUTCMinutes();
}

/** "21:00", or "Mon 09:00" when that is not the day of arrival. */
function clockLabel(minuteOfWeek: number, arrivalDay: number): string {
  const m = ((minuteOfWeek % WEEK_MINUTES) + WEEK_MINUTES) % WEEK_MINUTES;
  const day = Math.floor(m / 1440);
  // 1 January 2023 was a Sunday, so day N of that week is weekday N.
  const date = new Date(Date.UTC(2023, 0, 1 + day, Math.floor((m % 1440) / 60), m % 60));
  const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  if (day === arrivalDay) return time;
  return `${date.toLocaleDateString([], { weekday: "short", timeZone: "UTC" })} ${time}`;
}

/**
 * Whether a place is open at `when`. Undefined when its hours are not known.
 * Uses the place's current offset from UTC, so a clock change between now and
 * the arrival is not accounted for.
 */
export function openAt(
  periods: OpenPeriod[] | undefined,
  utcOffsetMinutes: number | undefined,
  when: Date,
): ArrivalCheck | undefined {
  if (!periods?.length || utcOffsetMinutes === undefined) return undefined;
  if (periods.some((p) => p.close === null)) return { state: "open", minutes: null, at: null };

  const now = weekMinute(when, utcOffsetMinutes);
  const arrivalDay = Math.floor(now / 1440);

  for (const period of periods) {
    const close = period.close as number;
    const at = now >= period.open ? now : now + WEEK_MINUTES;
    if (at < period.open || at >= close) continue;

    // Open. Follow on through any period that starts the minute this one ends
    // (hours listed day by day for a place that stays open past midnight).
    let end = close;
    for (let i = 0; i < periods.length; i++) {
      const next = periods.find((p) => p.open === end % WEEK_MINUTES && p.close !== null);
      if (!next) break;
      end += (next.close as number) - next.open;
      if (end - at >= WEEK_MINUTES) return { state: "open", minutes: null, at: null };
    }
    const minutes = end - at;
    return {
      state: minutes <= CLOSING_SOON_MINUTES ? "closing" : "open",
      minutes,
      at: clockLabel(end, arrivalDay),
    };
  }

  // Closed: when does it open next?
  let wait = Infinity;
  for (const period of periods) {
    wait = Math.min(wait, (((period.open - now) % WEEK_MINUTES) + WEEK_MINUTES) % WEEK_MINUTES);
  }
  if (!Number.isFinite(wait)) return { state: "closed", minutes: null, at: null };
  return { state: "closed", minutes: wait, at: clockLabel(now + wait, arrivalDay) };
}

export type Tone = "good" | "warn" | "bad";

export function arrivalTone(check: ArrivalCheck): Tone {
  return check.state === "open" ? "good" : check.state === "closing" ? "warn" : "bad";
}

/** A few words for a chip, e.g. "Open on arrival · closes 21:00". */
export function arrivalLabel(check: ArrivalCheck): string {
  if (check.state === "closed") {
    return check.at ? `Closed on arrival · opens ${check.at}` : "Closed on arrival";
  }
  if (check.state === "closing" && check.minutes !== null) {
    return `Closes ${formatDuration(check.minutes * 60)} after you arrive`;
  }
  return check.at ? `Open on arrival · closes ${check.at}` : "Open on arrival · 24 hours";
}

/** A full sentence for a warning, or null when there is nothing to warn about. */
export function arrivalWarning(check: ArrivalCheck | undefined, name: string): string | null {
  if (!check || check.state === "open") return null;
  if (check.state === "closed") {
    return check.at
      ? `${name} is closed when you arrive. It opens ${check.at}.`
      : `${name} is closed when you arrive.`;
  }
  return `${name} closes ${formatDuration((check.minutes ?? 0) * 60)} after you arrive, at ${check.at}.`;
}
