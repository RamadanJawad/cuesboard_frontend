# CueBoard data services

## Configuration

`VITE_USE_MOCK_API=true` enables mock data for services with a mock implementation; it defaults to real API requests when unset. The Home service always uses the real endpoint.
The shared API client reads `VITE_API_BASE_URL` from Vite's environment. Local development defaults to `http://localhost:7000`; production builds use the root `.env.production` value `https://backend.cuesboard.com/api`. API endpoint paths already include `/api`, and the client resolves them from the origin without duplicating the prefix.

`VITE_ADMIN_ORIGIN` independently sets the Laravel Admin origin for the Organizer handoff. Relative media fields returned by API responses resolve against the API host origin, without `/api`; absolute media URLs and frontend-owned fallback assets remain unchanged. `VITE_REVERB_APP_KEY`, `VITE_REVERB_HOST`, `VITE_REVERB_PORT`, and `VITE_REVERB_SCHEME` configure realtime independently. Leave the key and host blank until a production WSS endpoint is confirmed.

```env
VITE_USE_MOCK_API=true
VITE_API_BASE_URL=
```

## Homepage data

The frontend loads Home through the anonymous, read-only \`GET /api/home\` endpoint using the shared API client. This is one request for the complete page and always uses the real API, even when \`VITE_USE_MOCK_API=true\` for other services.

The response uses the standard envelope (\`code\`, \`success\`, \`status\`, \`errors\`, \`message\`, \`data\`). \`data\` contains \`stats\`, \`live_matches\`, \`featured_tournaments\`, \`popular_players\`, \`latest_news\`, \`upcoming_tournaments\`, and \`section_status\`.

The confirmed development response defines these Home fields:

- \`stats\`: \`{ key, value }\` rows for \`countries\`, \`players\`, and \`tournaments\`. There is no Clubs statistic.
- \`live_matches\`: \`id\` is the Live Match ID; \`competition_id\` is the separate Competition ID. Rows include \`competition_name\`, \`competition_type\`, nullable \`competition_cover\`, \`competition_route\`, \`game_type\`, \`discipline\`, \`win_condition\` (\`type\`, nullable \`race_to\`, nullable \`best_of\`), \`round_number\`, \`round_type\`, nullable \`table_number\`, \`player_1\`, \`player_2\`, \`score\`, \`status\`, and \`details_api\`. Player rows include \`id\`, \`name\`, nullable \`avatar_url\`, nullable \`country_code\`, and \`score\`.
- \`featured_tournaments\` and \`upcoming_tournaments\`: arrays selected by the backend. The development response currently returns empty arrays for both. Upcoming eligibility is controlled by the backend lifecycle: date-only \`start_date\` on or after the application date and \`process_status\` of \`waiting_registration\` or \`match_generated\`.
- \`popular_players\`: currently empty. \`section_status.popular_players.available=false\` and reason \`popularity_rule_not_defined\` signal that the frontend must hide this section until an authoritative selection rule exists.
- \`latest_news\`: published rows include \`id\`, \`title\`, \`slug\`, nullable \`cover_image_url\`, \`excerpt\`, \`published_at\`, nullable \`organizer\` (\`id\`, \`name\`, \`logo\`), and \`public_route\`.

The Home service normalizes the response into the existing card view models. Empty arrays collapse their sections, and API errors display a retry state; neither case falls back to Home mock records. Organizer identity is retained on competition and news records, including the legitimate name “CueArena Club.”

## Account registration

The signup form sends a JSON `POST` request to the confirmed endpoint `/api/auth/register` with `name`, `email`, `password`, and `password_confirmation`. The request uses the shared API client and the configured API origin. When registration succeeds, the signup page replaces its form card contents with the shared inline email-verification form. Any development verification code in the response is intentionally not displayed in the UI. Social signup remains unavailable.

The confirmed verification endpoint is `POST /api/auth/verify` with this JSON body:

```json
{
  "email": "player@example.com",
  "verification_code": "1234"
}
```

Its successful response contains `data.user`, `data.token`, and `data.token_type`. The signup flow stores the returned token under `cuearena-access-token` and redirects to the home page.

An invalid or expired verification code returns HTTP 422 with an `errors` item whose field is `verification_code`; the inline form displays the corresponding error. Successful verification stores the returned token and redirects home.

### Resend verification code

The Resend Code action reuses the confirmed `POST /api/auth/login` request with the email and password already entered. An `errors.requires_verification: true` response is treated as a successful resend and restarts the 60-second UI cooldown. Any other response displays a resend error. The backend remains responsible for sending the code and enforcing expiry/rate limits.

---

## Tournament service

The UI consumes `tournamentsService`; it does not know whether its data is mocked or remote.

### `list(filters)`

Returns a Promise resolving to an array of tournament records. The mock implementation supports text search, timeframe, country, game type, start date, and sorting. In real API mode, it calls the confirmed public endpoint `GET /api/competitions?type=tournament&per_page=12&page=1`. The response list is read from `data.data`; records map `name`, `description`, `organizer.name`, `cover`, `country`, `city`, `start_date`, `end_date`, `game_type`, `discipline`, `format`, `race_to`, `rounds`, `max_players`, `entry_fee`, `prize_pool`, `currency`, and `is_featured` into the tournament view model.

The endpoint response does not include a joined-player count, so the public listing shows the maximum player capacity when supplied and does not invent a current participant count. Missing dates and locations stay unfilled in the record; the listing displays a translated date-to-be-confirmed label and omits unavailable location details.

The public league listing uses the confirmed `GET /api/competitions?type=league&per_page=12&page=1` endpoint. It reads records and pagination metadata from `data.data`, `data.total`, `data.per_page`, `data.current_page`, and `data.total_pages` (falling back to `data.last_page`). League cards map the competition name, cover, organizer name and logo, country, city, dates, registration deadline, format, game type, max-player capacity, rounds, entry fee, prize pool, and currency. The response does not include a league status, so the public listing derives `Upcoming`, `Live`, or `Completed` from the competition dates.

League details use the confirmed `GET /api/competitions/:id` endpoint and normalize the record from `data`. The detail view maps organizer and country data, season schedule, format and points, registration settings, fee and prize fields, rules and welcome text, social links, tags, documents, and venue records. Since this response does not include player registrations, match fixtures, standings, or league news, those sections use their existing empty states instead of fabricated data. The detail view shows `max_players` as capacity when the current player count is not supplied.

### `getById(id)`

Returns a Promise resolving to one tournament record or `null` when it is not found.

### Record shape

```js
{
  id: 'tournament_001',
  title: 'Cairo Open 2025',
  startAt: '2025-10-10',
  joinedPlayers: 128,
  organizer: { name: 'Egyptian Billiards Federation', countryCode: 'EG', countryName: 'Egypt' },
  cover: '/images/cairo-championship-cover.png',
  gameType: '9-Ball',
  playedInCountry: 'Egypt',
  location: 'Cairo, Egypt',
  status: 'upcoming',      // 'upcoming' | 'past'
  format: 'Open to All',
  action: 'Join Tournament'
}
```

### Tournament detail integration

The following detail endpoint remains **expected/TODO**, not a confirmed backend contract:

- `GET /tournaments/:id` — single tournament record.

---

## Live tournament service

Live pages always use the public API. The general mock setting and the retired `VITE_USE_LIVE_MOCK_API` switch do not provide a Live mock fallback.

### `list({ query, discipline, country, sort, page, perPage })`

Calls the confirmed `GET /api/live-tournaments` endpoint. Search, discipline, country, sorting, and pagination are sent to the backend so they apply across the full dataset.

Supported API query fields are `q`, `discipline`, `country` (ISO-3166-1 alpha-2), `sort` (`starts_at`, `participants`, or `name`), `page`, and `per_page` (maximum 50). The service returns `{ items, pagination }`; pagination reads `total`, `per_page`, `current_page`, `total_pages`, and `last_page` from `data`.

The response list is `data.data`. Each row includes `competition_id`, `featured_live_match_id`, `name`, date-only `starts_at` and `ends_at`, `timezone`, `participants_count`, `location.city`, `location.country_code`, `discipline`, `organizer.name`, `organizer.short_name`, `cover_image_url`, `public_route`, `live_matches_count`, `live_matches_preview_limit`, up to three `live_matches`, and `has_more_live_matches`. Each nested live match has its own Match `id`, `competition_id`, round/table and win-condition fields, status, players, persisted score, and actual `started_at` timestamp when available. The mapper keeps Competition and Match IDs separate. A null cover or organizer is displayed as unavailable rather than replaced with sample data.

### `listCompetitionMatches(competitionId, { page, perPage })`

Calls the confirmed public `GET /api/live-tournaments/{competition}/matches` endpoint with no bearer token. The path parameter is the Competition ID. The first listing response provides page 1 as `live_matches`; when `has_more_live_matches` is true, additional pages are fetched from page 2 onward with the same per-page preview limit. These pages count Matches within one Competition and are kept separate from the main `list()` pagination by distinct Competitions. Match rows merge by their Match `id` to avoid duplicate previews.

The country selector is an explicit selection backed by the public Countries API. Browser locale is not treated as the viewer's country.

### Match details and tabs

The public endpoints are `GET /api/live-matches/{match}`, `GET /api/live-matches/{match}/game-log`, and `GET /api/live-matches/{match}/head-to-head`. Match detail maps the competition, players, persisted score, status, round, win condition, break format, actual/scheduled timestamps, venue/table, statistics, and Competition-level `stream_url`.

Game log uses actual units and persisted shots, with `page` and `per_page` (maximum 50). Head-to-head uses the API's summary counts plus the paginated `history` object. Null shot statistics remain unavailable, and winner-only history is shown without a numeric score. HTTP 404 from any live-only endpoint means the match is no longer publicly live; the UI offers the existing Tournament Details route when it knows the Competition ID.

The Live hero summary figures are suppressed because no existing confirmed endpoint provides those metrics with suitable definitions. Live data refreshes every 30 seconds on the listing and every 20 seconds on match details. Live endpoints are read-only and never use sample fallback data.

---

## Public League matches

League details and fixtures use the confirmed public `GET /api/competitions/{competitionId}` and `GET /api/competitions/{competitionId}/matches` endpoints. Fixture reads support only `round_number`, `page`, and `per_page` (maximum 50), and are ordered by round number, match number, then database ID. The page uses `round_number` for round selection and preserves the pagination total and current page.

The match list includes `status`, `round_number`, player summaries and IDs, `player_1_score`, `player_2_score`, `winner_id`, `result_type`, `has_recorded_score`, `scheduled_at`, `timezone`, `venue`, and `table_number`. Only `recorded_units` displays a numeric score. `winner_only` displays the recorded winner without turning the stored 0–0 into a played result. `none` has no result. Schedule presence is derived from `scheduled_at`; it is independent of the match status enum (`waiting_for_players`, `ready`, `in_progress`, `completed`).

The confirmed endpoint has no player-search, status-filter, or scheduled/unscheduled query parameter. Those controls therefore load the complete paginated fixture set on demand, then filter it in memory. A failed or incomplete page sequence is shown as an error instead of searching a partial dataset. All Rounds remains server-paginated and does not load all fixtures until a search or client-side filter is applied. Match details link to the existing public Live Match route only while a match is in progress; there is no general public League match-detail route for other statuses.

---

## Public player listing

The players page uses the confirmed public endpoint `GET /api/players?per_page=12&page=1` in real API mode. The list is read from `data.data`; pagination metadata such as `data.total` supplies the total player count. Records map `full_name`, `country`, `city`, `bio`, `playing_status`, `social_links`, `image`, `tournaments`, `leagues`, `wins`, `loses`, `international_rank`, and `cue_rank` into the player-card view model. A 160-character bio is displayed with a trailing ellipsis. The endpoint does not provide the aggregate country, active-league, or ranked-player counts shown by the page, so those summary values display as unavailable until the API supplies them.

## Public player profile overview (expected/TODO)

The player profile page currently requests `GET /api/players/{id}` and reads one record from `data`. The detail endpoint and its response contract are not confirmed by the backend yet. The overview needs identity and location fields for the hero; rank, win/loss, age, and statistics fields for the summary cards; and achievements and recent-match lists for the lower cards.

Expected envelope and record shape:

```json
{
  "code": 200,
  "success": 1,
  "status": 1,
  "message": "Player profile retrieved successfully.",
  "data": {
    "id": 3,
    "full_name": "<player name>",
    "image": null,
    "cover": null,
    "country": { "id": "<country_id>", "name": "<country>", "iso2": "<country code>" },
    "city": "<city>",
    "playing_status": "pro",
    "membership_level": "PRO",
    "verified": false,
    "bio": null,
    "disciplines": [],
    "international_rank": null,
    "international_rank_change": null,
    "cue_rank": null,
    "cue_rank_change": null,
    "rankings_available": false,
    "wins": null,
    "loses": null,
    "age": null,
    "stats": {
      "win_rate": null,
      "average_frames": null
    },
    "achievements": [],
    "recent_matches": []
  }
}
```

`wins`, `loses`, `age`, ranks, rank changes, and statistic values may be `null` when unknown; preserve `0` when it is a real value. Set `rankings_available` to `true` only when the rank values are published. `stats.win_rate` is currently displayed as supplied, so send a percent-formatted string (for example, `"71.7%"`) or `null`; `stats.average_frames` can be a number or display string. Return empty arrays when there are no achievements or recent matches. The current UI displays unknown numeric values as `—` and keeps the achievement and highlight cards visible.

Achievement rows are read as `{ id, title, event, medal }`, where `medal` is a display value such as `gold`, `silver`, `bronze`, or `star`. Recent-match rows are currently consumed directly by the view as `{ id, date, competition, countryCode, opponent, result, score }`; `date` should be `YYYY-MM-DD` and `result` is `W` or `L`. If the API uses snake_case for nested match fields (for example `country_code`), the service must map those fields before the view consumes them.

---

## Organizer venue service

### `deleteVenue(id)`

The organizer venue UI calls this service to remove a venue. The mock implementation removes the venue, chooses a remaining default venue when needed, removes the venue from tournament venue lists, and clears its match assignments.

The backend contract is **expected/TODO**, not confirmed:

- `DELETE /organizer/venues/:id` — delete the venue and apply the same reference cleanup.

Expected response shape:

```js
{
  venues: [],
  defaultVenueId: 'venue_002', // string or null
  tournamentVenueIds: [],
  matches: [],
  tournamentMatches: [],
  tournamentDetails: {}
}
```

The real service must normalize the confirmed API response to this shape before the organizer store commits it.

---

## Tournament detail Vuex module

The `tournamentDetail` Vuex module (`src/store/modules/tournamentDetail.js`) exposes the following state via getters:

| Getter       | Type              | Description                                 |
|--------------|-------------------|---------------------------------------------|
| `tournament` | object \| null    | The loaded tournament record, or `null`.     |
| `loading`    | boolean           | True while `fetchById` is in flight.         |
| `error`      | string \| null    | Error message if the fetch failed.           |
| `notFound`   | boolean           | True if `getById` resolved to `null`.        |

The action `tournamentDetail/fetchById(id)` drives the fetch cycle and commits the appropriate mutations.

---

## Search service

The UI consumes `searchService.search(query)` and receives grouped tournament, player, club, and news results plus category totals. The current implementation resolves from local mock data.

### Future backend integration

The following endpoint is **expected/TODO**, not a confirmed backend contract:

- `GET /search?q={query}` — grouped global search results and category counts.

When a backend contract is confirmed, preserve the service method and normalize its response before committing it to the `search` Vuex module.

---

## Authentication

Login submits `POST /api/auth/login` with `email` and `password`. Invalid credentials display an inline error. When the backend reports `errors.requires_verification: true`, the login page replaces the form card contents with the shared inline verification form and submits the code through the confirmed `/api/auth/verify` endpoint. Successful login or verification stores `data.token` under `cuearena-access-token` and redirects to the home page. Google/Facebook sign-in and password recovery remain unavailable.

Sign out submits an authenticated `POST /api/auth/logout` with the bearer token. Both a successful logout and an `Unauthenticated` response clear the local token and return the user to sign-in.

Do not infer login endpoints, login request or response shapes, provider redirects, or token/cookie behavior. Successful email verification populates the API client's `cuearena-access-token` key for authenticated requests.

## Account settings

The authenticated account settings page reads the confirmed account name and email from the Vuex `auth/currentUser` state, populated by `GET /api/profile`. Name updates use the authenticated `PUT /api/profile` contract with `{ "name": "..." }`. Email changes use `PUT /api/profile/email` with `{ "email": "..." }`, followed by `POST /api/profile/email/verify` with `{ "verification_code": "..." }`. The new email only becomes the active account email after verification; the returned user is applied to auth state and a follow-up `GET /api/profile` refreshes the canonical profile data. If the request response includes a temporary `verification_code`, it is shown only in development builds; the email flow works without that field. Password changes use authenticated `PUT /api/profile/password` with `old_password`, `password`, and `password_confirmation`. The backend's session invalidation behavior after a successful password change has not been specified.

The backend has confirmed the name, email verification, and password update contracts above. The password change session invalidation policy remains **expected/TODO** until the backend confirms it.

## Logged-in player dashboard

The `/profile` dashboard uses the confirmed authenticated endpoint `GET /api/profile`. Its `data` object represents the account; the player dashboard reads only `data.player` for player details. It does not read `data.organizer` as player data, because an account may include an organizer profile whose values differ from the player's. The shared API client reads the access token from `localStorage` key `cuearena-access-token` and sends it as `Authorization: Bearer <token>`.

When `data.player` exists, its `id`, `user_id`, `full_name`, `country_id`, `country`, `country_code`, `city`, `playing_status`, `birthdate`, `gender`, `bio`, `social_links`, `image`, `cover`, `verified`, `tournaments`, `leagues`, `wins`, `loses`, `international_rank`, and `cue_rank` populate the profile header and provide fallback values for the rank/tournament/league/wins cards. If `data.player` is absent, the account name is used for identity and the other player fields receive page defaults; organizer fields are ignored. Missing or invalid counts remain `null`; the UI renders unknown values as an em dash and preserves explicit zeroes.

The page also loads these independent resources:

- `GET /api/me/competition-registrations?page=1&per_page=5` is the confirmed paginated endpoint for **My Join Requests**. The table reads each row's `id`, `status`, `entry_fee_amount`, `currency`, and `competition.id`, `competition.type`, `competition.name`, and `competition.cover`. The response envelope is `data.data` plus pagination fields such as `total`, `count`, `per_page`, `current_page`, `total_pages`, and `last_page`. The pending-request KPI comes from `GET /api/me/competition-summary`, not the paginated preview.
- `GET /api/me/competitions?filter=all&sort=date_desc&page=1&per_page=12` is the confirmed authenticated approved-participation endpoint used for the dashboard **Competitions** card. `all` includes approved participation across upcoming, in-progress, completed, and cancelled competition lifecycles; the card shows the backend `process_status` label. The Postman collection's `My Tournaments` and `My Leagues` requests document this unified route and its response examples. `data.data` contains competition objects directly, not registration rows with a nested `competition`. A row includes `id`, `type`, `name`, `cover`, `game_type`, `discipline`, `format`, `location.city` and country, `start_date`, `end_date`, `status`, `process_status`, `participation_status`, `registration.id/status/approved_at`, `participants_count`, `max_players`, `entry_fee`, `currency`, `matches`, `standing`, and `result` (with League-specific `season_name` and `total_fixtures`). `date_desc` is the documented sort (also the backend default); `data.total`, `count`, `per_page`, `current_page`, `total_pages`, and `last_page` provide pagination. The narrower `upcoming` filter returns only approved participations whose `process_status` is `waiting_registration` or `match_generated`, so an empty Upcoming response does not establish an empty participation history. Pending and rejected registrations remain in **My Join Requests** and are not converted into participations. The Postman response bodies are illustrative contract samples, not seeded-player records.

The owner dashboard also loads `GET /api/me/competition-summary` for joined competition counts, pending join requests, matches in the next seven days, total wins, and recent form. It preserves unknown values as `null` and displays them as an em dash. The recent-form match references resolve to details through the existing `GET /api/matches/{id}/details` endpoint; recorded scores are shown only when the match details identify an actual recorded score. The dashboard does not require an additional `dashboard` object on `GET /api/profile`.

The player account navigation includes Tournaments, Leagues, and Matches history screens. The authenticated history routes are confirmed in the Postman collection under **Player APIs → My Participation**:

- `GET /api/me/competitions` returns the paginated direct competition objects described above. Supported query filters are `type`, `filter`, `search`, `city`, `game_type`, `status`, `process_status`, `sort`, `per_page`, and `page`.
- `GET /api/me/matches` returns a paginated `data.data` array of match cards with `id`, `competition`, `match_number`, `round_number`, `round_type`, `bracket_side`, `status`, `schedule_state`, `player_id`, `opponent_id` and opponent summary, timestamps, venue/location, scores, winner/loser IDs, `result`, `result_type`, and `has_recorded_score`. Its filters are `filter`, `search`, `competition_id`, `game_type`, `opponent_id`, `sort`, `per_page`, and `page`. Scores are present only when completed match units have recorded them; winner-only outcomes keep scores null. BYE matches are omitted.
- `GET /api/me/competition-summary` returns `data.tournaments`, `data.leagues`, and `data.matches` with the database-derived summary fields described above, including private `pending_join_requests`. The public `/api/players/{player}/competition-summary` counterpart omits that private field.

The Postman response bodies for these routes are illustrative contract samples, not seeded-player records. The running development backend and affected frontend pages are verified separately as described in the task report.

The `rank` query currently leaves the dashboard overview content rendered, so its rank cards still use the `data.player` fields described above; it does not currently load a separate rank-history API.

---

## Organizer terms and agreements

The organizer agreement editor currently saves through the mock service to browser storage. The following endpoint names are **expected/TODO**, not confirmed backend contracts:

- `GET /organizers/:organizerId/agreements` — load the organizer's registration terms.
- `PUT /organizers/:organizerId/agreements` — save the organizer's registration terms.

Expected normalized record shape:

```js
{
  title: 'Terms & Conditions',
  description: '',
  content: '<p>Organizer-authored terms</p>',
  required: true
}
```

The `content` field contains sanitized rich-text HTML. Confirm authorization, versioning, and publication behavior with the backend before wiring these expected routes.

---

## Player and organizer registrations

Registration uses the confirmed Postman contract in `CueArena.postman_collection.json`.

- `POST /api/competitions/{competitionId}/registrations` accepts optional JSON `{ notes?: string }` (trimmed, maximum 300 characters). The response is a full registration detail. Profile fields and agreement selection remain in the frontend and are not submitted.
- `GET /api/me/competition-registrations` returns the authenticated player's paginated registrations. Supported query fields are `status`, `page`, and `per_page`.
- `GET /api/registrations/{registrationId}` returns player-authorized details.
- `POST /api/registrations/{registrationId}/payment-proof` accepts multipart `payment_proof` (JPG/JPEG, PNG, or WebP, up to 10 MB) after a payment link is issued. It moves the registration to `payment_under_review`.
- `GET /api/registrations/{registrationId}/payment-proof` streams the private proof image to the player or owning organizer. The frontend requests it only when opened and uses an object URL; it does not use a public image URL.

Organizer registration management uses:

- `GET /api/organizer/registrations` for the global paginated list with `status`, `type`, `competition_id`, `search`, `page`, `per_page` (maximum 50), and `sort` (`created_at` or `-created_at`).
- `GET /api/organizer/competitions/{competitionId}/registrations` for a competition list with `status`, `search`, `page`, `per_page`, and `sort`.
- `GET /api/organizer/registrations/{registrationId}` for detail on demand.
- `PUT /api/organizer/registrations/{registrationId}/payment-link` with `{ payment_link: "https://…" }`. Issuing the link immediately changes `pending` to `payment_link_sent`. Email dispatch is disabled; delivery timestamps are not inferred.
- `POST /api/organizer/registrations/{registrationId}/approve` with no body.
- `POST /api/organizer/registrations/{registrationId}/reject` with `{ reason }`.
- `POST /api/organizer/registrations/{registrationId}/reject-payment` with `{ reason }`.

The exact statuses are `pending`, `payment_link_sent`, `payment_under_review`, `approved`, `rejected`, and `payment_rejected`. Lists use their compact response rows; detail calls are made only when a row is opened. Search, filtering, sorting, and pagination remain server-side.

## Organizer profile editing

The authenticated organizer profile is loaded from `GET /api/organizer-profile`. A 404 response with `Organizer profile not found` is treated as an empty profile; the `/organizer` overview redirects to `/organizer/edit`, where all fields start blank. Other request failures remain visible and do not masquerade as an empty profile.

The `/organizer/edit` page saves `country_id`, `name`, `email`, `phone`, optional `logo` file, and `established_at` to `/api/organizer-profile` as multipart form data using `POST` with `_method=PUT`. The saved response becomes the organizer profile state used by the edit form and organizer dashboard identity.

## Organizer bracket generation

Bracket generation and saving are **expected/TODO**: the current `CueArena.postman_collection.json` does not define an Organizer bracket-generation or match-creation endpoint. The UI builds a preview with explicit BYE slots; the mock service can store generated bracket matches locally. API mode must not report a successful generation until the backend confirms a save contract.

Expected backend capability, not a confirmed route or payload:

- An authenticated Organizer action scoped to an owned competition that accepts the approved registration order and competition format, creates the bracket matches, marks one-player-vs-BYE matches as byes, and returns the persisted matches.
- The backend should validate approved registrations and return stable match IDs and advancement links so later score updates work against persisted matches.

Confirm the method, route, request/response shape, and regeneration behavior with the backend before wiring API mode.

## News articles

The public News pages and organizer article workspace follow the article contracts in `CueArena.postman_collection.json`.

- `GET /api/article-categories` returns active article categories.
- `GET /api/articles` returns published articles with `page`, `per_page`, `article_category_id` or category slug, `is_featured`, and `search` filters.
- `GET /api/articles/{articleSlug}` returns the published article details. The `description` field contains rich HTML and is sanitized before display.
- Authenticated `GET /api/organizer/articles` supports `status`, `article_category_id`, `search`, `page`, and `per_page`.
- Authenticated `GET /api/organizer/articles/{articleId}` loads the organizer's article for editing.
- Authenticated `POST /api/organizer/articles` and `PATCH /api/organizer/articles/{articleId}` accept multipart form data for title, category, description, optional cover, and optional redirect fields. A player redirect uses `redirect_player_id`; tournament and league redirects use `redirect_competition_id`.
- Authenticated `POST /api/organizer/articles/{articleId}/submit` submits a complete draft for review. The UI requires title and cover before sending.
- Authenticated `DELETE /api/organizer/articles/{articleId}` deletes an article.

The public API contract does not define category counts or a popularity sort, so the UI does not invent either. News-only fixtures remain available through `VITE_USE_MOCK_NEWS_API=true`; the normal application mock flag is not changed to display mock News data.


## Organizer live match scoring

The Organizer dashboard's Matches Needing Attention card reads `GET /api/organizer/matches/in-progress-or-unscheduled` with `per_page` and `page` query parameters. Its paginated `data.data` entries contain match, competition, player, schedule, venue, and status fields; the card requests page 1 with one item and uses the response total for its All count.

The Organizer dashboard Matches page reads the authenticated `GET /api/organizer/matches` endpoint. It returns all persisted matches in the authenticated Organizer's competitions, including every status, unscheduled rows, and BYEs, using the standard paginated `data.data` envelope. The page sends `competition_id`, `competition_type`, canonical `status`, persisted `round_type`, `venue_id` (including the `unassigned` sentinel), `schedule_state`, `search`, `page`, and `per_page` to the server; filters apply before pagination. `status=in_progress` powers Live. Scheduled Ready and Unscheduled Ready combine `status=ready` with the respective `schedule_state`. The older `/api/organizer/matches/upcoming` and `/api/organizer/matches/in-progress-or-unscheduled` feeds remain available for their dedicated use cases. The scoring screen loads the selected competition through `GET /api/organizer/competitions/{competitionId}/matches`, then selects the exact match ID and discipline. The sibling backend Postman collection at `../cueas/postman/CueArena.postman_collection.json` confirms these reads and the existing `PUT /api/organizer/matches/{matchId}/winner` operation. Its winner operation records `winner_id`, completes the match, sets `finished_at`, and advances the bracket, but does not persist scores or unit/shot details.

The tournament **Set Score** action reads the current `score_revision` from `GET /api/organizer/matches/{matchId}/scoring`, then sends `PATCH /api/organizer/matches/{matchId}/score` with `player_1_score`, `player_2_score`, `expected_score_revision`, and `idempotency_key`. Ties are rejected. The endpoint records scores for ready or in-progress matches with no score-unit history, and can update a completed winner-only result only when the submitted score preserves its winner. Any score-unit history returns 409; use the unit scoring flow for active units.

Match scheduling uses authenticated `PUT /api/organizer/matches/{matchId}/schedule` with `venue_id`, `table_number`, and `scheduled_at` (plus `duration_minutes` when the competition has no configured match duration). It returns the updated Competition Match resource. The backend validates Organizer ownership, active competition venue assignment, table capacity, the competition schedule window, and conflicts; BYE, in-progress, and completed matches cannot be scheduled. The tournament match editor uses this endpoint instead of an unconfigured bulk-update path.

The collection and `cueas/routes/api.php` define no start-match operation and no read/create/update/correction operations for `match_details` or `match_shots`. The database models confirm that a shot is attached to a `match_detail_id`; the browser cannot safely create that relationship until the API returns a detail ID. Foul point recipient semantics are also not defined by an existing scoring handler. Until the backend publishes those contracts, the Quick and Detailed scoring controls remain an explicitly labeled, in-memory preview; they do not submit scores, shots, match starts, winners, or bracket advancement.

Expected backend contract capabilities before persistence is connected:

- Start a ready match with the selected breaker and return its authoritative live state.
- Read match unit details and their shot history so an existing live match is restored from the source of truth.
- Create/complete a rack or frame and atomically update unit counters and the match aggregate score.
- Append a shot to a specific unit, return authoritative updated scores, and define whether `points_awarded` means points received by the shooter or points awarded to the opponent on a foul.
- Define safe correction/undo behavior; omit persisted Undo until the contract supports it.
- Confirm the final unit/aggregate scores are persisted before the existing winner operation is called to complete the match and advance its bracket.

## Admin to Organizer impersonation handoff

### Confirmed Laravel contract

- The Admin begins a handoff with the authenticated web route `POST /admin/organizers/{organizer}/impersonate`. Laravel renders a handoff page and creates a random 64-character, two-minute, single-use code.
- The Admin handoff page submits that code, with its Laravel CSRF token and Admin web session, to `POST /admin/impersonation/exchange`. This is a form post, not a JSON API. It returns an HTML completion page and consumes the code atomically. An expired, consumed, or revoked code returns HTTP 410.
- On success the completion page posts `cuearena-admin-impersonation-token` to its opener with `{ token, organizerName, expiresAt }`. The Admin handoff page relays that message to the Vue `/admin-handoff` window.
- The temporary token is a Sanctum bearer token with the `admin-impersonation` ability. Vue verifies it with `GET /api/profile`, verifies the Organizer with `GET /api/organizer-profile`, and loads the real Organizer Dashboard through `GET /api/organizer/dashboard`. Exit uses the confirmed `POST /api/admin/impersonation/exit` endpoint.
- Locally, Vue is served from `http://localhost:5173` and the Laravel Admin/API origin is `http://localhost:7000`. Set `VITE_ADMIN_ORIGIN` to the exact Laravel Admin scheme, host, and port in each environment. It defaults to the API origin for the current local configuration. The handoff uses `postMessage`; it does not rely on CORS. API calls continue through the existing API client and its configured backend origin.

