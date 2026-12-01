# Standings tab — API and state reference

## Contract and mapping

`GET /api/competitions/{competitionId}/standings?page=1&per_page=20` (League-only). Postman allows `per_page=1..50` (default 20), `page>=1` (default 1). Response is `{ envelope, data: { competition, standings: paginator } }`. The standings paginator is **nested at `data.standings`**, unlike matches/players at `data`.

Raw row fields: `position`, `player_id`, `player`, `played`, `won`, `lost`, `points`, `units_won`, `units_lost`, `unit_difference`, `scored_matches`, `unscored_completed_matches`, `unit_statistics_complete`.

Normalizer fields: `id/playerId`, `rank`, `name`, `image`, `played`, `wins`, `losses`, `points`, `unitsWon`, `unitsLost`, `unitDifference`, `scoredMatches`, `unscoredCompletedMatches`, `unitStatisticsComplete`. `LeagueStandings.vue` shows position, player/avatar, played, won, lost, points, unit difference and incomplete-match note. Draws, unit won/lost counts, scored match count are not directly shown.

**Use backend order and `position` as-is.** Postman says ranking order is points descending, unit difference descending, units won descending, then Player ID ascending. Vue production path does not sort standings. Do not recompute order or points in design prototypes.

## Result semantics

Standings summarize completed `regular_round` matches. `winner_only` completed matches contribute match outcome/points but not invented unit scores. When `unscored_completed_matches>0` or `unit_statistics_complete=false`, unit difference remains partial and the component displays an incomplete-statistics note. A numeric `0` is a real value; `null` maps to an em dash.

## Visual/data states

| State | Response shape | Current view |
|---|---|---|
| Loading | resource.loading=true | Loading official standings message. |
| Endpoint error | resource.error set | Error with Retry button. Failure is tab-local. |
| No approved rows | paginator total 0, data [] | “Standings have not been published yet.” |
| All players, no matches played | positions supplied, played/won/lost/points all 0 | Table shows real backend positions/statistics. League 11 is live evidence of 40-row zero-play table; raw file keeps two representative rows and original total. |
| Scored result rows | `recorded_units`, unit statistics complete | Actual difference displays; score itself is not a standings column. |
| Admin winner-only results | rows with `unscored_completed_matches>0`, `unit_statistics_complete=false` | Difference remains backend value; incomplete note shown. League 15 real response has four rows, each 2 winner-only completed matches and one scored match. |
| Tie | same points at adjacent backend positions | Preserve the supplied position order. League 15 has three players on 4 points ordered by supplied units/difference. |
| Pagination | `total_pages>1` | Previous/next controls; request page value and per-page 20. |
| Long names/no image | player name and image null | Initial avatar; table may scroll horizontally at <680px minimum width. |

## Safe synthetic examples

- `api-examples/contract-scenarios/standings-empty.json`: no approved players/standing rows.
- `api-examples/contract-scenarios/standings-paginated-incomplete.json`: page 1 of 3, backend positions and partial unit stats. Contract-based only.
- **VERIFIED LIVE DATA**: `league-11-zero-play-standings.json` and `league-15-standings.json`.

## Unavailable fields/states

The response fields do not include a draw count or a textual explanation of tie-break steps; the public table omits `draw` entirely. Player club, pending registrations and payment are not part of the public standings row. Do not add these to the design based on Organizer screens. A completed League with no final row or delayed results can only be represented by the actual response state; there is no separate `finalized` flag documented for standings.
