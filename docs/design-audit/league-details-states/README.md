# Public League Details — API and UI State Catalog

This is a data/contract handoff for the existing public route `/leagues/:id`. It follows the Tournament Details state catalog, but documents the League page's actual surface and Round Robin behavior. It does not propose a redesign or change frontend behavior.

## Scope and evidence labels

- **VERIFIED LIVE DATA**: sanitized successful HTTP 200 responses captured from the development API on 2026-10-17. They are preserved in `api-examples/verified-live/`; they are not fresh requests. The API at `localhost:7000` was unreachable on 2026-10-18. Contact data was omitted from the source detail capture; match/fixture arrays preserve real pagination metadata and include representative source records.
- **SYNTHETIC SCENARIO — BASED ON VERIFIED API CONTRACT**: generated using field names/types from the verified League detail capture, Postman public contract and the current frontend mapper. It is not a backend response or record.
- **UNVERIFIED — NOT SAFE TO DESIGN AS AVAILABLE DATA**: a response shape or state is not proven by the public API contract or a live response. The client may contain a renderer for a value without the backend contract confirming it.

The JSON files are complete response bodies for the included records. A very large fixture page is represented by selected actual records while paginator metadata remains real; the README beside them explains reductions. Never treat these files as seed data.

## Public route and exact tabs

`/leagues/:id` uses query parameter `tab`; missing or unknown values select Overview. The exact public tabs are **Overview | Standings | Matches | Players**. The public route has no Bracket or Schedule tab. Schedule configuration is in Overview and any actual match date/time is shown inside Matches. `LeagueNews.vue` is not mounted on this public route. The Organizer League workspace is a separate route and has different tabs/actions.

All four public tabs are read-only with respect to League administration and results. Overview has the separate registration/join CTA when the computed gate passes; the Hero share action copies a link; the venue map is informational.

## Request flow

```text
GET /api/competitions/{id}
  ├── GET /api/competitions/{id}/standings?page=1&per_page=20
  ├── GET /api/competitions/{id}/matches?page=1&per_page=20
  └── GET /api/competitions/{id}/players?page=1&per_page=20
        ↓
leagueDetails.service.js normalizes detail, standings rows, match rows, player rows
        ↓
LeagueHero + LeagueTabs + Overview / Standings / Matches / Players
```

On first detail load, the store launches all three paginated resources after detail succeeds. Pagination is API-backed and retained for each tab. A resource failure remains isolated to that tab; detail failure shows a page-level error. The service does not call a separate bracket, schedule, registration-status, or news API.

## API inventory

| Page data | Method and URL | Access/inputs | Response shape and UI consumer |
|---|---|---|---|
| Hero + Overview | `GET /api/competitions/{competitionId}` | Public for published `public`/`unlisted`; private/draft is owner-only via Organizer API. No query parameters used. | Envelope `data` is the Competition. `LeagueDetailsView` validates `type=league` and `format=round_robin`; `mapPublicLeagueDetail` feeds Hero and Overview. |
| Standings | `GET /api/competitions/{competitionId}/standings` | League-only; optional `per_page` 1–50 (default 20), `page` >=1 (default 1). Public public/unlisted or owner token. | `data.competition` summary plus paginator at `data.standings`; table uses backend `position` and supplied values, pages are kept. |
| Matches | `GET /api/competitions/{competitionId}/matches` | Optional `round_number` positive integer, `per_page` 1–50 (default 20), `page` >=1 (default 1). Current public client sends only page/per_page. | Paginator at `data`; `round_number` groups current page's match cards. No bracket side/advancement in League UI. |
| Approved roster | `GET /api/competitions/{competitionId}/players` | `per_page` 1–50 (default 20), `page` >=1 (default 1). Current client sends only page/per_page. | Paginator at `data`; only approved player profiles. Public UI pagination, current-page search and country filter. |
| Viewer registration | None called by this route | Viewer-specific endpoint is not part of the public detail request flow. | Pending/approved/rejected state for the signed-in viewer, payment state and pending counts are unavailable to these components. |

`status` is publication/access state. `process_status` is the persisted lifecycle and is independent of dates. The verified/Postman lifecycle values are `waiting_registration`, `match_generated`, `in_progress`, `completed`, and `cancelled`. Legacy `match_generated` is a `process_status` enum value, not a second lifecycle property. Never derive lifecycle from dates.

