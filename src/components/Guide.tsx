// The step-by-step guide for someone setting the app up for themselves: getting
// a Google Maps key, making sure it can never bill them, putting the app
// online, and installing it on a phone. Opened with ?guide.
//
// The figures in LIMITS and the free amounts below come from Google's global
// price list and were checked on CHECKED. The per-day numbers are the ones
// that guarantee zero charges. Keep them in step with METERS in
// src/lib/usage.ts, which the in-app counter uses.

import { useState } from "react";
import { siteAddress } from "../lib/google";
import { LogoMark } from "./icons";

const CHECKED = "25 December 2026";

const CONSOLE = "https://console.cloud.google.com";
const LINKS = {
  demoKey: `${CONSOLE}/google/maps-hosted/tos`,
  billing: `${CONSOLE}/billing`,
  apis: `${CONSOLE}/google/maps-apis/api-list`,
  credentials: `${CONSOLE}/google/maps-apis/credentials`,
  quotas: `${CONSOLE}/google/maps-apis/quotas`,
  budgets: `${CONSOLE}/billing/budgets`,
  prices: "https://developers.google.com/maps/billing-and-pricing/pricing",
  india: "https://developers.google.com/maps/billing-and-pricing/india",
};

interface Limit {
  api: string;
  quota: string;
  perDay: string;
  free: string;
  after: string;
  note: string;
}

const LIMITS: Limit[] = [
  {
    api: "Routes API",
    quota: "ComputeRoutes",
    perDay: "80",
    free: "1,000 by car or motorbike, 10,000 others",
    after: "$15 car or motorbike, $5 others",
    note: "A trip search sends five, two of them by car and motorbike. Choosing a car park sends five more and one for the walk. 80 a day is 16 searches.",
  },
  {
    api: "Places API (New)",
    quota: "GetPlace",
    perDay: "32",
    free: "1,000",
    after: "up to $25",
    note: "Picking a search result, and the destination's details and reviews.",
  },
  {
    api: "Places API (New)",
    quota: "SearchNearby",
    perDay: "32",
    free: "1,000",
    after: "$35 or more",
    note: "The parking search, one per destination.",
  },
  {
    api: "Places API (New)",
    quota: "GetPhotoMedia",
    perDay: "32",
    free: "1,000",
    after: "$7",
    note: "One per photo shown, and only when the Photos tab is opened.",
  },
  {
    api: "Places API (New)",
    quota: "AutocompletePlaces",
    perDay: "300",
    free: "10,000",
    after: "$2.83",
    note: "Suggestions while typing a place.",
  },
  {
    api: "Maps JavaScript API",
    quota: "Map loads",
    perDay: "300",
    free: "10,000",
    after: "$7",
    note: "One each time the app opens.",
  },
];

interface Step {
  id: string;
  title: string;
  time: string;
}

const STEPS: Step[] = [
  { id: "key", title: "Get a Google Maps key", time: "10 min" },
  { id: "caps", title: "Make sure it can never charge you", time: "10 min" },
  { id: "host", title: "Put the app online", time: "10 min" },
  { id: "phone", title: "Install it on your phone", time: "2 min" },
  { id: "start", title: "Add your key and go", time: "1 min" },
];

const DONE_KEY = "routePlanner.guideDone";

