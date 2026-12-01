# Screen-by-screen audit

The API examples linked below are sanitized, real HTTP 200 response excerpts collected 2026-10-17. Current UI observations are from the running browser at the same workspace. Public data is distinguishable from organizer-only data and from fixture-driven UI summaries.

## 1. Player-facing tournament listing

**Route:** `/tournaments` (alias `/tournaments.html`)  
**Purpose:** Discover and filter public tournaments.  
**Vue Components:** [TournamentsView.vue](../../src/views/TournamentsView.vue), `TournamentFilterPanel.vue`, `TournamentListItem.vue`, `CommunityStatsStrip.vue`, shared header/footer/mobile nav.  
**API Endpoint(s):** `GET /api/competitions?type=tournament&per_page=12&page=1`. The service maps API records in `tournaments.service.js`; list filters and sorting are mostly view-side.  
**Actual API Response Example:** [Public tournament list](api-examples/tournament-list.json).  
**Fields currently displayed:** Name, publication/process badge, organizer, date range, city/country, max players, registration deadline, format/game, fee/prize, description. Observed listing returned 3 current tournament cards.  
**Fields available but unused:** API records also carry `visibility`, tags, rank/division/ruleset and other format/schedule details; the list card uses only a subset. Community-stat figures in the hero have no competition-list API source and are not derived from the current list payload.  
**Current visual/layout problems:** Large image-led cards and a wide filter panel dominate the first viewport. On desktop, only the top part of the card bodies is initially visible. The hero's static community numbers can be read as current product metrics even though they are not supplied by this endpoint.  
**Existing user actions:** Search, start date, timeframe, sort, country/game filters, reset, card navigation, share.  
**Read-only or Editable:** Read-only discovery. Joining is a separate authenticated route.  
**Related screenshot:** `tournaments-list-desktop-dark` (browser observed; see [capture notes](screenshots/README.md)).  
**Special cases:** Completed and in-progress process statuses both appear in the listing. `process_status` is separate from publication `status`.  
**Recommendations for Designer attention:** Preserve the distinction between publication and competition lifecycle status. Make the participant count and its meaning explicit; public API list records here did not provide a usable current player count.

### API-to-UI mapping

| API field | Current UI location | Displayed? | Issue / observation |
|---|---|---:|---|
| `name`, `description`, `cover` | Tournament card | Yes | Long descriptions are truncated. |
| `process_status` | Card status badge | Yes | Correct lifecycle source. |
| `status` | Not clearly differentiated on public card | Partial | API `published` must not be confused with `completed` or `in_progress`. |
| `max_players` | Player summary | Yes | Shown as capacity, not current approved count. |
| `players_count` / `joined_players` | Card player count | If present | Current list response omits it for audited records; detail tabs fetch approved players separately. |
| `registration_deadline` | Deadline line | Yes | Relative countdown is date-derived. |
| `format`, `game_type`, `discipline`, `race_to` | Format row | Yes | Several facts run together in compact card text. |
| `entry_fee`, `prize_pool`, `currency` | Format row | Yes | Zero amounts remain visible. |
| `is_featured`, `tags`, `ruleset`, `timezone` | No distinct location | No | Available in relevant records; not part of current card hierarchy. |
| community metrics | Hero strip | Yes | Not from the competition-list response. |

## 2. Player-facing tournament details — overview

**Route:** `/tournaments/:id`; audited `/tournaments/14` and `/tournaments/13`. Legacy `/tournament-details` and `/tournament-details.html` also resolve to the same view.  
**Purpose:** Show the event summary, result state, rules, venue, schedule metadata, and join/status actions.  
**Vue Components:** [TournamentDetailsView.vue](../../src/views/TournamentDetailsView.vue), `TournamentPublicTab.vue` for non-overview tabs, `CompetitionProcessStatus.vue`, `CompetitionShareLink.vue`, `CroppedImage.vue`.  
**API Endpoint(s):** `GET /api/competitions/{id}`, plus paginated `GET /api/competitions/{id}/matches?per_page=50&page=N` and `/players?per_page=50&page=N`.  
**Actual API Response Example:** [Tournament 14 detail](api-examples/tournament-14-detail.json), [match examples](api-examples/tournament-14-matches.json), [player examples](api-examples/tournament-14-players.json).  
**Fields currently displayed:** Completed badge, title/description, date/location/capacity/organizer, game/discipline/format, fee/prize, participant and completed-match counts, separate terminal winners, about/format/rules, venue/table count, schedule and registration dates, timezone, contact/support. Browser showed 8 participants and 13 completed matches for 14.  
**Fields available but unused:** Backend also supplies `visibility`, approval and registration type, player requirements, `refund_policy`, `prize_notes`, documents, social links, check-in and last-match/checkout times; some are shown while others are not surfaced in the overview.  
**Current visual/layout problems:** Detail header plus tab bar takes substantial vertical space. Overview uses a broad results panel alongside a separate lifecycle action card; long data-rich details continue below the fold. Contact email is visible publicly because the API record contains it.  
**Existing user actions:** Navigate tabs, view bracket/results/schedule, share. Join is presented only if current lifecycle/eligibility allows.  
**Read-only or Editable:** Public overview is informational. Registration is a separate authenticated action and is disabled/closed for completed records.  
**Related screenshot:** `tournament-14-overview-dark` (browser observed; see capture notes).  
**Special cases:** Tournament 14 is completed with two independent terminal winners; bracket and overview must not invent a grand final or reset. Tournament 13 is in progress, has 2 waiting-for-players matches, and is suitable for unfinished-result states.  
**Recommendations for Designer attention:** Keep the two bracket winners distinct and attributable to their sides. Keep status and registration availability separate; do not infer a single champion from the double-elimination graph.

