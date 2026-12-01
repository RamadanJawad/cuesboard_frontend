import { challengesService } from '../../services/modules/challenges.service.js';

function isNotFound(error) { return Number(error?.status) === 404; }

function unavailableError() {
  return Object.assign(new Error('This Challenge is unavailable.'), { status: 404 });
}

function normalizePage(payload = {}) {
  const rows = Array.isArray(payload.data) ? payload.data : [];
  const total = Number(payload.total ?? payload.count ?? rows.length);
  const perPage = Number(payload.per_page ?? rows.length ?? 20) || 20;
  const currentPage = Number(payload.current_page ?? 1) || 1;
  return {
    items: rows,
    pagination: {
      total,
      count: Number(payload.count ?? rows.length),
      perPage,
      currentPage,
      totalPages: Number(payload.total_pages ?? payload.last_page ?? Math.ceil(total / perPage)) || 1,
    },
  };
}

export function createChallengesModule({ service = challengesService } = {}) {
  return {
    namespaced: true,
    state: () => ({
      items: [],
      pagination: { total: 0, count: 0, perPage: 20, currentPage: 1, totalPages: 1 },
      listLoading: false,
      listError: null,
      listRequest: 0,
      details: {},
      detailsLoading: {},
      detailsErrors: {},
      scoring: {},
      scoringLoading: {},
      scoringErrors: {},
      unavailable: {},
    }),
    getters: {
      items: (state) => state.items,
      pagination: (state) => state.pagination,
      listLoading: (state) => state.listLoading,
      listError: (state) => state.listError,
      detail: (state) => (id) => state.details[String(id)] || null,
      detailLoading: (state) => (id) => Boolean(state.detailsLoading[String(id)]),
      detailError: (state) => (id) => state.detailsErrors[String(id)] || null,
      scoring: (state) => (id) => state.scoring[String(id)] || null,
      scoringLoading: (state) => (id) => Boolean(state.scoringLoading[String(id)]),
      scoringError: (state) => (id) => state.scoringErrors[String(id)] || null,
      detailUnavailable: (state) => (id) => Boolean(state.unavailable[String(id)]),
    },
    mutations: {
      BEGIN_LIST(state, requestId) { state.listRequest = requestId; state.listLoading = true; state.listError = null; },
      SET_LIST(state, { requestId, page }) {
        if (state.listRequest !== requestId) return;
        const items = page.items.filter((item) => !state.unavailable[String(item?.id ?? '')]);
        const removed = page.items.length - items.length;
        state.items = items;
        state.pagination = removed ? {
          ...page.pagination,
          total: Math.max(0, page.pagination.total - removed),
          count: Math.max(0, page.pagination.count - removed),
        } : page.pagination;
        state.listLoading = false;
      },
      SET_LIST_ERROR(state, { requestId, error }) {
        if (state.listRequest !== requestId) return;
        state.listError = error;
        state.listLoading = false;
      },
      BEGIN_DETAIL(state, id) { state.detailsLoading = { ...state.detailsLoading, [id]: true }; state.detailsErrors = { ...state.detailsErrors, [id]: null }; },
      SET_DETAIL(state, { id, detail }) {
        if (state.unavailable[id]) {
          state.detailsLoading = { ...state.detailsLoading, [id]: false };
          return;
        }
        state.details = { ...state.details, [id]: detail };
        state.detailsLoading = { ...state.detailsLoading, [id]: false };
        state.detailsErrors = { ...state.detailsErrors, [id]: null };
      },
      SET_DETAIL_ERROR(state, { id, error }) {
        state.detailsLoading = { ...state.detailsLoading, [id]: false };
        state.detailsErrors = { ...state.detailsErrors, [id]: error };
      },
      BEGIN_SCORING(state, id) { state.scoringLoading = { ...state.scoringLoading, [id]: true }; state.scoringErrors = { ...state.scoringErrors, [id]: null }; },
      SET_SCORING(state, { id, scoring }) {
        if (state.unavailable[id]) {
          state.scoringLoading = { ...state.scoringLoading, [id]: false };
          return;
        }
        state.scoring = { ...state.scoring, [id]: scoring };
        state.scoringLoading = { ...state.scoringLoading, [id]: false };
        state.scoringErrors = { ...state.scoringErrors, [id]: null };
      },
      SET_SCORING_ERROR(state, { id, error }) {
        state.scoringLoading = { ...state.scoringLoading, [id]: false };
        state.scoringErrors = { ...state.scoringErrors, [id]: error };
      },
      REMOVE_CHALLENGE(state, id) {
        const key = String(id);
        if (!key) return;
        const newlyUnavailable = !state.unavailable[key];
        const wasVisible = state.items.some((item) => String(item.id) === key);
        state.unavailable = { ...state.unavailable, [key]: true };
        state.items = state.items.filter((item) => String(item.id) !== key);
        if (wasVisible) {
          state.pagination = {
            ...state.pagination,
            total: Math.max(0, Number(state.pagination.total || 0) - 1),
            count: Math.max(0, Number(state.pagination.count || 0) - 1),
          };
        }
        if (newlyUnavailable) {
          state.listRequest += 1;
          state.listLoading = false;
        }
        state.details = { ...state.details, [key]: null };
        state.detailsLoading = { ...state.detailsLoading, [key]: false };
        state.detailsErrors = { ...state.detailsErrors, [key]: null };
        state.scoring = { ...state.scoring, [key]: null };
        state.scoringLoading = { ...state.scoringLoading, [key]: false };
        state.scoringErrors = { ...state.scoringErrors, [key]: null };
      },
      PATCH_CHALLENGE(state, challenge) {
        const id = String(challenge?.id ?? '');
        if (!id || state.unavailable[id]) return;
        const existing = state.details[id] || {};
        state.details = { ...state.details, [id]: { ...existing, challenge: { ...existing.challenge, ...challenge } } };
        state.items = state.items.map((item) => String(item.id) === id ? { ...item, ...challenge } : item);
      },
      PATCH_SCORE(state, { id, event }) {
        const key = String(id);
        const scoreRevision = Number(event?.score_revision ?? event?.scoreRevision);
        const playerOneScore = event?.player_1_score ?? event?.playerOneScore;
        const playerTwoScore = event?.player_2_score ?? event?.playerTwoScore;
        const challengeStatuses = event?.challenge_statuses ?? event?.challengeStatuses;
        const winnerId = event?.winner_id ?? event?.winnerId ?? null;
        const updatedAt = event?.updated_at || event?.updatedAt;
        if (!Number.isSafeInteger(scoreRevision) || scoreRevision < 0
          || !Number.isSafeInteger(playerOneScore) || playerOneScore < 0
          || !Number.isSafeInteger(playerTwoScore) || playerTwoScore < 0
          || !['in_progress', 'completed', 'cancelled'].includes(challengeStatuses)) return;
        const detail = state.details[key];
        if (detail?.challenge && scoreRevision > Number(detail.challenge.score_revision ?? -1)) {
          const challenge = {
            ...detail.challenge,
            player_1_score: playerOneScore,
            player_2_score: playerTwoScore,
            score_revision: scoreRevision,
            challenge_statuses: challengeStatuses,
            winner_id: winnerId,
            updated_at: updatedAt || detail.challenge.updated_at,
          };
          state.details = { ...state.details, [key]: { ...detail, challenge } };
        }
        state.items = state.items.map((item) => String(item.id) === key && scoreRevision > Number(item.score_revision ?? -1)
          ? { ...item, player_1_score: playerOneScore, player_2_score: playerTwoScore, score_revision: scoreRevision, challenge_statuses: challengeStatuses, winner_id: winnerId, updated_at: updatedAt || item.updated_at }
          : item);
      },
    },
    actions: {
      async fetchList({ state, commit }, query = {}) {
        const requestId = Number(state.listRequest || 0) + 1;
        commit('BEGIN_LIST', requestId);
        try {
          const payload = query.mine
            ? await service.mine(query)
            : await service.list(query);
          const page = normalizePage(payload);
          commit('SET_LIST', { requestId, page });
          return page;
        } catch (error) {
          commit('SET_LIST_ERROR', { requestId, error: error?.message || 'Challenges could not be loaded.' });
          throw error;
        }
      },
      async fetchDetails({ state, commit }, id) {
        const key = String(id);
        if (state.unavailable[key]) throw unavailableError();
        commit('BEGIN_DETAIL', key);
        try {
          const [detail, score, units] = await Promise.all([
            service.get(key),
            service.getScore(key),
            service.getUnits(key),
          ]);
          const normalized = {
            ...(detail || {}),
            score: score || null,
            units: Array.isArray(units?.units) ? units.units : [],
          };
          if (state.unavailable[key]) throw unavailableError();
          commit('SET_DETAIL', { id: key, detail: normalized });
          return normalized;
        } catch (error) {
          if (isNotFound(error)) commit('REMOVE_CHALLENGE', key);
          else commit('SET_DETAIL_ERROR', { id: key, error: error?.message || 'Challenge details could not be loaded.' });
          throw error;
        }
      },
      async fetchScoring({ state, commit }, id) {
        const key = String(id);
        if (state.unavailable[key]) throw unavailableError();
        commit('BEGIN_SCORING', key);
        try {
          const scoring = await service.getScoring(key);
          if (state.unavailable[key]) throw unavailableError();
          commit('SET_SCORING', { id: key, scoring });
          return scoring;
        } catch (error) {
          if (isNotFound(error)) commit('REMOVE_CHALLENGE', key);
          else commit('SET_SCORING_ERROR', { id: key, error: error?.message || 'Scoring state could not be loaded.' });
          throw error;
        }
      },
      async mutateScoring({ commit }, { id, operation, unitId, payload }) {
        const methods = {
          startUnit: () => service.startUnit(id, payload),
          updateUnitScore: () => service.updateUnitScore(id, unitId, payload),
          recordShot: () => service.recordShot(id, unitId, payload),
          undoShot: () => service.undoShot(id, unitId, payload),
          completeUnit: () => service.completeUnit(id, unitId, payload),
          adjustScore: () => service.adjustScore(id, payload),
        };
        if (!methods[operation]) throw new Error('Unsupported Challenge scoring operation.');
        try {
          const scoring = await methods[operation]();
          commit('SET_SCORING', { id: String(id), scoring });
          if (scoring?.challenge) commit('PATCH_CHALLENGE', scoring.challenge);
          return scoring;
        } catch (error) {
          if (isNotFound(error)) commit('REMOVE_CHALLENGE', String(id));
          throw error;
        }
      },
      async create({ dispatch }, payload) {
        const result = await service.create(payload);
        // A list refresh is useful after creation, but its failure must not hide a
        // committed POST result or prevent navigation to the new Challenge.
        await dispatch('fetchList', { status: 'in_progress', page: 1, perPage: 20 }).catch(() => {});
        return result;
      },
      async cancel({ commit }, { id, payload }) {
        const result = await service.cancel(id, payload);
        const challenge = result?.challenge;
        if (challenge) commit('PATCH_CHALLENGE', challenge);
        if (result?.challenge) commit('SET_SCORING', { id: String(id), scoring: result });
        return result;
      },
      async deleteChallenge({ commit }, id) {
        const key = String(id);
        try {
          const result = await service.deleteChallenge(key);
          commit('REMOVE_CHALLENGE', key);
          return result;
        } catch (error) {
          if (isNotFound(error)) commit('REMOVE_CHALLENGE', key);
          throw error;
        }
      },
      markUnavailable({ commit }, id) { commit('REMOVE_CHALLENGE', String(id)); },
      applyLiveScore({ commit }, { id, event }) { commit('PATCH_SCORE', { id, event }); },
    },
  };
}

export default createChallengesModule();
