import { createLeagueMockApi, createNewLeagueDraft } from '../../mocks/createLeague.mock.js';
import { apiConfig } from '../api/config.js';
import { ApiError, apiClient, getAuthSessionSnapshot } from '../api/client.js';
import { normalizeBreakFormat, toCompetitionContract } from '../../constants/competitionForm.js';
import { omitUnchangedDisciplineFields } from '../../utils/competitionDisciplines.js';
import { normalizeScoringOptions, scoringOptionsForUpdate, serializeScoringOptions } from '../../utils/competitionScoringProfiles.js';
import { isQuickLeagueApiFieldExcluded } from '../../utils/leagueCreationMode.js';
import { hasRosterChanges, liveRosterRequiredError, normalizeCompetitionPlayerNames } from '../../utils/competitionRoster.js';
import { completeCompetitionIdempotencyKey, getCompetitionIdempotencyKey } from '../api/competitionIdempotency.js';

function visibilityValue(value) {
  return ({ 'Visible to everyone': 'public', Public: 'public', Unlisted: 'unlisted', Private: 'private' })[value] || 'public';
}

function pointsValue(value) {
  if (value && typeof value === 'object') return value;
  if (String(value).includes('Win = 2')) return { win: '2', loss: '0' };
  return { win: '3', draw: '1', loss: '0' };
}

function appendPlayerIds(form, playerIds = []) {
  if (!Array.isArray(playerIds)) return;
  playerIds.forEach((id, index) => {
    if (id !== undefined && id !== null && String(id).trim() !== '') {
      form.append(`player_ids[${index}]`, String(id));
    }
  });
}

export function buildLeagueCompetitionForm(draft, status, { creationMode = 'normal', playerIds = [], playerNames = [] } = {}) {
  const form = new FormData();
  const basic = draft?.basic || {};
  const format = draft?.format || {};
  const schedule = draft?.schedule || {};
  const additional = draft?.additional || {};
  const scoringOptions = serializeScoringOptions(format.scoringProfile, format.scoringOptions);
  const fields = {
    type: 'league',
    status,
    name: basic.name,
    description: basic.description,
    visibility: visibilityValue(basic.visibility),
    country_id: basic.countryId,
    city: basic.city,
    game_type: format.gameType,
    discipline: format.discipline,
    ruleset: format.ruleset,
    win_condition_type: format.winConditionType || 'race_to',
    race_to: (format.winConditionType || 'race_to') === 'race_to' ? format.raceTo : undefined,
    best_of: format.winConditionType === 'best_of' ? format.bestOf : undefined,
    max_players: format.maxPlayers,
    rounds: format.rounds,
    handicap: format.handicap,
    division: format.division,
    break_format: normalizeBreakFormat(format.breakFormat),
    registration_type: format.registrationType,
    approval_required: basic.approvalRequired,
    entry_fee: format.entryFee,
    accepted_payment_methods: format.acceptedPaymentMethods,
    prize_pool: format.prizePool,
    currency: format.currency || 'GBP',
    season_name: schedule.seasonName,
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
    match_frequency: schedule.matchFrequency,
    break_weeks: schedule.breakWeeks,
    rules: additional.rules,
    dress_type: additional.dressType,
    refund_policy: additional.refundPolicy,
    player_requirements: additional.playerRequirements,
    welcome_message: additional.welcomeMessage,
    contact_email: additional.contactEmail,
    whatsapp: additional.whatsapp,
    support_contact: additional.supportContact,
    stream_url: additional.streamUrl,
    prize_notes: format.prizeNotes || additional.prizeNotes,
  };
  Object.entries(fields).forEach(([key, value]) => {
    if (isQuickLeagueApiFieldExcluded(key, creationMode)) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => form.append(`${key}[${index}]`, String(item)));
      return;
    }
    if (value !== undefined && value !== null && String(value).trim() !== '') form.append(key, String(value));
  });
  form.delete('handicap');
  form.delete('approval_required');
  if (typeof format.handicap === 'boolean') form.append('handicap', format.handicap ? '1' : '0');
  if (typeof basic.approvalRequired === 'boolean') form.append('approval_required', basic.approvalRequired ? '1' : '0');
  if (scoringOptions) Object.entries(scoringOptions).forEach(([key, value]) => form.append(`scoring_options[${key}]`, String(value)));

  if (format.pointsSystem && (typeof format.pointsSystem !== 'string' || format.pointsSystem.trim())) {
    const source = pointsValue(format.pointsSystem);
    const points = Number(source.win) === 2
      ? { win: 2, loss: 0 }
      : { win: 3, draw: 1, loss: 0 };
    Object.entries(points).forEach(([key, value]) => form.append(`points_system[${key}]`, String(value)));
  }
  (schedule.matchDays || []).forEach((day, index) => form.append(`match_days[${index}]`, String(day)));
  if (!isQuickLeagueApiFieldExcluded('tags', creationMode)) {
    (basic.tags || []).filter(Boolean).forEach((tag, index) => form.append(`tags[${index}]`, String(tag)));
  }

  const venues = Array.isArray(draft?.venues) ? draft.venues : [];
  const venueIds = [...new Set(venues.map((venue) => venue?.id).filter((id) => id !== undefined && id !== null && String(id).trim()))];
  venueIds.forEach((id, index) => form.append(`venues[${index}]`, String(id)));
  const primaryVenue = venues.find((venue) => venue.primary) || venues[0];
  if (primaryVenue?.id !== undefined && primaryVenue?.id !== null) form.append('primary_venue_id', String(primaryVenue.id));

  if (typeof File !== 'undefined' && basic.coverFile instanceof File) form.append('cover', basic.coverFile);
  appendPlayerIds(form, playerIds);
  normalizeCompetitionPlayerNames(playerNames).forEach((name, index) => form.append(`player_names[${index}]`, name));
  let documentIndex = 0;
  if (!isQuickLeagueApiFieldExcluded('documents', creationMode)) {
    (additional.documents || []).forEach((document) => {
      if (typeof File !== 'undefined' && document.file instanceof File) {
        form.append(`documents[${documentIndex}]`, document.file);
        documentIndex += 1;
      }
    });
  }
  const links = Array.isArray(additional.socialLinks) ? additional.socialLinks : Object.values(additional.socialLinks || {});
  const socialLinks = links.filter((value) => String(value || '').trim());
  socialLinks.forEach((url, index) => form.append(`social_links[${index}]`, String(url)));
  return form;
}

