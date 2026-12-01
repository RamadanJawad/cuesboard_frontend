<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import PlayerAccountNav from '../components/players/PlayerAccountNav.vue';
import EmptyState from '../components/common/EmptyState.vue';
import { competitionProcessStatusKey } from '../constants/competitionProcessStatus.js';
import { registrationEligibilityMessage } from '../utils/registrationEligibility.js';
import '../assets/styles/competition-invitations.css';

const store = useStore();
const router = useRouter();
const { t, locale } = useI18n();
const search = ref('');
const page = computed(() => store.getters['competitionInvitations/my']);
const dashboard = computed(() => store.getters['players/dashboard']);
const currentUser = computed(() => store.getters['auth/currentUser']);
const player = computed(() => dashboard.value?.player || {
  name: currentUser.value?.name || t('common.labels.player'),
  image: null,
});
const rows = computed(() => page.value.items);
const currentPage = computed(() => page.value.pagination?.currentPage || 1);
const totalPages = computed(() => page.value.pagination?.totalPages || 1);
const localeTag = computed(() => locale.value === 'ar' ? 'ar-OM' : 'en-OM');

function formatDate(value) {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(localeTag.value, { dateStyle: 'medium' }).format(date);
}

function formatFee(amount, currency) {
  if (amount == null || amount === '') return t('playerInvitations.feeUnavailable');
  const number = Number(amount);
  if (!Number.isFinite(number)) return String(amount);
  if (number <= 0) return t('registrationUi.free');
  if (!currency) return new Intl.NumberFormat(localeTag.value, { maximumFractionDigits: 2 }).format(number);
  try {
    return new Intl.NumberFormat(localeTag.value, { style: 'currency', currency, maximumFractionDigits: 2 }).format(number);
  } catch {
    return `${new Intl.NumberFormat(localeTag.value, { maximumFractionDigits: 2 }).format(number)} ${currency}`;
  }
}

function statusLabel(competition) {
  const key = competitionProcessStatusKey(competition?.process_status);
  return key ? t(`competitionProcessStatus.${key}`) : competition?.status || t('common.status.unavailable');
}

function registrationAction(competition) {
  const isPaid = Number(competition?.entry_fee) > 0;
  const needsPaymentRequest = isPaid && (competition?.type === 'league' || competition?.approval_required === true);
  return t(needsPaymentRequest ? 'tournaments.details.requestPayment' : 'common.actions.requestToJoin');
}

function competitionDetailsRoute(competition) {
  return competition?.type === 'league'
    ? { name: 'league-details', params: { leagueId: competition.id } }
    : { name: 'tournament-detail', params: { id: competition.id } };
}

function invitationEligibility(row) {
  if (row?.registration_eligibility?.can_request === true) return { allowed: true, message: '' };
  const reason = row?.registration_eligibility?.unavailable_reason;
  return {
    allowed: false,
    message: registrationEligibilityMessage(reason, t) || t('playerInvitations.notEligible'),
  };
}

function openCompetition(row) {
  const competition = row.competition;
  if (!competition?.id || !invitationEligibility(row).allowed) return;
  router.push(competition.type === 'league'
    ? { name: 'league-join', params: { leagueId: competition.id } }
    : { name: 'tournament-join', params: { id: competition.id } });
}

async function loadPage(pageNumber = 1) {
  const result = await store.dispatch('competitionInvitations/fetchMy', { page: pageNumber, per_page: 12 }).catch(() => null);
  const lastPage = Number(result?.pagination?.totalPages || 1);
  if (result && pageNumber > lastPage) await loadPage(lastPage);
}

function retry() { loadPage(currentPage.value); }

onMounted(() => {
  if (!dashboard.value) store.dispatch('players/fetchDashboard').catch(() => {});
  loadPage(1);
});
</script>

