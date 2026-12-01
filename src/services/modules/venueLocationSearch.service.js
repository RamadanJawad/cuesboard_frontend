const searchEndpoint = import.meta.env.VITE_LOCATION_SEARCH_URL || 'https://photon.komoot.io/api/';
const remoteResultCache = new Map();
const CACHE_LIMIT = 100;
const RESULT_LIMIT = 6;

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .trim();
}

function validCoordinates(lat, lng) {
  return lat !== null && lat !== undefined && lat !== '' && lng !== null && lng !== undefined && lng !== ''
    && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
    && Number(lat) >= -90 && Number(lat) <= 90
    && Number(lng) >= -180 && Number(lng) <= 180;
}

function venueSuggestion(venue, query) {
  if (!validCoordinates(venue.lat, venue.lng)) return null;
  const name = String(venue.name || '').trim();
  const address = [venue.address, venue.city, venue.country].filter(Boolean).join(', ');
  const searchableText = normalize(`${name} ${venue.address} ${venue.city} ${venue.country}`);
  const normalizedName = normalize(name);
  const normalizedCity = normalize(venue.city);
  const score = normalizedName === query || normalizedCity === query
    ? 0
    : normalizedName.startsWith(query) ? 1
      : searchableText.includes(query) ? 2 : 3;

  return {
    id: `venue:${venue.id}`,
    name,
    description: address,
    lat: Number(venue.lat),
    lng: Number(venue.lng),
    score,
  };
}

function localVenueSuggestions(query, venues) {
  return venues
    .map((venue) => venueSuggestion(venue, query))
    .filter((suggestion) => suggestion && normalize(`${suggestion.name} ${suggestion.description}`).includes(query))
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name))
    .slice(0, RESULT_LIMIT);
}

function featureSuggestion(feature, index) {
  const properties = feature?.properties || {};
  const coordinates = feature?.geometry?.coordinates || [];
  const lng = Number(coordinates[0]);
  const lat = Number(coordinates[1]);
  if (!validCoordinates(lat, lng)) return null;

  const street = [properties.housenumber, properties.street].filter(Boolean).join(' ');
  const locality = properties.city || properties.town || properties.village || properties.municipality || properties.district || properties.county;
  const name = String(properties.name || locality || street || properties.state || properties.country || '').trim();
  if (!name) return null;

  const description = [...new Set([
    street,
    properties.district,
    locality,
    properties.state,
    properties.postcode,
    properties.country,
  ].filter(Boolean))]
    .filter((part) => normalize(part) !== normalize(name))
    .join(', ');

  return {
    id: `photon:${properties.osm_type || 'place'}:${properties.osm_id || index}:${lat.toFixed(5)}:${lng.toFixed(5)}`,
    name,
    description,
    lat,
    lng,
  };
}

function mergeSuggestions(local, remote) {
  const results = [...local];
  const seen = new Set(local.map(({ lat, lng }) => `${lat.toFixed(4)}:${lng.toFixed(4)}`));
  for (const suggestion of remote) {
    const key = `${suggestion.lat.toFixed(4)}:${suggestion.lng.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(suggestion);
    if (results.length >= RESULT_LIMIT) break;
  }
  return results;
}

async function searchPhoton(query, { signal, language, bias } = {}) {
  const biasKey = validCoordinates(bias?.lat, bias?.lng) ? `${Number(bias.lat).toFixed(2)}:${Number(bias.lng).toFixed(2)}` : '';
  const key = `${language || ''}:${normalize(query)}:${biasKey}`;
  if (remoteResultCache.has(key)) return remoteResultCache.get(key);

  const url = new URL(searchEndpoint, window.location.origin);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(RESULT_LIMIT));
  if (language) url.searchParams.set('lang', language);
  if (validCoordinates(bias?.lat, bias?.lng)) {
    url.searchParams.set('lat', String(bias.lat));
    url.searchParams.set('lon', String(bias.lng));
    url.searchParams.set('zoom', '7');
    url.searchParams.set('location_bias_scale', '0.15');
  }

  const response = await fetch(url, { signal, headers: { Accept: 'application/geo+json, application/json' } });
  if (!response.ok) throw new Error(`Location search failed with status ${response.status}`);
  const data = await response.json();
  const suggestions = (data.features || [])
    .map(featureSuggestion)
    .filter(Boolean)
    .slice(0, RESULT_LIMIT);

  remoteResultCache.set(key, suggestions);
  if (remoteResultCache.size > CACHE_LIMIT) remoteResultCache.delete(remoteResultCache.keys().next().value);
  return suggestions;
}

export async function searchVenueLocations(query, venues = [], { signal, language, bias, onLocalResults } = {}) {
  const term = String(query || '').trim();
  if (term.length < 2) return { results: [], unavailable: false };

  const local = localVenueSuggestions(normalize(term), venues);
  onLocalResults?.(local);

  try {
    const remote = await searchPhoton(term, { signal, language, bias });
    return { results: mergeSuggestions(local, remote), unavailable: false };
  } catch (error) {
    if (signal?.aborted || error?.name === 'AbortError') throw error;
    return { results: local, unavailable: true };
  }
}
