<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import EmptyState from '../../components/common/EmptyState.vue';
import OrganizerCompetitionHero from '../../components/organizer/OrganizerCompetitionHero.vue';
import OrganizerCompetitionNav from '../../components/organizer/OrganizerCompetitionNav.vue';
import { organizerCompetitionTabs } from '../../utils/organizerCompetitionRoutes.js';
import '../../assets/styles/competition-invitations.css';

const emit = defineEmits(['notice']);

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, d, locale } = useI18n();
const activeList = ref('available');
const search = ref('');
const pageNumber = ref(1);
const competitionLoading = ref(false);
const competitionError = ref('');
const actionLoadingId = ref(null);
const actionError = ref('');
let searchTimer;

const competitionId = computed(() => String(route.params.id || ''));
const competitionType = computed(() => route.meta.competitionType === 'league' ? 'league' : 'tournament');
const rawTournament = computed(() => store.getters['organizer/tournamentDetailId'] === competitionId.value
  ? store.getters['organizer/tournamentDetail']
  : null);
const league = computed(() => store.getters['leagueManagement/leagueById'](competitionId.value));
const leagueManagement = computed(() => store.getters['leagueManagement/byId'](competitionId.value));
const competition = computed(() => competitionType.value === 'league' ? league.value : rawTournament.value);
const registrationType = computed(() => competitionType.value === 'league'
  ? String(league.value?.format?.registrationType || '').toLowerCase()
  : String(rawTournament.value?.registration_type || '').toLowerCase());
const inviteOnly = computed(() => registrationType.value === 'invite_only');
const currentPageState = computed(() => store.getters['competitionInvitations/organizerPage'](competitionId.value, activeList.value));
const rows = computed(() => currentPageState.value.items);
const currentPage = computed(() => currentPageState.value.pagination?.currentPage || pageNumber.value || 1);
const totalPages = computed(() => currentPageState.value.pagination?.totalPages || 1);
const emptyTitle = computed(() => search.value.trim()
  ? t('organizerInvitations.noSearchResultsTitle')
  : t(activeList.value === 'available' ? 'organizerInvitations.noAvailableTitle' : 'organizerInvitations.noInvitedTitle'));
const emptyBody = computed(() => search.value.trim()
  ? t('organizerInvitations.noSearchResultsBody')
  : t(activeList.value === 'available' ? 'organizerInvitations.noAvailableBody' : 'organizerInvitations.noInvitedBody'));
const tabItems = computed(() => organizerCompetitionTabs(competitionType.value, 'invite_only').map((item) => ({
  key: item.key,
  label: item.key === 'invitations' ? t('organizer.leagueDetail.tabs.invitations')
    : t(competitionType.value === 'league'
      ? `organizer.leagueDetail.tabs.${item.key}`
      : item.key === 'seeding' ? 'organizer.pages.tournament.seeding' : `organizer.pages.tournament.${item.key}`),
  to: { name: item.route, params: { id: competitionId.value } },
})));
const heroCompetition = computed(() => {
  if (!competition.value) return null;
  if (competitionType.value === 'league') {
    const venue = league.value?.venues?.find((item) => item.primary) || league.value?.venues?.[0];
    const location = [league.value?.basic?.city || venue?.city, league.value?.basic?.country || venue?.country].filter(Boolean).join(', ');
    const fee = league.value?.format?.entryFee;
    const currency = league.value?.format?.currency;
    const rawFee = fee === '' || fee == null ? '' : Number(fee) <= 0 ? t('registrationUi.free') : `${fee}${currency ? ` ${currency}` : ''}`;
    return {
      id: competitionId.value,
      title: league.value?.basic?.name || '',
      cover: league.value?.basic?.cover || '',
      status: leagueManagement.value?.status || '',
      startAt: league.value?.schedule?.startDate || '',
      endAt: league.value?.schedule?.endDate || '',
      location,
      gameType: league.value?.format?.gameType || '',
      format: league.value?.format?.format || '',
      entryFee: rawFee,
      currency: currency || '',
      joinedPlayers: leagueManagement.value?.registrations?.length ?? null,
      maxPlayers: league.value?.format?.maxPlayers ?? null,
      organizer: { name: league.value?.basic?.organizer || '' },
    };
  }
  const item = rawTournament.value;
  return {
    id: item?.id,
    title: item?.name || '',
    cover: item?.cover || '',
    status: item?.status || '',
    startAt: item?.start_date || '',
    endAt: item?.end_date || '',
    location: [item?.city, item?.country?.name].filter(Boolean).join(', '),
    gameType: [item?.game_type, item?.discipline].filter(Boolean).join(' · '),
    format: item?.format || '',
    entryFee: item?.entry_fee == null ? '' : Number(item.entry_fee) <= 0 ? t('registrationUi.free') : `${item.entry_fee}${item.currency ? ` ${item.currency}` : ''}`,
    currency: item?.currency || '',
    joinedPlayers: item?.players_count ?? null,
    maxPlayers: item?.max_players ?? null,
    organizer: item?.organizer || { name: '' },
  };
});
const heroPrimaryRows = computed(() => {
  const item = heroCompetition.value;
  if (!item) return [];
  return [
    item.startAt ? { key: 'dates', icon: 'org-calendar', value: dateRange(item.startAt, item.endAt), label: t('organizer.pages.tournament.schedule') } : null,
    item.location ? { key: 'location', icon: 'org-pin', value: item.location, label: t('organizer.common.location') } : null,
    item.organizer?.name ? { key: 'organizer', icon: 'org-users', value: item.organizer.name, label: t('organizer.common.official') } : null,
    item.gameType ? { key: 'game', icon: 'org-eight-ball', value: item.gameType, label: t('organizer.common.gameType') } : null,
  ].filter(Boolean);
});
const heroSecondaryRows = computed(() => {
  const item = heroCompetition.value;
  if (!item) return [];
  return [
    item.entryFee !== '' ? { key: 'entryFee', icon: 'org-coin', tone: 'gold', value: item.entryFee, label: t('organizer.common.fee') } : null,
    item.maxPlayers != null && item.maxPlayers !== ''
      ? { key: 'players', icon: 'org-users', tone: 'gold', value: item.joinedPlayers == null ? String(item.maxPlayers) : `${item.joinedPlayers} / ${item.maxPlayers}`, label: t('organizer.tournamentExtras.totalPlayers') }
      : null,
    item.format ? { key: 'format', icon: 'org-trophy', tone: 'gold', value: item.format, label: t('organizer.common.format') } : null,
  ].filter(Boolean);
});

