# Warehouse Management System: UI

React + TypeScript (Vite) front end for the warehouse take-home, with Playwright end-to-end tests.
It talks to a Django REST Framework API in a separate repository.

- UI repository: `<UI_REPO_URL>`
- API repository (setup README): `<API_REPO_URL>`
- Hosted UI: `<HOSTED_UI_URL>` · Hosted API: `<HOSTED_API_URL>` · Login page: `<HOSTED_UI_URL>/login`
- Documentation: [DESIGN.md](DESIGN.md) · [AI_USAGE.md](AI_USAGE.md)

Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician` (passwords are supplied separately, never stored here).

## What it does

A 5x5 warehouse map (A-E by 1-5; A1 is the transfer point), load and unload of pallets, a shuttle
status page, an auditor dashboard (current counts, 7-day occupancy chart, pallet list) and admin user
management. Roles are enforced by the API as well as in the UI.

## Supported runtimes

- Node.js 20.19+ or 22.12+ (developed and tested on 22) and npm 10.
- API: Python 3.10+ (see the API README).

## Run locally

1. Start the API (see the API README): migrate, `seed_demo`, `runserver 127.0.0.1:8000 --noreload`,
   with `CORS_ALLOWED_ORIGINS` set to the UI origin.
2. UI:

```bash
npm install
npm start        # http://127.0.0.1:5173 ; honours HOST and PORT
```

`npm run build` creates a static bundle in `dist/` (set the API URL at build time). For single-page
hosting, serve `index.html` for unknown paths (`public/_redirects` does this on Netlify-style hosts).

## Environment variables

| Variable | Used by | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL`, `API_BASE_URL` | dev server / build | API base URL baked into the UI (first one set wins; default `http://127.0.0.1:8000`) |
| `HOST`, `PORT` | `npm start` | dev server address (defaults `127.0.0.1`, `5173`) |
| `UI_BASE_URL` / `BASE_URL` | Playwright | UI under test (default `http://127.0.0.1:5173`) |
| `API_BASE_URL` | Playwright | API used for test setup and cleanup (default `http://127.0.0.1:8000`) |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_PASSWORD` | Playwright | demo account passwords (required) |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_USERNAME` | Playwright | optional; default `demo_*` |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Playwright | JSON report path (default `test-results/results.json`) |

See `.env.example` (placeholders only).

## Tests

The suite exercises the running UI and API (it does not start servers). With both running and the demo
accounts seeded:

```bash
export EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...   # same values as the API seed
export UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000
npx playwright install chromium     # once, unless Chromium is already installed
npm test
```

`npm test` runs Playwright non-interactively on Chromium with the `list` reporter and a full JSON
reporter (`PLAYWRIGHT_JSON_OUTPUT_FILE`).

**Coverage (12 tests, one worker because they share one database):** login redirect and bad password;
technician load, inspect and unload through the UI; duplicate pallet number, occupied/transfer
destinations and form validation; API refusal of invalid loads; auditor read-only (UI and API); technician
blocked from dashboard and user admin (UI and API); a load and an unload appearing in a second session
within 5 seconds; dashboard counts, 7-bar chart and pallet table; shuttle page for all three roles; admin
create/role change/password reset/remove access; phone-sized layout.

**Recorded result (2026-11-28, local run, Chromium via Playwright 1.63.0, Node 22, Python 3.12, fresh SQLite
database, then re-run on the same database):** 12 passed, 0 failed, 0 skipped, about 45 s per run.
Backend: 28 Django tests passed (`python manage.py test tests` in the API repo).

Tests clean up the pallets they create (unloaded again). Unloaded pallets stay in the history and removed
test users stay as inactive accounts, so prefer a throwaway database over the hosted demo.

## Known limitations

- Hosted deployment and the free-tier hosting choice are not described here: fill in the URLs above after deploying.
  Free tiers can sleep; the first request after idle may take several seconds.
- Map updates use 3-second polling (not WebSockets).
- The auth token has no expiry and is kept in `localStorage`; logging out revokes it for all of that user's sessions.
- No login rate limiting, no audit log of admin actions, no pagination of the pallet list (24 storage locations at most).
- Playwright covers the main workflows and failure paths, not every validation rule (those are covered by the backend tests).
- Only Chromium was tested; no cross-browser or real-device testing.
