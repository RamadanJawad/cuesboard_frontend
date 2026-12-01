<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import PlayerAccountNav from '../components/players/PlayerAccountNav.vue';
import PlayerHistorySidebar from '../components/players/PlayerHistorySidebar.vue';
import EmptyState from '../components/common/EmptyState.vue';
import PaymentProofViewer from '../components/registrations/PaymentProofViewer.vue';
import { registrationStatuses } from '../constants/registrationStatuses.js';
import '../assets/styles/registrations.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, locale } = useI18n();
const search = ref('');
const page = computed(() => store.state.registrations.my);
const dashboard = computed(() => store.getters['players/dashboard']);
const currentUser = computed(() => store.getters['auth/currentUser']);
const accountPlayer = computed(() => dashboard.value?.player || {
  name: currentUser.value?.name || t('common.labels.player'),
  image: null,
});
const rows = computed(() => page.value.items);
const pageNo = computed(() => page.value.pagination?.currentPage || 1);
const totalPages = computed(() => page.value.pagination?.totalPages || 1);
const detail = computed(() => store.getters['registrations/detail']);
const detailLoading = computed(() => store.getters['registrations/detailLoading']);
const detailError = computed(() => store.getters['registrations/detailError']);
const proofLoading = ref(false);
const proofError = ref('');
const proofUrl = ref('');
const proofViewerTarget = ref('');
const file = ref(null);
const fileError = ref('');
const submitting = computed(() => store.state.registrations.actionLoadingId != null);
const uploadError = computed(() => store.state.registrations.actionError);
const changingPaymentMethod = ref(false);
const paymentMethodCandidate = ref('');
const paymentMethodError = ref('');
const paymentMethodNotice = ref('');
const copyNotice = ref('');
const paymentMethodIcons = {
  online_payment_link: 'org-link',
  cash: 'org-coin',
  bank_transfer: 'org-building',
};
const acceptedPaymentMethods = computed(() => detail.value?.competition_id == null
  ? []
  : store.getters['registrations/competitionPaymentMethods'](detail.value.competition_id));
const selectedPaymentMethod = computed(() => detail.value?.payment_method || (Number(detail.value?.entry_fee_amount) > 0 ? 'online_payment_link' : null));
const canChangePaymentMethod = computed(() => detail.value?.available_actions?.change_payment_method === true
  && acceptedPaymentMethods.value.some((method) => method !== selectedPaymentMethod.value));
const canUploadProof = computed(() => detail.value?.available_actions && typeof detail.value.available_actions.upload_payment_proof === 'boolean'
  ? detail.value.available_actions.upload_payment_proof
  : detail.value?.status === 'payment_link_sent');
const proofAttempts = computed(() => Array.isArray(detail.value?.payment_proof_attempts) ? detail.value.payment_proof_attempts : []);
const instructionsReady = computed(() => Boolean(detail.value?.payment_instructions_sent_at || detail.value?.payment_link_prepared_at || detail.value?.payment_instructions));
const selectedId = computed(() => route.params.registrationId);
const isDetails = computed(() => Boolean(selectedId.value));
const localeTag = computed(() => locale.value === 'ar' ? 'ar-OM' : 'en-OM');

