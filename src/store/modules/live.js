import { liveService } from '../../services/modules/live.service.js';
import { liveScoreManager } from '../../services/realtime/liveScoreManager.js';

let latestRequestId = 0;

const emptyPagination = () => ({ total: 0, count: 0, perPage: 10, currentPage: 0, totalPages: 0 });

function mergeByCompetitionId(existing, incoming) {
  const records = new Map(existing.map((item) => [String(item.competitionId), item]));
  incoming.forEach((item) => records.set(String(item.competitionId), item));
  return [...records.values()];
}

function mergeByMatchId(existing, incoming) {
  const records = new Map(existing.map((item) => [String(item.id), item]));
  incoming.forEach((item) => records.set(String(item.id), item));
  return [...records.values()];
}

function initialCompetitionMatches(tournament) {
  const items = Array.isArray(tournament?.liveMatches) ? tournament.liveMatches : [];
  const perPage = Number(tournament?.liveMatchesPreviewLimit) || 3;
  const total = Number(tournament?.liveMatchesCount ?? items.length);
  return {
    items,
    pagination: {
      total,
      count: items.length,
      perPage,
      currentPage: 1,
      totalPages: Math.max(1, Math.ceil(total / perPage)),
    },
    loading: false,
    error: null,
  };
}

function reconcileSummary(match, competitionId) {
  if (match?.id == null || competitionId == null) return match;
  const score = liveScoreManager.reconcileRestScore(competitionId, match.id, match.match?.score);
  return score === match.match?.score ? match : { ...match, match: { ...match.match, score } };
}

function reconcileTournament(tournament) {
  return {
    ...tournament,
    liveMatches: (tournament.liveMatches || []).map((match) => reconcileSummary(match, tournament.competitionId)),
  };
}

