import { ApiError, apiClient, getAuthSessionSnapshot } from '../api/client.js';
import { apiConfig } from '../api/config.js';
import { competitionInvitationsMockApi } from '../../mocks/competitionInvitations.mock.js';

const pageSize = (value) => Math.max(1, Math.min(50, Number(value) || 12));

function authOptions(session = getAuthSessionSnapshot()) {
  return { authenticated: true, token: session.token, session };
}

function payloadData(response) {
  if (response?.success !== 1 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }
  return response.data;
}

function pageData(response, requestedPage, requestedPerPage) {
  const data = payloadData(response);
  if (!data || !Array.isArray(data.data)) throw new Error('The competition invitations response was invalid.');
  return {
    items: data.data,
    pagination: {
      total: Number(data.total ?? data.count ?? data.data.length),
      count: Number(data.count ?? data.data.length),
      perPage: Number(data.per_page ?? requestedPerPage),
      currentPage: Number(data.current_page ?? requestedPage),
      totalPages: Number(data.total_pages ?? data.last_page ?? 1),
      lastPage: Number(data.last_page ?? data.total_pages ?? 1),
    },
  };
}

function queryParams(filters = {}) {
  const params = {
    page: Math.max(1, Number(filters.page) || 1),
    per_page: pageSize(filters.per_page),
  };
  if (filters.search?.trim()) params.search = filters.search.trim();
  return params;
}

function resource(response, label) {
  const data = payloadData(response);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(`The ${label} response was invalid.`);
  return data;
}

export const competitionInvitationsService = {
  async listMy(filters = {}, session = getAuthSessionSnapshot()) {
    const params = queryParams(filters);
    if (apiConfig.useMockApi) return competitionInvitationsMockApi.listMy(params);
    const response = await apiClient.get('/api/me/competition-invitations', params, authOptions(session));
    return pageData(response, params.page, params.per_page);
  },

  async listOrganizerAvailable(competitionId, filters = {}, session = getAuthSessionSnapshot()) {
    const params = queryParams(filters);
    if (apiConfig.useMockApi) return competitionInvitationsMockApi.listOrganizerAvailable(params);
    const response = await apiClient.get(
      `/api/organizer/competitions/${encodeURIComponent(competitionId)}/invitable-players`,
      params,
      authOptions(session),
    );
    return pageData(response, params.page, params.per_page);
  },

  async sendInvitation(competitionId, userId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return competitionInvitationsMockApi.sendInvitation();
    const response = await apiClient.post(
      `/api/organizer/competitions/${encodeURIComponent(competitionId)}/invitations`,
      { user_id: userId },
      authOptions(session),
    );
    return resource(response, 'competition invitation');
  },

  async listOrganizerInvited(competitionId, filters = {}, session = getAuthSessionSnapshot()) {
    const params = queryParams(filters);
    if (apiConfig.useMockApi) return competitionInvitationsMockApi.listOrganizerInvited(params);
    const response = await apiClient.get(
      `/api/organizer/competitions/${encodeURIComponent(competitionId)}/invitations`,
      params,
      authOptions(session),
    );
    return pageData(response, params.page, params.per_page);
  },

  async revokeInvitation(competitionId, invitationId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return competitionInvitationsMockApi.revokeInvitation();
    const response = await apiClient.delete(
      `/api/organizer/competitions/${encodeURIComponent(competitionId)}/invitations/${encodeURIComponent(invitationId)}`,
      authOptions(session),
    );
    payloadData(response);
  },
};
