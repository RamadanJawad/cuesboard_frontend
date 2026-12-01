export function isValidIanaTimeZone(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value.trim() }).format(0);
    return true;
  } catch {
    return false;
  }
}

export function competitionDurationMinutes(competition = {}) {
  const rawValue = competition.estimated_match_value ?? competition.estimatedMatchValue;
  const type = String(competition.estimated_match_type ?? competition.estimatedMatchType ?? '').toLowerCase();
  const value = Number(rawValue);
  if (!Number.isInteger(value) || value < 1) return null;
  const minutes = type === 'hour' && value <= 12
    ? value * 60
    : type === 'minute' && value <= 60
      ? value
      : null;
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 720 ? minutes : null;
}

export function isValidLocalDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function serializeCompetitionLocalDateTime(date, time, timeZone) {
  if (!isValidIanaTimeZone(timeZone)) throw new Error('A valid Competition time zone is required.');
  if (!isValidLocalDate(date)) throw new Error('Enter a valid match date.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(time || ''))) throw new Error('Enter a valid match time.');
  return `${date} ${time}:00`;
}