### API-to-UI mapping

| API field | Current UI location | Displayed? | Issue / observation |
|---|---|---:|---|
| `process_status` | Lifecycle badge and overview result state | Yes | Lifecycle is distinct from `status: published`. |
| `players_count` / approved player page total | Participants | Yes | Detail service fetches all player pages and uses roster length. |
| `max_players` | Hero and quick info | Yes | Correct capacity field. |
| `matches` length/status | Completed-match summary | Yes | Counts completed matches. |
| `winner_id`, `bracket_side`, progression fields | Winners/Losers terminal winner cards | Yes | The view derives terminal winners from the match graph. |
| `result_type`, scores, `has_recorded_score` | Results | Partial | Winner-only results can appear as “Result recorded”; score availability needs clear differentiation. |
| `approval_required`, `registration_type`, deadline | Join/registration state | Partial | Do not collapse into publication status. |
| `player_requirements`, `refund_policy`, `documents`, `social_links` | No clear overview section | No/partial | Backend data exists but some is not surfaced. |

## 3. Player-facing tournament bracket

**Route:** `/tournaments/:id?tab=bracket`  
**Purpose:** Present the public double-elimination match graph.  
**Vue Components:** `TournamentDetailsView.vue` → `TournamentPublicTab.vue` → [TournamentBracket.vue](../../src/components/tournaments/TournamentBracket.vue); graph normalization in `src/utils/apiDoubleEliminationBracket.js`.  
**API Endpoint(s):** Same detail, matches, and player endpoints as tournament overview.  
**Actual API Response Example:** [Tournament 14 matches](api-examples/tournament-14-matches.json); [Tournament 13 incomplete matches](api-examples/tournament-13-matches.json).  
**Fields currently displayed:** Separate Winners and Losers branches, rounds, players, available scores or a winner-recorded label, zoom/fit/fullscreen/reset controls. Browser inspection showed 7 winners-side and 6 losers-side nodes for Tournament 14.  
**Fields available but unused:** API includes match IDs, round numbers/types, bracket side, winner/loser IDs, next-match numbers and source-match/result links. Not all linkage fields are directly visible; the UI uses them to calculate advancement.  
**Current visual/layout problems:** Large pan/zoom canvas extends beyond the first viewport; labels and match cards are dense at the initial 51% zoom.  
**Existing user actions:** Zoom, fit, pan/scroll, fullscreen toggle, reset.  
**Read-only or Editable:** Public read-only.  
**Related screenshot:** `tournament-14-bracket-dark` (browser observed; capture notes).  
**Special cases:** Tournament 14 has two terminal nodes, Winners Final match 7 and Losers final match 13, with no Grand Final/Reset. Tournament 13 has waiting player slots and must not display a fabricated opponent or score.  
**Recommendations for Designer attention:** Preserve match identity vs `match_number` semantics and progression links. The terminal winners are parallel outcomes, not participants in an additional final.

## 4. Player-facing tournament matches

**Route:** `/tournaments/:id?tab=matches`  
**Purpose:** List tournament matchups, status, scores, and winners.  
**Vue Components:** `TournamentDetailsView.vue` → `TournamentPublicTab.vue`.  
**API Endpoint(s):** Public paginated matches; service currently fetches every page at `per_page=50` for detail.  
**Actual API Response Example:** [Tournament 14 matches](api-examples/tournament-14-matches.json); [Tournament 13 matches](api-examples/tournament-13-matches.json).  
**Fields currently displayed:** Match number, bracket side, round name, status, two players, score when available, winner.  
**Fields available but unused:** Round number, result type, recorded-score boolean, venue/table/timezone, advancement/source links, loser ID.  
**Current visual/layout problems:** All 13 matches display as one long list. In the browser, winner-only records were labeled “Result recorded,” which can be mistaken for a numeric score.  
**Existing user actions:** Read match history and switch tabs; no public match mutation action.  
**Read-only or Editable:** Read-only.  
**Related screenshot:** `tournament-14-matches-dark` (browser observed; capture notes).  
**Special cases:** 14 has 2 `recorded_units` and 11 `winner_only`. Tournament 13 has 6 completed plus 2 `waiting_for_players`, where player 2 is null.  
**Recommendations for Designer attention:** Give recorded-unit, winner-only, and not-yet-resolved outcomes different visual treatments. Don't render zero values as scores for a winner-only result.

## 5. Player-facing tournament players

**Route:** `/tournaments/:id?tab=players`  
**Purpose:** Show approved participants and profile links.  
**Vue Components:** `TournamentDetailsView.vue` → `TournamentPublicTab.vue`.  
**API Endpoint(s):** `GET /api/competitions/{id}/players`, paginated; service currently fetches all pages.  
**Actual API Response Example:** [Tournament 14 players](api-examples/tournament-14-players.json).  
**Fields currently displayed:** Name, city, country/flag, profile link.  
**Fields available but unused:** `image`, `international_rank`, `cue_rank`.  
**Current visual/layout problems:** Current compact roster cards do not use the available rank fields; roster size is small in 14 but the data shape is paginated.  
**Existing user actions:** Open player profile; roster is not editable.  
**Read-only or Editable:** Read-only approved roster.  
**Related screenshot:** `tournament-14-players-dark` (browser observed; capture notes).  
**Special cases:** Public roster returns approved players, not pending registrations.  
**Recommendations for Designer attention:** Make roster status explicit and plan for larger paginated rosters; retain rank fields as optional rather than required content.

## 6. Player-facing tournament schedule

