import { leagueManagementService } from '../../services/modules/leagueManagement.service';
import { generateLeagueFixturesAction } from '../../utils/leagueFixtures';

export default {
  namespaced: true,
  state: () => ({ byId: {}, leagues: {}, sourceSignatures: {}, loading: false, saving: false, error: null }),
  getters: {
    byId: (state) => (id) => state.byId[id] || null,
    leagueById: (state) => (id) => state.leagues[id] || null,
    loading: (state) => state.loading,
    saving: (state) => state.saving,
    error: (state) => state.error,
  },
  mutations: {
    SET_LOADING(state, value) { state.loading = value; },
    SET_SAVING(state, value) { state.saving = value; },
    SET_ERROR(state, value) { state.error = value; },
    SET_DATA(state, { id, data, league, sourceSignature }) {
      if (!data) return;
      state.byId = { ...state.byId, [id]: data };
      if (league) state.leagues = { ...state.leagues, [id]: league };
      if (sourceSignature) state.sourceSignatures = { ...state.sourceSignatures, [id]: sourceSignature };
    },
  },
  actions: {
    async load({ state, commit }, { id, draft, force = false }) {
      const sourceSignature = JSON.stringify(draft || null);
      const needsCompetitionRecord = id !== 'draft-current';
      if (state.byId[id] && (!needsCompetitionRecord || state.leagues[id]) && state.sourceSignatures[id] === sourceSignature && !force) return state.byId[id];
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try {
        const result = await leagueManagementService.load(id, draft);
        if (!result) throw new Error('League management data is not available.');
        const data = result.management || result;
        const league = result.league || draft || null;
        commit('SET_DATA', { id, data, league, sourceSignature });
        return data;
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load league management data.');
        return null;
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async updateRegistration({ commit }, { id, registration }) {
      commit('SET_SAVING', true);
      try {
        const data = await leagueManagementService.updateRegistration(id, registration);
        if (data) commit('SET_DATA', { id, data });
        return Boolean(data);
      } finally { commit('SET_SAVING', false); }
    },
    async setRegistrationOpen({ commit }, { id, registrationOpen }) {
      commit('SET_SAVING', true);
      try {
        const data = await leagueManagementService.setRegistrationOpen(id, registrationOpen);
        if (data) commit('SET_DATA', { id, data });
        return Boolean(data);
      } finally { commit('SET_SAVING', false); }
    },
    generateFixtures(context, payload) {
      return generateLeagueFixturesAction({
        ...context,
        generate: (id, scheduleMatches) => leagueManagementService.generateFixtures(id, { scheduleMatches }),
      }, payload);
    },
  },
};
