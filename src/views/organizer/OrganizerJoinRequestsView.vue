<script setup>
import { computed, ref } from 'vue';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';

const emit = defineEmits(['notice']);
const store = useStore();
const { t, d } = useI18n();
const data = computed(() => store.getters['organizer/data']);
const statusFilter = ref('all');
const query = ref('');
const typeFilter = ref('all');
const selectedId = ref(null);
const drawerMode = ref('payment');
const menuId = ref(null);
const notes = ref('');
const confirmation = ref(null);
const filters = ['all', 'pending', 'awaitingPayment', 'paymentSent', 'approved', 'rejected'];
const requests = computed(() => data.value?.joinRequests || []);
const selected = computed(() => requests.value.find((item) => item.id === selectedId.value) || null);
const selectedPlayer = computed(() => data.value?.joinRequestPlayers?.find((item) => item.id === selected.value?.playerId)
  || data.value?.players?.find((item) => item.id === selected.value?.playerId));
const selectedCompetition = computed(() => data.value?.joinRequestCompetitions?.find((item) => item.id === selected.value?.competitionId)
  || data.value?.tournaments?.find((item) => item.id === selected.value?.competitionId)
  || data.value?.leagues?.find((item) => item.id === selected.value?.competitionId));
const paymentUrl = computed(() => `https://pay.cuearena.com/ukpa/${selected.value?.type || 'entry'}/${selected.value?.competitionId || ''}/${selected.value?.id || ''}`);
const visible = computed(() => requests.value.filter(matchesStatus)
  .filter((item) => typeFilter.value === 'all' || item.type === typeFilter.value)
  .filter((item) => {
    const player = person(item.playerId);
    const event = competition(item.competitionId);
    return !query.value.trim() || `${player?.name || item.playerName || ''} ${event?.title || event?.name || ''} ${item.club || player?.club || ''}`.toLowerCase().includes(query.value.trim().toLowerCase());
  }));