**Route:** `/tournaments/:id?tab=schedule`  
**Purpose:** Show scheduled and unscheduled event matches with venue/table and result.  
**Vue Components:** `TournamentDetailsView.vue` → `TournamentPublicTab.vue`.  
**API Endpoint(s):** Same paginated public match endpoint as Matches.  
**Actual API Response Example:** [Tournament 14 matches](api-examples/tournament-14-matches.json).  
**Fields currently displayed:** Date/time or “Not scheduled,” matchup, round/side, status, venue, table, score/winner.  
**Fields available but unused:** `timezone`, `result_type`, recorded-score boolean, source/progression fields.  
**Current visual/layout problems:** One schedule page contains all 13 rows; nine unscheduled records have a “Not scheduled” marker and no time/venue. Winner-only results again use a generic “Result recorded” label.  
**Existing user actions:** Read-only. Organizer scheduling lives in separate management screens.  
**Read-only or Editable:** Read-only.  
**Related screenshot:** `tournament-14-schedule-dark` (browser observed; capture notes).  
**Special cases:** Current 14 response has 4 scheduled and 9 unscheduled matches; completed state does not imply every match has a schedule.  
**Recommendations for Designer attention:** Keep schedule availability visible without implying the public can schedule. Surface timezone when showing clock times.

## 7. Player-facing league listing

**Route:** `/leagues`  
**Purpose:** Discover, filter, sort, and page through public leagues.  
**Vue Components:** [LeaguesView.vue](../../src/views/LeaguesView.vue), [LeagueCard.vue](../../src/components/leagues/LeagueCard.vue), shared header/footer/mobile nav.  
**API Endpoint(s):** `GET /api/competitions?type=league&per_page=12&page=N`.  
**Actual API Response Example:** [Public league list](api-examples/league-list.json).  
**Fields currently displayed:** Name, lifecycle badge, organizer, dates, city/country, max player count, deadline, format, fee/prize, description, search/filter criteria, page size.  
**Fields available but unused:** Approved-player count is not present in this list response for League 15/11; detail players endpoint supplies it. Other possible hidden list fields include tags, ruleset, timezone and registration configuration.  
**Current visual/layout problems:** Card count displays `—` for both target leagues even though their public roster endpoints contain 4 and 40 approved players. The current list response lacks that count, so this is a real list/API utilization gap. Hero and filters consume substantial vertical space. In the Arabic view, game type/discipline values and source descriptions remain English.  
**Existing user actions:** Search, season/country/game/status/sort filters, pagination/page size, open league, share.  
**Read-only or Editable:** Read-only discovery; joining is a separate authenticated route.  
**Related screenshot:** `leagues-list-desktop-dark`, plus light and Arabic inspection (capture notes).  
**Special cases:** 2 leagues present in the current list: League 15 completed and League 11 in progress.  
**Recommendations for Designer attention:** Distinguish capacity from approved/registered count, and do not show an empty count as if the league has zero players. Check Arabic RTL with English names/format terms mixed in.

## 8. Player-facing league details — overview

**Route:** `/leagues/:leagueId?tab=overview`  
**Purpose:** Present league summary, schedule/configuration, venue, rules, fees, registration conditions, and links to results.  
**Vue Components:** [LeagueDetailsView.vue](../../src/views/LeagueDetailsView.vue), `LeagueHero.vue`, `LeagueTabs.vue`, `LeagueOverview.vue`.  
**API Endpoint(s):** `GET /api/competitions/{id}`. Public league detail metadata includes venues, schedule, rules, points, payment/registration terms.  
**Actual API Response Example:** [League 15 detail](api-examples/league-15-detail.json).  
**Fields currently displayed:** Lifecycle, date/location/organizer, capacity/player count, format, rounds, game/disciplines, points system, venues, match days/times/frequency, fees/prize, approval and registration dates, rules/notes.  
**Fields available but unused:** Contact/social/docs, some venue coordinates, player requirements, timezone-linked date semantics, selected league metadata are not all prominent.  
**Current visual/layout problems:** Long overview has multiple information cards and continues well below the fold. Hero can show no player count until the public players request finishes. Some different rule/notes strings overlap in topic. League 15's live response says `currency: "EGP"`, while public and organizer league pages rendered `£0`; this is a confirmed currency display mismatch.  
**Existing user actions:** Navigate Overview/Standings/Matches/Players; view map; share; join if eligible through separate join flow.  
**Read-only or Editable:** Public read-only except eligible player registration.  
**Related screenshot:** `league-15-overview-dark` (capture notes).  
**Special cases:** League 15 completed with 4 players, 3 rounds, 6 fixtures. League 11 has 40 players and 39 rounds.  
**Recommendations for Designer attention:** Preserve lifecycle vs registration state, disclose timezone and points/race format, and keep the match-generating/closed-registration state distinguishable from a generic “closed” league.

## 9. Player-facing league standings

**Route:** `/leagues/:leagueId?tab=standings`  
**Purpose:** Show backend-ranked player standings, including zero-play and completed-result states.  
**Vue Components:** `LeagueDetailsView.vue` → `LeagueStandings.vue`; shared normalization in `leagueDetails.service.js`.  
**API Endpoint(s):** `GET /api/competitions/{id}/standings?page=N&per_page=20` (view service default); results are nested under `data.standings.data`.  
**Actual API Response Example:** [League 15 standings](api-examples/league-15-standings.json), [League 11 zero-play standings](api-examples/league-11-standings.json).  
**Fields currently displayed:** Position, player, played, won, lost, points, unit difference, plus note when completed matches lack unit scores.  
**Fields available but unused:** `drawn`, `units_won`, `units_lost`, `scored_matches`, `unscored_completed_matches`, `unit_statistics_complete`, player city/country/rank.  
**Current visual/layout problems:** Public table omits the draw column and most unit statistics. League 15 has 3 players tied on 4 points; backend `position` supplies order, but the tie-breaker is not explained in the table. League 11 has 40 equal zero-point rows, a notably dense table state.  
**Existing user actions:** Read standings; page/retry when supported by the resource component.  
**Read-only or Editable:** Read-only.  
**Related screenshot:** `league-15-standings-dark` and `league-11-standings-zero-state` (browser/API state; capture notes).  
**Special cases:** League 11 is zero-play with `unit_statistics_complete: true`; League 15 uses winner-only results so unit statistics are incomplete.  
**Recommendations for Designer attention:** Preserve backend order and distinguish a tied points value from the explicit backend position. Explain missing unit statistics without implying a 0–0 score.