function statusLabel(status) { return t(`registrationUi.status.${status}`); }
function statusTone(status) { return registrationStatuses[status]?.tone || 'pending'; }
function date(value) { return value ? new Intl.DateTimeFormat(localeTag.value, { dateStyle: 'medium' }).format(new Date(value)) : '—'; }
function fileSize(value) { return value == null ? '—' : `${new Intl.NumberFormat(localeTag.value).format(value)} ${t('registrationUi.organizerDetail.bytes')}`; }
function money(amount, currency) {
  const value = Number(amount) || 0;
  return currency ? new Intl.NumberFormat(localeTag.value, { style: 'currency', currency }).format(value) : t('registrationUi.free');
}
function linkTo(row) { return { name: 'player-registration-details', params: { registrationId: row.id } }; }
function closeDetails() { router.push({ name: 'player-registrations', query: route.query }); }
async function loadList(nextPage = 1) {
  await store.dispatch('registrations/fetchPage', { scope: 'my', filters: { page: nextPage, per_page: 12, status: route.query.status || undefined } }).catch(() => {});
}
async function loadDetail() {
  releaseProof();
  file.value = null;
  fileError.value = '';
  proofError.value = '';
  if (!selectedId.value) { store.dispatch('registrations/clearDetail'); return; }
  await store.dispatch('registrations/fetchDetails', { id: selectedId.value, owner: 'player' }).catch(() => {});
  if (detail.value?.competition_id != null && ['tournament', 'league'].includes(detail.value.competition?.type)) {
    await store.dispatch('registrations/fetchCompetitionPaymentMethods', { id: detail.value.competition_id, type: detail.value.competition.type }).catch(() => {});
  }
}
function releaseProof() {
  if (proofUrl.value) URL.revokeObjectURL(proofUrl.value);
  proofUrl.value = '';
  proofViewerTarget.value = '';
}
async function showProof() {
  if (!detail.value || proofLoading.value) return;
  if (proofViewerTarget.value === 'current') { releaseProof(); return; }
  proofLoading.value = true;
  proofError.value = '';
  try {
    proofUrl.value = URL.createObjectURL(await store.dispatch('registrations/loadPaymentProof', detail.value.id));
    proofViewerTarget.value = 'current';
  }
  catch (error) { proofError.value = error?.message || t('registrationUi.proofLoadError'); }
  finally { proofLoading.value = false; }
}
function selectFile(event) {
  fileError.value = '';
  const next = event.target.files?.[0];
  if (!next) { file.value = null; return; }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) fileError.value = t('registrationUi.proofHint');
  else if (next.size > 10 * 1024 * 1024) fileError.value = t('registrationUi.fileLimit');
  else file.value = next;
  if (fileError.value) { file.value = null; event.target.value = ''; }
}
async function uploadProof() {
  if (!file.value || !detail.value || submitting.value || !canUploadProof.value) return;
  try {
    const updated = await store.dispatch('registrations/uploadPaymentProof', { registrationId: detail.value.id, file: file.value });
    store.commit('registrations/SET_DETAIL', { requestId: store.state.registrations.detailRequestId, registration: updated });
    file.value = null;
  } catch { /* API validation details are shown from actionError. */ }
}
function togglePaymentMethodChange() {
  if (changingPaymentMethod.value) {
    changingPaymentMethod.value = false;
    return;
  }
  paymentMethodCandidate.value = selectedPaymentMethod.value || '';
  paymentMethodError.value = '';
  paymentMethodNotice.value = '';
  changingPaymentMethod.value = true;
}
async function savePaymentMethod() {
  if (!detail.value || !paymentMethodCandidate.value || paymentMethodCandidate.value === selectedPaymentMethod.value || submitting.value) return;
  paymentMethodError.value = '';
  try {
    await store.dispatch('registrations/changePaymentMethod', { registrationId: detail.value.id, paymentMethod: paymentMethodCandidate.value });
    await store.dispatch('registrations/fetchDetails', { id: detail.value.id, owner: 'player' });
    changingPaymentMethod.value = false;
    paymentMethodNotice.value = t('paymentUi.methodUpdated');
  } catch (error) { paymentMethodError.value = error?.payload?.message || error?.message || t('paymentUi.methodError'); }
}
async function copyPaymentValue(value) {
  try {
    await navigator.clipboard.writeText(String(value));
    copyNotice.value = t('paymentUi.copyDone');
  } catch { copyNotice.value = t('paymentUi.copyError'); }
  setTimeout(() => { copyNotice.value = ''; }, 2200);
}
async function viewProofAttempt(attempt) {
  if (!detail.value || !attempt?.id || proofLoading.value) return;
  const target = `attempt:${attempt.id}`;
  if (proofViewerTarget.value === target) { releaseProof(); return; }
  releaseProof();
  proofLoading.value = true;
  proofError.value = '';
  try {
    const blob = await store.dispatch('registrations/loadPaymentProofAttempt', { registrationId: detail.value.id, attemptId: attempt.id });
    proofUrl.value = URL.createObjectURL(blob);
    proofViewerTarget.value = target;
  } catch (error) { proofError.value = error?.message || t('registrationUi.proofLoadError'); }
  finally { proofLoading.value = false; }
}
async function startNewAttempt() {
  const target = detail.value?.competition;
  if (!target?.id) return;
  await router.push(target.type === 'league'
    ? { name: 'league-join', params: { leagueId: target.id } }
    : { name: 'tournament-join', params: { id: target.id } });
}
onMounted(() => { loadList(); });
onMounted(() => { if (!dashboard.value) store.dispatch('players/fetchDashboard'); });
watch(() => selectedId.value, loadDetail, { immediate: true });
watch(() => route.query.status, () => loadList(1));
watch(isDetails, (value) => { if (!value) loadList(1); });
</script>

