# Matches tab — Round Robin fixture reference

## Endpoint and shape

`GET /api/competitions/{competitionId}/matches?page=1&per_page=20`. Postman supports optional `round_number` (positive integer), per_page 1–50/default 20 and page >=1/default 1. Public page currently requests page/per_page only. Paginator keys: `total,count,per_page,current_page,total_pages,last_page,data[]`.

Each record includes `id` (database primary key), `competition_id`, `match_number` (competition-local visible number), `round_number` (organizational League round), `round_type` (`regular_round` in live League captures), `bracket_side` (null for League), `status`, player IDs/summaries, score/winner/loser/result fields, schedule/timezone, venue/table and generic progression/source references. No separate League fixture endpoint is called.

The component groups the current API page by `round_number` and sorts those groups numerically. API list order is documented as round, match number, database ID. A very large round can cross pagination boundaries; component only groups records on the current page. There is no public Schedule tab or fixture search/status filter on this route.

## Match result states

| `result_type` / fields | Meaning | UI |
|---|---|---|
| `none`, no winner | No result | No score; players and actual status visible. Raw 0–0 API placeholders are not shown. |
| `recorded_units`, non-null score values | Scored played match | Shows both returned values and winner emphasis when winner_id matches participant ID. |
| `winner_only`, winner_id set | Administrative winner, no recorded units | Hides raw score values and shows Winner plus “score unavailable” note. No fabricated 0–0. |
| Missing player object / null player ID | TBD slot | Initial placeholder `—`/Player to be confirmed; no made-up name/avatar. |
| `status` | Persisted fixture state | Localized supported labels ready, in_progress, waiting_for_players, completed, cancelled; unknown status falls back to raw value. Postman GET body verifies ready and completed for League. It does not enumerate the entire status enum for League. |

In Round Robin, generic `winner_next_match_number`, `loser_next_match_number`, `player_1_source_match_id`, `player_2_source_match_id` are not displayed and are null in live League captures. There is no advancement graph or terminal final.

## Schedule is independent of status

The component renders `scheduled_at` if non-null, formatted using row `timezone` when supplied; null becomes Date TBC. Venue line is omitted if both venue name and table are absent; otherwise optional city/table are appended. A completed match can have no schedule date. League 15 is verified as 6/6 completed and 6/6 unscheduled; League 11 fixtures are ready and unscheduled. The current captured examples therefore do **not** provide a real scheduled League date, multi-venue schedule, or timezone conversion example. Do not invent timestamps or imply all matches are scheduled.

Postman supports a positive `round_number` filter but current client does not expose it. The page exposes Previous/Next only if `total_pages>1`; no fixture status filter or timezone selector.

## Coverage states

- Empty paginator: no fixtures generated; empty message.
- Generated but no results: ready, result_type none, zero placeholders, null winner; League 11 real capture shows this.
- Several organizational rounds: `round_number` grouping; League 15 has 3 rounds and 6 fixtures.
- In progress: the status label is supported by current renderer, but no League in-progress row was in supplied verified fixture captures; contract example status is ready. **UNVERIFIED as a real public League fixture state.**
- Completed with score: League 15 recorded_units example rows.
- Completed winner-only: League 15 winner_only examples; no invented unit score.
- Unscheduled: fully verified above.
- Scheduled, multiple times/venues, missing players, null round, cancellation: data shape is partly consumable, but not present in real League captures. The public Postman fixture example includes null schedule and venue. Do not design a date or status as live evidence.
- Pagination/filter empty: generic response paginator and round filter supported. UI has page controls; no filters. A filtered zero-row response would show empty state, but current UI sends no `round_number` filter.

**VERIFIED LIVE DATA** examples: [League 11 first fixture page](api-examples/verified-live/league-11-ready-fixtures.json), [League 15 completed fixtures](api-examples/verified-live/league-15-matches.json). League 11 file retains total=780 and per_page=50 while showing representative returned rows.
