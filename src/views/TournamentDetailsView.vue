<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import CompetitionShareLink from '../components/common/CompetitionShareLink.vue';
import TournamentPublicTab from '../components/tournaments/TournamentPublicTab.vue';
import TournamentOverview from '../components/tournaments/TournamentOverview.vue';
import CroppedImage from '../components/common/CroppedImage.vue';
import { competitionProcessStatusKey } from '../constants/competitionProcessStatus';
import { buildApiTournamentBracket } from '../utils/apiDoubleEliminationBracket';
import { useTimedNotice } from '../composables/useTimedNotice';
import { useLiveScoreSubscription } from '../composables/useLiveScoreSubscription.js';
import { patchBracketNumericScore } from '../utils/liveScorePatches.js';
import { canRequestCompetitionRegistration, registrationEligibilityMessage } from '../utils/registrationEligibility.js';
import '../assets/styles/tournament-details.css';
import '../assets/styles/tournament-public.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, locale } = useI18n();
const search = ref('');
const { message: toast, showNotice } = useTimedNotice(2200);
const tabs = ['overview', 'bracket', 'matches', 'players', 'schedule'];
const isLegacyRoute = computed(() => route.name === 'tournament-details');
const tournament = computed(() => store.getters['tournamentDetail/tournament']);
const loading = computed(() => store.getters['tournamentDetail/loading']);
const error = computed(() => store.getters['tournamentDetail/error']);
const notFound = computed(() => store.getters['tournamentDetail/notFound']);
const detail = computed(() => tournament.value?.detail ?? {});
const activeTab = computed(() => tabs.includes(route.query.tab) ? route.query.tab : 'overview');
const processStatus = computed(() => tournament.value?.processStatus || '');
const statusKey = computed(() => competitionProcessStatusKey(processStatus.value));
const statusLabel = computed(() => statusKey.value ? t(`competitionProcessStatus.${statusKey.value}`) : '');
const formattedDate = computed(() => tournament.value?.startAt ? formatDate(tournament.value.startAt) : t('common.status.dateTbc'));
const formattedEndDate = computed(() => detail.value.endAt ? formatDate(detail.value.endAt) : '');
const dateRange = computed(() => formattedEndDate.value ? `${formattedDate.value} – ${formattedEndDate.value}` : formattedDate.value);
const matches = computed(() => Array.isArray(detail.value.matches) ? detail.value.matches : []);
const participants = computed(() => Array.isArray(detail.value.participants) ? detail.value.participants : []);
const bracket = ref(null);
watch(matches, (rows) => {
  bracket.value = rows.length
    ? buildApiTournamentBracket(rows, { format: tournament.value?.format })
    : detail.value.bracket || null;
}, { immediate: true });
const scoreCompetitionIds = computed(() => {
  const visibility = String(detail.value.visibility || tournament.value?.visibility || '').toLowerCase();
  return ['bracket', 'matches', 'schedule'].includes(activeTab.value)
    && tournament.value?.id != null
    && ['public', 'unlisted'].includes(visibility)
    ? [tournament.value.id]
    : [];
});
const localToday = computed(() => {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: detail.value.timezone || undefined }).format(new Date()); }
  catch { return new Date().toISOString().slice(0, 10); }
});
const baselineRegistrationEligible = computed(() => processStatus.value === 'waiting_registration'
  && (!detail.value.registrationStartDate || detail.value.registrationStartDate.slice(0, 10) <= localToday.value)
  && (!detail.value.registrationDeadline || detail.value.registrationDeadline.slice(0, 10) >= localToday.value));
const registrationEligible = computed(() => canRequestCompetitionRegistration({
  registrationType: detail.value.registrationType,
  eligibility: detail.value.viewerRegistrationEligibility,
  eligibilityProvided: detail.value.viewerRegistrationEligibilityProvided,
  baselineEligible: baselineRegistrationEligible.value,
}));
const registrationMessage = computed(() => {
  if (registrationEligible.value) return '';
  if (detail.value.viewerRegistrationEligibilityProvided) {
    return registrationEligibilityMessage(detail.value.viewerRegistrationEligibility?.unavailable_reason, t);
  }
  return String(detail.value.registrationType || '').toLowerCase() === 'invite_only' && baselineRegistrationEligible.value
    ? t('registrationEligibility.invitationRequiredSignIn')
    : '';
});
const registrationActionKey = computed(() => 'common.actions.requestToJoin');
const initials = computed(() => String(tournament.value?.organizer?.name || '').split(/[\s&-]+/).filter(Boolean).slice(0, 3).map((part) => part[0]).join('').toUpperCase());

function formatDate(value) {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}
function load() {
  if (isLegacyRoute.value) store.dispatch('tournamentDetail/fetchLegacy');
  else store.dispatch('tournamentDetail/fetchById', String(route.params.id));
}
watch(() => `${route.name}:${route.params.id}`, load, { immediate: true });
useLiveScoreSubscription(scoreCompetitionIds, {
  onScore: (event) => {
    store.commit('tournamentDetail/PATCH_MATCH_SCORE', event);
    patchBracketNumericScore(bracket.value, event);
  },
  onReconnect: async () => {
    const id = tournament.value?.id;
    if (id == null) return;
    const rows = await store.dispatch('tournamentDetail/refreshPublicBracketScores', id);
    rows.forEach((match) => {
      const playerOne = Number(match.score1);
      const playerTwo = Number(match.score2);
      if (Number.isSafeInteger(playerOne) && playerOne >= 0 && Number.isSafeInteger(playerTwo) && playerTwo >= 0) {
        patchBracketNumericScore(bracket.value, {
          matchId: match.id,
          score: { player_1: playerOne, player_2: playerTwo },
        });
      }
    });
  },
});
function selectTab(tab) {
  if (!tabs.includes(tab)) return;
  router.push({ name: route.name, params: route.params, query: { ...route.query, match: undefined, tab: tab === 'overview' ? undefined : tab } });
}
function joinTournament() {
  if (!registrationEligible.value || isLegacyRoute.value) return;
  router.push({ name: 'tournament-join', params: { id: route.params.id } });
}
</script>

