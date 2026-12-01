# Bracket tab

## Data source and graph model

There is no separate public bracket endpoint. The page fetches all Competition match pages, then builds the visual bracket from persisted match rows. TournamentBracket.vue renders the graph.

| API field | Graph meaning |
|---|---|
| id | Database match ID; used to resolve source-match references. |
| match_number | Competition-relative match number; winner/loser destinations point to this number. |
| round_number | Round ordering/fallback stage number. |
| round_type | Round category. Observed values include quarter_final and final. UI localizes quarter_final, semi_final, final, regular_round and round_of_16/32/64/128; unknown strings display with underscores converted to spaces. |
| bracket_side | winners / losers for Double Elimination; may be null in formats without two sides. Null/unknown becomes unassigned in the bracket builder. |
| winner_next_match_number / loser_next_match_number | Destination match numbers for the source winner/loser. Null means no configured onward destination. |
| player_1_source_match_id / player_2_source_match_id | Source database match IDs for target player slots. |
| player_1_source_result / player_2_source_result | Source result labels winner or loser. |
| player_1, player_2, player_1_id, player_2_id | Resolved player slots; future slots may be null. |
| winner_id, loser_id | Persisted completed result identities. Winner styling is matched by ID, not row position. |
| is_player_2_bye | Frontend bracket builder can synthesize a BYE slot/status when true. Its public GET schema/value behavior is not included in the Postman example; treat visual BYE representation as implementation-supported but public-response details as unverified. |

Critical distinction: id and player_N_source_match_id are database IDs; match_number and destination numbers are tournament match numbers. Never connect edges by comparing a destination number with a database ID.

## Supported bracket states

| State | API representation | Current rendering |
|---|---|---|
| No generated matches | Matches paginator total=0 and data=[]; detail.bracket normally absent | Bracket tab shows public bracket unavailable. |
| Generated, unresolved | Rows exist; status may be waiting_for_players; player slot object null; source references identify future feeder | Bracket displays placeholder/TBD slots when graph has source links. |
| Ready | status=ready, both players assigned, winner_id=null | Match card has players and no winner marker. |
| In progress | status=in_progress, winner_id=null | Status label; public bracket does not expose live unit scores. |
| Completed scored | status=completed, result_type=recorded_units; actual scores and winner_id | Winner highlighted and score displayed only when both scores exist. |
| Completed administrative | status=completed, result_type=winner_only; winner_id/loser_id; persisted scores may be zero | Winner highlighted; no score shown. Do not show 0–0 as a played result. |
| BYE | is_player_2_bye true, where format supports it; one player | Builder creates a BYE slot and marks assigned player winner; public API behavior remains unverified. |
| Terminal match | winner_next_match_number=null; for DE, bracket_side and round_type distinguish sides | Can yield separate Winners or Losers winner when completed. No Grand Final or reset. |

The backend/Postman contract supports administrative winner selection for a sole-player BYE where the format permits it, but the public match payload example does not show the BYE marker. No separate public walkover result_type or walkover status is documented; do not label winner_only as a walkover.

## Single Elimination

Use format=single_elimination with persisted match graph. The current graph builder groups only a winners side when configured single; rows without a recognized side normalize to unassigned. If the API returns null bracket_side for Single Elimination, the current renderer may omit them from its winners group. Confirm the actual backend payload before relying on null-side assumptions.

Representative eight-player topology below is synthetic. Full body: api-examples/contract-scenarios/single-elimination-bracket.json.

~~~text
M1 winner → M5; M2 winner → M5
M3 winner → M6; M4 winner → M6
M5 winner → M7; M6 winner → M7
M7 is terminal. There is no loser advancement in Single Elimination.
~~~

## Double Elimination: separate terminal paths

The saved Competition 14 evidence has 13 matches: 7 Winners side, 6 Losers side. Backend-documented routes:

~~~text
Winners M1 loser → Losers M8; Winners M2 loser → Losers M8
Winners M3 loser → Losers M9; Winners M4 loser → Losers M9
Winners M5 loser → Losers M10; Losers M8 winner → Losers M10
Winners M6 loser → Losers M11; Losers M9 winner → Losers M11
Losers M10 and M11 winners → Losers M12
Winners M7 loser + Losers M12 winner → Losers M13
Winners M7 winner is terminal Winners Bracket winner.
Losers M13 winner is terminal Losers Bracket winner.
~~~

There is **NO Grand Final, NO Grand Final Reset, and NO match between the Winners Bracket winner and Losers Bracket winner**. The two terminal-winner facts coexist and stay separate.

Use the verified Competition 14 capture for real terminal match data and double-elimination-8-player.json for a complete synthetic graph. Competition 14's saved matches file is a documented excerpt (3 records with paginator total 13), not the full actual bracket response.

## Data/model coverage cautions

- Completed competition and terminal match are distinct. A terminal row may be unresolved; do not show a winner without winner_id matching a player.
- The page's terminal-winner helper selects the latest completed row per side with winner_next_match_number=null. It does not fabricate a cross-bracket champion.
- A record without bracket_side becomes other in Matches grouping and unassigned in the bracket graph.
- If source reference and declared destination disagree, the graph helper records an internal warning; public UI has no warning panel.
- Player names can be TBD while a match row already exists. Keep match number and round visible.
- Schedule and score fields may be null on terminal or future matches.