<template>
  <div class="ci-player-page app-page">
    <CueArenaHeader v-model="search" prefix="ca" active-page="" container-class="app-container" />
    <PlayerAccountNav :player="player" active="invitations" />
    <main class="ci-player-main ca-content-atmosphere">
      <div class="ci-player-shell app-container">
        <header class="ci-player-heading">
          <div>
            <h1>{{ t('playerInvitations.title') }}</h1>
            <p>{{ t('playerInvitations.subtitle') }}</p>
          </div>
          <span class="ci-count"><bdi dir="ltr">{{ page.pagination?.total ?? rows.length }}</bdi><span>{{ t('playerInvitations.countLabel') }}</span></span>
        </header>

        <section class="ci-player-panel" :class="{ 'ci-player-panel--has-items': rows.length > 0 }" :aria-label="t('playerInvitations.title')" :aria-busy="page.loading">
          <div v-if="page.loading && !rows.length" class="ci-state" role="status"><span class="ci-spinner"></span>{{ t('playerInvitations.loading') }}</div>
          <div v-else-if="page.error && !rows.length" class="ci-state ci-state--error" role="alert">
            <h2>{{ t('playerInvitations.loadErrorTitle') }}</h2><p>{{ page.error }}</p>
            <button class="ci-button ci-button--primary" type="button" @click="retry">{{ t('common.actions.retry') }}</button>
          </div>
          <template v-else>
            <p v-if="page.loading" class="ci-inline-state" role="status">{{ t('playerInvitations.loading') }}</p>
            <p v-if="page.error" class="ci-inline-error" role="alert">{{ page.error }}</p>
            <EmptyState
              v-if="!rows.length"
              icon="org-mail-send"
              density="section"
              :title="t('playerInvitations.emptyTitle')"
              :description="t('playerInvitations.emptyBody')"
            />
            <div v-else class="ci-invitation-list">
              <article v-for="row in rows" :key="row.invitation_id" class="ci-player-invitation">
                <router-link
                  v-if="row.competition?.id"
                  class="ci-player-invitation__cover-link"
                  :to="competitionDetailsRoute(row.competition)"
                >
                  <img class="ci-player-invitation__cover" :src="row.competition?.cover || '/images/player-cover-placeholder.svg'" :alt="row.competition?.name || t('playerInvitations.unnamedCompetition')" loading="lazy">
                </router-link>
                <img v-else class="ci-player-invitation__cover" :src="row.competition?.cover || '/images/player-cover-placeholder.svg'" :alt="row.competition?.name || t('playerInvitations.unnamedCompetition')" loading="lazy">
                <div class="ci-player-invitation__main">
                  <div class="ci-player-invitation__topline">
                    <span class="ci-type">{{ t(`registrationUi.types.${row.competition?.type}`) }}</span>
                    <span class="ci-status" :data-tone="row.competition?.process_status === 'waiting_registration' ? 'open' : 'quiet'">{{ statusLabel(row.competition) }}</span>
                  </div>
                  <h2><bdi dir="auto">{{ row.competition?.name || t('playerInvitations.unnamedCompetition') }}</bdi></h2>
                  <p class="ci-organizer">{{ t('playerInvitations.organizedBy') }} <bdi dir="auto">{{ row.competition?.organizer?.name || t('common.status.unavailable') }}</bdi></p>
                  <dl class="ci-facts">
                    <div><dt>{{ t('playerInvitations.startDate') }}</dt><dd>{{ formatDate(row.competition?.start_date) || t('common.status.unavailable') }}</dd></div>
                    <div><dt>{{ t('registrationUi.entryFee') }}</dt><dd>{{ formatFee(row.competition?.entry_fee, row.competition?.currency) }}</dd></div>
                    <div v-if="row.competition?.registration_deadline"><dt>{{ t('playerInvitations.registrationDeadline') }}</dt><dd>{{ formatDate(row.competition.registration_deadline) }}</dd></div>
                  </dl>
                  <p v-if="!invitationEligibility(row).allowed" class="ci-eligibility" role="status">{{ invitationEligibility(row).message }}</p>
                </div>
                <button class="ci-button ci-button--primary ci-player-invitation__action" type="button" :disabled="!invitationEligibility(row).allowed" @click="openCompetition(row)">
                  {{ registrationAction(row.competition) }}<svg aria-hidden="true" class="ci-directional"><use href="#i-arrow" /></svg>
                </button>
              </article>
            </div>

            <nav v-if="rows.length && totalPages > 1" class="ci-pagination" :aria-label="t('playerInvitations.pagination')">
              <button class="ci-button ci-button--quiet" type="button" :disabled="currentPage <= 1 || page.loading" @click="loadPage(currentPage - 1)">{{ t('playerInvitations.previous') }}</button>
              <span>{{ t('playerInvitations.page', { page: currentPage, pages: totalPages }) }}</span>
              <button class="ci-button ci-button--quiet" type="button" :disabled="currentPage >= totalPages || page.loading" @click="loadPage(currentPage + 1)">{{ t('playerInvitations.next') }}</button>
            </nav>
          </template>
        </section>
      </div>
    </main>
    <CueArenaFooter />
    <CueArenaMobileNav />
  </div>
</template>
