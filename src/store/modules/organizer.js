import { organizerService } from '../../services/modules/organizer.service';
import { mergeMatchPages } from '../../utils/leagueFixtures.js';
import { getAuthSessionSnapshot, isCurrentAuthSession } from '../../services/api/client';
import { reconcileOrganizerMatchScore } from '../../utils/liveScorePatches.js';

const ORGANIZER_PROFILE_LOAD_TIMEOUT_MS = 12000;
let organizerProfileLoadInFlight = null;

export default {
  namespaced: true,
  state: () => ({ data: organizerService.getInitialData(), agreements: organizerService.getInitialAgreements(), loading: false, error: null, copied: false, profile: null, profileLoading: false, profileError: null, profileLoaded: false, profileNotFound: false, profileSessionIdentity: null, tournamentItems: [], tournamentsLoading: false, tournamentsLoaded: false, tournamentsError: null, tournamentSessionIdentity: null, tournamentPagination: null, tournamentDetail: null, tournamentDetailId: null, tournamentDetailLoading: false, tournamentDetailError: null, tournamentDetailSessionIdentity: null, tournamentDetailRequestId: null, tournamentMatchesById: {}, tournamentMatchesLoadingId: null, tournamentMatchesErrorId: null, tournamentMatchesError: null, tournamentMatchesRequestId: null, allMatches: [], allMatchesLoading: false, allMatchesError: null, allMatchesPagination: null, allMatchesRequestId: null, upcomingMatches: [], upcomingMatchesLoading: false, upcomingMatchesError: null, upcomingMatchesPagination: null, upcomingMatchesRequestId: null, attentionMatches: [], attentionMatchesLoading: false, attentionMatchesLoaded: false, attentionMatchesError: null, attentionMatchesPagination: null, attentionMatchesRequestId: null, attentionMatchesSessionIdentity: null, leagueItems: [], leaguesLoading: false, leaguesLoaded: false, leaguesError: null, leagueSessionIdentity: null, leaguePagination: null, venueItems: [], venuesLoading: false, venuesLoaded: false, venuesError: null, venueSessionIdentity: null }),
  getters: {
    data: (state) => state.data,
    loading: (state) => state.loading,
    error: (state) => state.error,
    copied: (state) => state.copied,
    agreements: (state) => state.agreements,
    profile: (state) => state.profile,
    profileLoading: (state) => state.profileLoading,
    profileError: (state) => state.profileError,
    profileLoaded: (state) => state.profileLoaded,
    profileNotFound: (state) => state.profileNotFound,
    tournamentItems: (state) => state.tournamentItems,
    tournamentsLoading: (state) => state.tournamentsLoading,
    tournamentsLoaded: (state) => state.tournamentsLoaded,
    tournamentsError: (state) => state.tournamentsError,
    tournamentPagination: (state) => state.tournamentPagination,
    tournamentDetail: (state) => state.tournamentDetail,
    tournamentDetailId: (state) => state.tournamentDetailId,
    tournamentDetailLoading: (state) => state.tournamentDetailLoading,
    tournamentDetailError: (state) => state.tournamentDetailError,
    competitionMatches: (state) => state.tournamentMatchesById,
    competitionMatchesLoadingId: (state) => state.tournamentMatchesLoadingId,
    competitionMatchesError: (state) => ({ id: state.tournamentMatchesErrorId, message: state.tournamentMatchesError }),
    allMatches: (state) => state.allMatches,
    allMatchesLoading: (state) => state.allMatchesLoading,
    allMatchesError: (state) => state.allMatchesError,
    allMatchesPagination: (state) => state.allMatchesPagination,
    upcomingMatches: (state) => state.upcomingMatches,
    upcomingMatchesLoading: (state) => state.upcomingMatchesLoading,
    upcomingMatchesError: (state) => state.upcomingMatchesError,
    upcomingMatchesPagination: (state) => state.upcomingMatchesPagination,
    attentionMatches: (state) => state.attentionMatches,
    attentionMatchesLoading: (state) => state.attentionMatchesLoading,
    attentionMatchesLoaded: (state) => state.attentionMatchesLoaded,
    attentionMatchesError: (state) => state.attentionMatchesError,
    attentionMatchesPagination: (state) => state.attentionMatchesPagination,
    leagueItems: (state) => state.leagueItems,
    leaguesLoading: (state) => state.leaguesLoading,
    leaguesLoaded: (state) => state.leaguesLoaded,
    leaguesError: (state) => state.leaguesError,
    leaguePagination: (state) => state.leaguePagination,
    venueItems: (state) => state.data?.venues || state.venueItems,
    venuesLoading: (state) => state.venuesLoading,
    venuesLoaded: (state) => state.venuesLoaded,
    venuesError: (state) => state.venuesError,
  },
  mutations: {
    SET_DATA(state, data) { state.data = data; },
    SET_LOADING(state, value) { state.loading = value; },
    SET_ERROR(state, value) { state.error = value; },
    SET_COPIED(state, value) { state.copied = value; },
    SET_AGREEMENTS(state, agreement) { state.agreements = agreement; },
    SET_PROFILE(state, profile) { state.profile = profile; },
    SET_PROFILE_LOADING(state, value) { state.profileLoading = value; },
    SET_PROFILE_ERROR(state, error) { state.profileError = error; },
    SET_PROFILE_LOADED(state, value) { state.profileLoaded = value; },
    SET_PROFILE_NOT_FOUND(state, value) { state.profileNotFound = value; },
    SET_PROFILE_SESSION_IDENTITY(state, value) { state.profileSessionIdentity = value; },
    SET_TOURNAMENTS(state, { items, pagination }) { state.tournamentItems = items; state.tournamentPagination = pagination; },
    SET_LEAGUES(state, { items, pagination }) { state.leagueItems = items; state.leaguePagination = pagination; },
    SET_LEAGUES_LOADING(state, value) { state.leaguesLoading = value; },
    SET_LEAGUES_LOADED(state, value) { state.leaguesLoaded = value; },
    SET_LEAGUES_ERROR(state, error) { state.leaguesError = error; },
    SET_LEAGUE_SESSION_IDENTITY(state, value) { state.leagueSessionIdentity = value; },
    SET_DELETED_TOURNAMENT(state, id) {
      state.tournamentItems = state.tournamentItems.filter((item) => String(item.id) !== String(id));
      if (state.tournamentPagination?.total != null) {
        state.tournamentPagination = { ...state.tournamentPagination, total: Math.max(0, state.tournamentPagination.total - 1) };
      }
    },
    SET_DELETED_LEAGUE(state, id) {
      state.leagueItems = state.leagueItems.filter((item) => String(item.id) !== String(id));
      if (state.leaguePagination?.total != null) {
        state.leaguePagination = { ...state.leaguePagination, total: Math.max(0, state.leaguePagination.total - 1) };
      }
    },
    SET_TOURNAMENTS_LOADING(state, value) { state.tournamentsLoading = value; },
    SET_TOURNAMENT_DETAIL_REQUEST(state, { id, requestId }) { state.tournamentDetailId = id; state.tournamentDetailRequestId = requestId; state.tournamentDetail = null; state.tournamentDetailError = null; state.tournamentDetailLoading = true; },
    SET_TOURNAMENT_DETAIL(state, { id, detail, sessionIdentity }) { state.tournamentDetailId = id; state.tournamentDetail = detail; state.tournamentDetailSessionIdentity = sessionIdentity; state.tournamentDetailError = null; },
    SET_TOURNAMENT_DETAIL_ERROR(state, { requestId, error }) { if (state.tournamentDetailRequestId === requestId) state.tournamentDetailError = error; },
    SET_TOURNAMENT_DETAIL_LOADING(state, { requestId, value }) { if (state.tournamentDetailRequestId === requestId) state.tournamentDetailLoading = value; },
    SET_TOURNAMENT_MATCHES_REQUEST(state, { id, requestId }) { state.tournamentMatchesLoadingId = id; state.tournamentMatchesErrorId = null; state.tournamentMatchesError = null; state.tournamentMatchesRequestId = requestId; },
    SET_TOURNAMENT_MATCHES(state, payload) {
      if (Array.isArray(payload)) {
        if (state.data) state.data.tournament.matches = payload;
        return;
      }
      const { id, requestId, result } = payload || {};
      if (state.tournamentMatchesRequestId !== requestId) return;
      const reconciledResult = Array.isArray(result?.matches)
        ? { ...result, matches: result.matches.map((match) => reconcileOrganizerMatchScore(id, match)) }
        : result;
      state.tournamentMatchesById = { ...state.tournamentMatchesById, [id]: reconciledResult };
      state.tournamentMatchesErrorId = null;
      state.tournamentMatchesError = null;
      if (state.data) {
        state.data.tournamentDetails ||= {};
        const detail = state.data.tournamentDetails[id] || (state.data.tournamentDetails[id] = {});
        detail.matchManagement = { ...(detail.matchManagement || {}), matches: reconciledResult.matches };
      }
      if (String(state.tournamentDetailId) === id && state.tournamentDetail) {
        state.tournamentDetail = {
          ...state.tournamentDetail,
          matchManagement: { ...(state.tournamentDetail.matchManagement || {}), matches: reconciledResult.matches },
        };
      }
    },
    SET_TOURNAMENT_MATCHES_ERROR(state, { id, requestId, error }) {
      if (state.tournamentMatchesRequestId !== requestId) return;
      state.tournamentMatchesErrorId = id;
      state.tournamentMatchesError = error;
    },
    SET_TOURNAMENT_MATCHES_LOADING(state, { requestId, value }) {
      if (state.tournamentMatchesRequestId === requestId && !value) state.tournamentMatchesLoadingId = null;
    },
    SET_ALL_MATCHES_REQUEST(state, requestId) { state.allMatchesRequestId = requestId; state.allMatchesLoading = true; state.allMatchesError = null; },
    SET_ALL_MATCHES(state, { requestId, result }) {
      if (state.allMatchesRequestId !== requestId) return;
      state.allMatches = result.matches.map((match) => reconcileOrganizerMatchScore(match.competitionId, match));
      state.allMatchesPagination = result.pagination;
    },
    SET_ALL_MATCHES_ERROR(state, { requestId, error }) {
      if (state.allMatchesRequestId === requestId) state.allMatchesError = error;
    },
    SET_ALL_MATCHES_LOADING(state, { requestId, value }) {
      if (state.allMatchesRequestId === requestId) state.allMatchesLoading = value;
    },
    SET_UPCOMING_MATCHES_REQUEST(state, requestId) { state.upcomingMatchesRequestId = requestId; state.upcomingMatchesLoading = true; state.upcomingMatchesError = null; },
    SET_UPCOMING_MATCHES(state, { requestId, result, append = false }) {
      if (state.upcomingMatchesRequestId !== requestId) return;
      if (append) {
        state.upcomingMatches = mergeMatchPages(state.upcomingMatches, result.matches);
      } else state.upcomingMatches = result.matches;
      state.upcomingMatchesPagination = result.pagination;
    },
    SET_UPCOMING_MATCHES_ERROR(state, { requestId, error }) {
      if (state.upcomingMatchesRequestId === requestId) state.upcomingMatchesError = error;
    },
    SET_UPCOMING_MATCHES_LOADING(state, { requestId, value }) {
      if (state.upcomingMatchesRequestId === requestId) state.upcomingMatchesLoading = value;
    },
    SET_ATTENTION_MATCHES_REQUEST(state, { requestId, sessionIdentity }) {
      state.attentionMatchesRequestId = requestId;
      state.attentionMatchesSessionIdentity = sessionIdentity;
      state.attentionMatchesLoading = true;
      state.attentionMatchesError = null;
    },
    SET_ATTENTION_MATCHES(state, { requestId, result }) {
      if (state.attentionMatchesRequestId !== requestId) return;
      state.attentionMatches = result.matches;
      state.attentionMatchesPagination = result.pagination;
      state.attentionMatchesLoaded = true;
    },
    SET_ATTENTION_MATCHES_ERROR(state, { requestId, error }) {
      if (state.attentionMatchesRequestId === requestId) state.attentionMatchesError = error;
    },
    SET_ATTENTION_MATCHES_LOADING(state, { requestId, value }) {
      if (state.attentionMatchesRequestId === requestId) state.attentionMatchesLoading = value;
    },
    SET_UPCOMING_MATCH_BY_ID(state, match) {
      const index = state.upcomingMatches.findIndex((item) => String(item.id) === String(match.id));
      if (index >= 0) state.upcomingMatches.splice(index, 1, { ...state.upcomingMatches[index], ...match });
      else if (match.apiStatus !== 'completed') state.upcomingMatches.push(match);
    },
    SET_TOURNAMENTS_LOADED(state, value) { state.tournamentsLoaded = value; },
    SET_TOURNAMENTS_ERROR(state, error) { state.tournamentsError = error; },
    SET_TOURNAMENT_SESSION_IDENTITY(state, value) { state.tournamentSessionIdentity = value; },
    SET_REQUEST_STATE(state, { id, request: updated }) {
      const request = state.data?.joinRequests.find((item) => item.id === id);
      if (request && updated) Object.assign(request, updated);
    },
    SET_MATCH(state, match) {
      const index = state.data?.matches.findIndex((item) => item.id === match.id) ?? -1;
      if (index >= 0) state.data.matches.splice(index, 1, match);
    },
    SET_TOURNAMENT_STATUS(state, { id, status }) { if (state.data) state.data.tournamentStatus[id] = status; },
    SET_DEFAULT_VENUE(state, id) {
      if (state.data) {
        state.data.defaultVenueId = id;
        state.data.venues.forEach((venue) => { venue.isDefault = venue.id === id; });
      }
      state.venueItems.forEach((venue) => { venue.isDefault = venue.id === id; });
    },
    SET_VENUES(state, venues) { state.venueItems = venues; if (state.data) state.data.venues = venues; },
    SET_VENUES_LOADING(state, value) { state.venuesLoading = value; },
    SET_VENUES_LOADED(state, value) { state.venuesLoaded = value; },
    SET_VENUES_ERROR(state, error) { state.venuesError = error; },
    SET_VENUE_SESSION_IDENTITY(state, value) { state.venueSessionIdentity = value; },
    SET_DELETED_VENUE(state, result) {
      if (!state.data) return;
      state.data.venues = result.venues;
      state.data.defaultVenueId = result.defaultVenueId;
      state.data.venues.forEach((venue) => { venue.isDefault = venue.id === result.defaultVenueId; });
      if (state.data.tournament) {
        state.data.tournament.venueIds = result.tournamentVenueIds;
        state.data.tournament.matches = result.tournamentMatches;
      }
      state.data.matches = result.matches;
      state.data.tournamentDetails = result.tournamentDetails;
    },
    SET_REGISTRATIONS(state, items) { if (state.data) state.data.tournament.registrations = items; },
    SET_TOURNAMENT_SEEDING_PLAYERS(state, { id, players }) {
      const detail = state.data?.tournamentDetails?.[id];
      if (detail) detail.seedingPlayers = players;
    },
    SET_TOURNAMENT_MATCH_MANAGEMENT(state, { id, matches }) {
      const normalizedId = String(id);
      const fetchedMatches = state.tournamentMatchesById[normalizedId];
      if (fetchedMatches) {
        state.tournamentMatchesById = {
          ...state.tournamentMatchesById,
          [normalizedId]: { ...fetchedMatches, matches },
        };
      }
      if (state.data) {
        state.data.tournamentDetails ||= {};
        const detail = state.data.tournamentDetails[normalizedId] || (state.data.tournamentDetails[normalizedId] = {});
        const management = detail.matchManagement || (detail.matchManagement = { matches: [] });
        management.matches = matches;
      }
      if (String(state.tournamentDetailId) === normalizedId && state.tournamentDetail) {
        const management = state.tournamentDetail.matchManagement || {};
        state.tournamentDetail = {
          ...state.tournamentDetail,
          matchManagement: { ...management, matches },
        };
      }
    },
    SET_TOURNAMENT_MATCH_BY_ID(state, { competitionId, match }) {
      const id = String(competitionId);
      const replace = (matches) => {
        const items = matches || [];
        const index = items.findIndex((item) => String(item.id) === String(match.id));
        const next = index < 0 ? [...items, match] : items.map((item, itemIndex) => itemIndex === index ? { ...item, ...match } : item);
        return next.sort((a, b) => Number(a.roundIndex ?? a.round_number ?? 0) - Number(b.roundIndex ?? b.round_number ?? 0)
          || Number(a.matchNumber ?? a.match_number ?? 0) - Number(b.matchNumber ?? b.match_number ?? 0));
      };
      const fetched = state.tournamentMatchesById[id];
      if (fetched) state.tournamentMatchesById = { ...state.tournamentMatchesById, [id]: { ...fetched, matches: replace(fetched.matches) } };
      if (state.data?.tournamentDetails?.[id]?.matchManagement) {
        state.data.tournamentDetails[id].matchManagement.matches = replace(state.data.tournamentDetails[id].matchManagement.matches);
      }
      if (String(state.tournamentDetailId) === id && state.tournamentDetail?.matchManagement) {
        state.tournamentDetail = { ...state.tournamentDetail, matchManagement: { ...state.tournamentDetail.matchManagement, matches: replace(state.tournamentDetail.matchManagement.matches) } };
      }
    },
  },
  actions: {
    async loadAllMatches({ state, commit }, query = {}) {
      const session = getAuthSessionSnapshot();
      const requestId = `all:${Date.now()}:${Math.random()}`;
      commit('SET_ALL_MATCHES_REQUEST', requestId);
      try {
        const result = await organizerService.getAllMatches(query, session);
        if (!isCurrentAuthSession(session) || state.allMatchesRequestId !== requestId) return null;
        commit('SET_ALL_MATCHES', { requestId, result });
        return result;
      } catch (error) {
        if (isCurrentAuthSession(session)) commit('SET_ALL_MATCHES_ERROR', {
          requestId,
          error: error instanceof Error ? error.message : 'Unable to load Organizer matches.',
        });
        throw error;
      } finally {
        commit('SET_ALL_MATCHES_LOADING', { requestId, value: false });
      }
    },
    async loadAttentionMatches({ state, commit, rootGetters }, { page = 1, perPage = 1, force = false } = {}) {
      const session = getAuthSessionSnapshot();
      const sessionIdentity = rootGetters['auth/sessionIdentity'];
      if (!force && state.attentionMatchesLoaded && state.attentionMatchesSessionIdentity === sessionIdentity) return {
        matches: state.attentionMatches,
        pagination: state.attentionMatchesPagination,
      };
      const requestId = `attention:${page}:${Date.now()}:${Math.random()}`;
      commit('SET_ATTENTION_MATCHES_REQUEST', { requestId, sessionIdentity });
      try {
        const result = await organizerService.getInProgressOrUnscheduledMatches({ page, perPage }, session);
        if (!isCurrentAuthSession(session) || state.attentionMatchesRequestId !== requestId) return null;
        commit('SET_ATTENTION_MATCHES', { requestId, result });
        return result;
      } catch (error) {
        if (isCurrentAuthSession(session)) commit('SET_ATTENTION_MATCHES_ERROR', {
          requestId,
          error: error instanceof Error ? error.message : 'Unable to load matches needing attention.',
        });
        throw error;
      } finally {
        commit('SET_ATTENTION_MATCHES_LOADING', { requestId, value: false });
      }
    },
    async loadUpcomingMatches({ state, commit }, { page = 1, perPage = 15, append = false } = {}) {
      const session = getAuthSessionSnapshot();
      const requestId = `upcoming:${page}:${Date.now()}:${Math.random()}`;
      commit('SET_UPCOMING_MATCHES_REQUEST', requestId);
      try {
        const result = await organizerService.getUpcomingMatches({ page, perPage }, session);
        if (!isCurrentAuthSession(session) || state.upcomingMatchesRequestId !== requestId) return null;
        commit('SET_UPCOMING_MATCHES', { requestId, result, append });
        return result;
      } catch (error) {
        if (isCurrentAuthSession(session)) commit('SET_UPCOMING_MATCHES_ERROR', {
          requestId,
          error: error instanceof Error ? error.message : 'Unable to load upcoming matches.',
        });
        throw error;
      } finally {
        commit('SET_UPCOMING_MATCHES_LOADING', { requestId, value: false });
      }
    },
    async loadTournamentDetails({ state, commit, rootGetters }, { id, force = false } = {}) {
      const normalizedId = String(id ?? '');
      if (!normalizedId) throw new Error('A competition ID is required.');
      const session = getAuthSessionSnapshot();
      const sessionIdentity = rootGetters['auth/sessionIdentity'];
      if (!force && state.tournamentDetailId === normalizedId && state.tournamentDetail && state.tournamentDetailSessionIdentity === sessionIdentity) return state.tournamentDetail;
      const requestId = `${normalizedId}:${Date.now()}:${Math.random()}`;
      commit('SET_TOURNAMENT_DETAIL_REQUEST', { id: normalizedId, requestId });
      try {
        const detail = await organizerService.getTournamentDetails(normalizedId, session);
        if (!isCurrentAuthSession(session) || state.tournamentDetailRequestId !== requestId) return null;
        if (!detail) throw new Error('This competition could not be found.');
        commit('SET_TOURNAMENT_DETAIL', { id: normalizedId, detail, sessionIdentity });
        return detail;
      } catch (error) {
        if (isCurrentAuthSession(session)) commit('SET_TOURNAMENT_DETAIL_ERROR', { requestId, error: error instanceof Error ? error.message : 'Unable to load competition details.' });
        throw error;
      } finally {
        commit('SET_TOURNAMENT_DETAIL_LOADING', { requestId, value: false });
      }
    },
    async loadMatchScheduleContext(_context, competitionId) {
      const session = getAuthSessionSnapshot();
      const result = await organizerService.getMatchScheduleContext(competitionId, session);
      if (!isCurrentAuthSession(session)) throw new Error('Your session changed while loading competition venues.');
      return result;
    },
    async loadTournamentMatches({ state, commit }, { id } = {}) {
      const normalizedId = String(id ?? '');
      if (!normalizedId) throw new Error('A competition ID is required.');
      const session = getAuthSessionSnapshot();
      const requestId = `${normalizedId}:matches:${Date.now()}:${Math.random()}`;
      commit('SET_TOURNAMENT_MATCHES_REQUEST', { id: normalizedId, requestId });
      try {
        const result = await organizerService.getTournamentMatches(normalizedId, session);
        if (!isCurrentAuthSession(session) || state.tournamentMatchesRequestId !== requestId) return null;
        commit('SET_TOURNAMENT_MATCHES', { id: normalizedId, requestId, result });
        return result;
      } catch (error) {
        if (isCurrentAuthSession(session)) commit('SET_TOURNAMENT_MATCHES_ERROR', {
          id: normalizedId,
          requestId,
          error: error instanceof Error ? error.message : 'Unable to load tournament matches.',
        });
        throw error;
      } finally {
        commit('SET_TOURNAMENT_MATCHES_LOADING', { requestId, value: false });
      }
    },
    async loadMatchScoringState(_context, matchId) {
      return organizerService.getMatchScoring(matchId);
    },
    async updateTournamentMatchScore(_context, { matchId, score }) {
      return organizerService.updateMatchScore(matchId, score);
    },
    async updateMatchScoringUnitScore(_context, { matchId, unitId, score }) {
      return organizerService.updateScoringUnitScore(matchId, unitId, score);
    },
    async updateMatchSchedule({ commit }, { competitionId, matchId, payload }) {
      const updated = await organizerService.updateMatchSchedule(matchId, payload);
      commit('SET_TOURNAMENT_MATCH_BY_ID', { competitionId, match: updated });
      commit('SET_UPCOMING_MATCH_BY_ID', updated);
      return updated;
    },
    async setMatchWinner({ commit, dispatch }, { competitionId, matchId, winnerId }) {
      const result = await organizerService.setMatchWinner(matchId, winnerId);
      commit('SET_TOURNAMENT_MATCH_BY_ID', { competitionId, match: result.match });
      commit('SET_UPCOMING_MATCH_BY_ID', result.match);
      if (result.nextMatch) commit('SET_TOURNAMENT_MATCH_BY_ID', { competitionId, match: result.nextMatch });
      if (result.nextMatch) commit('SET_UPCOMING_MATCH_BY_ID', result.nextMatch);
      let refreshFailed = false;
      try {
        await dispatch('loadTournamentMatches', { id: String(competitionId) });
      } catch {
        refreshFailed = true;
      }
      return { ...result, refreshFailed };
    },
    async loadTournaments({ state, commit, rootGetters }, { force = false, page = 1, perPage = 12 } = {}) {
      const session = getAuthSessionSnapshot();
      const sessionIdentity = rootGetters['auth/sessionIdentity'];
      if (!force && state.tournamentsLoaded && state.tournamentSessionIdentity === sessionIdentity) return state.tournamentItems;
      if (state.tournamentSessionIdentity && state.tournamentSessionIdentity !== sessionIdentity) {
        commit('SET_TOURNAMENTS', { items: [], pagination: null });
        commit('SET_TOURNAMENTS_LOADED', false);
      }
      commit('SET_TOURNAMENTS_LOADING', true);
      commit('SET_TOURNAMENTS_ERROR', null);
      try {
        const result = await organizerService.listTournaments(session, { page, perPage });
        if (!isCurrentAuthSession(session)) return [];
        commit('SET_TOURNAMENTS', result);
        commit('SET_TOURNAMENTS_LOADED', true);
        commit('SET_TOURNAMENT_SESSION_IDENTITY', sessionIdentity);
        return result.items;
      } catch (error) {
        if (isCurrentAuthSession(session)) commit('SET_TOURNAMENTS_ERROR', error instanceof Error ? error.message : 'Unable to load tournaments.');
        throw error;
      } finally {
        commit('SET_TOURNAMENTS_LOADING', false);
      }
    },
    async loadLeagues({ state, commit, rootGetters }, { force = false, page = 1, perPage = 12 } = {}) {
      const session = getAuthSessionSnapshot();
      const sessionIdentity = rootGetters['auth/sessionIdentity'];
      if (!force && state.leaguesLoaded && state.leagueSessionIdentity === sessionIdentity) return state.leagueItems;
      if (state.leagueSessionIdentity && state.leagueSessionIdentity !== sessionIdentity) {
        commit('SET_LEAGUES', { items: [], pagination: null });
        commit('SET_LEAGUES_LOADED', false);
      }
      commit('SET_LEAGUES_LOADING', true);
      commit('SET_LEAGUES_ERROR', null);
      try {
        const result = await organizerService.listLeagues(session, { page, perPage });
        if (!isCurrentAuthSession(session)) return [];
        commit('SET_LEAGUES', result);
        commit('SET_LEAGUES_LOADED', true);
        commit('SET_LEAGUE_SESSION_IDENTITY', sessionIdentity);
        return result.items;
      } catch (error) {
        if (isCurrentAuthSession(session)) commit('SET_LEAGUES_ERROR', error instanceof Error ? error.message : 'Unable to load leagues.');
        throw error;
      } finally {
        commit('SET_LEAGUES_LOADING', false);
      }
    },
    async deleteTournament({ commit }, id) {
      const session = getAuthSessionSnapshot();
      const result = await organizerService.deleteTournament(id);
      if (!isCurrentAuthSession(session)) throw new Error('Your session changed before the tournament could be deleted.');
      if (!result) return false;
      commit('SET_DELETED_TOURNAMENT', result.deletedTournamentId ?? id);
      return true;
    },
    async deleteLeague({ commit }, id) {
      const session = getAuthSessionSnapshot();
      const result = await organizerService.deleteLeague(id);
      if (!isCurrentAuthSession(session)) throw new Error('Your session changed before the league could be deleted.');
      if (!result) return false;
      commit('SET_DELETED_LEAGUE', result.deletedLeagueId ?? id);
      return true;
    },
    async loadProfile({ state, commit, rootGetters }, { force = false } = {}) {
      const session = getAuthSessionSnapshot();
      const sessionIdentity = rootGetters['auth/sessionIdentity'];
      if (!session.token) throw new Error('Sign in is required to load the organizer profile.');
      if (!force && state.profileLoaded && state.profileSessionIdentity === sessionIdentity) return state.profile;
      if (!force && organizerProfileLoadInFlight) return organizerProfileLoadInFlight;
      commit('SET_PROFILE', null);
      commit('SET_PROFILE_ERROR', null);
      commit('SET_PROFILE_LOADED', false);
      commit('SET_PROFILE_NOT_FOUND', false);
      commit('SET_PROFILE_LOADING', true);
      let timeoutId;
      const request = (async () => {
        try {
          const profile = await Promise.race([
            organizerService.getProfile(session),
            new Promise((resolve, reject) => {
              timeoutId = setTimeout(() => reject(new Error('Loading organizer profile timed out. Please try again.')), ORGANIZER_PROFILE_LOAD_TIMEOUT_MS);
            }),
          ]);
          if (!isCurrentAuthSession(session)) return null;
          commit('SET_PROFILE', profile);
          commit('SET_PROFILE_NOT_FOUND', !profile);
          commit('SET_PROFILE_LOADED', true);
          commit('SET_PROFILE_SESSION_IDENTITY', sessionIdentity);
          return profile;
        } catch (error) {
          if (isCurrentAuthSession(session)) {
            commit('SET_PROFILE_ERROR', error instanceof Error ? error.message : 'Unable to load organizer profile.');
            commit('SET_PROFILE_SESSION_IDENTITY', sessionIdentity);
          }
          throw error;
        } finally {
          clearTimeout(timeoutId);
          commit('SET_PROFILE_LOADING', false);
        }
      })();
      organizerProfileLoadInFlight = request;
      try {
        return await request;
      } finally {
        if (organizerProfileLoadInFlight === request) organizerProfileLoadInFlight = null;
      }
    },
    async saveProfile({ commit }, changes) {
      const session = getAuthSessionSnapshot();
      if (!session.token) throw new Error('Sign in is required to save the organizer profile.');
      const profile = await organizerService.saveProfile(changes, session);
      if (!isCurrentAuthSession(session)) throw new Error('Your session changed before the organizer profile could be saved.');
      commit('SET_PROFILE', profile);
      commit('SET_PROFILE_ERROR', null);
      commit('SET_PROFILE_LOADED', true);
      commit('SET_PROFILE_NOT_FOUND', false);
      return profile;
    },
    async loadVenues({ state, commit, rootGetters }) {
      const session = getAuthSessionSnapshot();
      const sessionIdentity = rootGetters['auth/sessionIdentity'];
      if (!session.token) throw new Error('Sign in is required to load venues.');
      if (state.venuesLoaded && state.venueSessionIdentity === sessionIdentity) return state.data?.venues || state.venueItems;
      if (state.venueSessionIdentity && state.venueSessionIdentity !== sessionIdentity) commit('SET_VENUES', []);
      commit('SET_VENUES_LOADED', false);
      commit('SET_VENUES_LOADING', true);
      commit('SET_VENUES_ERROR', null);
      try {
        const venues = await organizerService.listVenues(session);
        if (!isCurrentAuthSession(session)) return [];
        commit('SET_VENUES', venues);
        commit('SET_VENUES_LOADED', true);
        commit('SET_VENUE_SESSION_IDENTITY', sessionIdentity);
        return venues;
      } catch (error) {
        if (isCurrentAuthSession(session)) commit('SET_VENUES_ERROR', error instanceof Error ? error.message : 'Unable to load venues.');
        throw error;
      } finally {
        commit('SET_VENUES_LOADING', false);
      }
    },
    async loadAgreements({ commit }) {
      const agreement = await organizerService.loadAgreements();
      commit('SET_AGREEMENTS', agreement);
      return agreement;
    },
    async saveAgreements({ commit }, agreement) {
      const saved = await organizerService.saveAgreements(agreement);
      commit('SET_AGREEMENTS', saved);
      return saved;
    },
    async load({ commit, state }, { force = false, forceRemote = false } = {}) {
      if (state.data && !force) return state.data;
      commit('SET_LOADING', true); commit('SET_ERROR', null);
      try { const data = await organizerService.load({ forceRemote }); commit('SET_DATA', data); return data; }
      catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load organizer workspace.');
        if (forceRemote) throw error;
        return null;
      }
      finally { commit('SET_LOADING', false); }
    },
    async updateRequest({ commit }, payload) { const result = await organizerService.updateRequest(payload.id, payload); if (result) commit('SET_REQUEST_STATE', { id: payload.id, request: result }); return result; },
    async setDefaultVenue({ commit, state }, venue) {
      const currentVenue = state.venueItems.find((item) => item.id === venue.id)
        || state.data?.venues?.find((item) => item.id === venue.id)
        || venue;
      const session = getAuthSessionSnapshot();
      const result = await organizerService.updateVenue({ ...currentVenue, isDefault: true });
      if (!isCurrentAuthSession(session)) throw new Error('Your session changed before the venue could be updated.');
      if (!result) return false;
      const venues = (state.venueItems.length ? state.venueItems : state.data?.venues || [])
        .map((item) => item.id === result.id ? result : { ...item, isDefault: false });
      commit('SET_VENUES', venues);
      commit('SET_DEFAULT_VENUE', result.id);
      return true;
    },
    async updateMatch({ commit }, match) { const result = await organizerService.updateMatch(match); if (result) commit('SET_MATCH', result); return result; },
    async setTournamentStatus({ commit }, payload) { const status = await organizerService.setTournamentStatus(payload.id, payload.status); commit('SET_TOURNAMENT_STATUS', { ...payload, status }); },
    async addVenue({ commit, state }, venue) {
      const session = getAuthSessionSnapshot();
      const result = await organizerService.addVenue(venue);
      if (!isCurrentAuthSession(session)) throw new Error('Your session changed before the venue could be saved.');
      if (Array.isArray(result)) {
        commit('SET_VENUES', result);
        commit('SET_VENUES_LOADED', true);
        return result[0] || null;
      }
      const venues = [...(state.data?.venues || state.venueItems), result];
      commit('SET_VENUES', venues);
      commit('SET_VENUES_LOADED', true);
      return result;
    },
    async updateVenue({ commit, state }, venue) {
      const session = getAuthSessionSnapshot();
      const result = await organizerService.updateVenue(venue);
      if (!isCurrentAuthSession(session)) throw new Error('Your session changed before the venue could be updated.');
      if (!result) return false;
      if (Array.isArray(result)) commit('SET_VENUES', result);
      else commit('SET_VENUES', (state.data?.venues || state.venueItems).map((item) => item.id === result.id ? result : item));
      return true;
    },
    async deleteVenue({ commit, state }, id) {
      const session = getAuthSessionSnapshot();
      const result = await organizerService.deleteVenue(id);
      if (!isCurrentAuthSession(session)) throw new Error('Your session changed before the venue could be deleted.');
      if (!result) return false;
      if (result.deletedVenueId != null) {
        commit('SET_VENUES', (state.data?.venues || state.venueItems).filter((venue) => venue.id !== result.deletedVenueId));
      } else {
        commit('SET_DELETED_VENUE', result);
        commit('SET_VENUES', result.venues);
      }
      return true;
    },
    async updateMatches({ commit }, matches) { commit('SET_TOURNAMENT_MATCHES', await organizerService.updateTournamentMatches(matches)); },
    async updateTournamentMatchManagement({ commit }, { id, matches }) {
      const updated = await organizerService.updateTournamentMatchManagement(id, matches);
      if (updated) commit('SET_TOURNAMENT_MATCH_MANAGEMENT', { id, matches: updated });
      return Boolean(updated);
    },
    async generateTournamentMatches({ commit }, { id, matches }) {
      const result = await organizerService.generateTournamentMatches(id, matches);
      commit('SET_TOURNAMENT_MATCH_MANAGEMENT', { id, matches: result.matches });
      return result;
    },
    async updateRegistrations({ commit }, registrations) { commit('SET_REGISTRATIONS', await organizerService.updateRegistrations(registrations)); },
    async updateTournamentSeedingPlayers({ commit }, { id, players }) {
      const updated = await organizerService.updateTournamentSeedingPlayers(id, players);
      if (updated) commit('SET_TOURNAMENT_SEEDING_PLAYERS', { id, players: updated });
      return Boolean(updated);
    },
    setCopied({ commit }, value) { commit('SET_COPIED', value); },
  },
};