## 10. Player-facing league matches

**Route:** `/leagues/:leagueId?tab=matches`  
**Purpose:** Group round-robin fixtures by organizational round and show results.  
**Vue Components:** `LeagueDetailsView.vue` → `LeagueMatches.vue`; match/player normalization in `leagueDetails.service.js`.  
**API Endpoint(s):** `GET /api/competitions/{id}/matches?page=N&per_page=20`.  
**Actual API Response Example:** [League 15 matches](api-examples/league-15-matches.json), [League 11 fixtures](api-examples/league-11-fixtures.json).  
**Fields currently displayed:** Match number, round, date/TBC, two players, status, recorded score or winner-only result.  
**Fields available but unused:** `result_type`, `has_recorded_score`, scores, winner ID, venue/table, timezone, rank/city/country player details.  
**Current visual/layout problems:** League 15 does not have timestamps, so all six rows say Date TBC. Four winner-only results are rendered with a textual winner message; recorded-unit fixtures show numeric scores. League 11's 780 fixture case needs paging/round grouping to stay navigable.  
**Existing user actions:** Read fixtures and switch to standings/players; no public schedule or score mutation.  
**Read-only or Editable:** Read-only.  
**Related screenshot:** `league-15-matches-dark` (capture notes).  
**Special cases:** Round Robin rounds organize fixtures; they are not elimination bracket rounds. Winner-only score must remain unavailable.  
**Recommendations for Designer attention:** Make round grouping and result type explicit, and support the high-density/paginated 780-match state.

## 11. Player-facing league players

**Route:** `/leagues/:leagueId?tab=players`  
**Purpose:** Browse approved league participants.  
**Vue Components:** `LeagueDetailsView.vue` → `LeaguePlayers.vue`.  
**API Endpoint(s):** `GET /api/competitions/{id}/players?page=N&per_page=20`.  
**Actual API Response Example:** Public player-page shape is the same as [Tournament 14 players](api-examples/tournament-14-players.json); current League 15/11 counts are shown in the `players` arrays in [League 15 detail](api-examples/league-15-detail.json) and [League 11 roster note](api-examples/README.md).  
**Fields currently displayed:** Player name, city, country, international rank, cue rank; local search/country filter.  
**Fields available but unused:** Avatar/image may be null; flags and profile detail may be presented separately.  
**Current visual/layout problems:** 40-player league needs strong pagination/search hierarchy; initial 4-player league has substantial whitespace relative to the table shell.  
**Existing user actions:** Search/filter and open player profiles.  
**Read-only or Editable:** Read-only approved roster.  
**Related screenshot:** `league-15-players-dark` (capture notes).  
**Special cases:** League 11 has 40 approved players, despite list-card current count `—`.  
**Recommendations for Designer attention:** Make roster count reconcile with hero and list card; preserve optional rank values and pagination.

## 12. Organizer dashboard

**Route:** `/organizer`  
**Purpose:** Organizer summary, requests, competitions, and match attention queue.  
**Vue Components:** `OrganizerLayout.vue`, `OrganizerOverviewView.vue`, `OrganizerSummary.vue`, `OrganizerRecentActivity.vue`, `OrganizerManagementStatCard.vue`, `CompetitionProcessStatus.vue`, shared organizer navigation.  
**API Endpoint(s):** `GET /api/organizer/dashboard` (authenticated) plus profile/attention matches paths through `organizer.service.js`. The unauthenticated direct request returned HTTP 500; dashboard success examples exist in the Postman collection.  
**Actual API Response Example:** No live raw body saved. Use the Postman collection's dashboard example only as a contract; the browser page rendered a signed-in organizer dashboard.  
**Fields currently displayed:** Organizer stats, requests table, upcoming competition rows and filters, attention matches with schedule/score actions. Browser showed 3 tournaments, 2 leagues, 1 request, 2 matches, 2 venues; these values are browser-observed and not separately captured API values.  
**Fields available but unused:** Dashboard service maps `process_status`, request payment statuses, match attention reason, upcoming competition data and organizer statistics; exact live payload unavailable.  
**Current visual/layout problems:** Dense data dashboard spans several cards. One upcoming competition row shows lifecycle while another only shows publication status, causing uneven lifecycle semantics between types. Main values cannot be reconciled to the raw response in this handoff.  
**Existing user actions:** Create tournament/league/venue, review requests, manage all, filter categories/attention and route to scheduling/scoring.  
**Read-only or Editable:** Mixed: summaries are read-only; actions navigate to authorized management flows.  
**Related screenshot:** `organizer-dashboard-dark` (browser observed; capture notes).  
**Special cases:** Empty/loading/error states are implemented for attention match requests. Dashboard endpoint response failure without authentication does not establish a signed-in API failure.  
**Recommendations for Designer attention:** Align lifecycle badge rules across tournament and league rows; retain action clarity and status-sensitive actions.

## 13. Organizer tournament list and cards

