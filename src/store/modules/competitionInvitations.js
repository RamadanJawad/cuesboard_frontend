import { competitionInvitationsService } from '../../services/modules/competitionInvitations.service.js';

const emptyPage = () => ({
  items: [],
  pagination: null,
  loading: false,
  error: null,
  requestId: 0,
  filters: {},
  sessionIdentity: null,
});

function organizerKey(competitionId, list) {
  return `${competitionId}:${list}`;
}

export default {
  namespaced: true,
  state: () => ({ my: emptyPage(), organizer: {} }),
  getters: {
    my: (state) => state.my,
    organizerPage: (state) => (competitionId, list) => state.organizer[organizerKey(competitionId, list)] || emptyPage(),
  },
  mutations: {
    START_MY(state, { filters, sessionIdentity }) {
      if (state.my.sessionIdentity !== sessionIdentity) {
        state.my.items = [];
        state.my.pagination = null;
      }
      state.my.requestId += 1;
      state.my.filters = { ...filters };
      state.my.sessionIdentity = sessionIdentity;
      state.my.loading = true;
      state.my.error = null;
    },
    FINISH_MY(state, { requestId, result }) {
      if (state.my.requestId !== requestId) return;
      state.my.items = result.items;
      state.my.pagination = result.pagination;
      state.my.loading = false;
    },
    FAIL_MY(state, { requestId, error }) {
      if (state.my.requestId !== requestId) return;
      state.my.error = error;
      state.my.loading = false;
    },
    START_ORGANIZER(state, { key, filters, sessionIdentity }) {
      const page = state.organizer[key] ||= emptyPage();
      if (page.sessionIdentity !== sessionIdentity) {
        page.items = [];
        page.pagination = null;
      }
      page.requestId += 1;
      page.filters = { ...filters };
      page.sessionIdentity = sessionIdentity;
      page.loading = true;
      page.error = null;
    },
    FINISH_ORGANIZER(state, { key, requestId, result }) {
      const page = state.organizer[key];
      if (!page || page.requestId !== requestId) return;
      page.items = result.items;
      page.pagination = result.pagination;
      page.loading = false;
    },
    FAIL_ORGANIZER(state, { key, requestId, error }) {
      const page = state.organizer[key];
      if (!page || page.requestId !== requestId) return;
      page.error = error;
      page.loading = false;
    },
  },
  actions: {
    async fetchMy({ state, commit, rootGetters }, filters = {}) {
      commit('START_MY', { filters, sessionIdentity: rootGetters['auth/sessionIdentity'] });
      const requestId = state.my.requestId;
      try {
        const result = await competitionInvitationsService.listMy(filters);
        commit('FINISH_MY', { requestId, result });
        return result;
      } catch (error) {
        commit('FAIL_MY', { requestId, error: error?.message || 'Unable to load invitations.' });
        throw error;
      }
    },
    async fetchOrganizerPage({ state, commit, rootGetters }, { competitionId, list, filters = {} }) {
      if (!['available', 'invited'].includes(list)) throw new Error('Unsupported invitation list.');
      const key = organizerKey(competitionId, list);
      commit('START_ORGANIZER', { key, filters, sessionIdentity: rootGetters['auth/sessionIdentity'] });
      const requestId = state.organizer[key].requestId;
      try {
        const result = list === 'available'
          ? await competitionInvitationsService.listOrganizerAvailable(competitionId, filters)
          : await competitionInvitationsService.listOrganizerInvited(competitionId, filters);
        commit('FINISH_ORGANIZER', { key, requestId, result });
        return result;
      } catch (error) {
        commit('FAIL_ORGANIZER', { key, requestId, error: error?.message || 'Unable to load invitations.' });
        throw error;
      }
    },
    sendInvitation(_context, { competitionId, userId }) {
      return competitionInvitationsService.sendInvitation(competitionId, userId);
    },
    revokeInvitation(_context, { competitionId, invitationId }) {
      return competitionInvitationsService.revokeInvitation(competitionId, invitationId);
    },
  },
};
