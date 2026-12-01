import { ApiError, apiClient, getAuthSessionSnapshot } from '../api/client.js';
import { apiConfig } from '../api/config.js';

const pageSize = (value, fallback = 15) => Math.max(1, Math.min(50, Number(value) || fallback));

export function notificationAcceptLanguage(locale = 'en') {
  return String(locale).toLowerCase().startsWith('ar') ? 'ar-EG' : 'en-US';
}

function authOptions(locale, session = getAuthSessionSnapshot()) {
  return {
    authenticated: true,
    token: session.token,
    session,
    acceptLanguage: notificationAcceptLanguage(locale),
  };
}

function payloadData(response) {
  if (response?.success !== 1 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }
  return response.data;
}

function normalizeNotification(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item) || item.id == null) return null;
  return {
    id: String(item.id),
    type: typeof item.type === 'string' ? item.type : '',
    title: typeof item.title === 'string' ? item.title : '',
    body: typeof item.body === 'string' ? item.body : '',
    action_type: typeof item.action_type === 'string' ? item.action_type : null,
    action_id: item.action_id ?? null,
    read_at: item.read_at ?? null,
    created_at: typeof item.created_at === 'string' ? item.created_at : null,
  };
}

function pageData(response, requestedPage, requestedPerPage) {
  const data = payloadData(response);
  if (!data || !Array.isArray(data.data)) throw new Error('The notifications response was invalid.');
  return {
    items: data.data.map(normalizeNotification).filter(Boolean),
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

function listParams(filters = {}) {
  const params = {
    page: Math.max(1, Number(filters.page) || 1),
    per_page: pageSize(filters.per_page),
  };
  if (filters.unread === true) params.unread = 'true';
  return params;
}

export const notificationsService = {
  async list(filters = {}, locale = 'en', session = getAuthSessionSnapshot()) {
    const params = listParams(filters);
    if (apiConfig.useMockApi) {
      return {
        items: [],
        pagination: { total: 0, count: 0, perPage: params.per_page, currentPage: params.page, totalPages: 0, lastPage: 1 },
      };
    }
    const response = await apiClient.get('/api/me/notifications', params, authOptions(locale, session));
    return pageData(response, params.page, params.per_page);
  },

  async getUnreadCount(locale = 'en', session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return 0;
    const response = await apiClient.get('/api/me/notifications/unread-count', {}, authOptions(locale, session));
    const count = payloadData(response)?.count;
    if (!Number.isFinite(Number(count)) || Number(count) < 0) throw new Error('The unread notification count response was invalid.');
    return Number(count);
  },

  async markRead(id, locale = 'en', session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return { id: String(id), read_at: null };
    const response = await apiClient.patch(
      `/api/me/notifications/${encodeURIComponent(id)}/read`,
      {},
      authOptions(locale, session),
    );
    const item = normalizeNotification(payloadData(response));
    if (!item) throw new Error('The updated notification response was invalid.');
    return item;
  },

  async markAllRead(locale = 'en', session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return 0;
    const response = await apiClient.patch('/api/me/notifications/read-all', {}, authOptions(locale, session));
    const updated = payloadData(response)?.updated;
    if (!Number.isFinite(Number(updated)) || Number(updated) < 0) throw new Error('The mark-all response was invalid.');
    return Number(updated);
  },
};

export { normalizeNotification };
