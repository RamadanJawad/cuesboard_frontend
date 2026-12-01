import { createTournamentService } from '../../services/modules/createTournament.service';
import { createTournamentDraft } from '../../mocks/createTournament.mock';
import { normalizeRegistrationType, normalizeSocialLinks, normalizeTournamentFormat, roundRobinRoundCount } from '../../constants/competitionForm';
import { DEFAULT_REGION } from '../../constants/defaultRegion.js';
import { normalizeEstimatedMatchDuration } from '../../utils/estimatedMatchDuration';
import { tournamentsService } from '../../services/modules/tournaments.service.js';

function normalizeDraft(draft) {
  const source = draft || {};
  const defaults = JSON.parse(JSON.stringify(createTournamentDraft));
  const gameFormat = { ...defaults.gameFormat, ...source.gameFormat };
  gameFormat.winConditionType = source.gameFormat?.winConditionType ?? source.gameFormat?.win_condition_type
    ?? (source.gameFormat?.bestOf != null || source.gameFormat?.best_of != null ? 'best_of' : defaults.gameFormat.winConditionType);
  gameFormat.bestOf = source.gameFormat?.bestOf ?? source.gameFormat?.best_of ?? defaults.gameFormat.bestOf;
  gameFormat.format = gameFormat.format ? normalizeTournamentFormat(gameFormat.format, gameFormat.bracket) : '';
  gameFormat.maxPlayers = source.gameFormat?.maxPlayers ?? source.gameFormat?.players ?? defaults.gameFormat.maxPlayers;
  if (gameFormat.format === 'round_robin') gameFormat.rounds = roundRobinRoundCount(gameFormat.maxPlayers);
  gameFormat.prizePool = source.gameFormat?.prizePool ?? source.gameFormat?.prizeFund ?? defaults.gameFormat.prizePool;
  const registrationType = source.gameFormat?.registrationType ?? source.gameFormat?.registration ?? defaults.gameFormat.registrationType;
  gameFormat.registrationType = registrationType ? normalizeRegistrationType(registrationType) : '';
  gameFormat.handicap = source.gameFormat?.handicap ?? source.gameFormat?.handicapAvailable ?? defaults.gameFormat.handicap;
  delete gameFormat.bracket;
  delete gameFormat.players;
  delete gameFormat.pairing;
  delete gameFormat.prizeFund;
  delete gameFormat.registration;
  delete gameFormat.handicapAvailable;
  const dateVenue = { ...defaults.dateVenue, ...source.dateVenue };
  dateVenue.timezone = source.dateVenue && Object.prototype.hasOwnProperty.call(source.dateVenue, 'timezone')
    ? source.dateVenue.timezone
    : defaults.dateVenue.timezone || DEFAULT_REGION.timezone;
  dateVenue.registrationDeadline = source.dateVenue?.registrationDeadline ?? source.dateVenue?.deadline ?? defaults.dateVenue.registrationDeadline;
  dateVenue.registrationStartDate = source.dateVenue?.registrationStartDate ?? source.dateVenue?.registrationOpens ?? defaults.dateVenue.registrationStartDate;
  dateVenue.estimatedMatchValue = source.dateVenue?.estimatedMatchValue ?? source.dateVenue?.estimated_match_value ?? defaults.dateVenue.estimatedMatchValue;
  dateVenue.estimatedMatchType = source.dateVenue?.estimatedMatchType ?? source.dateVenue?.estimated_match_type ?? defaults.dateVenue.estimatedMatchType;
  const tournamentDuration = normalizeEstimatedMatchDuration(dateVenue.estimatedMatchValue, dateVenue.estimatedMatchType);
  dateVenue.estimatedMatchValue = tournamentDuration.value;
  dateVenue.estimatedMatchType = tournamentDuration.type;
  dateVenue.checkInTime = source.dateVenue?.checkInTime ?? source.dateVenue?.checkIn ?? defaults.dateVenue.checkInTime;
  dateVenue.firstMatchTime = source.dateVenue?.firstMatchTime ?? source.dateVenue?.firstMatch ?? defaults.dateVenue.firstMatchTime;
  delete dateVenue.deadline;
  delete dateVenue.checkIn;
  delete dateVenue.firstMatch;
  const additional = { ...defaults.additional, ...source.additional };
  const basic = { ...defaults.basic, ...source.basic };
  basic.tags = Array.isArray(source.basic?.tags) ? source.basic.tags : Array.isArray(source.additional?.tags) ? source.additional.tags : defaults.basic.tags;
  basic.country = source.basic?.country ?? source.dateVenue?.country ?? defaults.basic.country;
  basic.countryCode = source.basic?.countryCode ?? defaults.basic.countryCode;
  basic.countryId = source.basic?.countryId ?? defaults.basic.countryId;
  basic.city = source.basic?.city ?? source.dateVenue?.city ?? defaults.basic.city;
  basic.visibility = source.basic?.visibility ?? source.additional?.visibility ?? defaults.basic.visibility;
  basic.approvalRequired = typeof source.basic?.approvalRequired === 'boolean'
    ? source.basic.approvalRequired
    : typeof source.additional?.approvalRequired === 'boolean' ? source.additional.approvalRequired : defaults.basic.approvalRequired;
  if (Number(gameFormat.entryFee) > 0) basic.approvalRequired = true;
  const oldDressType = source.additional?.dressType
    ?? source.additional?.dressCode
    ?? source.gameFormat?.dressType
    ?? source.gameFormat?.dressCode
    ?? defaults.additional.dressType;

  delete gameFormat.dressType;
  delete gameFormat.dressCode;
  delete gameFormat.tableRules;
  delete additional.dressCode;
  additional.dressType = String(oldDressType ?? defaults.additional.dressType);
  additional.rules = String(additional.rules ?? additional.rulesSummary ?? '').slice(0, 20000);
  additional.prizeNotes = String(source.additional?.prizeNotes ?? source.additional?.prizeNote ?? defaults.additional.prizeNotes).slice(0, 10000);
  additional.playerRequirements = String(source.additional?.playerRequirements ?? source.additional?.requirements ?? defaults.additional.playerRequirements);
  additional.contactEmail = String(source.additional?.contactEmail ?? source.additional?.email ?? source.additional?.support ?? defaults.additional.contactEmail);
  additional.whatsapp = String(source.additional?.whatsapp ?? defaults.additional.whatsapp ?? '');
  additional.supportContact = String(source.additional?.supportContact ?? source.additional?.support ?? source.additional?.contactEmail ?? defaults.additional.supportContact);
  additional.welcomeMessage = String(source.additional?.welcomeMessage ?? defaults.additional.welcomeMessage);
  additional.socialLinks = normalizeSocialLinks(source.additional?.socialLinks ?? defaults.additional.socialLinks);
  additional.documents = Array.isArray(source.additional?.documents) ? source.additional.documents : defaults.additional.documents;
  delete additional.requirements;
  delete additional.email;
  delete additional.support;
  delete additional.prizeNote;
  delete additional.rulesSummary;
  delete additional.visibility;
  delete additional.approvalRequired;
  delete additional.tags;
  const hasSeparateLastMatchTime = Object.prototype.hasOwnProperty.call(source.dateVenue || {}, 'lastMatchTime');
  dateVenue.checkoutTime = String(hasSeparateLastMatchTime ? source.dateVenue?.checkoutTime ?? '' : '');
  dateVenue.lastMatchTime = String(hasSeparateLastMatchTime
    ? source.dateVenue?.lastMatchTime ?? ''
    : source.dateVenue?.checkoutTime ?? dateVenue.lastMatchTime ?? '');

  return {
    ...defaults,
    ...source,
    type: 'tournament',
    status: source.status || 'draft',
    basic,
    gameFormat,
    dateVenue,
    additional,
    confirmed: Boolean(source.confirmed),
  };
}

