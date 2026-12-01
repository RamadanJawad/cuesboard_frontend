# CueArena visual refinement pilots

**Scope:** Design approval only. These proposals preserve CueArena’s current page architecture, colors, type direction, hero treatments, tabs, card language, organizer shell, and existing actions. They refine data grouping, card internals, spacing, and result clarity. No production Vue, API, backend, lifecycle, standings, or competition data was changed.

Open [the inspectable preview](./index.html). Its top selector switches between the Tournament 14 public page, League 15 public page, and Organizer Leagues 11/15. Existing section tabs are represented in each screen. Theme and direction controls show dark/light and RTL layout behavior. The locale switch changes direction only; it does not substitute for Arabic translation review.

## Baseline inspected

- Read `docs/design-audit/README.md`, all sections of `screens.md`, `api-examples/README.md`, and `screenshots/README.md`.
- Read the sanitized Tournament 14 detail, matches and approved players; League 15 detail, matches and standings; League 11 fixtures and standings.
- Opened the running app in the browser and visually inspected `/tournaments/14`, `/leagues/15`, `/organizer/leagues/11/matches`, and `/organizer/leagues/15`.
- Reviewed current Vue templates, style files, service mappings, and design tokens. Browser inspection is desktop; the audit notes its viewport tool did not permit mobile-sized capture.
- Audit screenshots are inline-only, with no current image exports in the audit folder. The before/after below is a component-level comparison rather than falsely labeled screenshot files.

The original application look is recognizable in the previews: dark teal/near-black surfaces, restrained gold accents, CueArena header, cover-led competition hero, the current tabs and card grids, and the organizer’s horizontal workspace navigation. Light mode uses the existing warm light theme with maroon accents. Typography remains the current Inter/system sans family, with existing sizes and weights kept close to what is visible in the app.

## Pilot 1 · Public Tournament 14

### Existing structure to preserve

The live page has the CueArena global header, back link, cover-and-details hero, five tabs (Overview, Bracket, Matches, Players, Schedule), a two-column overview with a main content column and narrow status sidebar, followed by the existing information-card grids. Preserve those elements and their order.

### Refinements shown

- Keep the image hero and its current 34/66 split. Tighten its inner padding slightly and align status, title, metadata, and format chips on a shared left edge. Long titles wrap within the details column; metadata items wrap as a group.
- Keep the 1.72/0.98 main/sidebar proportion. Set the overview grid to top alignment and content-driven card height so a short details card does not stretch to match a neighboring card.
- Use one consistent 12px card radius and 13–16px internal padding. Keep the current thin teal edges and subtle shadow. Remove decorative empty height from short cards.
- Align each metadata label/value pair on a local two-column grid; numeric values use tabular figures. Keep the format, venue, quick-info, and schedule cards in the current grid.
- Keep the completed summary’s participant and match counts with the two distinct terminal bracket outcomes. Keep the completed-results shortcut in the sidebar and retain the existing bracket/results actions.
- Keep card and button icon style as the current minimal line SVGs. Use one 14–16px icon size, 1.6–1.8 stroke, and consistent icon/text gap. Avoid adding icons to every row.

### Actual data and semantics

| UI element | Field / evidence | Presentation |
|---|---|---|
| Hero lifecycle | `process_status: completed` | Completed state, distinct from publication `status: published`. |
| Hero capacity | `max_players: 8` | Label capacity as maximum players. |
| Approved count | `/players` pagination `total: 8` | “8 Participants” in results; this is the approved public roster. |
| Match summary | `/matches` total 13, all completed | “13 matches completed.” |
| Bracket endpoints | `winner_id`, `bracket_side`, progression links | Winners Bracket winner Demo Player 08 and Losers Bracket winner Demo Player 07 remain independent. No Grand Final, reset, or overall champion. |
| Score presentation | `result_type`, `has_recorded_score`, score fields | `recorded_units` renders numeric values; `winner_only` shows the winner and “Score not recorded”; `none` shows an unfinished state. Zero-filled stored fields never become a 0–0 score when recorded-score is false. |
| Schedule | `scheduled_at`, `timezone`, venue, table | Show actual time/venue/table only when present. Unscheduled remains separate from completed. |
| Currency | `entry_fee`, `prize_pool`, `currency` | Keep the actual `0.00 EGP` value and currency code. |

### Count mismatch to resolve

Tournament 14 has `max_players: 8` and its approved-player endpoint reports `total: 8`. The audit observed the organizer list as 0/8, while organizer detail/registrations showed 8/8. Public list data does not supply a usable count. The refined UI must keep capacity and approved count as separate facts, show the roster total where available, and treat an unavailable list count as unavailable rather than zero. Resolve the organizer list/detail count mapping as an integration issue; do not patch it with presentation-only arithmetic.

## Pilot 2 · Public League 15

### Existing structure to preserve

Keep the shared public header, the current league cover hero, four tabs (Overview, Standings, Matches, Players), existing League overview grids, and the established standings and match-row/table components. Do not introduce tournament-style tabs or organizer controls on public pages.

### Refinements shown

