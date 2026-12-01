import { searchService } from '../../services/modules/search.service';

const emptyResults = () => ({
  query: '',
  counts: { all: 0, tournaments: 0, players: 0, news: 0 },
  tournaments: [],
  players: [],
  news: [],
});

export default {
  namespaced: true,
  state: () => ({ results: emptyResults(), loading: false, error: null }),
  getters: {
    results: (state) => state.results,
    loading: (state) => state.loading,
    error: (state) => state.error,
  },
  mutations: {
    SET_RESULTS(state, results) { state.results = results; },
    SET_LOADING(state, loading) { state.loading = loading; },
    SET_ERROR(state, error) { state.error = error; },
  },
  actions: {
    async fetch({ commit }, query) {
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try {
        commit('SET_RESULTS', await searchService.search(query));
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to search CueBoard.');
        commit('SET_RESULTS', emptyResults());
      } finally {
        commit('SET_LOADING', false);
      }
    },
  },
};