**Route:** `/organizer/tournaments`  
**Purpose:** Find and manage the organizer's tournaments.  
**Vue Components:** `OrganizerLayout.vue`, [OrganizerTournamentsView.vue](../../src/views/organizer/OrganizerTournamentsView.vue), organizer competition hero/action components.  
**API Endpoint(s):** Authenticated `GET /api/organizer/competitions?type=tournament&per_page=12&page=N`. The service maps `status`, `process_status`, player counts, format, dates, venue, and fees.  
**Actual API Response Example:** Postman contract only; authenticated raw body was not exported. Browser-rendered cards are documented below.  
**Fields currently displayed:** Publication-status filter/badge, title, count/capacity, dates/location, type/format, entry/prize, visibility, view/edit/delete.  
**Fields available but unused:** `process_status` is mapped by the service and the template includes `CompetitionProcessStatus`. In the browser's accessible rendering, Tournament 14 exposed only Published; the authenticated raw list body was not exported, so the missing chip could be caused by this feed returning a null process field.  
**Current visual/layout problems:** In the browser, Tournament 14 showed `0 / 8 Players Registered` while its organizer detail and registrations page showed `8 / 8` approved and 8 registrations. Treat this as a cross-screen count mismatch requiring review of which count source is intended. Filters showed Published (3), Drafts (0), Completed (0); those options filter publication state, separately from the lifecycle component.  
**Existing user actions:** Create, view, edit, delete, filter, search, open actions.  
**Read-only or Editable:** Editable management list; destructive Delete action exists.  
**Related screenshot:** `organizer-tournaments-list-dark` (browser observed; capture notes).  
**Special cases:** Publication state (`published`) can coexist with lifecycle state (`completed` or `in_progress`).  
**Recommendations for Designer attention:** Separate Published/Draft from Completed/In Progress. Label approved vs registered counts and reconcile the 0/8 list display with 8/8 detail.

## 14. Organizer league list and cards

**Route:** `/organizer/leagues`  
**Purpose:** Find and manage organizer leagues.  
**Vue Components:** `OrganizerLayout.vue`, [OrganizerLeaguesView.vue](../../src/views/organizer/OrganizerLeaguesView.vue), shared organizer list/card and action styles.  
**API Endpoint(s):** Authenticated `GET /api/organizer/competitions?type=league&per_page=12&page=N`.  
**Actual API Response Example:** Postman contract only; current signed-in browser showed 2 league cards.  
**Fields currently displayed:** Publication status, title, max player capacity, season/date/location, game/format, fee/prize, visibility, view/edit/delete.  
**Fields available but unused:** Organizer service maps `process_status`; list badge uses publication `status`. Approved/registered counts are not represented on the cards (capacity only).  
**Current visual/layout problems:** Lifecycle is hidden on both cards despite one completed and one in-progress league. Card status appears Published for both.  
**Existing user actions:** Create, view, edit, delete; status/game/date filters and search.  
**Read-only or Editable:** Editable management list.  
**Related screenshot:** `organizer-leagues-list-dark` (browser observed; capture notes).  
**Special cases:** League 11 is in progress with 40 approved players/780 fixtures; League 15 is completed with 4 approved players/6 fixtures.  
**Recommendations for Designer attention:** Show lifecycle separately from publication; include approved count only when the underlying registration count is meaningful.

## 15. Organizer tournament overview

**Route:** `/organizer/tournaments/:id`  
**Purpose:** Competition controls, registration summary, event facts, and links into player/match/bracket administration.  
**Vue Components:** `OrganizerLayout.vue`, [OrganizerTournamentView.vue](../../src/views/organizer/OrganizerTournamentView.vue), `OrganizerTournamentHero.vue`, `OrganizerCompetitionActionBar.vue`, `OrganizerRegistrationSummary.vue`, `OrganizerManagementStatCard.vue`, `OrganizerRecentActivity.vue`.  
**API Endpoint(s):** Authenticated `GET /api/organizer/competitions/{id}`; additional registration counts and venue/detail data.  
**Actual API Response Example:** Postman contract only for the private organizer detail. Public competition 14 data is available in [Tournament 14 detail](api-examples/tournament-14-detail.json).  
**Fields currently displayed:** Published badge; date/location/organizer/game/format/fee/prize, 8/8 total players, registration statuses, schedule times, competition details, contacts, edit/unpublish/more actions. The accessible browser rendering did not expose a process-status badge on this hero.  
**Fields available but unused:** API fields such as tags/documents/social links/rules and details can be shown only in expandable sections or remain secondary.  
**Current visual/layout problems:** Hero packs many facts into a horizontal band; overview has multiple separate panels and expandable detail sections. The overview showed 8/8 while the organizer tournament list showed 0/8.  
**Existing user actions:** Edit tournament, share, view public, unpublish, more actions, view registrations, edit sections, navigate Manage Players/Manage Matches/Bracket.  
**Read-only or Editable:** Editable. The completion state does not remove administrative access.  
**Related screenshot:** `organizer-tournament-14-overview-dark` (browser observed; capture notes).  
**Special cases:** Completed tournament can still show registration detail and management nav.  
**Recommendations for Designer attention:** Keep lifecycle, publication and registration progress distinct. Preserve the full control surface and the independent bracket outcomes.

## 16. Organizer tournament bracket/seeding