### Required Laravel handoff-page update

The current Admin handoff page reports success as soon as it forwards the token, and its one-shot message listener does not verify the sender window. Vue now emits `cuearena-admin-impersonation-success` to its opener only after the authenticated account, Organizer profile, real Dashboard response, and Dashboard route have all been verified. To make the Admin success state truthful and remove the message race, update the Laravel handoff page to:

1. Keep the exact Vue child window returned by `window.open` and the exchange popup returned by `window.open`.
2. Wait for a `cuearena-admin-impersonation-ready` message whose `event.source` is the Vue child and whose origin is the configured Organizer frontend origin before submitting the one-time exchange form. The current Vue client deliberately does not send this readiness message because the existing `{ once: true }` Admin listener would consume it and discard the later token message.
3. On the exchange popup's token message, require `event.source` to be the exchange popup and the origin to be the Laravel Admin origin. Relay the token only to the configured Vue origin, and keep listening after relay.
4. Mark the Admin workflow successful only after receiving `cuearena-admin-impersonation-success` from the exact Vue child and configured Vue origin. Compare the acknowledgment's `organizerId` with the Organizer selected by the Admin before displaying success. Do not include the bearer token or one-time code in this acknowledgment.
5. When the exchange returns an error, relay `cuearena-admin-impersonation-error` to the Vue child with only a numeric HTTP `status` (not the code or token). This lets Vue distinguish HTTP 410 (expired/consumed), 403 (blocked/ineligible), and other request failures instead of timing out.

