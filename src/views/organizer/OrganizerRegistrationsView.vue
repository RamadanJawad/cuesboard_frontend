<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import PaymentProofViewer from '../../components/registrations/PaymentProofViewer.vue';
import OrganizerTournamentHero from '../../components/organizer/OrganizerTournamentHero.vue';
import OrganizerCompetitionHero from '../../components/organizer/OrganizerCompetitionHero.vue';
import OrganizerCompetitionNav from '../../components/organizer/OrganizerCompetitionNav.vue';
import TournamentSubNav from '../../components/organizer/TournamentSubNav.vue';
import { organizerCompetitionTabs } from '../../utils/organizerCompetitionRoutes.js';
import { registrationActions, registrationStatuses } from '../../constants/registrationStatuses.js';
import '../../assets/styles/registrations.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, locale } = useI18n();
const perCompetition = computed(() => route.meta.registrationScope === 'competition');
const type = computed(() => route.meta.competitionType || '');
const leagueTabs = computed(() => organizerCompetitionTabs('league').map((item) => ({
  key: item.key,
  label: t(`organizer.leagueDetail.tabs.${item.key}`),
  to: { name: item.route, params: { id: route.params.id } },
})));
const leagueManagement = computed(() => store.getters['leagueManagement/byId'](route.params.id));
const leagueRosterLocked = computed(() => type.value === 'league'
  && (leagueManagement.value?.isMatchGenerated || leagueManagement.value?.processStatus === 'in_progress'));
const title = computed(() => perCompetition.value ? t('organizer.pages.tournament.players') : t('organizer.pages.requests.title'));
const search = ref('');
const status = ref('');
const sort = ref('-created_at');
const pageNo = ref(1);
const typeFilter = ref(type.value || '');
const competitionId = ref('');
const selectedId = ref(null);
const paymentLink = ref('');
const paymentInstructions = ref({ bank_name: '', account_holder: '', account_number: '', iban: '', swift_code: '', additional_instructions: '', cash_type: 'physical_cash', cash_instructions: '' });
const reason = ref('');
const error = ref('');
const proofUrl = ref('');
const proofViewerTarget = ref('');
const proofLoading = ref(false);
const cashReceiptConfirmOpen = ref(false);
const activePage = computed(() => perCompetition.value
  ? store.getters['registrations/competitionPage'](route.params.id)
  : store.state.registrations.organizer);
const tournamentDetail = computed(() => store.getters['organizer/tournamentDetailId'] === String(route.params.id)
  ? store.getters['organizer/tournamentDetail']
  : null);
const leagueDetail = computed(() => store.getters['leagueManagement/leagueById'](route.params.id));
const competitionHero = computed(() => {
  const detail = type.value === 'league' ? leagueDetail.value : tournamentDetail.value;
  if (!detail) return null;
  const venue = detail.primary_venue || detail.venue || detail.venues?.find((item) => item.is_default) || detail.venues?.[0] || null;
  const format = detail.format || detail.competition_format || '';
  const formatLabels = { single_elimination: 'Single Elimination', double_elimination: 'Double Elimination', round_robin: 'Round Robin' };
  const formatLabel = formatLabels[format] || String(format).replaceAll('_', ' ');
  const registeredFromCounts = Object.values(detail.registration_status_counts || {}).reduce((total, count) => total + Number(count || 0), 0);
  const entryFee = detail.entry_fee == null ? detail.entryFee || '' : `${detail.entry_fee} ${detail.currency || ''}`.trim();
  return {
    id: detail.id ?? route.params.id,
    title: detail.name || detail.title || detail.basic?.name || rows.value[0]?.competition?.name || '',
    cover: detail.cover || detail.image || detail.basic?.cover || '',
    coverCrop: detail.cover_crop || detail.coverCrop || null,
    status: detail.status || '',
    startAt: detail.start_date || detail.startAt || detail.schedule?.startDate || '',
    endAt: detail.end_date || detail.endAt || detail.schedule?.endDate || detail.start_date || detail.startAt || '',
    location: type.value === 'league'
      ? [detail.basic?.city || venue?.city, detail.basic?.country || venue?.country?.name].filter(Boolean).join(', ')
      : [detail.city || venue?.city, detail.country?.name || venue?.country?.name].filter(Boolean).join(', '),
    venueName: venue?.name || '',
    gameType: detail.game_type || detail.gameType || detail.format?.gameType || detail.basic?.discipline || detail.discipline || '',
    entryFee: type.value === 'league' ? detail.format?.entryFee ?? '' : entryFee,
    maxPlayers: detail.max_players ?? detail.format?.maxPlayers ?? detail.maxPlayers ?? 0,
    joinedPlayers: detail.registration_count ?? detail.registered_players ?? (registeredFromCounts || pagination.value?.total || 0),
    format: type.value === 'league' ? 'Round Robin' : formatLabel,
    competitionFormat: detail.discipline || detail.format?.discipline || detail.format?.gameType || detail.game_type || '',
    ranking: detail.ranking || '',
  };
});
const organizerName = computed(() => type.value === 'league'
  ? leagueDetail.value?.basic?.organizer || store.getters['organizer/profile']?.name || ''
  : tournamentDetail.value?.organizer?.name || store.getters['organizer/profile']?.name || '');
