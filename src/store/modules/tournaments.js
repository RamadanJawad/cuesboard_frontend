import { DEFAULT_TOURNAMENT_FILTERS } from '../../constants/tournaments';
import { tournamentsService } from '../../services/modules/tournaments.service';
import { filterTournaments } from '../../utils/filterTournaments';

export default {
  namespaced: true,
  state: () => ({
    items: [],
    filters: { ...DEFAULT_TOURNAMENT_FILTERS },
    loading: false,
    error: null,
  }),
  getters: {
    filteredItems: (state) => filterTournaments(state.items, state.filters),
  },
  mutations: {
    SET_ITEMS(state, items) { state.items = items; },
    SET_LOADING(state, value) { state.loading = value; },
    SET_ERROR(state, error) { state.error = error; },
    SET_FILTER(state, { key, value }) { state.filters[key] = value; },
    RESET_FILTERS(state) { state.filters = { ...DEFAULT_TOURNAMENT_FILTERS }; },
  },
  actions: {
    async fetch({ commit }) {
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try {
        commit('SET_ITEMS', await tournamentsService.list());
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load tournaments.');
      } finally {
        commit('SET_LOADING', false);
      }
    },
    setFilter({ commit }, payload) { commit('SET_FILTER', payload); },
    resetFilters({ commit }) { commit('RESET_FILTERS'); },
  },
};
