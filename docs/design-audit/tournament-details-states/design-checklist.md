# Designer state coverage checklist

## Page and global behavior

- [ ] Cover all five tabs: Overview, Bracket, Matches, Players, Schedule.
- [ ] Cover top-level loading, API error/retry, not-found, and success.
- [ ] Preserve public read-only behavior; distinguish separate registration flow.
- [ ] Show status (publication) separately from process_status (lifecycle).
- [ ] Cover lifecycle: waiting_registration, match_generated, in_progress, completed, cancelled.
- [ ] Cover before registration opens, open window, deadline passed, capacity full, generated/locked registration.
- [ ] Include public/unlisted access versus owner-only private/draft limitation.
- [ ] Cover light/dark themes and English LTR / Arabic RTL.
- [ ] Check small/large screens, long title/description/player names, large match lists, long tags/document names.

## Hero

- [ ] Short/long title and description; two-line description clamp.
- [ ] Cover available/missing; organizer logo available and initials fallback.
- [ ] Partial/missing dates and missing location.
- [ ] Different game type, discipline, format and capacity.
- [ ] Fee/prize null, zero and positive; preserve currency code, no conversion.
- [ ] Each process badge and unknown/missing badge behavior.
- [ ] No inferred lifecycle from dates.

## Overview

- [ ] Before start: no matches/winners; no fictional results.
- [ ] In progress: actual participants and completed count; no unresolved winner invention.
- [ ] Completed with no terminal winner and with one/both DE terminal winners.
- [ ] Recorded-unit score versus administrative winner-only result.
- [ ] Registration open/closed; approval true/false; open/invite_only; paid/free; current CTA lack of capacity/viewer-state check.
- [ ] Venue zero/one/multiple; missing address/table/coordinates/image; map only with coordinates.
- [ ] Rules, welcome, dress, refund, contact, stream, schedule times present/absent/long.
- [ ] Optional hidden data: tags, documents, social links, player requirements, prize notes, visibility.
- [ ] Attachments absent/present: public populated row shape remains unverified; do not invent a layout.
- [ ] Entry fee/prize null, 0.00, positive; explicit ISO currency.

## Bracket

- [ ] Single and Double Elimination.
- [ ] No generated matches; no bracket data.
- [ ] Waiting slots, ready, in-progress, completed, terminal.
- [ ] Recorded score and winner-only; never render winner_only as played 0–0.
- [ ] BYE only if public response confirms support; null second player otherwise remains TBD.
- [ ] Correct database-ID source edges versus match-number destinations.
- [ ] Winners and Losers sides, winner/loser advancement, independent terminal winners.
- [ ] No Grand Final, reset, or cross-bracket final.
- [ ] Multiple rounds, missing source/side, and no winner.

## Matches

- [ ] Empty, one, many, dense match lists.
- [ ] Winners, Losers, other/unassigned bracket side.
- [ ] Waiting players, ready, in_progress, completed; mark scheduled/bye/cancelled enum uncertainty.
- [ ] Recorded score, winner-only score unavailable, no result.
- [ ] Scheduled/unscheduled independent from status, winner and score.
- [ ] Venue/table present, absent, partial; long player names; missing avatar.
- [ ] Detail dialog and direct match query deep link.
- [ ] Pagination metadata, round_number API filter; current UI loads all without pagination/filter.

## Players

- [ ] Zero, one, several, full roster, multiple API pages.
- [ ] Avatar/no avatar; country/city/flag present or absent.
- [ ] International/CueArena rank positive, zero, null/invalid.
- [ ] Search hit/no hit and country filter hit/no hit.
- [ ] Approved roster only; do not fabricate pending/rejected/payment counts.
- [ ] Distinguish profile rank from table ordinal and tournament placement.

## Schedule

- [ ] No fixtures; fixtures with none scheduled; one date; multiple dates and matches per date.
- [ ] Multiple venues/tables; missing venue/table.
- [ ] Upcoming, completed scheduled, completed unscheduled, ready/waiting with schedule.
- [ ] Invalid/missing timezone fallback to UTC.
- [ ] No result for status/round filter.
- [ ] Match status and scheduled_at treated independently.
- [ ] No invented timestamps; identify timezone source.
- [ ] Dense schedule and no API pagination controls.

## Contract caveats

- [ ] League Standings API is not part of Tournament Details.
- [ ] No Rules or Posts tab.
- [ ] Create wizard accepts PDF up to 10 MB; exact public document relation schema not verified.
- [ ] Tags are API-supported, but public details ignores them.
- [ ] No pagination UI today despite paginated list endpoints.
- [ ] Public details omit viewer-specific registration and payment state.
