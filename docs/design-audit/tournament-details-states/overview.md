# Overview tab

Overview combines public Competition detail with fetched approved-player and match lists. It does not invent a final result when no completed terminal match exists.

## Content groups

| Data group / API fields | Populated and empty examples | Current component behavior | Designer notes |
|---|---|---|---|
| Identity/status: name, description, cover, status, process_status | Verified Competition 14 and lifecycle examples; optional description/cover missing; unknown process_status | Hero plus shared process badge; page error/not-found is handled above component. Unknown lifecycle has no badge. | Keep status (publication) distinct from process_status (lifecycle). |
| Participation: max_players; approved GET /players total | 8 capacity / 8 approved in live 14; empty roster total 0 | Overview result card shows approved participant array length. Hero shows max capacity, not approved count. | Capacity and approved roster are different quantities. |
| Results: matches[].status, winner_id, loser_id, result_type, player scores | No matches/winner; recorded_units with actual scores; winner_only with persisted 0–0; incomplete DE terminal | Result card shows completed-match count. DE terminal winners appear only when a completed terminal match has a resolvable winner_id. | Winner-only is administrative, not a 0–0 draw. Keep Winners and Losers separate; no cross-bracket final. |
| Game/format: game_type, discipline, format, win_condition_type, race_to, best_of, ruleset, break_format, division | 10-Ball, double_elimination, race_to=2, winner_break in live 14; optional fields missing | Facts omit null/empty values. best_of chooses Best Of; otherwise Race To label receives race_to. | Missing/mismatched win condition may hide or mislabel value. Preserve raw enum and number. |
| Registration: registration_type, approval_required, registration_start_date, registration_deadline | open/invite_only; approval true/false; dates missing/present | Status card says Open/Closed from local lifecycle/date predicate; displays registration type and approval when present; CTA only when predicate passes. | Not viewer registration state. CTA ignores max_players, registration_type, payment and current viewer registration. |
| Venue: primary_venue_id, primary_venue, venues[]; name/address/city/country/table_count/image/latitude/longitude/description/notes | Live 14 has one venue and coordinates in primary_venue; empty/multiple venues; missing optional location | Always renders venue card. Loops venues, shows name/location, table count if non-null, map only with finite coordinates, image only if truthy. Empty list shows venue-unavailable message. | Mapper uses venues[] when nonempty and maps coordinates per venue; it does not merge primary_venue coordinates into that list. Competition 14's primary venue has coordinates but the venue-list row does not, so the current map button is hidden. image/description are also not in live venue rows; exact public contract coverage is incomplete. |
| Dates/schedule configuration: timezone, check_in_time, first_match_time, last_match_time, checkout_time, registration dates | Present or each missing independently | Schedule Summary exists only when at least one date/time row exists. Times append timezone. | estimated_match_value/type, match_days, match_frequency, break_weeks, season_name are mapped but not displayed here. |
| Fees/policies: entry_fee, prize_pool, currency, refund_policy, prize_notes | Zero, positive, null; currency present/missing | Prize card always displays prizePool or “Announced Later”; Fee card exists only if entry fee or refund policy is truthy. Prize notes are not rendered. | Currency is preserved as API code; no conversion. 0.00 remains visible. |
| Public information: rules, welcome_message, dress_type, contact_email, support_contact, stream_url | Present/missing/long | Rules string splits on line breaks/bullets; About shows description, welcome and dress. Contact shows email/mailto, support and stream only when present. | Long content can increase card height. |
| Optional but hidden: player_requirements, prize_notes, tags, documents, social_links, visibility, handicap | Live 14 has empty tags/documents and null stream; synthetic variants described below | Mapped or retained raw, but Overview does not render these fields. | Do not design these as currently visible without a UI change. Populated public documents/social-link shapes are not fully documented. |

## Optional content matrix

