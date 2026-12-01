import { getAuthSessionSnapshot } from '../../services/api/client.js';
import { notificationsService } from '../../services/modules/notifications.service.js';

const COUNT_REFRESH_MS = 45_000;
const COUNT_CACHE_MS = 30_000;

function storedLocale() {
  if (typeof localStorage !== 'undefined') return localStorage.getItem('cuearena-locale') || 'en';
  if (typeof document !== 'undefined' && document.documentElement.lang) return document.documentElement.lang;
  return 'en';
}

function initialState() {
  return {
    items: [],
    previewItems: [],
    pagination: null,
    currentPage: 1,
    perPage: 15,
    unreadOnly: false,
    listLoading: false,
    listError: null,
    listLoaded: false,
    listRequestId: 0,
    previewLoading: false,
    previewError: null,
    previewLoaded: false,
    previewRequestId: 0,
    unreadCount: 0,
    countLoading: false,
    countError: null,
    countLoaded: false,
    countRequestId: 0,
    markingAll: false,
    readingIds: [],
    sessionIdentity: null,
  };
}

function clearNotifications(state, identity) {
  state.items = [];
  state.previewItems = [];
  state.pagination = null;
  state.currentPage = 1;
  state.perPage = 15;
  state.unreadOnly = false;
  state.listLoading = false;
  state.listError = null;
  state.listLoaded = false;
  state.listRequestId += 1;
  state.previewLoading = false;
  state.previewError = null;
  state.previewLoaded = false;
  state.previewRequestId += 1;
  state.unreadCount = 0;
  state.countLoading = false;
  state.countError = null;
  state.countLoaded = false;
  state.countRequestId += 1;
  state.markingAll = false;
  state.readingIds = [];
  state.sessionIdentity = identity;
}

function localizedMerge(previousItems, nextItems) {
  const previousById = new Map(previousItems.map((item) => [item.id, item]));
  return nextItems.map((next) => {
    const previous = previousById.get(next.id);
    if (!previous) return next;
    return {
      ...next,
      id: previous.id,
      type: previous.type,
      action_type: previous.action_type,
      action_id: previous.action_id,
      read_at: previous.read_at,
      locallyRead: previous.locallyRead,
    };
  });
}

function updateReadState(items, id, readAt) {
  return items.map((item) => item.id === id
    ? { ...item, read_at: readAt || item.read_at, locallyRead: true }
    : item);
}