function matchesStatus(request) {
  if (statusFilter.value === 'all') return true;
  if (statusFilter.value === 'pending') return request.approvalStatus === 'pending';
  if (statusFilter.value === 'awaitingPayment') return request.paymentStatus === 'awaiting_payment';
  if (statusFilter.value === 'paymentSent') return request.paymentStatus === 'payment_sent';
  return request.approvalStatus === statusFilter.value;
}
function count(status) {
  if (status === 'all') return requests.value.length;
  if (status === 'pending') return requests.value.filter((item) => item.approvalStatus === 'pending').length;
  if (status === 'awaitingPayment') return requests.value.filter((item) => item.paymentStatus === 'awaiting_payment').length;
  if (status === 'paymentSent') return requests.value.filter((item) => item.paymentStatus === 'payment_sent').length;
  return requests.value.filter((item) => item.approvalStatus === status).length;
}
function person(id) {
  return data.value?.joinRequestPlayers?.find((item) => item.id === id) || data.value?.players?.find((item) => item.id === id);
}
function competition(id) {
  return data.value?.joinRequestCompetitions?.find((item) => item.id === id)
    || data.value?.tournaments?.find((item) => item.id === id)
    || data.value?.leagues?.find((item) => item.id === id);
}
function requestStatus(request) {
  if (request.approvalStatus === 'approved' || request.approvalStatus === 'rejected') return request.approvalStatus;
  if (request.paymentStatus === 'payment_sent') return 'paymentSent';
  if (request.paymentStatus === 'awaiting_payment') return 'awaitingPayment';
  return 'pending';
}
function statusIcon(status) {
  return ({
    pending: 'org-clock', awaitingPayment: 'org-card', paymentSent: 'org-mail-send',
    approved: 'org-check-circle', rejected: 'org-x-circle',
  })[status] || 'org-document';
}
function openDrawer(request, mode = 'payment') {
  selectedId.value = request.id;
  drawerMode.value = mode;
  notes.value = '';
  menuId.value = null;
}
function closeDrawer() { selectedId.value = null; }
function askToConfirm(request, kind) {
  confirmation.value = { requestId: request.id, kind };
  menuId.value = null;
}
async function updateRequest(request, changes, successMessage) {
  await store.dispatch('organizer/updateRequest', { id: request.id, ...changes });
  if (successMessage) emit('notice', successMessage);
}
async function approve(request) {
  await updateRequest(request, { approvalStatus: 'approved' }, t('organizer.pages.requests.approvedNotice'));
  closeDrawer();
}
async function reject(request) {
  await updateRequest(request, { approvalStatus: 'rejected' }, t('organizer.pages.requests.rejectedNotice'));
  closeDrawer();
}
async function sendLink() {
  if (!selected.value) return;
  await updateRequest(selected.value, { paymentStatus: 'payment_sent' }, t('organizer.pages.requests.linkSentNotice'));
  closeDrawer();
}
async function confirmStateChange() {
  const request = requests.value.find((item) => item.id === confirmation.value?.requestId);
  if (!request) return;
  const { kind } = confirmation.value;
  const changes = kind === 'paid-and-approved'
    ? { paymentStatus: 'paid', approvalStatus: 'approved' }
    : kind === 'reset-payment'
      ? { paymentStatus: 'unpaid' }
      : { paymentStatus: 'paid' };
  await updateRequest(request, changes, kind === 'reset-payment' ? t('organizer.pages.requests.paymentResetNotice') : t('organizer.pages.requests.paymentConfirmedNotice'));
  confirmation.value = null;
  if (kind === 'paid-and-approved') closeDrawer();
}
async function copyUrl() {
  try { await navigator.clipboard.writeText(paymentUrl.value); }
  catch {
    const field = document.querySelector('.org-requests-view .org-payment-url');
    field?.select();
    document.execCommand('copy');
  }
  emit('notice', t('organizer.pages.requests.copied'));
}
function actionFor(request) {
  if (request.approvalStatus === 'rejected' || request.approvalStatus === 'approved') return 'details';
  if (request.paymentStatus === 'payment_sent') return 'confirm';
  if (request.paymentStatus === 'paid') return 'approve';
  if (request.paymentStatus === 'awaiting_payment') return 'send';
  return 'review';
}
function runPrimaryAction(request) {
  const action = actionFor(request);
  if (action === 'details') openDrawer(request, 'details');
  else if (action === 'send') openDrawer(request, 'payment');
  else if (action === 'review') openDrawer(request, 'review');
  else if (action === 'confirm') askToConfirm(request, 'paid-and-approved');
  else if (action === 'approve') approve(request);
}
function primaryLabel(request) {
  return ({
    details: t('organizer.pages.requests.viewDetails'), review: t('organizer.pages.requests.review'),
    send: t('organizer.pages.requests.sendPayment'), confirm: t('organizer.pages.requests.markPaid'),
    approve: t('organizer.pages.requests.approvePlayer'),
  })[actionFor(request)];
}
function requestDate(value) { return new Date(value); }
function formatTime(value) { return requestDate(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }); }
function competitionDates(event) {
  if (!event?.startAt) return event?.season || '';
  const startDate = new Date(`${event.startAt}T00:00:00`);
  const start = startDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  if (!event.endAt) return `${start}, ${startDate.getFullYear()}`;
  const endDate = new Date(`${event.endAt}T00:00:00`);
  const end = d(endDate, 'short');
  if (startDate.getMonth() === endDate.getMonth() && startDate.getFullYear() === endDate.getFullYear()) return `${start} – ${endDate.getDate()}, ${endDate.getFullYear()}`;
  return `${start} – ${end}`;
}
function entryAmount(value) {
  const amount = Number(String(value || '').replace(/[^\d.]/g, ''));
  return Number.isFinite(amount) && amount > 0 ? amount.toFixed(2) : '0.00';
}
</script>

