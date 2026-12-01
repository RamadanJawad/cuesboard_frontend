import { getTimeZoneIds } from '../constants/timeZones.js';

function humanizeTimeZoneId(timeZone) {
  if (timeZone === 'UTC') return 'UTC';
  return timeZone.split('/').at(-1).replaceAll('_', ' ');
}

export function getTimeZoneLabel(timeZone) {
  if (timeZone === 'UTC') return 'UTC';
  const city = humanizeTimeZoneId(timeZone);
  return `${city} (${timeZone})`;
}

export function getTimeZoneOptions() {
  return getTimeZoneIds().map((value) => ({ value, label: getTimeZoneLabel(value) }));
}