export default {
  namespaced: true,
  state: () => ({ draft: null, loading: false, error: null, saving: false }),
  getters: { draft: (state) => state.draft, loading: (state) => state.loading, error: (state) => state.error },
  mutations: {
    SET_DRAFT(state, draft) { state.draft = normalizeDraft(draft); },
    CLEAR_DRAFT(state) { state.draft = null; },
    SET_LOADING(state, value) { state.loading = value; },
    SET_ERROR(state, value) { state.error = value; },
    SET_SAVING(state, value) { state.saving = value; },
    UPDATE_FIELD(state, { section, key, value }) {
      if (!state.draft?.[section]) return;
      if (section === 'dateVenue' && ['estimatedMatchValue', 'estimatedMatchType'].includes(key)) {
        const duration = normalizeEstimatedMatchDuration(
          key === 'estimatedMatchValue' ? value : state.draft.dateVenue.estimatedMatchValue,
          key === 'estimatedMatchType' ? value : state.draft.dateVenue.estimatedMatchType,
        );
        state.draft.dateVenue.estimatedMatchValue = duration.value;
        state.draft.dateVenue.estimatedMatchType = duration.type;
        return;
      }
      const limits = { rules: 20000, prizeNotes: 10000 };
      const limit = section === 'additional' ? limits[key] : null;
      state.draft[section][key] = limit ? String(value ?? '').slice(0, limit)
        : section === 'gameFormat' && key === 'bestOf' ? (value === '' ? '' : Number(value))
          : value;
      if (section === 'gameFormat' && key === 'entryFee' && Number(value) > 0) {
        state.draft.basic.approvalRequired = true;
      }
      if (section === 'basic' && key === 'approvalRequired' && Number(state.draft.gameFormat.entryFee) > 0) {
        state.draft.basic.approvalRequired = true;
      }
      if (section === 'gameFormat' && key === 'maxPlayers' && state.draft.gameFormat.format === 'round_robin') {
        state.draft.gameFormat.rounds = roundRobinRoundCount(value);
      }
    },
    NORMALIZE_GAME_FORMAT(state) {
      if (!state.draft?.gameFormat) return;
      if (state.draft.gameFormat.format) state.draft.gameFormat.format = normalizeTournamentFormat(state.draft.gameFormat.format);
      if (state.draft.gameFormat.format === 'round_robin') state.draft.gameFormat.rounds = roundRobinRoundCount(state.draft.gameFormat.maxPlayers);
      delete state.draft.gameFormat.seeding;
    },
    SET_CONFIRMED(state, value) { if (state.draft) state.draft.confirmed = value; },
  },
  actions: {
    setDraft({ commit }, draft) { commit('SET_DRAFT', draft); },
    clearDraft({ commit }) { commit('CLEAR_DRAFT'); },
    async ensureDraft({ state, commit }, organizerName) {
      const currentOrganizerName = typeof organizerName === 'string' ? organizerName.trim() : '';
      if (state.draft) {
        commit('SET_DRAFT', state.draft);
        commit('NORMALIZE_GAME_FORMAT');
        commit('UPDATE_FIELD', { section: 'basic', key: 'organizer', value: currentOrganizerName });
        return state.draft;
      }
      commit('SET_LOADING', true); commit('SET_ERROR', null);
      try {
        const draft = await createTournamentService.getDraft();
        if (draft.basic) draft.basic.organizer = currentOrganizerName;
        commit('SET_DRAFT', draft);
        commit('NORMALIZE_GAME_FORMAT');
        return state.draft;
      }
      catch (error) { commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load tournament draft.'); }
      finally { commit('SET_LOADING', false); }
    },
    updateField({ commit }, payload) { commit('UPDATE_FIELD', payload); },
    setConfirmed({ commit }, value) { commit('SET_CONFIRMED', value); },
    loadApprovedParticipants(_, competitionId) { return tournamentsService.getApprovedParticipants(competitionId); },
    async saveDraft({ state, commit }, { creationMode = 'normal', playerIds = [], playerNames = [] } = {}) {
      commit('SET_SAVING', true);
      commit('SET_ERROR', null);
      try {
        const saved = await createTournamentService.saveDraft(state.draft, { creationMode, playerIds, playerNames });
        if (saved?.id) commit('SET_DRAFT', { ...state.draft, id: saved.id, status: saved.status || 'draft', serverRecord: saved });
        return saved;
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to create tournament draft.');
        throw error;
      } finally { commit('SET_SAVING', false); }
    },
    async publish({ state, commit }, { creationMode = 'normal', playerIds = [], playerNames = [] } = {}) {
      commit('SET_SAVING', true);
      commit('SET_ERROR', null);
      try {
        const published = await createTournamentService.publish(state.draft, { creationMode, playerIds, playerNames });
        if (published?.id) commit('SET_DRAFT', { ...state.draft, id: published.id, status: published.status || 'published', serverRecord: published });
        return published;
      }
      catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to publish tournament.');
        throw error;
      } finally { commit('SET_SAVING', false); }
    },
    async updateTournament({ state, commit }, { originalDocumentIds = [], rosterChanges = {} } = {}) {
      commit('SET_SAVING', true);
      commit('SET_ERROR', null);
      try {
        const updated = await createTournamentService.updateTournament(state.draft, originalDocumentIds, rosterChanges);
        if (updated?.id) commit('SET_DRAFT', { ...state.draft, serverRecord: updated });
        return updated;
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to update tournament.');
        throw error;
      } finally { commit('SET_SAVING', false); }
    },
  },
};
