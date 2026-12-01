# Schedule tab

## Data source

Schedule derives from the same paginated GET /api/competitions/{id}/matches response used by Matches. There is no separate public schedule endpoint. scheduled_at may be null; timezone may be present at match and Competition level. Current formatter uses the Competition timezone prop, falling back to UTC; it does not prefer each match timezone.

## Schedule behavior

| State/data | Current behavior |
|---|---|
| No matches | Empty no-matches status and zero summary counts. |
| Matches exist, no scheduled_at | Grouped under Not scheduled; date/time shown as em dash. |
| One/multiple dates | Sorted by scheduled timestamp then match_number; grouped by formatted date in competition timezone. Multiple matches on a date share one day group. |
| Venue/table present | Venue and table appear. |
| Venue/table missing | Venue line omitted if both absent; no missing value is fabricated. |
| Completed and scheduled | Completed filter includes it; it remains grouped by scheduled date. |
| Completed and unscheduled | Completed filter includes it, but it is in the Not scheduled date group. |
| Ready/scheduled/waiting_for_players with date | Included by Upcoming filter. |
| In progress with date | Not included by Upcoming helper (ready, scheduled, waiting_for_players only); not Completed either. It appears under All only. |
| Status filter | All / Upcoming / Completed / Not Scheduled. Not Scheduled means invalid/null scheduled_at, regardless of status. |
| Round filter | Local filter built from bracket side + round number + round type; round options come from loaded groups. |
| No filter results | Empty “No matches match these filters” state. |
| Timezone invalid/missing | Formatter falls back to UTC; rendered timezone label uses Competition timezone or UTC. |
| Pagination/dense season | All match pages loaded; no schedule pagination or API filter. Dense data can create many date groups. |

Schedule rows include winner/score/status from the common match resource. Compact result obeys the same result_type guard as Matches, including hiding administrative 0–0 fields for winner_only. Status and scheduled_at are independent. Never invent a timestamp for unscheduled rows or turn a date into process_status.

## Filters and API limits

The only server-side match filter documented is round_number. Schedule status/round/date grouping is client-side. The page has no date range filter, venue filter, pagination control, or explicit cancelled filter. Backend contract does not establish cancelled as a public match status.

## Example provenance

- VERIFIED LIVE DATA: api-examples/verified-live/tournament-14-matches.json has scheduled and unscheduled completed matches; saved excerpt includes an unscheduled terminal match.
- SYNTHETIC SCENARIO — BASED ON VERIFIED API CONTRACT: api-examples/contract-scenarios/schedule-states.json.
