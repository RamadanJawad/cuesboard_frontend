import { IANA_TIME_ZONE_IDS } from './ianaTimeZoneIds.js';

const DEFAULT_TIME_ZONE = 'UTC';

function detectLocalTimeZone() {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!timeZone) return DEFAULT_TIME_ZONE;
    // Validate the detected identifier before using it as a select option value.
    new Intl.DateTimeFormat('en', { timeZone });
    return timeZone;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

/** Return the user's browser time zone, with UTC as a safe fallback. */
export function getLocalTimeZone() {
  return detectLocalTimeZone();
}

/** Return the canonical IANA time zones supported by the current runtime. */
export function getTimeZoneIds() {
  let supported = IANA_TIME_ZONE_IDS;
  if (typeof Intl.supportedValuesOf === 'function') {
    try {
      supported = Intl.supportedValuesOf('timeZone');
    } catch {
      // Keep a full bundled IANA list if the runtime exposes an incomplete Intl API.
    }
  }

  return [...new Set([DEFAULT_TIME_ZONE, detectLocalTimeZone(), ...supported])].sort((a, b) => a.localeCompare(b));
}

function offsetLabel(timeZone) {
  if (timeZone === DEFAULT_TIME_ZONE) return 'UTC';

  try {
    const part = new Intl.DateTimeFormat('en', {
      timeZone,
      timeZoneName: 'longOffset',
    }).formatToParts(new Date()).find(({ type }) => type === 'timeZoneName');
    const offset = part?.value?.replace(/^GMT/, 'UTC');
    return offset && offset !== 'UTC' ? offset : '';
  } catch {
    return '';
  }
}

function locationLabel(timeZone) {
  const parts = timeZone.split('/');
  const city = parts.at(-1).replaceAll('_', ' ');
  const region = parts.length > 2 ? parts.at(-2).replaceAll('_', ' ') : '';
  return region ? `${city} (${region})` : city;
}

/** Build concise, grouped option labels while preserving the IANA ID as value. */
export function getTimeZoneGroups() {
  const groups = new Map();

  for (const timeZone of getTimeZoneIds()) {
    const groupName = timeZone.includes('/') ? timeZone.split('/')[0] : 'UTC';
    if (!groups.has(groupName)) groups.set(groupName, []);
    const offset = offsetLabel(timeZone);
    groups.get(groupName).push({
      value: timeZone,
      label: [locationLabel(timeZone), offset].filter(Boolean).join(' · '),
    });
  }

  return [...groups.entries()].map(([label, options]) => ({
    label,
    options: options.sort((a, b) => a.label.localeCompare(b.label)),
  }));
}
