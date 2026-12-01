import { registrationsService } from '../../services/modules/registrations.service.js';

const emptyPage = () => ({ items: [], pagination: null, loading: false, error: null, requestId: 0, filters: {} });

export default {
  namespaced: true,
  state: () => ({
    my: emptyPage(),
    approvedCompetitions: emptyPage(),
    organizer: emptyPage(),
    competitions: {},
    seedingRegistrations: {},
    detail: null,
    detailLoading: false,
    detailError: null,
    detailOwner: null,
    detailRequestId: 0,
    actionLoadingId: null,
    actionError: null,
    competitionPaymentMethods: {},
  }),
  getters: {
    myItems: (state) => state.my.items,
    myPagination: (state) => state.my.pagination,
    myLoading: (state) => state.my.loading,
    myError: (state) => state.my.error,
    approvedCompetitions: (state) => state.approvedCompetitions,
    organizerItems: (state) => state.organizer.items,
    organizerPagination: (state) => state.organizer.pagination,
    organizerLoading: (state) => state.organizer.loading,
    organizerError: (state) => state.organizer.error,
    competitionPage: (state) => (id) => state.competitions[String(id)] || emptyPage(),
    seedingRegistrationsPage: (state) => (id) => state.seedingRegistrations[String(id)] || emptyPage(),
    detail: (state) => state.detail,
    detailLoading: (state) => state.detailLoading,
    detailError: (state) => state.detailError,
    actionLoadingId: (state) => state.actionLoadingId,
    actionError: (state) => state.actionError,
    competitionPaymentMethods: (state) => (id) => state.competitionPaymentMethods[String(id)] || [],
  },
  mutations: {
    START_APPROVED_COMPETITIONS(state, filters) {
      state.approvedCompetitions.requestId += 1;
      state.approvedCompetitions.filters = { ...filters };
      state.approvedCompetitions.loading = true;
      state.approvedCompetitions.error = null;
    },
    FINISH_APPROVED_COMPETITIONS(state, { requestId, result }) {
      if (state.approvedCompetitions.requestId !== requestId) return;
      state.approvedCompetitions.items = result.items;
      state.approvedCompetitions.pagination = result.pagination;
      state.approvedCompetitions.loading = false;
    },
    FAIL_APPROVED_COMPETITIONS(state, { requestId, error }) {
      if (state.approvedCompetitions.requestId !== requestId) return;
      state.approvedCompetitions.error = error;
      state.approvedCompetitions.loading = false;
    },
    START_LIST(state, { key, filters }) {
      const page = key === 'my' || key === 'organizer' ? state[key] : (state.competitions[key] ||= emptyPage());
      page.requestId += 1;
      page.filters = { ...filters };
      page.loading = true;
      page.error = null;
    },
    FINISH_LIST(state, { key, requestId, result }) {
      const page = key === 'my' || key === 'organizer' ? state[key] : state.competitions[key];
      if (!page || page.requestId !== requestId) return;
      page.items = result.items;
      page.pagination = result.pagination;
      page.loading = false;
    },
    FAIL_LIST(state, { key, requestId, error }) {
      const page = key === 'my' || key === 'organizer' ? state[key] : state.competitions[key];
      if (!page || page.requestId !== requestId) return;
      page.error = error;
      page.loading = false;
    },
    START_SEEDING_REGISTRATIONS(state, competitionId) {
      const page = state.seedingRegistrations[String(competitionId)] ||= emptyPage();
      page.requestId += 1;
      page.loading = true;
      page.error = null;
    },
    FINISH_SEEDING_REGISTRATIONS(state, { competitionId, requestId, result }) {
      const page = state.seedingRegistrations[String(competitionId)];
      if (!page || page.requestId !== requestId) return;
      page.items = result.items;
      page.pagination = result.pagination;
      page.loading = false;
    },
    FAIL_SEEDING_REGISTRATIONS(state, { competitionId, requestId, error }) {
      const page = state.seedingRegistrations[String(competitionId)];
      if (!page || page.requestId !== requestId) return;
      page.error = error;
      page.loading = false;
    },
    START_DETAIL(state, owner) {
      state.detailRequestId += 1;
      state.detail = null;
      state.detailOwner = owner;
      state.detailLoading = true;
      state.detailError = null;
    },
    SET_DETAIL(state, { requestId, registration }) {
      if (requestId !== state.detailRequestId) return;
      state.detail = registration;
      state.detailLoading = false;
    },
    FAIL_DETAIL(state, { requestId, error }) {
      if (requestId !== state.detailRequestId) return;
      state.detailError = error;
      state.detailLoading = false;
    },
    SET_ACTION_LOADING(state, id) { state.actionLoadingId = id; state.actionError = null; },
    SET_ACTION_ERROR(state, error) { state.actionError = error; },
    CLEAR_ACTION_LOADING(state) { state.actionLoadingId = null; },
    UPDATE_REGISTRATION(state, registration) {
      if (state.detail && String(state.detail.id) === String(registration.id)) state.detail = registration;
      state.organizer.items = state.organizer.items.map((item) => String(item.id) === String(registration.id) ? { ...item, ...registration } : item);
      Object.values(state.competitions).forEach((page) => {
        page.items = page.items.map((item) => String(item.id) === String(registration.id) ? { ...item, ...registration } : item);
      });
      state.my.items = state.my.items.map((item) => String(item.id) === String(registration.id) ? { ...item, ...registration } : item);
    },
    SET_MY_DETAIL(state, registration) {
      if (state.detailOwner === 'player') state.detail = registration;
      state.my.items = state.my.items.map((item) => String(item.id) === String(registration.id) ? { ...item, ...registration } : item);
    },
    CLEAR_DETAIL(state) { state.detail = null; state.detailError = null; state.detailOwner = null; },
    SET_COMPETITION_PAYMENT_METHODS(state, { id, methods }) { state.competitionPaymentMethods[String(id)] = methods; },
  },
  actions: {
    async fetchApprovedSeedingRegistrations({ commit, state }, competitionId) {
      const id = String(competitionId ?? '');
      if (!id) throw new Error('A competition ID is required.');
      commit('START_SEEDING_REGISTRATIONS', id);
      const requestId = state.seedingRegistrations[id].requestId;
      try {
        const result = await registrationsService.getApprovedSeedingRegistrations(id);
        commit('FINISH_SEEDING_REGISTRATIONS', { competitionId: id, requestId, result });
        return result;
      } catch (error) {
        commit('FAIL_SEEDING_REGISTRATIONS', { competitionId: id, requestId, error: error?.message || 'Unable to load approved players.' });
        throw error;
      }
    },
    async fetchApprovedCompetitions({ commit, state }, filters = {}) {
      commit('START_APPROVED_COMPETITIONS', filters);
      const requestId = state.approvedCompetitions.requestId;
      try {
        const result = await registrationsService.getMyApprovedCompetitions(filters);
        commit('FINISH_APPROVED_COMPETITIONS', { requestId, result });
        return result;
      } catch (error) {
        commit('FAIL_APPROVED_COMPETITIONS', { requestId, error: error?.message || 'Unable to load approved competitions.' });
        throw error;
      }
    },
    async fetchPage({ commit, state }, { scope, competitionId, filters = {} }) {
      const key = scope === 'competition' ? String(competitionId) : scope;
      commit('START_LIST', { key, filters });
      const requestId = (key === 'my' || key === 'organizer' ? state[key] : state.competitions[key]).requestId;
      try {
        const result = scope === 'my'
          ? await registrationsService.getMyRegistrations(filters)
          : scope === 'organizer'
            ? await registrationsService.getOrganizerRegistrations(filters)
            : await registrationsService.getCompetitionRegistrations(competitionId, filters);
        commit('FINISH_LIST', { key, requestId, result });
        return result;
      } catch (error) {
        commit('FAIL_LIST', { key, requestId, error: error?.message || 'Unable to load registrations.' });
        throw error;
      }
    },
    async fetchDetails({ commit, state }, { id, owner = 'player' }) {
      commit('START_DETAIL', owner);
      const requestId = state.detailRequestId;
      try {
        const registration = owner === 'organizer'
          ? await registrationsService.getOrganizerRegistrationDetails(id)
          : await registrationsService.getRegistrationDetails(id);
        commit('SET_DETAIL', { requestId, registration });
        return registration;
      } catch (error) {
        commit('FAIL_DETAIL', { requestId, error: error?.message || 'Unable to load registration details.' });
        throw error;
      }
    },
    async fetchCompetitionPaymentMethods({ commit }, { id, type }) {
      const methods = await registrationsService.getCompetitionPaymentMethods(id, type);
      commit('SET_COMPETITION_PAYMENT_METHODS', { id, methods });
      return methods;
    },
    async joinCompetition({ commit }, { competitionId, notes = '', paymentMethod = null }) {
      const registration = await registrationsService.joinCompetition(competitionId, notes, undefined, {}, paymentMethod);
      commit('SET_MY_DETAIL', registration);
      return registration;
    },
    async uploadPaymentProof({ commit }, { registrationId, file }) {
      commit('SET_ACTION_LOADING', registrationId);
      try {
        const registration = await registrationsService.uploadPaymentProof(registrationId, file);
        commit('UPDATE_REGISTRATION', registration);
        return registration;
      } catch (error) {
        commit('SET_ACTION_ERROR', error?.message || 'Unable to upload payment proof.');
        throw error;
      } finally {
        commit('CLEAR_ACTION_LOADING');
      }
    },
    async loadPaymentProof(_context, registrationId) {
      return registrationsService.getPaymentProof(registrationId);
    },
    async loadPaymentProofAttempt(_context, { registrationId, attemptId }) {
      return registrationsService.getPaymentProofAttempt(registrationId, attemptId);
    },
    async changePaymentMethod({ commit }, { registrationId, paymentMethod }) {
      commit('SET_ACTION_LOADING', registrationId);
      try {
        const registration = await registrationsService.changePaymentMethod(registrationId, paymentMethod);
        commit('UPDATE_REGISTRATION', registration);
        return registration;
      } catch (error) {
        commit('SET_ACTION_ERROR', error?.message || 'Unable to change payment method.');
        throw error;
      } finally { commit('CLEAR_ACTION_LOADING'); }
    },
    async organizerAction({ commit }, { id, action, value }) {
      commit('SET_ACTION_LOADING', id);
      try {
        let registration;
        if (action === 'issuePaymentLink') registration = await registrationsService.issuePaymentLink(id, value);
        else if (action === 'sendPaymentInstructions') registration = value?.payment_link
          ? await registrationsService.issuePaymentLink(id, value.payment_link)
          : await registrationsService.issuePaymentInstructions(id, value);
        else if (action === 'confirmCashReceived') registration = await registrationsService.recordCashReceipt(id);
        else if (action === 'approve') registration = await registrationsService.approveRegistration(id);
        else if (action === 'reject') registration = await registrationsService.rejectRegistration(id, value);
        else if (action === 'rejectPayment') registration = await registrationsService.rejectPaymentProof(id, value);
        else throw new Error('Unsupported registration action.');
        commit('UPDATE_REGISTRATION', registration);
        return registration;
      } catch (error) {
        commit('SET_ACTION_ERROR', error?.message || 'Unable to update registration.');
        throw error;
      } finally {
        commit('CLEAR_ACTION_LOADING');
      }
    },
    clearDetail({ commit }) { commit('CLEAR_DETAIL'); },
  },
};
