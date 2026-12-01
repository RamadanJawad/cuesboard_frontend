# Shared Hero

Source: TournamentDetailsView.vue, tournaments.service.js, CompetitionProcessStatus.vue, CroppedImage.vue.

## Fields, rendering, and fallback

| API field | Current normalized field | Display / condition | Missing-data behavior |
|---|---|---|---|
| name | title | Main title | Empty string; heading can be blank. Long title wraps; no truncation in detail template. |
| description | description | Hero paragraph, if truthy; maximum two lines in current CSS | Hidden when absent/empty. Full value remains available to Overview About if nonempty. |
| cover | cover | Hero image and Overview prize-card background when truthy | CroppedImage still renders in Hero with empty src; no explicit designed placeholder. Overview prize image is hidden. Treat missing cover as a real state. |
| process_status | processStatus | Lifecycle badge via shared status mapping | Missing/unknown enum hides the badge. Do not derive from dates. |
| start_date, end_date | startAt, detail.endAt | Localized date range | Missing start gives Date TBC; missing end shows start only. Invalid date may render blank. |
| country, city | playedInCountry, location | Location chip | Joins nonempty city/country; both missing yields empty text in an always-rendered metadata slot. Country object or string is accepted. |
| max_players | detail.maxPlayers | Maximum capacity chip when truthy | Missing/zero hides chip; Hero does not show approved player count. |
| organizer.name, organizer.logo | organizer.name/logo | Organizer identity | Missing logo uses initials from name. Missing name leaves blank label. |
| game_type, discipline | gameType, discipline | Chips when truthy | Each omitted independently. |
| format | detail.format.title / format | Display label; underscore-separated raw value becomes title words | Hidden if empty. |
| entry_fee, currency | detail.entryFee | Fee chip if parsed amount not null; amount uses 2 decimals plus API currency code | Zero visible as 0.00 plus currency. Null hidden. No currency conversion. |
| prize_pool, currency | detail.prizePool | Prize chip if amount not null | Zero visible; null hidden in Hero. |
| id | tournament.id | Share action builds public link | Missing identity should not render a detail page; share has no fallback. |

Process badge labels: waiting_registration → Registration Phase; match_generated → Matches Generated; in_progress → In Progress; completed → Completed; cancelled → Cancelled. Persisted publication status is not displayed here.

## Representative Hero scenarios

| State | Data variation | Expected current presentation |
|---|---|---|
| Long name / description | Long name; description beyond two lines | Name wraps; Hero description clamps at two lines. About text is not clamped by this Hero rule. |
| Published, waiting registration | process_status=waiting_registration | Registration Phase badge; registration dates do not change this label. |
| Generated / live / completed / cancelled | Corresponding exact process_status | Badge changes; other content depends on optional fields. |
| No cover | cover=null or empty | No deliberate fallback asset; surface shows empty-image behavior. |
| No organizer logo | organizer.logo=null | Initials mark appears. |
| Different disciplines/formats | game_type, discipline, format | Independent chips; do not infer discipline from tags. |
| Partial dates | start_date exists, end_date=null | Single start date, no invented range. |
| Fee/prize absent or free | entry_fee/prize_pool null vs "0.00" and currency=EGP | Null chip hidden; zero displays amount and currency. |
| Extra metadata | tags, visibility, registration_type, break_format, ruleset, rounds, win condition | Not rendered in Hero except game type, discipline, format, entry fee, prize pool, max players, date/location. |

## Synthetic Hero input

~~~json
{
  "name": "Open Championship — Long Event Name",
  "description": "A deliberately long description used to exercise the two-line Hero clamp.",
  "cover": null,
  "process_status": "waiting_registration",
  "start_date": "2027-05-12",
  "end_date": null,
  "city": "Cairo",
  "country": {"name": "Egypt", "iso2": "EG"},
  "max_players": 64,
  "game_type": "Pool",
  "discipline": "10-Ball",
  "format": "single_elimination",
  "entry_fee": "0.00",
  "prize_pool": null,
  "currency": "EGP",
  "organizer": {"name": "CueArena Club", "logo": null}
}
~~~

SYNTHETIC SCENARIO — BASED ON VERIFIED API CONTRACT. It demonstrates optional-field behavior; it is not a captured response.