| Group | Present / absent / empty / dense scenario | Current display | Data-preserving fallback / confidence |
|---|---|---|---|
| Tags | Live 14 has tags=[]; synthetic optional example has 12 labels, including long strings. API attach request accepts a list of tag strings. | Hidden in public details. | Keep empty as empty; preserve every label and wrap/scroll long lists if a future UI is added. Public detail mapper expects tag objects with name; string rows are dropped. No label length limit documented. |
| Documents | Live 14 has documents=[]. Create Tournament accepts multiple PDF files up to 10 MB each. One/many PDF records and long filenames can exist in the Organizer interface. | Hidden in public Tournament details; detail mapper retains raw array only. | Empty array stays absent visually. For public populated rows, exact response fields/access are UNVERIFIED; do not invent a download card or non-PDF types. Organizer display reads original_filename/name, url, file_size and mime_type, but that is not a verified public schema. |
| Cover / organizer logo | Competition 14 cover exists; synthetic optional record has cover and logo. Both may be missing. | Cover shown in Hero; organizer logo shown, or initials if absent. Overview cover hides when missing. | Missing cover has no explicit Hero fallback; a visual placeholder would be a design recommendation, not current behavior. |
| Venue image | Mapper can read venue.image; live 14 has no image. | Venue image is only rendered when truthy. | Missing image is hidden. Populated public venue image shape has not been verified. |
| Player avatar | Live roster rows have image=null; synthetic roster contains one present and missing avatar. | Image when present; initials fallback when absent. | Keep player identity visible if image is missing. |
| Description / rules / welcome / dress | Empty fields hidden; synthetic optional record has long description, multi-line rules, welcome and dress. | Description appears in Hero/About; rules, welcome and dress appear in Overview. | Preserve full values; Hero clamps description to two lines; rules are split into lines/bullets. Do not create placeholder text. |
| Refund / contact / support / stream | Verified 14 has refund text, support; contact email removed during sanitization; synthetic record has all values. Empty strings/null are possible. | Refund in fee card; email/mailto, support and stream in contact card. Empty values/cards hidden. | Keep currency and URL as supplied. Do not fabricate an email or stream URL. |
| Venues | Live 14 has one venue; synthetic optional record has two, one with missing address. Empty list also valid. | All mapped venues appear; table count conditional; map button only with finite coordinates. | Missing location/table is omitted or dashed. Coordinates, image, description are not universally present; no geocoding fallback. |
| Fees / prize | Live 14 uses "0.00" EGP; synthetic record uses paid values; null metadata is possible. | Null entry fee hidden; zero and positive amount shown. Null prize uses Announced Later in Overview; zero shown explicitly. | Preserve amount and API ISO currency. If currency missing, mapper leaves numeric amount without conversion or substituted symbol. |
| Social links | Verified empty list; synthetic sample has two URL strings serialized by frontend create flow. | Hidden on this public Tournament page. | Preserve all strings, but don't draw icons/cards here. Response shape is mapper-supported array; Postman does not define detailed social-link semantics. |

Unusually long or dense values for a hidden field are data coverage cases, not evidence that the current public UI renders them.

## Before, during, after

### Before competition starts

Use process_status=waiting_registration. Counts come from the approved public roster; matches may be empty. Results card says Competition Summary and shows actual participant/match counts, normally zero completed. It must not show winner cards. Status panel can show registration CTA if the local date window passes.

### Matches generated / in progress

Use process_status=match_generated or in_progress and actual match rows. Registration action is hidden because only waiting_registration passes the current gate. Completed count derives from rows with status=completed. DE terminal winners show only after those terminal matches are completed and have resolvable winners.

### Completed

Use process_status=completed and actual terminal results. Overview changes heading to Tournament Results, shows completion message, and can show separate Winners Bracket Winner and Losers Bracket Winner. Completion status alone is insufficient to show a winner.

### Cancelled

Use process_status=cancelled. Status panel shows cancellation copy; registration is unavailable because lifecycle is not waiting_registration. Existing match history still renders.

## Groups not shown by the page

The service maps visibility, registrationType, tags, documents, socialLinks, playerRequirements, handicap and prizeNotes; the public Overview currently does not render them. It does not display Organizer-only registration counts or payment history. Join is a separate route.

The saved Competition 14 response has tags=[] and documents=[]. Optional-content-present.json shows a synthetic tag relation and social URL list; social URLs are submitted as a list of strings by the frontend create serializer, but are not rendered here. No populated public document row was captured. The create flow accepts PDF only, up to 10 MB; Organizer view code reads original_filename, url, file_size and mime_type, but Postman does not define the public nested relation shape. Mark **UNVERIFIED — NOT SAFE TO DESIGN AS AVAILABLE DATA** for populated public attachment presentation or other file types.

## Related examples

- VERIFIED LIVE DATA: api-examples/verified-live/tournament-14-detail.json
- SYNTHETIC SCENARIO — BASED ON VERIFIED API CONTRACT: api-examples/contract-scenarios/competition-lifecycle/
- Authenticated registration examples: api-examples/contract-scenarios/registration-states.json
