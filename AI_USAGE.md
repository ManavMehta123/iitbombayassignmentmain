# AI usage

## Tools

Claude (Anthropic's assistant, in the Claude chat interface) generated the first full draft of both repositories
from the assignment brief: Django models, services and views, the React/TypeScript UI, the Playwright tests and the
documentation. The code was written to the brief without added features.

## How outputs were checked (what was actually run)

- Wrote 28 Django tests for permissions, validation, conflicts, stale unload, user administration, history and
  seeding. A first run failed two tests (a wrong-password login returned 403 instead of 401 because no authenticate
  header is sent); the login view was changed to return 401 explicitly and all 28 then passed.
- Ran the real stack locally (Django on 127.0.0.1:8000, Vite on 127.0.0.1:5173, fresh SQLite) and executed the Playwright
  suite. One test failed at first because my selector for the Role dropdown did not match its accessible name; the test
  was fixed and all 12 tests passed on a fresh database and again on the same database.
- Ran `seed_demo` twice and confirmed no duplicate users or pallets; checked `tsc` type checking and the production build;
  confirmed `HOST`/`PORT` and `DATABASE_URL` handling, the `/health/` endpoint, and that the JSON report is written.
- Looked at screenshots of the map (desktop and phone) and the dashboard.

## Remaining uncertainty

- Deployment was done by me (API on PythonAnywhere free tier, UI on Vercel) following the assistant's instructions; the assistant could not access the hosted environment.
  The Playwright suite was run against local servers only, not against the hosted site.
- Only Chromium and a local environment were exercised; the 5-second update behaviour was tested locally, not over a slow network.

## My own verification

- I ran the project locally on Windows (Python 3.11, Node 24) with the provided scripts and tested the three roles in the browser.
- I created the two GitHub repositories, deployed the API on PythonAnywhere and the UI on Vercel, and signed in to the live site with the demo accounts.
- I read the code and design notes so that I can explain the data model, permissions and workflows.
