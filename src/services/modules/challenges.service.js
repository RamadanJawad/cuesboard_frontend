import { apiConfig } from '../api/config.js';
import { ApiError, apiClient } from '../api/client.js';

function dataFrom(response) {
  if (response?.success === 0 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }
  return response && Object.prototype.hasOwnProperty.call(response, 'data') ? response.data : response;
}

function unsupportedMockOperation(operation) {
  throw new Error(`${operation} is unavailable while the mock API is enabled.`);
}

function emptyPage({ page = 1, perPage = 20 } = {}) {
  return { total: 0, count: 0, per_page: perPage, current_page: page, total_pages: 1, data: [] };
}

function publicGet(path, params = {}) {
  return apiClient.get(path, params).then(dataFrom);
}

export const challengesService = {
  async list({ status = '', discipline = '', playerId = '', page = 1, perPage = 20 } = {}) {
    if (apiConfig.useMockApi) return emptyPage({ page, perPage });
    return publicGet('/api/challenges', {
      status: status || undefined,
      discipline: discipline || undefined,
      player_id: playerId || undefined,
      page,
      per_page: perPage,
    });
  },

  async mine({ status = '', page = 1, perPage = 20 } = {}) {
    if (apiConfig.useMockApi) return emptyPage({ page, perPage });
    return apiClient.get('/api/me/challenges', {
      status: status || undefined,
      page,
      per_page: perPage,
    }, { authenticated: true }).then(dataFrom);
  },

  async get(id) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge details');
    return publicGet(`/api/challenges/${encodeURIComponent(id)}`);
  },

  async getScore(id) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge score');
    return publicGet(`/api/challenges/${encodeURIComponent(id)}/score`);
  },

  async getUnits(id) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge units');
    return publicGet(`/api/challenges/${encodeURIComponent(id)}/units`);
  },

  async create(payload) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge creation');
    return apiClient.post('/api/challenges', payload, { authenticated: true }).then(dataFrom);
  },

  async getScoring(id) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge scoring');
    return apiClient.get(`/api/challenges/${encodeURIComponent(id)}/scoring`, {}, { authenticated: true }).then(dataFrom);
  },

  async getScoringAccess(id) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge scoring access');
    return apiClient.get(`/api/challenges/${encodeURIComponent(id)}/scoring-access`, {}, { authenticated: true }).then(dataFrom);
  },

  async generateScoringAccess(id) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge scoring access');
    return apiClient.post(`/api/challenges/${encodeURIComponent(id)}/scoring-access`, {}, { authenticated: true }).then(dataFrom);
  },

  async revokeScoringAccess(id) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge scoring access');
    return apiClient.post(`/api/challenges/${encodeURIComponent(id)}/scoring-access/revoke`, {}, { authenticated: true }).then(dataFrom);
  },

  async regenerateScoringAccess(id) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge scoring access');
    return apiClient.post(`/api/challenges/${encodeURIComponent(id)}/scoring-access/regenerate`, {}, { authenticated: true }).then(dataFrom);
  },

  async startUnit(id, payload) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge unit start');
    return apiClient.post(`/api/challenges/${encodeURIComponent(id)}/units`, payload, { authenticated: true }).then(dataFrom);
  },

  async updateUnitScore(id, unitId, payload) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge score update');
    return apiClient.patch(`/api/challenges/${encodeURIComponent(id)}/units/${encodeURIComponent(unitId)}/score`, payload, { authenticated: true }).then(dataFrom);
  },

  async recordShot(id, unitId, payload) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge shot logging');
    return apiClient.post(`/api/challenges/${encodeURIComponent(id)}/units/${encodeURIComponent(unitId)}/shots`, payload, { authenticated: true }).then(dataFrom);
  },

  async undoShot(id, unitId, payload) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge shot undo');
    return apiClient.post(`/api/challenges/${encodeURIComponent(id)}/units/${encodeURIComponent(unitId)}/shots/undo`, payload, { authenticated: true }).then(dataFrom);
  },

  async completeUnit(id, unitId, payload) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge unit completion');
    return apiClient.post(`/api/challenges/${encodeURIComponent(id)}/units/${encodeURIComponent(unitId)}/complete`, payload, { authenticated: true }).then(dataFrom);
  },

  async adjustScore(id, payload) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge score correction');
    return apiClient.post(`/api/challenges/${encodeURIComponent(id)}/score-adjustments`, payload, { authenticated: true }).then(dataFrom);
  },

  async cancel(id, payload) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge cancellation');
    return apiClient.post(`/api/challenges/${encodeURIComponent(id)}/cancel`, payload, { authenticated: true }).then(dataFrom);
  },

  async deleteChallenge(id) {
    if (apiConfig.useMockApi) return unsupportedMockOperation('Challenge deletion');
    return apiClient.delete(`/api/challenges/${encodeURIComponent(id)}`, { authenticated: true }).then(dataFrom);
  },
};