<template>
  <div class="registration-page app-page">
    <CueArenaHeader v-model="search" prefix="ca" active-page="" container-class="app-container" />
    <PlayerAccountNav :player="accountPlayer" active="registrations" />
    <main class="reg-main ca-content-atmosphere">
      <div class="reg-shell app-container">
      <header class="reg-page-heading">
        <div><h1>{{ t('registrationUi.title') }}</h1><p>{{ t('registrationUi.subtitle') }}</p></div>
      </header>

      <div class="reg-player-layout">
        <div class="reg-player-content">
        <section class="reg-player-panel" :aria-label="t('registrationUi.title')">
          <header class="reg-player-panel__heading">
            <h2><svg aria-hidden="true"><use href="#org-document" /></svg>{{ t('registrationUi.title') }}</h2>
            <span class="reg-result-count">{{ page.pagination?.total ?? rows.length }} {{ t('registrationUi.results') }}</span>
          </header>
          <section class="reg-filterbar">
            <label><span>{{ t('registrationUi.statusLabel') }}</span><select :value="route.query.status || ''" @change="router.push({ name: 'player-registrations', query: $event.target.value ? { status: $event.target.value } : {} })"><option value="">{{ t('registrationUi.allStatuses') }}</option><option v-for="status in Object.keys(registrationStatuses)" :key="status" :value="status">{{ statusLabel(status) }}</option></select></label>
          </section>
        <div v-if="page.loading && !rows.length" class="reg-state"><span class="reg-spinner"></span><p>{{ t('registrationUi.loading') }}</p></div>
        <div v-else-if="page.error && !rows.length" class="reg-state reg-state--error"><p>{{ page.error }}</p><button class="reg-button" @click="loadList(pageNo)">{{ t('registrationUi.retry') }}</button></div>
        <div v-else-if="!rows.length" class="reg-player-panel__empty"><EmptyState icon="org-document" density="section" :title="t('registrationUi.emptyTitle')" :description="t('registrationUi.emptyBody')" /></div>
        <div v-else class="reg-table-wrap reg-player-list" :aria-busy="page.loading" tabindex="0" :aria-label="t('registrationUi.title')">
          <table class="reg-table reg-player-table">
            <colgroup><col class="reg-player-table__competition"><col class="reg-player-table__type"><col class="reg-player-table__fee"><col class="reg-player-table__date"><col class="reg-player-table__status"><col class="reg-player-table__action"></colgroup>
            <thead><tr><th>{{ t('registrationUi.competition') }}</th><th>{{ t('registrationUi.type') }}</th><th>{{ t('registrationUi.entryFee') }}</th><th>{{ t('registrationUi.registered') }}</th><th>{{ t('registrationUi.statusLabel') }}</th><th>{{ t('registrationUi.action') }}</th></tr></thead>
            <tbody>
              <tr v-for="row in rows" :key="row.id">
                <td :data-label="t('registrationUi.competition')"><small class="reg-mobile-field-label">{{ t('registrationUi.competition') }}</small><span class="reg-player-event"><img :src="row.competition?.cover || '/images/player-cover-placeholder.svg'" alt=""><strong><bdi dir="auto">{{ row.competition?.name || '—' }}</bdi></strong></span></td>
                <td :data-label="t('registrationUi.type')"><small class="reg-mobile-field-label">{{ t('registrationUi.type') }}</small><span class="reg-player-type">{{ t(`registrationUi.types.${row.competition?.type}`) }}</span></td>
                <td :data-label="t('registrationUi.entryFee')"><small class="reg-mobile-field-label">{{ t('registrationUi.entryFee') }}</small><span class="reg-player-fee">{{ money(row.entry_fee_amount, row.currency) }}</span></td>
                <td :data-label="t('registrationUi.registered')"><small class="reg-mobile-field-label">{{ t('registrationUi.registered') }}</small><span class="reg-player-date">{{ date(row.created_at) }}</span></td>
                <td :data-label="t('registrationUi.statusLabel')"><small class="reg-mobile-field-label">{{ t('registrationUi.statusLabel') }}</small><span class="reg-status reg-player-status" :data-tone="statusTone(row.status)">{{ statusLabel(row.status) }}</span></td>
                <td :data-label="t('registrationUi.action')"><small class="reg-mobile-field-label">{{ t('registrationUi.action') }}</small><RouterLink class="reg-button reg-button--quiet reg-player-action" :to="linkTo(row)">{{ t('registrationUi.details') }}<svg class="reg-player-action__icon" aria-hidden="true"><use href="#i-arrow" /></svg></RouterLink></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="!page.loading && rows.length" class="reg-player-mobile-list">
          <article v-for="row in rows" :key="`mobile-${row.id}`" class="reg-player-mobile-card">
            <div class="reg-player-mobile-card__competition"><img :src="row.competition?.cover || '/images/player-cover-placeholder.svg'" alt=""><span><small>{{ t(`registrationUi.types.${row.competition?.type}`) }}</small><strong><bdi dir="auto">{{ row.competition?.name || '—' }}</bdi></strong></span><span class="reg-status reg-player-status" :data-tone="statusTone(row.status)">{{ statusLabel(row.status) }}</span></div>
            <dl class="reg-player-mobile-card__facts">
              <div><dt>{{ t('registrationUi.entryFee') }}</dt><dd>{{ money(row.entry_fee_amount, row.currency) }}</dd></div>
              <div><dt>{{ t('registrationUi.registered') }}</dt><dd>{{ date(row.created_at) }}</dd></div>
            </dl>
            <RouterLink class="reg-button reg-button--quiet reg-player-action" :to="linkTo(row)">{{ t('registrationUi.details') }}<svg class="reg-player-action__icon" aria-hidden="true"><use href="#i-arrow" /></svg></RouterLink>
          </article>
        </div>
        <nav v-if="totalPages > 1" class="reg-pagination" :aria-label="t('registrationUi.pagination')"><button class="reg-button reg-button--quiet" :disabled="pageNo <= 1 || page.loading" @click="loadList(pageNo - 1)">{{ t('registrationUi.previous') }}</button><span>{{ t('registrationUi.page', { page: pageNo, pages: totalPages }) }}</span><button class="reg-button reg-button--quiet" :disabled="pageNo >= totalPages || page.loading" @click="loadList(pageNo + 1)">{{ t('registrationUi.next') }}</button></nav>
        </section>
        </div>
        <PlayerHistorySidebar :player-id="accountPlayer.id" section="registrations" />
      </div>

      <Teleport to="body">
      <div v-if="isDetails" class="reg-player-drawer-layer">
        <button class="reg-player-drawer-backdrop" type="button" :aria-label="t('common.actions.close')" @click="closeDetails"></button>
        <aside class="reg-player-drawer" role="dialog" aria-modal="true" :aria-label="t('registrationUi.review')">
          <header class="reg-player-drawer__header">
            <div><span class="reg-player-drawer__icon"><svg aria-hidden="true"><use href="#org-user-check" /></svg></span><div><h2>{{ t('registrationUi.review') }}</h2><p>{{ detail?.competition?.name || t('registrationUi.detailTitle') }}</p></div></div>
            <button class="reg-player-drawer__close" type="button" :aria-label="t('common.actions.close')" @click="closeDetails"><svg aria-hidden="true"><use href="#org-x-circle" /></svg></button>
          </header>
          <section v-if="detailLoading" class="reg-state"><span class="reg-spinner"></span><p>{{ t('registrationUi.loading') }}</p></section>
          <section v-else-if="detailError" class="reg-state reg-state--error"><h2>{{ t('registrationUi.errorTitle') }}</h2><p>{{ detailError }}</p><button class="reg-button" @click="loadDetail">{{ t('registrationUi.retry') }}</button></section>
          <article v-else-if="detail" class="reg-detail">
        <div class="reg-detail-main">
          <section class="reg-detail-panel reg-detail-overview">
            <header class="reg-detail-hero">
              <div class="reg-detail-event">
                <img :src="detail.competition?.cover || '/images/player-cover-placeholder.svg'" :alt="detail.competition?.name || ''">
                <div><span class="reg-type">{{ t(`registrationUi.types.${detail.competition?.type}`) }}</span><h2>{{ detail.competition?.name }}</h2><p>{{ t('registrationUi.registered') }} {{ date(detail.created_at) }}</p></div>
              </div>
              <span class="reg-status" :data-tone="statusTone(detail.status)">{{ statusLabel(detail.status) }}</span>
            </header>
            <p class="reg-status-help" :data-tone="statusTone(detail.status)"><svg aria-hidden="true"><use :href="detail.status === 'approved' ? '#org-check-circle' : '#org-clock'" /></svg>{{ detail.status === 'payment_link_sent' && selectedPaymentMethod ? t('paymentUi.instructionsReadyHelp') : t(`registrationUi.statusHelp.${detail.status}`) }}</p>
            <section class="reg-entry-details">
              <h3><svg aria-hidden="true"><use href="#org-document" /></svg>{{ t('registrationUi.entryDetails') }}</h3>
              <div class="reg-detail-grid">
                <section><span class="reg-detail-icon"><svg aria-hidden="true"><use href="#org-trophy" /></svg></span><div><h4>{{ t('registrationUi.entryFee') }}</h4><p>{{ money(detail.entry_fee_amount, detail.currency) }}</p></div></section>
                <section v-if="selectedPaymentMethod"><span class="reg-detail-icon"><svg aria-hidden="true"><use href="#org-document" /></svg></span><div><h4>{{ t('paymentUi.selectedMethod') }}</h4><p>{{ t(`paymentUi.methods.${selectedPaymentMethod}`) }}</p></div></section>
                <section><span class="reg-detail-icon"><svg aria-hidden="true"><use href="#org-edit" /></svg></span><div><h4>{{ t('registrationUi.notes') }}</h4><p>{{ detail.notes || t('registrationUi.noNotes') }}</p></div></section>
                <section v-if="detail.rejection_reason" class="reg-detail-grid__reason"><span class="reg-detail-icon"><svg aria-hidden="true"><use href="#org-document" /></svg></span><div><h4>{{ t('registrationUi.reason') }}</h4><p>{{ detail.rejection_reason }}</p></div></section>
                <section v-if="detail.payment_rejection_reason" class="reg-detail-grid__reason"><span class="reg-detail-icon"><svg aria-hidden="true"><use href="#org-document" /></svg></span><div><h4>{{ t('registrationUi.rejectPayment') }}</h4><p>{{ detail.payment_rejection_reason }}</p><small>{{ t('paymentUi.proofRetryHelp') }}</small></div></section>
              </div>
            </section>
            <section v-if="Number(detail.entry_fee_amount) > 0 && !instructionsReady && detail.status === 'pending'" class="reg-proof-box" role="status"><div><h3>{{ t('paymentUi.awaitingInstructions') }}</h3><p>{{ t('paymentUi.awaitingInstructionsHelp') }}</p></div></section>
            <section v-if="instructionsReady && selectedPaymentMethod" class="reg-payment-link reg-payment-instructions">
              <span class="reg-detail-icon"><svg aria-hidden="true"><use href="#org-link" /></svg></span>
              <div class="reg-payment-instructions__content"><span class="reg-eyebrow">{{ t('paymentUi.paymentInstructions') }}</span><small v-if="detail.payment_instructions_sent_at">{{ t('paymentUi.instructionsIssued') }} · {{ date(detail.payment_instructions_sent_at) }}</small>
                <template v-if="selectedPaymentMethod === 'online_payment_link'">
                  <p>{{ detail.payment_instructions?.payment_link || detail.payment_link || '' }}</p>
                  <a v-if="detail.payment_instructions?.payment_link || detail.payment_link" class="reg-button" :href="detail.payment_instructions?.payment_link || detail.payment_link" target="_blank" rel="noopener noreferrer">{{ t('paymentUi.openPaymentLink') }} <span aria-hidden="true">↗</span></a>
                </template>
                <template v-else-if="selectedPaymentMethod === 'bank_transfer'">
                  <template v-for="field in [{key:'bank_name',label:'bankName'},{key:'account_holder',label:'accountHolder'},{key:'account_number',label:'accountNumber'},{key:'iban',label:'iban'},{key:'swift_code',label:'swiftCode'}]" :key="field.key"><div v-if="detail.payment_instructions?.[field.key]" class="reg-payment-instruction-row"><span>{{ t(`paymentUi.${field.label}`) }}</span><bdi dir="ltr">{{ detail.payment_instructions[field.key] }}</bdi><button type="button" class="reg-button reg-button--quiet" @click="copyPaymentValue(detail.payment_instructions[field.key])">{{ t('paymentUi.copy') }}</button></div></template>
                  <p v-if="detail.payment_instructions?.additional_instructions">{{ detail.payment_instructions.additional_instructions }}</p>
                </template>
                <template v-else-if="selectedPaymentMethod === 'cash'"><p v-if="detail.payment_instructions?.cash_type">{{ t(detail.payment_instructions.cash_type === 'wallet_transfer' ? 'paymentUi.walletTransfer' : 'paymentUi.physicalCash') }}</p><p>{{ detail.payment_instructions?.cash_instructions || '' }}</p></template>
              </div>
            </section>
            <p v-if="copyNotice" class="reg-muted" role="status">{{ copyNotice }}</p>
            <button v-if="canChangePaymentMethod" class="reg-button reg-button--quiet reg-change-payment-method" type="button" :aria-expanded="changingPaymentMethod" aria-controls="reg-payment-method-change" @click="togglePaymentMethodChange"><span class="reg-change-payment-method__icon" aria-hidden="true"><svg><use href="#org-card" /></svg></span><span>{{ t('paymentUi.changePaymentMethod') }}</span><svg class="reg-change-payment-method__chevron" :class="{ 'is-open': changingPaymentMethod }" aria-hidden="true"><use href="#org-chevron-down" /></svg></button>
            <p v-if="paymentMethodNotice" class="reg-muted" role="status">{{ paymentMethodNotice }}</p>
            <section v-if="changingPaymentMethod" id="reg-payment-method-change" class="reg-proof-box reg-payment-method-panel" role="group" :aria-label="t('paymentUi.changePaymentMethod')">
              <header class="reg-payment-method-panel__heading">
                <span class="reg-payment-method-panel__heading-icon" aria-hidden="true"><svg><use href="#org-card" /></svg></span>
                <div><h3>{{ t('paymentUi.chooseNewMethod') }}</h3></div>
              </header>
              <p class="reg-payment-method-panel__notice"><svg aria-hidden="true"><use href="#org-info" /></svg><span>{{ t('paymentUi.changePaymentMethodWarning') }}</span></p>
              <div class="reg-payment-method-choices">
                <label v-for="method in acceptedPaymentMethods" :key="method" class="reg-payment-method-choice" :class="{ 'is-selected': paymentMethodCandidate === method }">
                  <input v-model="paymentMethodCandidate" type="radio" name="change_payment_method" :value="method">
                  <span class="reg-payment-method-choice__icon" aria-hidden="true"><svg><use :href="`#${paymentMethodIcons[method] || 'org-card'}`" /></svg></span>
                  <span class="reg-payment-method-choice__copy"><strong>{{ t(`paymentUi.methods.${method}`) }}</strong><small>{{ t(`paymentUi.descriptions.${method}`) }}</small></span>
                  <span class="reg-payment-method-choice__check" aria-hidden="true"><svg><use href="#org-check" /></svg></span>
                </label>
              </div>
              <p v-if="paymentMethodError" class="reg-inline-error" role="alert">{{ paymentMethodError }}</p>
              <div class="reg-payment-method-actions">
                <button class="reg-button reg-button--quiet" type="button" @click="changingPaymentMethod=false"><svg aria-hidden="true"><use href="#org-x-circle" /></svg>{{ t('paymentUi.cancel') }}</button>
                <button class="reg-button" type="button" :disabled="!paymentMethodCandidate || paymentMethodCandidate === selectedPaymentMethod || submitting" @click="savePaymentMethod"><svg aria-hidden="true"><use href="#org-check" /></svg>{{ t('paymentUi.saveMethod') }}</button>
              </div>
            </section>
            <section v-if="canUploadProof" class="reg-proof-box"><div><h3>{{ t('registrationUi.uploadProof') }}</h3><p>{{ t('registrationUi.proofHint') }}</p></div><label class="reg-file"><input type="file" accept="image/jpeg,image/png,image/webp" @change="selectFile"><span>{{ file?.name || t('registrationUi.chooseProof') }}</span></label><p v-if="fileError" class="reg-inline-error">{{ fileError }}</p><p v-if="uploadError" class="reg-inline-error">{{ uploadError }}</p><button class="reg-button" :disabled="!file || submitting" @click="uploadProof">{{ submitting ? t('registrationUi.uploading') : t('registrationUi.submitProof') }}</button></section>
            <section v-if="detail.payment_proof || detail.has_payment_proof" class="reg-proof-box"><span class="reg-detail-icon"><svg aria-hidden="true"><use href="#org-document" /></svg></span><div><h3>{{ t('registrationUi.proof') }}</h3><p>{{ detail.payment_proof?.original_filename || t('registrationUi.proofUploaded') }}</p></div><button class="reg-button reg-button--quiet" :disabled="proofLoading" @click="showProof">{{ proofLoading ? t('registrationUi.loadingProof') : proofViewerTarget === 'current' ? t('registrationUi.hideProof') : t('registrationUi.viewProof') }}</button><p v-if="proofError" class="reg-inline-error">{{ proofError }}</p><PaymentProofViewer v-if="proofUrl && proofViewerTarget === 'current'" :src="proofUrl" :alt="t('registrationUi.proof')" /></section>
            <section v-if="proofAttempts.length" class="reg-proof-box reg-proof-attempts-panel">
              <header class="reg-proof-attempts-panel__header">
                <span class="reg-detail-icon" aria-hidden="true"><svg><use href="#org-document" /></svg></span>
                <h3>{{ t('paymentUi.proofAttemptHistory') }}</h3>
              </header>
              <ol class="reg-payment-proof-attempts">
                <li v-for="attempt in proofAttempts" :key="attempt.id || attempt.attempt_number">
                  <div>
                    <strong>{{ t('paymentUi.proofAttempt',{number:attempt.attempt_number}) }}</strong>
                    <small>{{ t('paymentUi.submittedAt') }} · {{ date(attempt.submitted_at) }}</small>
                    <small v-if="attempt.original_filename || attempt.mime_type || attempt.file_size">
                      {{ attempt.original_filename || '—' }}<span v-if="attempt.mime_type"> · {{ attempt.mime_type }}</span><span v-if="attempt.file_size != null"> · {{ fileSize(attempt.file_size) }}</span>
                    </small>
                    <p v-if="attempt.rejection_reason">{{ attempt.rejection_reason }}</p>
                    <span class="reg-status" :data-tone="attempt.rejected_at ? 'rejected' : 'pending'">{{ attempt.rejected_at ? t('paymentUi.attemptRejected') : t('paymentUi.attemptUnderReview') }}</span>
                  </div>
                  <button v-if="attempt.id" class="reg-button reg-button--quiet" type="button" :disabled="proofLoading" @click="viewProofAttempt(attempt)">{{ proofLoading ? t('registrationUi.loadingProof') : proofViewerTarget === `attempt:${attempt.id}` ? t('registrationUi.hideProof') : t('paymentUi.viewAttempt') }}</button>
                </li>
              </ol>
              <p v-if="proofError" class="reg-inline-error">{{ proofError }}</p>
              <PaymentProofViewer v-if="proofViewerTarget.startsWith('attempt:')" :src="proofUrl" :alt="t('registrationUi.proof')" />
            </section>
            <button v-if="['rejected', 'payment_rejected'].includes(detail.status)" class="reg-button reg-button--quiet reg-new-attempt" @click="startNewAttempt">{{ t('registrationUi.newAttempt') }}</button>
          </section>
        </div>
        <aside class="reg-detail-panel reg-history">
          <h3><span class="reg-history-heading-icon"><svg aria-hidden="true"><use href="#org-clock" /></svg></span>{{ t('registrationUi.history') }}</h3>
          <ol v-if="detail.status_history?.length"><li v-for="(event, index) in detail.status_history" :key="event.id || `${event.to_status}-${index}`" :class="{ 'is-current': index === detail.status_history.length - 1 }"><span class="reg-history-dot"><svg v-if="index === detail.status_history.length - 1" aria-hidden="true"><use href="#org-check" /></svg></span><div><strong>{{ statusLabel(event.to_status) }}</strong><small>{{ date(event.created_at) }}</small><p v-if="event.reason">{{ event.reason }}</p></div></li></ol>
          <p v-else class="reg-muted">{{ t('registrationUi.noHistory') }}</p>
        </aside>
          </article>
        </aside>
      </div>
      </Teleport>
      </div>
    </main>
    <CueArenaFooter /><CueArenaMobileNav />
  </div>
