# Overview tab — API and state reference

## Data sources

Primary: `GET /api/competitions/{id}` → `mapPublicLeagueDetail`. Secondary: the store also loads fixtures and standings, but the public Overview receives `fixtures` for fixture count and registration-lock messaging. `LeagueOverview` gets a `fixtures` page resource, not the whole match list. Standings preview expects `league.overview.standings`; the live detail normalizer sets this to `[]`, so the preview block is **not fed by the public standings endpoint today**.

## Supported display groups

| Group | Raw fields / normalized mapping | Current rendering / visibility |
|---|---|---|
| League progress strip | `format`, `rounds`, `fixtures.pagination.total`, `process_status` | Shows format, nonzero round count, generated fixture count; completed state links to final standings. No fictional winner block. |
| Venue carousel/map | `venues[]`, `primary_venue`, `primary_venue_id`; normalized venue `id,name,city,country,address,lat,lng,tables,description,image` | Hidden if no venues. Image or placeholder, optional address/table count/description. Map dialog reads selected normalized venue and may show coordinates unavailable. Multiple venue carousel supported in component; a populated multi-venue GET capture is absent. |
| Season/schedule | `season_name,start_date,end_date,match_days,first_match_time,last_match_time,timezone,match_frequency,break_weeks` | Each non-empty value shown. First and last times are joined; timezone is shown with times. `break_weeks=0` is hidden by truthiness. `check_in_time`, `checkout_time`, `estimated_match_value/type` are not normalized into Overview. |
| Game/format | `game_type,discipline,format,rounds,ruleset,race_to,points_system,max_players` | Displays available values, but zero rounds/race-to are hidden. `win_condition_type`, `best_of`, `break_format` are not mapped into `overview.format`; do not expect Best Of to appear. |
| Registration | `registration_type,approval_required,registration_start_date,registration_deadline,max_players`; fixture total; process lifecycle | Labels open/invite_only specially; displays approval rule and date window. Registration becomes “Closed — fixtures generated” when fixtures total > 0 or lifecycle in_progress/completed. Join action only if normalized `registrationOpen` true. |
| Fees/prizes | `entry_fee,prize_pool,currency,prize_notes` | Card appears if any fee/pool/note exists. Null amount hidden, zero is shown. Currency format locale-aware; note supports long text. |
| Rules and notes | `rules`, `welcome_message` | Rules text is previewed at 320 chars with expand/collapse; welcome_message is rendered under notes. Empty sections hidden. No Rules tab. |
| Documents | `documents[]` → `{id,name,url,size}` | Card only if a row has a name. Download anchor only for URL accepted by safe URL checks; otherwise informational button/toast. Empty list hides. Public GET schema for populated records is unverified. |
| Social | `social_links[]` string or object with label/name/url/href/link | Normalizer retains array; UI derives hostname label where needed, accepts only HTTP(S) targets. Empty/invalid links hidden. Public response shape with entries unverified. |
| Standings preview | `league.overview.standings[]` | Shows when nonempty, but service initializes it empty and does not hydrate from GET standings. Preview currently absent on live API route. |
| Not currently displayed | `refund_policy, player_requirements, dress_type, contact_email, support_contact, stream_url, visibility, handicap, division, prize_notes` (prize_notes is displayed); `is_featured` | Some normalized to additionalDetails but unused. Do not design cards for these as current Overview UI. |

## Before / during / after

### Before registration

`process_status=waiting_registration`; show the persisted lifecycle badge in Hero. Overview shows only populated configuration. If registration window begins in the future, no CTA. `registration_type=open` and `approval_required` describe admission policy; they do not represent a viewer's status. No results or standings should be fabricated.

### Open registration

The mapper sets `registrationOpen` only when all three apply: `process_status === waiting_registration`, `registration_type === open`, and current UTC date falls within optional start/deadline date bounds. The Overview CTA then goes to `/leagues/:id/join`; it says Request to Join for fee 0 and Request Payment for positive fee. **Current gate does not check max_players, invite acceptance, a viewer's existing registration, pending state, approval, or payment.** It also does not rely on an API registration eligibility field. Document this as behavior/gap, not a source of truth for future UI.

### Registration closed / fixtures generated

Registration date expiration suppresses the CTA but leaves the process badge as `waiting_registration` unless backend changes `process_status`. When fixture page reports total > 0, registration labels are overridden with “Closed — fixtures generated”. Lifecycle `match_generated`, `in_progress`, and `completed` also lock registration summary. No new registration is exposed after generated fixtures in this public view.

### In progress

Show real fixture total and schedule/configuration fields. Final standings CTA appears only for `process_status=completed`; the current League 11 verified capture is `in_progress` while its first 50 fixtures are all ready and standings have 0 played, proving lifecycle, match states, and standings are separate.

### Completed

Completed process badge remains authoritative. The progress strip links to final standings; the details view does not derive an overall winner from fixtures. Standings endpoint supplies positions. Verified League 15 has a fully completed six-match roster, but two thirds of its completed match results are winner-only with no scored units.

### Cancelled

Shared lifecycle badge can show cancelled. Public detail schema does not establish a cancellation reason, cancelled-at timestamp, or explicit action state. Keep these unknown and hide unavailable data.

## Registration privacy and outcome integrity

`GET /players` returns approved players only. It is the source for approved count, not pending/rejected totals or payment state. No public viewer-specific registration endpoint is called by this route. Only show registration state actually returned elsewhere in a separately authorized viewer context. Never show pending counts inferred from capacity or from approved count.

The raw API has zero score values on administrative winner-only match rows. They do not establish rack/frame values. Only the Standings API's `unit_statistics_complete` and match `result_type` distinguish incomplete unit-level statistics.

See [verified League 15 detail](api-examples/verified-live/league-15-detail.json), [empty League lifecycle variants](api-examples/contract-scenarios/README.md), and [field mapping](field-mapping.md).
