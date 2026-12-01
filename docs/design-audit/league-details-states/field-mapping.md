# Public League Details — API-to-UI field map

## Shared Hero and Overview

| API field | Normalizer / component | UI purpose | State/mapping caveat |
|---|---|---|---|
| `id,type,format` | `normalizeDetail` + `LeagueDetailsView` | Route ID; only type league + format round_robin is accepted | Invalid / non-League / non-Round-Robin object fails whole page. |
| `status` | `mapPublicLeagueDetail` does not preserve raw status; sets normalized `status=processStatus` | No publication badge | Raw `status` is publication state; lifecycle display is `process_status`. Normalized alias is a potentially confusing compatibility field. |
| `process_status` | `processStatus`; shared Hero badge; Overview registration gate | Lifecycle | Persisted enum; no date derivation. Unknown/missing hides badge. |
| `name,description,cover` | `name,tagline,coverImage`; Hero | Title, intro, artwork | Missing text becomes empty; crop metadata not mapped. |
| `is_official` | `official` | Trophy mark | **UNVERIFIED** public detail field; verified response contains `is_featured`, not `is_official`; do not assume equivalent. |
| `start_date,end_date` | Hero `dateLabel`; overview schedule | Duration and schedule | Dates independently optional; if none, Hero season/Date TBC. |
| `city,country` | `location,country,countryCode` | Hero location/flag, venue fallback | Country object or string accepted. City/country source may differ from venue country. |
| `approved_players_count,max_players` | initial `playerCount,maxPlayers`; store replaces `playerCount` with players paginator `total` | Hero approved count or cap | Detail capture does not include approved count. Public approved players paginator is definitive displayed total. Pending registrations excluded. |
| `game_type,discipline` | `gameType`, `discipline` | Hero chip and Overview type | Duplicate identical values are deduplicated before join. |
| `format,rounds` | display title, `rounds` | Hero chips, Overview | `round_robin` becomes Round Robin; zero hidden by truthy template condition. |
| `entry_fee,prize_pool,currency` | raw numeric/string, format in Hero/Overview | Money chips/rows | Null hides, zero is meaningful; locale formatting defaults to GBP when absent. No FX conversion. |
| `organizer.name,organizer.logo` | organizer; Hero | Name/logo | Missing image → initials. `association` not mapped from API. |
| `visibility` | `overview.additionalDetails.visibility` | Not displayed | Public/unlisted/draft distinctions affect endpoint access, not Hero lifecycle. |
| `venues,primary_venue,primary_venue_id` | normalized venue rows and summary | Venue carousel, map | `venues[]` takes precedence; primary venue is only used to choose summary, not merged into its row. Empty hides venue card. |
| Venue `id,name,city,country,address,latitude,longitude,table_count,notes,image` | `id,name,city,country,address,lat,lng,tables,description,image` | Venue details/map | `venue.image` and notes are nullable/optional. Map requires normalized coordinates; live 15 has primary coordinates but not in `venues[]`. Its primary venue says Aruba while League country is Egypt; normalized venue country falls back to League country. |
| `season_name,start_date,end_date,match_days,first_match_time,last_match_time,timezone,match_frequency,break_weeks` | `overview.schedule` | Overview Season & Schedule card | `break_weeks=0` hidden; check-in/out/estimated-match fields are not mapped. |
| `game_type,discipline,format,rounds,ruleset,race_to,points_system,max_players` | `overview.format` | Overview Game & Format | `win_condition_type`, `best_of`, `break_format` not mapped to normalized format rows. |
| `registration_type,approval_required,registration_start_date,registration_deadline,max_players` | `overview.registration` | Registration rules/card | `open` and `invite_only` mapped to labels; others word-formatted. No user-specific status. |
| `rules` | overview.rules/format.rulesSummary | Expandable rules card | Current rules are string; >320 chars preview + expand. |
| `welcome_message` | additionalDetails.welcomeMessage and overview.notes | League Notes | Empty hides; long text is not truncated. |
| `entry_fee,prize_pool,currency,prize_notes` | additionalDetails | Fees & prizes | `prize_notes` rendered; amount null hidden; zero rendered. |
| `documents[]` | name=`original_filename||name`, url, size=`file_size||size` | Downloads card | Empty list hidden. Public filled relation schema not documented by Postman. |
| `tags[]` | map only `tag.name` | No current UI | Empty live list. Populated public GET relation shape unverified; no tag chip. |
| `social_links[]` | retained array; Overview accepts string/object | Social links card | Empty/invalid omitted; public nonempty shape unverified. |
| `contact_email,support_contact,stream_url,refund_policy,player_requirements,dress_type` | mostly normalized additionalDetails | Not rendered on current public page | Do not expect contact/policy fields visible. `social_links` is exception. |
| `handicap,division,break_format,win_condition_type,best_of` | not retained in public detail normalization | Not displayed | Raw backend may support fields, but page has no mapped view. |

