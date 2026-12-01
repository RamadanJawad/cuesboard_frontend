export const DEFAULT_REGION = Object.freeze({
  countryCode: 'OM',
  countryIso3: 'OMN',
  countryName: 'Oman',
  countryNameAr: 'سلطنة عُمان',
  phoneCode: '+968',
  currency: 'OMR',
  currencyName: 'Omani Rial',
  timezone: 'Asia/Muscat',
  city: 'Muscat',
  flagEmoji: '🇴🇲',
});

function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase();
}

function hasValue(value) {
  return value !== null && value !== undefined && String(value).trim() !== '';
}

export function findCountryByIdentity(countries, identity = {}) {
  const items = Array.isArray(countries) ? countries : [];
  const iso2 = String(identity.iso2 ?? identity.countryCode ?? '').trim().toUpperCase();
  const iso3 = String(identity.iso3 ?? identity.countryIso3 ?? '').trim().toUpperCase();
  const id = identity.id ?? identity.countryId;
  const name = normalize(identity.name ?? identity.countryName ?? identity.country);

  if (iso2) {
    const match = items.find((country) => String(country?.iso2 || '').toUpperCase() === iso2);
    if (match) return match;
  }
  if (iso3) {
    const match = items.find((country) => String(country?.iso3 || '').toUpperCase() === iso3);
    if (match) return match;
  }
  if (hasValue(id)) {
    const match = items.find((country) => String(country?.id) === String(id));
    if (match) return match;
  }
  if (name) {
    const match = items.find((country) => normalize(country?.name) === name);
    if (match) return match;
  }
  return null;
}

export function findDefaultCountry(countries) {
  return findCountryByIdentity(countries, {
    iso2: DEFAULT_REGION.countryCode,
    iso3: DEFAULT_REGION.countryIso3,
    name: DEFAULT_REGION.countryName,
  }) || (Array.isArray(countries)
    ? countries.find((country) => normalize(country?.name) === normalize(DEFAULT_REGION.countryNameAr)) || null
    : null);
}

/** Keep any existing selection; otherwise use the saved organizer preference or Oman. */
export function resolveInitialCountry(countries, current = {}, preferred = {}) {
  const currentHasSelection = [
    current.countryId,
    current.countryCode,
    current.countryIso3,
    current.countryName,
    current.country,
  ].some(hasValue);

  if (currentHasSelection) return findCountryByIdentity(countries, current);
  return findCountryByIdentity(countries, preferred) || findDefaultCountry(countries);
}

export function resolveInitialTimeZone(current, preferred) {
  if (hasValue(current)) return String(current);
  return hasValue(preferred) ? String(preferred) : DEFAULT_REGION.timezone;
}
