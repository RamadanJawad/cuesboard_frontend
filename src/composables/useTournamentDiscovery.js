import { computed } from 'vue';
import { useStore } from 'vuex';

export function useTournamentDiscovery() {
  const store = useStore();
  const filterModel = (key) => computed({
    get: () => store.state.tournaments.filters[key],
    set: (value) => store.dispatch('tournaments/setFilter', { key, value }),
  });

  const query = filterModel('query');
  const dateFrom = filterModel('dateFrom');
  const timeframe = filterModel('timeframe');
  const country = filterModel('country');
  const game = filterModel('game');
  const sort = filterModel('sort');
  const filtered = computed(() => store.getters['tournaments/filteredItems']);
  const loading = computed(() => store.state.tournaments.loading);
  const error = computed(() => store.state.tournaments.error);

  function resetFilters() { return store.dispatch('tournaments/resetFilters'); }
  function loadTournaments() { return store.dispatch('tournaments/fetch'); }

  return { query, dateFrom, timeframe, country, game, sort, filtered, loading, error, loadTournaments, resetFilters };
}