const rows = computed(() => activePage.value.items || []);
const pagination = computed(() => activePage.value.pagination);
const loading = computed(() => activePage.value.loading);
const listError = computed(() => activePage.value.error);
const detail = computed(() => store.getters['registrations/detail']);
const detailLoading = computed(() => store.getters['registrations/detailLoading']);
const actionLoading = computed(() => store.state.registrations.actionLoadingId != null);
const actionError = computed(() => store.state.registrations.actionError);
const selectedPaymentMethod = computed(() => detail.value?.payment_method || (Number(detail.value?.entry_fee_amount) > 0 ? 'online_payment_link' : null));
const organizerNextStep = computed(() => {
  if (!detail.value || leagueRosterLocked.value) return '';
  const actions = registrationActions(detail.value);
  if (actions.includes('sendPaymentInstructions') || actions.includes('issuePaymentLink')) {
    if (selectedPaymentMethod.value === 'cash') return t('registrationUi.organizerNextStep.cash');
    if (selectedPaymentMethod.value === 'bank_transfer') return t('registrationUi.organizerNextStep.bankTransfer');
    return t('registrationUi.organizerNextStep.paymentLink');
  }
  if (actions.includes('confirmCashReceived')) return t('registrationUi.organizerNextStep.confirmCash');
  if (actions.includes('approve') || actions.includes('rejectPayment')) {
    return actions.includes('rejectPayment')
      ? t('registrationUi.organizerNextStep.paymentProof')
      : t('registrationUi.organizerNextStep.review');
  }
  return '';
});
const paymentMethodIcons = { online_payment_link: 'org-link', cash: 'org-coin', bank_transfer: 'org-building' };
const statusIcons = {
  pending: 'org-clock', payment_link_sent: 'org-mail-send', payment_under_review: 'org-clock',
  approved: 'org-check-circle', rejected: 'org-x-circle', payment_rejected: 'org-x-circle',
};
const proofAttempts = computed(() => Array.isArray(detail.value?.payment_proof_attempts) ? detail.value.payment_proof_attempts : []);
const pageCount = computed(() => pagination.value?.totalPages || 1);
const statusLabel = (value) => t(`registrationUi.status.${value}`);
const statusTone = (value) => registrationStatuses[value]?.tone || 'pending';
const statusIcon = (value) => statusIcons[value] || 'org-info';
const requestStatusClass = (value) => ({ payment_link_sent: 'paymentSent', payment_under_review: 'paymentSent', payment_rejected: 'rejected' }[value] || value);
const date = (value) => value ? new Intl.DateTimeFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM', { dateStyle: 'medium' }).format(new Date(value)) : '—';
const dateTime = (value) => value ? new Intl.DateTimeFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
const fileSize = (value) => value == null ? '—' : `${new Intl.NumberFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM').format(value)} ${t('registrationUi.organizerDetail.bytes')}`;
const money = (amount, currency) => currency ? new Intl.NumberFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM', { style: 'currency', currency }).format(Number(amount) || 0) : t('registrationUi.free');
let debounce;

function requestFilters() {
  const filters = { page: pageNo.value, per_page: 12, sort: sort.value };
  if (status.value) filters.status = status.value;
  if (search.value.trim()) filters.search = search.value.trim();
  if (!perCompetition.value && typeFilter.value) filters.type = typeFilter.value;
  if (!perCompetition.value && competitionId.value.trim()) filters.competition_id = competitionId.value.trim();
  return filters;
}
async function load() {
  const filters = requestFilters();
  try {
    await store.dispatch('registrations/fetchPage', perCompetition.value
      ? { scope: 'competition', competitionId: route.params.id, filters }
      : { scope: 'organizer', filters });
  } catch { /* Keep the server error in the visible list state. */ }
}
async function loadCompetitionHero(force = false) {
  if (!perCompetition.value) return;
  try {
    if (type.value === 'league') await store.dispatch('leagueManagement/load', { id: route.params.id, force });
    else await store.dispatch('organizer/loadTournamentDetails', { id: route.params.id, force });
  } catch { /* Registrations remain available if competition summary details fail. */ }
}
function viewPublicTournament() {
  if (!competitionHero.value?.id) return;
  router.push(type.value === 'league'
    ? { name: 'league-details', params: { leagueId: competitionHero.value.id } }
    : { name: 'tournament-detail', params: { id: competitionHero.value.id } });
}
function scheduleLoad() {
  pageNo.value = 1;
  clearTimeout(debounce);
  debounce = setTimeout(load, 250);
}
async function openReview(row) {
  selectedId.value = row.id;
  if (!perCompetition.value && route.name === 'organizer-join-requests'
    && String(route.query.registrationId || '') !== String(row.id)) {
    router.replace({ name: 'organizer-join-requests', query: { ...route.query, registrationId: String(row.id) } });
  }
  paymentLink.value = '';
  paymentInstructions.value = { bank_name: '', account_holder: '', account_number: '', iban: '', swift_code: '', additional_instructions: '', cash_type: 'physical_cash', cash_instructions: '' };
  reason.value = '';
  error.value = '';
  cashReceiptConfirmOpen.value = false;
  releaseProof();
  await store.dispatch('registrations/fetchDetails', { id: row.id, owner: 'organizer' }).catch((err) => { error.value = err?.message || ''; });
  if (detail.value) {
    paymentLink.value = detail.value.payment_instructions?.payment_link || detail.value.payment_link || '';
    Object.assign(paymentInstructions.value, detail.value.payment_instructions || {});
  }
}
function closeReview() {
  selectedId.value = null;
  error.value = '';
  releaseProof();
  if (!perCompetition.value && route.name === 'organizer-join-requests' && route.query.registrationId) {
    const query = { ...route.query };
    delete query.registrationId;
    router.replace({ name: 'organizer-join-requests', query });
  }
}
function releaseProof() {
  if (proofUrl.value) URL.revokeObjectURL(proofUrl.value);
  proofUrl.value = '';
  proofViewerTarget.value = '';
}
async function viewProofAttempt(attempt) {
  if (!detail.value || !attempt?.id || proofLoading.value) return;
  const target = `attempt:${attempt.id}`;
  if (proofViewerTarget.value === target) { releaseProof(); return; }
  releaseProof();
  proofLoading.value = true;
  error.value = '';
  try {
    const blob = await store.dispatch('registrations/loadPaymentProofAttempt', { registrationId: detail.value.id, attemptId: attempt.id });
    proofUrl.value = URL.createObjectURL(blob);
    proofViewerTarget.value = target;
  } catch (err) { error.value = err?.message || t('registrationUi.proofLoadError'); }
  finally { proofLoading.value = false; }
}
async function act(action) {
  if (!detail.value) return;
  error.value = '';
  if (['reject', 'rejectPayment'].includes(action) && !reason.value.trim()) { error.value = t('registrationUi.organizerReason'); return; }
  let value = reason.value.trim();
  if (['issuePaymentLink', 'sendPaymentInstructions'].includes(action) && selectedPaymentMethod.value === 'online_payment_link') {
    try { const parsed = new URL(paymentLink.value.trim()); if (parsed.protocol !== 'https:') throw new Error(); }
    catch { error.value = t('registrationUi.paymentLinkRequired'); return; }
    value = action === 'issuePaymentLink' ? paymentLink.value.trim() : { payment_link: paymentLink.value.trim() };
  } else if (action === 'sendPaymentInstructions' && selectedPaymentMethod.value === 'bank_transfer') {
    if (!paymentInstructions.value.account_number.trim() && !paymentInstructions.value.iban.trim()) { error.value = t('paymentUi.paymentInstructionsError'); return; }
    value = Object.fromEntries(Object.entries(paymentInstructions.value).filter(([key, item]) => ['bank_name', 'account_holder', 'account_number', 'iban', 'swift_code', 'additional_instructions'].includes(key) && String(item || '').trim()));
  } else if (action === 'sendPaymentInstructions' && selectedPaymentMethod.value === 'cash') {
    if (!paymentInstructions.value.cash_instructions.trim()) { error.value = t('paymentUi.paymentInstructionsError'); return; }
    value = { cash_type: paymentInstructions.value.cash_type, cash_instructions: paymentInstructions.value.cash_instructions.trim() };
  }
  try {
    await store.dispatch('registrations/organizerAction', { id: detail.value.id, action, value });
    await load();
    if (action === 'sendPaymentInstructions' || action === 'issuePaymentLink' || action === 'confirmCashReceived') {
      cashReceiptConfirmOpen.value = false;
      await store.dispatch('registrations/fetchDetails', { id: detail.value.id, owner: 'organizer' });
    } else {
      await store.dispatch('registrations/fetchDetails', { id: detail.value.id, owner: 'organizer' });
    }
  } catch (err) { error.value = err?.message || actionError.value || t('registrationUi.actionError'); }
}
function nextPage(next) { pageNo.value = next; load(); }
watch([search, status, sort, typeFilter, competitionId], scheduleLoad);
watch(() => route.query.registrationId, (id) => {
  if (!perCompetition.value && route.name === 'organizer-join-requests' && id
    && String(selectedId.value || '') !== String(id)) {
    openReview({ id: String(id) });
  }
}, { immediate: true });
watch(() => route.params.id, () => { pageNo.value = 1; load(); loadCompetitionHero(); });
watch(() => route.meta.competitionType, (value) => { typeFilter.value = value || ''; load(); });
load();
loadCompetitionHero();
onBeforeUnmount(() => { clearTimeout(debounce); releaseProof(); });
</script>

