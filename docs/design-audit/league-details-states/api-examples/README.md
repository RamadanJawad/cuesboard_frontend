# League Details API examples

## Evidence labels

- `verified-live/`: real successful HTTP 200 responses captured 2026-10-17 from the development API and sanitized in the parent `docs/design-audit/api-examples/README.md`. They are historical captures, not fresh calls. No tokens/cookies are included. Match/fixture bodies retain real paginator metadata while selected arrays may be representative subsets.
- `contract-scenarios/`: synthetic, clearly labeled response bodies assembled from the captured League schema, current frontend normalizers and Postman. They are for design coverage, not persisted data or API test fixtures.

The API at `localhost:7000` was unreachable on 2026-10-18 (curl HTTP 000 / connection refused), so no new live data is claimed for this package.

## Verified live data

| File | Source and coverage |
|---|---|
| `verified-live/league-15-detail.json` | GET `/api/competitions/15`; completed four-player Round Robin League, sanitized contact, full response detail fields, one venue, empty tags/documents. |
| `verified-live/frontend-normalized-league-15.json` | Local mapping of the sanitized League 15 captures through the current service normalizers; a derived client shape, not a raw API response. |
| `verified-live/league-15-matches.json` | GET `/api/competitions/15/matches?per_page=50&page=1`; 6 completed rows in 3 organizational rounds; recorded-unit and winner-only result types; all unscheduled. |
| `verified-live/league-15-standings.json` | GET `/api/competitions/15/standings`; 4 ordered rows; ties at 4 points, partial rack/frame statistics from winner-only records. |
| `verified-live/frontend-normalized-league-15.json` | Local mapping of the sanitized League 15 captures through the current service normalizers; a derived client shape, not a raw API response. |
| `verified-live/league-11-ready-fixtures.json` | GET `/api/competitions/11/matches?per_page=50&page=1`; first 50 of 780 total, selected ready/unscheduled rows. |
| `verified-live/league-11-zero-play-standings.json` | GET `/api/competitions/11/standings`; 40 rows, 0 played/points, first two representative rows. |

## Contract scenarios

| File | State represented |
|---|---|
| `contract-scenarios/lifecycle-before-registration.json` | Full Competition details with future registration window. |
| `contract-scenarios/lifecycle-open-registration.json` | Full details with open-registration date window. |
| `contract-scenarios/lifecycle-registration-closed.json` | Waiting-registration process state with an expired deadline. |
| `contract-scenarios/lifecycle-fixtures-generated.json` | Exact `process_status=match_generated` lifecycle value. Pair with League 11 ready fixtures for fixture state. |
| `contract-scenarios/lifecycle-in-progress.json` | Exact `process_status=in_progress` value. |
| `contract-scenarios/lifecycle-cancelled.json` | Exact `process_status=cancelled` value; no cancellation-specific fields invented. |
| `contract-scenarios/matches-empty.json` | Empty standard match paginator. |
| `contract-scenarios/players-empty.json` | Empty approved-player paginator; does not mean no pending registration. |
| `contract-scenarios/standings-empty.json` | Empty nested standings paginator. |
| `contract-scenarios/players-page-1.json` | Paginated approved roster, missing and present images, real field names from Postman example shape. |
| `contract-scenarios/standings-paginated-incomplete.json` | Backend positions and paginator across 3 pages; demonstrates partial unit totals without calculating rank in Vue. |

Postman `show competition` contains a generic completed **Tournament** detail example; use it only to verify shared `status`/`process_status` contract, not as a League response. The verified League 15 detail file is the actual full League response used for page analysis. Public document entries, populated tag relationships, populated social links, scheduled League fixtures and a live in-progress League match were not available in the captures; see `UNVERIFIED` notes in the main catalog rather than treating synthetic cases as live behavior.
