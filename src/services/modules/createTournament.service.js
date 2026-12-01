import { createTournamentDraft, createTournamentMockApi } from '../../mocks/createTournament.mock.js';
import { apiConfig } from '../api/config.js';
import { ApiError, apiClient, getAuthSessionSnapshot } from '../api/client.js';
import { normalizeBreakFormat } from '../../constants/competitionForm.js';
import { omitUnchangedDisciplineFields } from '../../utils/competitionDisciplines.js';
import { scoringOptionsForUpdate, serializeScoringOptions } from '../../utils/competitionScoringProfiles.js';
import { isQuickCreateApiFieldExcluded } from '../../utils/tournamentCreationMode.js';
import { hasRosterChanges, liveRosterRequiredError, normalizeCompetitionPlayerNames } from '../../utils/competitionRoster.js';
import { completeCompetitionIdempotencyKey, getCompetitionIdempotencyKey } from '../api/competitionIdempotency.js';

function appendPlayerIds(form, playerIds = []) {
  if (!Array.isArray(playerIds)) return;
  playerIds.forEach((id, index) => {
    if (id !== undefined && id !== null && String(id).trim() !== '') {
      form.append(`player_ids[${index}]`, String(id));
    }
  });
}

export function buildTournamentCompetitionForm(draft, status, { creationMode = 'normal', playerIds = [], playerNames = [] } = {}) {
  const form = new FormData();
  const basic = draft?.basic || {};
  const game = draft?.gameFormat || {};
  const schedule = draft?.dateVenue || {};
  const additional = draft?.additional || {};
  const approvalRequired = Number(game.entryFee) > 0 ? true : basic.approvalRequired;
  const scoringOptions = serializeScoringOptions(game.scoringProfile, game.scoringOptions);
  const fields = {
    type: 'tournament',
    status,
    name: basic.name,
    description: basic.description,
    visibility: ({ 'Visible to everyone': 'public', Public: 'public', Unlisted: 'unlisted', Private: 'private' })[basic.visibility] || 'public',
    country_id: basic.countryId,
    city: basic.city,
    game_type: game.gameType,
    discipline: game.discipline,
    ruleset: game.ruleset,
    format: game.format,
    win_condition_type: game.winConditionType || 'race_to',
    race_to: (game.winConditionType || 'race_to') === 'race_to' ? game.raceTo : undefined,
    best_of: game.winConditionType === 'best_of' ? game.bestOf : undefined,
    max_players: game.maxPlayers,
    registration_type: game.registrationType,
    approval_required: approvalRequired,
    handicap: game.handicap,
    division: game.division,
    break_format: normalizeBreakFormat(game.breakFormat),
    rounds: game.format === 'round_robin' ? game.rounds : undefined,
    entry_fee: game.entryFee,
    accepted_payment_methods: game.acceptedPaymentMethods,
    prize_pool: game.prizePool,
    currency: game.currency || 'GBP',
    start_date: schedule.startDate,
    end_date: schedule.endDate,
    registration_start_date: schedule.registrationStartDate,
    registration_deadline: schedule.registrationDeadline,
    timezone: schedule.timezone,
    estimated_match_value: schedule.estimatedMatchValue,
    estimated_match_type: schedule.estimatedMatchType,
    check_in_time: schedule.checkInTime,
    first_match_time: schedule.firstMatchTime,
    last_match_time: schedule.lastMatchTime,
    checkout_time: schedule.checkoutTime,
    rules: additional.rules,
    dress_type: additional.dressType,
    refund_policy: additional.refundPolicy,
    player_requirements: additional.playerRequirements,
    welcome_message: additional.welcomeMessage,
    contact_email: additional.contactEmail,
    whatsapp: additional.whatsapp,
    support_contact: additional.supportContact,
    stream_url: additional.streamUrl,
    prize_notes: additional.prizeNotes,
  };
  Object.entries(fields).forEach(([key, value]) => {
    if (isQuickCreateApiFieldExcluded(key, creationMode)) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => form.append(`${key}[${index}]`, String(item)));
      return;
    }
    if (value !== undefined && value !== null && String(value).trim() !== '') form.append(key, String(value));
  });

  if (typeof basic.approvalRequired === 'boolean' || Number(game.entryFee) > 0) form.set('approval_required', approvalRequired ? '1' : '0');
  if (typeof game.handicap === 'boolean') form.set('handicap', game.handicap ? '1' : '0');
  if (scoringOptions) Object.entries(scoringOptions).forEach(([key, value]) => form.append(`scoring_options[${key}]`, String(value)));

  if (game.format === 'round_robin' && game.pointsSystem) {
    const points = game.pointsSystem && typeof game.pointsSystem === 'object'
      ? game.pointsSystem
      : String(game.pointsSystem).includes('Win = 2')
        ? { win: '2', loss: '0' }
        : { win: '3', draw: '1', loss: '0' };
    const preset = Number(points.win) === 2
      ? { win: 2, loss: 0 }
      : { win: 3, draw: 1, loss: 0 };
    Object.entries(preset).forEach(([key, value]) => form.append(`points_system[${key}]`, String(value)));
  }

  if (!isQuickCreateApiFieldExcluded('tags', creationMode)) {
    (basic.tags || []).filter(Boolean).forEach((tag, index) => form.append(`tags[${index}]`, String(tag)));
  }
  const venueIds = [...new Set((schedule.venueIds || (schedule.venueId ? [schedule.venueId] : [])).filter(Boolean))];
  venueIds.forEach((venueId, index) => form.append(`venues[${index}]`, String(venueId)));
  const primaryVenueId = schedule.venueId || venueIds[0];
  if (primaryVenueId) form.append('primary_venue_id', String(primaryVenueId));
  const socialLinks = Array.isArray(additional.socialLinks) ? additional.socialLinks : Object.values(additional.socialLinks || {});
  const populatedSocialLinks = socialLinks.filter((value) => String(value || '').trim());
  populatedSocialLinks.forEach((url, index) => form.append(`social_links[${index}]`, String(url)));
  if (typeof File !== 'undefined' && basic.coverFile instanceof File) form.append('cover', basic.coverFile);
  appendPlayerIds(form, playerIds);
  normalizeCompetitionPlayerNames(playerNames).forEach((name, index) => form.append(`player_names[${index}]`, name));
  let documentIndex = 0;
  if (!isQuickCreateApiFieldExcluded('documents', creationMode)) {
    (draft?.additional?.documents || []).forEach((document) => {
      if (typeof File !== 'undefined' && document.file instanceof File) {
        form.append(`documents[${documentIndex}]`, document.file);
        documentIndex += 1;
      }
    });
  }
  return form;
}

