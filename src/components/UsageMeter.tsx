import { formatClock } from "../lib/format";
import { METERS, nextReset, useUsage } from "../lib/usage";

/** Today's Google requests from this browser, against the daily caps. */
export function UsageMeter() {
  const usage = useUsage();
  const rows = METERS.map((m) => {
    const used = usage.counts[m.id] ?? 0;
    return { ...m, used, share: m.cap ? used / m.cap : 0 };
  });
  // The headline is whichever cap is closest to running out.
  const tightest = rows.reduce((a, b) => (b.share > a.share ? b : a));
  const level = (share: number) => (share >= 1 ? "full" : share >= 0.8 ? "high" : "ok");

  return (
    <details className={`usage usage-${level(tightest.share)}`}>
      <summary>
        <span>Google requests today</span>
        <span className="usage-headline">
          {tightest.share >= 1
            ? `${tightest.label}: limit reached`
            : `${tightest.label} ${tightest.used} of ${tightest.cap}`}
        </span>
      </summary>
      <ul className="usage-rows">
        {rows.map((row) => (
          <li key={row.id} title={row.what}>
            <span className="usage-label">{row.label}</span>
            <span className="usage-count">
              {row.used}
              {row.cap !== null && <span className="muted"> / {row.cap}</span>}
            </span>
            {row.cap !== null && (
              <span className={`usage-bar usage-${level(row.share)}`} aria-hidden="true">
                <span style={{ width: `${Math.min(100, row.share * 100)}%` }} />
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="hint">
        Counted by this browser, so use from elsewhere is not included; the
        Google Cloud console has the exact totals. Limits reset at{" "}
        {formatClock(nextReset())} (midnight Pacific time).
      </p>
    </details>
  );
}
