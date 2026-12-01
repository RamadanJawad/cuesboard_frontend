import { createDefaultLeagueDraft } from '../../mocks/createLeague.mock';
import { normalizeRegistrationType, normalizeSocialLinks, roundRobinRoundCount } from '../../constants/competitionForm';
import { createLeagueService } from '../../services/modules/createLeague.service';
import { tournamentsService } from '../../services/modules/tournaments.service.js';
import { normalizeEstimatedMatchDuration } from '../../utils/estimatedMatchDuration';

export default {
  namespaced: true,
  state: () => ({ draft: null, loading: false, saving: false, error: null }),
  getters: {
    draft: (state) => state.draft,
    loading: (state) => state.loading,
    error: (state) => state.error,
    roundRobinMatchCount: (state) => {
      const players = Number(state.draft?.format?.maxPlayers) || 0;
      const rounds = Number(state.draft?.format?.rounds) || 0;
      return (players * (players - 1) / 2) * rounds;
    },
  },
  mutations: {
    SET_DRAFT(state, draft) {
      const defaults = createDefaultLeagueDraft();
      const source = draft || {};
      const additional = { ...defaults.additional, ...source.additional };
      const basic = { ...defaults.basic, ...source.basic };
      basic.tags = Array.isArray(source.basic?.tags) ? source.basic.tags : Array.isArray(source.additional?.tags) ? source.additional.tags : defaults.basic.tags;
      basic.visibility = source.basic?.visibility ?? source.additional?.visibility ?? defaults.basic.visibility;
      basic.city = source.basic?.city ?? source.venues?.find((venue) => venue?.primary)?.city ?? defaults.basic.city;
      basic.cover = source.basic?.cover ?? source.additional?.cover ?? source.basic?.logo ?? defaults.basic.cover;
      basic.coverCrop = source.basic?.coverCrop ?? source.additional?.coverCrop ?? defaults.basic.coverCrop;
      basic.approvalRequired = typeof source.basic?.approvalRequired === 'boolean'
        ? source.basic.approvalRequired
        : typeof source.format?.approvalRequired === 'boolean'
          ? source.format.approvalRequired
          : typeof source.additional?.approvalRequired === 'boolean'
            ? source.additional.approvalRequired
            : source.format?.joinApproval !== 'Automatic approval';
      additional.contactEmail = String(source.additional?.contactEmail ?? source.additional?.email ?? defaults.additional.contactEmail);
      additional.whatsapp = String(source.additional?.whatsapp ?? defaults.additional.whatsapp ?? '');
      additional.supportContact = String(source.additional?.supportContact ?? source.additional?.email ?? source.additional?.contactEmail ?? defaults.additional.supportContact);
      additional.playerRequirements = String(source.additional?.playerRequirements ?? source.format?.playerRequirements ?? defaults.additional.playerRequirements);
      const legacyRules = [source.additional?.rules, source.additional?.rulesSummary, source.format?.rulesSummary, source.format?.rules]
        .map((value) => String(value ?? '').trim()).filter(Boolean);
      additional.rules = [...new Set(legacyRules)].join('\n\n').slice(0, 5000);
      additional.dressType = String(source.additional?.dressType ?? source.additional?.dressCode ?? '');
      additional.prizeNotes = String(source.additional?.prizeNotes ?? source.additional?.prizeNote ?? source.format?.prizeNotes ?? defaults.additional.prizeNotes).slice(0, 5000);
      additional.refundPolicy = source.additional?.refundPolicy ?? defaults.additional.refundPolicy;
      additional.documents = Array.isArray(source.additional?.documents) ? source.additional.documents : defaults.additional.documents;
      additional.socialLinks = normalizeSocialLinks(source.additional?.socialLinks ?? defaults.additional.socialLinks);
      delete additional.dressCode;
      delete additional.banner;
      delete additional.logo;
      delete additional.cover;
      delete additional.coverCrop;
      delete additional.email;
      delete additional.prizeNote;
      delete additional.visibility;
      delete additional.approvalRequired;
      delete additional.tags;
      delete additional.rulesSummary;
      const format = { ...defaults.format, ...source.format, format: 'round_robin', maxPlayers: source.format?.maxPlayers ?? source.format?.playersPerDivision ?? defaults.format.maxPlayers, rounds: roundRobinRoundCount(source.format?.maxPlayers ?? source.format?.playersPerDivision ?? defaults.format.maxPlayers), entryFee: source.format?.entryFee ?? defaults.format.entryFee, prizePool: source.format?.prizePool ?? defaults.format.prizePool };
      format.winConditionType = source.format?.winConditionType ?? source.format?.win_condition_type
        ?? (source.format?.bestOf != null || source.format?.best_of != null ? 'best_of' : defaults.format.winConditionType);
      format.bestOf = source.format?.bestOf ?? source.format?.best_of ?? defaults.format.bestOf;
      const raceToMatch = String(format.raceTo ?? '').match(/\d+/);
      format.raceTo = raceToMatch ? Number(raceToMatch[0]) : 7;
      format.ruleset = format.ruleset || (format.gameType === 'Snooker' ? 'World Snooker Rules' : 'World Pool Rules');
      format.handicap = Boolean(format.handicap);
      format.registrationType = normalizeRegistrationType(format.registrationType);
      delete format.joinApproval;
      delete format.approvalRequired;
      delete format.prizeNotes;
      delete format.playerRequirements;
      delete format.rules;
      delete format.rulesSummary;
      delete format.leagueFormat;
      delete format.playersPerDivision;
      delete format.playoffs;
      const schedule = { ...defaults.schedule, ...source.schedule };
      schedule.seasonName = source.schedule?.seasonName ?? source.schedule?.name ?? defaults.schedule.seasonName;
      schedule.registrationStartDate = source.schedule?.registrationStartDate ?? source.schedule?.registrationOpens ?? defaults.schedule.registrationStartDate;
      schedule.registrationDeadline = source.schedule?.registrationDeadline ?? source.schedule?.registrationCloses ?? defaults.schedule.registrationDeadline;
      schedule.estimatedMatchValue = source.schedule?.estimatedMatchValue ?? source.schedule?.estimated_match_value ?? defaults.schedule.estimatedMatchValue;
      schedule.estimatedMatchType = source.schedule?.estimatedMatchType ?? source.schedule?.estimated_match_type ?? defaults.schedule.estimatedMatchType;
      const estimatedMatchDuration = normalizeEstimatedMatchDuration(schedule.estimatedMatchValue, schedule.estimatedMatchType);
      schedule.estimatedMatchValue = estimatedMatchDuration.value;
      schedule.estimatedMatchType = estimatedMatchDuration.type;
      schedule.firstMatchTime = source.schedule?.firstMatchTime ?? source.schedule?.matchStartTime ?? defaults.schedule.firstMatchTime;
      schedule.matchFrequency = source.schedule?.matchFrequency ?? source.schedule?.frequency ?? defaults.schedule.matchFrequency;
      if (schedule.matchFrequency === 'Biweekly') schedule.matchFrequency = 'Monthly';
      delete schedule.name;
      delete schedule.registrationOpens;
      delete schedule.registrationCloses;
      delete schedule.matchStartTime;
      delete schedule.frequency;
      delete schedule.playoffs;
      // Competition branding has one cover. Legacy logo data is accepted as a
      // migration source above, then removed from the editable form state.
      delete basic.logo;
      delete format.divisions;
      delete format.playersPerDivision;
      delete format.eligibility;
      state.draft = {
        ...defaults,
        ...source,
        type: 'league',
        basic,
        status: source.status || 'draft',
        format,
        schedule,
        venues: Array.isArray(source.venues) ? source.venues.map((venue) => {
          const sourceVenue = venue || {};
          return {
            ...(defaults.venues.find((defaultVenue) => defaultVenue.id === sourceVenue.id) || {}),
            ...sourceVenue,
          };
        }) : defaults.venues,
        additional,
        confirmed: Boolean(source.confirmed),
      };
    }, CLEAR_DRAFT(state) { state.draft = null; }, SET_LOADING(state, value) { state.loading = value; }, SET_SAVING(state, value) { state.saving = value; }, SET_ERROR(state, value) { state.error = value; },
    UPDATE_FIELD(state, { section, key, value }) {
      if (!state.draft?.[section]) return;
      if (section === 'schedule' && ['estimatedMatchValue', 'estimatedMatchType'].includes(key)) {
        const duration = normalizeEstimatedMatchDuration(
          key === 'estimatedMatchValue' ? value : state.draft.schedule.estimatedMatchValue,
          key === 'estimatedMatchType' ? value : state.draft.schedule.estimatedMatchType,
        );
        state.draft.schedule.estimatedMatchValue = duration.value;
        state.draft.schedule.estimatedMatchType = duration.type;
        return;
      }
      const limitedTextField = section === 'additional' && key === 'prizeNote';
      state.draft[section][key] = section === 'format' && key === 'format'
        ? 'round_robin'
        : section === 'format' && ['raceTo', 'bestOf'].includes(key)
          ? (value === '' ? '' : Number(value))
          : limitedTextField ? String(value ?? '').slice(0, 5000) : value;
      if (section === 'format' && key === 'maxPlayers') state.draft.format.rounds = roundRobinRoundCount(value);
      if (section === 'format') state.draft.format.format = 'round_robin';
    },
    SET_VENUES(state, venues) { state.draft.venues = venues; }, SET_CONFIRMED(state, value) { state.draft.confirmed = value; },
  },
  actions: {
    async ensureDraft({ state, commit }) {
      if (state.draft) return;
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try { commit('SET_DRAFT', await createLeagueService.getDraft()); }
      catch (error) {
        console.error('Unable to initialize Create League draft.', error);
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to initialize the league draft.');
      } finally { commit('SET_LOADING', false); }
    },
    setDraft({ commit }, draft) { commit('SET_DRAFT', draft); },
    clearDraft({ commit }) { commit('CLEAR_DRAFT'); },
    async loadForEdit({ commit }, id) {
      commit('SET_LOADING', true);
      commit('SET_ERROR', null);
      try {
        const draft = await createLeagueService.getCompetition(id);
        commit('SET_DRAFT', draft);
        return draft;
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to load league details.');
        throw error;
      } finally { commit('SET_LOADING', false); }
    },
    loadApprovedParticipants(_, competitionId) { return tournamentsService.getApprovedParticipants(competitionId); },
    updateField({ commit }, payload) { commit('UPDATE_FIELD', payload); }, setVenues({ commit }, venues) { commit('SET_VENUES', venues); }, setConfirmed({ commit }, value) { commit('SET_CONFIRMED', value); },
    async saveDraft({ state, commit }, payload = state.draft) {
      const draft = payload?.draft || payload || state.draft;
      const creationMode = payload?.creationMode || 'normal';
      const playerIds = payload?.playerIds || [];
      const playerNames = payload?.playerNames || [];
      commit('SET_SAVING', true);
      commit('SET_ERROR', null);
      try {
        const saved = await createLeagueService.saveDraft(draft, { creationMode, playerIds, playerNames });
        if (saved?.id) commit('SET_DRAFT', { ...state.draft, id: saved.id, status: saved.status || 'draft', serverRecord: saved });
        return saved;
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to create league draft.');
        throw error;
      } finally { commit('SET_SAVING', false); }
    },
    async publish({ state, commit }, payload = state.draft) {
      const draft = payload?.draft || payload || state.draft;
      const creationMode = payload?.creationMode || 'normal';
      const playerIds = payload?.playerIds || [];
      const playerNames = payload?.playerNames || [];
      commit('SET_SAVING', true);
      commit('SET_ERROR', null);
      try {
        const published = await createLeagueService.publish(draft, { creationMode, playerIds, playerNames });
        if (published?.id) commit('SET_DRAFT', { ...state.draft, id: published.id, status: published.status || 'published', serverRecord: published });
        return published;
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to publish league.');
        throw error;
      } finally { commit('SET_SAVING', false); }
    },
    async updateLeague({ state, commit }, { originalDocumentIds = [], rosterChanges = {} } = {}) {
      commit('SET_SAVING', true);
      commit('SET_ERROR', null);
      try {
        const saved = await createLeagueService.updateLeague(state.draft, originalDocumentIds, rosterChanges);
        if (saved?.id) commit('SET_DRAFT', { ...state.draft, status: saved.status || state.draft.status, serverRecord: saved });
        return saved;
      } catch (error) {
        commit('SET_ERROR', error instanceof Error ? error.message : 'Unable to update league.');
        throw error;
      } finally { commit('SET_SAVING', false); }
    },
  },
};
