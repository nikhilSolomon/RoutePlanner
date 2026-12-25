# Route Planner

Plan a trip from A to B and see everything about it in one place: every way of
getting there compared side by side with live traffic, and the destination
itself before you leave. Street View facing the place, parking nearby, photos
and reviews.

It is a web app that installs on iPhone and Android like a normal app. It has
no server and no account: it runs in the browser on your own Google Maps key,
and it is built so that key can never run up a bill.

**Live app: [nikhilsolomon.com/routes](https://nikhilsolomon.com/routes/)**
 · [try it with sample data](https://nikhilsolomon.com/routes/?demo)
 · [read the setup guide](https://nikhilsolomon.com/routes/?guide)

![Route Planner in a browser and on a phone, comparing five ways to travel with parking near the destination](docs/screenshots/cover.png)

<sub>Every screenshot here uses the built-in sample data (`?demo`), which is why the map is a schematic. With a Google Maps key the same screen shows a live Google map, real routes and real places.</sub>

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Try it in two minutes](#try-it-in-two-minutes)
- [Set it up for yourself](#set-it-up-for-yourself)
- [Google Maps key](#google-maps-key)
- [What it costs, and how to keep it at zero](#what-it-costs-and-how-to-keep-it-at-zero)
- [Put it online](#put-it-online)
- [Install it on a phone](#install-it-on-a-phone)
- [Features in detail](#features-in-detail)
- [Privacy](#privacy)
- [How it is built](#how-it-is-built)
- [Project layout](#project-layout)
- [Not built yet](#not-built-yet)

## What it does

**Compare the ways to get there**

- Car, motorbike, transit, cycle and walking, side by side: time, distance and
  arrival time for each, with the fastest marked.
- Live traffic for car and motorbike: minutes lost to traffic, and the route
  line coloured where it is moving, slow or jammed.
- Alternative routes for the chosen way of travelling, each drawn on the map.
- Leave now, or pick a departure time.
- One tap hands the chosen route to Google Maps for turn-by-turn directions.

**Check the destination before you leave**

- **Street View**, opened on the view closest to the place and already turned
  to face it, with the other views nearby one tap away. Show it inside the app
  or open it in Google Maps.
- **Parking nearby**: car parks within walking distance, with distance, walking
  time, rating, and whether it is free or paid.
- **Park and walk**: pick a car park and the trip becomes a door-to-door plan:
  the drive to the car park, then the walk to the place, with the clock time
  for each and the walk drawn on the map as a dotted line.
- **Open when you arrive**: opening hours are checked against the time you
  get there, not the time you look. The place and every car park say whether
  they will be open, closing soon or closed, and the trip warns you before you
  set off.
- **What reviews say about parking**: the lines in the place's reviews that
  mention parking, pulled out and highlighted.
- **Photos** and **reviews** of the place, plus opening hours and what parking
  the place itself has.

**Made for everyday use**

- Save Home, Work and favourites; recent places and trips come back in one tap.
- Installs on a phone, opens full screen, and still opens with no signal.
- Light and dark, following the device.
- A built-in counter shows today's Google requests against your daily limits.
- A built-in step-by-step guide covers the key, staying free, hosting and
  phone install.

## Screenshots

![Dark theme: five ways to travel on the left, the map and parking near the destination on the right](docs/screenshots/overview-dark.png)

![Park and walk: the drive to a chosen car park, then the walk to the place, with what the reviews say about parking](docs/screenshots/park-and-walk.png)

| Light theme, with reviews | The first screen |
| --- | --- |
| ![Light theme with the Reviews tab open](docs/screenshots/overview-light.png) | ![The first screen, asking for a Google Maps key](docs/screenshots/setup.png) |

| Ways to get there | Parking near the destination | The park and walk plan |
| --- | --- | --- |
| <img src="docs/screenshots/phone-routes.png" alt="Phone: five ways to travel compared" width="260"> | <img src="docs/screenshots/phone-destination.png" alt="Phone: parking near the destination" width="260"> | <img src="docs/screenshots/phone-plan.png" alt="Phone: the park and walk plan" width="260"> |

| The setup guide | Daily limits that keep it free |
| --- | --- |
| ![The five-step setup guide](docs/screenshots/guide.png) | ![The guide's table of daily limits](docs/screenshots/guide-limits.png) |

## Try it in two minutes

The quickest look needs nothing installed: open the
[live app with sample data](https://nikhilsolomon.com/routes/?demo).
The live app holds no key; to use it for real, paste your own on its first
screen, or install it on your phone straight from that address.

To run it yourself you need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open:

| Address | What you get |
| --- | --- |
| `http://localhost:5173/?demo` | The whole interface on invented sample data. No key, no Google account. |
| `http://localhost:5173/?guide` | The step-by-step setup guide. No key needed. |
| `http://localhost:5173/` | The real app. It asks for your Google Maps key the first time. |

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks, then builds the app into `dist`. |
| `npm run preview` | Serves the built app at `http://localhost:4174`. |
| `npm run typecheck` | Type-checks only. |

## Set it up for yourself

The app carries its own guide, so nobody has to read this file to get going.
Open it with **Open the guide** on the first screen, the link at the foot of
the sidebar, or by adding `?guide` to the address. It walks through five steps,
with a tick for each that is remembered:

1. **Get a Google Maps key** and lock it to your address.
2. **Make sure it can never charge you**: what Google does by default, the
   daily limits to set, and the email alert.
3. **Put the app online**: a free upload, GitHub Pages, your own server, or
   home Wi-Fi only.
4. **Install it on your phone**, iPhone or Android.
5. **Add your key and go.**

The sections below are the same material for reference. The guide's text and
figures live in `src/components/Guide.tsx`.

## Google Maps key

The app runs in the browser on your own Google Maps Platform key. In
[Google Cloud Console](https://console.cloud.google.com/google/maps-apis):

1. Create a project and turn on billing.
2. Enable **Maps JavaScript API**, **Places API (New)** and **Routes API**.
3. Create an API key under Credentials.
4. Restrict the key to your site's address (`http://localhost:5173/*` and
   wherever you host it) and to those three APIs. A key used in a web page can
   be read by anyone who opens that page, so this restriction is what makes a
   copied key useless anywhere else.

Paste the key into the app's first screen. It is kept in that browser's
storage on that device and goes nowhere except to Google.

For local development only, you can instead copy `.env.example` to
`.env.local` and set `VITE_GOOGLE_MAPS_API_KEY`. Never do that for a build you
host publicly: it bakes the key into the files everyone downloads.

### Free Demo Key (no card)

Google also issues a no-billing Maps Demo Key to personal Google accounts at
https://console.cloud.google.com/google/maps-hosted/tos. Paste it into the
first screen like any other key. Tested with one in December 2026:

- **Works:** the map, traffic layer, place search, routes with traffic, place
  details, parking search, and finding where Street View imagery exists.
- **Limited to 100 requests a day per API.** A trip search uses five route
  requests, so about 20 searches a day. It can never charge.
- **Not included:** photos and reviews, and Street View inside the app.
  Opening Street View inside the app on a Demo Key makes Google disable the
  map on the page, so on the Street View tab leave it on "In Google Maps".

A Demo Key project can be upgraded to billing in the console and keeps the
same key. After the upgrade, Street View inside the app, photos and reviews
all work, and the 100-a-day ceiling is gone: there is then no daily limit
unless you set one.

## What it costs, and how to keep it at zero

### What one trip search uses

| Request | How many | Google's tier |
| --- | --- | --- |
| Routes by car and motorbike, with traffic on the line | 2 | Enterprise |
| Routes by transit, cycle and walking | 3 | Essentials |
| Place details with reviews | 1 | Enterprise |
| Parking search nearby | 1 | Enterprise |
| Street View inside the app | 1 per time the app opens | Pro |
| Map | 1 per time the app opens | Essentials |
| Photos | 1 per photo, only when the Photos tab is opened | Enterprise |
| Suggestions while typing a place | 1 per pause in typing | Essentials |

Choosing a car park ("Park here") plans the trip again to that car park, which
is the same five route requests, plus one more for the walk from it to the
place (Essentials). The "open when you arrive" check and the review lines
about parking use details already fetched, so they add nothing.

Results are kept for a while (routes 5 minutes, place details and parking 1
hour), and picking a saved or recent place asks Google for nothing, so
repeating a search or reloading the page costs almost nothing.

### What Google does if you change nothing

- **No daily limit.** The only built-in limit is speed: the Routes API accepts
  3,000 requests a minute.
- **Free up to a point, then automatic charges.** Each month the first 1,000
  (Enterprise), 5,000 (Pro) or 10,000 (Essentials) requests of each kind are
  free. Anything past that goes on the card without asking.
- **A budget alert only sends an email.** It does not stop anything.
- **Adding a card or autopay does not raise the free amounts.** It only
  removes the Demo Key's 100-a-day ceiling.

### Daily limits that guarantee zero

A daily limit is a hard stop: when it is reached, Google refuses further
requests until midnight Pacific time, and nothing is charged. Set these on
each API's Quotas page (Google Maps Platform > Quotas). They keep a full
31-day month inside the free amounts.

| API | Quota to edit | Per day | Free each month | Past that, per 1,000 |
| --- | --- | --- | --- | --- |
| Routes API | ComputeRoutes | 80 | 1,000 by car or motorbike, 10,000 others | $15 car or motorbike, $5 others |
| Places API (New) | GetPlace | 32 | 1,000 | up to $25 |
| Places API (New) | SearchNearby | 32 | 1,000 | $35 or more |
| Places API (New) | GetPhotoMedia | 32 | 1,000 | $7 |
| Places API (New) | AutocompletePlaces | 300 | 10,000 | $2.83 |
| Maps JavaScript API | Map loads | 300 | 10,000 | $7 |

Set every other "per day" row on those three APIs to 0; the app does not use
them.

- **Why 80 for routes.** The limit counts every way of travelling. Two of each
  five requests are the Enterprise kind, so 80 a day is 16 trip searches and at
  most 992 Enterprise requests a month, inside the 1,000 free.
- **Street View inside the app has no daily limit to set.** The first 5,000 a
  month are free, then $14 per 1,000. The Street View tab always offers both
  "In this app" and "In Google Maps"; the second uses nothing from the key.
- **The free amounts are shared** across every project on the same billing
  account.
- **Add a budget alert as a backstop** (Billing > Budgets and alerts) with a
  small amount. With the limits in place it should never fire.
- **In India?** Google gives accounts billed in India, with most of their use
  in India, seven times the free amounts. It applies by itself when an account
  qualifies; check which price list your billing account is on before raising
  any limit.

Prices are Google's standard US dollar list, checked on 25 December 2026.
[Google's price list](https://developers.google.com/maps/billing-and-pricing/pricing)
is the authority.

### The counter in the app

"Google requests today" at the foot of the sidebar counts this browser's
requests against the daily limits and says when they reset. The limits it
shows are constants in `src/lib/usage.ts`; change them there whenever you
change a quota in the console. It counts only this browser, so the console
remains the exact figure.

## Put it online

A phone can only install the app from an address that starts with `https`.
The built app is a folder of plain files with no server code, and all its
paths are relative, so any web host and any folder will do.

```bash
npm run build
```

That makes `dist`. Your key is not in it, as long as there is no `.env.local`.

| Where | How |
| --- | --- |
| **Free upload** | Drag `dist` onto a static host such as Netlify Drop or Cloudflare Pages. |
| **GitHub Pages** | In the repository, set Settings > Pages > Source to "GitHub Actions", then push to `main`. `.github/workflows/pages.yml` builds and publishes it. Until Pages is turned on, the workflow only checks that the app builds. |
| **Your own server** | Copy `dist` to the server and serve it with `deploy/Caddyfile` (Caddy sets up https by itself) or `deploy/nginx.conf`. Whatever serves it must not keep an old `sw.js`, or updates will not arrive. |
| **Home Wi-Fi only** | `npm run preview -- --host`, then open the "Network" address it prints on the phone. Works only while the computer is on, and without "use my location" or opening with no signal. |
| **Android over USB** | With USB debugging on: `npm run preview`, then `adb reverse tcp:4174 tcp:4174`, and open `http://localhost:4174` in Chrome on the phone. The installed app keeps working unplugged; updates need the cable again. |

After hosting, add the new address (ending in `/*`) to the key's website
restriction in the Cloud console.

## Install it on a phone

Open your app's address on the phone, then:

- **iPhone or iPad:** open it in Safari, tap Share, then "Add to Home Screen".
- **Android:** open it in Chrome, tap the menu, then "Install app" (some phones
  word it "Install and create shortcut" or "Add to Home screen").

An icon called "Routes" appears with your other apps. It opens full screen
without the browser's bars. The app keeps its own files on the phone, so it
opens at once and still opens with no signal; routes and place details always
need a connection. Enter your key once on each device.

## Features in detail

### Street View

- Opens on the view closest to the pin, turned to face the place, with the
  date the imagery was taken.
- Buttons above it switch to the other views nearby, each labelled with its
  street, distance and side of the pin, and tagged "road" when it was taken
  from one, which is where parking shows.
- The map marks where the view on show was taken from.
- Finding these views is free on every kind of key.
- A switch on the tab chooses "In this app" or "In Google Maps". It changes at
  once, and the choice is remembered.

### Park and walk

- "Park here" on a car park routes every way of travelling to that car park
  and adds the walk from it to the place.
- The plan shows three steps with clock times: the trip to the car park,
  parking (its hours at the time you arrive, and whether it is free or paid),
  and the walk. The total is door to door; finding a space is extra.
- The walk is Google's walking route. If that cannot be loaded, the plan falls
  back to a straight-line estimate and says so.
- "Start in Google Maps" navigates to the car park. A separate link opens the
  walking directions from the car park to the place.
- "Route to destination" goes back to routing straight to the place.

### Open when you arrive

- Uses the opening hours Google has for the place and for each car park, in
  the place's own time zone, against your arrival time (now plus the trip, or
  your chosen departure time plus the trip).
- Green: open when you arrive, with the closing time. Amber: closes within an
  hour of your arrival. Red: closed, with when it next opens.
- Places with no hours on Google show nothing rather than a guess. Public
  holidays and one-off closures are not taken into account.

### What reviews say about parking

- Google sends up to five reviews for a place. The Parking tab shows the
  sentences in them that mention parking, a garage, valet and the like, with
  the reviewer's rating beside each.
- It looks for English words, so reviews in other languages are not picked up,
  and with only five reviews it often finds nothing; it says so when it does.

### Handing the route to Google Maps

"Start in Google Maps" opens directions for the chosen way of travelling.
Google Maps always picks its own route, so for any route other than the first
the link adds one stop on the stretch of road that sets that route apart.
Transit links cannot carry a stop.

### Saved places and recent trips

- "Save" on a destination keeps it as Home, Work or a favourite.
- Saved and recently used places are listed as soon as either search field is
  focused, above Google's suggestions.
- The last five trips are listed when no trip is open; one tap restores both
  ends.

### When a daily limit is reached

That part of the app shows a "limit reached" message until midnight Pacific
time. Everything already on screen stays, and saved places and recent trips
still open.

## Privacy

- There is no server, no account, no analytics and no tracking.
- Your key, saved places, recent trips and the request count stay in your
  browser's storage on your device.
- The only requests that leave the browser go to Google Maps Platform, using
  your key.
- The display font is bundled with the app, so nothing is fetched from a font
  service.

## How it is built

| Part | Choice |
| --- | --- |
| Interface | React 19 and TypeScript, built with Vite. One page, no router, no backend. |
| Map | Maps JavaScript API: traffic layer and advanced markers. |
| Routes | Routes API over REST (`computeRoutes`), one request per way of travelling, with alternatives and traffic along the line. |
| Places | Places API (New) through the `Place` class: search as you type, details, photos, reviews, nearby parking. |
| Street View | `StreetViewService` to find imagery (free), `StreetViewPanorama` to show it. |
| Installable app | A web manifest, icons, and a small service worker (`public/sw.js`) that keeps the app's own files and leaves every Google request alone. |
| Styling | One stylesheet with colour and type variables for light and dark. Bricolage Grotesque for headings and times. |
| Sample data | `src/lib/demo.ts` implements the same interface as the live code, so `?demo` runs the whole interface with no key. |

## Project layout

| Path | What is in it |
| --- | --- |
| `src/App.tsx` | Chooses the screen: guide, sample data, key setup, or the planner. |
| `src/components/Planner.tsx` | The main screen: search, ways to travel, routes, the "go" bar. |
| `src/components/MapView.tsx`, `DemoMap.tsx` | The Google map, and the schematic used with sample data. |
| `src/components/ModeCompare.tsx`, `RouteList.tsx` | The ways to travel, and the alternative routes. |
| `src/components/DestinationPanel.tsx` | Street View, parking, photos and reviews for the destination. |
| `src/components/StreetView.tsx` | Finding the views near a place and showing one. |
| `src/components/Guide.tsx` | The setup guide at `?guide`. |
| `src/components/KeySetup.tsx`, `UsageMeter.tsx` | The first screen, and the request counter. |
| `src/lib/routes.ts` | Routes API: alternatives, traffic, transit legs. |
| `src/lib/places.ts` | Search as you type, place details, parking nearby. |
| `src/lib/backend.ts` | The interface the screens talk to, with the result cache. |
| `src/lib/demo.ts` | The sample-data version of that interface. |
| `src/lib/handoff.ts` | The Google Maps directions link for the chosen route. |
| `src/lib/saved.ts`, `usage.ts`, `settings.ts` | Saved places and trips, the request counter, small preferences. |
| `src/styles.css` | The whole look. The route line's colour is also `ROUTE_COLOR` in `src/components/mapTypes.ts`; keep the two in step. |
| `public/` | The web manifest, icons and service worker. |
| `deploy/`, `.github/workflows/pages.yml` | Ready-made files for your own server (Caddy or nginx) and GitHub Pages. |
| `docs/screenshots/` | The images in this file. |

## Not built yet

- Arrive-by planning ("be there at 9:00").
- Stops along the way, and a cost estimate for the trip.
- Weather at the arrival time.
- Sharing a plan with someone else.
- Native iOS and Android apps. The installable web app covers phones for now.

---

Uses Google Maps Platform under your own key and Google's terms. Not
affiliated with or endorsed by Google.
