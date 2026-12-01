# Scoring QA — 22 October 2026

All browser writes used the isolated SQLite API on 7001 and frontend on 5174. Main MySQL data and match 847 were not written.

| Test | Browser verified | Automated only | Blocked / limitation | Evidence |
|---|---|---|---|---|
| Independent QR decode | Yes | | | OpenCV decoded the actual PNG; full URL equality true, secret omitted |
| Anonymous access / fragment removal | Yes | | | Fresh IAB context, match 3, no login, fragment removed |
| No standalone application navigation | Yes | | | Minimal brand, match, scoring only |
| Capability Authorization scheme | | Yes | No live header capture | Shared service transport test passed |
| Shared score submission / synchronization | Yes | | | Match 3 saved 0–1; Organizer draft marked stale |
| Organizer atomic submission | Yes | | | Match 4 saved 1–0 then 1–1 |
| Stale draft recovery | Yes | | | Unsaved 1–0 preserved; Submit disabled; Reload Latest Score available |
| Actual HTTP 409 rejection | | Yes | Not forced through browser transport | Focused backend stale-revision test passed |
| Unsafe Minus / 422 feedback | Yes | | | Match 4 older Nico rack correction rejected; draft preserved; before/after screenshots |
| Invalid capability / 401 UI | Yes | | | Fresh invalid 64-character capability shows Invalid scoring link |
| Completed access / 410 UI | Yes | | | Reload after completion shows access unavailable |
| Completion | Yes | | | Match 3 final 0–2, winner player 2, revision 2, two submissions; successful final result visible |
| Completed match reopen | Yes | | | Organizer read-only; sharing disabled |
| Bracket advancement | | Yes | Disposable browser fixture used regular round | Existing single elimination advancement tests passed |
| Revoke / Regenerate | | Yes | Not repeated in this browser pass | Backend rotation/revocation tests passed; earlier browser run verified revoke |
| Admin-as-Organizer write / audit | | Yes | Disposable browser Admin session was not provisioned | Backend Admin draft and access audit tests passed |
| Dark / Light / Arabic RTL | Yes, desktop | | Full viewport matrix not repeated | Organizer Dark RTL and Light screenshots |
| Mobile / tablet / laptop | | | Not repeated in this pass | Previous pass checked mobile/tablet; no new screenshots claimed |
| 429 / network error UI | | | Not induced in this pass | No claim of browser verification |
| Copy Link | | | Not repeated in this pass | Previous browser pass verified copy |

## Targeted change

OrganizerMatchScoringView.vue: deduplicate repeated backend validation messages. The actual unsafe-minus response duplicated the same sentence from errors and message. Before and after browser captures show the correction. Scoring rules and API contracts were unchanged.

## Regression

- Full frontend suite using temporary resolver for existing extensionless imports: 173 passed, 0 failed, 0 skipped.
- Plain Node invocation: 163 passed, 4 module-loading failures; resolved invocation matches the prior test setup.
- Focused frontend scoring suite: 8 passed.
- Focused backend scoring suites: 28 passed, 356 assertions, SQLite in memory.
- Production build passed after the change; existing chunk/import warnings remain.
- git diff --check passed.

## Screenshots

- organizer-completed-rtl-dark.png
- organizer-completed-light.png
- unsafe-minus-before.png
- unsafe-minus-after.png
- invalid-link.png
- completed-access-unavailable.png

These are real browser screenshots. No capability URL or QR credential is included in the saved evidence. The transient QR and URL files were deleted after independent comparison. This report does not claim the entire requested browser matrix is complete.
