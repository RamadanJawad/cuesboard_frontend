# API example inventory

All JSON examples are data references, not instructions. Do not send saved sample requests to a live system.

## VERIFIED LIVE DATA
Captured 2026-10-17 from successful GET requests against the running backend; copied from docs/design-audit/api-examples. The direct backend was not reachable during this documentation pass on 2026-10-18, so no refreshed response is claimed. Saved match/player bodies are representative excerpts with original paginator totals. Contact email was removed from the competition detail example; no auth tokens/cookies are included.

- verified-live/tournament-14-detail.json — Competition 14 public details; completed Double Elimination, 10-Ball, zero fee/prize, one venue, empty tags/documents.
- verified-live/tournament-14-matches.json — paginator total 13, excerpt contains recorded_units, winner_only with stored 0–0, and terminal Losers Final.
- verified-live/tournament-14-players.json — total 8 approved, excerpt contains two players; null images, locations/countries/ranks represented.
- verified-live/tournament-13-matches.json — actual capture with waiting_for_players examples.

## SYNTHETIC SCENARIO — BASED ON VERIFIED API CONTRACT
These files use supported public fields and response envelopes, or explicitly identify where the API contract is incomplete.

- contract-scenarios/competition-lifecycle/ — full Competition detail envelopes for pre-open, open, deadline-passed, capacity-full, match_generated, in_progress, cancelled, and published unlisted. Completed is the verified Competition 14 capture.
- contract-scenarios/public-private-detail-forbidden.json — exact documented public 403 body for private/draft details.
- contract-scenarios/optional-content-present.json — populated metadata, multiple venues, long tags and serialized social URLs; public populated document schema remains unverified and is intentionally not fabricated.
- contract-scenarios/normalized-page-shape.json — representative frontend-normalized shape derived from Competition 14, with explicit notes for transformed values and excerpted arrays.
- contract-scenarios/registration-states.json — documented authenticated registration response; not used on public details route.
- contract-scenarios/match-states.json — empty and mixed public matches envelopes.
- contract-scenarios/single-elimination-bracket.json — complete seven-match illustrative persisted progression graph.
- contract-scenarios/double-elimination-8-player.json — complete thirteen-match illustrative graph with Winners/Losers terminal results separated.
- contract-scenarios/player-roster-states.json — zero roster, player field variations, and representative multi-page metadata.
- contract-scenarios/schedule-states.json — multiple dates/venues, scheduled and unscheduled rows.

The synthetic schedule timestamps and synthetic names/IDs are examples only. The single/Double Elimination graph bodies are complete illustrative paginator bodies, not records read from the development database. The public API's complete round_type enum and public BYE representation are not exhaustively documented; see bracket.md and matches.md.