</template>

<style scoped>
.reg-payment-instructions__content { display: grid; width: 100%; gap: 10px; min-width: 0; }
.reg-payment-instructions__content > p { margin: 0; color: var(--text-secondary); white-space: pre-wrap; overflow-wrap: anywhere; }
.reg-payment-instructions__content > small { color: var(--text-muted); }
.reg-payment-instruction-row { display: grid; grid-template-columns: minmax(90px, .7fr) minmax(0, 1.3fr) auto; align-items: center; gap: 9px; padding-block: 8px; border-bottom: 1px solid var(--border-subtle); }
.reg-payment-instruction-row > span { color: var(--text-secondary); font-size: .8rem; }
.reg-payment-instruction-row > bdi { color: var(--text-primary); overflow-wrap: anywhere; }
.reg-payment-instruction-row .reg-button { padding: 6px 9px; }
.reg-payment-method-panel { display: grid; align-items: stretch; justify-content: stretch; gap: .8rem; margin-top: .65rem; padding: .9rem; }
.reg-payment-method-panel__heading { display: flex; align-items: center; gap: .7rem; min-width: 0; }
.reg-payment-method-panel__heading-icon, .reg-payment-method-choice__icon { display: grid; flex: 0 0 38px; width: 38px; height: 38px; place-items: center; border: 1px solid color-mix(in srgb, var(--color-accent) 18%, var(--border-subtle)); border-radius: 11px; background: color-mix(in srgb, var(--color-accent) 7%, var(--surface-1)); color: var(--color-accent); }
.reg-payment-method-panel__heading-icon svg, .reg-payment-method-choice__icon svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
.reg-payment-method-panel__heading h3 { margin: 0; color: var(--text-primary); font-size: .88rem; }
.reg-payment-method-panel__notice { display: flex; align-items: flex-start; gap: .5rem; margin: 0; padding: .65rem .7rem; border: 1px solid color-mix(in srgb, var(--color-accent) 16%, var(--border-subtle)); border-radius: 10px; background: color-mix(in srgb, var(--color-accent) 5%, var(--surface-1)); color: var(--text-secondary); font-size: .74rem; line-height: 1.45; }
.reg-payment-method-panel__notice svg { flex: 0 0 16px; width: 16px; height: 16px; margin-top: 1px; fill: none; stroke: var(--color-accent); stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
.reg-payment-method-choices { display: grid; gap: .55rem; }
.reg-payment-method-choice { position: relative; display: flex; align-items: center; gap: .7rem; min-width: 0; margin: 0; padding: .7rem; border: 1px solid var(--border-subtle); border-radius: 12px; background: var(--surface-1); color: var(--text-primary); cursor: pointer; transition: border-color .16s ease, background-color .16s ease, box-shadow .16s ease; }
.reg-payment-method-choice:hover { border-color: color-mix(in srgb, var(--color-accent) 42%, var(--border-subtle)); background: color-mix(in srgb, var(--color-accent) 3%, var(--surface-1)); }
.reg-payment-method-choice.is-selected { border-color: color-mix(in srgb, var(--color-accent) 60%, var(--border-subtle)); background: color-mix(in srgb, var(--color-accent) 6%, var(--surface-1)); box-shadow: 0 0 0 1px color-mix(in srgb, var(--color-accent) 13%, transparent); }
.reg-payment-method-choice input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; clip-path: inset(50%); }
.reg-payment-method-choice:focus-within { outline: 2px solid color-mix(in srgb, var(--color-accent) 52%, transparent); outline-offset: 2px; }
.reg-payment-method-choice__copy { display: grid; flex: 1; gap: .18rem; min-width: 0; }
.reg-payment-method-choice__copy strong { font-size: .78rem; }
.reg-payment-method-choice__copy small { color: var(--text-secondary); font-size: .68rem; line-height: 1.4; }
.reg-payment-method-choice__check { display: grid; flex: 0 0 20px; width: 20px; height: 20px; place-items: center; border: 1px solid var(--border-subtle); border-radius: 50%; color: transparent; }
.reg-payment-method-choice__check svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2; }
.reg-payment-method-choice.is-selected .reg-payment-method-choice__check { border-color: var(--color-accent); background: var(--color-accent); color: var(--text-on-accent, #fff); }
.reg-payment-method-actions { display: flex; justify-content: flex-end; gap: 9px; margin-top: .1rem; }
.reg-payment-method-actions .reg-button { display: inline-flex; align-items: center; justify-content: center; gap: .45rem; }
.reg-payment-method-actions svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.reg-payment-proof-attempts { display: grid; gap: 12px; padding: 0; list-style: none; }
.reg-payment-proof-attempts li { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-top: 10px; border-top: 1px solid var(--border-subtle); }
.reg-payment-proof-attempts li > div { display: grid; gap: 5px; min-width: 0; }
.reg-payment-proof-attempts small, .reg-payment-proof-attempts p { color: var(--text-secondary); }
.reg-payment-proof-attempts p { margin: 0; }
.reg-proof-attempts-panel { display: grid; grid-template-columns: minmax(0, 1fr); align-items: stretch; gap: .75rem; border-inline-start: 3px solid color-mix(in srgb, var(--color-accent) 54%, var(--border-subtle)); background: color-mix(in srgb, var(--color-accent) 3%, var(--bg-base)); }
.reg-proof-attempts-panel__header { display: flex; align-items: center; gap: .65rem; padding-bottom: .7rem; border-bottom: 1px solid var(--border-subtle); }
.reg-proof-attempts-panel__header .reg-detail-icon { width: 34px; height: 34px; flex: 0 0 34px; }
.reg-proof-attempts-panel__header h3 { margin: 0; font-size: .9rem; letter-spacing: -.015em; }
.reg-proof-attempts-panel .reg-payment-proof-attempts { width: 100%; gap: .55rem; margin: 0; }
.reg-proof-attempts-panel .reg-payment-proof-attempts li { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 1rem; padding: .8rem .9rem; border: 1px solid var(--border-subtle); border-radius: 11px; background: var(--surface-1); }
.reg-proof-attempts-panel .reg-payment-proof-attempts li > div { gap: .28rem; overflow-wrap: anywhere; }
.reg-proof-attempts-panel .reg-payment-proof-attempts strong { color: var(--text-primary); font-size: .84rem; font-weight: 750; }
.reg-proof-attempts-panel .reg-payment-proof-attempts small { font-size: .73rem; line-height: 1.45; }
.reg-proof-attempts-panel .reg-payment-proof-attempts .reg-status { width: fit-content; min-height: 26px; margin-top: .15rem; padding: .28rem .6rem; font-size: .69rem; }
.reg-proof-attempts-panel .reg-payment-proof-attempts .reg-button { align-self: center; }
.reg-proof-attempts-panel .reg-proof-image { width: 100%; margin-top: .25rem; }
@media (max-width: 540px) { .reg-proof-attempts-panel .reg-payment-proof-attempts li { grid-template-columns: minmax(0, 1fr); gap: .75rem; } .reg-proof-attempts-panel .reg-payment-proof-attempts .reg-button { justify-self: start; } }
@media (max-width: 540px) { .reg-payment-instruction-row { grid-template-columns: 1fr auto; } .reg-payment-instruction-row > span { grid-column: 1 / -1; } }
</style>