function dateRange(start, end) {
  const format = (value) => {
    if (!value) return '';
    const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
    return Number.isNaN(date.getTime()) ? '' : d(date, 'short');
  };
  const first = format(start);
  const last = format(end);
  return first && last && first !== last ? `${first} – ${last}` : first || last;
}

function statusLabel(status) {
  if (!status) return '';
  const translated = t(`organizer.status.${status}`);
  return translated === `organizer.status.${status}` ? status : translated;
}

async function loadCompetition() {
  if (!competitionId.value || competitionId.value === 'draft-current') {
    competitionError.value = t('organizerInvitations.unavailable');
    return;
  }
  competitionLoading.value = true;
  competitionError.value = '';
  try {
    if (competitionType.value === 'league') {
      await store.dispatch('leagueManagement/load', { id: competitionId.value, draft: null });
      if (!store.getters['leagueManagement/leagueById'](competitionId.value)) {
        throw new Error(store.getters['leagueManagement/error'] || t('organizerInvitations.loadError'));
      }
    } else {
      await store.dispatch('organizer/loadTournamentDetails', { id: competitionId.value });
    }
    if (inviteOnly.value) await loadList('available', 1);
  } catch (error) {
    competitionError.value = error?.message || t('organizerInvitations.loadError');
  } finally {
    competitionLoading.value = false;
  }
}

async function loadList(list = activeList.value, requestedPage = 1) {
  if (!inviteOnly.value) return null;
  pageNumber.value = requestedPage;
  const filters = { page: requestedPage, per_page: 12, search: search.value };
  try {
    const result = await store.dispatch('competitionInvitations/fetchOrganizerPage', {
      competitionId: competitionId.value,
      list,
      filters,
    });
    const lastPage = Number(result?.pagination?.totalPages || 1);
    if (requestedPage > lastPage) return loadList(list, lastPage);
    pageNumber.value = Number(result?.pagination?.currentPage || requestedPage);
    return result;
  } catch {
    return null;
  }
}

function changeList(list) {
  if (activeList.value === list) return;
  activeList.value = list;
  pageNumber.value = 1;
  actionError.value = '';
  loadList(list, 1);
}

watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    pageNumber.value = 1;
    loadList(activeList.value, 1);
  }, 280);
});
watch(() => `${route.params.id}:${route.meta.competitionType}`, loadCompetition, { immediate: true });
onBeforeUnmount(() => clearTimeout(searchTimer));

