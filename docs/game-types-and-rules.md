# CueBoard game types and rules compatibility

Audit date: 2026-10-30. The Laravel repository at `../cueas` was inspected read-only. The frontend uses the API catalog and scoring profiles as the source of truth. A scoring profile describes how CueBoard stores a result; it does not mean the application adjudicates every rule in the governing-body rulebook.

## Canonical catalog

`GET /api/disciplines` is the only selectable game catalog. Its response provides `id`, `name`, `slug`, `game_type`, `ruleset`, and `scoring_profile`. The frontend preserves those server values and uses localized labels for display. Existing IDs 1–5 and their saved names remain unchanged. The ID is catalog metadata; competition requests use `game_type`, `discipline`, and `ruleset`.

| ID | Display label | API canonical name | Category | Scoring profile and configuration |
| ---: | --- | --- | --- | --- |
| 1 | 8-Ball | `8-Ball (Eight Ball)` | Pool | `rack_based`, rack units, race-to or best-of racks, manual rack winner |
| 2 | 9-Ball | `9-Ball` | Pool | `rack_based`, rack units, race-to or best-of racks, manual rack winner |
| 3 | 10-Ball | `10-Ball` | Pool | `rack_based`, rack units, race-to or best-of racks, manual rack winner |
| 4 | Blackball | `Blackball` | Pool | `rack_based`, rack units, race-to or best-of racks, manual rack winner |
| 5 | 15-Red Snooker | `Snooker` | Snooker | `frame_based`, frame units, race-to or best-of frames, manual frame points or winner |
| 6 | 7-Ball | `7-Ball` | Pool | `rack_based`, manual rack winner; required ruleset string `CueStandings 7-Ball Manual Result v1`; official/manual result entry |
| 7 | Straight Pool (14.1 Continuous) | `Straight Pool (14.1 Continuous)` | Pool | `point_based`, one game unit, race to points; target defaults to 100 and is configurable |
| 8 | One Pocket | `One Pocket` | Pool | `rack_based`, manual points per rack; default rack target 8, configurable |
| 9 | Bank Pool | `Bank Pool` | Pool | `rack_based`, manual points per rack; short 9-ball rack defaults to 5, full 15-ball rack defaults to 8 |
| 10 | Chinese 8-Ball (Heyball) | `Chinese 8-Ball (Heyball)` | Pool | `rack_based`, manual rack winner; required ruleset string `WPA Rules of Heyball effective 2025-08-16` |
| 11 | 6-Red Snooker | `6-Red Snooker` | Snooker | `frame_based`, frame units, manual frame points or winner; `red_count: 6` |
| 12 | 10-Red Snooker | `10-Red Snooker` | Snooker | `frame_based`, frame units, manual frame points or winner; `red_count: 10` |
| 13 | Shoot-Out Snooker | `Shoot-Out Snooker` | Snooker | `timed_frame`, frame units, manual frame points or winner; 600-second match, 15/10-second shot-clock phases, `blue_ball_shootout` tie-break metadata; clock enforcement is unsupported |

The display label `15-Red Snooker` maps to the saved API name `Snooker`; the existing ID 5 is not renamed. Known aliases are deduplicated for display and selection: Straight Pool / 14.1 Continuous, Chinese 8-Ball / Heyball, Snooker / 15-Red Snooker, One Pocket / One-Pocket, and spelling/capitalization variants of numbered games. Blackball remains distinct from American 8-Ball. Aliases do not replace API identifiers.

Generic Pool rulesets remain `World Pool Rules`, `International Rules`, and `Custom Rules`; generic Snooker rulesets remain `World Snooker Rules` and `Custom Rules`. The catalog’s required ruleset overrides those choices for 7-Ball, Heyball, and Shoot-Out. The forms show that required string verbatim.

## Rules and result compatibility by discipline

Official rules define play and officiating. CueBoard’s current match pipeline stores manual rack, point, or frame results using the API profile. Shot-level inputs are descriptive where shown; they do not prove a legal shot or enforce a complete ruleset.

