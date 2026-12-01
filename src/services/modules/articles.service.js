import { apiClient, ApiError } from '../api/client';

const AUTH = { authenticated: true };

function unwrap(response, fallback) {
  if (response?.success === 0 || response?.status === 0) throw new ApiError(response?.code || 400, response);
  if (response?.data == null) throw new Error(fallback);
  return response.data;
}

function listPayload(payload) {
  if (Array.isArray(payload)) return { records: payload, pagination: {} };
  return { records: Array.isArray(payload?.data) ? payload.data : [], pagination: payload || {} };
}

function toFormData(values = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null) continue;
    if (key === 'cover' && (typeof File === 'undefined' || !(value instanceof File))) continue;
    data.append(key, value);
  }
  return data;
}

export const articlesService = {
  async categories() {
    const result = unwrap(await apiClient.get('/api/article-categories'), 'Unable to load article categories.');
    return Array.isArray(result) ? result : [];
  },

  async list(filters = {}) {
    const params = {
      page: filters.page || 1,
      per_page: filters.perPage || 12,
      ...(filters.status && filters.status !== 'all' ? { status: filters.status } : {}),
      ...(filters.categoryId ? { article_category_id: filters.categoryId } : {}),
      ...(filters.search ? { search: filters.search } : {}),
    };
    const payload = unwrap(await apiClient.get('/api/organizer/articles', params, AUTH), 'Unable to load your articles.');
    const { records, pagination } = listPayload(payload);
    return {
      articles: records,
      pagination: {
        total: pagination.total ?? records.length,
        currentPage: pagination.current_page ?? params.page,
        perPage: pagination.per_page ?? params.per_page,
        totalPages: pagination.total_pages ?? pagination.last_page ?? 1,
      },
    };
  },

  async get(id) {
    return unwrap(await apiClient.get(`/api/organizer/articles/${encodeURIComponent(id)}`, {}, AUTH), 'Unable to load this article.');
  },

  async create(values) {
    return unwrap(await apiClient.post('/api/organizer/articles', toFormData(values), AUTH), 'Unable to create the article.');
  },

  async update(id, values) {
    return unwrap(await apiClient.patch(`/api/organizer/articles/${encodeURIComponent(id)}`, toFormData(values), AUTH), 'Unable to save the article.');
  },

  async submit(id) {
    return unwrap(await apiClient.post(`/api/organizer/articles/${encodeURIComponent(id)}/submit`, undefined, AUTH), 'Unable to submit the article for review.');
  },

  async delete(id) {
    const response = await apiClient.delete(`/api/organizer/articles/${encodeURIComponent(id)}`, AUTH);
    if (response?.success === 0 || response?.status === 0) throw new ApiError(response?.code || 400, response);
    return true;
  },
};
