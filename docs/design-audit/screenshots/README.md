# Browser screenshot capture notes

The following current screens were opened in the running app and captured in the browser during the 2026-10-17 audit. The computer-use screenshot API returned images inline in its tool output, but it did not provide a filesystem save/export path. This directory therefore records which screens were visually inspected; it does not contain image files. Do not treat the older `cue/*.png` files in the project as current screenshots: those are dated September 2026 and were not copied into this handoff.

## Current browser captures observed inline

| Suggested image name | Route/state | Theme/locale | Viewport |
|---|---|---|---|
| `tournaments-list-desktop-dark` | `/tournaments`, listing cards and filters | Dark, English | Default desktop |
| `tournament-14-overview-dark` | `/tournaments/14`, completed/results overview | Dark, English | Default desktop |
| `tournament-14-bracket-dark` | `/tournaments/14?tab=bracket` | Dark, English | Default desktop; full page captured inline |
| `tournament-14-matches-dark` | `/tournaments/14?tab=matches` | Dark, English | Default desktop; full page captured inline |
| `tournament-14-players-dark` | `/tournaments/14?tab=players` | Dark, English | Default desktop; full page captured inline |
| `tournament-14-schedule-dark` | `/tournaments/14?tab=schedule` | Dark, English | Default desktop; full page captured inline |
| `leagues-list-desktop-dark` | `/leagues`, both live league cards | Dark, English | Default desktop |
| `leagues-list-desktop-light` | `/leagues`, same records | Light, English | Default desktop |
| `leagues-list-arabic-rtl` | `/leagues`, same records | Light, Arabic | Default desktop; mixed translated/English values visible |
| `league-15-overview-dark` | `/leagues/15?tab=overview` | Dark, English | Default desktop; full page captured inline |
| `league-15-standings-dark` | `/leagues/15?tab=standings` | Dark, English | Default desktop; full page captured inline |
| `league-15-matches-dark` | `/leagues/15?tab=matches` | Dark, English | Default desktop; full page captured inline |
| `league-15-players-dark` | `/leagues/15?tab=players` | Dark, English | Default desktop; full page captured inline |
| `organizer-dashboard-dark` | `/organizer` | Dark, English | Default desktop; signed-in organizer workspace |
| `organizer-tournaments-list-dark` | `/organizer/tournaments` | Dark, English | Default desktop |
| `organizer-leagues-list-dark` | `/organizer/leagues` | Dark, English | Default desktop |
| `organizer-tournament-14-overview-dark` | `/organizer/tournaments/14` | Dark, English | Default desktop; full page captured inline |
| `organizer-tournament-14-matches-dark` | `/organizer/tournaments/14/matches` | Dark, English | Default desktop; full page captured inline |
| `organizer-tournament-14-registrations-dark` | `/organizer/tournaments/14/players` | Dark, English | Default desktop; full page captured inline |
| `organizer-tournament-14-bracket-dark` | `/organizer/tournaments/14/seeding` | Dark, English | Generated Winners/Losers bracket; winner-only nodes showed dash scores |
| `organizer-league-15-overview-dark` | `/organizer/leagues/15` | Dark, English | Default desktop; full page captured inline |
| `organizer-league-15-standings-dark` | `/organizer/leagues/15/standings` | Dark, English | Default desktop; full page captured inline |
| `organizer-league-15-matches-dark` | `/organizer/leagues/15/matches` | Dark, English | Default desktop; full page captured inline |
| `organizer-league-15-registrations-dark` | `/organizer/leagues/15/players` | Dark, English | Default desktop; registration rows inspected |
| `organizer-league-11-matches-first-page-dark` | `/organizer/leagues/11/matches` | Dark, English | Default desktop; first 25 of 780 rows and 39 rounds |
| `organizer-match-schedule-dialog` | `/organizer/leagues/11/matches`, Schedule Match dialog | Dark, English | Venue/table/date/start-time form opened and closed without saving |

The requested mobile viewport was attempted through the browser viewport capability, but the browser still reported `window.innerWidth=1280` and `innerHeight=720`; no mobile layout claim is made. Tablet width was not verified. Screenshots were visually inspected at the default desktop size only. Theme and Arabic locale inspection was completed, then the browser was restored to English/dark/default sizing.

**Designer follow-up needed:** capture/export these same current routes as named image files from a browser session that supports filesystem screenshot export. The inline captures establish that the route was visited and visual state inspected, but are not downloadable handoff assets.
