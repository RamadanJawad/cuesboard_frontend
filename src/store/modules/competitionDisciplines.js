import { competitionDisciplinesService } from '../../services/modules/competitionDisciplines.service';

export default {
  namespaced: true,
  state: () => ({ items: [], loading: false, error: null, loaded: false }),
  getters: {
    items: (state) => state.items,
    loading: (state) => state.loading,
    error: (state) => state.error,
    loaded: (state) => state.loaded,
  },
  mutations: {
    SET_ITEMS(state, items) { state.items = items; state.loaded = true; },
    SET_LOADING(state, value) { state.loading = value; },
    SET_ERROR(state, value) { state.error = value; },
  },
  actions: {
    async fetch({ state, commit }, { force = false } = {}) {
      if (state.loaded && !force) return state.items;

      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try {
        const items = await competitionDisciplinesService.list();
        commit('SET_ITEMS', items);
        return items;
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load game options.');
        throw error;
      } finally {
        commit('SET_LOADING', false);
      }
    },
  },
};