The Admin handoff currently sends only the Organizer name, not its ID. Adding `organizerId` (and optionally `userId`) to the successful token message lets Vue compare the API profile identity to the Admin's selected record without relying on a display-name match. No new endpoint is needed for these protocol changes.

## Shared match scoring capability

Shared scoring uses a capability token in `Authorization: Scoring <token>` and never calls Organizer-authenticated scoring routes from the shared page.

- `GET /api/shared-scoring` returns the match score and revision, both players, competition scoring profile, current rack (when one is active), and the current or next breaker. When no rack is active, `current_unit_number` and `next_breaker_player_id` describe the next rack that the shared completion action can start.
- `POST /api/shared-scoring/score` accepts only Plus/Minus adjustments with `expected_score_revision` and `idempotency_key`. `finish_type` remains prohibited on this endpoint.
- `POST /api/shared-scoring/complete` completes one rack with a finish classification. Its JSON body is `{ "expected_score_revision": 7, "idempotency_key": "finish-uuid", "winner_id": 15, "finish_type": "break_and_run" }`; `finish_type` is `break_and_run` or `runout`. It uses the same match lock, revision check, rack completion rules, score recalculation, audit log, and live-score broadcast as organizer scoring, authorized only by the shared capability. A Break & Run winner must match the recorded breaker. It records one rack win, never an extra score. If the shared match remains in progress, the backend starts the next rack and returns it as `current_unit`.

