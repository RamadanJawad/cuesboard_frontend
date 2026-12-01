# Public Tournament Details — API and UI State Catalog

Scope: the public route /tournaments/:id and its existing tabs: Overview, Bracket, Matches, Players, Schedule. This is a data and UI-state handoff; it does not propose a redesign.

## Evidence labels

- **VERIFIED LIVE DATA**: successful API response captured from the running backend on 2026-10-17, sanitized in the existing audit package. The API at localhost:7000 was unavailable on 2026-10-18, so these are not fresh requests. Contact email was removed; match and roster arrays retain pagination totals but contain representative records only.
- **SYNTHETIC SCENARIO — BASED ON VERIFIED API CONTRACT**: a representative body assembled from the current public API contract, response captures, and frontend field mapping. It is not a captured response or a database record.
- **UNVERIFIED — NOT SAFE TO DESIGN AS AVAILABLE DATA**: the public API contract does not establish the exact field/value/schema or the page does not receive that information.

See api-examples/README.md for the evidence inventory and JSON index.

## Route and request flow

Route: /tournaments/:id. Tab selection is the query parameter tab; absent/unknown means Overview. The five supported tabs are defined in TournamentDetailsView.vue. There are no Rules or Posts tabs.

~~~text
GET /api/competitions/{id}
       ├── GET /api/competitions/{id}/matches?per_page=50&page=N
       └── GET /api/competitions/{id}/players?per_page=50&page=N
             ↓
mapCompetitionDetail + mapPublicMatch + mapPublicParticipant
             ↓
Hero + Overview / Bracket / Matches / Players / Schedule
~~~

The detail call and both paginated lists are required by the current service. Match and player pages are fetched until total_pages (or last_page); the page does not retain the pagination envelope. All three calls are awaited together. A failure from any one surfaces as the page-level load error; there are no independent tab loading/error states.

## API inventory

| Page data | Method and URL | Access and query | Response consumed |
|---|---|---|---|
| Competition + Hero + Overview | GET /api/competitions/{competitionId} | No token for published public/unlisted competitions. Private/draft details are owner-only on the protected Organizer endpoint. | Envelope with competition object; response includes persisted status and process_status. |
| Matches + Bracket + Schedule | GET /api/competitions/{competitionId}/matches | Public for published public/unlisted. round_number optional positive integer; per_page 1–50 (default 20); page >=1 (default 1). Frontend requests per_page=50 and no round filter. | data pagination: total, count, per_page, current_page, total_pages, last_page, data[]. |
| Approved Players | GET /api/competitions/{competitionId}/players | Public for published public/unlisted. per_page 1–50 (default 20); page >=1. Frontend requests per_page=50. | Same pagination envelope; data[] has only approved roster profiles. |
| League standings | GET /api/competitions/{competitionId}/standings | **League only. Not used or valid as the Tournament details Standings tab.** Tournament has no Standings tab. | Not part of this route. |
| Player registration history/details | GET /api/me/competition-registrations and GET /api/registrations/{registrationId} | Authenticated Player, viewer-specific. | Not called by this page; public Competition response cannot determine if this viewer is pending/approved/paid. |

Public competition detail envelope: code, success, status, errors, message, data. Match and player list envelopes put the paginator under data. The client maps all pages into arrays before rendering.

## Two different statuses

| Field | Meaning | Current public-page behavior |
|---|---|---|
| status | Publication/access state. Live Competition 14 is published. Public endpoint access is documented for published public/unlisted records; private/draft requires the owner route. | Not used to display the lifecycle badge. |
| process_status | Authoritative competition lifecycle, independent of dates. Documented values: waiting_registration, match_generated, in_progress, completed, cancelled. | Hero and status summaries use this field through shared status labels. |

Do not infer lifecycle from start/end dates. A legacy Organizer-only is_match_generated boolean exists; it is not present in the public detail example and is not used by this page.

Registration CTA is a separate UI condition, not a lifecycle enum: process_status must be waiting_registration and the browser-local date in the competition timezone must fall within registration_start_date (if supplied) and registration_deadline (if supplied). The current condition does not check max_players, registration_type, viewer registration, or payment status. Therefore a full or invite_only tournament can still show a generic join CTA if dates/status pass. This is current behavior, not a recommendation.

## Lifecycle coverage index

