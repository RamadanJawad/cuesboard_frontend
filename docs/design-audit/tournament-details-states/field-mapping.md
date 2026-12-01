# API-to-UI field mapping

## Shared detail and Hero

| API field | Normalizer/component | UI purpose | State variation / mapping caveat |
|---|---|---|---|
| id, type | getById + TournamentDetailsView | Route identity / type validation | Wrong id, missing object, or type != tournament becomes not-found. |
| organizer_id, is_featured, country.iso3/flag_emoji | retained in normalized object or nested source | Not displayed by the public Tournament detail Hero/Overview | Available response data can be hidden from this page. |
| status | mapPublicTournament | Publication status in normalized object | Not displayed in detail Hero; not lifecycle. |
| process_status | processStatus; competitionProcessStatusKey; Hero; Overview | Lifecycle badge, summary and registration gate | Exact enum mapped; unknown hides badge. |
| name, description, cover | mapCompetitionDetail / Hero / Overview | Heading, intro, artwork, About | Description Hero clamp is two lines; About uses same data. Cover has no explicit Hero fallback. |
| cover_crop | not mapped to normalized coverCrop | No current cropped-position data path from public response | TournamentDetailsView passes a property the public service does not normalize; do not assume a crop field is active. |
| start_date, end_date | startAt/endAt and formatDate | Hero date range | Missing start → Date TBC; end omitted independently. |
| country, city | playedInCountry/location | Hero location | Country accepts object or string. Empty location still has a metadata container. |
| organizer.name/logo | organizer; Hero | Organizer identity | Missing logo → initials. |
| game_type, discipline, format | gameType, discipline, displayFormat | Hero chips, Overview format facts | Format underscores become spaces. |
| max_players | detail.maxPlayers | Hero max-capacity chip | Zero/missing hides via truthiness. Not current approved count. |
| entry_fee, prize_pool, currency | formatted money strings | Hero; Overview fee/prize | Fixed 2 decimals plus raw ISO currency; no conversion. Null hidden or prize “Announced Later”; zero remains meaningful. |
| win_condition_type, race_to, best_of | detail fields / formatRows | Overview winning condition | Only best_of selects Best Of; other values take Race To branch. |
| ruleset, break_format, division | detail / formatRows | Overview game facts | break_format accepts winner_break and both spellings alterante_break/alternate_break for display. |
| rules | split into detail.rules | Overview rules summary | String splits on newlines/bullets; arrays pass through. |
| registration_type, approval_required | detail fields / statusRows | Registration facts and generic CTA | UI labels raw non-open registration_type. CTA ignores both. |
| registration_start_date, registration_deadline | detail dates; registrationEligible | Registration facts and CTA gate | Browser-local date in competition timezone; missing bound is open-ended. |
| timezone, check_in_time, first_match_time, last_match_time, checkout_time | detail / scheduleRows | Overview Schedule Summary | Only existing values shown. |
| primary_venue_id, primary_venue, venues[] | detail.venue/venues | Overview venues and map | Uses venues[] or falls back to primary venue. Coordinates gate map button. If venues[] exists, primary_venue coordinates are not merged into its row; live 14 therefore loses its map action in the current Overview. |
| refund_policy, contact_email, support_contact, stream_url | feeRows/contactRows | Overview fee/contact cards | Empty values hidden. email becomes mailto link. |
| tags, documents, social_links | detail raw/mapped arrays | Not currently displayed in public details | Detail tags mapper expects object.name. Create form submits tags as strings and social_links as URL strings; public tag relation shape is implied by mapper. Populated public document relation shape remains unverified. |
| player_requirements, prize_notes, handicap, visibility | detail fields | Not rendered | Do not show in current-page mock without UI change. |
| season_name, rounds, points_system, match_days, match_frequency, break_weeks, estimated_match_value/type | copied or mapped in base object | Not used in current Tournament UI | Some fields primarily serve League pages. |

## Match rows and results

| API field | Normalizer/helper/component | UI purpose | State variation / mapping caveat |
|---|---|---|---|
| id | mapPublicMatch; links/dialog key | Match row identity and query match=id | Database ID, not match number. |
| match_number | matchNumber | Visible match number, sort tie-break | Competition-relative sequence. |
| round_number, round_type | round / groupMatchRounds | Group and label rounds | Unknown round_type becomes words with underscores replaced. |
| bracket_side | bracketSide; side label | Winners/Losers/Other grouping | Null → other in Matches; unassigned in graph. |
| status | status | Status pill | Label dictionary includes ready, completed, in_progress, waiting_for_players, scheduled, bye. API confirms only a subset; unknown string falls back to raw words. |
| player_1 / player_2 | player1/player2/players | Names, image/flag, winner emphasis | Null → Player to be determined; no player is invented. |
| player_1_score, player_2_score | score1, score2 | Score only if resultType=recorded_units and both non-null | API has_recorded_score is ignored; utility recomputes from resultType and nullable scores. |
| result_type | resultType | none/recorded_units/winner_only | winner_only hides persisted zero fields and shows winner recorded. |
| winner_id, loser_id | winnerId; matchWinner | Winner marker and terminal result | Winner lookup requires matching player id. |
| scheduled_at, timezone | scheduledAt / schedule helpers | Date grouping and match date | Competition timezone is used; row timezone ignored. Null date is unscheduled independent of status. |
| venue.name/city, table_number | venueName/tableNumber | Venue/table and dialog facts | Empty values → dash or omitted venue line depending on region. |
| source IDs/results; winner/loser destination numbers | bracket builder | Persisted graph edges | Source IDs are database IDs, destinations are match_number. |

## Approved players

| API field | Normalizer/component | UI purpose | State variation / mapping caveat |
|---|---|---|---|
| id, name | mapPublicParticipant / table | Key, label, profile route | Mapper accepts full_name or name. |
| image | player row | Avatar | Missing → initials. |
| city, country.name, country.flag_emoji | participant row | Location and flag | Missing → em dash; country filter derives only from loaded rows. |
| international_rank, cue_rank | validRank | Public player ranks | Positive integer only; null, zero, invalid → em dash. |
| paginator total/count/etc | getAllCompetitionPages | Not rendered as pagination | Used to fetch pages, then discarded. Table ordinal is not ranking. |

## Not supplied to this public page

Pending/rejected registrations and payment states, Organizer registration_status_counts, full registration notes/history, and League standings are not public Tournament page data. Do not map those from an approved roster count.

## Known display gaps

1. Date-derived normalized status (upcoming/live/past) coexists with processStatus; only processStatus is lifecycle.
2. Public detail maps tags/documents/social links, but page ignores them. Detail tags map only object.name; list mapper also accepts string tags.
3. Paginator metadata is discarded after loading all rows. There is no visible pagination despite paginated endpoints.
4. Match status scheduled and bye labels are frontend-supported, but exact public enum is incomplete in Postman. Bye derives from is_player_2_bye.
5. Venue image/description are read by the mapper but absent from the live Competition 14 venue record.
6. API exposes has_recorded_score, but frontend uses result_type plus non-null scores.