**Route:** `/organizer/tournaments/:id/seeding`  
**Purpose:** Seed approved players before generation, then inspect/manage a generated bracket.  
**Vue Components:** `OrganizerTournamentView.vue`, shared `TournamentBracket.vue`, seeding/registration tables, action menus and generation confirmation UI.  
**API Endpoint(s):** Authenticated organizer competition detail, registration pages, organizer matches; generation action uses organizer match generation endpoint.  
**Actual API Response Example:** Current public match graph is in [Tournament 14 matches](api-examples/tournament-14-matches.json). Raw authenticated organizer response not exported.  
**Fields currently displayed:** Approved player rows, seeds/country, bracket canvas after matches are generated; generation and match administration controls.  
**Fields available but unused:** Player ranking/rank/seed and progression-link fields can influence seeding/bracket display.  
**Current visual/layout problems:** Pre-generation table and post-generation bracket are different density states on one management route; generated bracket uses a broad canvas.  
**Existing user actions:** Assign/reorder seeds, generate bracket, view bracket, navigate to matches, start/score/schedule/set winner where state permits.  
**Read-only or Editable:** Editable before generation; generated match graph has state-gated operations.  
**Related screenshot:** `organizer-tournament-14-bracket-dark` (opened and visually inspected in the browser; capture notes).
**Observed display detail:** In the organizer bracket, winner-only match nodes showed em-dash scores. The public match payload includes two `recorded_units` matches with score values, so the bracket's score presentation does not reflect all scores available in the public match data; confirm whether the organizer graph uses a different response/mapping before treating this as a confirmed backend mismatch.
**Special cases:** Double-elimination has Winners and Losers paths and independent terminal winners. No grand final/reset is valid in this data.  
**Recommendations for Designer attention:** Treat “seed” and “generated match number” separately, and visibly lock or explain generation-state transitions.

## 17. Organizer tournament matches and scheduling

**Route:** `/organizer/tournaments/:id/matches`; scheduling dialog is opened from eligible match actions. Global queues: `/organizer/matches`.  
**Purpose:** Group tournament matches by bracket round, show status/schedule/result and authorized match operations.  
**Vue Components:** `OrganizerTournamentView.vue`, `OrganizerMatchActionsMenu.vue`, `UpdateMatchScheduleDialog.vue`, `SetMatchWinnerDialog.vue`, scoring view and shared match presentation.  
**API Endpoint(s):** Authenticated `GET /api/organizer/competitions/{id}/matches`; schedule with `PUT /api/organizer/matches/{id}/schedule`; winner with `PUT /api/organizer/matches/{id}/winner`; score workflow under `/api/organizer/matches/{id}/...`.  
**Actual API Response Example:** Public match history examples in [Tournament 14 matches](api-examples/tournament-14-matches.json). Organizer management's live route rendered all rounds and actions; private raw body is not saved.  
**Fields currently displayed:** Match no., matchup, winner, score column, scheduled time, venue/table, status, actions; summary of pending actions/progress/table inventory.  
**Fields available but unused:** Full progression links and score availability can be hidden in the table; organizer service normalizes `apiStatus`, `resultType`, `winnerId`, `scheduledAt`, venue/table.  
**Current visual/layout problems:** Browser default selected a two-match completed Losers Round 1 while attention summary stated 0 matches requiring attention. Both matches showed em dash scores and Not Scheduled; UI does not distinguish a completed winner-only result from a missing result in the score column.  
**Existing user actions:** Schedule/edit, record winner, start/continue scoring, view live scoring, and navigate round/bracket. Schedule mutation requires venue ID, table number and timestamp; winner mutation requires a valid player ID.
**Read-only or Editable:** Editable with organizer authorization and match-state constraints.  
**Related screenshot:** `organizer-tournament-14-matches-dark` and `organizer-match-schedule-dialog` (browser observed; capture notes).
**Special cases:** Completion does not imply a match was scheduled. Completed winner-only matches must not be reinterpreted as zero scores.  
**Recommendations for Designer attention:** Keep each state-gated action recognizable and preserve explicit “Not Scheduled” vs “Completed / winner-only” meanings.

## 18. Organizer tournament registrations

**Route:** `/organizer/tournaments/:id/players` and global `/organizer/join-requests`.  
**Purpose:** Review registration status/payment state and perform organizer actions.  
**Vue Components:** `OrganizerRegistrationsView.vue`, `OrganizerCompetitionNav.vue`, registration summary and payment proof viewer/dialog.  
**API Endpoint(s):** Authenticated `GET /api/organizer/competitions/{id}/registrations?status=...&per_page=...&page=...`; detail `/api/organizer/registrations/{id}`; payment link/approve/reject actions.  
**Actual API Response Example:** Postman collection contract only for authenticated registration rows/actions. Browser-rendered Tournament 14 showed 8 approved free registrations; no row details are copied here beyond display names used in local development data.  
**Fields currently displayed:** Player, competition/type, fee, registration date/status, Review; status filtering and sort/search, payment proof and action dialog as applicable.  
**Fields available but unused:** Registration IDs, payment link/proof metadata, rejection reasons, and approval timestamps may be dialog-only.  
**Current visual/layout problems:** Table has seven columns; a responsive mobile alternative exists in source. Payment and approval states require more than a generic pending badge.  
**Existing user actions:** Review, issue payment link, approve/reject free or paid registration, approve/reject payment proof, inspect proof.  
**Read-only or Editable:** Editable and consequential to player registration; actions require organizer permission.  
**Related screenshot:** `organizer-tournament-14-registrations-dark` (browser observed; capture notes).  
**Special cases:** Paid vs free registration flow; do not collapse payment-under-review with approval-pending.  
**Recommendations for Designer attention:** Preserve status and payment state separately and keep review context/action close to the registration row.

## 19. Organizer league overview

