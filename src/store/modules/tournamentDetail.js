import { tournamentsService } from '../../services/modules/tournaments.service.js';
import { reconcilePublicMatchScore, patchPublicMatchScore } from '../../utils/liveScorePatches.js';

export default {
  namespaced: true,
  state: () => ({
    tournament: null,
    loading: false,
    error: null,
    notFound: false,
  }),
  getters: {
    tournament: (state) => state.tournament,
    loading: (state) => state.loading,
    error: (state) => state.error,
    notFound: (state) => state.notFound,
  },
  mutations: {
    SET_TOURNAMENT(state, tournament) {
      state.tournament = tournament?.detail?.matches
        ? { ...tournament, detail: { ...tournament.detail, matches: tournament.detail.matches.map((match) => reconcilePublicMatchScore(tournament.id, match)) } }
        : tournament;
    },
    PATCH_MATCH_SCORE(state, event) {
      if (String(state.tournament?.id) !== String(event.competitionId)) return;
      const matches = state.tournament?.detail?.matches;
      if (!Array.isArray(matches)) return;
      matches.forEach((match, index) => {
        matches[index] = patchPublicMatchScore(match, event);
      });
    },
    SET_LOADING(state, value) { state.loading = value; },
    SET_ERROR(state, error) { state.error = error; },
    SET_NOT_FOUND(state, value) { state.notFound = value; },
    RESET(state) {
      state.tournament = null;
      state.loading = false;
      state.error = null;
      state.notFound = false;
    },
  },
  actions: {
    async fetchLegacy({ commit }) {
      commit('RESET');
      commit('SET_LOADING', true);
      try {
        commit('SET_TOURNAMENT', await tournamentsService.getLegacyDetail());
      } catch (err) {
        commit('SET_ERROR', err instanceof Error ? err.message : 'Unable to load tournament.');
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async fetchById({ commit }, id) {
      commit('RESET');
      commit('SET_LOADING', true);
      try {
        const data = await tournamentsService.getById(id);
        if (data) {
          commit('SET_TOURNAMENT', data);
        } else {
          commit('SET_NOT_FOUND', true);
        }
      } catch (err) {
        commit('SET_ERROR', err instanceof Error ? err.message : 'Unable to load tournament.');
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async refreshPublicBracketScores({ commit }, competitionId) {
      const id = String(competitionId ?? '');
      if (!id) return [];
      const matches = await tournamentsService.getPublicBracketMatches(id);
      const result = matches.map((match) => reconcilePublicMatchScore(id, match));
      result.forEach((match) => {
        if (match?.score1 == null || match?.score2 == null) return;
        commit('PATCH_MATCH_SCORE', {
          competitionId: id,
          matchId: String(match.id),
          score: { player_1: Number(match.score1), player_2: Number(match.score2) },
        });
      });
      return result;
    },
  },
};
