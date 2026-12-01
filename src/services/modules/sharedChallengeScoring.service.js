import { apiConfig } from '../api/config.js';
import { ApiError } from '../api/client.js';
import { normalizeApiMediaUrls } from '../api/media.js';
import { rebrandDisplayText } from '../../utils/rebrandDisplayText.js';

const validToken = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);

export function createSharedChallengeScoringTransport({
  baseUrl = apiConfig.baseUrl,
  fetchImpl = (...args) => globalThis.fetch(...args),
} = {}) {
  const mediaBaseUrl = new URL(baseUrl).origin;

  async function request(method, path, challengeId, token, body) {
    if (!validToken(token)) throw new ApiError(401, { message: 'A valid Challenge scoring link is required.' });
    if (!challengeId || !/^\d+$/.test(String(challengeId))) throw new ApiError(404, { message: 'This Challenge is unavailable.' });
    const headers = { Accept: 'application/json', Authorization: `Scoring ${token}` };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetchImpl(new URL(path, baseUrl), {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    const payload = normalizeApiMediaUrls(
      rebrandDisplayText(await response.json().catch(() => null)),
      '',
      mediaBaseUrl,
    );
    if (!response.ok) throw new ApiError(response.status, payload);
    if (payload?.success !== 1 || !payload?.data || typeof payload.data !== 'object') {
      throw new ApiError(payload?.code || 400, payload || { message: 'The Challenge scoring service returned an invalid response.' });
    }
    return payload.data;
  }

  const base = (challengeId) => `/api/shared-challenge-scoring/${encodeURIComponent(challengeId)}`;
  return {
    get: (challengeId, token) => request('GET', base(challengeId), challengeId, token),
    startUnit: (challengeId, token, body) => request('POST', `${base(challengeId)}/units`, challengeId, token, body),
    updateUnitScore: (challengeId, unitId, token, body) => request('PATCH', `${base(challengeId)}/units/${encodeURIComponent(unitId)}/score`, challengeId, token, body),
    recordShot: (challengeId, unitId, token, body) => request('POST', `${base(challengeId)}/units/${encodeURIComponent(unitId)}/shots`, challengeId, token, body),
    undoShot: (challengeId, unitId, token, body) => request('POST', `${base(challengeId)}/units/${encodeURIComponent(unitId)}/shots/undo`, challengeId, token, body),
    completeUnit: (challengeId, unitId, token, body) => request('POST', `${base(challengeId)}/units/${encodeURIComponent(unitId)}/complete`, challengeId, token, body),
    adjustScore: (challengeId, token, body) => request('POST', `${base(challengeId)}/score-adjustments`, challengeId, token, body),
  };
}

export const sharedChallengeScoringService = createSharedChallengeScoringTransport();
