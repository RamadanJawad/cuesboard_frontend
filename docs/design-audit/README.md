# CueArena competitions: designer handoff

**Audit date:** 2026-10-17 (API responses were fetched live on this date.)  
**Scope:** Read-only inspection of public tournaments and leagues plus organizer dashboard and management screens. No application or backend files, API records, results, or registrations were changed.

## Start here

- [Screen-by-screen audit](screens.md): routes, Vue components, API calls, current mappings, visible fields, issues, actions, states, and design constraints.
- [Live API examples](api-examples/README.md): sanitized response excerpts from current successful public GET requests, including pagination and the 780-fixture state.
- [Screenshot notes](screenshots/README.md): browser captures and the limitation on exporting them into this directory.

## Evidence and confidence

Public API examples are captured from the running API and retain the API's field names and nesting. They are representative excerpts, not full database dumps. Sensitive organizer contact fields and unrelated PII are omitted. The frontend's visible content was checked in the running browser.

Organizer pages were inspected while the organizer workspace was signed in. Their rendered state is documented, but raw authenticated organizer API bodies could not be exported with the available browser interface. The unauthenticated direct request to `/api/organizer/dashboard` returned HTTP 500, so organizer payload structures below are taken from the local service mappings and Postman collection where identified, not represented as successful live responses.

The browser capture tool showed screenshots inline but did not expose a local-file export path. For that reason no screenshot image is falsely labeled as current or copied from the repository's older `cue/*.png` captures (dated September 2026). The browser-observed routes and screenshot states are indexed in [screenshots/README.md](screenshots/README.md).

## Current live records

| Record | Current API state | Verified facts |
|---|---|---|
| Tournament 14 | `process_status: completed`, `format: double_elimination` | 8 approved public players; 13 completed matches; 7 winners-side and 6 losers-side matches; 2 recorded-unit results and 11 winner-only results; 4 scheduled and 9 unscheduled; separate terminal winners Demo Player 08 (Winners) and Demo Player 07 (Losers). No grand final or reset match exists. |
| Tournament 13 | `process_status: in_progress`, `format: double_elimination` | 8 matches; 6 completed and 2 waiting for players; 1 recorded-unit, 5 winner-only, and 2 no-result matches. |
| League 15 | `process_status: completed`, Round Robin, 4 maximum players | 4 approved players; 3 rounds; 6 completed matches; 2 recorded-unit and 4 winner-only results. Three players are tied at 4 points; the backend ranking positions break the display order. |
| League 11 | `process_status: in_progress`, Round Robin, 40 maximum players | 40 approved players; 39 rounds; 780 fixtures; 0 played; 40 zero-play standings rows. Match listing returns 50 per API page; organizer UI presents 25 per page. |

Dates above describe the API's current values, including dates that fall in the future relative to the audit date; completion is taken from `process_status`, not inferred from event dates.

