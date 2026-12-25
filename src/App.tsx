import { useEffect, useMemo, useState } from "react";
import { Guide } from "./components/Guide";
import { KeySetup } from "./components/KeySetup";
import { Planner } from "./components/Planner";
import { liveBackend } from "./lib/backend";
import { demoBackend } from "./lib/demo";
import { getApiKey, loadGoogleMaps, onAuthFailure } from "./lib/google";

type Phase =
  | { kind: "setup"; problem?: string }
  | { kind: "loading" }
  | { kind: "ready" };

export function App() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const demo = params.has("demo");
  // The setup guide is plain reading: it needs no key and loads nothing from Google.
  const guide = params.has("guide");
  const apiKey = useMemo(() => getApiKey(), []);
  const [phase, setPhase] = useState<Phase>(
    apiKey ? { kind: "loading" } : { kind: "setup" },
  );
  const backend = useMemo(() => liveBackend(apiKey), [apiKey]);

  useEffect(() => {
    if (demo || guide || !apiKey) return;
    const stop = onAuthFailure(() =>
      setPhase({
        kind: "setup",
        problem:
          "Google rejected this API key. Check that it is correct, that billing is on, and that the key's restrictions allow this site.",
      }),
    );
    loadGoogleMaps(apiKey).then(
      () => setPhase((p) => (p.kind === "loading" ? { kind: "ready" } : p)),
      (err: Error) => setPhase({ kind: "setup", problem: err.message }),
    );
    return stop;
  }, [demo, guide, apiKey]);

  if (guide) return <Guide />;
  if (demo) return <Planner backend={demoBackend} />;
  if (phase.kind === "setup") return <KeySetup problem={phase.problem} />;
  if (phase.kind === "loading") {
    return (
      <main className="setup">
        <p className="muted">Loading Google Maps…</p>
      </main>
    );
  }
  return <Planner backend={backend} />;
}
