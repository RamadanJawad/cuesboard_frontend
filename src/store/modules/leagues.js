import { leaguesService } from '../../services/modules/leagues.service';

export default {
  namespaced: true,
  state: () => ({ items: [], pagination: { total: 0, perPage: 12, currentPage: 1, totalPages: 1 }, loading: false, error: null }),
  getters: {
    items: (state) => state.items,
    pagination: (state) => state.pagination,
    loading: (state) => state.loading,
    error: (state) => state.error,
  },
  mutations: {
    SET_ITEMS(state, items) { state.items = items; },
    SET_PAGINATION(state, pagination) { state.pagination = pagination; },
    SET_LOADING(state, loading) { state.loading = loading; },
    SET_ERROR(state, error) { state.error = error; },
  },
  actions: {
    async fetch({ commit }, params = {}) {
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try {
        const result = await leaguesService.list(params);
        commit('SET_ITEMS', result.items);
        commit('SET_PAGINATION', result.pagination);
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load leagues.');
      } finally {
        commit('SET_LOADING', false);
      }
    },
  },
};
