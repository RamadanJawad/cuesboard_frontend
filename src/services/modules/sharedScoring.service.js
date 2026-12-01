import { apiConfig } from '../api/config.js';
import { ApiError } from '../api/client.js';
import { normalizeApiMediaUrls } from '../api/media.js';
import { rebrandDisplayText } from '../../utils/rebrandDisplayText.js';

export function isScoringCapabilityToken(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);
}

export function readScoringCapabilityFromLocation(location) {
  const fragment = typeof location?.hash === 'string' ? location.hash.slice(1) : '';
  return isScoringCapabilityToken(fragment) ? fragment : '';
}

export function clearScoringCapabilityFragment(history, location) {
  if (!history?.replaceState || !location) return;
  history.replaceState(history.state, '', String(location.pathname || '') + String(location.search || ''));
}

export function createSharedScoringTransport({
  baseUrl = apiConfig.baseUrl,
  fetchImpl = (...args) => globalThis.fetch(...args),
} = {}) {
  const mediaBaseUrl = new URL(baseUrl).origin;

  async function request(method, path, token, body) {
    if (!isScoringCapabilityToken(token)) {
      throw new ApiError(401, { message: 'A valid scoring link is required.' });
    }

    const headers = {
      Accept: 'application/json',
      Authorization: 'Scoring ' + token,
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response;
    try {
      response = await fetchImpl(new URL(path, baseUrl), {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
      });
    } catch (error) {
      throw error;
    }

    const payload = normalizeApiMediaUrls(rebrandDisplayText(await response.json().catch(() => null)), '', mediaBaseUrl);
    if (!response.ok) throw new ApiError(response.status, payload);
    if (payload?.success !== 1 || !payload?.data || typeof payload.data !== 'object') {
      throw new ApiError(payload?.code || 400, payload || { message: 'The scoring service returned an invalid response.' });
    }
    return payload.data;
  }

  return {
    get: (token) => request('GET', '/api/shared-scoring', token),
    submit: (token, body) => request('POST', '/api/shared-scoring/score', token, body),
    complete: (token, body) => request('POST', '/api/shared-scoring/complete', token, body),
  };
}

export const sharedScoringService = createSharedScoringTransport();
