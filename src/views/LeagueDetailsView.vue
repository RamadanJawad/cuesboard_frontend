<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import LeagueHero from '../components/league-details/LeagueHero.vue';
import LeagueTabs from '../components/league-details/LeagueTabs.vue';
import LeagueOverview from '../components/league-details/LeagueOverview.vue';
import LeaguePlayers from '../components/league-details/LeaguePlayers.vue';
import LeagueStandings from '../components/league-details/LeagueStandings.vue';
import LeagueMatches from '../components/league-details/LeagueMatches.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { useI18n } from 'vue-i18n';
import { deriveLeagueStandings } from '../utils/leagueStandings';
import { DEFAULT_REGION } from '../constants/defaultRegion.js';
import '../assets/styles/league-details.css';
const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, locale } = useI18n();
const search = ref('');
const { message: toast, showNotice } = useTimedNotice();
const isDraftPreview = computed(() => route.params.leagueId === 'league_preview');
const draft = computed(() => store.getters['createLeague/draft']);
const management = computed(() => store.getters['leagueManagement/byId']('draft-current'));
const previewLeague = computed(() => {
    if (!isDraftPreview.value || !draft.value || !management.value) return null;

    const value = draft.value;
    const primaryVenue = value.venues.find((venue) => venue.primary) || value.venues[0];
    const country = value.basic.country || '';
    const formatDate = (date, fallback) => date
        ? new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${date}T12:00:00`))
        : t(fallback);
    const organizerName = value.basic.organizer || t('createLeague.organizerFallback');
    const description = value.basic.description || t('createLeague.descriptionFallback');
    const coverImage = value.basic.cover || value.additional.cover;
    const registrations = management.value.registrations || [];
    const approvedRegistrations = registrations.filter((registration) => registration.approvalStatus === 'approved');
    const standingsRows = deriveLeagueStandings(approvedRegistrations, management.value.fixtures || [], value.format.pointsSystem);
    const standingsByPlayer = new Map(standingsRows.map((row) => [row.playerId, row]));
    const players = approvedRegistrations.map((registration, index) => ({
        id: registration.playerId,
        name: registration.playerName,
        image: registration.image,
        position: registration.imagePosition,
        country: registration.country,
        countryCode: registration.countryCode,
        rank: standingsByPlayer.get(registration.playerId)?.position || index + 1,
        wins: standingsByPlayer.get(registration.playerId)?.won || 0,
        losses: standingsByPlayer.get(registration.playerId)?.lost || 0,
        points: standingsByPlayer.get(registration.playerId)?.points || 0,
    })).sort((left, right) => left.rank - right.rank);
    const publicPlayersById = new Map(players.map((player, index) => [player.id, index]));
    const standings = standingsRows.map((row) => ({
            id: row.playerId,
            rank: row.position,
            name: row.name,
            image: players.find((player) => player.id === row.playerId)?.image || '',
            played: row.played,
            wins: row.won,
            losses: row.lost,
            legs: row.difference,
            points: row.points,
        }));
    const venuesById = new Map(value.venues.map((venue) => [venue.id, venue]));
    const matches = (management.value.fixtures || []).reduce((rounds, match) => {
        const firstPlayer = publicPlayersById.get(match.playerIds?.[0]);
        const secondPlayer = publicPlayersById.get(match.playerIds?.[1]);
        if (firstPlayer == null || secondPlayer == null) return rounds;
        let round = rounds.find((item) => item.roundNumber === match.round);
        if (!round) {
            round = { roundNumber: match.round, round: match.roundLabel, date: match.dateTime.slice(0, 10), matches: [] };
            rounds.push(round);
        }
        round.matches.push([
            firstPlayer,
            secondPlayer,
            match.time,
            venuesById.get(match.venueId)?.name || '',
            match.table || '',
            match.status === 'scheduled' ? 'upcoming' : match.status,
        ]);
        return rounds;
    }, []);
    const registrationOpen = Boolean(management.value.registrationOpen);

    return {
        id: 'league_preview',
        isDraftPreview: true,
        status: registrationOpen ? 'Registration Open' : management.value.status === 'completed' ? 'Completed' : 'Registration Closed',
        registrationOpen,
        name: value.basic.name || t('createLeague.leagueFallback'),
        coverImage,
        coverCrop: value.basic.coverCrop || value.additional.coverCrop,
        tagline: description,
        official: false,
        countryCode: country === 'United Kingdom' ? 'gb' : '',
        startDate: formatDate(value.schedule.startDate, 'createLeague.fields.startDate'),
        endDate: formatDate(value.schedule.endDate, 'createLeague.fields.endDate'),
        country,
        location: [value.basic.city || primaryVenue?.city, country].filter(Boolean).join(', '),
        venueSummary: primaryVenue?.name || t('createLeague.venueFallback'),
        playerCount: approvedRegistrations.length,
        registeredCount: registrations.length,
        teamCount: null,
        format: value.format.format === 'round_robin' ? t('createLeague.roundRobin') : '',
        rounds: Number(value.format.rounds) || 0,
        gameType: value.format.gameType,
        entryFee: Number(value.format.entryFee) || 0,
        prizePool: Number(value.format.prizePool) || 0,
        currency: value.format.currency || DEFAULT_REGION.currency,
        acceptedPaymentMethods: value.format.acceptedPaymentMethods || [],
        draftDetails: {
            visibility: value.basic.visibility,
            seasonName: value.schedule.seasonName,
            registrationOpens: value.schedule.registrationStartDate ? formatDate(value.schedule.registrationStartDate, 'createLeague.fields.registrationOpens') : '',
            registrationCloses: value.schedule.registrationDeadline ? formatDate(value.schedule.registrationDeadline, 'createLeague.fields.registrationCloses') : '',
            matchDays: value.schedule.matchDays,
            matchStartTime: value.schedule.firstMatchTime,
            checkInTime: value.schedule.checkInTime,
            lastMatchTime: value.schedule.lastMatchTime,
            checkoutTime: value.schedule.checkoutTime,
            timezone: value.schedule.timezone,
            frequency: value.schedule.matchFrequency,
            breakWeeks: value.schedule.breakWeeks,
            ruleset: value.format.ruleset,
            raceTo: value.format.raceTo,
            pointsSystem: value.format.pointsSystem,
            registrationType: value.format.registrationType,
            joinApproval: t((value.basic.approvalRequired ?? value.format.approvalRequired) ? 'createLeagueUi.options.approvalRequired' : 'createLeagueUi.options.automaticApproval'),
            tags: value.basic.tags || value.additional.tags || [],
            email: value.additional.contactEmail,
            supportContact: value.additional.supportContact,
            streamUrl: value.additional.streamUrl,
            playerRequirements: value.additional.playerRequirements,
            refundPolicy: value.additional.refundPolicy,
            welcomeMessage: value.additional.welcomeMessage,
            dressType: value.additional.dressType,
            prizeNote: value.additional.prizeNotes,
            socialLinks: Object.entries(value.additional.socialLinks || {}).filter(([, url]) => url).map(([key, url]) => ({ label: t(`formOptions.${key}`), url })),
        },
        organizer: { name: organizerName, country, flag: country === 'United Kingdom' ? 'gb' : 'global', logo: '' },
        overview: {
            venues: value.venues.map((venue) => ({
                id: venue.id,
                name: venue.name,
                city: venue.city,
                country: venue.country || country,
                address: venue.address,
                lat: venue.lat,
                lng: venue.lng,
                tables: venue.tables,
                description: venue.description,
                image: venue.image || '',
            })),
            standings: standings.slice(0, 5),
            rules: value.additional.rules,
            documents: value.additional.documents,
        },
        players,
        standings,
        matches,
        news: { featured: { title: value.basic.name, description, image: coverImage }, articles: [] },
    };
});
const league = computed(() => isDraftPreview.value ? previewLeague.value : store.getters['leagueDetails/league']);
const loading = computed(() => isDraftPreview.value
    ? store.getters['createLeague/loading'] || store.getters['leagueManagement/loading'] || !league.value
    : store.getters['leagueDetails/loading']);
const error = computed(() => isDraftPreview.value
    ? store.getters['createLeague/error'] || store.getters['leagueManagement/error']
    : store.getters['leagueDetails/error']);
const tab = computed(() => ['overview', 'players', 'standings', 'matches'].includes(route.query.tab) ? route.query.tab : 'overview');
const components = { overview: LeagueOverview, players: LeaguePlayers, standings: LeagueStandings, matches: LeagueMatches };
const activeResource = computed(() => ['players', 'standings', 'matches'].includes(tab.value)
    ? (isDraftPreview.value ? null : store.getters[`leagueDetails/${tab.value}`])
    : null);
const fixtureResource = computed(() => isDraftPreview.value ? null : store.getters['leagueDetails/matches']);
const matchIndexResources = computed(() => isDraftPreview.value ? {} : store.getters['leagueDetails/matchIndexes']);
const matchRoundCounts = computed(() => isDraftPreview.value ? {} : store.getters['leagueDetails/roundCounts']);
const matchRoundCountsLoading = computed(() => isDraftPreview.value ? {} : store.getters['leagueDetails/roundCountsLoading']);
const matchRoundCountsErrors = computed(() => isDraftPreview.value ? {} : store.getters['leagueDetails/roundCountsErrors']);
const totalMatchCount = computed(() => isDraftPreview.value ? null : store.getters['leagueDetails/allMatchesTotal']);

function selectTab(value) { router.replace({ query: { ...route.query, tab: value } }) }
function changeResourcePage(value) {
    if (isDraftPreview.value || !['players', 'standings', 'matches'].includes(tab.value)) return;
    if (tab.value === 'matches') {
        const page = typeof value === 'object' ? value.page : value;
        const roundNumber = typeof value === 'object' ? value.roundNumber : activeResource.value?.query?.roundNumber;
        store.dispatch('leagueDetails/fetchMatches', { page, roundNumber });
        return;
    }
    const page = typeof value === 'object' ? value.page : value;
    store.dispatch(`leagueDetails/fetch${tab.value[0].toUpperCase()}${tab.value.slice(1)}`, { page });
}
function changeMatchesRound(roundNumber) {
    if (isDraftPreview.value) return;
    if (typeof roundNumber === 'object' && roundNumber.searchActive) return;
    const value = typeof roundNumber === 'object' ? roundNumber.roundNumber : roundNumber;
    store.dispatch('leagueDetails/fetchMatches', { page: 1, roundNumber: value });
}
function loadMatchIndex({ roundNumber }) {
    if (isDraftPreview.value) return;
    store.dispatch('leagueDetails/fetchMatchIndex', { roundNumber });
}
function loadMatchRoundCounts(roundNumbers) {
    if (isDraftPreview.value) return;
    store.dispatch('leagueDetails/fetchRoundCounts', { roundNumbers });
}
function retryResource(request = {}) {
    if (isDraftPreview.value || !['players', 'standings', 'matches'].includes(tab.value)) return;
    if (tab.value === 'matches' && request.kind === 'index') {
        store.dispatch('leagueDetails/fetchMatchIndex', { roundNumber: request.roundNumber });
        return;
    }
    if (tab.value === 'matches' && request.kind === 'count') {
        store.dispatch('leagueDetails/fetchRoundCounts', { roundNumbers: [request.roundNumber] });
        return;
    }
    if (tab.value === 'matches') {
        store.dispatch('leagueDetails/fetchMatches', {
            page: activeResource.value?.pagination?.currentPage || 1,
            roundNumber: activeResource.value?.query?.roundNumber ?? null,
        });
        return;
    }
    store.dispatch(`leagueDetails/fetch${tab.value[0].toUpperCase()}${tab.value.slice(1)}`, { page: activeResource.value?.pagination?.currentPage || 1 });
}

async function load() {
    if (isDraftPreview.value) {
        await store.dispatch('createLeague/ensureDraft');
        const sourceDraft = store.getters['createLeague/draft'];
        if (sourceDraft) await store.dispatch('leagueManagement/load', { id: 'draft-current', draft: sourceDraft });
        return;
    }
    store.dispatch('leagueDetails/fetch', String(route.params.leagueId));
}
watch(() => route.params.leagueId, load, { immediate: true });
</script>

<template>
    <div class="ld-page app-page">
        <CueArenaHeader v-model="search" prefix="ca" active-page="leagues" container-class="app-container" />
        <main>
            <section v-if="loading" class="app-container ld-state">{{ $t('leagueDetails.loading') }}</section>
            <section v-else-if="error" class="app-container ld-state">
                <h2>{{ $t('leagueDetails.errorTitle') }}</h2>
                <p>{{ error }}</p><button @click="load">{{ $t('common.actions.retry') }}</button></section>
            <template v-else-if="league">
                <LeagueHero :league="league" @copied="showNotice(t('competitionShare.linkCopied'))" />
                <LeagueTabs :active="tab" @select="selectTab" />
                <section class="app-container ld-content">
                    <component
                        :is="components[tab]"
                        :league="league"
                        :resource="activeResource"
                        :fixtures="fixtureResource"
                        :index-resource="matchIndexResources"
                        :round-counts="matchRoundCounts"
                        :round-counts-loading="matchRoundCountsLoading"
                        :round-counts-errors="matchRoundCountsErrors"
                        :total-match-count="totalMatchCount"
                        @page="changeResourcePage"
                        @round="changeMatchesRound"
                        @search="loadMatchIndex"
                        @rounds-visible="loadMatchRoundCounts"
                        @retry="retryResource"
                        @notice="showNotice"
                    />
                </section>
            </template>

</main><CueArenaFooter @notice="showNotice"/><CueArenaMobileNav/><AppToast :message="toast" show-icon/></div></template>