function mapCompetitionResponse(response) {
  if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
    throw new ApiError(response?.code || 400, response);
  }
  return response.data;
}

function requireSuccessfulResponse(response) {
  if (response?.success !== 1 || response?.status === 0) throw new ApiError(response?.code || 400, response);
  return response.data;
}

async function submit(draft, status, options = {}) {
  if (apiConfig.useMockApi) {
    if ((Array.isArray(options.playerIds) && options.playerIds.length) || (Array.isArray(options.playerNames) && options.playerNames.length)) throw liveRosterRequiredError();
    return status === 'published'
      ? createLeagueMockApi.publish({ ...draft, status })
      : createLeagueMockApi.saveDraft({ ...draft, status });
  }
  const session = getAuthSessionSnapshot();
  const form = buildLeagueCompetitionForm(draft, status, options);
  const idempotencyScope = 'create-league';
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
}

function isUploadedFile(value) {
  return typeof File !== 'undefined' && value instanceof File;
}

export function buildLeagueUpdatePayload(draft, rosterChanges = {}) {
  const contract = toCompetitionContract('league', draft);
  const payload = { ...contract };
  delete payload.cover;
  delete payload.documents;
  delete payload.organizer_id;
  delete payload.type;
  const venues = payload.venues;
  delete payload.venues;
  const format = draft?.format || {};
  const additional = draft?.additional || {};
  payload.status = draft?.status || 'published';
  payload.scoring_options = scoringOptionsForUpdate(format.scoringProfile, format.scoringOptions, format.originalScoringOptions);
  payload.points_system = format.pointsSystem ? pointsValue(format.pointsSystem) : undefined;
  payload.venues = (venues || []).map((venue) => venue?.id).filter((id) => id != null && String(id).trim());
  payload.primary_venue_id = (venues || []).find((venue) => venue?.primary)?.id ?? venues?.[0]?.id;
  payload.social_links = (Array.isArray(additional.socialLinks) ? additional.socialLinks : Object.values(additional.socialLinks || {})).filter((value) => String(value || '').trim());
  const compatiblePayload = omitUnchangedDisciplineFields(payload, {
    gameType: format.gameType,
    discipline: format.discipline,
    originalGameType: format.originalGameType,
    originalDiscipline: format.originalDiscipline,
  });
  const result = Object.fromEntries(Object.entries(compatiblePayload).filter(([, value]) => value !== undefined));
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

function unwrapCompetition(response) {
  if (response?.success !== 1 || response?.status === 0) throw new ApiError(response?.code || 400, response);
  const data = response?.data?.data || response?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data) || String(data.type || '').toLowerCase() !== 'league') {
    throw new Error('The league detail response was invalid.');
  }
  return data;
}

