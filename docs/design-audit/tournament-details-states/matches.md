# Matches tab

Matches groups fetched rows by bracket side, then round, and displays a summary above the groups. It is read-only; selecting a row opens a public match dialog through the match query parameter.

## Endpoint and pagination

GET /api/competitions/{id}/matches?round_number={optional}&per_page=50&page={n}

Contract: optional round_number positive integer; per_page 1–50, default 20; page >=1, default 1. Response:

~~~json
{
  "total": 13,
  "count": 2,
  "per_page": 50,
  "current_page": 1,
  "total_pages": 1,
  "last_page": 1,
  "data": []
}
~~~

The empty data above is the envelope shape only. Real rows are in the scenario files. Frontend requests every page with 50 rows and no round filter; it discards paginator and has no match pagination controls.

## Match row fields

Fields documented/consumed: id, competition_id, match_number, round_number, round_type, bracket_side, status, player_1_id, player_1, player_2_id, player_2, player_1_score, player_2_score, winner_id, loser_id, result_type, has_recorded_score, scheduled_at, timezone, venue, table_number, winner_next_match_number, loser_next_match_number, player_1_source_match_id, player_1_source_result, player_2_source_match_id, player_2_source_result.

Players include id, name/full_name, image, city, country (id/name/iso2/flag_emoji), international_rank and cue_rank where supplied. Public match venue examples include id/name/city; table_number is separate. Missing player/venue/table are nullable, not zero-valued entities.

## State matrix

| Match state | Example fields | Display behavior / cautions |
|---|---|---|
| No matches | paginator total=0, data=[] | Empty notice says public match details have not been published. Summary count 0. |
| Waiting for players | status=waiting_for_players; player_2=null; winner_id=null | Null player becomes Player to be determined. Row may have feeder references. |
| Ready | status=ready, both players, winner_id=null | Players, round/side, status and schedule/venue appear. No winner. |
| In progress | status=in_progress, winner_id=null | Status visible; public matches endpoint has no live scoring history. |
| Completed, recorded units | result_type=recorded_units, has_recorded_score=true, scores available | Score shown only when resultType and both raw scores are non-null. |
| Completed, winner only | result_type=winner_only, winner_id/loser_id set; score columns may persist as 0/0 | Winner Recorded plus winner name in compact result; no numerical score. |
| Unresolved/incomplete | missing players, winner or scores null | Keep available values; do not infer 0–0, winner, BYE or score. |
| BYE | is_player_2_bye may be returned by match generation | Bracket helper recognizes it; Matches row currently uses Player TBD for null player 2 and has no dedicated BYE treatment. Public field confirmation is missing. |
| Scheduled | scheduled_at is a valid timestamp | Date/time shown using competition timezone; venue/table only when present. |
| Unscheduled | scheduled_at=null or invalid | Not scheduled; independent of status/result. A completed match may be unscheduled. |

Postman documents result_type semantics:

- none: no completed result.
- recorded_units: completed live-scored units; scores are meaningful recorded totals.
- winner_only: administrative winner without completed unit records. API may retain 0-valued score columns but has_recorded_score=false; do not display those as a played score.

No standalone public walkover result type/status is documented. Keep an administrative winner as winner_only unless the API returns a dedicated future field.

The public dialog displays status, round, bracket side, date, venue, table, winner and the result component. Rows and dialog use match number for display; database id is used for links and identity.

## Grouping and filters

- Rows sort by round_number, then match_number.
- Side sections sort winners, losers, then other.
- A round group key combines side, round_number and round_type.
- Matches has no status or round filter.
- round_number API query is supported but not used by the page.
- scheduled_at and status are independent dimensions.

## Contract examples

- VERIFIED LIVE DATA: api-examples/verified-live/tournament-14-matches.json includes a recorded-score row, winner-only row with persisted 0–0, and terminal Losers Final. Paginator total=13 but only three representative rows retained.
- VERIFIED LIVE DATA: api-examples/verified-live/tournament-13-matches.json in the existing audit package includes waiting_for_players rows, if real future player slots are useful.
- SYNTHETIC SCENARIO — BASED ON VERIFIED API CONTRACT: api-examples/contract-scenarios/match-states.json covers empty/ready/in-progress/completed result types.

## Status values: evidence limits

Directly present in saved public captures or Postman examples: ready, waiting_for_players, in_progress, completed. Frontend also has labels/logic for scheduled, and the bracket builder derives bye from is_player_2_bye. Postman does not establish scheduled or cancelled as public match status values. Do not invent a cancelled-match UI without backend confirmation.
