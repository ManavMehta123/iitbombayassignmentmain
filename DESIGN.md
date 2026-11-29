# Design

## Interpretation of the brief

A small, working warehouse tool: one 5x5 floor, A1 as a transfer point, 24 storage locations holding one pallet
each, and operations that complete instantly. I built exactly the requested workflows (map, load, unload,
shuttle page, auditor dashboard, user administration) and spent the effort on correctness, permissions and
failure handling rather than extra features.

## Architecture

```
React + TS (Vite)  --JSON over HTTPS, Authorization: Token-->  Django REST Framework  -->  SQLite / Postgres
  polling every 3 s on the map                                  accounts app (users, roles)
                                                                warehouse app (locations, pallets, shuttle)
```

- **Auth:** DRF token authentication. Login returns a token that the UI keeps in `localStorage`. Tokens work
  cross-origin without CSRF handling. Logout, password reset and access removal delete the user's token.
- **Roles:** a `Profile.role` per user (`admin`, `auditor`, `technician`); a Django superuser also counts as admin.
  The role is read from the database on every request, so a role change or removal takes effect immediately.

## Data model

- `Location`: `code` (A1..E5), `column`, `row`, `is_transfer_point` (A1 only). 25 rows.
- `Pallet`: one row per stay in the warehouse: `pallet_number`, `barcode`, `item_name`, `quantity`, `location`,
  `status` (`in_stock`/`unloaded`), `loaded_at/by`, `unloaded_at/by`. Unload keeps the row (status `unloaded`) so
  history is derived from real events. Database constraints (not only code) guarantee that among in-stock pallets
  each location, pallet number and barcode is unique, quantity is at least 1, and `status`/`unloaded_at` agree.
- `Shuttle`: `identifier`, `status`, `battery_percent` (one seeded row, read-only through the API).
- `Profile` and Django `User`/`Token` for accounts.

## Permissions

| Capability | Admin | Auditor | Technician |
| --- | :-: | :-: | :-: |
| Log in, view map, pallet details, shuttle | yes | yes | yes |
| Load / unload (`POST /api/warehouse/load/`, `.../locations/<code>/unload/`) | yes | no | yes |
| Dashboard (`GET /api/dashboard/`) | yes | yes | no |
| User administration (`/api/users/`) | yes | no | no |

Enforced in the API by role permission classes (403 otherwise; 401 when unauthenticated); the UI hides what a
role cannot use, and a direct visit to a forbidden page shows "No access".

## Workflows and decisions

- **Load:** validates, then in one transaction locks the destination row and checks it is free and that the pallet
  number and barcode are not already in stock. Pallet numbers and barcodes are trimmed and upper-cased, may use
  letters, digits, `.`, `_`, `-`, and can be reused after the pallet has been unloaded. Quantity is a whole number
  from 1 to 100,000. A1 and unknown locations are rejected. The dialog only offers currently free locations.
- **Unload:** the request carries the `pallet_id` the user was looking at. If the pallet at that location changed
  since (another session unloaded and reloaded it), the API returns 409 instead of unloading the wrong pallet.
  Unloading an empty location, A1 or an unknown location is a 409. The UI asks for confirmation first.
- **Failure handling:** errors use one body shape (`detail` plus per-field `errors`). 400 = invalid input,
  409 = valid but conflicts with current state, 401/403 = auth. If two sessions race, the unique constraints decide
  and the loser gets a 409 with a retry message. After any conflict the UI refreshes the map.
- **Live updates:** the map polls `GET /api/warehouse/` every 3 s while the tab is visible (and on tab focus). Responses
  from older requests never overwrite newer data. The response to the user's own action updates the map immediately.
- **Users:** admins create users as auditor or technician (12-128 character passwords without whitespace), change
  roles, reset passwords and remove access. "Remove access" deactivates the account and revokes its token, which
  keeps who loaded or unloaded what; "Restore access" re-enables it. Admin accounts cannot be demoted or removed
  through the API (no lock-out), but their password can be reset. Only the seeded admin role exists by design.
- **Shuttle:** one database row shown on a read-only page.

## Historical occupancy chart

For each of the last 7 calendar days (in `TIME_ZONE`, default UTC) the value is the number of **occupied storage locations
at the end of that day (23:59:59)**; free = 24 minus occupied. It is computed from pallet events: a pallet counts on a day if
`loaded_at <= end of day` and it was not unloaded by then. **Today is not finished, so the last bar is the live current
count** and always matches the dashboard's current statistics.

Sample history: `seed_demo` creates pallet records with timestamps over the previous 7 days from a fixed random seed
(always the same pattern of loads and unloads, anchored to the day it runs). The pallets still in stock after that
simulation are the current warehouse state, so history and current state are consistent. Seeding is skipped if any pallet
record exists.

## Trade-offs

- Polling instead of WebSockets: simpler to host on free tiers; worst-case delay about 3 s.
- Token auth in `localStorage` instead of cookies: simple cross-origin hosting; the trade-off is exposure to XSS.
- Pallet rows are kept after unload so history is real data, at the cost of a table that grows over time.
- Soft removal of users instead of deletion keeps referential integrity and the audit trail.
- No UI component library: the interface is small enough that plain CSS and the native `<dialog>` element suffice.

## Deferred

Login rate limiting and token expiry; an audit log for admin actions; pagination and search for large pallet lists;
WebSocket push; concurrency tests against Postgres; automated accessibility and cross-browser checks.
