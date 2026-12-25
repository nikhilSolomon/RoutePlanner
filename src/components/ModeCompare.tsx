import { formatClock, formatDistance, formatDuration } from "../lib/format";
import { trafficDelayMinutes, trafficLevel } from "../lib/routes";
import { MODES, type Mode, type ModeResult } from "../lib/types";
import { ModeIcon } from "./icons";

interface Props {
  results: Record<Mode, ModeResult>;
  mode: Mode;
  onSelect: (mode: Mode) => void;
  /** When the trip starts; null means now. */
  departAt: Date | null;
}

export function ModeCompare({ results, mode, onSelect, departAt }: Props) {
  const best = MODES.map((m) => {
    const r = results[m.id];
    return r.status === "ok" ? r.routes[0] : null;
  });
  const durations = best.filter((r) => r !== null).map((r) => r.durationSec);
  const longest = Math.max(1, ...durations);
  const fastest = durations.length > 1 ? Math.min(...durations) : -1;
  const start = departAt ?? new Date();

  return (
    <ul className="modes" aria-label="Compare ways to travel">
      {MODES.map((m, i) => {
        const result = results[m.id];
        const route = best[i];
        const selected = m.id === mode;
        const delay = route && m.traffic ? trafficDelayMinutes(route) : 0;
        return (
          <li key={m.id}>
            <button
              type="button"
              className={`mode${selected ? " is-selected" : ""}`}
              aria-pressed={selected}
              disabled={!route}
              onClick={() => onSelect(m.id)}
            >
              {/* A bar as long as this mode takes, set along the foot of the row. */}
              {route && (
                <span className="mode-bar" aria-hidden="true">
                  <span
                    className="mode-bar-base"
                    style={{ width: `${(route.staticDurationSec / longest) * 100}%` }}
                  />
                  {route.durationSec > route.staticDurationSec && (
                    <span
                      className={`mode-bar-delay traffic-bg-${trafficLevel(route)}`}
                      style={{
                        width: `${((route.durationSec - route.staticDurationSec) / longest) * 100}%`,
                      }}
                    />
                  )}
                </span>
              )}
              <span className="mode-icon">
                <ModeIcon mode={m.id} size={22} />
              </span>
              <span className="mode-body">
                <span className="mode-top">
                  <span className="mode-name">
                    {m.label}
                    {route && route.durationSec === fastest && (
                      <span className="badge badge-good">Fastest</span>
                    )}
                  </span>
                  <span className="mode-time">
                    {route ? formatDuration(route.durationSec) : result.status === "loading" ? "…" : "—"}
                  </span>
                </span>
                {route ? (
                  <>
                    <span className="mode-meta">
                      <span>
                        {formatDistance(route.distanceMeters)}
                        {m.traffic &&
                          (delay >= 1 ? (
                            <span className={`traffic traffic-${trafficLevel(route)}`}>
                              {" "}· +{delay} min traffic
                            </span>
                          ) : (
                            <span className="traffic traffic-clear"> · No delays</span>
                          ))}
                      </span>
                      <span>
                        Arrive {formatClock(new Date(start.getTime() + route.durationSec * 1000))}
                      </span>
                    </span>
                  </>
                ) : (
                  <span className="mode-meta">
                    <span>
                      {result.status === "loading"
                        ? "Finding routes…"
                        : result.status === "ok"
                          ? ""
                          : result.message}
                    </span>
                  </span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