<template>
  <div class="tdetail-page">
    <CueArenaHeader v-model="search" prefix="ca" active-page="tournaments" container-class="app-container" />
    <main>
      <section v-if="loading" class="tdetail-state app-container"><p>{{ $t('tournaments.loading') }}</p></section>
      <section v-else-if="error || notFound" class="tdetail-state app-container"><p class="tdetail-kicker">{{ $t('common.navigation.tournaments') }}</p><h1>{{ $t(notFound ? 'common.status.unavailable' : 'tournaments.errorTitle') }}</h1><p>{{ error }}</p><button class="tdetail-primary" type="button" @click="notFound ? router.push('/tournaments') : load()">{{ $t(notFound ? 'common.navigation.tournaments' : 'common.actions.retry') }}</button></section>

      <template v-else-if="tournament">
        <section class="tdetail-hero">
          <div class="app-container">
            <router-link class="tdetail-back" to="/tournaments">← {{ $t('tournaments.details.back') }}</router-link>
            <div class="tdetail-hero__grid">
              <figure><CroppedImage :src="tournament.cover" :crop="tournament.coverCrop" :alt="tournament.title" /></figure>
              <div class="tdetail-hero__details"><div class="tdetail-hero__content">
                <span v-if="statusLabel" :class="['tdetail-status', `is-${statusKey}`]">{{ statusLabel }}</span>
                <h1>{{ tournament.title }}</h1><p v-if="tournament.description">{{ tournament.description }}</p>
                <dl class="tdetail-meta">
                  <div class="tdetail-meta__item"><svg><use href="#i-calendar" /></svg><span>{{ dateRange }}</span></div>
                  <div class="tdetail-meta__item"><svg><use href="#i-pin" /></svg><span>{{ tournament.location }}</span></div>
                  <div v-if="detail.maxPlayers" class="tdetail-meta__item"><svg><use href="#h-users" /></svg><span>{{ $t('competitionFields.maxPlayers') }}: {{ detail.maxPlayers }}</span></div>
                  <div class="tdetail-hero__organizer" role="group" :aria-label="`${$t('tournaments.details.organizedBy')} ${tournament.organizer.name}`"><img v-if="tournament.organizer.logo" :src="tournament.organizer.logo" alt=""><span v-else class="tdetail-hero__organizer-mark" aria-hidden="true">{{ initials }}</span><span><small>{{ $t('tournaments.details.organizedBy') }}</small><strong>{{ tournament.organizer.name }}</strong></span></div>
                </dl>
                <div class="tdetail-hero__chips" :aria-label="$t('common.labels.format')"><span v-if="tournament.gameType">{{ tournament.gameType }}</span><span v-if="tournament.discipline">{{ tournament.discipline }}</span><span v-if="detail.format?.title || tournament.format">{{ detail.format?.title || tournament.format }}</span><span v-if="detail.entryFee != null">{{ $t('competitionFields.entryFee') }} <b>{{ detail.entryFee }}</b></span><span v-if="detail.prizePool != null">{{ $t('competitionFields.prizePool') }} <b>{{ detail.prizePool }}</b></span></div>
                <div class="tdetail-hero__share"><CompetitionShareLink competition-type="tournament" :id="tournament.id" :title="tournament.title" icon-only @copied="showNotice($t('competitionShare.linkCopied'))" /></div>
              </div></div>
            </div>
          </div>
        </section>

        <nav class="tdetail-tabs" role="tablist" :aria-label="$t('tournamentPublic.sections')"><div class="app-container"><button v-for="tab in tabs" :key="tab" type="button" role="tab" :id="`tournament-tab-${tab}`" :aria-selected="activeTab === tab" :aria-controls="'tournament-tab-panel'" :tabindex="activeTab === tab ? 0 : -1" :class="{ active: activeTab === tab }" @click="selectTab(tab)" @keydown.right.prevent="selectTab(tabs[(tabs.indexOf(tab) + 1) % tabs.length])" @keydown.left.prevent="selectTab(tabs[(tabs.indexOf(tab) + tabs.length - 1) % tabs.length])">{{ $t(`tournaments.details.tabs.${tab}`) }}</button></div></nav>

        <section id="tournament-tab-panel" class="app-container tdetail-content" role="tabpanel" :aria-labelledby="`tournament-tab-${activeTab}`">
          <TournamentOverview v-if="activeTab === 'overview'" :tournament="tournament" :participants="participants" :matches="matches" :status-label="statusLabel" :date-range="dateRange" :registration-eligible="registrationEligible" :registration-message="registrationMessage" :join-allowed="!isLegacyRoute" :registration-action="$t(registrationActionKey)" @tab="selectTab" @join="joinTournament" />
          <TournamentPublicTab v-else :tab="activeTab" :matches="matches" :participants="participants" :bracket="bracket" :timezone="detail.timezone" :status-label="statusLabel" :process-status="processStatus" />
        </section>
      </template>
    </main>
    <CueArenaFooter /><CueArenaMobileNav /><AppToast :message="toast" show-icon />
  </div>
</template>