async function refreshLists() {
  await Promise.allSettled([
    loadList('available', activeList.value === 'available' ? currentPage.value : 1),
    loadList('invited', activeList.value === 'invited' ? currentPage.value : 1),
  ]);
}

async function sendInvite(player) {
  if (player?.user_id == null || actionLoadingId.value != null) return;
  actionLoadingId.value = String(player.user_id);
  actionError.value = '';
  try {
    await store.dispatch('competitionInvitations/sendInvitation', {
      competitionId: competitionId.value,
      userId: player.user_id,
    });
    await refreshLists();
    emitNotice('sent');
  } catch (error) {
    actionError.value = error?.message || t('organizerInvitations.sendError');
    await refreshLists();
  } finally {
    actionLoadingId.value = null;
  }
}

async function revokeInvite(invitation) {
  if (invitation?.id == null || invitation.can_revoke !== true || actionLoadingId.value != null) return;
  const playerName = invitation.player?.name || t('common.labels.player');
  const answer = await Swal.fire({
    title: t('organizerInvitations.revokeTitle'),
    text: t('organizerInvitations.revokeConfirm', { player: playerName }),
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: t('organizerInvitations.revokeAction'),
    cancelButtonText: t('common.actions.cancel'),
    reverseButtons: locale.value === 'ar',
    focusCancel: true,
  });
  if (!answer.isConfirmed) return;
  actionLoadingId.value = String(invitation.id);
  actionError.value = '';
  try {
    await store.dispatch('competitionInvitations/revokeInvitation', {
      competitionId: competitionId.value,
      invitationId: invitation.id,
    });
    await refreshLists();
    emitNotice('revoked');
  } catch (error) {
    actionError.value = error?.message || t('organizerInvitations.revokeError');
    await refreshLists();
  } finally {
    actionLoadingId.value = null;
  }
}

function emitNotice(kind) {
  const event = kind === 'sent' ? t('organizerInvitations.sent') : t('organizerInvitations.revoked');
  // OrganizerLayout owns the shared toast presentation.
  emit('notice', event);
}

function openPublic() {
  router.push(competitionType.value === 'league'
    ? { name: 'league-details', params: { leagueId: competitionId.value } }
    : { name: 'tournament-detail', params: { id: competitionId.value } });
}
</script>

