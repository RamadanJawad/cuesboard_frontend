export const MAX_ESTIMATED_MATCH_DURATION = 260;
export const MAX_ESTIMATED_MATCH_HOURS = 12;

export function normalizeEstimatedMatchDuration(value, type) {
  if (value === '' || value == null) {
    return { value: value ?? '', type: ['hour', 'minute'].includes(type) ? type : '' };
  }

  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return { value: '', type: ['hour', 'minute'].includes(type) ? type : '' };
  }

  const normalizedValue = Math.min(MAX_ESTIMATED_MATCH_DURATION, Math.max(1, Math.trunc(numericValue)));
  const normalizedType = normalizedValue > MAX_ESTIMATED_MATCH_HOURS
    ? 'minute'
    : ['hour', 'minute'].includes(type) ? type : '';

  return { value: normalizedValue, type: normalizedType };
}
