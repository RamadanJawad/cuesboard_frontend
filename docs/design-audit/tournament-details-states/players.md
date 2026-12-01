# Players tab

## Data source

GET /api/competitions/{competitionId}/players?per_page=50&page=N. The public endpoint returns approved Tournament/League roster only. Pagination has total, count, per_page, current_page, total_pages, last_page, data. Saved Competition 14 capture has total=8, per_page=50, current_page=1, total_pages=1, but intentionally retains two representative rows only.

Each documented public row may contain id, name, image, city, country {id,name,iso2,flag_emoji}, international_rank, cue_rank. Mapper also accepts country as a string and name as full_name or name.

## Display and states

| State/field | Current behavior |
|---|---|
| No approved players | Empty table state says public participant list is not available; roster count 0. |
| One/several/full roster | Table row per approved player. Header count is the full loaded array length. |
| Player image present | Image shown. |
| Player image missing | Initials generated from name. |
| City/country missing | Em dash; flag omitted when absent. |
| Country present | Country label and emoji flag if supplied. Country filter options are derived from loaded player countries. |
| Rank positive integer | Rank value shown. |
| Rank null, 0, non-integer | Em dash. validRank accepts positive integer strings/numbers only. |
| Long name | Full name rendered; responsive table can overflow horizontally. No name shortening in data mapper. |
| Search/country filters | Local case-insensitive substring search across name, city and country; country exact match. Zero filtered results shows table empty state and “Showing 0 of N approved players.” |
| Many participants | All pages loaded into memory; no page controls or server-side search. Row number is filtered-array index + 1, not a backend rank or seed. |

Public roster is not registration management. Pending, payment_link_sent, payment_under_review, rejected, payment_rejected registrations, notes, email, payment data and registration history are excluded. Do not display counts for those states from this endpoint. Organizer-only registration_status_counts live on protected Organizer details, not public page.

GET /api/competitions/{id}/standings is League-only and is not used for Tournament player ranks. Player profile international/cue rank differs from Tournament placement.

## Example provenance

- VERIFIED LIVE DATA: api-examples/verified-live/tournament-14-players.json, sanitized excerpt.
- SYNTHETIC SCENARIO — BASED ON VERIFIED API CONTRACT: api-examples/contract-scenarios/player-roster-states.json.

## Design data coverage

Include no participants, one player, full 8-player tournament, multiple API pages, avatar present/missing, country and city present/missing, positive rank and 0/null rank, long names, search match/no-match, country-filter match/no-match. For no-match state, preserve approved count as unfiltered total.