## Standings

| API field | Component | UI purpose | Caveat |
|---|---|---|---|
| `data.standings.{total,count,per_page,current_page,total_pages,last_page}` | service `mapPage`, store | Row count and pagination | The nested paginator is unwrapped into normalized `resource.pagination`. |
| `position,player_id,player` | `mapStanding` + `LeagueStandings` | Backend position and identity | No frontend sorting/re-ranking. |
| `played,won,lost,points` | normalized `played,wins,losses,points` | Main table statistics | Backend computed; draws are not in row/UI. |
| `units_won,units_lost,unit_difference` | `unitsWon,unitsLost,unitDifference` | Difference shown | Only unitDifference displayed; actual scores remain on match cards. |
| `scored_matches,unscored_completed_matches,unit_statistics_complete` | normalized same-style fields; component note | Explain incomplete rack/frame stats | Winner-only does not fabricate unit results. |
| Player `image,name` | mapPlayer | Avatar/name | Missing image initials fallback. |
| Player city/country/ranks | retained but not shown on standings | — | Table shows only name/avatar. |

## Matches

| API field | Component field | UI purpose / caveat |
|---|---|---|
| `id` | `id` | Vue key/database match ID. |
| `match_number,round_number` | `matchNumber,roundNumber` | Visible match number and organizational grouping. Match number is not database ID. |
| `round_type,bracket_side` | ignored in current component | Round type supports Round Robin in backend; bracket side must remain null/no bracket in League UI. |
| `status` | `status` and local label | Status chip; unknown falls back raw. |
| `player_1,player_2` and IDs | player summaries and ID fields | Names/images/fallback, winner matching. |
| `winner_id` | `winnerId` | Winner styling/label when matching an actual side. |
| `player_1_score,player_2_score,result_type,has_recorded_score` | score1/score2/resultType/hasRecordedScore | Scores display only when resultType=`recorded_units`; `hasRecordedScore` is mapped but not used by component. Winner-only note avoids exposing placeholder zeros. |
| `scheduled_at,timezone` | `scheduledAt,timezone` | Date/time using row timezone; null means Date TBC. Independent from status. |
| `venue.name,venue.city,table_number` | venueName/venueCity/tableNumber | Optional venue line. |
| `winner_next_match_number,loser_next_match_number,player_1_source_match_id,player_1_source_result,player_2_source_match_id,player_2_source_result` | not mapped | Generic tournament progression fields not used by League. |

## Approved Players

| API field | Component | UI purpose / caveat |
|---|---|---|
| `data.{total,count,per_page,current_page,total_pages,last_page}` | normalized paginator | Tab page controls; total is approved roster only. |
| `id,name` | key / name cell | `mapPlayer` also accepts `full_name`. |
| `image` | avatar | Initials fallback if empty. |
| `city,country.name` | columns/search | Missing → em dash; search is local to current loaded page. |
| `country.iso2,country.flag_emoji` | normalized countryCode/flag | Retained; country flag is not shown in table. |
| `international_rank,cue_rank` | numeric columns | Null → em dash; zero is rendered as 0. |

## Error handling and localization

Detail endpoint error is page-level. Each tab resource error/loading is local. Empty strings from normalizers are often hidden, but a blank Hero paragraph/location wrapper may remain. UI uses `leagueDetails`, `leagueData`, and `leagueDetailsEmpty` English/Arabic strings; date/currency use locale; table alignment uses logical CSS and text direction. Ensure LTR digits/time and RTL names remain legible.