<template>
  <div class="org-shell org-requests-view">
    <header class="org-request-heading">
      <div><h1>{{ t('organizer.pages.requests.title') }}</h1><p>{{ t('organizer.pages.requests.subtitle') }}</p></div>
    </header>
    <div class="org-request-toolbar">
      <div class="org-request-selects">
        <label class="org-select-label"><span>{{ t('organizer.pages.requests.status') }}</span><select v-model="statusFilter"><option v-for="status in filters" :key="status" :value="status">{{ t(`organizer.pages.requests.${status}`) }} ({{ count(status) }})</option></select></label>
        <label class="org-select-label"><span>{{ t('organizer.pages.requests.type') }}</span><select v-model="typeFilter"><option value="all">{{ t('organizer.common.all') }}</option><option value="tournament">{{ t('organizer.common.tournament') }}</option><option value="league">{{ t('organizer.common.league') }}</option></select></label>
      </div>
      <div class="org-heading-tools">
        <label class="org-search org-request-search"><svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg><input v-model="query" type="search" :placeholder="t('organizer.pages.requests.search')"></label>
      </div>
    </div>

    <div class="org-requests-layout" :class="{ 'has-drawer': selected }">
      <div v-if="visible.length" class="org-table-wrap org-request-table-wrap">
        <table class="org-table org-request-table">
          <colgroup><col class="request-player-col"><col class="request-competition-col"><col class="request-type-col"><col class="request-fee-col"><col class="request-date-col"><col class="request-status-col"><col class="request-action-col"></colgroup>
          <thead><tr><th>{{ t('organizer.pages.requests.player') }}</th><th>{{ t('organizer.pages.requests.competition') }}</th><th>{{ t('organizer.pages.requests.type') }}</th><th>{{ t('organizer.pages.requests.entryFee') }}</th><th>{{ t('organizer.pages.requests.requestDate') }}</th><th>{{ t('organizer.pages.requests.status') }}</th><th>{{ t('organizer.pages.requests.action') }}</th></tr></thead>
          <tbody>
            <tr v-for="request in visible" :key="request.id">
              <td :data-label="t('organizer.pages.requests.player')"><small class="org-mobile-field-label">{{ t('organizer.pages.requests.player') }}</small><div class="org-person org-person--request"><img :src="person(request.playerId)?.image" :alt="person(request.playerId)?.name || request.playerName" loading="lazy"><span><bdi dir="auto"><strong>{{ person(request.playerId)?.name || request.playerName }}</strong></bdi><small>{{ request.club || person(request.playerId)?.club }}</small></span></div></td>
              <td :data-label="t('organizer.pages.requests.competition')"><small class="org-mobile-field-label">{{ t('organizer.pages.requests.competition') }}</small><div class="org-event-identity org-request-event"><img :src="competition(request.competitionId)?.cover || competition(request.competitionId)?.image" alt="" loading="lazy"><span><bdi dir="auto"><strong>{{ competition(request.competitionId)?.title || competition(request.competitionId)?.name }}</strong></bdi><small>{{ competitionDates(competition(request.competitionId)) }}</small></span></div></td>
              <td :data-label="t('organizer.pages.requests.type')"><small class="org-mobile-field-label">{{ t('organizer.pages.requests.type') }}</small><span class="org-type-badge" :class="`is-${request.type}`">{{ t(`organizer.common.${request.type}`) }}</span></td>
              <td :data-label="t('organizer.pages.requests.entryFee')" class="org-request-fee"><small class="org-mobile-field-label">{{ t('organizer.pages.requests.entryFee') }}</small>{{ request.entryFee }}</td>
              <td :data-label="t('organizer.pages.requests.requestDate')"><small class="org-mobile-field-label">{{ t('organizer.pages.requests.requestDate') }}</small><time class="org-request-date" :datetime="request.requestDate"><span>{{ d(requestDate(request.requestDate), 'short') }}</span><small>{{ formatTime(request.requestDate) }}</small></time></td>
              <td :data-label="t('organizer.pages.requests.status')"><small class="org-mobile-field-label">{{ t('organizer.pages.requests.status') }}</small><span class="org-status org-request-status" :class="`is-${requestStatus(request)}`"><svg class="org-icon" aria-hidden="true"><use :href="`#${statusIcon(requestStatus(request))}`" /></svg>{{ t(`organizer.status.${requestStatus(request)}`) }}</span></td>
              <td :data-label="t('organizer.pages.requests.action')"><small class="org-mobile-field-label">{{ t('organizer.pages.requests.action') }}</small><div class="org-row-actions org-request-actions"><button class="org-button org-button--small" :class="actionFor(request) === 'send' || actionFor(request) === 'confirm' ? 'org-button--gold' : 'org-button--outline'" type="button" @click="runPrimaryAction(request)">{{ primaryLabel(request) }}</button><div class="org-request-menu-wrap"><button class="org-icon-button org-request-menu-toggle" type="button" :aria-label="t('organizer.common.actions')" :aria-expanded="menuId === request.id" @click="menuId = menuId === request.id ? null : request.id"><svg class="org-icon" aria-hidden="true"><use href="#org-dots-vertical" /></svg></button><div v-if="menuId === request.id" class="org-more-menu org-request-menu"><button type="button" @click="openDrawer(request, 'details')">{{ t('organizer.pages.requests.viewDetails') }}</button><button v-if="['awaiting_payment', 'payment_sent'].includes(request.paymentStatus)" type="button" @click="askToConfirm(request, 'paid-only')">{{ t('organizer.pages.requests.markAsPaid') }}</button><button v-else-if="request.paymentStatus === 'paid'" type="button" @click="askToConfirm(request, 'reset-payment')">{{ t('organizer.pages.requests.markAsUnpaid') }}</button><button v-if="request.approvalStatus === 'pending'" type="button" @click="openDrawer(request, 'review')">{{ t('organizer.pages.requests.review') }}</button></div></div></div></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="org-empty org-empty--large">{{ t('organizer.pages.requests.empty') }}</div>
      <div v-if="visible.length" class="org-request-mobile-list">
        <article v-for="request in visible" :key="`mobile-${request.id}`" class="org-request-mobile-card">
          <header class="org-request-mobile-card__player">
            <img :src="person(request.playerId)?.image" :alt="person(request.playerId)?.name || request.playerName" loading="lazy">
            <span><bdi dir="auto"><strong>{{ person(request.playerId)?.name || request.playerName }}</strong></bdi><small>{{ request.club || person(request.playerId)?.club }}</small></span>
            <span class="org-status org-request-status" :class="`is-${requestStatus(request)}`"><svg class="org-icon" aria-hidden="true"><use :href="`#${statusIcon(requestStatus(request))}`" /></svg>{{ t(`organizer.status.${requestStatus(request)}`) }}</span>
          </header>
          <div class="org-request-mobile-card__competition">
            <img :src="competition(request.competitionId)?.cover || competition(request.competitionId)?.image" alt="" loading="lazy">
            <span><small>{{ t('organizer.pages.requests.competition') }}</small><bdi dir="auto"><strong>{{ competition(request.competitionId)?.title || competition(request.competitionId)?.name }}</strong></bdi><small>{{ competitionDates(competition(request.competitionId)) }}</small></span>
          </div>
          <dl class="org-request-mobile-card__facts">
            <div><dt>{{ t('organizer.pages.requests.type') }}</dt><dd><span class="org-type-badge" :class="`is-${request.type}`">{{ t(`organizer.common.${request.type}`) }}</span></dd></div>
            <div><dt>{{ t('organizer.pages.requests.entryFee') }}</dt><dd class="org-request-fee">{{ request.entryFee }}</dd></div>
            <div><dt>{{ t('organizer.pages.requests.requestDate') }}</dt><dd><time :datetime="request.requestDate">{{ d(requestDate(request.requestDate), 'short') }}<small>{{ formatTime(request.requestDate) }}</small></time></dd></div>
          </dl>
          <div class="org-request-mobile-card__actions">
            <button class="org-button org-button--small" :class="actionFor(request) === 'send' || actionFor(request) === 'confirm' ? 'org-button--gold' : 'org-button--outline'" type="button" @click="runPrimaryAction(request)">{{ primaryLabel(request) }}</button>
            <div class="org-request-menu-wrap"><button class="org-icon-button org-request-menu-toggle" type="button" :aria-label="t('organizer.common.actions')" :aria-expanded="menuId === request.id" @click="menuId = menuId === request.id ? null : request.id"><svg class="org-icon" aria-hidden="true"><use href="#org-dots-vertical" /></svg></button><div v-if="menuId === request.id" class="org-more-menu org-request-menu"><button type="button" @click="openDrawer(request, 'details')">{{ t('organizer.pages.requests.viewDetails') }}</button><button v-if="['awaiting_payment', 'payment_sent'].includes(request.paymentStatus)" type="button" @click="askToConfirm(request, 'paid-only')">{{ t('organizer.pages.requests.markAsPaid') }}</button><button v-else-if="request.paymentStatus === 'paid'" type="button" @click="askToConfirm(request, 'reset-payment')">{{ t('organizer.pages.requests.markAsUnpaid') }}</button><button v-if="request.approvalStatus === 'pending'" type="button" @click="openDrawer(request, 'review')">{{ t('organizer.pages.requests.review') }}</button></div></div>
          </div>
        </article>
      </div>

      <button v-if="selected" class="org-request-backdrop" type="button" :aria-label="t('organizer.pages.requests.close')" @click="closeDrawer"></button>
      <Transition name="org-drawer">
        <aside v-if="selected" class="org-payment-panel org-request-drawer" :aria-label="drawerMode === 'payment' ? t('organizer.pages.requests.paymentPanel') : t('organizer.pages.requests.reviewPanel')">
          <header><div><svg class="org-icon org-gold" aria-hidden="true"><use :href="drawerMode === 'payment' ? '#org-card' : drawerMode === 'review' ? '#org-user-check' : '#org-document'" /></svg><div><h2>{{ drawerMode === 'payment' ? t('organizer.pages.requests.paymentPanel') : drawerMode === 'review' ? t('organizer.pages.requests.reviewPanel') : t('organizer.pages.requests.detailsPanel') }}</h2><p>{{ drawerMode === 'payment' ? t('organizer.pages.requests.panelHelp') : t('organizer.pages.requests.requestPanelHelp') }}</p></div></div><button class="org-icon-button org-request-close" type="button" :aria-label="t('common.actions.close')" @click="closeDrawer"><svg class="org-icon" aria-hidden="true"><use href="#org-x-circle" /></svg></button></header>
          <section><h3>{{ t('organizer.pages.requests.playerLabel') }}</h3><div class="org-payment-entity"><img class="org-payment-avatar" :src="selectedPlayer?.image" :alt="selectedPlayer?.name || selected.playerName"><div><bdi dir="auto"><strong>{{ selectedPlayer?.name || selected.playerName }}</strong></bdi><small>{{ selected.club || selectedPlayer?.club }}</small></div></div></section>
          <section><h3>{{ t('organizer.pages.requests.competitionLabel') }}</h3><div class="org-payment-entity"><img class="org-payment-cover" :src="selectedCompetition?.cover || selectedCompetition?.image" alt=""><div><bdi dir="auto"><strong>{{ selectedCompetition?.title || selectedCompetition?.name }}</strong></bdi><small>{{ competitionDates(selectedCompetition) }}</small></div></div></section>
          <section class="org-request-amount-section"><h3>{{ t('organizer.pages.requests.amount') }}</h3><div class="org-request-amount"><span>£</span><strong>{{ entryAmount(selected.entryFee) }}</strong></div><small>{{ t('organizer.pages.requests.amountHelp') }}</small></section>
          <section v-if="drawerMode === 'payment'" class="org-request-url-section"><label class="org-field"><span>{{ t('organizer.pages.requests.paymentUrl') }}</span><span class="org-copy-row"><input class="org-payment-url" :value="paymentUrl" readonly><button class="org-button org-button--outline org-copy-button" type="button" :aria-label="t('organizer.pages.requests.copy')" @click="copyUrl"><svg class="org-icon" aria-hidden="true"><use href="#org-copy" /></svg></button></span></label><small class="org-help">{{ t('organizer.pages.requests.paymentNote') }}</small></section>
          <label v-if="drawerMode === 'payment'" class="org-field org-request-notes"><span>{{ t('organizer.pages.requests.notes') }}</span><textarea v-model="notes" maxlength="500" rows="4" :placeholder="t('organizer.pages.requests.notePlaceholder')"></textarea><small>{{ notes.length }}/500</small></label>
          <section v-if="drawerMode !== 'payment'" class="org-request-current-status"><span>{{ t('organizer.pages.requests.status') }}</span><span class="org-status org-request-status" :class="`is-${requestStatus(selected)}`"><svg class="org-icon" aria-hidden="true"><use :href="`#${statusIcon(requestStatus(selected))}`" /></svg>{{ t(`organizer.status.${requestStatus(selected)}`) }}</span></section>
          <footer v-if="drawerMode === 'payment'"><button class="org-button org-button--outline" type="button" @click="closeDrawer">{{ t('organizer.pages.requests.cancel') }}</button><button class="org-button org-button--gold" type="button" @click="sendLink"><svg class="org-icon" aria-hidden="true"><use href="#org-mail-send" /></svg>{{ t('organizer.pages.requests.sendLink') }}</button></footer>
          <footer v-else-if="drawerMode === 'review' && selected.approvalStatus === 'pending'"><button class="org-button org-button--outline org-request-reject" type="button" @click="reject(selected)"><svg class="org-icon" aria-hidden="true"><use href="#org-x-circle" /></svg>{{ t('organizer.pages.requests.reject') }}</button><button class="org-button org-button--gold org-request-approve" type="button" @click="approve(selected)"><svg class="org-icon" aria-hidden="true"><use href="#org-user-check" /></svg>{{ t('organizer.pages.requests.approve') }}</button></footer>
          <footer v-else-if="drawerMode !== 'details' && selected.approvalStatus === 'pending' && selected.paymentStatus === 'payment_sent'"><button class="org-button org-button--outline" type="button" @click="closeDrawer">{{ t('organizer.pages.requests.cancel') }}</button><button class="org-button org-button--gold" type="button" @click="askToConfirm(selected, 'paid-and-approved')">{{ t('organizer.pages.requests.markPaid') }}</button></footer>
          <footer v-else><button class="org-button org-button--outline" type="button" @click="closeDrawer">{{ t('organizer.pages.requests.close') }}</button></footer>
        </aside>
      </Transition>
    </div>

    <div v-if="confirmation" class="org-modal-backdrop org-request-confirm-backdrop" @click.self="confirmation = null">
      <section class="org-modal org-request-confirm" role="dialog" aria-modal="true" :aria-labelledby="'request-payment-confirm-title'">
        <header><div><h2 id="request-payment-confirm-title">{{ confirmation.kind === 'reset-payment' ? t('organizer.pages.requests.resetPaymentTitle') : t('organizer.pages.requests.confirmPaymentTitle') }}</h2><p>{{ confirmation.kind === 'reset-payment' ? t('organizer.pages.requests.resetPaymentHelp') : t('organizer.pages.requests.confirmPaymentHelp') }}</p></div><button class="org-icon-button" type="button" :aria-label="t('common.actions.close')" @click="confirmation = null"><svg class="org-icon" aria-hidden="true"><use href="#org-x-circle" /></svg></button></header>
        <template v-if="requests.find((item) => item.id === confirmation.requestId)">
          <div class="org-payment-entity"><img :src="person(requests.find((item) => item.id === confirmation.requestId).playerId)?.image" alt=""><div><strong>{{ person(requests.find((item) => item.id === confirmation.requestId).playerId)?.name }}</strong><small>{{ person(requests.find((item) => item.id === confirmation.requestId).playerId)?.club }}</small></div></div>
          <div class="org-request-confirm-facts"><span>{{ t('organizer.pages.requests.competitionLabel') }}</span><strong>{{ competition(requests.find((item) => item.id === confirmation.requestId).competitionId)?.title }}</strong><span>{{ t('organizer.pages.requests.amount') }}</span><strong>£{{ entryAmount(requests.find((item) => item.id === confirmation.requestId).entryFee) }}</strong></div>
        </template>
        <footer><button class="org-button org-button--outline" type="button" @click="confirmation = null">{{ t('organizer.pages.requests.cancel') }}</button><button class="org-button org-button--gold" type="button" @click="confirmStateChange">{{ confirmation.kind === 'reset-payment' ? t('organizer.pages.requests.confirmReset') : t('organizer.pages.requests.confirmPayment') }}</button></footer>
      </section>
    </div>
  </div>
</template>