- Keep the existing hero and overview layout. Align metadata and chips within the hero instead of allowing mixed-width labels to drift.
- Keep the standings table as the primary content on its tab. Align all numeric columns, provide stable player-name width, and let overflow scroll horizontally on narrow widths rather than hiding statistics.
- Group matches by the existing organizational round and tighten each row to match number, pairing, outcome, and status. Keep unscheduled text separate from completed state.
- Show “Score not recorded” for winner-only outcomes beside the actual winner. Use recorded scores only for the two `recorded_units` rows.
- Keep participant rows compact and content-driven. Avoid the current 4-player roster page’s large empty table shell.

### Actual data and semantics

League 15 is completed, Round Robin, 4 approved players, 3 rounds, 6 completed matches. Standings retain backend positions: Demo Player 01 (4 points), Demo Player 03 (4), Demo Player 04 (4), Demo Player 02 (0). Three players are tied on points; do not invent or explain unverified tie-break logic. Only two matches record rack scores, so unit differences are incomplete and need a subtle per-row or table note. The six match timestamps are null, so show “No time set” rather than “Date TBC” or an invented date.

The match table uses `result_type`: two numeric recorded-unit scores (2–0 and 1–2), four winner-only outcomes with no numeric score. The approved roster has four players; preserve city, country, and optional rank data when supplied.

**Currency evidence:** League 15’s sanitized detail says `currency: "GBP"`, matching its visible £0. The audit narrative elsewhere says EGP; the source records conflict, so the mockup preserves the saved detail value and flags the inconsistency. League 11’s inspected organizer screen displayed `€50`, but no sanitized League 11 detail response is included. The mockup marks that symbol as browser-observed and unverified against a raw currency code.

### League 15 API-field mapping

| Display | API field | Treatment |
|---|---|---|
| Lifecycle | `process_status` | Completed badge; publication `status` remains separate. |
| Approved roster | roster pagination `total` | 4 approved; full standings list provides four player records. |
| Match total and score | match `total`, `round_number`, `player_1_score`, `player_2_score`, `result_type`, `has_recorded_score` | Six completed total; only the three rows retained in the sanitized match excerpt are rendered, with 2–0, 1–2, and a named winner without a score. |
| Standings | `position`, `played`, `won`, `lost`, `points`, `unit_difference`, `unit_statistics_complete` | Use all four saved rows and preserve backend order; disclose incomplete unit statistics. |
| Schedule | `scheduled_at`, `timezone` | All six saved matches have null times; show no time set. |
| Entry/prize | `entry_fee`, `prize_pool`, `currency` | Show `0.00 GBP` per the detail example; see currency inconsistency above. |

## Pilot 3 · Organizer League Management 11 / 15

### Existing structure to preserve

Keep the organizer workspace’s horizontal navigation, cover-led competition hero, lifecycle badge, summary facts, and existing Overview / Players / Matches / Standings / Venues navigation. Preserve the current registration, fixture generation, schedule, score, winner, and view-result actions and their routes.

### Refinements shown

- Keep the organizer hero’s current artwork and side-by-side cover/details form. Align the facts into consistent columns and reduce padding where the current hero wraps or clips values.
- Show one operational summary of approved players, played fixtures, rounds, and unscheduled fixtures. Keep detailed registration counts in registrations and detailed results in standings/matches; remove repeated total/progress presentations only where they repeat the same value.
- Keep round selection, status filtering, search, and pagination in the Matches tab. Replace the permanent list of all 39 round buttons plus another full progress list with the current round selector, previous/next controls, and a short scrollable round strip. This is a compact expression of existing round navigation, not a new app navigation system.
- Tighten match rows without removing columns or controls. Preserve Schedule, Start/Score, and Set Match Winner on eligible active fixtures; completed League 15 exposes view-only results.
- Separate “780 unscheduled fixtures” from “0 upcoming scheduled matches.” League 11 has 780 ready fixtures but none with a scheduled timestamp.
- Hide or reduce an empty Upcoming Matches block for a completed league; retain the existing standings summary as the useful result content.

### Data and confidence

League 11 is in progress with 40 approved players, 780 Round Robin fixtures, 39 organizational rounds, 20 fixtures per round, and 0 played. Its public fixture response is paginated (50 per API page); the existing organizer UI displays 25 at a time. Do not render 780 rows in one page. The preview shows only the three Round 1 pairs included in the sanitized excerpt. It supports selecting all 39 rounds and keeps the existing 25-row page model; rows absent from the excerpt are explicitly marked unavailable rather than fabricated.

League 15 is completed with 4 approved players, 6/6 completed matches, and final standings. The saved match excerpt contains only matches 1–3 and the standings example contains all four rows; the mockup does not invent matches 4–6. Raw authenticated organizer response bodies were not exported; organizer count and action observations are browser-verified, while field mappings follow the local service and documented endpoint contract. Do not label private organizer mappings as captured live JSON.

Organizer controls remain state-gated. Keep registration review and player management in Players; fixture generation where lifecycle permits; scheduling with Venue → Table → date/time (table is enabled only after venue selection); score and winner actions for eligible matches; standings remain read-only. Do not route league controls through tournament routes.

