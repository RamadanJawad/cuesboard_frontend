import { leagueDetailsService } from '../../services/modules/leagueDetails.service';
import { LEAGUE_MATCHES_PER_PAGE } from '../../utils/leagueMatches';

const matchIndexRequests = new Map();
const roundCountRequests = new Map();

const initialPage = (perPage = 20) => ({
  items: [],
  pagination: { total: 0, perPage, currentPage: 1, totalPages: 1 },
  loading: false,
  error: null,
});

const initialMatches = () => ({
  ...initialPage(LEAGUE_MATCHES_PER_PAGE),
  loaded: false,
  query: { page: 1, roundNumber: null },
  requestId: 0,
});

const scopeKey = (roundNumber) => (roundNumber == null ? 'all' : String(roundNumber));
const requestKey = (competitionId, scope) => `${competitionId}:${scope}`;

export default {
  namespaced: true,
  state: () => ({
    league: null,
    competitionId: null,
    loading: false,
    error: null,
    allMatchesTotal: null,
    standings: initialPage(),
    matches: initialMatches(),
    players: initialPage(),
    matchIndexes: {},
    roundCounts: {},
    roundCountsLoading: {},
    roundCountsErrors: {},
  }),
  getters: {
    league: (state) => state.league,
    loading: (state) => state.loading,
    error: (state) => state.error,
    allMatchesTotal: (state) => state.allMatchesTotal,
    standings: (state) => state.standings,
    matches: (state) => state.matches,
    players: (state) => state.players,
    matchIndexes: (state) => state.matchIndexes,
    roundCounts: (state) => state.roundCounts,
    roundCountsLoading: (state) => state.roundCountsLoading,
    roundCountsErrors: (state) => state.roundCountsErrors,
  },
  mutations: {
    SET_LEAGUE(state, value) { state.league = value; },
    SET_COMPETITION_ID(state, value) {
      state.competitionId = value;
      state.allMatchesTotal = null;
      state.standings = initialPage();
      state.matches = initialMatches();
      state.players = initialPage();
      state.matchIndexes = {};
      state.roundCounts = {};
      state.roundCountsLoading = {};
      state.roundCountsErrors = {};
    },
    SET_LOADING(state, value) { state.loading = value; },
    SET_ERROR(state, value) { state.error = value; },
    SET_RESOURCE(state, { resource, result }) {
      state[resource] = { ...result, loading: false, error: null };
      if (resource === 'players' && state.league) state.league = { ...state.league, playerCount: result.pagination.total };
    },
    SET_RESOURCE_LOADING(state, { resource, loading }) {
      state[resource] = { ...state[resource], loading, error: loading ? null : state[resource].error };
    },
    SET_RESOURCE_ERROR(state, { resource, error }) { state[resource] = { ...state[resource], loading: false, error }; },
    BEGIN_MATCHES_REQUEST(state, { requestId, competitionId, page, perPage, roundNumber }) {
      state.matches = {
        ...state.matches,
        loading: true,
        error: null,
        loaded: false,
        items: [],
        requestId,
        query: { page, roundNumber, competitionId },
        pagination: { ...state.matches.pagination, perPage, currentPage: page },
      };
    },
    SET_MATCHES_RESULT(state, { requestId, competitionId, result, roundNumber }) {
      if (state.competitionId !== competitionId || state.matches.requestId !== requestId) return;
      state.matches = { ...result, loading: false, error: null, loaded: true, requestId, query: { ...state.matches.query, roundNumber } };
      if (roundNumber == null) state.allMatchesTotal = result.pagination.total;
      else state.roundCounts = { ...state.roundCounts, [roundNumber]: result.pagination.total };
    },
    SET_MATCHES_ERROR(state, { requestId, competitionId, error }) {
      if (state.competitionId !== competitionId || state.matches.requestId !== requestId) return;
      state.matches = { ...state.matches, loading: false, error };
    },
    SET_MATCH_INDEX(state, { key, competitionId, index }) {
      if (state.competitionId !== competitionId) return;
      state.matchIndexes = { ...state.matchIndexes, [key]: index };
      if (key === 'all' && index.pagination?.total != null) state.allMatchesTotal = index.pagination.total;
    },
    SET_ROUND_COUNT_LOADING(state, { roundNumber, competitionId }) {
      if (state.competitionId !== competitionId) return;
      state.roundCountsLoading = { ...state.roundCountsLoading, [roundNumber]: true };
      const errors = { ...state.roundCountsErrors };
      delete errors[roundNumber];
      state.roundCountsErrors = errors;
    },
    SET_ROUND_COUNT_RESULT(state, { roundNumber, competitionId, count }) {
      if (state.competitionId !== competitionId) return;
      state.roundCounts = { ...state.roundCounts, [roundNumber]: count };
      state.roundCountsLoading = { ...state.roundCountsLoading, [roundNumber]: false };
      const errors = { ...state.roundCountsErrors };
      delete errors[roundNumber];
      state.roundCountsErrors = errors;
    },
    SET_ROUND_COUNT_ERROR(state, { roundNumber, competitionId, error }) {
      if (state.competitionId !== competitionId) return;
      state.roundCountsLoading = { ...state.roundCountsLoading, [roundNumber]: false };
      state.roundCountsErrors = { ...state.roundCountsErrors, [roundNumber]: error };
    },
  },
  actions: {
    async fetch({ commit, dispatch }, id) {
      commit('SET_COMPETITION_ID', String(id));
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      commit('SET_LEAGUE', null);
      const resources = ['standings', 'matches', 'players'];
      resources.forEach((resource) => commit('SET_RESOURCE_LOADING', { resource, loading: true }));
      try {
        const league = await leagueDetailsService.get(id);
        commit('SET_LEAGUE', league);
        dispatch('fetchStandings', { page: 1 });
        dispatch('fetchMatches', { page: 1, roundNumber: null });
        dispatch('fetchPlayers', { page: 1 });
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load league details.');
        resources.forEach((resource) => commit('SET_RESOURCE_LOADING', { resource, loading: false }));
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async fetchResource({ state, commit }, { resource, page = 1, perPage = 20 }) {
      if (!state.competitionId) return;
      commit('SET_RESOURCE_LOADING', { resource, loading: true });
      try {
        const result = await leagueDetailsService[resource](state.competitionId, { page, perPage });
        commit('SET_RESOURCE', { resource, result });
      } catch (error) {
        commit('SET_RESOURCE_ERROR', { resource, error: error instanceof Error ? error.message : `Unable to load league ${resource}.` });
      }
    },
    async fetchMatches({ state, commit }, { page = 1, perPage = LEAGUE_MATCHES_PER_PAGE, roundNumber = null } = {}) {
      if (!state.competitionId) return;
      const competitionId = state.competitionId;
      const requestId = state.matches.requestId + 1;
      commit('BEGIN_MATCHES_REQUEST', { requestId, competitionId, page, perPage, roundNumber });
      try {
        const result = await leagueDetailsService.matches(competitionId, { page, perPage, roundNumber });
        commit('SET_MATCHES_RESULT', { requestId, competitionId, result, roundNumber });
      } catch (error) {
        commit('SET_MATCHES_ERROR', {
          requestId,
          competitionId,
          error: error instanceof Error ? error.message : 'Unable to load League matches.',
        });
      }
    },
    async fetchMatchIndex({ state, commit }, { roundNumber = null } = {}) {
      if (!state.competitionId) return;
      const scope = scopeKey(roundNumber);
      const competitionId = state.competitionId;
      const key = requestKey(competitionId, scope);
      const cached = state.matchIndexes[scope];
      if (cached?.loaded) return cached;
      if (matchIndexRequests.has(key)) return matchIndexRequests.get(key);

      const firstPage = state.matches.loaded
        && !state.matches.loading
        && state.matches.query.page === 1
        && state.matches.query.roundNumber === roundNumber
        ? state.matches
        : null;

      commit('SET_MATCH_INDEX', {
        key: scope,
        competitionId,
        index: { scope, items: [], pagination: null, loading: true, error: null, loaded: false },
      });
      const request = leagueDetailsService.allMatches(competitionId, { roundNumber, firstPage })
        .then((result) => {
          const index = { scope, ...result, loading: false, error: null, loaded: true };
          commit('SET_MATCH_INDEX', { key: scope, competitionId, index });
          return index;
        })
        .catch((error) => {
          const index = {
            scope,
            items: [],
            pagination: null,
            loading: false,
            error: error instanceof Error ? error.message : 'Unable to search all League matches.',
            loaded: false,
          };
          commit('SET_MATCH_INDEX', { key: scope, competitionId, index });
          return index;
        })
        .finally(() => matchIndexRequests.delete(key));
      matchIndexRequests.set(key, request);
      return request;
    },
    async fetchRoundCounts({ state, commit }, { roundNumbers = [] } = {}) {
      if (!state.competitionId) return;
      const competitionId = state.competitionId;
      const roundIds = [...new Set(roundNumbers.map(Number).filter((number) => Number.isInteger(number) && number > 0))];
      await Promise.all(roundIds.map(async (roundNumber) => {
        if (state.roundCounts[roundNumber] !== undefined || state.roundCountsLoading[roundNumber]) return;
        const key = requestKey(competitionId, `count:${roundNumber}`);
        if (roundCountRequests.has(key)) return roundCountRequests.get(key);
        commit('SET_ROUND_COUNT_LOADING', { roundNumber, competitionId });
        const request = leagueDetailsService.matches(competitionId, { page: 1, perPage: 1, roundNumber })
          .then((result) => commit('SET_ROUND_COUNT_RESULT', { roundNumber, competitionId, count: result.pagination.total }))
          .catch((error) => commit('SET_ROUND_COUNT_ERROR', {
            roundNumber,
            competitionId,
            error: error instanceof Error ? error.message : 'Unable to load the fixture count for this round.',
          }))
          .finally(() => roundCountRequests.delete(key));
        roundCountRequests.set(key, request);
        return request;
      }));
    },
    fetchStandings({ dispatch }, params) { return dispatch('fetchResource', { ...params, resource: 'standings' }); },
    fetchPlayers({ dispatch }, params) { return dispatch('fetchResource', { ...params, resource: 'players' }); },
  },
};
