/** Return only explicitly supplied, finite counts. Zero is a known value. */
export function knownCounts(source, keys) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null;

  const entries = keys.flatMap((key) => {
    if (!Object.hasOwn(source, key) || source[key] == null) return [];
    if (typeof source[key] !== 'number' && typeof source[key] !== 'string') return [];
    if (typeof source[key] === 'string' && source[key].trim() === '') return [];
    const value = Number(source[key]);
    return Number.isFinite(value) ? [[key, value]] : [];
  });

  return entries.length ? Object.fromEntries(entries) : null;
}
