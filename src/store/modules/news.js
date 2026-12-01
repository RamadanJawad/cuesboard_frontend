import { newsService } from '../../services/modules/news.service';

export default {
  namespaced: true,
  state: () => ({ articles: [], categories: [], pagination: { total: 0, currentPage: 1, perPage: 6, totalPages: 1 }, loading: false, error: null, currentArticle: null, detailLoading: false, detailError: null }),
  getters: {
    articles: (state) => state.articles,
    categories: (state) => state.categories,
    pagination: (state) => state.pagination,
    loading: (state) => state.loading,
    error: (state) => state.error,
    currentArticle: (state) => state.currentArticle,
    detailLoading: (state) => state.detailLoading,
    detailError: (state) => state.detailError,
  },
  mutations: {
    SET_ARTICLES(state, value) { state.articles = value; },
    SET_CATEGORIES(state, value) { state.categories = value; },
    SET_PAGINATION(state, value) { state.pagination = value; },
    SET_LOADING(state, value) { state.loading = value; },
    SET_ERROR(state, value) { state.error = value; },
    SET_CURRENT_ARTICLE(state, value) { state.currentArticle = value; },
    SET_DETAIL_LOADING(state, value) { state.detailLoading = value; },
    SET_DETAIL_ERROR(state, value) { state.detailError = value; },
  },
  actions: {
    async fetch({ commit }, filters = {}) {
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try {
        const result = await newsService.list(filters);
        commit('SET_ARTICLES', result.articles);
        commit('SET_CATEGORIES', result.categories);
        commit('SET_PAGINATION', result.pagination);
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load news.');
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async fetchBySlug({ commit }, slug) {
      commit('SET_DETAIL_LOADING', true);
      commit('SET_DETAIL_ERROR', null);
      commit('SET_CURRENT_ARTICLE', null);
      try {
        const article = await newsService.getBySlug(slug);
        commit('SET_CURRENT_ARTICLE', article);
        return article;
      } catch (error) {
        commit('SET_DETAIL_ERROR', error instanceof Error ? error.message : 'Unable to load news article.');
        return null;
      } finally {
        commit('SET_DETAIL_LOADING', false);
      }
    },
  },
};
