import { liveService } from '../../services/modules/live.service.js';
import { liveScoreManager } from '../../services/realtime/liveScoreManager.js';

let matchRequestId = 0;
let logRequestId = 0;
let historyRequestId = 0;

const emptyPagination = (perPage) => ({ total: 0, count: 0, perPage, currentPage: 0, totalPages: 0 });

function appendUnique(existing, incoming, key) {
  const rows = new Map(existing.map((item) => [String(item[key]), item]));
  incoming.forEach((item) => rows.set(String(item[key]), item));
  return [...rows.values()];
}

function isNotFound(error) {
  return Number(error?.status) === 404;
}

export default {
  namespaced: true,
  state: () => ({
    match: null,
    loading: false,
    refreshingMatch: false,
    error: null,
    notFound: false,
    requestedId: null,
    matchRequestId: 0,
    gameLog: { items: [], pagination: emptyPagination(20), unitId: null, loading: false, loadingMore: false, error: null, notFound: false },
    headToHead: { items: [], pagination: emptyPagination(10), totalMatches: 0, playerOneWins: 0, playerTwoWins: 0, loading: false, loadingMore: false, error: null, notFound: false },
  }),
  getters: {
    match: (state) => state.match,
    loading: (state) => state.loading,
    error: (state) => state.error,
    notFound: (state) => state.notFound,
    gameLog: (state) => state.gameLog,
    headToHead: (state) => state.headToHead,
  },
  mutations: {
    RESET(state) {
      state.match = null;
      state.loading = false;
      state.refreshingMatch = false;
      state.error = null;
      state.notFound = false;
      state.requestedId = null;
      state.matchRequestId = 0;
      state.gameLog = { items: [], pagination: emptyPagination(20), unitId: null, loading: false, loadingMore: false, error: null, notFound: false };
      state.headToHead = { items: [], pagination: emptyPagination(10), totalMatches: 0, playerOneWins: 0, playerTwoWins: 0, loading: false, loadingMore: false, error: null, notFound: false };
    },
    BEGIN_MATCH(state, { requestId, id }) {
      state.matchRequestId = requestId;
      state.requestedId = String(id);
      state.loading = true;
      state.error = null;
      state.notFound = false;
    },
    SET_MATCH(state, match) {
      const score = liveScoreManager.reconcileRestScore(match?.competitionId, match?.id, match?.match?.score);
      state.match = match ? { ...match, match: { ...match.match, score } } : match;
      state.error = null;
      state.notFound = false;
    },
    PATCH_MATCH_SCORE(state, event) {
      if (String(state.match?.id) !== String(event.matchId)
        || String(state.match?.competitionId) !== String(event.competitionId)) return;
      state.match = {
        ...state.match,
        match: {
          ...state.match.match,
          score: {
            ...(state.match.match?.score || {}),
            playerOne: event.score.player_1,
            playerTwo: event.score.player_2,
          },
        },
      };
    },
    SET_MATCH_ERROR(state, { error, notFound }) {
      state.error = error;
      state.notFound = notFound;
      if (notFound) state.match = null;
    },
    END_MATCH(state, requestId) {
      if (state.matchRequestId === requestId) state.loading = false;
    },
    BEGIN_REFRESH(state) { state.refreshingMatch = true; },
    END_REFRESH(state) { state.refreshingMatch = false; },
    BEGIN_LOG(state, { append, unitId }) {
      if (!append) {
        state.gameLog.items = [];
        state.gameLog.pagination = emptyPagination(20);
        state.gameLog.unitId = unitId ?? null;
      }
      state.gameLog.error = null;
      state.gameLog.notFound = false;
      state.gameLog.loading = !append;
      state.gameLog.loadingMore = append;
    },
    SET_LOG(state, { result, append }) {
      state.gameLog.items = append ? appendUnique(state.gameLog.items, result.items, 'id') : result.items;
      state.gameLog.pagination = result.pagination;
    },
    SET_LOG_ERROR(state, { error, notFound }) {
      state.gameLog.error = error;
      state.gameLog.notFound = notFound;
    },
    END_LOG(state) { state.gameLog.loading = false; state.gameLog.loadingMore = false; },
    BEGIN_HISTORY(state, { append }) {
      state.headToHead.error = null;
      state.headToHead.notFound = false;
      state.headToHead.loading = !append;
      state.headToHead.loadingMore = append;
    },
    SET_HISTORY(state, { result, append }) {
      state.headToHead.items = append ? appendUnique(state.headToHead.items, result.items, 'matchId') : result.items;
      state.headToHead.pagination = result.pagination;
      state.headToHead.totalMatches = result.totalMatches;
      state.headToHead.playerOneWins = result.playerOneWins;
      state.headToHead.playerTwoWins = result.playerTwoWins;
    },
    SET_HISTORY_ERROR(state, { error, notFound }) {
      state.headToHead.error = error;
      state.headToHead.notFound = notFound;
    },
    END_HISTORY(state) { state.headToHead.loading = false; state.headToHead.loadingMore = false; },
  },
  actions: {
    async fetchById({ state, commit }, id) {
      const normalizedId = String(id);
      if (state.loading && state.requestedId === normalizedId) return;
      logRequestId += 1;
      historyRequestId += 1;
      commit('RESET');
      const requestId = ++matchRequestId;
      commit('BEGIN_MATCH', { requestId, id: normalizedId });
      try {
        const match = await liveService.getMatchDetailsById(normalizedId);
        if (state.matchRequestId === requestId) {
          if (match) commit('SET_MATCH', match);
          else commit('SET_MATCH_ERROR', { error: '', notFound: true });
        }
      } catch (error) {
        if (state.matchRequestId === requestId) {
          const notFound = isNotFound(error);
          commit('SET_MATCH_ERROR', {
            error: notFound ? '' : error instanceof Error ? error.message : 'Unable to load live match.',
            notFound,
          });
        }
      } finally {
        commit('END_MATCH', requestId);
      }
    },
    async refreshMatch({ state, commit }, id) {
      if (state.refreshingMatch || state.loading || state.notFound || String(state.match?.id) !== String(id)) return;
      commit('BEGIN_REFRESH');
      try {
      const match = await liveService.getMatchDetailsById(id);
      if (match) commit('SET_MATCH', match);
      else if (!state.match) commit('SET_MATCH_ERROR', { error: '', notFound: true });
    } catch (error) {
      if (!state.match) {
        if (isNotFound(error)) commit('SET_MATCH_ERROR', { error: '', notFound: true });
        else commit('SET_MATCH_ERROR', { error: error instanceof Error ? error.message : 'Unable to refresh match details.', notFound: false });
      }
      } finally {
        commit('END_REFRESH');
      }
    },
    async fetchGameLog({ state, commit }, { id, unitId = null, append = false } = {}) {
      if (append && (String(state.gameLog.unitId) !== String(unitId) || state.gameLog.loading || state.gameLog.loadingMore || state.gameLog.pagination.currentPage >= state.gameLog.pagination.totalPages)) return;
      const requestId = ++logRequestId;
      const page = append ? state.gameLog.pagination.currentPage + 1 : 1;
      commit('BEGIN_LOG', { append, unitId });
      try {
        const result = await liveService.getPublicGameLog(id, { unitId, page, perPage: 20 });
        if (requestId === logRequestId) commit('SET_LOG', { result, append });
      } catch (error) {
        if (requestId === logRequestId) commit('SET_LOG_ERROR', { error: error instanceof Error ? error.message : 'Unable to load the game log.', notFound: isNotFound(error) });
      } finally {
        if (requestId === logRequestId) commit('END_LOG');
      }
    },
    async fetchHeadToHead({ state, commit }, { id, append = false } = {}) {
      if (append && (state.headToHead.loading || state.headToHead.loadingMore || state.headToHead.pagination.currentPage >= state.headToHead.pagination.totalPages)) return;
      const requestId = ++historyRequestId;
      const page = append ? state.headToHead.pagination.currentPage + 1 : 1;
      commit('BEGIN_HISTORY', { append });
      try {
        const result = await liveService.getHeadToHead(id, { page, perPage: 10 });
        if (requestId === historyRequestId) commit('SET_HISTORY', { result, append });
      } catch (error) {
        if (requestId === historyRequestId) commit('SET_HISTORY_ERROR', { error: error instanceof Error ? error.message : 'Unable to load head-to-head results.', notFound: isNotFound(error) });
      } finally {
        if (requestId === historyRequestId) commit('END_HISTORY');
      }
    },
  },
};