**Route:** `/organizer/leagues/:id`  
**Purpose:** Manage league configuration, approved registrations, fixtures, venues, standings, and league summary.  
**Vue Components:** [OrganizerLeagueView.vue](../../src/views/organizer/OrganizerLeagueView.vue), `OrganizerCompetitionHero.vue`, `OrganizerCompetitionNav.vue`, registration/payment/venue/summary components.  
**API Endpoint(s):** Authenticated `GET /api/organizer/competitions/{id}`, registrations, matches and public standings; associated service mapping in `leagueManagement.service.js`.  
**Actual API Response Example:** Public [League 15 detail](api-examples/league-15-detail.json), [League 15 standings](api-examples/league-15-standings.json) and match examples. Organizer raw response not exported.  
**Fields currently displayed:** Completed/In Progress, 4/4 or 40/40 approved players, matches played, league configuration, registrations summary, payment flow, venues, schedule, activity, upcoming matches, standings summary.  
**Fields available but unused:** `units_won`, `units_lost`, scored/unscored result counts are not in the overview summary standings table. Other contact/document fields are secondary.  
**Current visual/layout problems:** Many small cards produce a long overview. For League 15, “Upcoming Matches” is empty while completed fixtures and final standings are below/linked; the same 4/4 and 6/6 facts repeat in hero, summary, and progress sections.  
**Existing user actions:** Edit league sections, review registrations, view standings/matches/venues/public page, manage fee/payment details.  
**Read-only or Editable:** Editable.  
**Related screenshot:** `organizer-league-15-overview-dark` (browser observed; capture notes).  
**Special cases:** League 15 completed, 6/6; League 11 in progress, 40/40 approved and 0/780 played.  
**Recommendations for Designer attention:** Reduce repeated totals while keeping lifecycle and organizer controls easy to find; completed league must still expose final standings and history.

## 20. Organizer league standings

**Route:** `/organizer/leagues/:id/standings`  
**Purpose:** Full league ranking and progress summary.  
**Vue Components:** `OrganizerLeagueView.vue`, standings table/summary in its management template, `leagueManagement.service.js`.  
**API Endpoint(s):** Authenticated competition detail and `GET /api/competitions/{id}/standings?page=1&per_page=50`.  
**Actual API Response Example:** [League 15 standings](api-examples/league-15-standings.json) and [League 11 zero-play standings](api-examples/league-11-standings.json).  
**Fields currently displayed:** Position, player, club, played, won, drawn, lost, difference, points; season completion and leader cards.  
**Fields available but unused:** Units won/lost and scored/unscored matches are hidden; same as public view normalization.  
**Current visual/layout problems:** Leader cards repeat the table order. In League 15 three positions have 4 points; difference fields split them, but tie-break order isn't stated. League 11 presents many zeroed rows.  
**Existing user actions:** Search/filter standings, navigate to Matches; values are not directly editable.  
**Read-only or Editable:** Read-only.  
**Related screenshot:** `organizer-league-15-standings-dark` (browser observed; capture notes).  
**Special cases:** Preserve 40 equal zero-play standings for League 11 and three-way 4-point tie for League 15.  
**Recommendations for Designer attention:** Explain tie ordering and unit-stat incompleteness without replacing backend position.

## 21. Organizer league matches and scheduling

**Route:** `/organizer/leagues/:id/matches` (alias `/fixtures`)  
**Purpose:** Manage round-robin fixtures, per-round progress, match schedule and winner/score actions.  
**Vue Components:** `OrganizerLeagueView.vue`, league fixture table/progress components, `UpdateMatchScheduleDialog.vue`, `SetMatchWinnerDialog.vue`.  
**API Endpoint(s):** Authenticated organizer competition detail, `/api/organizer/competitions/{id}/matches`; scheduling and winner endpoints shared with tournament. Standings are read from `/api/competitions/{id}/standings`.  
**Actual API Response Example:** [League 15 matches](api-examples/league-15-matches.json), [first page of League 11 fixtures](api-examples/league-11-fixtures.json).  
**Fields currently displayed:** Round, time, fixture, venue, status, result, actions; round filter/selector; status filter; client-page controls and season progress.  
**Fields available but unused:** Result type/recorded-score metadata, source/bracket fields (null in round robin), player ranks.  
**Current visual/layout problems:** League 11 renders a 39-round navigation/list plus a 25-row table page; this is dense but necessary for 780 fixtures. Its summary says 0 upcoming matches while rows are Not Scheduled; label means no dated upcoming matches, but is easy to read as no future fixtures.  
**Existing user actions:** Schedule match, set winner, start scoring, filter round/status, page, view match. League 15 completed fixtures show View only; League 11's unscheduled fixtures show Schedule Match and Set Match Winner.
**Read-only or Editable:** State-dependent editable organizer screen.
**Related screenshot:** `organizer-league-11-matches-first-page-dark` and `organizer-match-schedule-dialog` (browser observed; capture notes).
**Scheduling dialog observation:** Opened for a League 11 fixture and closed without saving. It contains Venue, Table, Scheduled Date, and Start Time; Table remains disabled until a venue is selected. The note says times use the competition timezone (UTC for League 11). Save Schedule and Cancel actions are present.
**Special cases:** 40 players create 780 unique pairings over 39 rounds (20 fixtures/round). Round Robin has no bracket advancement links; matches can be unscheduled even when fixtures exist.  
**Recommendations for Designer attention:** Keep 39-round navigation scalable; distinguish total fixture backlog from dated upcoming matches; do not treat round labels as bracket rounds.

## 22. Organizer league players/registrations