function mapCompetitionResponse(response) {
  if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
    throw new ApiError(response?.code || 400, response);
  }
  return response.data;
}

export function buildTournamentUpdatePayload(draft, rosterChanges = {}) {
  const basic = draft?.basic || {};
  const game = draft?.gameFormat || {};
  const schedule = draft?.dateVenue || {};
  const additional = draft?.additional || {};
  const payload = {
    status: draft?.status || 'draft',
    name: basic.name,
    description: basic.description,
    country_id: basic.countryId,
    city: basic.city,
    visibility: ({ 'Visible to everyone': 'public', Public: 'public', Unlisted: 'unlisted', Private: 'private' })[basic.visibility] || basic.visibility,
    game_type: game.gameType,
    discipline: game.discipline,
    ruleset: game.ruleset,
    scoring_options: scoringOptionsForUpdate(game.scoringProfile, game.scoringOptions, game.originalScoringOptions),
    format: game.format,
    win_condition_type: game.winConditionType || 'race_to',
    race_to: (game.winConditionType || 'race_to') === 'race_to' ? game.raceTo : null,
    best_of: game.winConditionType === 'best_of' && game.bestOf !== '' && game.bestOf != null ? Number(game.bestOf) : null,
    rounds: game.format === 'round_robin' ? game.rounds : null,
    points_system: game.format === 'round_robin' ? game.pointsSystem : null,
    handicap: game.handicap,
    division: game.division,
    break_format: normalizeBreakFormat(game.breakFormat),
    max_players: game.maxPlayers,
    start_date: schedule.startDate,
    end_date: schedule.endDate,
    registration_start_date: schedule.registrationStartDate,
    registration_deadline: schedule.registrationDeadline,
    timezone: schedule.timezone,
    estimated_match_value: schedule.estimatedMatchValue === '' || schedule.estimatedMatchValue == null ? null : Number(schedule.estimatedMatchValue),
    estimated_match_type: schedule.estimatedMatchType || null,
    check_in_time: schedule.checkInTime,
    first_match_time: schedule.firstMatchTime,
    last_match_time: schedule.lastMatchTime,
    checkout_time: schedule.checkoutTime,
    registration_type: game.registrationType,
    approval_required: Number(game.entryFee) > 0 ? true : basic.approvalRequired,
    entry_fee: game.entryFee,
    accepted_payment_methods: Array.isArray(game.acceptedPaymentMethods) ? [...game.acceptedPaymentMethods] : [],
    prize_pool: game.prizePool,
    currency: game.currency,
    prize_notes: additional.prizeNotes,
    refund_policy: additional.refundPolicy,
    rules: additional.rules,
    dress_type: additional.dressType,
    welcome_message: additional.welcomeMessage,
    contact_email: additional.contactEmail,
    whatsapp: additional.whatsapp,
    support_contact: additional.supportContact,
    player_requirements: additional.playerRequirements,
    stream_url: additional.streamUrl,
    social_links: (Array.isArray(additional.socialLinks) ? additional.socialLinks : Object.values(additional.socialLinks || {})).filter(Boolean),
    tags: (basic.tags || []).filter(Boolean),
    venues: [...new Set((schedule.venueIds || (schedule.venueId ? [schedule.venueId] : [])).filter(Boolean).map(Number))],
    primary_venue_id: schedule.venueId ? Number(schedule.venueId) : null,
  };
  const compatiblePayload = omitUnchangedDisciplineFields(payload, {
    gameType: game.gameType,
    discipline: game.discipline,
    originalGameType: game.originalGameType,
    originalDiscipline: game.originalDiscipline,
  });
  const result = Object.fromEntries(Object.entries(compatiblePayload).filter(([, value]) => value !== undefined && value !== ''));
  // Keep an empty string on update so organizers can clear a saved WhatsApp number.
  result.whatsapp = String(additional.whatsapp ?? '');
  if (Array.isArray(rosterChanges.playerIdsToAdd) && rosterChanges.playerIdsToAdd.length) {
    result.player_ids_to_add = [...rosterChanges.playerIdsToAdd];
  }
  if (Array.isArray(rosterChanges.playerIdsToRemove) && rosterChanges.playerIdsToRemove.length) {
    result.player_ids_to_remove = [...rosterChanges.playerIdsToRemove];
  }
  if (Array.isArray(rosterChanges.playerNamesToAdd) && rosterChanges.playerNamesToAdd.length) {
    result.player_names_to_add = normalizeCompetitionPlayerNames(rosterChanges.playerNamesToAdd);
  }
  return result;
}

