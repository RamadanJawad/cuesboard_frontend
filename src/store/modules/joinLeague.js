import { joinLeagueService } from '../../services/modules/joinLeague.service';

export default {
  namespaced: true,
  state: () => ({
    registration: null,
    loading: false,
    error: null,
    joinRequest: null,
    joinRequestLoading: false,
    paymentProof: null,
    paymentProofLoading: false,
  }),
  getters: {
    registration: (state) => state.registration,
    loading: (state) => state.loading,
    error: (state) => state.error,
    joinRequest: (state) => state.joinRequest,
    joinRequestLoading: (state) => state.joinRequestLoading,
    paymentProof: (state) => state.paymentProof,
    paymentProofLoading: (state) => state.paymentProofLoading,
  },
  mutations: {
    SET_REGISTRATION(state, value) { state.registration = value; },
    SET_LOADING(state, value) { state.loading = value; },
    SET_ERROR(state, value) { state.error = value; },
    SET_JOIN_REQUEST(state, value) { state.joinRequest = value; },
    SET_JOIN_REQUEST_LOADING(state, value) { state.joinRequestLoading = value; },
    SET_PAYMENT_PROOF(state, value) { state.paymentProof = value; },
    SET_PAYMENT_PROOF_LOADING(state, value) { state.paymentProofLoading = value; },
    RESET(state) {
      state.registration = null;
      state.loading = false;
      state.error = null;
      state.joinRequest = null;
      state.joinRequestLoading = false;
      state.paymentProof = null;
      state.paymentProofLoading = false;
    },
  },
  actions: {
    async fetchRegistration({ commit, rootGetters }, leagueId) {
      commit('RESET');
      commit('SET_LOADING', true);
      try {
        const draft = leagueId === 'league_preview' ? rootGetters['createLeague/draft'] : null;
        commit('SET_REGISTRATION', await joinLeagueService.getRegistration(leagueId, draft));
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load league registration.');
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async submitJoinRequest({ commit }, { leagueId, form, league }) {
      commit('SET_JOIN_REQUEST_LOADING', true);
      try {
        const request = await joinLeagueService.submitJoinRequest(leagueId, form, league);
        commit('SET_JOIN_REQUEST', request);
        return request;
      } finally {
        commit('SET_JOIN_REQUEST_LOADING', false);
      }
    },
    async submitPaymentProof({ commit }, { leagueId, file, note }) {
      commit('SET_PAYMENT_PROOF_LOADING', true);
      try {
        const proof = await joinLeagueService.submitPaymentProof(leagueId, file, note);
        commit('SET_PAYMENT_PROOF', proof);
        return proof;
      } finally {
        commit('SET_PAYMENT_PROOF_LOADING', false);
      }
    },
    reset({ commit }) { commit('RESET'); },
  },
};