<template>
  <section class="reg-organizer org-requests-view app-container" :class="{ 'is-competition-scope': perCompetition }">
    <OrganizerTournamentHero v-if="perCompetition && type === 'tournament' && competitionHero" :tournament="competitionHero" :organizer-name="organizerName" :venue-name="competitionHero.venueName" @view-public="viewPublicTournament" />
    <OrganizerCompetitionHero v-else-if="perCompetition && type === 'league' && competitionHero" :competition="{ title: competitionHero.title, cover: competitionHero.cover, status: competitionHero.status }" :status-label="t(`organizer.status.${competitionHero.status}`)" :aria-label="t('organizer.leagueDetail.tabs.overview')" :primary-rows="[{ key: 'dates', icon: 'org-calendar', value: `${date(competitionHero.startAt)} – ${date(competitionHero.endAt)}`, label: t('organizer.leagueDetail.schedule') }, { key: 'location', icon: 'org-pin', value: competitionHero.location, label: competitionHero.venueName || t('organizer.common.venue') }, { key: 'organizer', icon: 'org-users', value: organizerName, label: t('organizer.common.official') }, { key: 'game', icon: 'org-eight-ball', value: competitionHero.gameType, label: t('organizer.common.format') }]" :secondary-rows="[{ key: 'players', icon: 'org-users', tone: 'gold', value: `${competitionHero.joinedPlayers} / ${competitionHero.maxPlayers}`, label: t('organizer.tournamentExtras.totalPlayers') }, { key: 'discipline', icon: 'org-eight-ball', tone: 'gold', value: competitionHero.competitionFormat, label: t('createLeague.fields.discipline') }, { key: 'format', icon: 'org-trophy', tone: 'gold', value: competitionHero.format, label: t('organizer.common.format') }]" :public-action-label="t('organizer.pages.tournament.public')" @view-public="viewPublicTournament" />
    <OrganizerCompetitionNav v-if="perCompetition && type === 'league'" :items="leagueTabs" :active-key="route.meta.leagueTab || 'players'" :aria-label="t('organizer.leagueManagement.title')" />
    <TournamentSubNav v-else-if="perCompetition" :tournament-id="route.params.id" :competition-type="type" :format="competitionHero?.format || ''" />
    <p v-if="leagueRosterLocked" class="org-league-roster-lock" role="status">{{ t('organizer.leagueManagement.rosterLocked') }}</p>
    <header class="reg-page-heading org-request-heading"><div><p v-if="perCompetition" class="reg-eyebrow">{{ t(`registrationUi.types.${type}`) }}</p><h1>{{ title }}</h1><p>{{ t('registrationUi.organizerSubtitle') }}</p></div><span v-if="pagination" class="reg-result-count">{{ pagination.total }} {{ t('registrationUi.results') }}</span></header>
    <div class="reg-toolbar org-request-toolbar">
      <div class="org-request-selects">
        <label class="org-select-label"><span>{{ t('registrationUi.statusLabel') }}</span><select v-model="status"><option value="">{{ t('registrationUi.allStatuses') }}</option><option v-for="key in Object.keys(registrationStatuses)" :key="key" :value="key">{{ statusLabel(key) }}</option></select></label>
        <label v-if="!perCompetition" class="org-select-label"><span>{{ t('registrationUi.type') }}</span><select v-model="typeFilter"><option value="">{{ t('registrationUi.allTypes') }}</option><option value="tournament">{{ t('registrationUi.types.tournament') }}</option><option value="league">{{ t('registrationUi.types.league') }}</option></select></label>
        <label v-if="!perCompetition" class="org-select-label"><span>{{ t('registrationUi.competitionId') }}</span><input v-model="competitionId" type="search" :placeholder="t('registrationUi.competitionIdHint')"></label>
        <label class="org-select-label"><span>{{ t('registrationUi.sort') }}</span><select v-model="sort"><option value="-created_at">{{ t('registrationUi.newest') }}</option><option value="created_at">{{ t('registrationUi.oldest') }}</option></select></label>
      </div>
      <div class="org-heading-tools"><label class="org-request-search"><span>{{ t('registrationUi.search') }}</span><input v-model="search" type="search" :placeholder="t('registrationUi.searchHint')"></label></div>
    </div>
    <div class="org-requests-layout" :class="{ 'has-drawer': selectedId }">
      <div class="org-requests-list-column">
        <div v-if="loading && !rows.length" class="reg-state"><span class="reg-spinner"></span><p>{{ t('registrationUi.loading') }}</p></div>
        <div v-else-if="listError && !rows.length" class="reg-state reg-state--error"><h2>{{ t('registrationUi.errorTitle') }}</h2><p>{{ listError }}</p><button class="reg-button" @click="load">{{ t('registrationUi.retry') }}</button></div>
        <div v-else-if="!rows.length" class="reg-organizer-empty"><h2>{{ t('registrationUi.noOrganizerRows') }}</h2><p>{{ t('registrationUi.noOrganizerRowsHelp') }}</p></div>
        <div v-else class="reg-table-wrap org-request-table-wrap" :aria-busy="loading"><table class="reg-table org-request-table"><thead><tr><th class="request-player-col">{{ t('registrationUi.player') }}</th><th class="request-competition-col">{{ t('registrationUi.competition') }}</th><th class="request-type-col">{{ t('registrationUi.type') }}</th><th class="request-fee-col">{{ t('registrationUi.entryFee') }}</th><th class="request-date-col">{{ t('registrationUi.registered') }}</th><th class="request-status-col">{{ t('registrationUi.statusLabel') }}</th><th class="request-action-col">{{ t('registrationUi.action') }}</th></tr></thead><tbody>
          <tr v-for="row in rows" :key="row.id"><td :data-label="t('registrationUi.player')"><span class="reg-table-player org-person--request"><img :src="row.player?.image || '/images/player-placeholder.svg'" alt=""><span><strong><bdi dir="auto">{{ row.player?.name || '—' }}</bdi></strong></span></span></td><td :data-label="t('registrationUi.competition')"><span class="org-request-event"><span><strong><bdi dir="auto">{{ row.competition?.name || '—' }}</bdi></strong></span></span></td><td :data-label="t('registrationUi.type')"><span class="org-type-badge" :class="`is-${row.competition?.type || 'tournament'}`">{{ t(`registrationUi.types.${row.competition?.type}`) }}</span></td><td :data-label="t('registrationUi.entryFee')"><span class="org-request-fee">{{ money(row.entry_fee_amount, row.currency) }}</span></td><td :data-label="t('registrationUi.registered')"><span class="org-request-date"><span>{{ date(row.created_at) }}</span></span></td><td :data-label="t('registrationUi.statusLabel')"><span class="reg-status org-request-status" :class="`is-${requestStatusClass(row.status)}`" :data-tone="statusTone(row.status)">{{ statusLabel(row.status) }}</span></td><td :data-label="t('registrationUi.action')"><div class="org-request-actions"><button v-if="!leagueRosterLocked" class="reg-row-action org-button org-button--small" @click="openReview(row)">{{ t('registrationUi.review') }}</button><span v-else class="reg-muted">{{ t('organizer.leagueManagement.rosterLockedShort') }}</span></div></td></tr>
        </tbody></table></div>
        <div v-if="!loading && rows.length" class="org-request-mobile-list" :aria-busy="loading">
          <article v-for="row in rows" :key="`mobile-${row.id}`" class="org-request-mobile-card">
            <div class="org-request-mobile-card__heading">
              <img :src="row.player?.image || '/images/player-placeholder.svg'" alt="">
              <div><span>{{ t('registrationUi.player') }}</span><strong><bdi dir="auto">{{ row.player?.name || '—' }}</bdi></strong><small><bdi dir="auto">{{ row.competition?.name || '—' }}</bdi></small></div>
              <span class="org-type-badge" :class="`is-${row.competition?.type || 'tournament'}`">{{ t(`registrationUi.types.${row.competition?.type}`) }}</span>
            </div>
            <div class="org-request-mobile-card__facts">
              <div><span>{{ t('registrationUi.entryFee') }}</span><strong>{{ money(row.entry_fee_amount, row.currency) }}</strong></div>
              <div><span>{{ t('registrationUi.registered') }}</span><strong>{{ date(row.created_at) }}</strong></div>
            </div>
            <div class="org-request-mobile-card__status"><span>{{ t('registrationUi.statusLabel') }}</span><span class="reg-status org-request-status" :class="`is-${requestStatusClass(row.status)}`" :data-tone="statusTone(row.status)">{{ statusLabel(row.status) }}</span></div>
            <button class="org-button org-button--small" @click="openReview(row)">{{ t('registrationUi.review') }}</button>
          </article>
        </div>
        <nav v-if="pageCount > 1" class="reg-pagination"><button class="reg-button reg-button--quiet" :disabled="pageNo <= 1 || loading" @click="nextPage(pageNo - 1)">{{ t('registrationUi.previous') }}</button><span>{{ t('registrationUi.page', { page: pageNo, pages: pageCount }) }}</span><button class="reg-button reg-button--quiet" :disabled="pageNo >= pageCount || loading" @click="nextPage(pageNo + 1)">{{ t('registrationUi.next') }}</button></nav>
      </div>

      <button v-if="selectedId" type="button" class="org-request-backdrop" :aria-label="t('common.actions.close')" @click="closeReview"></button>
      <aside v-if="selectedId" class="org-request-drawer" :aria-label="t('registrationUi.review')">
        <header class="org-review-drawer__header"><div><span class="org-review-drawer__title-icon" aria-hidden="true"><svg class="org-icon"><use href="#org-user-check" /></svg></span><div><h2>{{ t('registrationUi.review') }}</h2><p>{{ detail?.competition?.name || t('registrationUi.loading') }}</p></div></div><button type="button" class="org-request-close" :aria-label="t('common.actions.close')" @click="closeReview"><svg class="org-icon" aria-hidden="true"><use href="#org-x-circle" /></svg></button></header>
        <div v-if="detailLoading" class="reg-state"><span class="reg-spinner"></span><p>{{ t('registrationUi.loading') }}</p></div>
        <template v-else-if="detail">
          <section class="org-request-competition"><img :src="detail.competition?.cover || '/images/player-cover-placeholder.svg'" :alt="detail.competition?.name || ''"><div><span class="reg-type">{{ t(`registrationUi.types.${detail.competition?.type}`) }}</span><h3><bdi dir="auto">{{ detail.competition?.name || '—' }}</bdi></h3><span class="reg-muted">{{ t('registrationUi.organizerDetail.registrationId') }} · {{ detail.id }}</span></div></section>
          <section v-if="organizerNextStep" class="org-request-next-step" role="note"><span aria-hidden="true"><svg class="org-icon"><use href="#org-info" /></svg></span><div><h3>{{ t('registrationUi.organizerNextStep.title') }}</h3><p>{{ organizerNextStep }}</p></div></section>
          <section><h3 class="org-review-section-heading"><span aria-hidden="true"><svg class="org-icon"><use href="#org-users" /></svg></span>{{ t('registrationUi.player') }}</h3><div class="org-payment-entity"><img :src="detail.player?.image || '/images/player-placeholder.svg'" alt=""><div><strong><bdi dir="auto">{{ detail.player?.name || '—' }}</bdi></strong><small>{{ t('registrationUi.organizerDetail.playerId') }} · {{ detail.player?.id ?? '—' }}</small></div></div></section>
          <section class="org-request-facts"><div><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-document" /></svg>{{ t('registrationUi.organizerDetail.competitionId') }}</span><strong>{{ detail.competition_id ?? detail.competition?.id ?? '—' }}</strong></div><div><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('registrationUi.registered') }}</span><strong>{{ dateTime(detail.created_at) }}</strong></div></section>
          <section><h3 class="org-review-section-heading"><span aria-hidden="true"><svg class="org-icon"><use href="#org-calendar" /></svg></span>{{ t('registrationUi.organizerDetail.competitionSchedule') }}</h3><div class="org-request-facts"><div><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('registrationUi.organizerDetail.starts') }}</span><strong>{{ date(detail.competition?.start_date) }}</strong></div><div><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('registrationUi.organizerDetail.ends') }}</span><strong>{{ date(detail.competition?.end_date) }}</strong></div><div><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-clock" /></svg>{{ t('registrationUi.organizerDetail.deadline') }}</span><strong>{{ date(detail.competition?.registration_deadline) }}</strong></div></div></section>
          <section class="org-request-amount-section"><h3 class="org-review-section-heading"><span aria-hidden="true"><svg class="org-icon"><use href="#org-coin" /></svg></span>{{ t('registrationUi.entryFee') }}</h3><div class="org-request-amount"><strong>{{ money(detail.entry_fee_amount, detail.currency) }}</strong></div><div v-if="selectedPaymentMethod" class="org-request-facts"><div><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use :href="`#${paymentMethodIcons[selectedPaymentMethod] || 'org-card'}`" /></svg>{{ t('paymentUi.selectedMethod') }}</span><strong>{{ t(`paymentUi.methods.${selectedPaymentMethod}`) }}</strong></div><div v-if="detail.payment_instructions_sent_at"><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-mail-send" /></svg>{{ t('paymentUi.instructionsIssued') }}</span><strong>{{ dateTime(detail.payment_instructions_sent_at) }}</strong></div></div></section>
          <section><div class="org-request-current-status"><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-info" /></svg>{{ t('registrationUi.statusLabel') }}</span><span class="reg-status org-request-status" :class="`is-${requestStatusClass(detail.status)}`" :data-tone="statusTone(detail.status)"><svg class="org-icon" aria-hidden="true"><use :href="`#${statusIcon(detail.status)}`" /></svg>{{ statusLabel(detail.status) }}</span></div></section>
          <section><h3 class="org-review-section-heading"><span aria-hidden="true"><svg class="org-icon"><use href="#org-document" /></svg></span>{{ t('registrationUi.notes') }}</h3><p class="reg-muted org-review-note">{{ detail.notes || t('registrationUi.noNotes') }}</p></section>
          <section class="org-request-timestamps"><h3 class="org-review-section-heading"><span aria-hidden="true"><svg class="org-icon"><use href="#org-clock" /></svg></span>{{ t('registrationUi.organizerDetail.reviewTimestamps') }}</h3><div class="org-request-facts"><div><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-check-circle" /></svg>{{ t('registrationUi.organizerDetail.approved') }}</span><strong>{{ dateTime(detail.approved_at) }}</strong></div><div><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-x-circle" /></svg>{{ t('registrationUi.organizerDetail.rejected') }}</span><strong>{{ dateTime(detail.rejected_at) }}</strong></div><div><span class="org-review-fact-label"><svg class="org-icon" aria-hidden="true"><use href="#org-user-check" /></svg>{{ t('registrationUi.organizerDetail.reviewed') }}</span><strong>{{ dateTime(detail.reviewed_at) }}</strong></div></div><p v-if="detail.rejection_reason" class="org-request-rejection-reason"><b>{{ t('registrationUi.reason') }}:</b> {{ detail.rejection_reason }}</p></section>
          <section v-if="Number(detail.entry_fee_amount) > 0" class="org-request-url-section org-payment-instructions">
            <h3 class="org-review-section-heading"><span aria-hidden="true"><svg class="org-icon"><use href="#org-card" /></svg></span>{{ t('paymentUi.paymentInstructions') }}</h3>
            <template v-if="selectedPaymentMethod === 'online_payment_link'">
              <a v-if="detail.payment_instructions?.payment_link || detail.payment_link" class="org-request-payment-url" :href="detail.payment_instructions?.payment_link || detail.payment_link" target="_blank" rel="noopener noreferrer"><bdi dir="ltr">{{ detail.payment_instructions?.payment_link || detail.payment_link }}</bdi></a>
              <label v-if="registrationActions(detail).includes('sendPaymentInstructions') || registrationActions(detail).includes('issuePaymentLink')" class="org-field"><span>{{ t('paymentUi.paymentLink') }}</span><input v-model="paymentLink" type="url" placeholder="https://" inputmode="url"></label>
            </template>
            <template v-else-if="selectedPaymentMethod === 'bank_transfer'">
              <dl v-if="detail.payment_instructions" class="org-payment-instructions-list">
                <div v-for="field in [{key:'bank_name',label:'bankName'},{key:'account_holder',label:'accountHolder'},{key:'account_number',label:'accountNumber'},{key:'iban',label:'iban'},{key:'swift_code',label:'swiftCode'},{key:'additional_instructions',label:'additionalInstructions'}]" :key="field.key"><template v-if="detail.payment_instructions[field.key]"><dt>{{ t(`paymentUi.${field.label}`) }}</dt><dd>{{ detail.payment_instructions[field.key] }}</dd></template></div>
              </dl>
              <div v-if="registrationActions(detail).includes('sendPaymentInstructions')" class="org-payment-instruction-form">
                <label class="org-field"><span>{{ t('paymentUi.bankName') }}</span><input v-model="paymentInstructions.bank_name" maxlength="160"></label>
                <label class="org-field"><span>{{ t('paymentUi.accountHolder') }}</span><input v-model="paymentInstructions.account_holder" maxlength="160"></label>
                <label class="org-field"><span>{{ t('paymentUi.accountNumber') }}</span><input v-model="paymentInstructions.account_number" maxlength="80" inputmode="numeric"></label>
                <label class="org-field"><span>{{ t('paymentUi.iban') }}</span><input v-model="paymentInstructions.iban" maxlength="80" dir="ltr"></label>
                <label class="org-field"><span>{{ t('paymentUi.swiftCode') }}</span><input v-model="paymentInstructions.swift_code" maxlength="24" dir="ltr"></label>
                <label class="org-field"><span>{{ t('paymentUi.additionalInstructions') }}</span><textarea v-model="paymentInstructions.additional_instructions" rows="3" maxlength="3000"></textarea></label>
              </div>
            </template>
            <template v-else-if="selectedPaymentMethod === 'cash'">
              <div v-if="detail.payment_instructions" class="org-payment-instructions-list"><p v-if="detail.payment_instructions.cash_type"><strong>{{ t('paymentUi.cashType') }}:</strong> {{ t(detail.payment_instructions.cash_type === 'wallet_transfer' ? 'paymentUi.walletTransfer' : 'paymentUi.physicalCash') }}</p><p v-if="detail.payment_instructions.cash_instructions">{{ detail.payment_instructions.cash_instructions }}</p></div>
              <div v-if="registrationActions(detail).includes('sendPaymentInstructions')" class="org-payment-instruction-form">
                <label class="org-field"><span>{{ t('paymentUi.cashType') }}</span><select v-model="paymentInstructions.cash_type"><option value="physical_cash">{{ t('paymentUi.physicalCash') }}</option><option value="wallet_transfer">{{ t('paymentUi.walletTransfer') }}</option></select></label>
                <label class="org-field"><span>{{ t('paymentUi.cashInstructions') }}</span><textarea v-model="paymentInstructions.cash_instructions" rows="4" maxlength="3000"></textarea></label>
              </div>
              <div v-if="detail.cash_received_at" class="org-request-cash-received" role="status"><strong>{{ t('paymentUi.cashReceivedAt') }}</strong><span>{{ dateTime(detail.cash_received_at) }}</span></div>
              <div v-if="registrationActions(detail).includes('confirmCashReceived')">
                <button v-if="!cashReceiptConfirmOpen" class="org-button org-button--outline" type="button" :disabled="actionLoading" @click="cashReceiptConfirmOpen=true">{{ t('paymentUi.confirmCashReceipt') }}</button>
                <div v-else class="org-request-cash-confirm" role="group" :aria-label="t('paymentUi.confirmCashReceipt')"><p>{{ t('paymentUi.confirmCashReceiptPrompt') }}</p><button class="org-button org-button--outline" type="button" @click="cashReceiptConfirmOpen=false">{{ t('paymentUi.cancel') }}</button><button class="org-button org-button--gold" type="button" :disabled="actionLoading" @click="act('confirmCashReceived')">{{ t('paymentUi.confirmCashReceipt') }}</button></div>
              </div>
            </template>
            <div class="org-request-facts">
              <div><span>{{ t('registrationUi.organizerDetail.prepared') }}</span><strong>{{ dateTime(detail.payment_link_prepared_at) }}</strong></div>
              <div><span>{{ t('registrationUi.organizerDetail.sent') }}</span><strong>{{ dateTime(detail.payment_link_sent_at) }}</strong></div>
            </div>
          </section>
          <section v-if="proofAttempts.length" class="org-request-url-section org-payment-proof-history">
            <h3 class="org-review-section-heading"><span aria-hidden="true"><svg class="org-icon"><use href="#org-list" /></svg></span>{{ t('paymentUi.proofAttemptHistory') }}<small class="org-payment-proof-history__count">{{ proofAttempts.length }}</small></h3>
            <ol class="org-payment-proof-attempts">
              <li v-for="attempt in proofAttempts" :key="attempt.id || attempt.attempt_number" :class="{ 'is-rejected': attempt.rejected_at, 'is-open': proofViewerTarget === `attempt:${attempt.id}` }">
                <div class="org-payment-proof-attempt__header">
                  <div class="org-payment-proof-attempt__identity">
                    <span class="org-payment-proof-attempt__icon" aria-hidden="true"><svg class="org-icon"><use href="#org-document" /></svg></span>
                    <div class="org-payment-proof-attempt__title"><strong>{{ t('paymentUi.proofAttempt',{number:attempt.attempt_number}) }}</strong><small><svg class="org-icon" aria-hidden="true"><use href="#org-clock" /></svg>{{ dateTime(attempt.submitted_at) }}</small></div>
                  </div>
                  <div class="org-payment-proof-attempt__actions">
                    <span class="reg-status org-payment-proof-attempt__status" :data-tone="attempt.rejected_at ? 'rejected' : 'pending'">{{ attempt.rejected_at ? t('paymentUi.attemptRejected') : t('paymentUi.attemptUnderReview') }}</span>
                    <button v-if="attempt.id" class="org-button org-button--outline org-payment-proof-attempt__toggle" type="button" :disabled="proofLoading" @click="viewProofAttempt(attempt)"><svg class="org-icon" aria-hidden="true"><use href="#org-eye" /></svg>{{ proofLoading ? t('registrationUi.loadingProof') : proofViewerTarget === `attempt:${attempt.id}` ? t('registrationUi.hideProof') : t('paymentUi.viewAttempt') }}</button>
                  </div>
                </div>
                <div v-if="attempt.original_filename || attempt.mime_type || attempt.file_size != null" class="org-payment-proof-attempt__file">
                  <span v-if="attempt.original_filename"><svg class="org-icon" aria-hidden="true"><use href="#org-document" /></svg><bdi dir="auto">{{ attempt.original_filename }}</bdi></span>
                  <span v-if="attempt.mime_type"><svg class="org-icon" aria-hidden="true"><use href="#org-info" /></svg>{{ attempt.mime_type }}</span>
                  <span v-if="attempt.file_size != null"><svg class="org-icon" aria-hidden="true"><use href="#org-download" /></svg>{{ fileSize(attempt.file_size) }}</span>
                </div>
                <p v-if="attempt.rejection_reason" class="org-payment-proof-attempt__reason">{{ attempt.rejection_reason }}</p>
                <div v-if="proofViewerTarget === `attempt:${attempt.id}`" class="org-payment-proof-attempt__preview"><PaymentProofViewer :src="proofUrl" :alt="t('registrationUi.proof')" /></div>
              </li>
            </ol>
          </section>
          <section class="reg-history org-request-history"><h3 class="org-review-section-heading"><span aria-hidden="true"><svg class="org-icon"><use href="#org-clock" /></svg></span>{{ t('registrationUi.organizerDetail.history') }}</h3><ol v-if="detail.status_history?.length"><li v-for="(event, index) in detail.status_history" :key="event.id || `${event.to_status}-${index}`" :class="{ 'is-current': index === detail.status_history.length - 1 }"><span class="reg-history-dot"><svg v-if="index === detail.status_history.length - 1" aria-hidden="true"><use href="#org-check" /></svg></span><div><strong><span>{{ event.from_status ? statusLabel(event.from_status) : '—' }}</span> → {{ statusLabel(event.to_status) }}</strong><small>{{ t('registrationUi.organizerDetail.actor') }}: {{ event.actor || '—' }} · {{ dateTime(event.created_at) }}</small><p v-if="event.reason">{{ event.reason }}</p></div></li></ol><p v-else class="reg-muted">{{ t('registrationUi.organizerDetail.noHistory') }}</p></section>
          <label v-if="!leagueRosterLocked && (registrationActions(detail).includes('reject') || registrationActions(detail).includes('rejectPayment'))" class="org-field org-request-notes"><span>{{ t('registrationUi.reason') }}</span><textarea v-model="reason" rows="3" maxlength="1000" :placeholder="t('registrationUi.reasonHint')"></textarea></label>
          <p v-if="error || actionError" class="reg-dialog-error" role="alert">{{ error || actionError }}</p>
          <footer v-if="!leagueRosterLocked && registrationActions(detail).length">
            <button v-if="!leagueRosterLocked && registrationActions(detail).includes('sendPaymentInstructions')" class="org-button org-button--gold" :disabled="actionLoading" @click="act('sendPaymentInstructions')"><svg class="org-icon" aria-hidden="true"><use href="#org-mail-send" /></svg>{{ t('paymentUi.sendPaymentInstructions') }}</button>
            <button v-else-if="!leagueRosterLocked && registrationActions(detail).includes('issuePaymentLink')" class="org-button org-button--gold" :disabled="actionLoading" @click="act('issuePaymentLink')"><svg class="org-icon" aria-hidden="true"><use href="#org-mail-send" /></svg>{{ t('paymentUi.sendPaymentInstructions') }}</button>
            <button v-if="!leagueRosterLocked && registrationActions(detail).includes('approve')" class="org-button org-button--gold" :disabled="actionLoading" @click="act('approve')"><svg class="org-icon" aria-hidden="true"><use href="#org-user-check" /></svg>{{ t('registrationUi.approve') }}</button>
            <button v-if="!leagueRosterLocked && registrationActions(detail).includes('reject')" class="org-button org-button--outline org-request-reject" :disabled="actionLoading" @click="act('reject')"><svg class="org-icon" aria-hidden="true"><use href="#org-x-circle" /></svg>{{ t('registrationUi.reject') }}</button>
            <button v-if="!leagueRosterLocked && registrationActions(detail).includes('rejectPayment')" class="org-button org-button--outline org-request-reject" :disabled="actionLoading" @click="act('rejectPayment')"><svg class="org-icon" aria-hidden="true"><use href="#org-x-circle" /></svg>{{ t('registrationUi.rejectPayment') }}</button>
          </footer>
        </template>
        <p v-else-if="error" class="reg-dialog-error" role="alert">{{ error }}</p>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.org-payment-instructions { display: grid; gap: 12px; }
