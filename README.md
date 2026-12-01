# Warehouse Management System: UI

React + TypeScript (Vite) front end for the warehouse take-home, with Playwright end-to-end tests.
It talks to a Django REST Framework API in a separate repository.

- UI repository: https://github.com/ManavMehta123/iitbombayassignmentmain
- API repository (setup README): https://github.com/ManavMehta123/iitbombayassignmentapi
- Hosted UI: https://iitbombayassignmentmain.vercel.app
- Hosted API base URL: https://manavmehta.pythonanywhere.com (health check: https://manavmehta.pythonanywhere.com/health/)
- Browser login page: https://iitbombayassignmentmain.vercel.app/login
- Documentation: [DESIGN.md](DESIGN.md) · [AI_USAGE.md](AI_USAGE.md)

Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician`. The passwords are not stored in this
repository; they are provided to the reviewers separately in the submission form.

## What it does

A 5x5 warehouse map (columns A-E, rows 1-5; A1 is the transfer point, the other 24 locations hold one
pallet each), pallet load and unload, a shuttle status page, an auditor dashboard (current counts, 7-day
occupancy chart, pallets in stock) and admin user management. Roles are enforced by the API as well as in
the UI. Design decisions, permissions and the meaning of the chart are in [DESIGN.md](DESIGN.md).

## How to inspect it

### Option 1: hosted demo (nothing to install)

1. Open https://iitbombayassignmentmain.vercel.app/login
2. Sign in with one of the demo usernames, using the password provided in the submission form.

| Username | Role | What to try |
| --- | --- | --- |
| `demo_technician` | Technician | Select an occupied (red) location to see its pallet. Use **Load** to add a pallet (reuse an existing pallet number to see the validation error), then select it and **Unload** (asks for confirmation). |
| `demo_auditor` | Auditor | Map, Shuttle page and the **Dashboard** (current counts, 7-day chart with a values table, pallets in stock, recent activity). No Load/Unload buttons; the API also refuses those actions. |
| `demo_admin` | Admin | Everything above plus the **Users** tab: create a user, change a role, set a password, remove or restore access. |

3. Live updates: sign in as the technician in one window and as the auditor in a private window. A load or
   unload appears in the other window within about 3 seconds.
4. Mobile: open the login page on a phone, or narrow the browser window.

The API runs on a free tier, so the first request after a quiet period can be slow.

### Option 2: run it locally

Prerequisites: Python 3.10+ (tested on 3.12) and Node.js 20.19+ or 22.12+ with npm.

1. **API** (in a clone of https://github.com/ManavMehta123/iitbombayassignmentapi); choose your own three passwords (12-128 characters, no spaces):
```bash
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export EVAL_ADMIN_PASSWORD=...  EVAL_AUDITOR_PASSWORD=...  EVAL_TECHNICIAN_PASSWORD=...
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```
(On Windows Command Prompt use `set NAME=value` instead of `export`.)

2. **UI** (this repository, in a second terminal):
```bash
npm install
VITE_API_BASE_URL=http://127.0.0.1:8000 npm start      # then open http://127.0.0.1:5173
```
`npm start` honours `HOST` and `PORT`. `npm run build` creates a static bundle in `dist/`; for single-page
hosting, unknown paths must serve `index.html` (`vercel.json` covers Vercel, `public/_redirects` covers
Netlify and Cloudflare Pages).

3. **Tests**: see the next sections.

## Environment variables

| Variable | Used by | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL`, `API_BASE_URL` | dev server / build | API base URL built into the UI (first one set wins; default `http://127.0.0.1:8000`) |
| `HOST`, `PORT` | `npm start` | dev server address (defaults `127.0.0.1`, `5173`) |
| `UI_BASE_URL` / `BASE_URL` | Playwright | UI under test (default `http://127.0.0.1:5173`) |
| `API_BASE_URL` | Playwright | API used for test setup and cleanup (default `http://127.0.0.1:8000`) |
| `EVAL_ADMIN_PASSWORD`, `EVAL_AUDITOR_PASSWORD`, `EVAL_TECHNICIAN_PASSWORD` | Playwright | demo account passwords (required; same values as the API seed) |
| `EVAL_ADMIN_USERNAME`, `EVAL_AUDITOR_USERNAME`, `EVAL_TECHNICIAN_USERNAME` | Playwright | optional; default `demo_admin`, `demo_auditor`, `demo_technician` |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Playwright | JSON report path (default `test-results/results.json`) |

`.env.example` lists these with placeholder values only.

## Tests

The suite exercises a running UI and API (it does not start servers). With both running and the demo
accounts seeded:

```bash
export EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...   # same values as the API seed
export UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000
npx playwright install chromium     # once, unless Chromium is already installed
npm test
```

`npm test` runs Playwright non-interactively on Chromium with the `list` reporter and a full JSON reporter.

**Coverage (12 tests, one worker because they share one database):** login redirect and bad password;
technician load, inspect and unload through the UI; duplicate pallet number, occupied/transfer destinations
and form validation; API refusal of invalid loads; auditor read-only (UI and API); technician blocked from the
dashboard and user admin (UI and API); a load and an unload appearing in a second session within 5 seconds;
dashboard counts, 7-bar chart and pallet table; shuttle page for all three roles; admin create, role change,
password reset and remove access; phone-sized layout.

**Last recorded result (2026-11-29):** run from a fresh clone of this repository against a fresh local API and
SQLite database, Chromium (Playwright 1.63.0), Node 22, Python 3.12: **12 passed, 0 failed, 0 skipped**
(about 34 s). The suite was also re-run on an already-used database with the same result. It has not been run
against the hosted site. The API repository has its own 28 backend tests (`python manage.py test tests`), all passing.

Tests unload the pallets they create, but unloaded pallets stay in the history and removed test users stay as
inactive accounts, so run the suite on a throwaway database rather than the hosted demo.

## Known limitations

- Hosting: the API runs on PythonAnywhere's free tier with SQLite on its persistent disk; the UI is on Vercel.
  The first request after idle can be slow and the free tier has a small CPU allowance.
- Map updates use 3-second polling, not WebSockets.
- The auth token has no expiry and is kept in `localStorage`; logging out revokes it for all of that user's sessions.
- No login rate limiting, no audit log of admin actions and no pagination of the pallet list (24 storage locations at most).
- Playwright covers the main workflows and failure paths, not every validation rule (the backend tests cover those).
- Only Chromium was tested; there was no cross-browser or real-device testing.