async function requireSuccessfulResponse(response) {
  if (response?.success !== 1 || response?.status === 0) throw new ApiError(response?.code || 400, response);
  return response.data;
}

function isUploadedFile(value) {
  return typeof File !== 'undefined' && value instanceof File;
}

export const createTournamentService = {
  async getDraft() {
    if (apiConfig.useMockApi) return createTournamentMockApi.getDraft();
    return JSON.parse(JSON.stringify(createTournamentDraft));
  },
  async saveDraft(draft, options = {}) {
    if (apiConfig.useMockApi) {
      if ((Array.isArray(options.playerIds) && options.playerIds.length) || (Array.isArray(options.playerNames) && options.playerNames.length)) throw liveRosterRequiredError();
      return createTournamentMockApi.saveDraft({ ...draft, status: 'draft' });
    }
    if (draft?.id) throw new Error('This draft is already on the server. A tournament draft update API is not configured.');
    const session = getAuthSessionSnapshot();
    const form = buildTournamentCompetitionForm(draft, 'draft', options);
    const idempotencyScope = 'create-tournament';
    const idempotencyKey = form.has('player_names[0]') ? getCompetitionIdempotencyKey(idempotencyScope, form) : '';
    const response = await apiClient.post('/api/competitions', form, {
      authenticated: true,
      token: session.token,
      session,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
    const result = mapCompetitionResponse(response);
    if (idempotencyKey) completeCompetitionIdempotencyKey(idempotencyScope, idempotencyKey);
    return result;
  },
  async publish(draft, options = {}) {
    if (apiConfig.useMockApi) {
      if ((Array.isArray(options.playerIds) && options.playerIds.length) || (Array.isArray(options.playerNames) && options.playerNames.length)) throw liveRosterRequiredError();
      return createTournamentMockApi.publish({ ...draft, status: 'published' });
    }
    const session = getAuthSessionSnapshot();
    const form = buildTournamentCompetitionForm(draft, 'published', options);
    const idempotencyScope = 'create-tournament';
    const idempotencyKey = form.has('player_names[0]') ? getCompetitionIdempotencyKey(idempotencyScope, form) : '';
    const response = await apiClient.post('/api/competitions', form, {
      authenticated: true,
      token: session.token,
      session,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
    const result = mapCompetitionResponse(response);
    if (idempotencyKey) completeCompetitionIdempotencyKey(idempotencyScope, idempotencyKey);
    return result;
  },
  async updateTournament(draft, originalDocumentIds = [], rosterChanges = {}) {
    if (apiConfig.useMockApi) {
      if (hasRosterChanges(rosterChanges)) throw liveRosterRequiredError();
      return createTournamentMockApi.saveDraft(draft);
    }
    if (!draft?.id) throw new Error('A tournament ID is required to update it.');
    const session = getAuthSessionSnapshot();
    const id = encodeURIComponent(draft.id);
    const payload = buildTournamentUpdatePayload(draft, rosterChanges);
    const idempotencyScope = `update-competition-${id}`;
    const idempotencyKey = Array.isArray(payload.player_names_to_add) && payload.player_names_to_add.length
      ? getCompetitionIdempotencyKey(idempotencyScope, payload)
      : '';
    const requestOptions = { authenticated: true, token: session.token, session, ...(idempotencyKey ? { idempotencyKey } : {}) };
    // The JSON update never includes cover or document URLs. Upload requests below
    // are made only for newly selected browser files.
    const response = await apiClient.patch(`/api/competitions/${id}`, payload, requestOptions);
    const updated = await requireSuccessfulResponse(response);
    if (idempotencyKey) completeCompetitionIdempotencyKey(idempotencyScope, idempotencyKey);
    try {
      if (isUploadedFile(draft.basic?.coverFile)) {
        const cover = new FormData();
        cover.append('_method', 'PATCH');
        cover.append('cover', draft.basic.coverFile);
        await requireSuccessfulResponse(await apiClient.post(`/api/competitions/${id}`, cover, requestOptions));
      }
      const currentDocuments = draft.additional?.documents || [];
      const retainedIds = new Set(currentDocuments.filter((document) => !isUploadedFile(document.file)).map((document) => String(document.id)));
      for (const documentId of originalDocumentIds) {
        if (!retainedIds.has(String(documentId))) {
          await requireSuccessfulResponse(await apiClient.delete(`/api/competitions/${id}/documents/${encodeURIComponent(documentId)}`, requestOptions));
        }
      }
      for (const document of currentDocuments) {
        if (isUploadedFile(document.file)) {
          const form = new FormData();
          form.append('document', document.file);
          await requireSuccessfulResponse(await apiClient.post(`/api/competitions/${id}/documents`, form, requestOptions));
        }
      }
    } catch (error) {
      error.competitionUpdateResult = updated;
      throw error;
    }
    return updated;
  },
};
