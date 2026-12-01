# Players tab — approved public roster reference

## Endpoint and shape

`GET /api/competitions/{competitionId}/players?page=1&per_page=20`; Postman permits per_page 1–50/default20 and page>=1/default1. Standard paginator is under `data`.

The endpoint deliberately returns only **approved** League participants. Player row fields: `id`, `name`, `image`, `city`, `country {id,name,iso2,flag_emoji}`, `international_rank`, `cue_rank`. The mapper accepts `name` or `full_name` for player naming, but Postman’s competition roster example uses `name`.

`LeaguePlayers.vue` displays name/avatar, city, country, international rank and CueArena rank. Null image→initial avatar; city/country/ranks→em dash. Search matches name+city+country and Country options are derived from the currently loaded page only. Search and country filtering are local component filters; they are not API query params and do not request all pages. Pagination is API-backed and page controls are shown for >1 page.

## States and exact limits

| State | Current behavior / supported evidence |
|---|---|
| No approved players | Empty message says player profiles are unavailable. It does not distinguish no registrations from hidden/unavailable profiles. |
| One/many/full approved roster | Table plus paginator; total is approved roster count, not capacity. League 15 verified has 4 approved players. |
| Many pages | Previous/next API pagination. Users see current page in table, not all players at once. League 11 players resource was not captured here; League 11 has 40 standings/approved players according to prior API evidence in source audit. |
| Search with results / no results | Local current-page search; no-match message. Search resets neither route query nor API page. |
| Country filter | Select includes countries from current page, so country on another page is not offered until that page loads. Current client does not combine server filters. |
| Avatar present/missing | image rendered when truthy; otherwise initials. League 15 row image is null in verified API capture. |
| City/country/ranks missing or zero | Null/empty displays em dash; numeric rank 0 is not null and renders 0. No rank is inferred from roster order. |
| Long names | Table uses nowrap and horizontal scroll (minimum width 620px). No name truncation specified by template. |

### Registration states not in this response

Pending, rejected, invited, payment pending/paid/failed, registration timestamps, email, player account data and pending/rejected counts are omitted by contract. A zero-length approved roster does **not** prove nobody has requested to join. Do not invent pending counts from `max_players - total` or display approval status per row.

**VERIFIED LIVE DATA**: League 15 roster is not copied into this subpackage; League standings/matches embed approved Player summaries with equivalent public profile fields. The Postman `list approved Competition players` response is a contract example (one Morgan Chen row, total 5), not live data. An empty paginator example is synthetic.