function loadDone(): string[] {
  try {
    const raw = localStorage.getItem(DONE_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

/** A line or block the reader will type or paste somewhere, with a copy button. */
function Copyable({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const block = text.includes("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* no clipboard here (plain http on a network address): select by hand */
    }
  }

  return (
    <div className={`copyable${block ? " copyable-block" : ""}`}>
      {block ? <pre>{text}</pre> : <code>{text}</code>}
      <button type="button" className="button button-small" onClick={copy} aria-label={`Copy ${label ?? text}`}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

const CADDYFILE = `routes.example.com {
	root * /var/www/route-planner
	file_server
	header /sw.js Cache-Control "no-cache"
	header /assets/* Cache-Control "public, max-age=31536000, immutable"
}`;

type Host = "upload" | "github" | "server" | "wifi";

const HOSTS: { id: Host; label: string }[] = [
  { id: "upload", label: "Free upload" },
  { id: "github", label: "GitHub Pages" },
  { id: "server", label: "My own server" },
  { id: "wifi", label: "Home Wi-Fi only" },
];

export function Guide() {
  const [done, setDone] = useState<string[]>(loadDone);
  const [host, setHost] = useState<Host>("upload");

  const site = siteAddress();
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);

  function toggle(id: string) {
    setDone((list) => {
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      try {
        localStorage.setItem(DONE_KEY, JSON.stringify(next));
      } catch {
        /* private browsing: the ticks just won't be remembered */
      }
      return next;
    });
  }

  const section = (index: number, children: React.ReactNode) => {
    const step = STEPS[index];
    const ticked = done.includes(step.id);
    return (
      <section className={`guide-step${ticked ? " is-done" : ""}`} id={step.id} aria-labelledby={`${step.id}-title`}>
        <header className="guide-step-head">
          <span className="guide-num" aria-hidden="true">
            {index + 1}
          </span>
          <h2 id={`${step.id}-title`}>{step.title}</h2>
          <label className="guide-tick">
            <input type="checkbox" checked={ticked} onChange={() => toggle(step.id)} />
            <span>Done</span>
          </label>
        </header>
        <div className="guide-body">{children}</div>
      </section>
    );
  };

  return (
    <div className="guide">
      <header className="guide-top">
        <a className="guide-brand" href="./" aria-label="Route Planner, back to the app">
          <LogoMark size={32} />
          <span>Route Planner</span>
        </a>
        <a className="button" href="./">
          Back to the app
        </a>
      </header>

      <main className="guide-main">
        <div className="guide-intro">
          <h1>Set it up for yourself</h1>
          <p className="guide-lead">
            Five steps, about half an hour, and it costs nothing if you do step 2.
            The app runs on your own Google Maps key, so your searches use your
            own free monthly amounts and nobody else's.
          </p>
          <ol className="guide-nav" aria-label="Steps">
            {STEPS.map((step, i) => (
              <li key={step.id} className={done.includes(step.id) ? "is-done" : undefined}>
                <a href={`#${step.id}`}>
                  <span className="guide-nav-num" aria-hidden="true">
                    {done.includes(step.id) ? "✓" : i + 1}
                  </span>
                  <span className="guide-nav-title">{step.title}</span>
                  <span className="guide-nav-time">{step.time}</span>
                </a>
              </li>
            ))}
          </ol>
          <p className="guide-progress" role="status">
            {done.length === STEPS.length
              ? "All five steps done."
              : `${done.length} of ${STEPS.length} done. Ticks are remembered in this browser.`}
          </p>
        </div>

        <aside className="guide-aside" aria-label="Before you start">
          <h2>Just want a look first?</h2>
          <ul>
            <li>
              <a href="?demo">Open the app with sample data</a>. No Google account, nothing to set up.
            </li>
            <li>
              Or get Google's free <Out href={LINKS.demoKey}>Maps Demo Key</Out>. No card needed and it can
              never charge. It allows 100 requests a day to each API, which is about 20 trip searches, and
              leaves out photos, reviews and Street View inside the app. Needs a personal Google account,
              not a work one.
            </li>
          </ul>
        </aside>

        {section(
          0,
          <>
            <p>
              You need a Google account and a card. Google asks for the card to open a billing account;
              step 2 is what keeps it from ever being charged.
            </p>
            <ol className="setup-steps">
              <li>
                Open <Out href={LINKS.credentials}>Google Cloud Console</Out> and sign in. Create a project
                when it asks. Any name works.
              </li>
              <li>
                Open <Out href={LINKS.billing}>Billing</Out>, create a billing account with your card, and
                link it to the project.
              </li>
              <li>
                Open <Out href={LINKS.apis}>APIs</Out> and enable these three. Leave the rest off.
                <ul className="guide-chips">
                  <li>Maps JavaScript API</li>
                  <li>Places API (New)</li>
                  <li>Routes API</li>
                </ul>
              </li>
              <li>
                Open <Out href={LINKS.credentials}>Credentials</Out>, choose "Create credentials", then
                "API key". Copy the key somewhere private. It starts with <code>AIza</code>.
              </li>
              <li>
                Lock the key so it only works for you. Open the key, then:
                <ul className="guide-list">
                  <li>
                    Under "Application restrictions" choose "Websites" and add the address the app runs
                    at. For this copy that is:
                    <Copyable text={site} label="this site's address" />
                    {local && (
                      <span className="guide-small">
                        You are on this computer's own address. After step 3, add your online address
                        the same way, ending in <code>/*</code>.
                      </span>
                    )}
                  </li>
                  <li>
                    Under "API restrictions" choose "Restrict key" and tick the same three APIs.
                  </li>
                </ul>
              </li>
            </ol>
            <p className="notice">
              <strong>Why lock it.</strong> A key used in a web page can be read by anyone who opens that
              page. Locked to your address, a copied key does nothing anywhere else.
            </p>
          </>,
        )}

        {section(
          1,
          <>
            <h3>What Google does if you change nothing</h3>
            <ul className="guide-list">
              <li>
                <strong>No daily limit.</strong> The only built-in limit is speed: the Routes API accepts
                3,000 requests a minute.
              </li>
              <li>
                <strong>Free up to a point, then automatic charges.</strong> Each month the first 1,000,
                5,000 or 10,000 requests of each kind are free. Anything past that goes on your card
                without asking.
              </li>
              <li>
                <strong>A budget alert only sends an email.</strong> It does not stop requests.
              </li>
              <li>
                <strong>Adding a card or autopay does not raise the free amounts.</strong> It removes the
                Demo Key's 100-a-day limit and puts nothing in its place. That is why you set your own
                limits now.
              </li>
            </ul>

            <h3>Set a daily limit on each kind of request</h3>
            <p>
              A daily limit is a hard stop: when it is reached Google refuses further requests until
              midnight Pacific time, and nothing is charged. These numbers keep a full 31-day month inside
              the free amounts.
            </p>
            <ol className="setup-steps">
              <li>
                Open <Out href={LINKS.quotas}>Quotas</Out> and pick an API from the list at the top.
              </li>
              <li>
                Find the row named in the table that ends in "per day", tick it and choose "Edit".
              </li>
              <li>Type the number from the table and save. Repeat for each row.</li>
              <li>
                Set every other "per day" row on those three APIs to 0. The app does not use them.
              </li>
            </ol>

            <div className="guide-table-wrap">
              <table className="guide-table">
                <thead>
                  <tr>
                    <th scope="col">Quota to edit</th>
                    <th scope="col" className="is-num">
                      Per day
                    </th>
                    <th scope="col">Free each month</th>
                    <th scope="col">Past that, per 1,000</th>
                  </tr>
                </thead>
                <tbody>
                  {LIMITS.map((row) => (
                    <tr key={row.quota}>
                      <th scope="row">
                        <span className="guide-quota">{row.quota}</span>
                        <span className="guide-small">
                          {row.api}. {row.note}
                        </span>
                      </th>
                      <td className="is-num" data-label="Per day">
                        <strong>{row.perDay}</strong>
                      </td>
                      <td data-label="Free each month">{row.free}</td>
                      <td data-label="Past that, per 1,000">{row.after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="guide-small">
              Prices are Google's standard US dollar list, checked on {CHECKED}; you are billed in your
              own currency. <Out href={LINKS.prices}>Google's price list</Out> is the authority.
            </p>

            <h3>Two things a daily limit does not cover</h3>
            <ul className="guide-list">
              <li>
                <strong>Street View inside the app.</strong> Google offers no daily limit for it. The first
                5,000 a month are free, one is used each time a destination opens, and past that it is $14
                per 1,000. To rule it out, choose "In Google Maps" on the Street View tab. You can switch
                back to "In this app" at any time.
              </li>
              <li>
                <strong>Other projects on the same billing account.</strong> The free amounts are shared
                across all of them.
              </li>
            </ul>

            <h3>Add an email alert as a backstop</h3>
            <p>
              Open <Out href={LINKS.budgets}>Budgets and alerts</Out>, create a budget with a small amount
              such as ₹50 or $1, and keep the alerts at 50%, 90% and 100%. With the daily limits in place
              it should never fire. If it does, something is using the key that should not be.
            </p>

            <p className="notice">
              <strong>In India?</strong> Google gives accounts billed in India, with most of their use in
              India, seven times the free amounts: 7,000, 35,000 and 70,000. It applies by itself when an
              account qualifies. <Out href={LINKS.india}>Check Google's India page</Out> before raising any
              limit above the table.
            </p>
          </>,
        )}

        {section(
          2,
          <>
            <p>
              A phone can only install the app from a web address that starts with <code>https</code>. The
              app is a folder of plain files with no server code, so any web host will do.
            </p>
            <h3>First, make the folder</h3>
            <p>
              On a computer with <Out href="https://nodejs.org">Node.js</Out> 22 or newer, in the project
              folder:
            </p>
            <Copyable text="npm install" />
            <Copyable text="npm run build" />
            <p>
              This makes a folder called <code>dist</code>. That folder is the whole app. Your key is not
              in it, as long as you have not made a <code>.env.local</code> file.
            </p>

            <h3>Then choose where it lives</h3>
            <div className="segmented guide-hosts" role="group" aria-label="Where to host">
              {HOSTS.map((h) => (
                <button key={h.id} type="button" aria-pressed={host === h.id} onClick={() => setHost(h.id)}>
                  {h.label}
                </button>
              ))}
            </div>

            {host === "upload" && (
              <div className="guide-option">
                <p>The quickest way, with no server and no account settings to learn.</p>
                <ol className="setup-steps">
                  <li>
                    Sign up with a free static host. <Out href="https://app.netlify.com/drop">Netlify Drop</Out>{" "}
                    and <Out href="https://pages.cloudflare.com">Cloudflare Pages</Out> both take a folder
                    upload.
                  </li>
                  <li>
                    Drag the <code>dist</code> folder onto the upload area.
                  </li>
                  <li>
                    You get an address that starts with <code>https://</code>. That is your app.
                  </li>
                </ol>
                <p className="guide-small">To update later, build again and upload the new folder.</p>
              </div>
            )}

            {host === "github" && (
              <div className="guide-option">
                <p>Free, and it rebuilds by itself whenever you push a change.</p>
                <ol className="setup-steps">
                  <li>Put the project in a GitHub repository.</li>
                  <li>
                    In the repository, open Settings, then Pages, and set "Source" to "GitHub Actions".
                  </li>
                  <li>
                    Push to the <code>main</code> branch. The included file{" "}
                    <code>.github/workflows/pages.yml</code> builds and publishes it.
                  </li>
                  <li>
                    Your address is <code>https://your-name.github.io/your-repository/</code>.
                  </li>
                </ol>
              </div>
            )}

            {host === "server" && (
              <div className="guide-option">
                <p>
                  For a server you already run, with a domain name pointing at it. Caddy is the least
                  work because it sets up https by itself.
                </p>
                <ol className="setup-steps">
                  <li>
                    Copy the folder to the server:
                    <Copyable text="rsync -av --delete dist/ you@your-server:/var/www/route-planner/" />
                  </li>
                  <li>
                    Install <Out href="https://caddyserver.com/docs/install">Caddy</Out> and put this in its{" "}
                    <code>Caddyfile</code>, with your own domain name:
                    <Copyable text={CADDYFILE} label="the Caddyfile" />
                  </li>
                  <li>
                    Reload it:
                    <Copyable text="sudo systemctl reload caddy" />
                  </li>
                </ol>
                <p className="guide-small">
                  Using nginx or Apache? A ready nginx file is in <code>deploy/nginx.conf</code>. Any server
                  works if it serves the folder over https and does not keep an old <code>sw.js</code>.
                </p>
              </div>
            )}

            {host === "wifi" && (
              <div className="guide-option">
                <p>
                  No hosting at all. It works only while this computer is on and the phone is on the same
                  Wi-Fi, and without "use my location" or opening with no signal, because those need https.
                </p>
                <Copyable text="npm run preview -- --host" />
                <p>
                  The command prints a "Network" address such as <code>http://192.168.1.20:4174</code>.
                  Open that on the phone.
                </p>
              </div>
            )}

            <p className="notice">
              <strong>After hosting,</strong> go back to your key in{" "}
              <Out href={LINKS.credentials}>Credentials</Out> and add the new address under "Websites",
              ending in <code>/*</code>. Until you do, Google rejects the key on the new address.
            </p>
          </>,
        )}

        {section(
          3,
          <>
            <p>Open your app's address on the phone, then:</p>
            <div className="guide-phones">
              <div className="guide-phone">
                <h3>iPhone or iPad</h3>
                <ol className="setup-steps">
                  <li>Open the address in Safari.</li>
                  <li>Tap the Share button.</li>
                  <li>Tap "Add to Home Screen", then "Add".</li>
                </ol>
              </div>
              <div className="guide-phone">
                <h3>Android</h3>
                <ol className="setup-steps">
                  <li>Open the address in Chrome.</li>
                  <li>Tap the ⋮ menu.</li>
                  <li>
                    Tap "Install app", then "Install". Some phones word it "Install and create
                    shortcut" or "Add to Home screen".
                  </li>
                </ol>
              </div>
            </div>
            <p>
              An icon called "Routes" appears with your other apps. It opens full screen, and it still
              opens with no signal. Routes and place details always need a connection.
            </p>
          </>,
        )}

        {section(
          4,
          <>
            <ol className="setup-steps">
              <li>Open the app from its icon. It asks for a key the first time.</li>
              <li>
                Paste your key and tap "Save key". It is kept on that device only, so do this once on each
                phone or computer.
              </li>
              <li>
                Search a trip. "Google requests today" at the bottom of the app shows how much of each
                daily limit you have used.
              </li>
            </ol>
            <p>
              <a className="button button-primary" href="./">
                Open the app
              </a>
            </p>
          </>,
        )}

        <section className="guide-faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Common questions</h2>
          <details>
            <summary>Will I be charged anything?</summary>
            <p>
              Not with the daily limits from step 2 in place and Street View opened in Google Maps. The
              limits stop requests before the free amounts run out. Without them there is no ceiling.
            </p>
          </details>
          <details>
            <summary>What happens when a daily limit is reached?</summary>
            <p>
              That part of the app shows a "limit reached" message until midnight Pacific time. Everything
              already on screen stays, and saved places and recent trips still open. Nothing is charged.
            </p>
          </details>
          <details>
            <summary>Does adding a card or autopay raise my limits?</summary>
            <p>
              It changes them from "100 a day and never charged" on a Demo Key to "no daily limit, charged
              past the free amounts". The free amounts themselves stay the same. Autopay only decides how
              Google collects what you owe; it is not a spending limit.
            </p>
          </details>
          <details>
            <summary>Can friends or family use my copy?</summary>
            <p>
              Yes. Send them the address. Each person pastes their own key, so each has their own free
              amounts and limits. If you give someone your key instead, their searches count against your
              daily limits.
            </p>
          </details>
          <details>
            <summary>Is my key safe on a public address?</summary>
            <p>
              The key is not in the hosted files. It lives in your own browser's storage on each device.
              With the website restriction from step 1, a key that leaks does nothing on any other
              address. Never put the key in <code>.env.local</code> for a build you host publicly: that
              bakes it into the files everyone downloads.
            </p>
          </details>
          <details>
            <summary>How do I raise a limit later?</summary>
            <p>
              Edit the same row on the Quotas page, then change the matching number in{" "}
              <code>src/lib/usage.ts</code> so the app's counter agrees, and build again. Keep 31 days of
              the new number inside the free amount if you want to stay at zero.
            </p>
          </details>
        </section>
      </main>
    </div>
  );
}
