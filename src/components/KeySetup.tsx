import { useState } from "react";
import { envKey, saveApiKey, siteAddress } from "../lib/google";
import { LogoMark } from "./icons";

export function KeySetup({ problem }: { problem?: string }) {
  const [value, setValue] = useState("");
  const fromEnv = envKey() !== "";

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    saveApiKey(value);
    window.location.href = window.location.pathname;
  }

  return (
    <main className="setup">
      <div className="setup-card">
        <div className="setup-brand">
          <LogoMark size={40} />
          <h1>Route Planner</h1>
        </div>
        <p className="setup-lead">
          Compare routes by car, motorbike, transit, cycle and on foot with live
          traffic, then check the destination before you leave: Street View,
          photos, reviews and parking nearby.
        </p>

        {problem && (
          <p className="notice notice-error" role="alert">
            {problem}
          </p>
        )}

        <div className="notice setup-guide">
          <span>
            <strong>First time?</strong> The guide covers the key, staying at
            zero cost, hosting and installing on a phone.
          </span>
          <a className="button button-small" href="?guide">
            Open the guide
          </a>
        </div>

        <h2>Connect Google Maps</h2>
        <p>
          The app runs on your own Google Maps Platform key. In{" "}
          <a href="https://console.cloud.google.com/google/maps-apis" target="_blank" rel="noreferrer">
            Google Cloud Console
          </a>
          :
        </p>
        <ol className="setup-steps">
          <li>Create a project and turn on billing (Google includes a free monthly allowance).</li>
          <li>
            Enable three APIs: <strong>Maps JavaScript API</strong>,{" "}
            <strong>Places API (New)</strong> and <strong>Routes API</strong>.
          </li>
          <li>
            Create an API key under Credentials. Restrict it to this site's
            address (<code>{siteAddress()}</code>) and to those three APIs.
          </li>
        </ol>

        {fromEnv ? (
          <p className="notice">
            A key is set in <code>.env.local</code>. Fix it there and restart the dev server.
          </p>
        ) : (
          <form className="setup-form" onSubmit={save}>
            <label htmlFor="api-key">API key</label>
            <div className="setup-row">
              <input
                id="api-key"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="AIza…"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
              <button type="submit" className="button button-primary" disabled={!value.trim()}>
                Save key
              </button>
            </div>
            <p className="hint">
              Stored only in this browser, on this device. It is never sent
              anywhere except to Google.
            </p>
          </form>
        )}

        <p className="setup-demo">
          No key yet? <a href="?demo">Look around with sample data</a>.
        </p>
      </div>
    </main>
  );
}
