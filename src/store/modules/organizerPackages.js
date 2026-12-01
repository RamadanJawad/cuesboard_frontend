import { getAuthSessionSnapshot, isCurrentAuthSession } from '../../services/api/client.js';
import { organizerPackagesService } from '../../services/modules/organizerPackages.service.js';

function serializeError(error) {
  return {
    message: error instanceof Error ? error.message : 'Unable to load packages.',
    status: error?.status ?? null,
    payload: error?.payload ?? null,
  };
}

export function createOrganizerPackagesModule(service = organizerPackagesService) {
  let subscriptionsRequestId = 0;
  return {
    namespaced: true,
    state: () => ({ packages: [], loading: false, error: null, hasLoaded: false, identity: null,
      requests: [], requestsLoading: false, requestsLoaded: false, requestsError: null,
      subscriptions: [], subscriptionsLoading: false, subscriptionsLoaded: false, subscriptionsError: null, submitting: false }),
    getters: {
      packages: (state) => state.packages,
      loading: (state) => state.loading,
      error: (state) => state.error,
      hasLoaded: (state) => state.hasLoaded,
      requests: (state) => state.requests,
      requestsLoading: (state) => state.requestsLoading,
      requestsLoaded: (state) => state.requestsLoaded,
      requestsError: (state) => state.requestsError,
      pendingRequest: (state) => state.requests.find((request) => request.status === 'pending') || null,
      subscriptions: (state) => state.subscriptions,
      subscriptionsLoading: (state) => state.subscriptionsLoading,
      subscriptionsLoaded: (state) => state.subscriptionsLoaded,
      subscriptionsError: (state) => state.subscriptionsError,
      submitting: (state) => state.submitting,
    },
    mutations: {
      RESET_PRIVATE(state, identity) {
        subscriptionsRequestId += 1;
        Object.assign(state, { identity, requests: [], requestsLoading: false, requestsLoaded: false, requestsError: null,
          subscriptions: [], subscriptionsLoading: false, subscriptionsLoaded: false, subscriptionsError: null, submitting: false });
      },
      SET_PRIVATE(state, values) { Object.assign(state, values); },
      SET_PACKAGES(state, packages) { state.packages = packages; },
      SET_LOADING(state, value) { state.loading = value; },
      SET_ERROR(state, value) { state.error = value; },
      SET_HAS_LOADED(state, value) { state.hasLoaded = value; },
    },
    actions: {
      async loadPrivate({ state, commit }, kind) {
        const session = getAuthSessionSnapshot();
        if (state.identity !== session.generation) commit('RESET_PRIVATE', session.generation);
        const prefix = kind === 'requests' ? 'requests' : 'subscriptions';
        if (prefix === 'subscriptions' && state.subscriptionsLoading) return null;
        const requestId = prefix === 'subscriptions' ? ++subscriptionsRequestId : null;
        const requestIsCurrent = () => prefix !== 'subscriptions' || requestId === subscriptionsRequestId;
        const method = kind === 'requests' ? 'getMyPackageRequests' : 'getMySubscriptions';
        commit('SET_PRIVATE', {
          [`${prefix}Loading`]: true,
          [`${prefix}Error`]: null,
          ...(prefix === 'subscriptions' ? { subscriptions: [], subscriptionsLoaded: false } : {}),
        });
        try {
          const data = await service[method](session);
          if (!isCurrentAuthSession(session) || !requestIsCurrent()) return null;
          commit('SET_PRIVATE', { [prefix]: data, [`${prefix}Loaded`]: true });
          return data;
        } catch (error) {
          if (isCurrentAuthSession(session) && requestIsCurrent()) commit('SET_PRIVATE', { [`${prefix}Error`]: serializeError(error) });
          return null;
        } finally {
          if (isCurrentAuthSession(session) && requestIsCurrent()) commit('SET_PRIVATE', { [`${prefix}Loading`]: false });
        }
      },
      async submitRequest({ state, commit, dispatch }, id) {
        const session = getAuthSessionSnapshot();
        if (!session.token || state.identity !== session.generation) throw new Error('Sign in is required to request a package.');
        if (!state.requestsLoaded || state.requestsError || state.requestsLoading || state.requests.some((item) => item.status === 'pending') || state.submitting) throw new Error('Request eligibility could not be confirmed.');
        commit('SET_PRIVATE', { submitting: true });
        try {
          const request = await service.requestPackage(id, session);
          if (!isCurrentAuthSession(session)) throw new Error('Your session changed before the request completed.');
          commit('SET_PRIVATE', { requests: [request, ...state.requests.filter((item) => item.id !== request.id)] });
          await dispatch('loadPrivate', 'requests');
          return request;
        } catch (error) {
          if (isCurrentAuthSession(session)) await dispatch('loadPrivate', 'requests');
          throw error;
        } finally {
          if (isCurrentAuthSession(session)) commit('SET_PRIVATE', { submitting: false });
        }
      },
      async fetch({ commit, state }, { force = false } = {}) {
        if (state.loading) return state.packages;
        if (state.hasLoaded && !force) return state.packages;

        commit('SET_LOADING', true);
        commit('SET_ERROR', null);
        try {
          const packages = await service.list();
          commit('SET_PACKAGES', packages);
          commit('SET_HAS_LOADED', true);
          return packages;
        } catch (error) {
          commit('SET_ERROR', serializeError(error));
          return null;
        } finally {
          commit('SET_LOADING', false);
        }
      },
    },
  };
}

export default createOrganizerPackagesModule();