.org-payment-instructions-list { display: grid; gap: 8px; margin: 0; }
.org-payment-instructions-list > div { display: grid; grid-template-columns: minmax(100px, .7fr) minmax(0, 1.3fr); gap: 10px; }
.org-payment-instructions-list dt { color: var(--text-secondary); }
.org-payment-instructions-list dd { margin: 0; color: var(--text-primary); overflow-wrap: anywhere; }
.org-payment-instructions-list p { margin: 0; color: var(--text-secondary); white-space: pre-wrap; }
.org-payment-instruction-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.org-payment-instruction-form .org-field:last-child { grid-column: 1 / -1; }
.org-request-cash-received { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; padding: 10px 12px; border-radius: 9px; background: color-mix(in srgb, var(--color-success) 10%, var(--surface-1)); color: var(--text-primary); }
.org-request-cash-confirm { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px; border: 1px solid var(--border-subtle); border-radius: 10px; background: var(--surface-1); }
.org-request-cash-confirm p { flex-basis: 100%; margin: 0 0 4px; color: var(--text-secondary); }
.org-request-next-step { display: grid; grid-template-columns: 30px minmax(0, 1fr); align-items: start; gap: 10px; border-color: color-mix(in srgb, var(--accent-primary) 24%, var(--border-subtle)) !important; background: color-mix(in srgb, var(--accent-primary) 6%, var(--surface-1)) !important; }
.org-request-next-step > span { display: grid; width: 30px; height: 30px; place-items: center; border-radius: 9px; background: color-mix(in srgb, var(--accent-primary) 10%, var(--surface-1)); color: var(--accent-text); }
.org-request-next-step > span .org-icon { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.org-request-next-step h3 { margin: 0 0 4px; color: var(--text-primary); font-size: 12px; font-weight: 750; }
.org-request-next-step p { margin: 0; color: var(--text-secondary); font-size: 11px; line-height: 1.5; }
.org-payment-proof-history > .org-review-section-heading { margin-block-end: 14px; }
.org-payment-proof-history__count { display: grid; min-width: 25px; height: 25px; margin-inline-start: auto; padding-inline: 7px; place-items: center; border: 1px solid var(--border-subtle); border-radius: 999px; background: var(--surface-2); color: var(--text-secondary); font-size: 10px; font-variant-numeric: tabular-nums; }
.org-payment-proof-attempts { display: grid; gap: 11px; margin: 0; padding: 0; list-style: none; }
.org-payment-proof-attempts li { display: grid; min-width: 0; gap: 12px; padding: 14px; border: 1px solid var(--border-subtle); border-radius: 13px; background: color-mix(in srgb, var(--surface-1) 76%, var(--surface-2)); box-shadow: 0 5px 14px color-mix(in srgb, var(--text-primary) 4%, transparent); transition: border-color .16s ease, background-color .16s ease; }
.org-payment-proof-attempts li.is-open { border-color: color-mix(in srgb, var(--accent-primary) 38%, var(--border-subtle)); background: color-mix(in srgb, var(--accent-primary) 3%, var(--surface-1)); }
.org-payment-proof-attempt__header { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 12px; }
.org-payment-proof-attempt__identity { display: flex; min-width: 0; align-items: center; gap: 10px; }
.org-payment-proof-attempt__icon { display: grid; width: 36px; height: 36px; flex: 0 0 36px; place-items: center; border: 1px solid color-mix(in srgb, var(--accent-primary) 17%, var(--border-subtle)); border-radius: 11px; background: color-mix(in srgb, var(--accent-primary) 7%, var(--surface-1)); color: var(--accent-text); }
.org-payment-proof-attempt__icon .org-icon { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.org-payment-proof-attempt__title { display: grid; min-width: 0; gap: 4px; }
.org-payment-proof-attempt__title strong { color: var(--text-primary); font-size: 12px; font-weight: 760; }
.org-payment-proof-attempt__title small { display: inline-flex; align-items: center; gap: 6px; color: var(--text-secondary); font-size: 10px; line-height: 1.4; }
.org-payment-proof-attempt__title small .org-icon { width: 13px; height: 13px; flex: 0 0 13px; fill: none; stroke: var(--accent-text); stroke-width: 1.8; }
.org-payment-proof-attempt__actions { display: flex; flex: 0 0 auto; align-items: center; gap: 8px; }
.org-payment-proof-attempt__status { max-width: 100%; padding: 6px 9px; font-size: 10px; font-weight: 700; }
.org-payment-proof-attempt__toggle { display: inline-flex; min-height: 35px; align-items: center; justify-content: center; gap: 7px; border-radius: 9px; padding: 7px 10px; font-size: 10px; font-weight: 700; white-space: nowrap; }
.org-payment-proof-attempt__toggle .org-icon { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.org-payment-proof-attempt__file { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: 7px 12px; padding-block-start: 10px; border-block-start: 1px solid color-mix(in srgb, var(--border-subtle) 74%, transparent); }
.org-payment-proof-attempt__file > span { display: inline-flex; min-width: 0; align-items: center; gap: 6px; color: var(--text-secondary); font-size: 10px; overflow-wrap: anywhere; }
.org-payment-proof-attempt__file .org-icon { width: 13px; height: 13px; flex: 0 0 13px; fill: none; stroke: var(--accent-text); stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
.org-payment-proof-attempt__reason { margin: 0; padding: 9px 10px; border: 1px solid color-mix(in srgb, var(--danger, #b64a4a) 18%, var(--border-subtle)); border-radius: 9px; background: color-mix(in srgb, var(--danger, #b64a4a) 6%, var(--surface-1)); color: var(--text-secondary); font-size: 11px; line-height: 1.5; }
.org-payment-proof-attempt__preview { min-width: 0; padding: 6px; border: 1px solid var(--border-subtle); border-radius: 13px; background: var(--surface-2); }
.org-payment-proof-attempt__preview :deep(.payment-proof-preview) { width: 100%; max-width: 100%; aspect-ratio: 16 / 9; margin: 0; border: 1px solid var(--border-subtle); border-radius: 9px; background: var(--surface-1); }
.org-payment-proof-attempt__preview :deep(.payment-proof-preview .reg-proof-image) { width: 100%; max-width: 100%; height: 100%; max-height: 320px; margin: 0; border-radius: 8px; object-fit: contain; }
.org-payment-proof-attempts li :deep(.payment-proof-preview__hint) { inset-inline-end: 9px; inset-block-end: 9px; width: 32px; height: 32px; }
@media (max-width: 480px) {
  .org-payment-proof-attempts li { padding: 11px; }
  .org-payment-proof-attempt__header { align-items: flex-start; }
  .org-payment-proof-attempt__actions { flex-direction: column; align-items: flex-end; }
}
@media (prefers-reduced-motion: reduce) { .org-payment-proof-attempts li { transition: none; } }
@media (max-width: 540px) { .org-payment-instruction-form { grid-template-columns: 1fr; } }
</style>
