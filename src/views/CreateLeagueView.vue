<script setup>
import { computed, onBeforeMount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CompetitionValidationErrors from '../components/create-common/CompetitionValidationErrors.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import CreateLeagueStepper from '../components/create-league/CreateLeagueStepper.vue';
import CreateLeagueStep from '../components/create-league/CreateLeagueStep.vue';
import LeagueLivePreview from '../components/create-league/LeagueLivePreview.vue';
import LeagueChecklist from '../components/create-league/LeagueChecklist.vue';
import LeagueFormActions from '../components/create-league/LeagueFormActions.vue';
import OrganizerPlayerTagsInput from '../components/organizer/OrganizerPlayerTagsInput.vue';
import OrganizerNav from '../components/organizer/OrganizerNav.vue';
import TournamentCreationModeDialog from '../components/create-tournament/TournamentCreationModeDialog.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { isDisciplineSelectionSupported } from '../utils/competitionDisciplines';
import { validateCompetitionCreate } from '../utils/competitionCreateValidation';
import { getDisciplineRulesets } from '../utils/competitionScoringProfiles.js';
import { isIso4217CurrencyCode } from '../constants/currencies.js';
import { DEFAULT_REGION, resolveInitialCountry, resolveInitialTimeZone } from '../constants/defaultRegion.js';
import { getLeagueWizardStepKeys, isValidLeagueCreationMode, normalizeLeagueCreationMode } from '../utils/leagueCreationMode.js';
import { normalizeCompetitionApiFieldName, normalizeCompetitionApiValidationError } from '../utils/competitionApiValidation';
import { calculateRosterDiff, canEditCompetitionRoster, hasRosterChanges, normalizeCompetitionParticipants } from '../utils/competitionRoster.js';
import '../assets/styles/create-tournament.css';
import '../assets/styles/create-league.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t } = useI18n();
const editing = computed(() => route.name === 'organizer-league-edit');
const validModeInUrl = computed(() => isValidLeagueCreationMode(route.query.mode));
const modeDialogOpen = ref(false);
const showModeDialog = computed(() => !editing.value && (!validModeInUrl.value || modeDialogOpen.value));
const creationMode = computed(() => normalizeLeagueCreationMode(route.query.mode, editing.value));
const stepKeys = computed(() => getLeagueWizardStepKeys(creationMode.value));
const quickCreate = computed(() => creationMode.value === 'quick' && !editing.value);
const editInitializing = ref(false);
const initialDefaultsReady = ref(false);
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
const search = ref('');
const errors = ref({});
const apiErrorMessage = ref('');
const coverPreview = ref(null);
const { message: toast, showNotice } = useTimedNotice();
const draft = computed(() => store.getters['createLeague/draft']);
const organizerData = computed(() => store.getters['organizer/data']);
const organizerProfile = computed(() => store.getters['organizer/profile']);
const countries = computed(() => store.getters['countries/items']);
const countriesLoading = computed(() => store.getters['countries/loading']);
const countriesError = computed(() => store.getters['countries/error']);
const disciplineCatalog = computed(() => store.getters['competitionDisciplines/items'] || []);
const disciplineCatalogLoading = computed(() => store.getters['competitionDisciplines/loading']);
const disciplineCatalogError = computed(() => Boolean(store.getters['competitionDisciplines/error']));
const organizerVenues = computed(() => store.getters['organizer/venuesLoaded'] ? store.getters['organizer/venueItems'] : []);
const venuesLoading = computed(() => store.getters['organizer/venuesLoading']);
const venuesError = computed(() => store.getters['organizer/venuesError']);
const navOrganizer = computed(() => ({
    ...(organizerData.value?.organizer || {}),
    ...(organizerProfile.value || {}),
    name: organizerProfile.value?.name || organizerData.value?.organizer?.name || '',
    logo: organizerProfile.value?.logo || organizerData.value?.organizer?.logo || '',
}));
const displayDraft = computed(() => draft.value ? {
    ...draft.value,
    basic: {
        ...draft.value.basic,
        organizer: organizerProfile.value?.name || organizerData.value?.organizer?.name || draft.value.basic.organizer,
    },
} : null);
const loading = computed(() => store.getters['createLeague/loading'] || editInitializing.value);
const initError = computed(() => store.getters['createLeague/error']);
const saving = computed(() => store.state.createLeague.saving);
const quickTimezoneProfileError = computed(() => quickCreate.value && Boolean(errors.value.timezone));
const activeStep = computed(() => Math.max(1, Math.min(stepKeys.value.length, Number(route.query.step) || 1)));
const tips = computed(() => stepKeys.value.map((key) => t(`createLeagueTips.${key}`)));
const currentStepKey = computed(() => stepKeys.value[activeStep.value - 1]);
const rulesetIsCompatible = (game) => (editing.value
    && game.gameType === game.originalGameType
    && game.discipline === game.originalDiscipline
    && Boolean(game.ruleset))
    || getDisciplineRulesets(disciplineCatalog.value, game.gameType, game.discipline).includes(game.ruleset);
const completion = computed(() => {
    if (!displayDraft.value) return [false, false, false, false, false, false];
    const d = displayDraft.value;
    const additional = d.additional || {};
    const hasRequiredAdditionalDetails = quickCreate.value
        || [additional.rules, additional.dressType, additional.contactEmail, additional.welcomeMessage, additional.refundPolicy, additional.supportContact]
            .every((value) => String(value || '').trim());
    const hasWinCondition = d.format.winConditionType === 'best_of'
        ? Number.isInteger(Number(d.format.bestOf)) && Number(d.format.bestOf) > 0 && Number(d.format.bestOf) % 2 === 1
        : d.format.winConditionType === 'race_to' && Number.isInteger(Number(d.format.raceTo)) && Number(d.format.raceTo) > 0;
    const hasValidLeagueAmounts = ['entryFee', 'prizePool'].every((key) => (
        d.format[key] !== '' && d.format[key] != null && Number.isFinite(Number(d.format[key])) && Number(d.format[key]) >= 0
    ));
    const isSupportedLeagueCurrency = isIso4217CurrencyCode(d.format.currency);
    const essentialLeagueGameComplete = hasWinCondition
        && Number(d.format.maxPlayers) > 1
        && Number(d.format.rounds) > 0
        && Boolean(d.format.pointsSystem)
        && typeof d.format.handicap === 'boolean'
        && Boolean(String(d.format.division || '').trim())
        && Boolean(String(d.format.breakFormat || '').trim())
        && hasValidLeagueAmounts
        && isSupportedLeagueCurrency
        && Boolean(String(d.additional?.prizeNotes || '').trim());
    const maxPlayers = Number(d.format.maxPlayers);
    const rounds = Number(d.format.rounds);
    const breakWeeks = Number(d.schedule.breakWeeks);
    const completionByKey = {
        basic: Boolean(d.basic.name && d.basic.organizer && d.basic.description && d.basic.country && d.basic.city && (quickCreate.value || d.basic.visibility) && d.basic.cover),
        game: Boolean(d.format.gameType && isDisciplineSelectionSupported(d.format.gameType, d.format.discipline, disciplineCatalog.value, { allowUnchangedExisting: editing.value, originalGameType: d.format.originalGameType, originalDiscipline: d.format.originalDiscipline }) && rulesetIsCompatible(d.format) && d.format.format === 'round_robin' && hasWinCondition && Number.isInteger(maxPlayers) && maxPlayers > 1 && Number.isInteger(rounds) && rounds > 0 && d.format.pointsSystem && (!quickCreate.value || essentialLeagueGameComplete)),
        schedule: quickCreate.value
            ? Boolean(typeof d.basic.approvalRequired === 'boolean' && (Number(d.format.entryFee) <= 0 || (d.format.acceptedPaymentMethods || []).length > 0) && String(d.schedule.seasonName || '').trim() && d.schedule.matchDays.length && ['Daily', 'Weekly', 'Monthly'].includes(d.schedule.matchFrequency) && Number.isInteger(breakWeeks) && breakWeeks >= 0 && breakWeeks <= 12)
            : Boolean((quickCreate.value || d.format.registrationType) && typeof d.basic.approvalRequired === 'boolean' && (Number(d.format.entryFee) <= 0 || (d.format.acceptedPaymentMethods || []).length > 0) && d.schedule.seasonName && d.schedule.startDate && d.schedule.endDate && d.schedule.startDate <= d.schedule.endDate && d.schedule.matchDays.length && d.schedule.firstMatchTime && d.schedule.checkInTime && d.schedule.timezone && d.schedule.registrationDeadline && (!d.schedule.registrationStartDate || d.schedule.registrationStartDate <= d.schedule.registrationDeadline) && d.schedule.registrationDeadline <= d.schedule.startDate),
        venues: Boolean(d.venues.length && d.venues.some(item => item.primary)),
        additional: Boolean(hasRequiredAdditionalDetails && (quickCreate.value || /^.+@.+\..+$/.test(additional.contactEmail))),
        review: Boolean(d.confirmed),
    };
    return stepKeys.value.map((key) => completionByKey[key]);
});
const canContinue = computed(() => completion.value[activeStep.value - 1]);
const rosterEditable = computed(() => !editing.value || canEditCompetitionRoster(draft.value?.rosterLifecycle));
const rosterDiff = computed(() => calculateRosterDiff(originalPlayers.value, selectedPlayers.value));
const rosterHasChanges = computed(() => hasRosterChanges(rosterDiff.value));

async function loadOriginalRoster(id = draft.value?.id) {
    if (!id) return;
    rosterLoading.value = true;
    rosterError.value = '';
    try {
        const players = await store.dispatch('createLeague/loadApprovedParticipants', id);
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
    playerTagError.value = t('competitionPlayers.finishPlayerName');
    goTo(stepKeys.value.indexOf('game') + 1 || 1);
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
    const players = await store.dispatch('createLeague/loadApprovedParticipants', id);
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
    if (!validModeInUrl.value && !editing.value) {
        router.push({ name: 'organizer-leagues' });
        return;
    }
    modeDialogOpen.value = false;
}
function selectCreationMode(nextMode) {
    if (nextMode === 'quick') clearApiErrorsForFields(['rules', 'welcome_message']);
    modeDialogOpen.value = false;
    router.replace({ query: { ...route.query, mode: nextMode, step: activeStep.value } });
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

function update(payload) {
    store.dispatch('createLeague/updateField', payload);
    const normalized = normalizeCompetitionApiFieldName(payload?.key);
    if (normalized) clearApiErrorsForFields([normalized]);
}

function setVenues(venues) {
    clearApiErrorsForFields(['venues', 'venue', 'venue_id', 'venue_ids', 'primary_venue_id']);
    store.dispatch('createLeague/setVenues', venues);
}

function validate() { if (canContinue.value) return true;
    errors.value = { name: t('createLeagueMessages.required') };
    showNotice(t('createLeagueMessages.required')); return false; }

function next() {
    if (currentStepKey.value === 'game' && !requireCommittedPlayerName()) return;
    if (validate()) goTo(activeStep.value + 1);
}

function back() { goTo(activeStep.value - 1); }
function stepForField(field) {
    const path = normalizeCompetitionApiFieldName(field).split('.').filter(Boolean);
    const key = path[0] === 'venues' ? 'venues' : path.at(-1);
    if (path[0] === 'player_names' || path[0] === 'player_names_to_add') return stepKeys.value.indexOf('game') + 1 || 1;
    if (['name', 'description', 'country_id', 'city', 'visibility', 'cover', 'tags'].includes(key)) return 1;
    if (['game_type', 'discipline', 'ruleset', 'win_condition_type', 'race_to', 'best_of', 'handicap', 'division', 'break_format', 'max_players', 'rounds', 'points_system', 'entry_fee', 'prize_pool', 'currency', 'prize_notes'].includes(key)) return 2;
    if (['accepted_payment_methods', 'acceptedPaymentMethods', 'registration_type', 'approval_required', 'registration_start_date', 'registration_deadline', 'start_date', 'end_date', 'timezone', 'check_in_time', 'first_match_time', 'last_match_time', 'checkout_time', 'season_name', 'match_days', 'match_frequency', 'break_weeks', 'player_requirements'].includes(key)) return 3;
    if (['venues', 'venue', 'venue_id', 'venue_ids', 'primary_venue_id'].includes(key)) return 4;
    return 5;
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
    const formErrors = validateCompetitionCreate(displayDraft.value, 'league', organizerVenues.value, {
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
async function saveLeagueEdit() {
    if (!requireCommittedPlayerName()) return;
    const id = draft.value.id;
    const hadRosterChanges = rosterLoaded.value && rosterEditable.value && rosterHasChanges.value;
    const rosterChanges = hadRosterChanges ? rosterDiff.value : {};
    const updated = await store.dispatch('createLeague/updateLeague', {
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
    try { await store.dispatch('organizer/loadLeagues', { force: true, page: 1, perPage: 12 }); } catch { /* The saved edit remains valid if the list refresh is unavailable. */ }
    await store.dispatch('createLeague/clearDraft');
    showNotice(hadRosterChanges && updated?.approved_players_count != null
        ? t('competitionPlayers.playersUpdatedSuccessfully')
        : t('organizer.common.saved'));
    await router.push({ name: 'organizer-league', params: { id } });
}

async function refreshOrganizerLeagues() {
    try { await store.dispatch('organizer/loadLeagues', { force: true, page: 1, perPage: 12 }); }
    catch { /* Creation already succeeded; the league overview retains its own retry state. */ }
}

async function save() {
    if (saving.value || activeStep.value !== stepKeys.value.length) return;
    if (!requireCommittedPlayerName()) return;
    if (!validateForSubmit()) return;
    try {
        if (editing.value) {
            await saveLeagueEdit();
            return;
        }
        const saved = await store.dispatch('createLeague/saveDraft', {
            draft: displayDraft.value,
            creationMode: creationMode.value,
            playerNames: selectedPlayers.value.filter((player) => player.kind === 'new').map((player) => player.name),
        });
        if (Array.isArray(saved?.participants)) selectedPlayers.value = normalizeCompetitionParticipants(saved.participants);
        await refreshOrganizerLeagues();
        showNotice(saved?.approved_players_count != null && selectedPlayers.value.length
            ? t('competitionPlayers.createdWithPlayers', { count: saved.approved_players_count })
            : t('createLeagueMessages.draftSaved'));
        await router.push('/organizer/leagues');
    } catch (error) { await recoverRosterAfterPartialUpdate(error); setPlayerTagApiError(error); if (!applyApiErrors(error)) showNotice(error?.code === 'DIRECT_PLAYER_ENROLLMENT_LIVE_API_REQUIRED' ? t('competitionPlayers.mockApiLimitation') : error?.message || t('createLeagueMessages.saveError')); }
}
async function publish() {
    if (saving.value || activeStep.value !== stepKeys.value.length) return;
    if (!requireCommittedPlayerName()) return;
    if (!draft.value.confirmed) { showNotice(t('createLeagueMessages.confirm')); return; }
    if (!validateForSubmit()) return;
    try {
        if (editing.value) {
            await saveLeagueEdit();
            return;
        }
        const published = await store.dispatch('createLeague/publish', {
            draft: displayDraft.value,
            creationMode: creationMode.value,
            playerNames: selectedPlayers.value.filter((player) => player.kind === 'new').map((player) => player.name),
        });
        if (Array.isArray(published?.participants)) selectedPlayers.value = normalizeCompetitionParticipants(published.participants);
        await refreshOrganizerLeagues();
        showNotice(published?.approved_players_count != null && selectedPlayers.value.length
            ? t('competitionPlayers.createdWithPlayers', { count: published.approved_players_count })
            : t('createLeagueMessages.published'));
        await router.push('/organizer/leagues');
    } catch (error) { await recoverRosterAfterPartialUpdate(error); setPlayerTagApiError(error); if (!applyApiErrors(error)) showNotice(error?.code === 'DIRECT_PLAYER_ENROLLMENT_LIVE_API_REQUIRED' ? t('competitionPlayers.mockApiLimitation') : error?.message || t('createLeagueMessages.publishError')); }
}
function setOrganizerCountry(profile, organizer) {
    if (editing.value || !draft.value?.basic || !countries.value.length) return;
    const source = profile?.country || organizer?.organizer?.country || {};
    const country = resolveInitialCountry(countries.value, {
        countryId: draft.value.basic.countryId,
        countryCode: draft.value.basic.countryCode,
        countryName: draft.value.basic.country,
    }, {
        id: profile?.country_id ?? organizer?.organizer?.country_id ?? organizer?.organizer?.countryId ?? source.id,
        iso2: source.iso2 || organizer?.organizer?.countryCode || (typeof source === 'string' ? source : ''),
        name: source.name || (typeof source === 'string' ? source : '') || organizer?.organizer?.countryName || '',
    });
    if (!country) return;
    if (draft.value.basic.country !== country.name) update({ section: 'basic', key: 'country', value: country.name });
    if (String(draft.value.basic.countryId || '') !== String(country.id)) update({ section: 'basic', key: 'countryId', value: String(country.id) });
    if (draft.value.basic.countryCode !== country.iso2) update({ section: 'basic', key: 'countryCode', value: country.iso2 });
    if (country.iso2 === DEFAULT_REGION.countryCode && !String(draft.value.basic.city || '').trim()) {
        update({ section: 'basic', key: 'city', value: DEFAULT_REGION.city });
    }
}
function setInitialTimeZone(profile, currentDraft) {
    if (editing.value || !currentDraft?.schedule) return;
    const timeZone = resolveInitialTimeZone(currentDraft.schedule.timezone, profile?.timezone);
    if (currentDraft.schedule.timezone !== timeZone) update({ section: 'schedule', key: 'timezone', value: timeZone });
}
watch([countries, organizerProfile, organizerData], () => {
    if (!initialDefaultsReady.value) return;
    setOrganizerCountry(organizerProfile.value, organizerData.value);
    setInitialTimeZone(organizerProfile.value, draft.value);
});
async function retryVenues() { try { await store.dispatch('organizer/loadVenues'); } catch { /* the venue step retains its error and retry action */ } }
onBeforeMount(async () => {
    selectedPlayers.value = [];
    originalPlayers.value = [];
    pendingPlayerName.value = '';
    playerTagError.value = '';
    playerTagErrors.value = {};
    rosterError.value = '';
    rosterLoaded.value = !editing.value;
    store.dispatch('competitionDisciplines/fetch').catch(() => {});
    editInitializing.value = editing.value;
    const [organizerResult, profileResult] = await Promise.allSettled([
        store.dispatch('organizer/load'),
        store.dispatch('organizer/loadProfile'),
        store.dispatch('countries/fetch'),
        store.dispatch('organizer/loadVenues'),
    ]);
    const organizer = organizerResult.status === 'fulfilled' ? organizerResult.value : store.getters['organizer/data'];
    const profile = profileResult.status === 'fulfilled' ? profileResult.value : store.getters['organizer/profile'];
    if (editing.value) {
        try {
            const loadedDraft = await store.dispatch('createLeague/loadForEdit', route.params.id);
            originalDocumentIds.value = (loadedDraft.additional?.documents || []).map((document) => document.id).filter((id) => id != null);
            await loadOriginalRoster(loadedDraft.id);
        } catch (error) {
            editError.value = error?.message || t('organizer.common.error');
        } finally {
            editInitializing.value = false;
        }
        return;
    }
    const loadedDraft = await store.dispatch('createLeague/ensureDraft');
    if (!loadedDraft?.format?.raceTo) store.dispatch('createLeague/updateField', { section: 'format', key: 'raceTo', value: 'Race to 7' });
    const organizerId = organizer?.organizer?.id;
    if (organizerId) store.dispatch('createLeague/updateField', { section: 'basic', key: 'organizerId', value: organizerId });
    if (profile?.name && loadedDraft?.basic?.organizer !== profile.name) store.dispatch('createLeague/updateField', { section: 'basic', key: 'organizer', value: profile.name });
    setOrganizerCountry(profile, organizer);
    setInitialTimeZone(profile, loadedDraft);
    initialDefaultsReady.value = true;
});
</script>

<template>
    <div class="ct-page cl-page app-page" :class="{ 'ct-page--embedded': editing }">
        <CueArenaHeader v-if="!editing" v-model="search" prefix="ca" active-page="leagues" container-class="app-container" />
        <OrganizerNav v-if="!editing" active-nav="leagues" :organizer="navOrganizer" />
        <main>
            <section v-if="loading" class="ct-state app-container">{{ t('createLeague.loading') }}</section>
            <section v-else-if="editing && editError" class="ct-state app-container" role="alert"><p>{{ editError }}</p><button type="button" @click="router.push('/organizer/leagues')">{{ t('organizer.common.backOverview') }}</button></section>
            <section v-else-if="!draft" class="ct-state app-container">
                <div>
                    <p>{{ initError||t('createLeague.initializeError') }}</p><button type="button" @click="store.dispatch('createLeague/ensureDraft')">{{ t('createLeague.retry') }}</button></div>
            </section>
            <section v-else class="ct-layout app-container">
                <CreateLeagueStepper :active-step="activeStep" :completion="completion" :steps="stepKeys" :creation-mode="creationMode" @go="goTo">{{ tips[activeStep-1] }}</CreateLeagueStepper>
                <article class="ct-form-card">
                    <div v-if="!editing" class="ct-mode-banner">
                        <span>{{ t(quickCreate ? 'leagueCreationMode.quickMode' : 'leagueCreationMode.normalMode') }}</span>
                        <button type="button" @click="openModeSelector">{{ t('leagueCreationMode.switchMode') }}</button>
                    </div>
                    <CompetitionValidationErrors :errors="errors" :message="apiErrorMessage" />
                    <section v-if="quickTimezoneProfileError" class="ct-timezone-profile-alert" role="alert">
                        <p>{{ t('createLeagueMessages.quickTimezoneRequired') }}</p>
                        <RouterLink :to="{ name: 'organizer-edit', query: { returnTo: route.fullPath } }">{{ t('createLeagueMessages.configureTimezone') }}</RouterLink>
                    </section>
                    <CreateLeagueStep :step="activeStep" :step-count="stepKeys.length" :creation-mode="creationMode" :draft="displayDraft" :errors="errors" :available-venues="organizerVenues" :countries="countries" :countries-loading="countriesLoading" :countries-error="countriesError" :venues-loading="venuesLoading" :venues-error="venuesError" :discipline-catalog="disciplineCatalog" :catalog-loading="disciplineCatalogLoading" :catalog-error="disciplineCatalogError" @retry-catalog="store.dispatch('competitionDisciplines/fetch',{force:true}).catch(()=>{})" @update="update" @cover-preview="coverPreview = $event" @venues="setVenues" @retry-venues="retryVenues" @edit="goTo" @confirm="store.dispatch('createLeague/setConfirmed',$event)" />
                    <OrganizerPlayerTagsInput
                        v-if="currentStepKey === 'game'"
                        v-model="selectedPlayers"
                        v-model:input-value="pendingPlayerName"
                        :mode="editing ? 'edit' : 'create'"
                        :original-players="originalPlayers"
                        :max-players="draft.format.maxPlayers"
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
                    <LeagueFormActions :step="activeStep" :can-continue="canContinue" :submitting="saving" :editing="editing" @save="save" @back="back" @continue="next" @publish="publish" />
                </article>
                <aside class="ct-right">
                    <LeagueLivePreview :draft="displayDraft" :cover-preview="coverPreview" :organizer-logo="organizerProfile?.logo || organizerData?.organizer?.logo || ''" :creation-mode="creationMode" />
                    <LeagueChecklist :completion="completion" :active-step="activeStep" :creation-mode="creationMode" />
                </aside>
            </section>
        </main>
        <CueArenaFooter v-if="!editing" @notice="showNotice" />
        <CueArenaMobileNav v-if="!editing" />
        <AppToast :message="toast" show-icon/>
        <TournamentCreationModeDialog :visible="showModeDialog" content-key="leagueCreationMode" @close="closeModeSelector" @select="selectCreationMode" />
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
