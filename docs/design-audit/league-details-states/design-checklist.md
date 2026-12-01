# Public League Details — design coverage checklist

## Scope and navigation
- [ ] Public page uses the exact tabs Overview | Standings | Matches | Players.
- [ ] No Bracket, Schedule, Rules, News, or Organizer management tabs are added to the public page.
- [ ] Round Robin organizational rounds are not drawn as elimination rounds; no match advancement or terminal final exists.
- [ ] Public tabs remain read-only. Join and share are their separate flows.

## Lifecycle, registration and Hero
- [ ] Distinguish publication `status` from lifecycle `process_status`.
- [ ] Cover waiting registration, before registration opens, open, deadline passed, generated fixtures, in progress, completed, cancelled.
- [ ] Lifecycle comes from backend; never infer from start/end dates.
- [ ] Include public open vs invite-only and approval required vs automatic admission.
- [ ] Free (0 amount), paid, absent currency, zero prize pool, positive prize pool.
- [ ] Do not claim viewer registration/payment status or pending/rejected counts from public detail/approved roster.
- [ ] Capacity at max does not currently suppress CTA; pending requests cannot be derived from capacity.
- [ ] Short/long title and description, missing dates/location/cover/organizer logo, missing count but max capacity, zero approved players.
- [ ] Test Hero with backend status unknown/missing; current badge hides if processStatus is absent.
- [ ] Explicit currency codes only; no conversion.

## Overview and optional content
- [ ] No additional information vs populated Overview groups.
- [ ] One/multiple/no venue; missing venue image, address, tables, notes, coordinates.
- [ ] Verify primary venue/venues array mismatch and no-coordinate map state.
- [ ] Full/partial schedule settings; 0 break weeks hidden; note check-in/out currently unused.
- [ ] Round Robin points system and Race To / Best Of raw fields; note public normalizer currently omits Best Of/break format/win condition type.
- [ ] Rules absent, short, >320 characters with expand; welcome message absent/long.
- [ ] Fees/prize null, zero and positive with currency; prize note absent/long.
- [ ] Documents empty vs populated: empty is verified; populated public relation shape is unverified. Avoid invented file metadata/type; upload contract says PDF, max 10 MB, max 10.
- [ ] Tags empty verified; populated public response relation shape is unverified and not rendered.
- [ ] Social links empty vs nonempty: frontend supports string/object inputs but populated public response is unverified.
- [ ] Verify contact/refund/dress/player-requirement/stream values are not displayed today.
- [ ] Overview standings preview is not populated by current public service. Do not create fake standings preview.

## Standings
- [ ] Empty/no approved rows; zero-play table; partially completed League; final League standings.
- [ ] Use supplied position/order; include tied points and do not calculate tiebreaks in client.
- [ ] Recorded unit stats vs administrative winner-only/incomplete unit stats.
- [ ] Null and zero values differ; missing unit scores never appear as 0–0 played results.
- [ ] Missing avatar, long player name, narrow viewport/horizontal table scroll.
- [ ] Loading, tab-local error/retry, one page, multiple pages, first/last page controls.
- [ ] Draw count is absent in public endpoint row and current table.

## Matches
- [ ] Empty before generation; generated ready/no result; in-progress only if backed by real API state; completed recorded_units; completed winner_only.
- [ ] Match DB ID distinct from match_number; group by round_number and preserve backend ordering.
- [ ] Null scores/winner vs real scores/winner; no invented score, draw or winner.
- [ ] Long names/missing avatars/player-to-be-confirmed.
- [ ] Scheduled vs unscheduled independently of status. Current verified Leagues are unscheduled; do not invent sample dates/timezones.
- [ ] Venue/table present or absent; multi-venue only if actual data arrives.
- [ ] Pagination, loading, error/retry, empty page; no current status/search filter.
- [ ] Do not show bracket side/progression as League advancement; generic fields are null/unused.

## Players
- [ ] Empty, single, full roster, paginated roster; total represents approved players only.
- [ ] Avatar present/missing, country/city present/missing, international/Cue rank present/missing/zero.
- [ ] Long player names, local search match/no match, country filter options from currently loaded page.
- [ ] No list-order ranking and no pending/rejected/payment states.
- [ ] Pagination first/last controls, loading, error/retry.

## Cross-page quality
- [ ] Detail-level loading/error vs individual resource loading/error.
- [ ] Public/unlisted vs private/draft access; no unauthenticated assumptions for private records.
- [ ] Empty strings/null/empty arrays handled without placeholder data.
- [ ] Large fixture lists and small one-page datasets; tabs are functional on mobile/tablet.
- [ ] Light/dark theme, English LTR and Arabic RTL, long Arabic/Latin names, bidi numbers and time.
- [ ] Compare against API examples: verified live vs clearly labeled synthetic.