## State coverage index

| State | Evidence/example | Page effect |
|---|---|---|
| Registration not open yet | Synthetic `lifecycle-before-registration.json` | Lifecycle remains waiting registration; dates visible; CTA hidden by date gate. |
| Open, public registration | Synthetic `lifecycle-open-registration.json` | Hero shows actual lifecycle; Overview CTA appears only when process/type/date checks pass. |
| Invite-only or automatic/organizer approval | Contract fields `registration_type`, `approval_required`; representative full detail variants in overview notes | Display supported label and approval rule; current join gate suppresses CTA for non-`open`. |
| Deadline expired | Synthetic `lifecycle-registration-closed.json` | `process_status` can still be waiting registration; deadline closes current client CTA. |
| Capacity reached | Approved player paginator total compared with `max_players` | The client does **not** include capacity in its CTA condition. Pending applicants are not in the public roster. |
| Fixtures generated, not started | Synthetic `lifecycle-match-generated.json` plus verified League 11 ready fixtures | Overview says fixtures generated; Overview registration type is replaced with locked label when fixtures total > 0. |
| In progress | Synthetic `lifecycle-in-progress.json`; zero-play current-state capture is League 11 | Lifecycle is persisted; standings may have 0 played; ready fixtures remain scoreless. |
| Completed | Verified League 15 detail, matches and standings | Overview has final standings link when it knows `completed`; Standings are backend order; fixture cards distinguish recorded scores from winner-only. |
| Cancelled | Synthetic `lifecycle-cancelled.json` | Lifecycle badge only; no separate cancellation reason/metadata is established. |
| No fixtures / no standings / no approved players | Synthetic empty paginator bodies | Truthful empty messages on each tab; do not infer pending/rejected registrations. |
| Loading and error | Store resource state and component conditions | Detail load is page-level; standings/matches/players loading and retry errors are tab-local. |

The lifecycle detail examples are complete detail envelopes derived from the League 15 detail shape. They change only the lifecycle/schedule/registration scenario values and are not live data. The match and registration endpoint responses must be read independently; the Competition detail response alone does not prove that fixtures or viewer registrations exist.

## Round Robin and results model

- Leagues use `type=league` and `format=round_robin`. They have **no bracket**, no winners/losers bracket, and no match advancement in the public League page.
- Matches are persisted fixture records, grouped on screen by their organizational `round_number`; `round_type` is `regular_round` in the verified League examples. These are organizational rounds, not elimination bracket stages.
- `id` is the database match ID. `match_number` is competition-relative. Source-match and winner/loser destination fields are generic match API fields but are null/not used for Round Robin progression.
- The standings API is authoritative. The Postman contract says played/won/lost/points use completed `regular_round` matches; rank order is points descending, unit difference descending, units won descending, then player ID ascending. Vue does not calculate these rankings in the public production path.
- `result_type=recorded_units` permits actual unit scores. `result_type=winner_only` means an administrator selected a winner without verified unit scores. Raw score fields can be zero; the UI must hide those fields for winner-only, label the winner and show the “score unavailable” note. Do not invent a draw or rack/frame score.
- `unit_statistics_complete=false` and `unscored_completed_matches>0` communicate missing unit-level results. Do not recalculate standings or fabricate missing units.
- `scheduled_at` and match `status` are independent. A completed fixture may be unscheduled; all six completed League 15 fixtures have `scheduled_at: null`. A ready unscheduled example is League 11.

## Optional fields and safe coverage