function mapCompetitionToDraft(detail) {
  const country = typeof detail.country === 'object' ? detail.country : {};
  const points = typeof detail.points_system === 'object'
    ? Object.entries(detail.points_system).map(([name, value]) => `${name.charAt(0).toUpperCase()}${name.slice(1)} = ${value}`).join(', ')
    : detail.points_system || '';
  const venues = Array.isArray(detail.venues) ? detail.venues : detail.primary_venue ? [detail.primary_venue] : [];
  const primaryVenueId = detail.primary_venue_id ?? detail.primary_venue?.id;
  return {
    id: detail.id,
    status: detail.status || 'draft',
    rosterLifecycle: {
      processStatus: detail.process_status,
      isMatchGenerated: detail.is_match_generated,
      generatedMatchCount: detail.generated_match_count,
    },
    basic: {
      name: detail.name || '', organizer: detail.organizer?.name || '', description: detail.description || '',
      country: country.name || '', countryId: String(detail.country_id ?? country.id ?? ''), countryCode: country.iso2 || '',
      city: detail.city || '', visibility: ({ public: 'Visible to everyone', unlisted: 'Unlisted', private: 'Private' })[detail.visibility] || detail.visibility || '',
      approvalRequired: Boolean(detail.approval_required), tags: Array.isArray(detail.tags) ? detail.tags.map((tag) => tag?.name || tag).filter(Boolean) : [], cover: detail.cover || '', coverCrop: null,
    },
    format: {
      gameType: detail.game_type || '', discipline: detail.discipline || '', ruleset: detail.ruleset || '', format: 'round_robin',
      scoringProfile: detail.scoring_profile || null,
      scoringOptions: normalizeScoringOptions(detail.scoring_profile, detail.scoring_options),
      originalScoringOptions: detail.scoring_options || null,
      originalGameType: detail.game_type || '', originalDiscipline: detail.discipline || '',
      winConditionType: detail.win_condition_type || (detail.best_of != null ? 'best_of' : 'race_to'), raceTo: detail.race_to ?? '', bestOf: detail.best_of ?? '',
      maxPlayers: detail.max_players ?? '', rounds: detail.rounds ?? '', pointsSystem: points, handicap: Boolean(detail.handicap), division: detail.division || '',
      breakFormat: normalizeBreakFormat(detail.break_format), registrationType: detail.registration_type || '', entryFee: detail.entry_fee ?? '', prizePool: detail.prize_pool ?? '',
      acceptedPaymentMethods: Array.isArray(detail.accepted_payment_methods) ? detail.accepted_payment_methods : [],
      currency: detail.currency || 'GBP', prizeNotes: detail.prize_notes || '',
    },
    schedule: {
      seasonName: detail.season_name || '', startDate: detail.start_date || '', endDate: detail.end_date || '', registrationStartDate: detail.registration_start_date || '',
      registrationDeadline: detail.registration_deadline || '', matchDays: Array.isArray(detail.match_days) ? detail.match_days : [],
      estimatedMatchValue: detail.estimated_match_value ?? '', estimatedMatchType: detail.estimated_match_type || '',
      checkInTime: String(detail.check_in_time || '').slice(0, 5), firstMatchTime: String(detail.first_match_time || '').slice(0, 5),
      lastMatchTime: String(detail.last_match_time || '').slice(0, 5), checkoutTime: String(detail.checkout_time || '').slice(0, 5),
      timezone: detail.timezone || '', matchFrequency: detail.match_frequency || '', breakWeeks: detail.break_weeks ?? '',
    },
    venues: venues.map((venue) => ({
      id: venue.id, name: venue.name || '', image: venue.image || '', address: venue.address || '', city: venue.city || '',
      country: venue.country?.name || venue.country || country.name || '', lat: venue.latitude ?? null, lng: venue.longitude ?? null,
      tables: venue.table_count ?? null, primary: String(venue.id) === String(primaryVenueId), description: venue.notes || '',
    })),
    additional: {
      contactEmail: detail.contact_email || '', whatsapp: detail.whatsapp || '', supportContact: detail.support_contact || '', streamUrl: detail.stream_url || '', welcomeMessage: detail.welcome_message || '',
      dressType: detail.dress_type || '', prizeNotes: detail.prize_notes || '', refundPolicy: detail.refund_policy || '', playerRequirements: detail.player_requirements || '',
      rules: detail.rules || '', documents: (detail.documents || []).map((document) => ({ id: document.id, name: document.original_filename || document.name || '', url: document.url || '', size: document.file_size ?? document.size ?? '' })),
      socialLinks: Array.isArray(detail.social_links) ? detail.social_links : [],
    },
    confirmed: true,
  };
}