| Scenario | API state | Example |
|---|---|---|
| Before registration opens | waiting_registration; registration_start_date is in the future | synthetic lifecycle file |
| Open registration | waiting_registration; start/deadline window includes evaluation date | synthetic lifecycle file |
| Deadline passed | waiting_registration with expired registration_deadline | synthetic lifecycle file |
| Capacity full | waiting_registration and approved-player count equals max_players | synthetic lifecycle file; current CTA gate does not suppress it |
| Matches generated (legacy label) | process_status=match_generated | synthetic lifecycle file; no public is_match_generated flag |
| In progress | process_status=in_progress | synthetic lifecycle file |
| Completed | process_status=completed | Competition 14 verified capture |
| Cancelled | process_status=cancelled | synthetic lifecycle file |

The enum represents event lifecycle. Registration window, capacity, registration type, approval policy, and individual registration/payment status are distinct data dimensions. Synthetic registration-window examples assume an evaluation date of 2027-05-02. Capacity can be confirmed from the public approved roster only when its total equals max_players; pending registrations are not exposed, so capacity occupied by pending registrations is **UNVERIFIED** publicly.

## Whole-page UI states

1. Loading: page shows top-level loading while detail/matches/players load.
2. Failure: any required endpoint error shows page-level error/retry.
3. Missing/non-Tournament: null response, wrong id, or type other than tournament becomes not-found.
4. Success: Hero always appears; tab panel is selected from five tabs.
5. Empty tab data: Matches and Bracket show unavailable/empty messages; Players has a roster empty message; Schedule has no-match state.
6. Public read-only: match rows/dialog, roster and detail are read-only. Registration CTA navigates to the separate join flow; share copies the link.

## Important data gaps and implementation mismatches

- The detail mapper also creates normalized status by comparing dates and calls it upcoming/live/past. The detail view correctly renders processStatus, but normalized status is not the persisted lifecycle and must not be labeled as such.
- Public details do not include viewer-specific registration state, pending/rejected counts, payment state, or Organizer approval counts. Organizer details exposes registration_status_counts and is_match_generated only to the owner.
- Service fetches every roster and match page, then discards paginator metadata; all public Players filtering is in-memory, with no page controls. Matches and Schedule have no API-backed pagination.
- Competition tags, documents, social_links, visibility, player_requirements, prize_notes, handicap and some schedule fields are mapped but not rendered in public details.
- Public detail maps tags using tag.name while the list mapper accepts string tags too. A string-valued tag in detail would be dropped.
- Public detail does not normalize document rows; populated public document schema is not established by Postman. The current create form accepts only PDF uploads up to 10 MB. Organizer view reads original_filename, url, file_size and mime_type, but exact public nested document fields/access remain unverified.
- Social links are submitted by the tournament form as a list of URL strings and the detail mapper keeps an array, but the page does not display them. The populated example is contract-based from the frontend serializer, not a verified live detail response.
- Venue image/description are read by the mapper, but their public response shape was not verified. Missing venue images are hidden rather than replaced.
- Overview reuses LeagueVenueMapDialog as its map modal; this is code reuse, not a Tournament API capability.
- Match result rendering hides zero score fields when result_type=winner_only.
- TournamentBracket builds from match rows, not a separate bracket endpoint. For Double Elimination it routes from source database IDs/results and match-number destinations. Preserve separate Winners and Losers terminal winners; do not create a Grand Final or reset.

## Localization and visual system

The page has English and Arabic strings and shared light/dark theme styles. Dates use locale formatting; schedule timestamps use the competition timezone with UTC fallback. Scored result uses dir=ltr. Cover long Latin/Arabic names, RTL controls, long text, missing images, and dense rounds. This catalog records current handling; do not assume normalization that code does not perform.

## Source files inspected

- src/views/TournamentDetailsView.vue
- src/components/tournaments/TournamentOverview.vue
- src/components/tournaments/TournamentPublicTab.vue
- src/components/tournaments/TournamentBracket.vue
- src/components/tournaments/TournamentMatchResult.vue
- src/components/tournaments/PublicMatchDialog.vue
- src/services/modules/tournaments.service.js
- src/store/modules/tournamentDetail.js
- src/utils/tournamentPublic.js
- src/utils/apiDoubleEliminationBracket.js
- src/constants/competitionProcessStatus.js
- src/i18n/locales/en.js and src/i18n/locales/ar.js
- Postman: Public APIs / Competition Discovery / show competition; Public APIs / Competition Details / list Competition matches; list approved Competition players; Organizer competition details and registration requests.