**Route:** `/organizer/leagues/:id/players`  
**Purpose:** Review and manage league registration approvals.  
**Vue Components:** `OrganizerRegistrationsView.vue`, `OrganizerCompetitionNav.vue`, registration/payment components.  
**API Endpoint(s):** Authenticated `/api/organizer/competitions/{id}/registrations?status=...&page=...&per_page=...`; same approval/payment actions as tournament registrations.  
**Actual API Response Example:** Postman contract only for organizer registration response; public approved player list proves 4 / 40 current approved roster sizes.  
**Fields currently displayed:** Player, competition/type, fee, registration timestamp and status, review action; league hero also shows approved/max count.  
**Fields available but unused:** Player city/country/rank and registration payment metadata are not necessarily in the main rows; details are review dialog content.  
**Current visual/layout problems:** Registration table pattern is shared with tournament registrations, while league header/status context differs.  
**Existing user actions:** Filter/review registrations and approve/reject/payment handling.  
**Read-only or Editable:** Editable.  
**Related screenshot:** `organizer-league-15-registrations-dark` (opened and visually inspected in the browser; capture notes).
**Special cases:** League fixtures exist only after enough approved registrations and generation; approval and fixture-generation are separate lifecycle milestones.  
**Recommendations for Designer attention:** Preserve registration workflow and state distinctions, especially before vs after fixture generation.

## 23. Organizer league venues

**Route:** `/organizer/leagues/:id/venues`  
**Purpose:** Review associated league venues.  
**Vue Components:** `OrganizerLeagueView.vue`, `OrganizerVenueSummary.vue`, shared venue/map presentation.  
**API Endpoint(s):** Authenticated league detail includes `venues` / `primary_venue`; venue APIs exist under `/api/venues`.  
**Actual API Response Example:** Venue subset included in [League 15 detail](api-examples/league-15-detail.json).  
**Fields currently displayed:** Venue name, address, city/country, table count and primary indicator.  
**Fields available but unused:** Coordinates, images, notes/description, contacts may be present in venue record but are not all shown in summary.  
**Current visual/layout problems:** Venue detail is often a secondary section and shares visual pattern with tournament venues.  
**Existing user actions:** View/edit venue associations from authorized organizer page; venue CRUD is on `/organizer/venues`.  
**Read-only or Editable:** League venue association is editable from organizer controls.  
**Related screenshot:** `organizer-league-15-venues-dark` (route inventory/source; no local screenshot file).  
**Special cases:** A venue's country can differ from competition country; display each field from its own nested source.  
**Recommendations for Designer attention:** Keep primary venue explicit and distinguish venue geography from competition location.

## Shared architecture, tokens and functional constraints

- Public pages use shared header/footer/mobile navigation, but tournament and league cards are different components. Tournament details use the tab `query` parameter; league tabs also use `?tab=` and lazy-fetch each resource.
- `TournamentPublicTab.vue` and `TournamentBracket.vue` are tournament-specific. League standings/matches/players are separate components. Public and organizer presentation is intentionally not one shared view because the organizer surfaces have mutation actions and additional counts.
- `CompetitionProcessStatus.vue` is shared for lifecycle presentation in supported surfaces. Audit finding: organizer competition lists still primarily badge publication `status`; dashboard tournament and league rows also have inconsistent lifecycle cues.
- Relevant style files: `global.css`, `tournament-list.css`, `tournament-details.css`, `leagues.css`, `league-details.css`, `organizer.css`, `organizer-tournament-layout.css`, `organizer-league-layout.css`. Theme preference key is `cuearena-theme`; themes use semantic tokens alongside legacy feature styles.
- Public match/roster/standings endpoints are paginated. Tournament detail currently loops through every match/player page at 50; league detail loads resource pages with per-page defaults; organizer league UI displays 25 matches per page while API page fetch is 50.
- `result_type: recorded_units` can show scores; `winner_only` confirms the winner but has no recorded unit score; `none` has no result. Zero-valued score fields may appear on winner-only API records and are not a displayed 0–0 result.
- Tournament progression uses match IDs and match-number progression fields. Double Elimination supports two branches and two terminal winners in these records, with no grand final/reset.
- Round Robin fixtures have `round_type: regular_round`, `bracket_side: null`, and no winner/loser advancement. League 11 has 780 fixtures; never inline all 780 into a single view or handoff example.
- Organizer actions to retain: registration review/approval/rejection/payment proof and links; competition editing/publication; fixture generation; scheduling (venue/table/time); score entry; explicit winner selection; bracket/round management. Actions are state-gated.
- Loading, error, empty and retry states exist in the feature views; empty should not be inferred from a failed fetch. Public roster counts may appear only after the relevant resource loads.

## Factual findings and attention list

1. League list cards show `—` player counts for League 15/11 although the live roster endpoints show 4/40 approved players.
2. Organizer Tournament 14 list showed `0 / 8`; its organizer overview and registration screen showed `8 / 8` and 8 approved. Clarify which count the list should use and repair its current mismatch.
3. Organizer league cards show Published for both completed and in-progress records; the league list service does not map `process_status`. The tournament list service maps it and the template supports a lifecycle badge, but the audited Tournament 14 card exposed only Published; without its authenticated raw list payload, the reason is unconfirmed.
4. Public Tournament 14 match and schedule views label winner-only outcomes generically as “Result recorded”; those matches have no recorded unit score.
5. League 15 standings tie three players at four points; positions and differences are shown, but tie-break logic/order isn't explained.
6. Tournament 14's completed state still has 9 unscheduled matches; keep completion, schedule completion and score type independent.
7. Arabic league listing translates main headings and controls but leaves game-type values and description content in English; mixed directionality needs review.
8. Organizer league detail repeats registration/player/match totals in hero, progress, and summary sections. Preserve all critical actions while reducing unnecessary repetition.
9. League 15's API currency is EGP, while current public and organizer league pages show GBP (`£`).
10. Raw authenticated organizer response bodies and exportable current screenshot files are absent from this package; see the evidence notes and screenshot notes.