<template>
  <section v-if="competitionLoading && !competition" class="org-shell org-load-state" role="status">{{ t('organizerInvitations.loadingCompetition') }}</section>
  <section v-else-if="competitionError && !competition" class="org-shell org-load-state" role="alert"><p>{{ t('organizerInvitations.loadError') }}</p><p class="org-load-state__detail">{{ competitionError }}</p><button class="org-button org-button--quiet" type="button" @click="loadCompetition">{{ t('common.actions.retry') }}</button></section>
  <section v-else-if="!competition" class="org-shell org-empty org-empty--large">{{ t('organizerInvitations.loadError') }}</section>
  <div v-else class="org-shell org-tournament-view ci-organizer-content" :dir="locale === 'ar' ? 'rtl' : 'ltr'">
    <nav class="org-breadcrumb" :aria-label="t('organizer.pages.tournament.breadcrumb')">
      <RouterLink :to="{ name: 'organizer-overview' }">{{ t('organizer.pages.tournament.breadcrumb') }}</RouterLink><span>/</span>
      <RouterLink :to="{ name: competitionType === 'league' ? 'organizer-leagues' : 'organizer-tournaments' }">{{ t(competitionType === 'league' ? 'organizer.nav.leagues' : 'organizer.nav.tournaments') }}</RouterLink><span>/</span>
      <bdi dir="auto"><strong>{{ heroCompetition.title }}</strong></bdi><span>/</span><span>{{ t('organizer.leagueDetail.tabs.invitations') }}</span>
    </nav>
    <OrganizerCompetitionHero
      :competition="heroCompetition"
      :status-label="statusLabel(heroCompetition.status)"
      :aria-label="t('organizer.leagueDetail.tabs.invitations')"
      :primary-rows="heroPrimaryRows"
      :secondary-rows="heroSecondaryRows"
      :public-action-label="t('organizer.pages.tournament.public')"
      @view-public="openPublic"
    />
    <OrganizerCompetitionNav :items="tabItems" active-key="invitations" :aria-label="t('organizer.leagueManagement.title')" />

    <section class="ci-organizer-panel" :aria-busy="currentPageState.loading">
      <div class="ci-organizer-toolbar">
        <div class="ci-segments" role="group" :aria-label="t('organizerInvitations.views')">
          <button type="button" :aria-pressed="activeList === 'available'" @click="changeList('available')">{{ t('organizerInvitations.availablePlayers') }}</button>
          <button type="button" :aria-pressed="activeList === 'invited'" @click="changeList('invited')">{{ t('organizerInvitations.invitedPlayers') }}</button>
        </div>
        <label class="ci-search"><svg aria-hidden="true"><use href="#i-search" /></svg><input v-model="search" type="search" :placeholder="t('organizerInvitations.search')" :aria-label="t('organizerInvitations.search')"></label>
      </div>

      <p v-if="actionError" class="ci-organizer-error" role="alert">{{ actionError }}</p>
      <p v-if="currentPageState.error" class="ci-organizer-error" role="alert">{{ currentPageState.error }} <button class="ci-button ci-button--quiet" type="button" @click="loadList(activeList, currentPage)">{{ t('common.actions.retry') }}</button></p>
      <div v-if="currentPageState.loading && !rows.length" class="ci-state" role="status"><span class="ci-spinner"></span>{{ t('organizerInvitations.loadingPlayers') }}</div>
      <div v-else-if="inviteOnly && !currentPageState.error && !rows.length" class="ci-empty-wrap">
        <EmptyState
          icon="org-users"
          density="section"
          :title="emptyTitle"
          :description="emptyBody"
        />
      </div>
      <div v-else-if="!inviteOnly" class="ci-empty-wrap">
        <EmptyState icon="org-info" density="section" :title="t('organizerInvitations.inviteOnlyTitle')" :description="t('organizerInvitations.inviteOnlyBody')" />
      </div>
      <div v-else class="ci-organizer-rows">
        <article v-for="row in rows" :key="activeList === 'available' ? row.user_id : row.id" class="ci-organizer-row">
          <div class="ci-person">
            <img :src="(activeList === 'available' ? row.image : row.player?.image) || '/images/player-placeholder.svg'" alt="" loading="lazy">
            <span>
              <strong><bdi dir="auto">{{ activeList === 'available' ? row.name : row.player?.name || t('common.labels.player') }}</bdi></strong>
              <small v-if="activeList === 'available' ? row.city || row.country?.name : row.player?.city || row.player?.country?.name">
                <bdi dir="auto">{{ [activeList === 'available' ? row.city : row.player?.city, activeList === 'available' ? row.country?.name : row.player?.country?.name].filter(Boolean).join(', ') }}</bdi>
              </small>
            </span>
          </div>
          <div class="ci-row-meta">
            <template v-if="activeList === 'available'">
              <button class="ci-button ci-button--primary ci-row-action" type="button" :disabled="actionLoadingId === String(row.user_id)" @click="sendInvite(row)">
                {{ actionLoadingId === String(row.user_id) ? t('organizerInvitations.sending') : t('organizerInvitations.sendInvite') }}
              </button>
            </template>
            <template v-else>
              <span class="ci-row-date"><small>{{ t('organizerInvitations.invitedOn') }}</small><time>{{ row.created_at ? d(new Date(row.created_at), 'short') : t('common.status.unavailable') }}</time></span>
              <span v-if="row.registration_exists" class="ci-registration-indicator">{{ t('organizerInvitations.registrationExists') }}</span>
              <span v-else-if="row.can_revoke !== true" class="ci-revoke-reason">{{ t('organizerInvitations.revokeUnavailable') }}</span>
              <button v-if="row.can_revoke === true" class="ci-button ci-row-action ci-row-action--danger" type="button" :disabled="actionLoadingId === String(row.id)" @click="revokeInvite(row)">
                {{ actionLoadingId === String(row.id) ? t('organizerInvitations.revoking') : t('organizerInvitations.revokeAction') }}
              </button>
            </template>
          </div>
        </article>
      </div>

      <nav v-if="rows.length && totalPages > 1" class="ci-organizer-pagination" :aria-label="t('organizerInvitations.pagination')">
        <button class="ci-button ci-button--quiet" type="button" :disabled="currentPage <= 1 || currentPageState.loading" @click="loadList(activeList, currentPage - 1)">{{ t('playerInvitations.previous') }}</button>
        <span>{{ t('playerInvitations.page', { page: currentPage, pages: totalPages }) }}</span>
        <button class="ci-button ci-button--quiet" type="button" :disabled="currentPage >= totalPages || currentPageState.loading" @click="loadList(activeList, currentPage + 1)">{{ t('playerInvitations.next') }}</button>
      </nav>
    </section>
  </div>
</template>