export function createNotificationsModule({
  service = notificationsService,
  getLocale = storedLocale,
  getSession = getAuthSessionSnapshot,
  now = () => Date.now(),
  setIntervalFn = (...args) => setInterval(...args),
  clearIntervalFn = (id) => clearInterval(id),
} = {}) {
  const pollLeases = new Set();
  const countPromises = new Map();
  const countFetchedAt = new Map();
  const readPromises = new Map();
  const markAllPromises = new Map();
  let pollTimer = null;
  let pollDispatch = null;

  function pollCount() {
    if (typeof document !== 'undefined' && document.hidden) return;
    pollDispatch?.('fetchUnreadCount', { force: true }).catch(() => {});
  }

  function syncPolling(dispatch) {
    pollDispatch = dispatch;
    if (pollLeases.size && pollTimer == null) {
      pollTimer = setIntervalFn(pollCount, COUNT_REFRESH_MS);
      if (typeof window !== 'undefined') window.addEventListener('focus', pollCount);
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', pollCount);
    } else if (!pollLeases.size && pollTimer != null) {
      clearIntervalFn(pollTimer);
      pollTimer = null;
      if (typeof window !== 'undefined') window.removeEventListener('focus', pollCount);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', pollCount);
      pollDispatch = null;
    }
  }

  function isCurrent(context, identity) {
    return context.state.sessionIdentity === identity
      && context.rootGetters['auth/isAuthenticated']
      && context.rootGetters['auth/sessionIdentity'] === identity;
  }

  return {
    namespaced: true,
    state: initialState,
    getters: {
      items: (state) => state.items,
      previewItems: (state) => state.previewItems,
      unreadCount: (state) => state.unreadCount,
      pagination: (state) => state.pagination,
      unreadOnly: (state) => state.unreadOnly,
      listLoading: (state) => state.listLoading,
      listError: (state) => state.listError,
    },
    mutations: {
      RESET_SESSION(state, identity) {
        clearNotifications(state, identity);
      },
      START_LIST(state, { requestId, page, perPage, unreadOnly, identity }) {
        if (state.sessionIdentity !== identity) clearNotifications(state, identity);
        if (state.unreadOnly !== unreadOnly || state.perPage !== perPage || state.currentPage !== page) {
          state.items = [];
          state.pagination = null;
          state.listLoaded = false;
        }
        state.listRequestId = requestId;
        state.currentPage = page;
        state.perPage = perPage;
        state.unreadOnly = unreadOnly;
        state.listLoading = true;
        state.listError = null;
      },
      FINISH_LIST(state, { requestId, identity, result, preserveLocale }) {
        if (state.listRequestId !== requestId || state.sessionIdentity !== identity) return;
        state.items = preserveLocale ? localizedMerge(state.items, result.items) : result.items;
        state.pagination = result.pagination;
        state.currentPage = result.pagination.currentPage;
        state.perPage = result.pagination.perPage;
        state.listLoading = false;
        state.listError = null;
        state.listLoaded = true;
      },
      FAIL_LIST(state, { requestId, identity, error }) {
        if (state.listRequestId !== requestId || state.sessionIdentity !== identity) return;
        state.listLoading = false;
        state.listError = error;
      },
      START_PREVIEW(state, { requestId, identity }) {
        if (state.sessionIdentity !== identity) clearNotifications(state, identity);
        state.previewRequestId = requestId;
        state.previewLoading = true;
        state.previewError = null;
      },
      FINISH_PREVIEW(state, { requestId, identity, result, preserveLocale }) {
        if (state.previewRequestId !== requestId || state.sessionIdentity !== identity) return;
        state.previewItems = preserveLocale ? localizedMerge(state.previewItems, result.items) : result.items;
        state.previewLoading = false;
        state.previewError = null;
        state.previewLoaded = true;
      },
      FAIL_PREVIEW(state, { requestId, identity, error }) {
        if (state.previewRequestId !== requestId || state.sessionIdentity !== identity) return;
        state.previewLoading = false;
        state.previewError = error;
      },
      START_COUNT(state, { requestId, identity }) {
        if (state.sessionIdentity !== identity) clearNotifications(state, identity);
        state.countRequestId = requestId;
        state.countLoading = true;
        state.countError = null;
      },
      FINISH_COUNT(state, { requestId, identity, count }) {
        if (state.countRequestId !== requestId || state.sessionIdentity !== identity) return;
        state.unreadCount = count;
        state.countLoading = false;
        state.countError = null;
        state.countLoaded = true;
      },
      FAIL_COUNT(state, { requestId, identity, error }) {
        if (state.countRequestId !== requestId || state.sessionIdentity !== identity) return;
        state.countLoading = false;
        state.countError = error;
      },
      SET_READING(state, id) {
        if (!state.readingIds.includes(id)) state.readingIds.push(id);
      },
      MARK_ONE_READ(state, { id, notification }) {
        const current = state.items.find((item) => item.id === id)
          || state.previewItems.find((item) => item.id === id);
        const wasUnread = Boolean(current && !current.read_at && !current.locallyRead);
        state.items = updateReadState(state.items, id, notification?.read_at);
        state.previewItems = updateReadState(state.previewItems, id, notification?.read_at);
        state.readingIds = state.readingIds.filter((value) => value !== id);
        if (wasUnread) state.unreadCount = Math.max(0, state.unreadCount - 1);
      },
      FAIL_READ(state, { id, identity }) {
        if (state.sessionIdentity !== identity) return;
        state.readingIds = state.readingIds.filter((value) => value !== id);
      },
      START_MARK_ALL(state) {
        state.markingAll = true;
      },
      MARK_ALL_READ(state, updated) {
        state.items = state.items.map((item) => item.read_at || item.locallyRead ? item : { ...item, locallyRead: true });
        state.previewItems = state.previewItems.map((item) => item.read_at || item.locallyRead ? item : { ...item, locallyRead: true });
        state.unreadCount = Math.max(0, state.unreadCount - updated);
        state.markingAll = false;
        state.readingIds = [];
      },
      FAIL_MARK_ALL(state, identity) {
        if (state.sessionIdentity !== identity) return;
        state.markingAll = false;
      },
    },
    actions: {
      async activateSession({ state, commit, dispatch }, { identity, lease }) {
        if (state.sessionIdentity !== identity) {
          commit('RESET_SESSION', identity);
          countFetchedAt.clear();
        }
        pollLeases.add(lease);
        syncPolling(dispatch);
        return dispatch('fetchUnreadCount');
      },
      releaseSession(_context, { lease }) {
        pollLeases.delete(lease);
        syncPolling(pollDispatch || (() => Promise.resolve()));
      },
      clearSession({ commit, dispatch }, identity) {
        commit('RESET_SESSION', identity);
        countFetchedAt.clear();
        pollLeases.clear();
        syncPolling(dispatch);
      },
      async fetchUnreadCount(context, { force = false, afterMutation = false } = {}) {
        const identity = context.rootGetters['auth/sessionIdentity'];
        if (!isCurrent(context, identity)) return context.state.unreadCount;
        if (afterMutation) {
          const pending = countPromises.get(identity);
          if (pending) await pending.catch(() => {});
          return context.dispatch('fetchUnreadCount', { force: true });
        }
        if (countPromises.has(identity)) return countPromises.get(identity);
        const fetchedAt = countFetchedAt.get(identity) || 0;
        if (!force && context.state.countLoaded && now() - fetchedAt < COUNT_CACHE_MS) return context.state.unreadCount;

        const requestId = context.state.countRequestId + 1;
        context.commit('START_COUNT', { requestId, identity });
        const request = service.getUnreadCount(getLocale(), getSession())
          .then((count) => {
            if (isCurrent(context, identity)) {
              context.commit('FINISH_COUNT', { requestId, identity, count });
              countFetchedAt.set(identity, now());
            }
            return count;
          })
          .catch((error) => {
            context.commit('FAIL_COUNT', { requestId, identity, error: error?.message || 'Unable to load unread notifications.' });
            throw error;
          })
          .finally(() => {
            if (countPromises.get(identity) === request) countPromises.delete(identity);
          });
        countPromises.set(identity, request);
        return request;
      },
      async fetchPage(context, { page = 1, perPage = 15, unreadOnly = context.state.unreadOnly, preserveLocale = false } = {}) {
        const identity = context.rootGetters['auth/sessionIdentity'];
        if (!isCurrent(context, identity)) throw new Error('Sign in to view notifications.');
        const normalizedPage = Math.max(1, Number(page) || 1);
        const normalizedPerPage = Math.max(1, Math.min(50, Number(perPage) || 15));
        const requestId = context.state.listRequestId + 1;
        context.commit('START_LIST', { requestId, page: normalizedPage, perPage: normalizedPerPage, unreadOnly: unreadOnly === true, identity });
        try {
          const result = await service.list({ page: normalizedPage, per_page: normalizedPerPage, unread: unreadOnly === true }, getLocale(), getSession());
          if (isCurrent(context, identity)) context.commit('FINISH_LIST', { requestId, identity, result, preserveLocale });
          return result;
        } catch (error) {
          context.commit('FAIL_LIST', { requestId, identity, error: error?.message || 'Unable to load notifications.' });
          throw error;
        }
      },
      async fetchPreview(context, { force = false, preserveLocale = false } = {}) {
        const identity = context.rootGetters['auth/sessionIdentity'];
        if (!isCurrent(context, identity)) throw new Error('Sign in to view notifications.');
        if (!force && context.state.previewLoaded) return { items: context.state.previewItems };
        const requestId = context.state.previewRequestId + 1;
        context.commit('START_PREVIEW', { requestId, identity });
        try {
          const result = await service.list({ page: 1, per_page: 5 }, getLocale(), getSession());
          if (isCurrent(context, identity)) context.commit('FINISH_PREVIEW', { requestId, identity, result, preserveLocale });
          return result;
        } catch (error) {
          context.commit('FAIL_PREVIEW', { requestId, identity, error: error?.message || 'Unable to load notifications.' });
          throw error;
        }
      },
      async refreshLocalized({ state, dispatch }) {
        const requests = [];
        if (state.listLoaded || state.listLoading) {
          requests.push(dispatch('fetchPage', {
            page: state.currentPage,
            perPage: state.perPage,
            unreadOnly: state.unreadOnly,
            preserveLocale: state.listLoaded,
          }));
        }
        if (state.previewLoaded || state.previewLoading) {
          requests.push(dispatch('fetchPreview', { force: true, preserveLocale: state.previewLoaded }));
        }
        return Promise.allSettled(requests);
      },
      async markOneRead(context, rawId) {
        const id = String(rawId || '');
        if (!id) return null;
        const identity = context.rootGetters['auth/sessionIdentity'];
        if (!isCurrent(context, identity)) throw new Error('Sign in to update notifications.');
        const existing = context.state.items.find((item) => item.id === id)
          || context.state.previewItems.find((item) => item.id === id);
        if (existing && (existing.read_at || existing.locallyRead)) return existing;
        const key = `${identity}:${id}`;
        if (readPromises.has(key)) return readPromises.get(key);
        context.commit('SET_READING', id);
        const request = service.markRead(id, getLocale(), getSession())
          .then(async (notification) => {
            if (isCurrent(context, identity)) {
              context.commit('MARK_ONE_READ', { id, notification });
              await context.dispatch('fetchUnreadCount', { force: true, afterMutation: true }).catch(() => {});
            }
            return notification;
          })
          .catch((error) => {
            context.commit('FAIL_READ', { id, identity });
            throw error;
          })
          .finally(() => readPromises.delete(key));
        readPromises.set(key, request);
        return request;
      },
      async markAllRead(context) {
        const identity = context.rootGetters['auth/sessionIdentity'];
        if (!isCurrent(context, identity)) throw new Error('Sign in to update notifications.');
        if (markAllPromises.has(identity)) return markAllPromises.get(identity);
        context.commit('START_MARK_ALL');
        const request = service.markAllRead(getLocale(), getSession())
          .then(async (updated) => {
            if (isCurrent(context, identity)) {
              context.commit('MARK_ALL_READ', updated);
              await context.dispatch('fetchUnreadCount', { force: true, afterMutation: true }).catch(() => {});
            }
            return updated;
          })
          .catch((error) => {
            context.commit('FAIL_MARK_ALL', identity);
            throw error;
          })
          .finally(() => { markAllPromises.delete(identity); });
        markAllPromises.set(identity, request);
        return request;
      },
    },
  };
}

export default createNotificationsModule();
