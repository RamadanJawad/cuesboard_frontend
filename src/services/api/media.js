import { apiConfig } from './config.js';

const MEDIA_FIELD = /(^|_)(image|cover|avatar|logo|photo|thumbnail|banner|proof|media)(?:_(?:url|path|src))?$/i;
const ABSOLUTE_URL = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

function resolveMediaUrl(value, mediaBaseUrl) {
  if (typeof value !== 'string' || !value.trim() || ABSOLUTE_URL.test(value.trim())) return value;
  try {
    return new URL(value.trim(), `${mediaBaseUrl}/`).href;
  } catch {
    return value;
  }
}

/** Resolve relative API media fields at the backend origin, without adding /api. */
export function normalizeApiMediaUrls(value, fieldName = '', mediaBaseUrl = apiConfig.mediaBaseUrl) {
  if (Array.isArray(value)) return value.map((item) => normalizeApiMediaUrls(item, '', mediaBaseUrl));
  if (!value || typeof value !== 'object') {
    return MEDIA_FIELD.test(fieldName) ? resolveMediaUrl(value, mediaBaseUrl) : value;
  }

  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key,
    normalizeApiMediaUrls(item, key, mediaBaseUrl),
  ]));
}
