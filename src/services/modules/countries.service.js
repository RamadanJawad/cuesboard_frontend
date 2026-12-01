import { apiClient } from '../api/client';

function normalizeCoordinate(value, min, max) {
  if (value === null || value === undefined || value === '') return null;
  const coordinate = Number(value);
  return Number.isFinite(coordinate) && coordinate >= min && coordinate <= max ? coordinate : null;
}

export const countriesService = {
  async list() {
    // The countries list is public, so don't attach the current user's token.
    const response = await apiClient.get('/api/countries', {}, { token: '' });
    const countries = response?.data;
    if (!Array.isArray(countries)) throw new Error('The countries response was invalid.');
    return countries
      .filter((country) => country && country.id != null && country.name && country.iso2)
      .map((country) => ({
        id: country.id,
        name: String(country.name),
        iso2: String(country.iso2).toUpperCase(),
        iso3: country.iso3 ? String(country.iso3).toUpperCase() : '',
        flagEmoji: country.flag_emoji || '',
        lat: normalizeCoordinate(country.lat ?? country.latitude, -90, 90),
        lng: normalizeCoordinate(country.lang ?? country.lng ?? country.longitude, -180, 180),
      }));
  },
};
