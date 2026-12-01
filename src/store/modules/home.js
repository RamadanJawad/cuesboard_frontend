import { homeService } from '../../services/modules/home.service.js';
import { liveService } from '../../services/modules/live.service.js';
import { liveScoreManager } from '../../services/realtime/liveScoreManager.js';

function reconcileHomeMatch(match) {
  if (match?.id == null || match?.competitionId == null) return match;
  const score = liveScoreManager.reconcileRestScore(match.competitionId, match.id, match.score);
  if (score === match.score || score?.player_1 == null || score?.player_2 == null) return match;
  return {
    ...match,
    score,
    players: (match.players || []).map((player, index) => player
      ? { ...player, score: index === 0 ? score.player_1 : score.player_2 }
      : player),
  };
}

export default {
  namespaced: true,
  state: () => ({
    liveMatches: [],
    featuredTournaments: [],
    popularPlayers: [],
    sectionStatus: {},
    latestNews: [],
    upcomingTournaments: [],
    stats: [],
    loading: false,
    loaded: false,
    error: null,
  }),
  getters: {
    liveMatches: (state) => state.liveMatches,
    featuredTournaments: (state) => state.featuredTournaments,
    popularPlayers: (state) => state.popularPlayers,
    sectionStatus: (state) => state.sectionStatus,
    latestNews: (state) => state.latestNews,
    upcomingTournaments: (state) => state.upcomingTournaments,
    stats: (state) => state.stats,
    loading: (state) => state.loading,
    loaded: (state) => state.loaded,
    error: (state) => state.error,
  },
  mutations: {
    SET_HOME(state, data) {
      const reconciled = Array.isArray(data?.liveMatches)
        ? { ...data, liveMatches: data.liveMatches.map(reconcileHomeMatch) }
        : data;
      Object.assign(state, reconciled, { loaded: true });
    },
    PATCH_LIVE_MATCH_SCORE(state, event) {
      state.liveMatches.forEach((match) => {
        if (String(match?.id) !== String(event.matchId) || String(match?.competitionId) !== String(event.competitionId)) return;
        match.score = { ...(match.score || {}), player_1: event.score.player_1, player_2: event.score.player_2 };
        match.players = (match.players || []).map((player, index) => player
          ? { ...player, score: index === 0 ? event.score.player_1 : event.score.player_2 }
          : player);
      });
    },
    SET_LOADING(state, value) { state.loading = value; },
    SET_ERROR(state, value) { state.error = value; },
  },
  actions: {
    async fetch({ state, commit }) {
      if (state.loading || state.loaded) return;
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try {
        commit('SET_HOME', await homeService.getHome());
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load home data.');
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async refreshLiveScores({ state, commit }) {
      const matches = state.liveMatches.filter((match) => match?.id != null && match?.competitionId != null);
      await Promise.allSettled(matches.map(async (record) => {
        const latest = await liveService.getMatchDetailsById(record.id);
        if (String(latest?.competitionId) !== String(record.competitionId) || !latest?.match?.score) return;
        const score = liveScoreManager.reconcileRestScore(record.competitionId, record.id, latest.match.score);
        if (score.playerOne == null || score.playerTwo == null) return;
        commit('PATCH_LIVE_MATCH_SCORE', {
          competitionId: String(record.competitionId),
          matchId: String(record.id),
          score: { player_1: score.playerOne, player_2: score.playerTwo },
        });
      }));
    },
  },
};