| Data group | Verified / contract-supported | Missing/empty treatment in current page | Limits |
|---|---|---|---|
| Cover and organizer mark | League 15 cover URL; organizer name; Postman has nullable organizer logo | Empty cover passes empty source to CroppedImage; organizer falls back to initials | `cover_crop`/image-position not mapped from public detail. Missing-image rendering depends on shared components. |
| Country/location | Country object, city, country iso2 and flag in detail; actual venue country can differ | Hero uses location then country; no location displays empty text slot | Verified League 15 has League country Egypt, `primary_venue.country` Aruba, and no country on `venues[0]`; normalized venue falls back to Egypt. Preserve this inconsistency rather than silently relabeling a venue. |
| Venues | `venues[]`, `primary_venue`, `primary_venue_id`; live 15 has one, no `image` in the list, null notes, zero? table count 12 | No venues hides card; no image shows placeholder; no tables hides capacity; map can lack coordinates | Live detail has coordinates on `primary_venue`, but `venues[]` lacks coordinates; mapper prefers `venues[]` and does not merge primary data. Multi-venue is supported by renderer, but a populated multi-venue public response has not been captured. |
| Schedule settings | `season_name`, `start_date`, `end_date`, `match_days`, `first_match_time`, `last_match_time`, `timezone`, `match_frequency`, `break_weeks` | Each absent/empty value is hidden; breakWeeks=0 is falsy and hidden | `check_in_time`, `checkout_time`, estimated match value/type are present in verified raw detail but not normalized into public Overview schedule. |
| Format/points | `game_type`, `discipline`, `format`, `rounds`, `ruleset`, `race_to`, `points_system`, max players, `win_condition_type`, `best_of`, break format in raw live 15 | Normalizer shows fields it maps | `win_condition_type`, `best_of`, `break_format` are not mapped into Overview format rows; Best Of may be absent from this tab even though raw detail supports it. |
| Fees | `entry_fee`, `prize_pool`, `currency` are in verified detail; League 15 uses 0.00 and GBP | Null hides respective amount; zero is displayed as a real free/zero amount | Uses `Intl.NumberFormat`; no conversion. A valid ISO currency is expected. |
| Registration and policies | registration type, approval flag, dates, max players; rules, welcome message | Missing rules/notes hide cards; CTA separate | No viewer registration, payment state, pending/rejected status, or reliable “capacity full” marker in this API set. `refund_policy`, `player_requirements`, `dress_type`, contacts are not rendered. |
| Rules, welcome and notes | `rules`, `welcome_message` in live detail | Long rules preview after 320 characters with expand; welcome message becomes notes | No separate rules tab. Notes use welcome_message. |
| Tags | `tags: []` in verified detail; create/update contract accepts string tag names | Normalizer maps only `tag.name`; tags are not rendered on public detail | **UNVERIFIED** populated GET relation shape; a string item would be dropped by detail mapper. Do not promise tag chips. |
| Documents | `documents: []` verified. Create contract allows up to 10 PDF uploads, each max 10 MB. | Empty hides card. Existing component accepts `name`, `url` and size; download link is shown only for safe URL | **UNVERIFIED** populated public GET relation schema. API supports upload but public document read response/example is not in Postman. File-type rendering beyond upload PDF is unsupported. |
| Social links/contacts | create contract accepts social URL entries; service passes raw `social_links`; detail mapper supports array string/object | Social links component is displayed only when normalized items have labels | Populated public GET social-links schema has not been verified; contact email/support contact/stream are mapped but not shown. |
| Player profiles | Approved-player endpoint documents image/city/country/ranks; League 15 images null | Avatar initials, missing city/country/rank uses em dash | Only approved roster; no pending/rejected participant or payment fields. |

For every optional value, preserve absence as absence; use the component's existing fallback (`—`, initials, image placeholder, hidden card, or empty state) and do not infer additional data.

## Sources inspected

- `src/router/routes/leagues.js`
- `src/views/LeagueDetailsView.vue`
- `src/components/league-details/LeagueHero.vue`
- `src/components/league-details/LeagueTabs.vue`
- `src/components/league-details/LeagueOverview.vue`
- `src/components/league-details/LeagueStandings.vue`
- `src/components/league-details/LeagueMatches.vue`
- `src/components/league-details/LeaguePlayers.vue`
- `src/services/modules/leagueDetails.service.js`
- `src/services/modules/leagues.service.js`
- `src/store/modules/leagueDetails.js`
- `src/utils/leagueStandings.js` (draft preview only)
- `src/i18n/locales/en.js`, `src/i18n/locales/ar.js`
- Postman `Public APIs / Competition Discovery / show competition`; `Public APIs / Competition Details / get League standings`, `list Competition matches`, `list approved Competition players`; competition create/update fields for writable League options.

See [field-mapping.md](field-mapping.md), each tab reference, and [design-checklist.md](design-checklist.md) for designer-oriented details. The normalized snapshot derived from verified captures is [frontend-normalized-league-15.json](api-examples/verified-live/frontend-normalized-league-15.json).
