# Public League Hero — data and states

## Component and inputs

`LeagueHero.vue` receives the normalized `league` from `leagueDetails.service.js`. It renders back-to-Leagues, cover, lifecycle badge, title, description, date range, location/country flag, approved-player count or max capacity, organizer mark/name/association, metadata chips and share action.

| Raw detail field | Normalized value | Visible rule / behavior |
|---|---|---|
| `id` | `id` | Used by share URL. |
| `type`, `format` | validated before mapping | Public League details only accepts `league` + `round_robin`; invalid type/format fails at page load. |
| `name` | `name` | Required visually; title wraps. Long names need layout coverage. |
| `description` | `tagline` | Always rendered as `<p>`; long copy can expand hero height. Empty remains a blank paragraph. |
| `cover` | `coverImage` | Passed to `CroppedImage`; empty string is possible; no explicit Hero-level fallback in component. `cover_crop` is not mapped in public detail. |
| `is_official` | `official` boolean | Trophy mark only when truthy. Verified raw League uses `is_featured`, not `is_official`, so this flag is currently false for that record. Do not equate featured with official without contract evidence. |
| `process_status` | `processStatus` and compatibility `status` | Shared `CompetitionProcessStatus` badge. Exact values: waiting_registration, match_generated, in_progress, completed, cancelled. Dates do not drive this badge. Unknown/missing hides badge. |
| `start_date`, `end_date` | strings | Both → formatted range; start only → start date; neither → `season` or Date TBC. In League detail normalizer, `season` is not mapped, so no dates yields Date TBC. Date strings are formatted in current locale. |
| `city`, `country.name` / country string | `location`, `country` | Hero displays location or country fallback. Country flag comes from `country.iso2`, otherwise organizer flag. |
| `approved_players_count` | initial `playerCount`; replaced by roster paginator total on successful roster load | If count is non-null show “N Players”; else if `max_players` exists show Max Players. Zero is non-null and appears as 0 Players. |
| `max_players` | `maxPlayers` | Hero fallback only if approved count is null. Not current CTA capacity validation. |
| `game_type`, `discipline` | joined `gameType`, separate `discipline` | Unique non-empty names joined by ` · `; discipline separately retained, but Hero chip displays joined value once. |
| `format` | title-cased words | `round_robin` → “Round Robin”; chip only if nonempty. |
| `rounds` | numeric/null | Chip only when truthy. Zero is hidden. |
| `entry_fee`, `prize_pool`, `currency` | amounts, currency | A chip exists when value is not null, including zero. `Intl.NumberFormat(locale, currency || GBP)`; no currency conversion. |
| `organizer.name`, `organizer.logo` | organizer object | Name appears even if blank; logo image or initials. `association` is not mapped from raw detail. |
| `status` | not rendered as lifecycle | Raw status is publication/access state; badge uses `process_status`. |

## Representative hero states

| Scenario | Inputs | Expected current content |
|---|---|---|
| Verified completed League 15 | cover present, 4-player limit, actual dates, Pool / 10-Ball, Round Robin, 3 rounds, GBP 0 entry and prize | Cover, Completed badge, real title/description, date/location, organizer initials/name, five compact chips. |
| Registration upcoming/open | `process_status=waiting_registration`; date window before/open; public registration `open` | Waiting Registration badge. CTA logic is in Overview. Hero does not say “registration open” based on status alone. |
| Fixtures generated | `process_status=match_generated` | Match Generated lifecycle badge. No bracket chip. |
| In progress/completed/cancelled | corresponding exact process status | Badge changes from backend lifecycle; hero keeps scheduled dates as informational content. |
| No cover/organizer logo | `cover:null`, `organizer.logo:null` | Cover passes empty source to shared `CroppedImage`; logo initials fallback. Verify image failure behavior separately. |
| Missing location | no city and no country name | Empty hero location span; no invented city. |
| Short/long title and description | actual strings | Long title/description wrap; no truncation logic is in `LeagueHero.vue`. |
| Count absent, limit present | `approved_players_count` absent and `max_players` set | Displays max capacity. If player resource later succeeds, its total replaces the initial count. |
| Counts are 0 / cap full | roster total 0 / equals max | Displays true count. Hero does not change registration CTA based on count or capacity. |
| Optional fee is zero/null/positive | 0, null, positive with explicit currency | Zero shows formatted chip; null hides chip; positive is formatted in locale and supplied currency. Currency defaults to GBP in UI when absent. |

The public API's verified detail is richer than the generic Postman detail example. See [verified League 15 detail](api-examples/verified-live/league-15-detail.json). Postman’s `show competition` example demonstrates lifecycle/access fields but uses a tournament; do not copy its `format` into a League response.
