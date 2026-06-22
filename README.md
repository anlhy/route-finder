# Route Finder

A small web app for entering a pickup address and a drop-off address, sending
them to a routing backend, and visualizing the returned waypoints (and a real
driving route) on an embedded Google Map.

## Features

- Address form with **Submit** / **Reset**, mirroring the provided wireframes.
- Talks to the routing Mock API:
  - Submits the request (`POST /route`).
  - Polls for the result (`GET /route/:token`) with automatic retry while the
    backend reports `in progress`.
  - Stops immediately on a `failure` status or any HTTP/network error, and
    surfaces a clear message to the user.
- Renders every returned waypoint on a Google Map with a **numbered marker**
  (1, 2, 3, …) showing its sequence, in the order returned by the API.
- **Bonus features implemented:**
  - **Autocomplete** on both address fields (Google Places Autocomplete).
  - **Real driving route**: requests an actual driving route from Google's
    Directions Service using the returned waypoints as routing hints, drawn
    on the map. Falls back to a straight-line polyline between the raw
    waypoints if a driving route can't be computed.
  - **Mobile responsive** layout (sidebar collapses above the map on small
    screens).

## Tech stack

- React 19 + Vite (JavaScript)
- [`@react-google-maps/api`](https://www.npmjs.com/package/@react-google-maps/api)
  for the Google Maps integration
- Vitest + React Testing Library for unit tests
- Plain CSS (no UI framework)

---

## 1. Prerequisites

- **Node.js 18+** and **npm** (comes with Node). Check with:
  ```bash
  node --version
  npm --version
  ```
- A **Google Maps API key** (see step 3 below — required to see the map).

---

## 2. Install dependencies

Clone the repository, then from the project root:

```bash
npm install
```

This installs everything listed in `package.json`, including:

| Package | Purpose |
|---|---|
| `react`, `react-dom` | UI framework |
| `@react-google-maps/api` | React wrapper around the Google Maps JavaScript API |
| `vite`, `@vitejs/plugin-react` | Dev server / build tool |
| `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom` | Unit testing |
| `eslint` + plugins | Linting |

No other manual installation steps are needed — there is nothing to install
globally.

---

## 3. Configure your Google Maps API key

**Do not commit a real API key.** This repo ships with `.env.example` and no
real key anywhere in the code; you provide your own locally.

1. Go to the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/overview).
2. Create (or select) a project, then enable these three APIs:
   - **Maps JavaScript API**
   - **Places API** (needed for address autocomplete)
   - **Directions API** (needed for the real driving-route bonus feature)
3. Create an API key under **APIs & Services → Credentials**. For local
   development you can leave it unrestricted; for anything public, restrict
   it by HTTP referrer to your own domain(s).
4. Copy the example env file and paste your key in:
   ```bash
   cp .env.example .env.local
   ```
   Then edit `.env.local`:
   ```
   VITE_GOOGLE_MAPS_API_KEY=your-key-here
   ```
5. `.env.local` is already gitignored — it will never be committed.

If you ever need to **swap in a different key** (e.g. the reviewer's own),
just edit the `VITE_GOOGLE_MAPS_API_KEY` value in your own `.env.local`. No
code changes are required anywhere else; the key is only ever read via
`import.meta.env.VITE_GOOGLE_MAPS_API_KEY` in `src/App.jsx`.

### About the Mock API URL

The app talks to the routing Mock API by default. If you are running the Mock
API locally instead, set:

```
VITE_MOCK_API_BASE_URL=http://localhost:PORT
```

in your `.env.local` (also already present, commented with a default, in
`.env.example`).

---

## 4. Run the app locally

```bash
npm run dev
```

This starts the Vite dev server (default: <http://localhost:5173>). Open
that URL in your browser. Enter a starting location and a drop-off point,
click **Submit**, and the route + numbered waypoints will appear on the map.

---

## 5. Run the unit tests

```bash
npm run test
```

This runs the full Vitest suite once and exits. Tests cover:

- `src/api/routeApi.js` — the Mock API client: successful submit, HTTP
  errors, network errors, retry-on-`in progress`, immediate stop on
  `failure`, and the polling timeout.
- `src/hooks/useRoute.js` — the request state machine (idle → submitting →
  success/error, and reset).
- `src/components/AddressForm.jsx` — form validation, submit/reset
  behavior, and disabled states while a request is in flight.

To run tests in watch mode while developing:

```bash
npm run test:watch
```

---

## 6. Create a production build

```bash
npm run build
```

This type-checks nothing (plain JS) but bundles and minifies the app into a
`dist/` folder using Vite. To verify the production build locally:

```bash
npm run preview
```

This serves the contents of `dist/` (default: <http://localhost:4173>) so
you can sanity-check the production bundle before deploying it anywhere
(e.g. Firebase Hosting, Netlify, Vercel — any static host works, since this
is a fully client-side app).

**Remember:** if you deploy this, you must set
`VITE_GOOGLE_MAPS_API_KEY` (and optionally `VITE_MOCK_API_BASE_URL`) as
environment variables in your hosting provider's dashboard — `.env.local`
files are never deployed.

---

## 7. Linting

```bash
npm run lint
```

---

## Project structure

```
src/
  api/
    routeApi.js        # Mock API client: submitRoute, pollRoute, requestRoute, retry/error logic
  components/
    AddressForm.jsx     # Pickup/drop-off form with Submit/Reset
    AddressInput.jsx     # Single labeled input + Google Places Autocomplete + clear button
    MapView.jsx           # Google Map: numbered markers + driving route / fallback polyline
    RouteInfo.jsx           # Status / distance+time / error display
  hooks/
    useRoute.js            # State machine wrapping the API client for the UI
  utils/
    sleep.js                # Promise-based delay helper used between poll attempts
  __tests__/                # Vitest unit tests
  App.jsx                    # Wires everything together
  main.jsx                    # React entry point
  index.css                    # All styling
```

## Notes on API usage / engineering decisions

- **Retry logic**: `pollRoute` in `src/api/routeApi.js` polls
  `GET /route/:token` every 1.5s while the response status is
  `"in progress"`, up to a maximum of 20 attempts, after which it throws a
  timeout error rather than polling forever.
- **Stopping on error**: any HTTP error (non-2xx), network failure, or a
  `"failure"` status from the backend immediately throws and stops further
  polling — it does not retry on real errors, only on `"in progress"`.
- **All errors are surfaced to the UI** via `RouteApiError` (with a `type` of
  `network-error`, `backend-failure`, or `timeout`) and rendered as a
  readable message in the sidebar.
- **Stale-request protection**: if the user resubmits or resets while a
  request is still polling, the in-flight request's results are discarded
  rather than overwriting the newer state (handled in `useRoute.js`).
- **No over-engineering**: no global state library, no routing library, no
  CSS framework — the app is small enough not to need them.

## Browser compatibility

Built with standard, widely-supported web APIs (`fetch`, ES2020+ JS, CSS
flexbox/grid) and tested manually against the latest stable releases of
Chrome, Firefox, and Safari.