export const createLeagueService = {
  async getCompetition(id) {
    if (!id) throw new Error('A league ID is required to edit it.');
    if (apiConfig.useMockApi) {
      return createLeagueMockApi.getCompetition(id);
    }
    const session = getAuthSessionSnapshot();
    const response = await apiClient.get(`/api/organizer/competitions/${encodeURIComponent(id)}`, {}, { authenticated: true, token: session.token, session });
    return mapCompetitionToDraft(unwrapCompetition(response));
  },
  async getDraft() {
    if (apiConfig.useMockApi) return createLeagueMockApi.getDraft();
    return createNewLeagueDraft();
  },
  async saveDraft(draft, options) { return submit(draft, 'draft', options); },
  async publish(draft, options) { return submit(draft, 'published', options); },
  async updateLeague(draft, originalDocumentIds = [], rosterChanges = {}) {
    if (!draft?.id) throw new Error('A league ID is required to update it.');
    if (apiConfig.useMockApi) {
      if (hasRosterChanges(rosterChanges)) throw liveRosterRequiredError();
      return createLeagueMockApi.saveDraft(draft);
    }
    const session = getAuthSessionSnapshot();
    const id = encodeURIComponent(draft.id);
    const payload = buildLeagueUpdatePayload(draft, rosterChanges);
    const idempotencyScope = `update-competition-${id}`;
    const idempotencyKey = Array.isArray(payload.player_names_to_add) && payload.player_names_to_add.length
      ? getCompetitionIdempotencyKey(idempotencyScope, payload)
      : '';
    const options = { authenticated: true, token: session.token, session, ...(idempotencyKey ? { idempotencyKey } : {}) };
    const response = await apiClient.patch(`/api/competitions/${id}`, payload, options);
    const updated = mapCompetitionResponse(response);
    if (idempotencyKey) completeCompetitionIdempotencyKey(idempotencyScope, idempotencyKey);
    try {
      if (isUploadedFile(draft.basic?.coverFile)) {
        const cover = new FormData();
        cover.append('_method', 'PATCH');
        cover.append('cover', draft.basic.coverFile);
        requireSuccessfulResponse(await apiClient.post(`/api/competitions/${id}`, cover, options));
      }
      const documents = draft.additional?.documents || [];
      const retainedIds = new Set(documents.filter((document) => !isUploadedFile(document.file)).map((document) => String(document.id)));
      for (const documentId of originalDocumentIds) {
        if (!retainedIds.has(String(documentId))) {
          requireSuccessfulResponse(await apiClient.delete(`/api/competitions/${id}/documents/${encodeURIComponent(documentId)}`, options));
        }
      }
      for (const document of documents) {
        if (!isUploadedFile(document.file)) continue;
        const form = new FormData();
        form.append('document', document.file);
        requireSuccessfulResponse(await apiClient.post(`/api/competitions/${id}/documents`, form, options));
      }
    } catch (error) {
      error.competitionUpdateResult = updated;
      throw error;
    }
    return updated;
  },
};