Both POST operations return the authoritative score, match status, winner, and score revision. Reusing the same idempotency key and identical payload returns the committed result without applying the rack twice; a different payload with that key returns HTTP 409. Stale revisions return HTTP 409, invalid participants/finish types return HTTP 422, and expired or completed shared access returns HTTP 410.

## Shared Challenge scoring capability

Challenge scoring links use a Challenge-specific capability and the shared scoring workspace. Authenticated Challenge creators manage access through `GET /api/challenges/{challenge}/scoring-access`, `POST /api/challenges/{challenge}/scoring-access`, `POST /api/challenges/{challenge}/scoring-access/revoke`, and `POST /api/challenges/{challenge}/scoring-access/regenerate`. The access state reports whether a link is active; generation and regeneration also return a one-time share URL. Only the backend-authorized Challenge creator can manage these links.

The share URL contains its 64-character capability in the URL fragment. The frontend moves it into tab session storage, removes it from the address bar, and sends it as `Authorization: Scoring <token>`. The backend stores only the token hash. A link permits the existing Challenge scoring operations only while the Challenge is in progress; it is revoked on explicit revocation, regeneration, completion, cancellation, or when its creator loses scoring eligibility. It does not make a Player Profile an owner or grant `can_manage`.

The shared Challenge workspace uses `GET /api/shared-challenge-scoring/{challenge}`, `POST /api/shared-challenge-scoring/{challenge}/units`, `PATCH /api/shared-challenge-scoring/{challenge}/units/{unit}/score`, `POST /api/shared-challenge-scoring/{challenge}/units/{unit}/shots`, `POST /api/shared-challenge-scoring/{challenge}/units/{unit}/shots/undo`, `POST /api/shared-challenge-scoring/{challenge}/units/{unit}/complete`, and `POST /api/shared-challenge-scoring/{challenge}/score-adjustments`. Mutations use the existing expected score revision and idempotency key contract, publish the existing Challenge score event, and retain the Challenge-specific Reverb channel. Invalid capabilities return HTTP 401, revoked or ended links return HTTP 410 while the token remains known, and stale revisions return HTTP 409.

### Google authentication

The frontend navigates to `GET /auth/google/redirect` on the configured API origin. The backend returns to `/auth/google/callback` with a one-time `#code=` or an `#error=` fragment. The frontend removes the fragment and exchanges the code with `POST /api/auth/google/exchange` using `{ "code": "..." }`, then validates the resulting Sanctum session through `GET /api/profile`.

**Expected/TODO:** Confirm the backend's stable OAuth error identifiers and HTTP statuses, and the profile-completion and Player/Organizer selection fields in the exchange or profile response. The existing frontend has Player profile setup but no established account-type selection flow or documented completion signal. Until those contracts are confirmed, Google authentication follows the current email login's home-page destination; it cannot reliably route new users to onboarding or existing users to a role-specific dashboard.