| Game | Governing reference and ruleset | Objective, score, target, fouls, break and clock | CueBoard result support and limits |
| --- | --- | --- | --- |
| **8-Ball** | [WPA World Pool Rules, effective 2026-10-21](https://wpapool.com/wp-content/uploads/2026/10/WPA-Rules-2026-10-21-211.pdf) ([rules index](https://wpapool.com/rules/)) | Fifteen object balls; clear the assigned group of seven, then legally pocket the 8. Match score is racks; configure race-to or odd best-of racks. WPA call-shot, break and foul rules apply. No discipline-specific shot clock is configured. | **Supported after frontend adaptation** for manual rack winners, brackets, standings, results and live score totals. The backend does not validate groups, called pockets, legal 8-ball finish, break legality or fouls. Generic shot logs do not adjudicate them. |
| **9-Ball** | [WPA World Pool Rules, effective 2026-10-21](https://wpapool.com/wp-content/uploads/2026/10/WPA-Rules-2026-10-21-211.pdf) | Nine balls played in ascending order; a legal 9 wins the rack. Match score is racks; race-to or odd best-of racks. WPA break rules, push-out option, ball-in-hand fouls and three-foul loss apply. No clock is configured. | **Supported after frontend adaptation** for manual rack winners and normal match progression. Push-out choice, three-ball break/foul rules, lowest-ball-first and legal 9-ball wins are not enforced. |
| **10-Ball** | [WPA World Pool Rules, effective 2026-10-21](https://wpapool.com/wp-content/uploads/2026/10/WPA-Rules-2026-10-21-211.pdf) | Ten balls played in ascending order; this is call-shot. The 10 wins only when it is the only object ball remaining and the called shot is legal. Match score is racks; race-to or odd best-of racks. WPA break and push-out rules apply. No clock is configured. | **Supported after frontend adaptation** for manual rack winners and progression. The generic shot API does not record a called ball/pocket or verify that the 10 was the legal final ball. An early 10 is never inferred as an automatic win by CueBoard. |
| **7-Ball** | Backend ruleset identifier: `CueStandings 7-Ball Manual Result v1`. The current WPA World Pool Rules reference does not contain a 7-Ball discipline entry; published variants differ. | Seven numbered balls are played under a tournament-declared variant. The winning-ball/pocket, break and foul details must be announced in the event rules. CueBoard does not select a universal pocket rule or shot clock. Rack target is configured by race-to/best-of. | **Supported after frontend adaptation for official manual rack results.** The backend ruleset string identifies this manual-result profile; it does not define or enforce all 7-Ball rules. Detailed shot entry and shared score adjustment are not exposed as a substitute for an official rack ruling. |
| **Straight Pool (14.1 Continuous)** | [WPA World Pool Rules, 14.1 Continuous Pool, effective 2026-10-21](https://wpapool.com/wp-content/uploads/2026/10/WPA-Rules-2026-10-21-211.pdf) | Fifteen balls; each legally called ball is one point. After fourteen balls, fourteen are re-racked and play continues. First to the configured match-point target wins; default target is 100. WPA fouls deduct points and may require negative scores; break rules apply. No clock is configured. | **Supported after frontend adaptation** as manual match points with a single game unit and race-to-points contract. The frontend requires a nonnegative whole score and a winner at the target. CueBoard does not record shot sequence, re-racks, called balls, fouls, or negative adjustments. |
| **One Pocket** | [Official One Pocket Rules, adopted 2021-10-09](https://www.onepocket.org/rules/) | Fifteen balls. Each player is assigned one foot pocket; neutral-pocket balls are spotted and an opponent-pocket ball scores for that opponent. First to eight legally credited balls wins by default. Breaks alternate; the breaker chooses a foot pocket. Foul penalties include a ball owed if none can be spotted. No universal clock is specified. | **Supported after frontend adaptation** as manual points per rack with configurable `unit_target` (default 8). The score service validates the points and rack winner. It does not store assigned pockets, pocketed balls, foul deductions, or owed balls. |
| **Bank Pool** | [WPA World Pool Rules, Bank Pool, effective 2026-10-21](https://wpapool.com/wp-content/uploads/2026/10/WPA-Rules-2026-10-21-211.pdf) | Short rack: nine balls, first to five valid bank shots. Full rack: fifteen balls, first to eight. Only valid called bank shots count. Match score is racks; race-to or odd best-of racks. WPA break and foul rules apply. No clock is configured. | **Supported after frontend adaptation** as manual points per rack. `scoring_options.rack_variant` is `short_9_ball` or `full_15_ball`; `unit_target` defaults to 5 or 8 respectively and can be changed from 1–1000. CueBoard does not capture calls or validate bank-shot paths/fouls. |
| **Blackball** | [WPA World Pool Rules, Blackball, effective 2026-10-21](https://wpapool.com/wp-content/uploads/2026/10/WPA-Rules-2026-10-21-211.pdf) | Fifteen colored balls: red and yellow groups of seven plus the black. Clear the assigned group and legally pocket the black. WPA Blackball is not American 8-Ball; shots are not called and its free-shot/foul rules differ. Match score is racks; race-to or odd best-of racks. | **Supported after frontend adaptation** for manual rack winners and normal progression. Blackball has its own profile and label; CueBoard does not enforce the free-shot or Blackball foul rules. |
| **Chinese 8-Ball (Heyball)** | [WPA Rules of Heyball, effective 2025-08-16](https://wpapool.com/wp-content/uploads/2025/08/250816-Rules-of-Heyball.pdf) | WPA UNITY ball set; clear the assigned group then legally pocket the 8. Match score is racks; race-to or odd best-of racks. The Heyball rulebook allows event-set timing; it describes 45 seconds as typical, not universal. Referee/timing-device and break rules are specific to Heyball. | **Supported after frontend adaptation** for manual rack winners under its independent ruleset. The profile remains distinct from ordinary 8-Ball. The backend has no Heyball shot-clock profile and does not enforce groups, break, fouls, or the 8-ball finish; detailed shot entry is hidden. |
| **15-Red Snooker** | [WPBSA Rules of Snooker and English Billiards, 2024-25 edition released September 2024](https://www.wpbsa.com/rules/) ([rulebook PDF](https://www.wpbsa.com/wp-content/uploads/2198_WPBSA-Rulebook-2024-25.pdf)) | Fifteen reds worth 1; yellow 2, green 3, brown 4, blue 5, pink 6, black 7. Reds and colors alternate, then colors are cleared in ascending order. Match is a configurable race-to or odd best-of frames. WPBSA foul and miss rules apply. | **Supported after frontend adaptation** for manual frame points or winner, frame totals, progression and results. Generic shot logging can add points, but does not enforce the full sequence, color spotting, fouls, miss decisions or break-off legality. |
| **6-Red Snooker** | [WPBSA Rules of Snooker, 2024-25, including “Six Reds Snooker” variation](https://www.wpbsa.com/rules/) | Six reds; standard snooker point values and color sequence. Match is a configurable race-to or odd best-of frames. The WPBSA Six Reds variation limits consecutive foul-and-miss calls to five and sets a warning/choice after the fourth. | **Supported after frontend adaptation** for manual frame results; profile sets `red_count: 6`. The current generic scorer caps the visible red input to remaining reds but does not enforce foul-and-miss sequence or complete Six Reds rules. |
| **10-Red Snooker** | WPBSA Rules of Snooker, 2024-25 for standard values and rules; **no separate universal WPBSA 10-Red rulebook was found** in this audit. Event-specific format rules must be named by the organizer. | Ten reds; standard red/color values and sequence unless the event publishes variations. Match is a configurable race-to or odd best-of frames. Foul rules derive from the selected event ruleset. No clock is assumed. | **Supported after frontend adaptation** for manual frame points or winner; profile sets `red_count: 10`. The red count is used for the UI shot-entry cap, but backend shot validation does not enforce 10-Red rules or foul/miss sequences. |
| **Shoot-Out Snooker** | [WST Taom Shoot Out event page](https://www.wst.tv/shootout/) and [WST event description of match/clock format](https://www.wst.tv/news/2025/december/03/Ford-Ready-For-Blackpool-Cauldron/). Backend ruleset identifier: `World Snooker Shoot Out Rules`. | Ten-minute frame; 15-second shots for the first five minutes and 10 seconds for the last five. Match uses configurable race-to or odd best-of frames. The selected WST format uses a blue-ball shoot-out for a tied frame. A time foul and event tie-break are officiated at the table. | **Supported after frontend adaptation for manual frame results**. Tied frame completion sends the required `win_reason: "blue_ball_shootout"`. The form and scoring screen show timing metadata, but the server does not run a clock, call time fouls, or adjudicate the blue-ball shoot-out. Shared quick scoring and detailed shot entry are hidden. |

## Competition settings and payload

Both Create Tournament and Create League load the same API catalog, keep API IDs/names on edit, localize Pool/Snooker and discipline labels, and display only the selected profile’s relevant match settings.

- Rack and frame profiles accept `win_condition_type: race_to` or `best_of`. Best-of must be an odd positive integer within the API’s range.
- Straight Pool requires `win_condition_type: race_to`; `race_to` is a points target and its unit is a single `game`, not a rack race.
- One Pocket accepts `scoring_options: { "unit_target": 8 }` by default; target range is 1–1000.
- Bank Pool accepts `scoring_options: { "rack_variant": "short_9_ball", "unit_target": 5 }` or `{ "rack_variant": "full_15_ball", "unit_target": 8 }`; target range is 1–1000.
- Other profiles omit scoring options. Exact ruleset strings required by API profiles are submitted unchanged.
- When editing a historical profile with unchanged `game_type` and `discipline`, the frontend omits those unchanged identifiers from PATCH requests. It retains saved values that are not in the latest catalog and does not silently convert them.

Example Bank Pool request fragment:

```json
{
  "game_type": "Pool",
  "discipline": "Bank Pool",
  "ruleset": "World Pool Rules",
  "win_condition_type": "race_to",
  "race_to": 7,
  "scoring_options": {
    "rack_variant": "full_15_ball",
    "unit_target": 8
  }
}
```

The form submits these confirmed backend fields; it does not send a frontend-invented profile ID. On edit, competition resources return profile and option data so the form can restore Bank Pool variant/target, One Pocket target and Shoot-Out metadata.

## Match and workflow compatibility

The backend profile layer reuses existing match units and result pipeline. It does not create thirteen match implementations.

| Workflow | Compatibility | Evidence / boundary |
| --- | --- | --- |
| Tournament creation | Supported | Catalog-driven selection, profile-specific rulesets/settings, ruleset and target validation, canonical API identifiers |
| League creation | Supported | Same catalog and profile rules; round-robin league contract retained |
| Edit and reload | Supported | API profile/options are mapped back into the form; historical identifiers are preserved and unchanged legacy selections can be saved without resubmitting them |
| Fixture generation and match creation | Supported by existing backend | Fixtures are generated from the competition format and participants; match rows inherit the competition profile for scoring |
| Match start | Supported by profile-aware backend | Scoring resource loads the configured unit/target state; no frontend name-based scoring map is required |
| Match score input and validation | Supported after frontend adaptation | Organizer score UI handles rack winner, manual point unit, point-based game, frame points, and Shoot-Out tie reason using existing unit score/complete endpoints. Backend validates manual result shape and target. It does not verify governing-body play rules. |
| Match completion and winner | Supported by shared backend pipeline | Profile result is checked before existing match winner, progression, tournament result, and league standings logic is applied |
| Tournament progression and league standings | Supported by existing backend | Both consume the completed match winner; no new discipline-specific bracket or standings algorithm is used |
| Realtime update | Score sync supported | `MatchScoreUpdated` continues to send score/revision only. REST scoring resources carry persisted profile/options. Realtime transport does not enforce scoring rules. |
| Advanced / shot scoring | Limited, profile-gated | Generic shot logging remains available only where the current API and UI model can accept it. Shot logs are explicitly described as manual/non-adjudicating. Straight Pool, One Pocket, Bank Pool, 7-Ball manual-officiated, Heyball’s required profile and Shoot-Out do not expose generic shot controls. |
| Shared / standalone quick scoring | Profile-gated | Disabled for `point_based`, `manual_unit_points`, and `timed_frame` profiles (Straight Pool, One Pocket, Bank Pool, Shoot-Out). Other rack/frame manual-winner profiles can use the existing shared score draft. |
| Reopen and score correction | Limited by backend contract | Score corrections are available for the current in-progress unit. Completed matches cannot be reopened through the inspected API. This frontend change does not invent a reopen flow. |

### Compatibility classification

All thirteen disciplines are **supported after frontend adaptation for the backend’s configured manual-result model**. None is claimed as fully rules-enforced by CueBoard. The generic shot APIs do not represent full group assignment, call-shot legality, pocket assignment, owed-ball accounting, foul-and-miss sequences, event shot clocks, or referee decisions. The UI avoids shot controls for profiles where the existing abstraction would imply unsupported tracking and states the limits where generic shot entry remains available.

## Verification and remaining limits

Verified in the frontend source: profile normalization from `/api/disciplines`; all thirteen catalog rows and Pool/Snooker grouping; alias deduplication; exact required rulesets; create and edit serialization for both forms; point-target and manual-unit target validation; profile-based shared scoring gates; manual winner completion eligibility including bank variants and Shoot-Out tie-break selection; and localized form settings.

Frontend unit tests and the production build are run as part of this change. They do not establish backend execution, a live database migration, full legal-shot compliance, or end-to-end Reverb/fixture/standings behavior. The Laravel backend is read-only here; its backend tests were not run or modified. The backend team has no pending contract work for the currently documented scoring profiles. Full rule adjudication, an authoritative Shoot-Out clock, or One Pocket pocket/owed-ball tracking would require further backend/domain work before those features can be claimed.
