# Sanitized live API examples

**Captured:** 2026-10-17 from the running API with successful HTTP 200 GET responses. These are representative response excerpts, not Postman fixtures. They preserve response envelope, nested pagination, current field names, and actual values. For match and roster endpoints, `total`/`count`/page metadata describe the full live response while the nested `data` array is intentionally reduced to representative records.

No auth token or cookies are included. Public competition details contain contact fields in the source response; those fields were excluded. No registration/payment rows were copied into these files.

## Files

- [tournament-list.json](tournament-list.json), [league-list.json](league-list.json): live list endpoint shape and current records.
- [tournament-14-detail.json](tournament-14-detail.json): completed double-elimination metadata, venue and exact lifecycle fields. Contact email omitted.
- [tournament-14-matches.json](tournament-14-matches.json): one recorded-unit match, one winner-only match with zero-valued score fields and `has_recorded_score: false`, and the terminal Losers Final record. The API source has 13 total rows: 7 `winners`, 6 `losers`; all completed; 4 scheduled; 9 unscheduled.
- [tournament-13-matches.json](tournament-13-matches.json): one completed match and two `waiting_for_players` matches with `player_2: null`. Current total is 8 (6 completed, 2 waiting).
- [tournament-14-players.json](tournament-14-players.json): approved roster pagination; total 8 and two example rows.
- [league-15-detail.json](league-15-detail.json): completed four-player Round Robin detail and primary venue, with private contact field omitted.
- [league-15-matches.json](league-15-matches.json): recorded-unit and winner-only completed matches; 6 total, all with `scheduled_at: null`.
- [league-15-standings.json](league-15-standings.json): all 4 standings rows, including three tied at 4 points and incomplete unit statistics.
- [league-11-fixtures.json](league-11-fixtures.json): first API page of 50 from 780 generated fixtures; three representative unscheduled `ready` matches. The frontend organizer table pages 25 at a time.
- [league-11-standings.json](league-11-standings.json): zero-play state; 40 total standings rows, first two shown.

## Live counts from the full payloads

| Competition | Players | Matches | Status/result composition |
|---|---:|---:|---|
| 14 | 8 approved | 13 | 13 completed; 2 `recorded_units`, 11 `winner_only`; 4 scheduled / 9 unscheduled. Terminal winner IDs: 10 in Winners, 9 in Losers. |
| 13 | 8 approved | 8 | 6 completed, 2 waiting for players; 1 `recorded_units`, 5 `winner_only`, 2 `none`. |
| 15 | 4 approved | 6 | 6 completed; 2 `recorded_units`, 4 `winner_only`; 3 rounds. Three players have 4 points at positions 1–3. |
| 11 | 40 approved | 780 | `ready`, `result_type: none`, unscheduled; 39 rounds with 20 matches each. Standings: 40 players, 0 played, 0 points. |

League 11 match GET used `per_page=50&page=1`, returning `total: 780`, `count: 50`, and `total_pages: 16`. The fixture array is not expanded to all 780 rows here.

## Organizer endpoint evidence

The repository's Postman collection documents authenticated organizer endpoints for dashboard, competition lists/details, registrations, fixtures, match schedule, winner selection, and scoring. A direct dashboard GET without an authenticated header returned HTTP 500, so no successful organizer response body is claimed in this package. The current signed-in browser rendered organizer data, but the available browser interface did not expose an exportable authenticated response body. See exact UI/API mapping and limits in [screens.md](../screens.md).

