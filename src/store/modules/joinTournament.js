import { joinTournamentService } from '../../services/modules/joinTournament.service';

export default {
  namespaced: true,
  state: () => ({
    registration: null,
    loading: false,
    error: null,
    joinRequest: null,
    submitLoading: false,
    submitError: null,
    paymentProof: null,
    paymentProofLoading: false,
    paymentProofError: null,
  }),
  getters: {
    registration: (state) => state.registration,
    loading: (state) => state.loading,
    error: (state) => state.error,
    joinRequest: (state) => state.joinRequest,
    submitLoading: (state) => state.submitLoading,
    submitError: (state) => state.submitError,
    paymentProof: (state) => state.paymentProof,
    paymentProofLoading: (state) => state.paymentProofLoading,
    paymentProofError: (state) => state.paymentProofError,
  },
  mutations: {
    SET_REGISTRATION(state, registration) { state.registration = registration; },
    SET_LOADING(state, loading) { state.loading = loading; },
    SET_ERROR(state, error) { state.error = error; },
    SET_JOIN_REQUEST(state, registration) { state.joinRequest = registration; },
    SET_SUBMIT_LOADING(state, loading) { state.submitLoading = loading; },
    SET_SUBMIT_ERROR(state, error) { state.submitError = error; },
    SET_PAYMENT_PROOF(state, proof) { state.paymentProof = proof; },
    SET_PAYMENT_PROOF_LOADING(state, loading) { state.paymentProofLoading = loading; },
    SET_PAYMENT_PROOF_ERROR(state, error) { state.paymentProofError = error; },
    CLEAR_PAYMENT_PROOF(state) {
      state.paymentProof = null;
      state.paymentProofLoading = false;
      state.paymentProofError = null;
    },
    RESET(state) {
      state.registration = null;
      state.loading = false;
      state.error = null;
      state.joinRequest = null;
      state.submitLoading = false;
      state.submitError = null;
      state.paymentProof = null;
      state.paymentProofLoading = false;
      state.paymentProofError = null;
    },
  },
  actions: {
    async fetchRegistration({ commit }, tournamentId) {
      commit('RESET');
      commit('SET_LOADING', true);
      try {
        commit('SET_REGISTRATION', await joinTournamentService.getRegistration(tournamentId));
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load tournament registration.');
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async submitRegistration({ commit }, { tournamentId, notes, tournament, paymentMethod = null }) {
      commit('SET_SUBMIT_LOADING', true);
      commit('SET_SUBMIT_ERROR', null);
      try {
        const result = await joinTournamentService.joinCompetition(tournamentId, notes, tournament, paymentMethod);
        commit('SET_JOIN_REQUEST', result);
        return result;
      } catch (error) {
        commit('SET_SUBMIT_ERROR', error?.payload?.message || error?.message || 'Unable to submit registration.');
        throw error;
      } finally {
        commit('SET_SUBMIT_LOADING', false);
      }
    },
    clearPaymentProof({ commit }) {
      commit('CLEAR_PAYMENT_PROOF');
    },
    async submitPaymentProof({ commit }, { registrationId, file }) {
      commit('SET_PAYMENT_PROOF_LOADING', true);
      commit('SET_PAYMENT_PROOF_ERROR', null);
      try {
        const proof = await joinTournamentService.submitPaymentProof(registrationId, file);
        commit('SET_PAYMENT_PROOF', proof);
        commit('SET_JOIN_REQUEST', proof);
        return proof;
      } catch (error) {
        commit('SET_PAYMENT_PROOF_ERROR', error instanceof Error ? error.message : 'Unable to upload payment proof.');
        throw error;
      } finally {
        commit('SET_PAYMENT_PROOF_LOADING', false);
      }
    },
  },
};
