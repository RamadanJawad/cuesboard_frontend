<script setup>
import { computed, onBeforeMount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CompetitionValidationErrors from '../components/create-common/CompetitionValidationErrors.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import OrganizerNav from '../components/organizer/OrganizerNav.vue';
import CreateTournamentStepper from '../components/create-tournament/CreateTournamentStepper.vue';
import TournamentCreationModeDialog from '../components/create-tournament/TournamentCreationModeDialog.vue';
import TournamentChecklist from '../components/create-tournament/TournamentChecklist.vue';
import TournamentFormActions from '../components/create-tournament/TournamentFormActions.vue';
import OrganizerPlayerTagsInput from '../components/organizer/OrganizerPlayerTagsInput.vue';
import TournamentLivePreview from '../components/create-tournament/TournamentLivePreview.vue';
import BasicInformationStep from '../components/create-tournament/steps/BasicInformationStep.vue';
import GameFormatStep from '../components/create-tournament/steps/GameFormatStep.vue';
import DateVenueStep from '../components/create-tournament/steps/DateVenueStep.vue';
import VenueSelectionStep from '../components/create-tournament/steps/VenueSelectionStep.vue';
import AdditionalDetailsStep from '../components/create-tournament/steps/AdditionalDetailsStep.vue';
import ReviewPublishStep from '../components/create-tournament/steps/ReviewPublishStep.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { normalizeBreakFormat, TOURNAMENT_FORMATS } from '../constants/competitionForm';
import { DEFAULT_REGION, resolveInitialCountry, resolveInitialTimeZone } from '../constants/defaultRegion.js';
import { isDisciplineSelectionSupported } from '../utils/competitionDisciplines';
import { validateCompetitionCreate } from '../utils/competitionCreateValidation';
import { getDisciplineRulesets, normalizeScoringOptions } from '../utils/competitionScoringProfiles.js';
import { normalizeCompetitionApiFieldName, normalizeCompetitionApiValidationError } from '../utils/competitionApiValidation';
import { calculateRosterDiff, canEditCompetitionRoster, hasRosterChanges, normalizeCompetitionParticipants } from '../utils/competitionRoster.js';
import {
  TOURNAMENT_CREATION_MODES,
  getTournamentWizardStepKeys,
  mapTournamentWizardStep,
  normalizeTournamentCreationMode,
} from '../utils/tournamentCreationMode.js';
import '../assets/styles/create-tournament.css';

const route = useRoute(); const router = useRouter(); const store = useStore();
const { t } = useI18n();
const editing = computed(() => route.name === 'organizer-tournament-edit');
const creationMode = computed(() => normalizeTournamentCreationMode(route.query.mode));
const stepKeys = computed(() => getTournamentWizardStepKeys(creationMode.value));
const modeDialogOpen = ref(false);
const validModeInUrl = computed(() => [TOURNAMENT_CREATION_MODES.QUICK, TOURNAMENT_CREATION_MODES.NORMAL].includes(route.query.mode));
const editInitializing = ref(false);
const editError = ref('');
const originalDocumentIds = ref([]);
const selectedPlayers = ref([]);
const originalPlayers = ref([]);
const pendingPlayerName = ref('');
const playerTagError = ref('');
const playerTagErrors = ref({});
const rosterLoading = ref(false);
const rosterLoaded = ref(false);
const rosterError = ref('');
const search = ref(''); const errors = ref({}); const apiErrorMessage = ref(''); const coverPreview = ref(null); const { message: toast, showNotice } = useTimedNotice();
const draft = computed(() => store.getters['createTournament/draft']);
const organizerData = computed(() => store.getters['organizer/data']);
const organizerProfile = computed(() => store.getters['organizer/profile']);
const navOrganizer = computed(() => ({
  ...(organizerData.value?.organizer || {}),
  ...(organizerProfile.value || {}),
  name: organizerProfile.value?.name || organizerData.value?.organizer?.name || '',
  logo: organizerProfile.value?.logo || organizerData.value?.organizer?.logo || '',
}));
const organizerVenues = computed(() => store.getters['organizer/venueItems'] || []);
const venuesLoading = computed(() => store.getters['organizer/venuesLoading']);
const venuesError = computed(() => store.getters['organizer/venuesError']);
const countries = computed(() => store.getters['countries/items']);
const countriesLoading = computed(() => store.getters['countries/loading']);
const countriesError = computed(() => store.getters['countries/error']);
const disciplineCatalog = computed(() => store.getters['competitionDisciplines/items'] || []);
const disciplineCatalogLoading = computed(() => store.getters['competitionDisciplines/loading']);
const disciplineCatalogError = computed(() => Boolean(store.getters['competitionDisciplines/error']));
const loading = computed(() => store.getters['createTournament/loading']);
const saving = computed(() => store.state.createTournament.saving);
const pageLoading = computed(() => loading.value || editInitializing.value);
const initialDefaultsReady = ref(false);
const quickTimezoneProfileError = computed(() => creationMode.value === 'quick' && Boolean(errors.value.timezone));
const activeStep = computed(() => Math.max(1, Math.min(stepKeys.value.length, Number(route.query.step) || 1)));
const stepComponents = { basic: BasicInformationStep, game: GameFormatStep, date: DateVenueStep, venue: VenueSelectionStep, additional: AdditionalDetailsStep, review: ReviewPublishStep };
const steps = computed(() => stepKeys.value.map((key) => stepComponents[key]));
const tips = computed(() => stepKeys.value.map((key) => t(`createTournament.tips.${key}`)));
const rulesetIsCompatible = (game) => (editing.value
  && game.gameType === game.originalGameType
  && game.discipline === game.originalDiscipline
  && Boolean(game.ruleset))
  || getDisciplineRulesets(disciplineCatalog.value, game.gameType, game.discipline).includes(game.ruleset);
const completion = computed(() => {
  if (!draft.value) return stepKeys.value.map(() => false);
  const d = draft.value;
  const additional = d.additional || {};
  const additionalTextFields = creationMode.value === 'quick'
    ? [additional.organizerNotes, additional.prizeNotes]
    : [
      additional.rules,
      additional.streamUrl,
      additional.supportContact,
      additional.contactEmail,
      additional.whatsapp,
      additional.dressType,
      additional.welcomeMessage,
      additional.organizerNotes,
      additional.refundPolicy,
    ];
  const hasAdditionalText = additionalTextFields.some((value) => String(value || '').trim());
  const socialLinks = Array.isArray(additional.socialLinks)
    ? additional.socialLinks
    : Object.values(additional.socialLinks || {});
  const hasAdditionalDetails = hasAdditionalText
    || socialLinks.some((value) => String(value || '').trim())
    || (Array.isArray(additional.documents) && additional.documents.length > 0);
  const hasWinCondition = d.gameFormat.winConditionType === 'best_of'
    ? Number.isInteger(Number(d.gameFormat.bestOf)) && Number(d.gameFormat.bestOf) > 0
    : d.gameFormat.winConditionType === 'race_to' && Number.isInteger(Number(d.gameFormat.raceTo)) && Number(d.gameFormat.raceTo) > 0;
  const completionByKey = {
    basic: Boolean(d.basic.name && d.basic.organizer && d.basic.description && d.basic.cover && d.basic.country && d.basic.city
      && (creationMode.value === 'quick' || d.basic.visibility)),
    game: Boolean(d.gameFormat.gameType && isDisciplineSelectionSupported(d.gameFormat.gameType, d.gameFormat.discipline, disciplineCatalog.value, { allowUnchangedExisting: editing.value, originalGameType: d.gameFormat.originalGameType, originalDiscipline: d.gameFormat.originalDiscipline }) && rulesetIsCompatible(d.gameFormat) && TOURNAMENT_FORMATS.some((format) => format.value === d.gameFormat.format) && hasWinCondition && Number.isInteger(Number(d.gameFormat.maxPlayers)) && Number(d.gameFormat.maxPlayers) > 1 && (!['single_elimination', 'double_elimination'].includes(d.gameFormat.format) || Number(d.gameFormat.maxPlayers) % 2 === 0) && (d.gameFormat.format !== 'round_robin' || (Number(d.gameFormat.rounds) >= 1 && d.gameFormat.pointsSystem))
      && (creationMode.value !== 'quick' || ((Number(d.gameFormat.entryFee) <= 0 || (d.gameFormat.acceptedPaymentMethods || []).length > 0) && typeof d.basic.approvalRequired === 'boolean'))),
    date: Boolean(d.gameFormat.registrationType && typeof d.basic.approvalRequired === 'boolean' && (Number(d.gameFormat.entryFee) <= 0 || (d.gameFormat.acceptedPaymentMethods || []).length > 0) && d.dateVenue.startDate && d.dateVenue.endDate && d.dateVenue.startDate <= d.dateVenue.endDate && d.dateVenue.checkInTime && d.dateVenue.firstMatchTime && d.dateVenue.registrationDeadline && d.dateVenue.registrationDeadline <= d.dateVenue.startDate && (!d.dateVenue.registrationStartDate || d.dateVenue.registrationStartDate <= d.dateVenue.registrationDeadline) && d.dateVenue.timezone),
    venue: Boolean(d.dateVenue.venueId
      && (Array.isArray(d.dateVenue.venueIds) ? d.dateVenue.venueIds : [d.dateVenue.venueId]).some((id) => String(id) === String(d.dateVenue.venueId))
      && organizerVenues.value.some((venue) => String(venue.id) === String(d.dateVenue.venueId) && venue.active !== false)),
    additional: creationMode.value === 'quick' || Boolean(hasAdditionalDetails),
    review: Boolean(d.confirmed),
  };
  return stepKeys.value.map((key) => completionByKey[key]);
});
const currentStepKey = computed(() => stepKeys.value[activeStep.value - 1]);
const canContinue = computed(() => ['additional', 'review'].includes(currentStepKey.value) || completion.value[activeStep.value - 1]);
const rosterEditable = computed(() => !editing.value || canEditCompetitionRoster(draft.value?.rosterLifecycle));
const rosterDiff = computed(() => calculateRosterDiff(originalPlayers.value, selectedPlayers.value));
const rosterHasChanges = computed(() => hasRosterChanges(rosterDiff.value));

async function loadOriginalRoster(id = draft.value?.id) {
  if (!id) return;
  rosterLoading.value = true;
  rosterError.value = '';
  try {
    const players = await store.dispatch('createTournament/loadApprovedParticipants', id);
    if (!rosterLoaded.value) {
      originalPlayers.value = players;
      selectedPlayers.value = [...players];
      rosterLoaded.value = true;
    }
    return players;
  } catch (error) {
    rosterError.value = error?.code === 'DIRECT_PLAYER_ENROLLMENT_LIVE_API_REQUIRED'
      ? t('competitionPlayers.mockApiLimitation')
      : error?.message || t('competitionPlayers.failedToLoadPlayers');
    return null;
  } finally {
    rosterLoading.value = false;
  }
}

function undoRosterChanges() { selectedPlayers.value = [...originalPlayers.value]; playerTagError.value = ''; playerTagErrors.value = {}; }

function requireCommittedPlayerName() {
  if (!pendingPlayerName.value) return true;
  const gameStep = stepKeys.value.indexOf('game') + 1;
  playerTagError.value = t('competitionPlayers.finishPlayerName');
  goTo(gameStep || 1);
  showNotice(t('competitionPlayers.finishPlayerName'));
  return false;
}

function setPlayerTagApiError(error) {
  const validation = normalizeCompetitionApiValidationError(error);
  const playerErrors = Object.entries(validation?.errors || {}).filter(([field]) => field.startsWith('player_names.') || field.startsWith('player_names_to_add.'));
  if (!playerErrors.length) return;
  const newTags = selectedPlayers.value.filter((player) => player.kind === 'new');
  const indexedErrors = {};
  let generalError = '';
  playerErrors.forEach(([field, message]) => {
    const index = field.match(/^player_names(?:_to_add)?\.(\d+)$/)?.[1];
    const tag = index === undefined ? null : newTags[Number(index)];
    if (tag?.clientKey) indexedErrors[tag.clientKey] = message;
    else generalError ||= message;
  });
  playerTagErrors.value = indexedErrors;
  playerTagError.value = generalError;
  if (!Object.keys(indexedErrors).length && !generalError) {
    playerTagError.value = playerErrors[0][1];
  }
}

async function refreshRosterAfterSave(id) {
  const players = await store.dispatch('createTournament/loadApprovedParticipants', id);
  originalPlayers.value = players;
  selectedPlayers.value = [...players];
  rosterLoaded.value = true;
  rosterError.value = '';
}

async function recoverRosterAfterPartialUpdate(error) {
  if (!error?.competitionUpdateResult || !rosterLoaded.value) return;
  try {
    await refreshRosterAfterSave(draft.value?.id);
  } catch {
    rosterLoaded.value = false;
    rosterError.value = t('competitionPlayers.failedToLoadPlayers');
  }
}

function goTo(step) { router.replace({ query: { ...route.query, step: Math.max(1, Math.min(stepKeys.value.length, Number(step) || 1)) } }); }
function openModeSelector() { modeDialogOpen.value = true; }
function closeModeSelector() {
  if (!editing.value && !validModeInUrl.value) {
    router.push({ name: 'organizer-tournaments' });
    return;
  }
  modeDialogOpen.value = false;
}
function selectCreationMode(nextMode) {
  if (nextMode === 'quick') clearApiErrorsForFields(['rules', 'welcome_message']);
  const nextStep = mapTournamentWizardStep(creationMode.value, nextMode, activeStep.value);
  modeDialogOpen.value = false;
  router.replace({ query: { ...route.query, mode: nextMode, step: nextStep } });
}
function clearApiErrorsForFields(fields) {
  const normalizedFields = fields.map(normalizeCompetitionApiFieldName).filter(Boolean);
  Object.keys(errors.value).forEach((field) => {
    const normalizedField = normalizeCompetitionApiFieldName(field);
    const parts = normalizedField.split('.');
    const indexedPath = parts.some((part) => /^\d+$/.test(part));
    if (normalizedFields.some((key) => normalizedField === key || normalizedField.startsWith(`${key}.`) || (!indexedPath && parts.at(-1) === key))) {
      delete errors.value[field];
    }
  });
  if (apiErrorMessage.value) apiErrorMessage.value = Object.values(errors.value)[0] || '';
}
function updateField(payload) {
  store.dispatch('createTournament/updateField', payload);
  const normalized = normalizeCompetitionApiFieldName(payload?.key);
  if (normalized) clearApiErrorsForFields([normalized]);
}
function validate() { if (canContinue.value) return true; errors.value = { name: t(activeStep.value === 1 ? 'createMessages.basicRequired' : 'createMessages.required') }; showNotice(t('createMessages.required')); return false; }
function continueStep() {
  if (currentStepKey.value === 'game' && !requireCommittedPlayerName()) return;
  if (validate()) goTo(activeStep.value + 1);
}
function stepForField(field) {
  const path = normalizeCompetitionApiFieldName(field).split('.').filter(Boolean);
  if (path[0] === 'player_names' || path[0] === 'player_names_to_add') return stepKeys.value.indexOf('game') + 1 || 1;
  const key = path[0] === 'venues' ? 'venues' : path.at(-1);
  let target = 'additional';
  if (['name', 'description', 'country_id', 'city', 'visibility', 'cover', 'tags'].includes(key)) target = 'basic';
  else if (['accepted_payment_methods', 'acceptedPaymentMethods', 'approval_required'].includes(key)) target = creationMode.value === 'quick' ? 'game' : 'date';
  else if (['game_type', 'discipline', 'ruleset', 'win_condition_type', 'race_to', 'best_of', 'handicap', 'division', 'break_format', 'max_players', 'format', 'rounds', 'points_system', 'entry_fee', 'prize_pool', 'currency', 'prize_notes', 'player_names', 'player_names_to_add'].includes(key)) target = 'game';
  else if (['registration_type', 'registration_start_date', 'registration_deadline', 'start_date', 'end_date', 'timezone', 'check_in_time', 'first_match_time', 'last_match_time', 'checkout_time'].includes(key)) target = 'date';
  else if (['venues', 'venue', 'venue_id', 'venue_ids', 'primary_venue_id'].includes(key)) target = 'venue';
  const index = stepKeys.value.indexOf(target);
  return index >= 0 ? index + 1 : stepKeys.value.length;
}
function applyApiErrors(error) {
  const validation = normalizeCompetitionApiValidationError(error);
  if (!validation) return false;
  errors.value = validation.errors;
  apiErrorMessage.value = validation.message;
  if (validation.firstField) goTo(stepForField(validation.firstField));
  return true;
}
function validateForSubmit() {
  const formErrors = validateCompetitionCreate(draft.value, 'tournament', organizerVenues.value, {
    allowExistingCover: editing.value,
    supportedDisciplines: disciplineCatalog.value,
    allowUnchangedExistingDiscipline: editing.value,
    creationMode: creationMode.value,
  });
  errors.value = formErrors;
  apiErrorMessage.value = '';
  if (!Object.keys(formErrors).length) return true;
  goTo(stepForField(Object.keys(formErrors)[0]));
  showNotice(formErrors[Object.keys(formErrors)[0]]);
  return false;
}
async function saveDraft() {
  if (saving.value || activeStep.value !== stepKeys.value.length) return;
  if (!requireCommittedPlayerName()) return;
  if (!validateForSubmit()) return;
  if (editing.value) return saveEdit();
  try {
    const saved = await store.dispatch('createTournament/saveDraft', {
      creationMode: creationMode.value,
      playerNames: selectedPlayers.value.filter((player) => player.kind === 'new').map((player) => player.name),
    });
    if (Array.isArray(saved?.participants)) selectedPlayers.value = normalizeCompetitionParticipants(saved.participants);
    await refreshOrganizerTournaments();
    const enrolledCount = saved?.approved_players_count;
    showNotice(enrolledCount != null && selectedPlayers.value.length
      ? t('competitionPlayers.createdWithPlayers', { count: enrolledCount })
      : saved?.id ? t('createMessages.draftCreated') : t('createMessages.draftSaved'));
    await router.push('/organizer/tournaments');
  } catch (error) { setPlayerTagApiError(error); if (!applyApiErrors(error)) showNotice(error?.code === 'DIRECT_PLAYER_ENROLLMENT_LIVE_API_REQUIRED' ? t('competitionPlayers.mockApiLimitation') : error?.message || t('createMessages.saveError')); }
}
async function refreshOrganizerTournaments() {
  try {
    await store.dispatch('organizer/loadTournaments', { force: true, page: 1, perPage: 12 });
  } catch {
    // The organizer list has its own error and retry state; creation already succeeded.
  }
}
async function publish() {
  if (saving.value || activeStep.value !== stepKeys.value.length) return;
  if (!requireCommittedPlayerName()) return;
  if (editing.value) return saveEdit();
  if (!draft.value.confirmed) { showNotice(t('createMessages.confirm')); return; }
  if (!validateForSubmit()) return;
  try {
    const published = await store.dispatch('createTournament/publish', {
      creationMode: creationMode.value,
      playerNames: selectedPlayers.value.filter((player) => player.kind === 'new').map((player) => player.name),
    });
    if (Array.isArray(published?.participants)) selectedPlayers.value = normalizeCompetitionParticipants(published.participants);
    await refreshOrganizerTournaments();
    showNotice(published?.approved_players_count != null && selectedPlayers.value.length
      ? t('competitionPlayers.createdWithPlayers', { count: published.approved_players_count })
      : t('createMessages.published'));
    await router.push('/organizer/tournaments');
  }
  catch (error) { setPlayerTagApiError(error); if (!applyApiErrors(error)) showNotice(error?.code === 'DIRECT_PLAYER_ENROLLMENT_LIVE_API_REQUIRED' ? t('competitionPlayers.mockApiLimitation') : error?.message || t('createMessages.publishUnavailable')); }
}

function mapCompetitionToDraft(detail, organizerName = '') {
  const country = typeof detail.country === 'object' ? detail.country : {};
  const venue = detail.primary_venue || detail.venues?.find((item) => String(item.id) === String(detail.primary_venue_id)) || detail.venues?.[0] || {};
  const points = detail.points_system || '';
  return {
    id: detail.id,
    status: detail.status || 'draft',
    rosterLifecycle: {
      processStatus: detail.process_status,
      isMatchGenerated: detail.is_match_generated,
      generatedMatchCount: detail.generated_match_count,
    },
    basic: {
      name: detail.name || '', organizer: detail.organizer?.name || organizerName, cover: detail.cover || '',
      description: detail.description || '', country: country.name || '', countryCode: country.iso2 || '', countryId: String(detail.country_id ?? country.id ?? ''),
      city: detail.city || '', visibility: ({ public: 'Visible to everyone', unlisted: 'Unlisted', private: 'Private' })[detail.visibility] || detail.visibility || '',
      approvalRequired: Boolean(detail.approval_required), tags: Array.isArray(detail.tags) ? detail.tags.map((tag) => tag?.name || tag).filter(Boolean) : [],
    },
    gameFormat: {
      gameType: detail.game_type || '', discipline: detail.discipline || '', ruleset: detail.ruleset || '', format: detail.format || '',
      scoringProfile: detail.scoring_profile || null,
      scoringOptions: normalizeScoringOptions(detail.scoring_profile, detail.scoring_options),
      originalScoringOptions: detail.scoring_options || null,
      originalGameType: detail.game_type || '', originalDiscipline: detail.discipline || '',
      winConditionType: detail.win_condition_type || (detail.best_of != null ? 'best_of' : 'race_to'),
      raceTo: detail.race_to ?? '', bestOf: detail.best_of ?? '', maxPlayers: detail.max_players ?? '', rounds: detail.rounds ?? '', pointsSystem: points,
      handicap: Boolean(detail.handicap), entryFee: detail.entry_fee ?? '', prizePool: detail.prize_pool ?? '', currency: detail.currency || 'GBP',
      registrationType: detail.registration_type || '', breakFormat: normalizeBreakFormat(detail.break_format), division: detail.division || '',
      acceptedPaymentMethods: Array.isArray(detail.accepted_payment_methods) ? detail.accepted_payment_methods : [],
    },
    dateVenue: {
      startDate: detail.start_date || '', endDate: detail.end_date || '', registrationStartDate: detail.registration_start_date || '',
      registrationDeadline: detail.registration_deadline || '', estimatedMatchValue: detail.estimated_match_value ?? '',
      estimatedMatchType: detail.estimated_match_type || '', checkInTime: String(detail.check_in_time || '').slice(0, 5),
      firstMatchTime: String(detail.first_match_time || '').slice(0, 5), lastMatchTime: String(detail.last_match_time || '').slice(0, 5),
      checkoutTime: String(detail.checkout_time || '').slice(0, 5), timezone: detail.timezone || '',
      venueIds: (detail.venues || []).map((item) => item.id), venueNames: (detail.venues || []).map((item) => item.name || ''),
      venueId: detail.primary_venue_id ?? venue.id ?? '', venueName: venue.name || '', venueType: '', country: venue.country?.name || venue.country || '',
      city: venue.city || detail.city || '', address: venue.address || '', tables: String(venue.table_count ?? venue.tables ?? ''),
      phone: venue.contact_number || '', email: '', notes: venue.notes || '', venueImage: venue.image || '',
    },
    additional: {
      rules: detail.rules || '', playerRequirements: detail.player_requirements || '', streamUrl: detail.stream_url || '',
      supportContact: detail.support_contact || '', contactEmail: detail.contact_email || '', whatsapp: detail.whatsapp || '', welcomeMessage: detail.welcome_message || '',
      socialLinks: Array.isArray(detail.social_links) ? detail.social_links : [], refundPolicy: detail.refund_policy || '',
      prizeNotes: detail.prize_notes || '', dressType: detail.dress_type || '',
      documents: (detail.documents || []).map((document) => ({ id: document.id, name: document.original_filename, url: document.url, size: `${Math.ceil(Number(document.file_size || 0) / 1024)} KB` })),
    },
    confirmed: true,
  };
}

async function saveEdit() {
  if (saving.value || !editing.value) return;
  if (!requireCommittedPlayerName()) return;
  if (!validateForSubmit()) return;
  try {
    const id = draft.value.id;
    const hadRosterChanges = rosterLoaded.value && rosterEditable.value && rosterHasChanges.value;
    const rosterChanges = hadRosterChanges
      ? rosterDiff.value
      : {};
    const updated = await store.dispatch('createTournament/updateTournament', {
      originalDocumentIds: originalDocumentIds.value,
      rosterChanges,
    });
    if (hadRosterChanges) {
      try { await refreshRosterAfterSave(id); } catch {
        const persisted = normalizeCompetitionParticipants(updated?.participants);
        if (persisted.length || rosterDiff.value.playerNamesToAdd.length === 0) {
          originalPlayers.value = persisted.length ? persisted : originalPlayers.value.filter((player) => !rosterDiff.value.playerIdsToRemove.some((idToRemove) => String(idToRemove) === String(player.id)));
          selectedPlayers.value = [...originalPlayers.value];
          rosterLoaded.value = true;
        }
      }
    }
    await refreshOrganizerTournaments();
    try { await store.dispatch('organizer/loadTournamentDetails', { id, force: true }); } catch { /* The saved form remains valid if the follow-up refresh is unavailable. */ }
    store.dispatch('createTournament/clearDraft');
    showNotice(hadRosterChanges && updated?.approved_players_count != null
      ? t('competitionPlayers.playersUpdatedSuccessfully')
      : t('organizer.common.saved'));
    await router.push({ name: 'organizer-tournament', params: { id } });
  } catch (error) {
    await recoverRosterAfterPartialUpdate(error);
    setPlayerTagApiError(error);
    if (!applyApiErrors(error)) showNotice(error?.code === 'DIRECT_PLAYER_ENROLLMENT_LIVE_API_REQUIRED' ? t('competitionPlayers.mockApiLimitation') : error?.message || t('createMessages.saveError'));
  }
}

function setSelectedVenues(selectedVenues) {
  clearApiErrorsForFields(['venues', 'venue', 'venue_id', 'venue_ids', 'primary_venue_id']);
  const primaryVenue = selectedVenues[0] || null;
  const fields = {
    venueIds: selectedVenues.map((venue) => venue.id),
    venueNames: selectedVenues.map((venue) => venue.name || ''),
    venueId: primaryVenue?.id || '',
    venueName: primaryVenue?.name || '',
    venueType: primaryVenue?.venueType || '',
    country: primaryVenue?.country || '',
    city: primaryVenue?.city || '',
    address: primaryVenue?.address || '',
    tables: primaryVenue ? String(primaryVenue.tables ?? primaryVenue.tableCount ?? '') : '',
    phone: primaryVenue?.contactNumber || '',
    email: primaryVenue?.email || '',
    notes: primaryVenue?.notes || '',
    brand: primaryVenue?.brand || '',
    tableSize: primaryVenue?.tableSize || '',
    cloth: primaryVenue?.cloth || '',
    venueImage: primaryVenue?.image || '',
  };
  Object.entries(fields).forEach(([key, value]) => store.dispatch('createTournament/updateField', { section: 'dateVenue', key, value }));
}

function toggleVenue({ venue, selected }) {
  const selectedIds = Array.isArray(draft.value?.dateVenue.venueIds)
    ? [...draft.value.dateVenue.venueIds]
    : (draft.value?.dateVenue.venueId ? [draft.value.dateVenue.venueId] : []);
  const nextIds = selected
    ? [...new Set([...selectedIds, venue.id])]
    : selectedIds.filter((id) => id !== venue.id);
  const availableVenues = organizerVenues.value.filter((item) => item.active !== false);
  setSelectedVenues(nextIds.map((id) => availableVenues.find((item) => item.id === id)).filter(Boolean));
}

async function retryVenues() {
  try {
    await store.dispatch('organizer/loadVenues');
  } catch {
    // The venue step displays the store error and keeps the retry action available.
  }
}

function setOrganizerCountry(countrySource, currentDraft) {
  if (editing.value || !currentDraft?.basic || !countries.value.length) return;
  const country = resolveInitialCountry(countries.value, {
    countryId: currentDraft.basic.countryId,
    countryCode: currentDraft.basic.countryCode,
    countryName: currentDraft.basic.country,
  }, countrySource || {});
  if (!country) return;
  if (currentDraft.basic.countryCode !== country.iso2) store.dispatch('createTournament/updateField', { section: 'basic', key: 'countryCode', value: country.iso2 });
  if (String(currentDraft.basic.countryId || '') !== String(country.id)) store.dispatch('createTournament/updateField', { section: 'basic', key: 'countryId', value: String(country.id) });
  if (currentDraft.basic.country !== country.name) store.dispatch('createTournament/updateField', { section: 'basic', key: 'country', value: country.name });
  if (country.iso2 === DEFAULT_REGION.countryCode && !String(currentDraft.basic.city || '').trim()) {
    store.dispatch('createTournament/updateField', { section: 'basic', key: 'city', value: DEFAULT_REGION.city });
  }
}

function setInitialTimeZone(profile, currentDraft) {
  if (editing.value || !currentDraft?.dateVenue) return;
  const timeZone = resolveInitialTimeZone(currentDraft.dateVenue.timezone, profile?.timezone);
  if (currentDraft.dateVenue.timezone !== timeZone) {
    store.dispatch('createTournament/updateField', { section: 'dateVenue', key: 'timezone', value: timeZone });
  }
}

watch([countries, organizerProfile, organizerData], () => {
  if (!initialDefaultsReady.value) return;
  const profile = organizerProfile.value;
  const organizer = organizerData.value?.organizer;
  if (profile?.name && draft.value?.basic?.organizer !== profile.name) {
    store.dispatch('createTournament/updateField', { section: 'basic', key: 'organizer', value: profile.name });
  }
  const organizerCountry = profile?.country || organizer?.country || {};
  const countrySource = {
    ...(typeof organizerCountry === 'object' && organizerCountry ? organizerCountry : {}),
    id: profile?.country_id ?? organizer?.country_id ?? organizer?.countryId ?? organizerCountry.id,
    name: organizerCountry.name || (typeof organizerCountry === 'string' ? organizerCountry : '') || organizer?.countryName || '',
    iso2: organizerCountry.iso2 || organizer?.countryCode || '',
  };
  setOrganizerCountry(countrySource, draft.value);
  setInitialTimeZone(profile, draft.value);
});

onMounted(() => {
  if (!store.getters['countries/loaded'] && !countriesLoading.value && !countriesError.value) {
    store.dispatch('countries/fetch').catch(() => {});
  }
});

onBeforeMount(async () => {
  selectedPlayers.value = [];
  originalPlayers.value = [];
  pendingPlayerName.value = '';
  playerTagError.value = '';
  playerTagErrors.value = {};
  rosterError.value = '';
  rosterLoaded.value = !editing.value;
  if (!editing.value && !validModeInUrl.value) modeDialogOpen.value = true;
  store.dispatch('competitionDisciplines/fetch').catch(() => {});
  editInitializing.value = editing.value;
  const [organizerResult, profileResult, , , detailResult] = await Promise.allSettled([
    editing.value ? Promise.resolve(null) : store.dispatch('organizer/load'),
    store.dispatch('organizer/loadProfile'),
    store.dispatch('countries/fetch'),
    store.dispatch('organizer/loadVenues'),
    editing.value ? store.dispatch('organizer/loadTournamentDetails', { id: route.params.id, force: true }) : Promise.resolve(null),
  ]);
  const organizer = organizerResult.status === 'fulfilled' ? organizerResult.value : null;
  const profile = profileResult.status === 'fulfilled' ? profileResult.value : store.getters['organizer/profile'];
  if (editing.value) {
    const detail = detailResult.status === 'fulfilled' ? detailResult.value : null;
    if (!detail) {
      editError.value = detailResult.reason?.message || store.getters['organizer/tournamentDetailError'] || t('organizer.common.error');
      editInitializing.value = false;
      return;
    }
    const mappedDraft = mapCompetitionToDraft(detail, profile?.name || '');
    originalDocumentIds.value = mappedDraft.additional.documents.map((document) => document.id);
    await store.dispatch('createTournament/setDraft', mappedDraft);
    initialDefaultsReady.value = true;
    await loadOriginalRoster(mappedDraft.id);
    editInitializing.value = false;
    return;
  }
  const loadedDraft = await store.dispatch('createTournament/ensureDraft', profile?.name || '');
  if (organizer?.organizer?.id) store.dispatch('createTournament/updateField', { section: 'basic', key: 'organizerId', value: organizer.organizer.id });
  const organizerCountry = profile?.country || organizer?.organizer?.country || {};
  const organizerCountryId = profile?.country_id ?? organizer?.organizer?.country_id ?? organizer?.organizer?.countryId ?? organizerCountry.id;
  const normalizedCountry = {
    ...(typeof organizerCountry === 'object' && organizerCountry ? organizerCountry : {}),
    id: organizerCountryId,
    name: organizerCountry.name || (typeof organizerCountry === 'string' ? organizerCountry : '') || organizer?.organizer?.countryName || '',
    iso2: organizerCountry.iso2 || organizer?.organizer?.countryCode || (typeof organizer?.organizer?.country === 'string' ? organizer.organizer.country : ''),
  };
  setOrganizerCountry(normalizedCountry, loadedDraft);
  setInitialTimeZone(profile, loadedDraft);
  initialDefaultsReady.value = true;
  const venues = organizerVenues.value.filter((venue) => venue.active !== false);
  if (!loadedDraft || !venues.length) return;

  const savedVenueIds = Array.isArray(loadedDraft.dateVenue.venueIds)
    ? loadedDraft.dateVenue.venueIds
    : (loadedDraft.dateVenue.venueId ? [loadedDraft.dateVenue.venueId] : []);
  const savedVenues = savedVenueIds.map((id) => venues.find((venue) => venue.id === id)).filter(Boolean);
  if (savedVenues.length) {
    setSelectedVenues(savedVenues);
  }
});
</script>

<template>
  <div class="ct-page ct-tournament-create app-page" :class="{ 'ct-page--embedded': editing }">
    <CueArenaHeader v-if="!editing" v-model="search" prefix="ca" active-page="tournaments" container-class="app-container" />
    <OrganizerNav v-if="!editing" active-nav="tournaments" :organizer="navOrganizer" />
    <main>
      <section v-if="pageLoading || !draft" class="ct-state app-container" role="status">{{ editing ? $t('organizer.common.loading') : $t('createMessages.loading') }}</section>
      <section v-else-if="editError" class="ct-state app-container" role="alert"><p>{{ editError }}</p><button class="ct-primary" type="button" @click="router.push('/organizer/tournaments')">{{ $t('organizer.common.backOverview') }}</button></section>
      <section v-else class="ct-layout app-container">
        <CreateTournamentStepper :active-step="activeStep" :completion="completion" :steps="stepKeys" :creation-mode="creationMode" @go="goTo">{{ tips[activeStep - 1] }}</CreateTournamentStepper>
        <article class="ct-form-card">
          <div class="ct-mode-banner">
            <span>{{ $t(creationMode === 'quick' ? 'tournamentCreationMode.quickMode' : 'tournamentCreationMode.normalMode') }}</span>
            <button type="button" @click="openModeSelector">{{ $t('tournamentCreationMode.switchMode') }}</button>
          </div>
          <CompetitionValidationErrors :errors="errors" :message="apiErrorMessage" />
          <section v-if="quickTimezoneProfileError" class="ct-timezone-profile-alert" role="alert">
            <p>{{ $t('createMessages.quickTimezoneRequired') }}</p>
            <RouterLink :to="{ name: 'organizer-edit', query: { returnTo: route.fullPath } }">{{ $t('createMessages.configureTimezone') }}</RouterLink>
          </section>
          <VenueSelectionStep v-if="currentStepKey === 'venue'" :draft="draft" :available-venues="organizerVenues" :loading="venuesLoading" :error="venuesError" :creation-mode="creationMode" :step-number="activeStep" :total-steps="stepKeys.length" @toggle-venue="toggleVenue" @retry="retryVenues" />
          <component
            v-else
            :is="steps[activeStep - 1]"
            :draft="draft"
            :errors="errors"
            :creation-mode="creationMode"
            :step-number="activeStep"
            :total-steps="stepKeys.length"
            :countries="countries"
            :countries-loading="countriesLoading"
            :countries-error="countriesError"
            :discipline-catalog="disciplineCatalog"
            :catalog-loading="disciplineCatalogLoading"
            :catalog-error="disciplineCatalogError"
            @update="updateField"
            @retry-catalog="store.dispatch('competitionDisciplines/fetch', { force: true }).catch(() => {})"
            @cover-preview="coverPreview = $event"
            @edit="goTo"
            @confirm="store.dispatch('createTournament/setConfirmed', $event)"
          />
          <OrganizerPlayerTagsInput
            v-if="currentStepKey === 'game'"
            v-model="selectedPlayers"
            v-model:input-value="pendingPlayerName"
            :mode="editing ? 'edit' : 'create'"
            :original-players="originalPlayers"
            :max-players="draft.gameFormat.maxPlayers"
            :editable="rosterEditable"
            :saving="saving"
            :roster-loading="rosterLoading"
            :roster-loaded="rosterLoaded"
            :roster-error="rosterError"
            :validation-message="playerTagError"
            :tag-errors="playerTagErrors"
            @update:input-value="playerTagError = ''; playerTagErrors = {}"
            @update:model-value="playerTagError = ''; playerTagErrors = {}"
            @retry-roster="loadOriginalRoster()"
            @undo="undoRosterChanges"
          />
          <TournamentFormActions :step="activeStep" :total-steps="stepKeys.length" :submitting="saving" :can-continue="canContinue" :editing="editing" @save="saveDraft" @continue="continueStep" @publish="publish" />
        </article>
        <aside class="ct-right"><TournamentLivePreview :draft="draft" :cover-preview="coverPreview" :creation-mode="creationMode" /><TournamentChecklist :completion="completion" :active-step="activeStep" :steps="stepKeys" :creation-mode="creationMode" /></aside>
      </section>
    </main>
    <CueArenaFooter v-if="!editing" @notice="showNotice" /><CueArenaMobileNav v-if="!editing" /><AppToast :message="toast" show-icon />
    <TournamentCreationModeDialog :visible="modeDialogOpen" @close="closeModeSelector" @select="selectCreationMode" />
  </div>
</template>

<style scoped>
.ct-mode-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 14px; border: 1px solid var(--border-subtle); border-radius: 10px; padding: 9px 12px; color: var(--text-secondary); background: var(--surface-2); font-size: 12px; font-weight: 700; }
.ct-mode-banner button { border: 0; padding: 4px 0; color: var(--accent-text); background: transparent; font: inherit; font-weight: 800; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.ct-mode-banner button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 3px; border-radius: 3px; }
.ct-timezone-profile-alert { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin: 0 0 16px; border: 1px solid color-mix(in srgb, var(--accent-primary) 35%, var(--border-subtle)); border-radius: 10px; padding: 12px 14px; color: var(--text-primary); background: color-mix(in srgb, var(--accent-primary) 7%, var(--surface-1)); font-size: 12px; line-height: 1.55; }
.ct-timezone-profile-alert p { margin: 0; }
.ct-timezone-profile-alert a { flex: 0 0 auto; color: var(--accent-text); font-weight: 800; text-underline-offset: 3px; }
.ct-timezone-profile-alert a:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 3px; border-radius: 3px; }
@media (max-width: 600px) { .ct-timezone-profile-alert { align-items: flex-start; flex-direction: column; gap: 8px; } }
</style>