### League 11 API-field mapping and confidence

| Display | API evidence | Treatment |
|---|---|---|
| Lifecycle / rounds | `process_status: in_progress`, `rounds: 39` | In Progress; 39 organizational rounds. |
| Participants | standings total 40 and browser-observed organizer 40/40 | Show approved/capacity separately from fixture totals. |
| Fixture total / pagination | `total: 780`, 50 per API page; organizer screen displays 25 per page | Keep 780 total, 20 per round, 39 rounds, compact round control and 25-row pagination. Render only the three saved Round 1 examples; never synthesize missing pairings. |
| Fixture state / score | `status: ready`, `result_type: none`, `has_recorded_score: false` | Ready and unscheduled; do not display a score. |
| Zero-play standings | 40 total; first two sample rows have zero played/won/lost/points | Show first two rows from the sample and mark the remaining rows as omitted. |
| Fee / organizer details | Browser-observed `€50`; no sanitized League 11 detail body | Mark currency symbol as observed but unverified; unspecified registration/payment/schedule fields remain “Not in saved API sample.” |

## Preview interactions and states

The HTML preview contains three selectable pilots. Within each pilot, its existing public or organizer tabs switch locally; theme toggles between CueArena dark/light tokens; the language control mirrors direction for RTL; organizer League 11/15 selection changes lifecycle/data; the round picker, round shortcuts, pagination, and Previous/Next controls demonstrate the compact 39-round interaction. These controls are design-preview interactions only: edit, schedule, scoring, registration, and venue buttons are inert and do not call APIs or write data. Completed, in-progress, ready/unscheduled, scored, winner-only, missing-sample, and conflicting-metadata states are shown where the evidence supports them.

## Responsive, theme, and RTL refinements

- **Desktop:** preserve existing app header and content widths. Keep tournament/league overview proportions and use `minmax(0, …)` to prevent long content forcing a wider column. Let cards size to their content instead of imposing one large minimum height.
- **Tablet:** preserve the existing hero split until its content becomes cramped, then stack cover above details. Collapse two-column card grids to one column only where the current breakpoint requires it. Keep actions adjacent to their data.
- **Mobile:** keep global controls and tabs usable with horizontal overflow. Stack the hero cover and metadata, collapse the sidebar below main content, and preserve data in dense tables through horizontal scroll and compact match rows. Keep organizer actions available at row level.
- **RTL:** retain CueArena’s existing Arabic support. Mirror layout direction and navigation/back arrows; use logical properties (`margin-inline`, `padding-inline`, `border-inline`) and `bdi` for player/competition names. Preserve numeric order for scores, counts, standings positions, and API ranking; do not reverse digits.
- **Dark/light:** use existing theme tokens and theme preference. Do not introduce a new color family. Status continues to use existing semantic tones; selected tabs and premium actions use the existing gold/dark-theme or maroon/light-theme accents.

## Before / after comparison

| Existing browser-observed | Refinement proposal |
|---|---|
| Existing CueArena header, cover hero, tabs, dark panels, gold actions | Preserved with the same hierarchy, visual language, and component footprint |
| Public Tournament hero and result summary already carry correct lifecycle and two terminal outcomes | Preserve; align the facts and avoid repeating participant totals in quick info |
| Overview cards have uneven empty height and loosely aligned label/value pairs | Content-driven grid rows, consistent padding, and aligned label/value pairs within the existing cards |
| Winner-only rows can read like a recorded score or generic “result recorded” | Keep status and winner; explicitly show score unavailable without presenting 0–0 |
| League standings have three players tied at 4 points and partial unit statistics | Keep backend order; disclose tie and unit-stat incompleteness in a quiet note |
| League 11 has a 39-round list, 25-row page, and another long progress list | Keep current controls but compact the round chooser and show only the selected paginated fixture set |
| Organizer overview repeats 4/4 and 6/6 across hero, registration summary, and progress | Keep each fact in the hero and its authoritative detail location; remove duplicate progress only when it repeats the same metric |

## Exact implementation targets after approval

This is a design-only handoff. If approved, apply the refinements incrementally, beginning with Tournament 14, then League 15, then Organizer league views. Candidate existing files are:

- Tournament: `src/views/TournamentDetailsView.vue`, `src/components/tournaments/TournamentPublicTab.vue`, `src/components/tournaments/TournamentBracket.vue`, `src/assets/styles/tournament-details.css`.
- Public league: `src/views/LeagueDetailsView.vue`, `src/components/league-details/LeagueHero.vue`, `LeagueOverview.vue`, `LeagueStandings.vue`, `LeagueMatches.vue`, `LeaguePlayers.vue`, `src/assets/styles/league-details.css`.
- Organizer league: `src/views/organizer/OrganizerLeagueView.vue`, `src/assets/styles/organizer-league-layout.css`, reusing the existing schedule/winner dialogs and registration views.

Make localized CSS/template refinements only; preserve service, routing, scoring logic, standings calculations, lifecycle, API data, and all working organizer operations. The repository already contains modifications outside this new proposal folder; those are not part of this handoff and must not be reset while implementing the approved changes.