export default {
  namespaced: true,
  state: () => ({
    items: [],
    pagination: emptyPagination(),
    loading: false,
    loadingMore: false,
    refreshing: false,
    error: null,
    errorPage: null,
    requestId: 0,
    competitionMatches: {},
  }),
  mutations: {
    BEGIN_REQUEST(state, { requestId, append, refreshing = false }) {
      state.requestId = requestId;
      state.error = null;
      state.errorPage = null;
      state.loading = !append && !refreshing;
      state.loadingMore = append;
      state.refreshing = refreshing;
      if (!append && !refreshing) {
        state.items = [];
        state.pagination = emptyPagination();
        state.competitionMatches = {};
      }
    },
    SET_PAGE(state, { result, append }) {
      const items = result.items.map(reconcileTournament);
      state.items = append ? mergeByCompetitionId(state.items, items) : items;
      state.pagination = result.pagination;
    },
    BEGIN_COMPETITION_MATCHES(state, { competitionId, requestId }) {
      const id = String(competitionId);
      const tournament = state.items.find((item) => String(item.competitionId) === id);
      const current = state.competitionMatches[id] || initialCompetitionMatches(tournament);
      state.competitionMatches = {
        ...state.competitionMatches,
        [id]: { ...current, loading: true, error: null, requestId },
      };
    },
    SET_COMPETITION_MATCHES(state, { competitionId, requestId, result }) {
      const id = String(competitionId);
      const current = state.competitionMatches[id];
      if (!current || current.requestId !== requestId) return;
      state.competitionMatches = {
        ...state.competitionMatches,
        [id]: {
          ...current,
          items: mergeByMatchId(current.items.map((match) => reconcileSummary(match, id)), result.items.map((match) => reconcileSummary(match, id))),
          pagination: result.pagination,
          loading: false,
          error: null,
        },
      };
    },
    SET_COMPETITION_MATCHES_ERROR(state, { competitionId, requestId, error }) {
      const id = String(competitionId);
      const current = state.competitionMatches[id];
      if (!current || current.requestId !== requestId) return;
      state.competitionMatches = {
        ...state.competitionMatches,
        [id]: { ...current, loading: false, error },
      };
    },
    PATCH_MATCH_SCORE(state, event) {
      const patchMatches = (matches, competitionId) => {
        if (String(competitionId) !== String(event.competitionId)) return;
        (matches || []).forEach((match) => {
          if (String(match?.id) !== String(event.matchId)) return;
          match.match = {
            ...match.match,
            score: {
              ...(match.match?.score || {}),
              playerOne: event.score.player_1,
              playerTwo: event.score.player_2,
            },
          };
        });
      };
      state.items.forEach((tournament) => patchMatches(tournament.liveMatches, tournament.competitionId));
      const id = String(event.competitionId);
      const current = state.competitionMatches[id];
      if (current) {
        patchMatches(current.items, id);
      }
    },
    END_COMPETITION_MATCHES(state, { competitionId, requestId }) {
      const id = String(competitionId);
      const current = state.competitionMatches[id];
      if (!current || current.requestId !== requestId) return;
      state.competitionMatches = {
        ...state.competitionMatches,
        [id]: { ...current, loading: false },
      };
    },
    SET_ERROR(state, { requestId, error, errorPage = null }) {
      if (state.requestId === requestId) {
        state.error = error;
        state.errorPage = errorPage;
      }
    },
    END_REQUEST(state, requestId) {
      if (state.requestId !== requestId) return;
      state.loading = false;
      state.loadingMore = false;
      state.refreshing = false;
    },
  },
  actions: {
    async fetch({ state, commit }, { filters = {}, append = false } = {}) {
      if (append && (state.loading || state.loadingMore || state.pagination.currentPage >= state.pagination.totalPages)) return;
      const requestId = ++latestRequestId;
      const page = append ? state.pagination.currentPage + 1 : 1;
      const params = { ...filters, page, perPage: 10 };
      commit('BEGIN_REQUEST', { requestId, append });
      try {
        const result = await liveService.list(params);
        if (state.requestId === requestId) commit('SET_PAGE', { result, append });
        return result;
      } catch (error) {
        commit('SET_ERROR', { requestId, error: error instanceof Error ? error.message : 'Unable to load live tournaments.', errorPage: append ? page : null });
        return null;
      } finally {
        commit('END_REQUEST', requestId);
      }
    },
    async refresh({ state, commit }, { filters = {} } = {}) {
      if (state.loading || state.loadingMore || state.refreshing) return;
      const requestId = ++latestRequestId;
      const loadedPages = Math.max(1, state.pagination.currentPage || 1);
      const perPage = state.pagination.perPage || 10;
      commit('BEGIN_REQUEST', { requestId, append: false, refreshing: true });
      try {
        const results = await Promise.all(Array.from({ length: loadedPages }, (_, index) =>
          liveService.list({ ...filters, page: index + 1, perPage })
        ));
        if (state.requestId === requestId) {
          const items = results.flatMap((result) => result.items);
          const pagination = results[0]?.pagination || emptyPagination();
          commit('SET_PAGE', { result: { items: mergeByCompetitionId([], items), pagination }, append: false });
        }
      } catch (error) {
        commit('SET_ERROR', { requestId, error: error instanceof Error ? error.message : 'Unable to refresh live tournaments.' });
      } finally {
        commit('END_REQUEST', requestId);
      }
    },
    async fetchCompetitionMatches({ state, commit }, { competitionId } = {}) {
      if (competitionId == null || competitionId === '') return null;
      const id = String(competitionId);
      const tournament = state.items.find((item) => String(item.competitionId) === id);
      if (!tournament?.hasMoreLiveMatches) return null;

      const current = state.competitionMatches[id] || initialCompetitionMatches(tournament);
      if (current.loading || current.pagination.currentPage >= current.pagination.totalPages) return null;

      const page = current.pagination.currentPage + 1;
      const requestId = ++latestRequestId;
      commit('BEGIN_COMPETITION_MATCHES', { competitionId: id, requestId });
      try {
        const result = await liveService.listCompetitionMatches(id, {
          page,
          perPage: current.pagination.perPage,
        });
        commit('SET_COMPETITION_MATCHES', { competitionId: id, requestId, result });
        return result;
      } catch (error) {
        commit('SET_COMPETITION_MATCHES_ERROR', {
          competitionId: id,
          requestId,
          error: error instanceof Error ? error.message : 'Unable to load more live matches.',
        });
        return null;
      } finally {
        // A later page request may supersede this one; the per-competition busy
        // flag is still safe to clear because the action prevents overlap.
        commit('END_COMPETITION_MATCHES', { competitionId: id, requestId });
      }
    },
    async refreshVisibleScores({ state, commit }) {
      const visible = new Map();
      const add = (competitionId, match) => {
        if (competitionId == null || match?.id == null) return;
        visible.set(`${competitionId}:${match.id}`, { competitionId, matchId: match.id });
      };
      state.items.forEach((tournament) => (tournament.liveMatches || []).forEach((match) => add(tournament.competitionId, match)));
      Object.entries(state.competitionMatches).forEach(([competitionId, collection]) => {
        (collection.items || []).forEach((match) => add(competitionId, match));
      });
      await Promise.allSettled([...visible.values()].map(async ({ competitionId, matchId }) => {
        const match = await liveService.getMatchDetailsById(matchId);
        if (!match?.match?.score) return;
        const score = liveScoreManager.reconcileRestScore(competitionId, matchId, match.match.score);
        if (score.playerOne == null || score.playerTwo == null) return;
        commit('PATCH_MATCH_SCORE', {
          competitionId: String(competitionId),
          matchId: String(matchId),
          score: { player_1: score.playerOne, player_2: score.playerTwo },
        });
      }));
    },
  },
};
