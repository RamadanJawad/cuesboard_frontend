const NON_DISPLAY_VALUE_KEY = /(?:token|secret|password|email|url|uri|slug|route|path|file|image|avatar|logo|icon|id|key|code)$/i;

function replaceBrand(value) {
  return value
    .replace(/\bCUEARENA\b/g, 'CueBoard')
    .replace(/\bCueArena\b/g, 'CueBoard')
    .replace(/\bCUESTANDINGS\b/g, 'CueBoard')
    .replace(/\bCueStandings\b/g, 'CueBoard');
}

/** Rebrands display copy from API payloads while preserving identifiers and links. */
export function rebrandDisplayText(value, key = '') {
  if (typeof value === 'string') {
    if (NON_DISPLAY_VALUE_KEY.test(key) || /^(?:[a-z][a-z\d+.-]*:\/\/|mailto:)|^[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(value)) return value;
    return replaceBrand(value);
  }

  if (Array.isArray(value)) return value.map((item) => rebrandDisplayText(item, key));
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(Object.entries(value).map(([childKey, childValue]) => [
    childKey,
    rebrandDisplayText(childValue, childKey),
  ]));
}
