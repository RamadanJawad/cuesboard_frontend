import { playersService } from '../../services/modules/players.service';
import { liveService } from '../../services/modules/live.service.js';
import { emptyHistorySlot, historySlotKey, mapPublicMatchDetailsToHistoryMatch } from '../../utils/playerHistory.js';

function ensureHistorySlot(state, key) {
  if (!state.history[key]) state.history[key] = emptyHistorySlot();
  return state.history[key];
}

export default {
  namespaced: true,
  state: () => ({ items: [], stats: null, pagination: { total: 0, count: 0, perPage: 12, currentPage: 1, totalPages: 1, lastPage: 1 }, loading: false, error: null, profile: null, profileLoading: false, profileError: null, profileNotFound: false, dashboard: null, dashboardLoading: false, dashboardError: null, dashboardNotFound: false, history: {} }),
  getters: {
    items: (state) => state.items,
    stats: (state) => state.stats,
    pagination: (state) => state.pagination,
    loading: (state) => state.loading,
    error: (state) => state.error,
    profile: (state) => state.profile,
    profileLoading: (state) => state.profileLoading,
    profileError: (state) => state.profileError,
    profileNotFound: (state) => state.profileNotFound,
    dashboard: (state) => state.dashboard,
    dashboardLoading: (state) => state.dashboardLoading,
    dashboardError: (state) => state.dashboardError,
    dashboardNotFound: (state) => state.dashboardNotFound,
    historyFor: (state) => (key) => state.history[key] || emptyHistorySlot(),
  },
  mutations: {
    SET_ITEMS(state, items) { state.items = items; },
    SET_STATS(state, stats) { state.stats = stats; },
    SET_PAGINATION(state, pagination) { state.pagination = pagination; },
    SET_LOADING(state, loading) { state.loading = loading; },
    SET_ERROR(state, error) { state.error = error; },
    SET_PROFILE(state, profile) { state.profile = profile; },
    SET_PROFILE_LOADING(state, value) { state.profileLoading = value; },
    SET_PROFILE_ERROR(state, error) { state.profileError = error; },
    SET_PROFILE_NOT_FOUND(state, value) { state.profileNotFound = value; },
    SET_DASHBOARD(state, dashboard) { state.dashboard = dashboard; },
    SET_DASHBOARD_LOADING(state, value) { state.dashboardLoading = value; },
    SET_DASHBOARD_ERROR(state, error) { state.dashboardError = error; },
    SET_DASHBOARD_NOT_FOUND(state, value) { state.dashboardNotFound = value; },
    SET_HISTORY_SUMMARY_REQUEST(state, { key, requestId }) {
      const slot = ensureHistorySlot(state, key);
      slot.summaryRequestId = requestId;
      slot.summaryLoading = true;
      slot.summaryError = null;
    },
    SET_HISTORY_SUMMARY(state, { key, requestId, summary }) {
      const slot = ensureHistorySlot(state, key);
      if (slot.summaryRequestId !== requestId) return;
      slot.summary = summary;
      slot.summaryLoading = false;
      slot.summaryError = null;
      slot.summaryLoaded = true;
    },
    SET_HISTORY_SUMMARY_ERROR(state, { key, requestId, error }) {
      const slot = ensureHistorySlot(state, key);
      if (slot.summaryRequestId !== requestId) return;
      slot.summaryLoading = false;
      slot.summaryError = error;
      slot.summaryLoaded = false;
    },
    SET_HISTORY_PAGE_REQUEST(state, { key, field, requestId }) {
      const slot = ensureHistorySlot(state, key);
      slot[field] = { ...slot[field], loading: true, error: null, requestId };
    },
    SET_HISTORY_PAGE(state, { key, field, requestId, page }) {
      const slot = ensureHistorySlot(state, key);
      if (slot[field].requestId !== requestId) return;
      slot[field] = { ...page, loading: false, error: null, loaded: true, requestId };
    },
    SET_HISTORY_PAGE_ERROR(state, { key, field, requestId, error }) {
      const slot = ensureHistorySlot(state, key);
      if (slot[field].requestId !== requestId) return;
      slot[field] = { ...slot[field], loading: false, error, loaded: false };
    },
  },
  actions: {
    async fetch({ commit, state }, { page = 1, perPage = 12, ...filters } = {}) {
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try {
        const result = await playersService.list({ page, perPage, ...filters });
        commit('SET_ITEMS', result.items);
        const filtered = Object.values(filters).some((value) => value !== '' && value != null);
        if (!filtered || !state.stats?.totalPlayers) commit('SET_STATS', result.stats);
        commit('SET_PAGINATION', result.pagination);
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load players.');
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async fetchProfile({ commit }, id) {
      commit('SET_PROFILE', null);
      commit('SET_PROFILE_ERROR', null);
      commit('SET_PROFILE_NOT_FOUND', false);
      commit('SET_PROFILE_LOADING', true);
      try {
        const profile = await playersService.getById(id);
        if (profile) commit('SET_PROFILE', profile);
        else commit('SET_PROFILE_NOT_FOUND', true);
      } catch (error) {
        if (error?.status === 404) commit('SET_PROFILE_NOT_FOUND', true);
        else commit('SET_PROFILE_ERROR', error instanceof Error ? error.message : 'Unable to load player profile.');
      } finally {
        commit('SET_PROFILE_LOADING', false);
      }
    },
    async fetchDashboard({ commit }) {
      commit('SET_DASHBOARD', null);
      commit('SET_DASHBOARD_ERROR', null);
      commit('SET_DASHBOARD_NOT_FOUND', false);
      commit('SET_DASHBOARD_LOADING', true);
      try {
        const dashboard = await playersService.getCurrentDashboard();
        if (dashboard) commit('SET_DASHBOARD', dashboard);
        else commit('SET_DASHBOARD_NOT_FOUND', true);
      } catch (error) {
        commit('SET_DASHBOARD_ERROR', error instanceof Error ? error.message : 'Unable to load player dashboard.');
      } finally {
        commit('SET_DASHBOARD_LOADING', false);
      }
    },
    async fetchHistorySummary({ commit, state }, { context = 'owner', playerId } = {}) {
      const key = historySlotKey(context, playerId);
      const slot = state.history[key] || emptyHistorySlot();
      const requestId = slot.summaryRequestId + 1;
      commit('SET_HISTORY_SUMMARY_REQUEST', { key, requestId });
      try {
        const summary = await playersService.getCompetitionSummary({ context, playerId });
        commit('SET_HISTORY_SUMMARY', { key, requestId, summary });
        return summary;
      } catch (error) {
        commit('SET_HISTORY_SUMMARY_ERROR', { key, requestId, error: error instanceof Error ? error.message : 'Unable to load player statistics.' });
        return null;
      }
    },
    async fetchHistoryCompetitions({ commit, state }, { context = 'owner', playerId, filters = {} } = {}) {
      const key = historySlotKey(context, playerId);
      const slot = state.history[key] || emptyHistorySlot();
      const requestId = slot.competitions.requestId + 1;
      commit('SET_HISTORY_PAGE_REQUEST', { key, field: 'competitions', requestId });
      try {
        const page = await playersService.getCompetitionHistory({ context, playerId, ...filters });
        commit('SET_HISTORY_PAGE', { key, field: 'competitions', requestId, page });
      } catch (error) {
        commit('SET_HISTORY_PAGE_ERROR', { key, field: 'competitions', requestId, error: error instanceof Error ? error.message : 'Unable to load competition history.' });
      }
    },
    async fetchHistoryMatches({ commit, state }, { context = 'owner', playerId, filters = {} } = {}) {
      const key = historySlotKey(context, playerId);
      const slot = state.history[key] || emptyHistorySlot();
      const requestId = slot.matches.requestId + 1;
      commit('SET_HISTORY_PAGE_REQUEST', { key, field: 'matches', requestId });
      try {
        const page = await playersService.getMatchHistory({ context, playerId, ...filters });
        commit('SET_HISTORY_PAGE', { key, field: 'matches', requestId, page });
      } catch (error) {
        commit('SET_HISTORY_PAGE_ERROR', { key, field: 'matches', requestId, error: error instanceof Error ? error.message : 'Unable to load match history.' });
      }
    },
    async fetchProfileOverviewMatches({ commit, state }, { playerId, filter } = {}) {
      const key = historySlotKey('public', playerId);
      const field = filter === 'upcoming' ? 'overviewUpcomingMatches' : 'overviewRecentMatches';
      const slot = state.history[key] || emptyHistorySlot();
      const requestId = slot[field].requestId + 1;
      commit('SET_HISTORY_PAGE_REQUEST', { key, field, requestId });
      try {
        const page = await playersService.getMatchHistory({
          context: 'public',
          playerId,
          filter: filter === 'upcoming' ? 'upcoming' : 'completed',
          sort: 'date_desc',
          perPage: filter === 'upcoming' ? 12 : 4,
          page: 1,
        });
        commit('SET_HISTORY_PAGE', { key, field, requestId, page });
        return page;
      } catch (error) {
        commit('SET_HISTORY_PAGE_ERROR', {
          key,
          field,
          requestId,
          error: error instanceof Error ? error.message : 'Unable to load player matches.',
        });
        throw error;
      }
    },
    async fetchOverviewRecentMatches({ commit, state }, { context = 'owner', playerId, summary } = {}) {
      const key = historySlotKey(context, playerId);
      const field = 'overviewRecentMatches';
      const slot = state.history[key] || emptyHistorySlot();
      const requestId = slot[field].requestId + 1;
      commit('SET_HISTORY_PAGE_REQUEST', { key, field, requestId });
      try {
        const references = summary?.matches?.recentMatchRefs
          || state.history[key]?.summary?.matches?.recentMatchRefs
          || [];
        const details = await Promise.all(references.map((entry) => liveService.getPublicMatchById(entry.matchId)));
        const pageItems = details
          .map((detail) => mapPublicMatchDetailsToHistoryMatch(detail, playerId))
          .filter(Boolean);
        commit('SET_HISTORY_PAGE', {
          key,
          field,
          requestId,
          page: {
            items: pageItems,
            pagination: { total: references.length, count: pageItems.length, perPage: 4, currentPage: 1, totalPages: references.length ? 1 : 0, lastPage: 1 },
          },
        });
        return pageItems;
      } catch (error) {
        commit('SET_HISTORY_PAGE_ERROR', {
          key,
          field,
          requestId,
          error: error instanceof Error ? error.message : 'Unable to load recent player matches.',
        });
        throw error;
      }
    },
    async fetchProfileRecentMatches({ dispatch }, { playerId, summary } = {}) {
      return dispatch('fetchOverviewRecentMatches', { context: 'public', playerId, summary });
    },
    async saveProfile({ commit, state }, { id, changes }) {
      const profile = await playersService.updateProfile(id, changes);
      if (!profile) throw new Error('Player profile not found.');
      commit('SET_PROFILE', profile);
      commit('SET_ITEMS', state.items.map((item) => item.id === profile.id ? profile : item));
      return profile;
    },
  },
};
