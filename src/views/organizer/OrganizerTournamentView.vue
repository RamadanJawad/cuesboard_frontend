<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import EmptyState from '../../components/common/EmptyState.vue';
import { knownCounts } from '../../utils/knownCounts';
import TournamentBracket from '../../components/tournaments/TournamentBracket.vue';
import OrganizerTournamentHero from '../../components/organizer/OrganizerTournamentHero.vue';
import TournamentSubNav from '../../components/organizer/TournamentSubNav.vue';
import OrganizerCompetitionActionBar from '../../components/organizer/OrganizerCompetitionActionBar.vue';
import CompetitionShareLink from '../../components/common/CompetitionShareLink.vue';
import OrganizerRegistrationSummary from '../../components/organizer/OrganizerRegistrationSummary.vue';
import OrganizerManagementStatCard from '../../components/organizer/OrganizerManagementStatCard.vue';
import UpdateMatchScheduleDialog from '../../components/organizer/UpdateMatchScheduleDialog.vue';
import SetMatchScoreDialog from '../../components/organizer/SetMatchScoreDialog.vue';
import SetMatchWinnerDialog from '../../components/organizer/SetMatchWinnerDialog.vue';
import OrganizerMatchActionsMenu from '../../components/organizer/OrganizerMatchActionsMenu.vue';
import BracketShareDialog from '../../components/tournaments/BracketShareDialog.vue';
import { buildTournamentBracket } from '../../utils/tournamentBracket';
import { buildApiTournamentBracket } from '../../utils/apiDoubleEliminationBracket';
import { breakFormatLabelKey } from '../../constants/competitionForm';
import { apiConfig } from '../../services/api/config';
import { formatBilliardsRanking, normalizeBilliardsRanking } from '../../utils/playerRankings.js';
import { effectiveSubscription } from '../../utils/organizerPackages.js';
import { useLiveScoreSubscription } from '../../composables/useLiveScoreSubscription.js';
import '../../assets/styles/organizer-tournament-layout.css';
import '../../assets/styles/organizer-tournament-overview-premium.css';

const emit = defineEmits(['notice']);
const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, d, locale } = useI18n();
const currentUser = computed(() => store.getters['auth/currentUser']);
const organizerSubscriptions = computed(() => store.getters['organizerPackages/subscriptions'] || []);
const organizerSubscriptionsLoading = computed(() => store.getters['organizerPackages/subscriptionsLoading']);
const organizerSubscriptionsLoaded = computed(() => store.getters['organizerPackages/subscriptionsLoaded']);
const organizerSubscriptionsError = computed(() => store.getters['organizerPackages/subscriptionsError']);
const organizerSubscriptionsChecking = computed(() => organizerSubscriptionsLoading.value
  || store.getters['auth/status'] === 'checking'
  || (store.getters['auth/isAuthenticated'] && !organizerSubscriptionsLoaded.value && !organizerSubscriptionsError.value));
const currentOrganizerSubscription = computed(() => {
  const organizerId = currentUser.value?.organizer?.id;
  if (organizerId == null || !organizerSubscriptionsLoaded.value || organizerSubscriptionsLoading.value || organizerSubscriptionsError.value) return null;
  const subscriptions = organizerSubscriptions.value.filter((item) => (
    item?.organizer_id != null && String(item.organizer_id) === String(organizerId)
  ));
  return effectiveSubscription(subscriptions);
});
const canCustomizeBracketSeed = computed(() => currentOrganizerSubscription.value?.allow_use_customize_bracket_seed === true);
function safeFormattedDate(value) {
  if (value === null || value === undefined || value === '') return '';
  const raw = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw);
  return Number.isNaN(date.getTime()) ? '' : d(date, 'short');
}
function formattedTournamentDateRange(value) {
  const explicitRange = String(value?.dateRange || '').trim();
  if (explicitRange) return explicitRange;
  const dates = [safeFormattedDate(value?.startAt), safeFormattedDate(value?.endAt)].filter(Boolean);
  return dates.join(' – ') || t('common.status.unavailable');
}
const storedData = computed(() => store.getters['organizer/data']);
const cachedTournament = computed(() => (store.getters['organizer/tournamentItems'] || [])
  .find((item) => String(item.id) === String(route.params.id)) || null);
const apiTournament = computed(() => store.getters['organizer/tournamentDetailId'] === String(route.params.id)
  ? store.getters['organizer/tournamentDetail']
  : null);
const apiMatchGenerated = computed(() => {
  const value = apiTournament.value?.is_match_generated ?? apiTournament.value?.isMatchGenerated;
  return value === true || value === 1 || value === '1';
});
const detailLoading = computed(() => store.getters['organizer/tournamentDetailLoading']);
const detailError = computed(() => store.getters['organizer/tournamentDetailError']);
const detailWaitExpired = ref(false);
let detailWaitTimer;
const competitionMatches = computed(() => store.getters['organizer/competitionMatches'][String(route.params.id)] || null);
const competitionMatchesLoading = computed(() => store.getters['organizer/competitionMatchesLoadingId'] === String(route.params.id));
const competitionMatchesError = computed(() => {
  const error = store.getters['organizer/competitionMatchesError'];
  return error?.id === String(route.params.id) ? error.message : null;
});
const seedingRegistrationsPage = computed(() => store.getters['registrations/seedingRegistrationsPage'](route.params.id));
const emptyTournamentWorkspace = {
  organizer: { name: '' },
  organizerTournaments: [],
  tournaments: [],
  tournamentDetails: {},
  organizerTournamentStatus: {},
  tournamentStatus: {},
  tournamentDraft: null,
  venues: [],
  players: [],
  tournament: { registrations: [], matches: [], activity: [], venueIds: [] },
};
const data = computed(() => {
  const summary = cachedTournament.value;
  const [summaryCity = '', ...summaryCountryParts] = String(summary?.location || '').split(',').map((part) => part.trim());
  const summaryCompetition = summary ? {
    id: summary.id,
    name: summary.title,
    cover: summary.cover,
    status: summary.organizerStatus,
    visibility: summary.visibility,
    start_date: summary.startAt,
    end_date: summary.endAt,
    city: summaryCity,
    country: { name: summaryCountryParts.join(', ') },
    game_type: summary.gameType,
    discipline: summary.discipline,
    format: String(summary.format || '').toLowerCase().replaceAll(' ', '_'),
    max_players: summary.maxPlayers,
    players_count: summary.joinedPlayers,
    entry_fee: summary.entryFee,
    prize_pool: summary.prizePool,
    currency: summary.currency,
    race_to: summary.raceTo,
    rounds: summary.rounds,
    organizer: storedData.value?.organizer || { name: '' },
    primary_venue: summary.venueName ? { name: summary.venueName, city: summaryCity } : null,
    registration_status_counts: {},
  } : null;
  const competition = apiTournament.value || summaryCompetition;
  if (!competition) return storedData.value || emptyTournamentWorkspace;

  const id = String(competition.id);
  const venues = (competition.venues || []).map((venue) => ({
    ...venue,
    tables: venue.table_count ?? 0,
    country: venue.country?.name || '',
    isDefault: Boolean(venue.is_default),
  }));
  const primaryVenue = competition.primary_venue ? {
    ...competition.primary_venue,
    tables: competition.primary_venue.table_count ?? 0,
    country: competition.primary_venue.country?.name || '',
    isDefault: Boolean(competition.primary_venue.is_default),
  } : null;
  const location = [competition.city, competition.country?.name].filter(Boolean).join(', ');
  const formatLabels = { single_elimination: 'Single Elimination', double_elimination: 'Double Elimination', round_robin: 'Round Robin' };
  const statusKeys = ['pending', 'payment_link_sent', 'payment_under_review', 'approved', 'rejected', 'payment_rejected'];
  const counts = knownCounts(competition.registration_status_counts, [...statusKeys, 'total']) || {};
  const derivedJoinedPlayers = Object.hasOwn(counts, 'total')
    ? counts.total
    : statusKeys.every((key) => Object.hasOwn(counts, key))
      ? statusKeys.reduce((sum, key) => sum + counts[key], 0)
      : null;
  const item = {
    id,
    title: competition.name || '',
    coverTitle: competition.name || '',
    cover: competition.cover || '',
    startAt: competition.start_date || '',
    endAt: competition.end_date || '',
    location,
    overviewLocation: primaryVenue?.name || location,
    joinedPlayers: competition.players_count ?? competition.joined_players ?? derivedJoinedPlayers,
    maxPlayers: competition.max_players ?? null,
    gameType: competition.game_type || '',
    discipline: competition.discipline || '',
    format: formatLabels[competition.format] || String(competition.format || '').replaceAll('_', ' '),
    entryFee: competition.entry_fee == null ? '' : `${competition.entry_fee} ${competition.currency || ''}`.trim(),
    currency: competition.currency || '',
    status: competition.status || '',
    organizer: competition.organizer || { name: '' },
    description: competition.description || '',
    raceTo: competition.race_to ?? null,
    division: competition.division || '',
    ruleset: competition.ruleset || '',
    visibility: competition.visibility || '',
  };
  const details = {
    ...competition,
    format: formatLabels[competition.format] || String(competition.format || '').replaceAll('_', ' '),
    venueIds: venues.map((venue) => venue.id),
    venue: primaryVenue,
    registrationOpens: competition.registration_start_date || '',
    registrationCloses: competition.registration_deadline || '',
    registrationRules: {
      approvalMethod: competition.approval_required == null
        ? ''
        : competition.approval_required ? 'Manual approval' : 'Automatic approval',
      paymentRequired: competition.entry_fee == null || competition.entry_fee === ''
        ? ''
        : Number(competition.entry_fee) > 0 ? 'Yes' : 'No',
      registrationOpens: competition.registration_start_date || '',
      registrationCloses: competition.registration_deadline || '',
      playerEligibility: competition.player_requirements || '',
      maxPlayers: competition.max_players ?? '',
    },
    registrationSummary: (() => {
      const has = (key) => Object.hasOwn(counts, key);
      if (!statusKeys.some(has)) return null;
      const total = has('total') ? Number(counts.total)
        : statusKeys.every(has) ? statusKeys.reduce((sum, key) => sum + Number(counts[key]), 0) : null;
      return {
        approved: has('approved') ? Number(counts.approved) : null,
        pending: has('pending') ? Number(counts.pending) : null,
        paid: has('payment_under_review') ? Number(counts.payment_under_review) : null,
        awaitingPayment: has('payment_link_sent') ? Number(counts.payment_link_sent) : null,
        total,
      };
    })(),
    schedule: (() => {
      const events = [
        ['check_in_time', 'checkInTime'],
        ['first_match_time', 'firstMatchTime'],
        ['last_match_time', 'lastMatchTime'],
        ['checkout_time', 'checkoutTime'],
      ].filter(([field]) => competition[field]).map(([field, label]) => ({
        time: String(competition[field]).slice(0, 5),
        label: t(`competitionFields.${label}`),
      }));
      return competition.start_date && events.length ? [{
        date: competition.start_date,
        dayLabel: '',
        events,
      }] : [];
    })(),
    activity: [],
  };
  return {
    ...emptyTournamentWorkspace,
    organizer: competition.organizer || { name: '' },
    venues,
    organizerTournaments: [item],
    organizerTournamentStatus: { [id]: competition.status || '' },
    tournamentStatus: { [id]: competition.status || '' },
    tournamentDetails: { [id]: details },
    tournament: { registrations: [], matches: [], activity: [], venueIds: details.venueIds },
  };
});
const tab = computed(() => route.meta.tournamentTab || 'overview');
const isLondonSeedingPage = computed(() => tab.value === 'seeding' && route.params.id === 'organizer_london_masters');
const tournament = computed(() => {
  if (route.params.id === 'draft-current') {
    const draft = data.value.tournamentDraft;
    const formatKey = { single_elimination: 'singleElimination', double_elimination: 'doubleElimination', round_robin: 'roundRobin' }[draft.gameFormat.format];
    return { id: 'draft-current', title: draft.basic.name, cover: draft.basic.cover, coverCrop: draft.basic.coverCrop, startAt: draft.dateVenue.startDate, endAt: draft.dateVenue.endDate, joinedPlayers: 0, maxPlayers: Number(draft.gameFormat.maxPlayers) || 0, location: [draft.basic.city, draft.basic.country].filter(Boolean).join(', '), gameType: draft.gameFormat.discipline, organizer: { name: data.value.organizer.name }, status: 'draft', entryFee: `£${draft.gameFormat.entryFee}`, format: t(`formOptions.${formatKey || 'singleElimination'}`) };
  }
  const item = (data.value.organizerTournaments || []).find((record) => String(record.id) === String(route.params.id))
    || data.value.tournaments.find((record) => String(record.id) === String(route.params.id));
  if (!item) return null;
  const detail = data.value.tournamentDetails?.[item.id] || {};
  return {
    ...item,
    ...detail,
    registrationOpens: detail.registrationRules?.registrationOpens || detail.registrationOpens,
    registrationCloses: detail.registrationRules?.registrationCloses || detail.registrationCloses,
    maxPlayers: detail.maxPlayers != null && detail.maxPlayers !== '' ? detail.maxPlayers : item.maxPlayers ?? null,
    endAt: detail.endAt || item.endAt || '',
    status: data.value.organizerTournamentStatus?.[item.id] || data.value.tournamentStatus[item.id],
    entryFee: detail.entryFee != null && detail.entryFee !== '' ? detail.entryFee : item.entryFee ?? '',
    organizer: item.organizer || { name: data.value.organizer.name },
    format: detail.format || item.format || '',
  };
});
const liveScoreOverrides = ref({});
const scoreCompetitionIds = computed(() => {
  const isPublicPublished = String(tournament.value?.status || '').toLowerCase() === 'published'
    && String(tournament.value?.visibility || '').toLowerCase() === 'public'
    && !apiConfig.useMockApi;
  return isPublicPublished && ['matches', 'seeding'].includes(tab.value) && route.params.id && route.params.id !== 'draft-current'
    ? [String(route.params.id)]
    : [];
});

function resyncOrganizerMatches() {
  const id = String(route.params.id || '');
  if (!id || !scoreCompetitionIds.value.includes(id)) return Promise.resolve(null);
  return store.dispatch('organizer/loadTournamentMatches', { id }).catch(() => null);
}

useLiveScoreSubscription(scoreCompetitionIds, {
  onScore: (event) => {
    if (String(event.competitionId) !== String(route.params.id)) return;
    liveScoreOverrides.value = { ...liveScoreOverrides.value, [String(event.matchId)]: { ...event.score } };
  },
  onReconnect: resyncOrganizerMatches,
});

watch(() => route.params.id, () => { liveScoreOverrides.value = {}; });

function displayOrganizerMatchScore(match) {
  const score = liveScoreOverrides.value[String(match.id)];
  return score ? `${score.player_1}–${score.player_2}` : match.score;
}
const tournamentDetails = computed(() => data.value.tournamentDetails?.[tournament.value?.id] || {});
const overviewDetailsLoaded = computed(() => route.params.id === 'draft-current'
  || Boolean(apiTournament.value)
  || Object.keys(tournamentDetails.value).length > 0);
const overviewDetailsLoading = computed(() => detailLoading.value && !overviewDetailsLoaded.value);
const overviewDetailsError = computed(() => (detailError.value || (detailWaitExpired.value ? t('tournamentLoadState.timeout') : ''))
  && !overviewDetailsLoaded.value);
const isDoubleEliminationTournament = computed(() => String(
  competitionMatches.value?.competition?.format || tournament.value?.format || '',
).toLowerCase().includes('double'));
const apiDoubleBracket = computed(() => {
  if (!isDoubleEliminationTournament.value || !competitionMatches.value?.matches?.length) return null;
  return buildApiTournamentBracket(competitionMatches.value.matches, {
    format: competitionMatches.value.competition?.format || tournament.value?.format,
  });
});
const isRoundRobin = computed(() => String(tournament.value?.format || '').trim().toLowerCase().replace(/[\s-]+/g, '_') === 'round_robin');
const roundCount = computed(() => tournament.value?.rounds ?? tournamentDetails.value.rounds ?? tournamentDetails.value.roundRobinRules?.roundsPerGroup ?? null);
const roundRobinPoints = computed(() => {
  const source = tournament.value?.points_system ?? tournament.value?.pointsSystem ?? tournamentDetails.value.points_system ?? tournamentDetails.value.pointsSystem ?? tournamentDetails.value.roundRobinRules?.pointsSystem;
  const values = {};
  if (source && typeof source === 'object') {
    const aliases = { win: ['win', 'wins'], draw: ['draw', 'draws', 'tie', 'ties'], loss: ['loss', 'losses'] };
    for (const [kind, keys] of Object.entries(aliases)) {
      const key = keys.find((candidate) => source[candidate] !== undefined && source[candidate] !== null && source[candidate] !== '');
      if (key) values[kind] = source[key];
    }
  } else if (typeof source === 'string') {
    for (const match of source.matchAll(/(win|wins|draw|draws|tie|ties|loss|losses)\s*[:=]\s*(-?\d+(?:\.\d+)?)/gi)) {
      const key = match[1].toLowerCase();
      values[key.startsWith('win') ? 'win' : key.startsWith('draw') || key.startsWith('tie') ? 'draw' : 'loss'] = match[2];
    }
  }
  return [
    ['win', t('organizer.roundRobin.pointsWin')],
    ['draw', t('organizer.roundRobin.pointsDraw')],
    ['loss', t('organizer.roundRobin.pointsLoss')],
  ].filter(([key]) => values[key] !== undefined).map(([key, label]) => ({ key, label, value: values[key] }));
});
const competitionSettingRows = computed(() => {
  const details = tournamentDetails.value;
  const valueOrNull = (value) => value === null || value === undefined || value === '' ? null : value;
  const registrationType = details.registration_type || details.registrationType;
  const visibility = details.visibility;
  const prizePool = details.prize_pool ?? details.prizePool;
  return [
    { key: 'gameType', icon: 'org-trophy', value: details.game_type || details.gameType || tournament.value?.gameType },
    { key: 'discipline', icon: 'org-eight-ball', value: details.discipline },
    { key: 'format', icon: 'org-bracket', value: details.format || tournament.value?.format },
    { key: 'ruleset', icon: 'org-document', value: details.ruleset },
    { key: 'raceTo', icon: 'org-trophy', value: details.race_to ?? details.raceTo },
    { key: 'division', icon: 'org-users', value: details.division },
    { key: 'breakFormat', icon: 'org-bracket', value: details.break_format ?? details.breakFormat },
    { key: 'handicap', icon: 'org-settings', value: details.handicap === true ? t('formOptions.yes') : details.handicap === false ? t('formOptions.no') : null },
    { key: 'registrationType', icon: 'org-user-check', value: registrationType ? t(`formOptions.${registrationType === 'invite_only' ? 'inviteOnly' : registrationType}`) : null },
    { key: 'visibility', icon: 'org-eye', value: visibility ? t(`formOptions.${visibility === 'public' ? 'visible' : visibility}`) : null },
    { key: 'timeZone', icon: 'org-clock', value: details.timezone ?? details.timeZone },
    { key: 'prizePool', icon: 'org-coin', value: prizePool == null || prizePool === '' ? null : `${prizePool} ${details.currency || ''}`.trim() },
  ].map((row) => {
    const value = valueOrNull(row.value);
    if (row.key === 'breakFormat' && value) {
      const labelKey = breakFormatLabelKey(value);
      if (labelKey) return { ...row, value: t(`formOptions.${labelKey}`) };
    }
    return { ...row, value };
  }).filter((row) => row.value !== null);
});
const competitionContentRows = computed(() => [
  ['playerRequirements', tournamentDetails.value.player_requirements ?? tournamentDetails.value.playerRequirements],
  ['rules', tournamentDetails.value.rules],
  ['refundPolicy', tournamentDetails.value.refund_policy ?? tournamentDetails.value.refundPolicy],
  ['prizeNotes', tournamentDetails.value.prize_notes ?? tournamentDetails.value.prizeNotes],
  ['dressType', tournamentDetails.value.dress_type ?? tournamentDetails.value.dressType],
  ['welcomeMessage', tournamentDetails.value.welcome_message ?? tournamentDetails.value.welcomeMessage],
].filter(([, value]) => typeof value === 'string' && value.trim()).map(([key, value]) => ({ key, value })));
const competitionResources = computed(() => {
  const details = tournamentDetails.value;
  return {
    contactEmail: details.contact_email || details.contactEmail || '',
    supportContact: details.support_contact || details.supportContact || '',
    streamUrl: details.stream_url || details.streamUrl || '',
    socialLinks: Array.isArray(details.social_links) ? details.social_links.filter(Boolean) : Array.isArray(details.socialLinks) ? details.socialLinks.filter(Boolean) : [],
    tags: Array.isArray(details.tags) ? details.tags.filter((tag) => tag?.name) : [],
    documents: Array.isArray(details.documents) ? details.documents.filter((document) => document?.url) : [],
  };
});
const hasCompetitionResources = computed(() => Boolean(
  competitionResources.value.contactEmail || competitionResources.value.supportContact || competitionResources.value.streamUrl
  || competitionResources.value.socialLinks.length || competitionResources.value.tags.length || competitionResources.value.documents.length,
));
function startDetailWaitGuard() {
  clearTimeout(detailWaitTimer);
  detailWaitExpired.value = false;
  detailWaitTimer = setTimeout(() => {
    if (detailLoading.value && !apiTournament.value) detailWaitExpired.value = true;
  }, 10000);
}
watch(() => route.params.id, async (id) => {
  if (!id || id === 'draft-current') return;
  startDetailWaitGuard();
  try {
    await store.dispatch('organizer/loadTournamentDetails', { id, force: true });
  } catch {
    // The existing tournament data remains available if the refresh request fails.
  }
}, { immediate: true });
const preparingBracketPdf = ref(false);
const bracketPdfExportDate = ref('');
const previousDocumentTitle = ref('');
const bracketPrintStyle = ref(null);
const publicBracketShareAllowed = computed(() => {
  const status = String(apiTournament.value?.status || tournament.value?.status || '').toLowerCase();
  const visibility = String(apiTournament.value?.visibility || tournament.value?.visibility || '').toLowerCase();
  return !apiConfig.useMockApi && status === 'published' && ['public', 'unlisted'].includes(visibility);
});
const bracketShareDisabledReason = computed(() => publicBracketShareAllowed.value ? '' : t('liveBracket.shareUnavailable'));
const liveBracketUrl = computed(() => {
  const id = tournament.value?.id || route.params.id;
  if (!id || id === 'draft-current') return '';
  return new URL(router.resolve({ name: 'live-bracket', params: { id: String(id) } }).href, window.location.origin).href;
});

function clearBracketPrintMode() {
  document.body.classList.remove('is-bracket-pdf-printing');
  bracketPrintStyle.value?.remove();
  bracketPrintStyle.value = null;
  if (previousDocumentTitle.value) document.title = previousDocumentTitle.value;
  previousDocumentTitle.value = '';
}

async function exportBracketPdf() {
  if (!bracketActionsReady.value || preparingBracketPdf.value || !route.params.id || route.params.id === 'draft-current') return;
  preparingBracketPdf.value = true;
  try {
    const exportRoot = document.querySelector('.org-bracket-pdf-export');
    const canvas = document.querySelector('.org-bracket-pdf-canvas .tbracket__canvas');
    if (!exportRoot || !canvas) throw new Error('The tournament bracket is unavailable for export.');
    const bracketWidth = Math.max(Number.parseFloat(canvas.style.width) || 0, canvas.scrollWidth, canvas.getBoundingClientRect().width);
    const bracketHeight = Math.max(Number.parseFloat(canvas.style.height) || 0, canvas.scrollHeight, canvas.getBoundingClientRect().height);
    const pageWidth = Math.ceil(bracketWidth);
    const pageHeight = Math.ceil(bracketHeight + (tournamentBracket.value.eliminationType === 'double' ? 284 : 170));
    const pageStyle = document.createElement('style');
    pageStyle.dataset.bracketPrint = 'true';
    pageStyle.textContent = `@page bracket-export { size: ${pageWidth}px ${pageHeight}px; margin: 0; }\n@media print { html, body { width: ${pageWidth}px !important; height: ${pageHeight}px !important; max-width: none !important; max-height: none !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; } }`;
    bracketPrintStyle.value?.remove();
    bracketPrintStyle.value = pageStyle;
    document.head.append(pageStyle);
    previousDocumentTitle.value = document.title;
    const filenameId = String(tournament.value?.id || route.params.id).replace(/[^a-zA-Z0-9_-]/g, '-');
    document.title = `CueBoard-Tournament-${filenameId}-Bracket`;
    bracketPdfExportDate.value = new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date());
    document.body.classList.add('is-bracket-pdf-printing');
    await nextTick();
    window.print();
    window.setTimeout(clearBracketPrintMode, 1000);
  } catch {
    clearBracketPrintMode();
    emit('notice', t('liveBracket.exportFailed'));
  } finally {
    preparingBracketPdf.value = false;
  }
}
onMounted(() => window.addEventListener('afterprint', clearBracketPrintMode));
onBeforeUnmount(() => {
  clearTimeout(detailWaitTimer);
  window.removeEventListener('afterprint', clearBracketPrintMode);
  clearBracketPrintMode();
});
function loadSeedingRegistrations(id) {
  if (route.meta.tournamentTab !== 'seeding' || !id || id === 'draft-current') return Promise.resolve();
  return store.dispatch('registrations/fetchApprovedSeedingRegistrations', id).catch(() => {});
}
function loadSeedingSubscriptions(force = false) {
  if (route.meta.tournamentTab !== 'seeding' || !store.getters['auth/isAuthenticated']) return Promise.resolve(null);
  if (!force && (organizerSubscriptionsLoaded.value || organizerSubscriptionsLoading.value)) return Promise.resolve(null);
  return store.dispatch('organizerPackages/loadPrivate', 'subscriptions');
}
watch([() => route.meta.tournamentTab, () => route.params.id], ([currentTab, id]) => {
  if (currentTab !== 'seeding' || !id || id === 'draft-current') return;
  loadSeedingRegistrations(id);
});
watch([() => route.meta.tournamentTab, () => route.params.id, () => store.getters['auth/isAuthenticated'], () => store.getters['auth/sessionIdentity']], () => {
  void loadSeedingSubscriptions();
}, { immediate: true });
function loadTournamentMatches(id) {
  if (!['matches', 'seeding'].includes(route.meta.tournamentTab) || !id || id === 'draft-current') return Promise.resolve();
  return store.dispatch('organizer/loadTournamentMatches', { id }).catch(() => {});
}
watch([() => route.meta.tournamentTab, () => route.params.id], ([currentTab, id]) => {
  if (!['matches', 'seeding'].includes(currentTab) || !id || id === 'draft-current') return;
  loadTournamentMatches(id);
}, { immediate: true });
onMounted(() => {
  loadSeedingRegistrations(route.params.id);
});
async function retryTournamentMatches() {
  await loadTournamentMatches(route.params.id);
}
async function retryTournamentDetails() {
  startDetailWaitGuard();
  try {
    await store.dispatch('organizer/loadTournamentDetails', { id: route.params.id, force: true });
  } catch {
    // Keep the request error visible for another retry.
  }
}
const isRoundRobinSeedingPage = computed(() => tab.value === 'seeding' && Boolean(tournamentDetails.value.roundRobinRules));
const canCustomizeSeedingOrder = computed(() => isRoundRobinSeedingPage.value || canCustomizeBracketSeed.value);
const isTournamentSpecificSeedingPage = computed(() => isLondonSeedingPage.value || isRoundRobinSeedingPage.value);
const matchManagement = computed(() => tournamentDetails.value.matchManagement || null);
const matchesForTournament = computed(() => {
  const matches = competitionMatches.value?.matches ?? matchManagement.value?.matches ?? data.value.tournament.matches;
  const bracketMatchById = new Map((apiDoubleBracket.value?.matches || []).map((match) => [String(match.id), match]));
  return matches.map((match) => {
    const bracketMatch = bracketMatchById.get(String(match.id));
    return {
      ...match,
      ...(bracketMatch ? {
        bracketType: bracketMatch.bracketType,
        bracketRoundTitle: bracketMatch.bracketRoundTitle,
        roundKey: bracketMatch.bracketRoundKey,
      } : { roundKey: match.roundKey || roundKeyFromApi(match.round_type || match.round) }),
    };
  });
});
const playerManagement = computed(() => tournamentDetails.value.playerManagement || {});
const registrations = computed(() => data.value.tournament.registrations);
const venues = computed(() => data.value.venues);
const eventVenues = computed(() => (tournamentDetails.value.venueIds || data.value.tournament?.venueIds || []).map((id) => venues.value.find((venue) => String(venue.id) === String(id))).filter(Boolean));
const scheduleVenues = computed(() => eventVenues.value.filter((venue) => {
  const active = venue.is_active ?? venue.active ?? true;
  const capacity = Number(venue.table_count ?? venue.tableCount ?? venue.tables ?? 0);
  return active === true || active === 1 || active === '1' ? capacity > 0 : false;
}));
const registrationRuleRows = computed(() => {
  const rules = tournamentDetails.value.registrationRules || {};
  return [
    { key: 'approvalMethod', icon: 'org-user-check', value: rules.approvalMethod },
    { key: 'paymentRequired', icon: 'org-card', value: rules.paymentRequired },
    { key: 'registrationOpens', icon: 'org-calendar', value: rules.registrationOpens },
    { key: 'registrationCloses', icon: 'org-calendar', value: rules.registrationCloses },
    { key: 'playerEligibility', icon: 'org-document', value: rules.playerEligibility },
    { key: 'maxPlayers', icon: 'org-users', value: rules.maxPlayers },
    { key: 'waitlist', icon: 'org-bracket', value: rules.waitlist },
  ];
});
const configuredRegistrationRuleRows = computed(() => registrationRuleRows.value.filter((row) => (
  row.value !== null && row.value !== undefined && row.value !== ''
)));
const selectedPlayers = ref([]);
const playerQuery = ref('');
const approvalFilter = ref('all');
const paymentFilter = ref('all');
const seedFilter = ref('all');
const seedingMode = ref('international');
const seedDraft = reactive({});
const seedingOrder = ref([]);
const seedingByeSlotPositions = ref([]);
const draggedSeedingRegistrationId = ref(null);
const draggedSeedingByeSlot = ref(null);
const dragTargetRegistrationId = ref(null);
const roundFilter = ref('round16');
const scheduleMatchId = ref(null);
const scheduleSaving = ref(false);
const scheduleError = ref('');
const scheduleFieldErrors = ref({});
const scheduleMatch = computed(() => matchesForTournament.value.find((match) => String(match.id) === String(scheduleMatchId.value)) || null);
const scoreDialogMatch = ref(null);
const scoreDialogInitialScore = ref({ player_1_score: '', player_2_score: '' });
const scoreDialogRevision = ref(null);
const scoreDialogIdempotencyKey = ref('');
const scoreDialogLoading = ref(false);
const scoreDialogSaving = ref(false);
const scoreDialogError = ref('');
const winnerMatchId = ref(null);
const winnerSaving = ref(false);
const winnerError = ref('');
const winnerMatch = computed(() => matchesForTournament.value.find((match) => String(match.id) === String(winnerMatchId.value)) || null);
const generated = ref(false);
const generatingBracket = ref(false);
const bracketLocked = computed(() => !isRoundRobinSeedingPage.value && (
  generated.value || apiMatchGenerated.value || tournamentDetails.value.is_match_generated === true
  || tournamentDetails.value.is_match_generated === 1 || tournamentDetails.value.is_match_generated === '1'
  || Boolean(matchManagement.value?.matches?.length) || Boolean(competitionMatches.value?.matches?.length)
));
watch([() => tournament.value?.maxPlayers, () => tournament.value?.format], () => { generated.value = false; });

const countByApproval = (status) => registrations.value.filter((item) => status === 'all' || item.approvalStatus === status).length;
const countByPayment = (status) => registrations.value.filter((item) => status === 'all' || item.paymentStatus === status).length;
const approvedRegistrations = computed(() => registrations.value.filter((item) => item.approvalStatus === 'approved'));
const sourceSeedingRosterRows = computed(() => isTournamentSpecificSeedingPage.value
  ? (tournamentDetails.value.seedingPlayers || [])
  : seedingRegistrationsPage.value.items);
const seedingBracketSize = computed(() => {
  const count = seedingRosterRows.value.length;
  return count ? 2 ** Math.ceil(Math.log2(Math.max(2, count))) : Math.max(2, Number(tournament.value?.maxPlayers) || 8);
});
const seedingRosterRows = computed(() => {
  const rows = sourceSeedingRosterRows.value;
  const positions = new Map(seedingOrder.value.map((id, index) => [String(id), index]));
  return rows.slice().sort((left, right) => {
    const leftPosition = positions.get(String(left.id));
    const rightPosition = positions.get(String(right.id));
    if (leftPosition === undefined && rightPosition === undefined) return 0;
    if (leftPosition === undefined) return 1;
    if (rightPosition === undefined) return -1;
    return leftPosition - rightPosition;
  });
});
const tournamentHero = computed(() => {
  const page = seedingRegistrationsPage.value;
  if (tab.value !== 'seeding' || !page.pagination || page.loading || page.error) return tournament.value;
  const registeredPlayerCount = seedingRosterRows.value.filter((registration) => (
    !registration.isBye && !registration.player?.isBye && !registration.registration?.isBye
  )).length;
  return { ...tournament.value, joinedPlayers: registeredPlayerCount };
});
watch(() => route.params.id, () => { seedingOrder.value = []; }, { immediate: true });
watch(() => sourceSeedingRosterRows.value.map((row) => String(row.id)).join('|'), () => {
  const currentIds = sourceSeedingRosterRows.value.map((row) => String(row.id));
  const currentSet = new Set(currentIds);
  const kept = seedingOrder.value.filter((id) => currentSet.has(String(id))).map(String);
  seedingOrder.value = [...kept, ...currentIds.filter((id) => !kept.includes(id))];
  generated.value = false;
}, { immediate: true });
watch([seedingBracketSize, () => seedingRosterRows.value.length], ([bracketSize, rosterCount]) => {
  if (isRoundRobinSeedingPage.value) {
    seedingByeSlotPositions.value = [];
    return;
  }
  const byeCount = Math.max(0, bracketSize - rosterCount);
  const retained = [...new Set(seedingByeSlotPositions.value)]
    .filter((position) => Number.isInteger(position) && position >= 0 && position < bracketSize)
    .slice(0, byeCount);
  // Start each opening match with the BYE in its second slot, while keeping
  // any organizer-selected slot positions when the roster size is unchanged.
  for (let position = 1; retained.length < byeCount && position < bracketSize; position += 2) {
    if (!retained.includes(position)) retained.push(position);
  }
  for (let position = 0; retained.length < byeCount && position < bracketSize; position += 1) {
    if (!retained.includes(position)) retained.push(position);
  }
  seedingByeSlotPositions.value = retained.sort((left, right) => left - right);
}, { immediate: true });
const seedingBracketSlots = computed(() => {
  const roster = seedingRosterRows.value;
  if (!roster.length || isRoundRobinSeedingPage.value) return roster.map((registration, orderIndex) => ({
    registration,
    player: getSeedingPlayer(registration),
    orderIndex,
    slotIndex: orderIndex,
    isBye: false,
  }));

  const slots = [];
  const byeSlots = new Set(seedingByeSlotPositions.value);
  let rosterIndex = 0;
  for (let slotIndex = 0; slotIndex < seedingBracketSize.value; slotIndex += 1) {
    if (byeSlots.has(slotIndex)) {
      const byeId = `bye-slot-${slotIndex + 1}`;
      slots.push({
        registration: { id: byeId, isBye: true },
        player: { id: byeId, name: t('organizer.pages.tournament.bye'), isBye: true },
        orderIndex: null,
        slotIndex,
        isBye: true,
      });
    } else {
      const registration = roster[rosterIndex];
      slots.push({ registration, player: getSeedingPlayer(registration), orderIndex: rosterIndex, slotIndex, isBye: false });
      rosterIndex += 1;
    }
  }
  return slots;
});
const roundRobinGroupsForSeeding = computed(() => {
  const rules = tournamentDetails.value.roundRobinRules;
  if (!isRoundRobinSeedingPage.value || !rules) return [];
  const groupNames = Array.from({ length: rules.groupCount }, (_, index) => String.fromCharCode(65 + index));
  const capacity = rules.groupCount * rules.playersPerGroup;
  const rows = seedingRosterRows.value.map((registration, index) => {
    const seed = index + 1;
    const seedIndex = Math.max(0, Math.min(capacity - 1, seed - 1));
    const band = Math.floor(seedIndex / rules.groupCount);
    const position = seedIndex % rules.groupCount;
    const groupIndex = band % 2 === 0 ? position : rules.groupCount - position - 1;
    return { registration, player: getSeedingPlayer(registration), seed, group: groupNames[groupIndex] };
  }).sort((left, right) => left.seed - right.seed);
  return groupNames.map((name) => {
    const players = rows.filter((row) => row.group === name).map((row, groupPosition) => ({ ...row, groupPosition }));
    return {
      name: `${t('organizer.roundRobin.group')} ${name}`,
      players,
      firstRoundFixtures: Array.from({ length: Math.floor(players.length / 2) }, (_, index) => [players[index * 2], players[(index * 2) + 1]]),
    };
  });
});
const roundRobinSeedRows = computed(() => roundRobinGroupsForSeeding.value.flatMap((group) => group.players.map((row) => ({
  ...row,
  group: group.name,
  pairNumber: Math.floor(row.groupPosition / 2) + 1,
  pairSlot: row.groupPosition % 2,
}))));
const seedingTableRows = computed(() => {
  const rows = isRoundRobinSeedingPage.value
    ? roundRobinSeedRows.value
    : seedingBracketSlots.value.map((slot, slotIndex) => ({ ...slot, slotIndex, pairNumber: Math.floor(slotIndex / 2) + 1, pairSlot: slotIndex % 2, group: '' }));
  const query = playerQuery.value.trim().toLowerCase();
  return rows.filter((row) => !query || row.player.name.toLowerCase().includes(query));
});
const registrationSeed = (item) => seedDraft[item.playerId] ?? item.seed;
const filteredRegistrations = computed(() => registrations.value.filter((item) => approvalFilter.value === 'all' || item.approvalStatus === approvalFilter.value)
  .filter((item) => paymentFilter.value === 'all' || item.paymentStatus === paymentFilter.value)
  .filter((item) => seedFilter.value === 'all' || (seedFilter.value === 'seeded' ? Boolean(registrationSeed(item)) : !registrationSeed(item)))
  .filter((item) => {
    const query = playerQuery.value.trim().toLowerCase();
    if (!query) return true;
    const player = managedPlayer(item);
    return player.name.toLowerCase().includes(query) || player.club.toLowerCase().includes(query);
  }));
const playerStats = computed(() => {
  const summary = playerManagement.value.summary || {};
  const total = summary.total || registrations.value.length;
  const max = summary.max || tournament.value.maxPlayers;
  return [
    { key: 'totalRegistrations', value: total, max, pct: Math.round(total / Math.max(1, max) * 100), tone: 'gold', icon: 'org-users' },
    { key: 'approvedPlayers', value: summary.approved ?? countByApproval('approved'), pct: summary.approvedPct ?? Math.round(countByApproval('approved') / Math.max(1, total) * 100), tone: 'success', icon: 'org-check-circle' },
    { key: 'pendingPayment', value: summary.pendingPayment ?? countByPayment('pending'), pct: summary.pendingPaymentPct ?? Math.round(countByPayment('pending') / Math.max(1, total) * 100), tone: 'warning', icon: 'org-clock' },
    { key: 'rejected', value: summary.rejected ?? countByApproval('rejected'), pct: summary.rejectedPct ?? Math.round(countByApproval('rejected') / Math.max(1, total) * 100), tone: 'danger', icon: 'org-x-circle' },
    { key: 'checkedIn', value: summary.checkedIn ?? registrations.value.filter((item) => item.checkedIn).length, pct: summary.checkedInPct ?? Math.round(registrations.value.filter((item) => item.checkedIn).length / Math.max(1, total) * 100), tone: 'success', icon: 'org-pass-check' },
  ];
});
const hasPlayerFilters = computed(() => Boolean(playerQuery.value.trim()) || approvalFilter.value !== 'all' || paymentFilter.value !== 'all' || seedFilter.value !== 'all');
const matchRoundProgress = computed(() => {
  if (apiDoubleBracket.value) {
    return apiDoubleBracket.value.groups.flatMap((group) => group.rounds
      .filter((round) => round.matches.length > 0)
      .map((round) => {
        const total = round.matches.length;
        const completed = round.matches.filter((match) => match.status === 'completed').length;
        const active = round.matches.some((match) => ['inProgress', 'awaitingScore'].includes(match.status));
        return {
          roundKey: round.key,
          label: `${group.title} · ${round.title}`,
          bracketType: group.bracketType,
          total,
          completed,
          state: total > 0 && completed === total ? 'completed' : completed > 0 || active ? 'current' : 'upcoming',
        };
      }));
  }
  if (matchManagement.value?.roundProgress) return matchManagement.value.roundProgress.map((round) => {
    const listedMatches = matchesForTournament.value.filter((match) => match.roundKey === round.roundKey);
    const total = listedMatches.length || round.total;
    const completed = listedMatches.length ? listedMatches.filter((match) => match.status === 'completed').length : round.completed;
    return { ...round, total, completed, state: total > 0 && completed >= total ? 'completed' : completed > 0 ? 'current' : 'upcoming' };
  });
  return ['round16', 'quarterfinal', 'semifinal', 'final'].map((roundKey) => {
    const matches = matchesForTournament.value.filter((match) => match.roundKey === roundKey);
    const completed = matches.filter((match) => match.status === 'completed').length;
    return { roundKey, total: matches.length, completed, state: matches.length && completed === matches.length ? 'completed' : completed ? 'current' : 'upcoming' };
  });
});
function roundKeyFromApi(value) {
  const round = String(value || '').toLowerCase();
  if (/round.?of.?16|round16|last.?16/.test(round)) return 'round16';
  if (/quarter/.test(round)) return 'quarterfinal';
  if (/semi/.test(round)) return 'semifinal';
  if (/final/.test(round)) return 'final';
  return '';
}
watch(competitionMatches, (result) => {
  if (isDoubleEliminationTournament.value) return;
  const currentRound = roundKeyFromApi(result?.competition?.win_bracket_current_round);
  if (currentRound) roundFilter.value = currentRound;
}, { immediate: true });
watch(matchRoundProgress, (rounds) => {
  if (!isDoubleEliminationTournament.value || !rounds.length) return;
  if (!rounds.some((round) => round.roundKey === roundFilter.value)) {
    roundFilter.value = (rounds.find((round) => round.state === 'current') || rounds[0]).roundKey;
  }
}, { immediate: true });
const matchedRound = computed(() => matchesForTournament.value
  .filter((match) => match.roundKey === roundFilter.value)
  .sort((left, right) => Number(left.matchNumber || 0) - Number(right.matchNumber || 0)));
const quarterfinalMatches = computed(() => matchesForTournament.value.filter((match) => match.roundKey === 'quarterfinal'));
const tournamentStats = computed(() => {
  const completed = matchRoundProgress.value.reduce((sum, round) => sum + round.completed, 0);
  const total = matchRoundProgress.value.reduce((sum, round) => sum + round.total, 0);
  return {
    completed,
    total: total || matchesForTournament.value.length,
    pending: matchesForTournament.value.filter((match) => !match.isPlayer2Bye
      && !['completed', 'inProgress'].includes(match.status)
      && !(match.scheduledAt && match.venueId != null && match.table)).length,
    awaiting: matchesForTournament.value.filter((match) => match.status === 'awaitingScore').length,
    disputes: matchManagement.value?.disputes ?? matchesForTournament.value.filter((match) => match.status === 'disputed').length,
  };
});
const tableOverview = computed(() => {
  const baseline = matchManagement.value?.tableOverview || { inUse: 0, available: 0, unassigned: tournamentStats.value.pending, maintenance: 0 };
  if (competitionMatches.value?.matches) {
    const usedTables = new Set(matchesForTournament.value
      .filter((match) => !match.isPlayer2Bye && match.scheduledAt && match.venueId != null && match.table)
      .map((match) => `${match.venueId}:${match.table}`));
    const inUse = usedTables.size;
    const unassigned = tournamentStats.value.pending;
    const capacity = scheduleVenues.value.reduce((sum, venue) => sum + Number(venue.table_count ?? venue.tableCount ?? venue.tables ?? 0), 0);
    const maintenance = Number(baseline.maintenance || 0);
    return { ...baseline, inUse, unassigned, available: Math.max(0, capacity - inUse - maintenance) };
  }
  if (!matchManagement.value) return baseline;
  const inUse = matchesForTournament.value.filter((match) => Boolean(match.table)).length;
  const unassigned = tournamentStats.value.pending;
  const capacity = baseline.inUse + baseline.available + baseline.unassigned + baseline.maintenance;
  return { ...baseline, inUse, unassigned, available: Math.max(0, capacity - inUse - unassigned - baseline.maintenance) };
});
const matchTopSeeds = computed(() => matchManagement.value?.topSeeds?.map((id) => matchManagement.value.players.find((player) => player.id === id)).filter(Boolean) || bracketPlayers.value.slice(0, 4).map((registration) => ({ ...getMatchPlayer(registration.playerId), seed: registration.seed })));
const registrationSummary = computed(() => tournamentDetails.value.registrationSummary || (apiTournament.value
  ? { approved: null, pending: null, paid: null, awaitingPayment: null, total: null }
  : {
    approved: countByApproval('approved'),
    pending: countByApproval('pending'),
    paid: countByPayment('paid'),
    awaitingPayment: countByPayment('pending'),
    total: registrations.value.length,
  }));
const apiRegistrationStatusRows = computed(() => {
  const statusKeys = ['pending', 'payment_link_sent', 'payment_under_review', 'approved', 'rejected', 'payment_rejected'];
  const counts = knownCounts(apiTournament.value?.registration_status_counts, statusKeys);
  if (!counts) return null;
  const keys = Object.keys(counts);
  return keys.map((key) => ({
    key,
    value: Number(counts[key]),
    label: t(`registrationUi.status.${key}`),
    tone: key === 'approved' ? 'success' : key.includes('rejected') ? 'danger' : key === 'pending' ? 'warning' : 'info',
    icon: key === 'approved' ? 'org-check-circle' : key.includes('rejected') ? 'org-x-circle' : key === 'pending' ? 'org-clock' : 'org-card',
  }));
});
const registrationSummarySegments = computed(() => {
  const items = apiRegistrationStatusRows.value || (() => {
    const summary = registrationSummary.value;
    return [
      { key: 'approved', value: summary.approved, tone: 'success', icon: 'org-check-circle' },
      { key: 'pending', value: summary.pending, tone: 'warning', icon: 'org-clock' },
      { key: 'paid', value: summary.paid, tone: 'info', icon: 'org-card' },
      { key: 'awaitingPayment', value: summary.awaitingPayment, tone: 'danger', icon: 'org-alert' },
    ];
  })();
  const knownItems = items.filter((item) => item.value != null && Number.isFinite(Number(item.value)));
  const capacity = Number(tournament.value?.maxPlayers);
  const hasCapacity = tournament.value?.maxPlayers != null && Number.isFinite(capacity) && capacity > 0;
  const total = registrationSummary.value.total;
  const hasTotal = total != null && Number.isFinite(Number(total)) && Number(total) >= 0;
  const trackTotal = hasCapacity ? capacity : hasTotal ? Number(total) : null;
  if (trackTotal == null || trackTotal <= 0) return [];
  return knownItems.map((item) => ({ ...item, width: `${Number(item.value) / trackTotal * 100}%` }));
});
const registrationSummaryMetrics = computed(() => registrationSummarySegments.value.map((item) => ({
  ...item,
  label: item.label || t(`organizer.pages.tournament.${item.key}`),
  pct: item.value == null || registrationSummary.value.total == null
    ? null
    : Math.round(item.value / Math.max(1, registrationSummary.value.total) * 100),
})));
const tournamentSchedule = computed(() => Array.isArray(tournamentDetails.value.schedule)
  ? tournamentDetails.value.schedule.filter((day) => day && Array.isArray(day.events) && day.events.length)
  : []);
const tournamentBracket = computed(() => buildBracket());
const bracketMatchActions = computed(() => Object.fromEntries(matchesForTournament.value.map((match) => [String(match.id), {
  canView: String(match.apiStatus || '').toLowerCase() === 'in_progress',
  canContinue: canContinueScoring(match),
  canSchedule: canScheduleMatch(match),
  scheduleDisabledReason: canScheduleMatch(match) ? '' : matchScheduleUnavailableReason(match),
  canSetScore: canSetScore(match),
  showSetScore: canSetScore(match),
  setScoreDisabledReason: setScoreUnavailableReason(match),
}])));
const bracketFormatLabel = computed(() => {
  const format = String(tournamentBracket.value?.format || '').trim();
  const normalized = format.toLowerCase().replace(/[\s-]+/g, '_');
  if (normalized.includes('double')) return t('formOptions.doubleElimination');
  if (normalized === 'round_robin' || normalized.includes('roundrobin')) return t('formOptions.roundRobin');
  if (normalized.includes('single')) return t('formOptions.singleElimination');
  return format.replace(/[_-]+/g, ' ');
});
const bracketActionsReady = computed(() => {
  const groups = tournamentBracket.value?.groups || [];
  const rounds = groups.length
    ? groups.flatMap((group) => group.rounds || [])
    : tournamentBracket.value?.rounds || [];
  return bracketLocked.value && rounds.some((round) => round.matches?.length > 0);
});
const bracketPlayers = computed(() => approvedRegistrations.value.slice().sort((a, b) => numericSeed(a) - numericSeed(b)));

function getPlayer(id) { return data.value.players.find((player) => player.id === id); }
function getMatchPlayer(id) { return matchManagement.value?.players?.find((player) => player.id === id) || getPlayer(id) || {}; }
function getMatchPlayerForMatch(match, slot) {
  const player = match?.[`player${slot}`] || getMatchPlayer(match?.playerIds?.[slot - 1]);
  if (player && (player.name || player.full_name)) return { ...player, name: player.name || player.full_name };
  if (slot === 2 && match?.isPlayer2Bye) return { id: 'bye', name: t('organizer.pages.tournament.bye'), image: '', countryCode: '', seed: '' };
  return player || {};
}
function isMatchWinner(match, slot) {
  const player = getMatchPlayerForMatch(match, slot);
  return match?.winnerId != null && player?.id != null && String(match.winnerId) === String(player.id);
}
function getSeedingPlayer(registration) {
  const playerId = registration.playerId ?? registration.player?.id;
  const player = data.value.players.find((item) => String(item.id) === String(playerId)) || {};
  const registrationPlayer = registration.player || {};
  const country = registrationPlayer.country || (typeof registration.country === 'object' ? registration.country : null)
    || (typeof player.country === 'object' ? player.country : null) || {};
  const countryName = registration.countryName || registration.country_name
    || (typeof registration.country === 'string' ? registration.country : '')
    || country.name || (typeof player.country === 'string' ? player.country : '');
  const countryCode = registration.countryCode || registration.country_code || country.iso2 || player.countryCode || '';
  return {
    ...player,
    ...registrationPlayer,
    ...registration,
    countryName,
    countryShort: registration.countryShort || registration.country_short || country.iso3 || country.iso2 || player.countryShort || '',
    countryCode: String(countryCode).toLowerCase(),
    internationalRank: registration.internationalRank ?? registration.international_rank ?? registrationPlayer.international_rank ?? player.internationalRank ?? player.international_rank ?? null,
    cueArenaRank: registration.cueArenaRank ?? registration.cue_rank ?? registrationPlayer.cue_rank ?? registrationPlayer.cueArenaRank ?? player.cueArenaRank ?? player.cue_rank ?? null,
    billiardsRanking: normalizeBilliardsRanking(registration.billiardsRanking ?? registration.billiards_ranking ?? registrationPlayer.billiards_ranking ?? registrationPlayer.billiardsRanking ?? player.billiardsRanking ?? player.billiards_ranking),
    name: registration.name || registration.playerName || registrationPlayer.name || player.name || '',
    playerId: String(playerId ?? ''),
  };
}
function seedingPaymentStatus(registration) {
  if (registration?.isBye) return { label: '—', className: '' };
  if (registration.has_payment_proof) return { label: 'Proof submitted', className: 'is-info' };
  if (registration.payment_link_sent_at) return { label: 'Payment link sent', className: 'is-pending' };
  if (registration.payment_link_issued_at || registration.payment_link_prepared_at) return { label: 'Payment link issued', className: 'is-pending' };
  return { label: 'No proof', className: 'is-pending' };
}
function retrySeedingRegistrations() {
  return store.dispatch('registrations/fetchApprovedSeedingRegistrations', route.params.id).catch(() => {});
}
function seedingPlayerInitials(name = '') {
  return name.split(' ').filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}
function managedPlayer(registration) {
  const player = getPlayer(registration.playerId) || {};
  return {
    ...player,
    name: registration.playerName || player.name || '',
    club: registration.club || player.club || '',
    country: registration.country || player.country || '',
    countryCode: registration.countryCode || player.countryCode || 'gb',
    countryShort: registration.countryShort || String(registration.countryCode || player.countryCode || 'GB').slice(0, 3).toUpperCase(),
  };
}
function getVenue(id) { return venues.value.find((venue) => venue.id === id); }
function numericSeed(registration) { return Number(seedDraft[registration.playerId] ?? registration.seed) || 999; }
function openPage(target) { router.push({ name: `organizer-tournament${target === 'overview' ? '' : `-${target}`}`, params: { id: route.params.id } }); }
function editTournament() { router.push({ name: 'organizer-tournament-edit', params: { id: route.params.id } }); }
function showPlaceholder() { emit('notice', t('organizer.common.soon')); }
function viewPublic() {
  if (tournament.value?.id === 'draft-current') return showPlaceholder();
  router.push({ name: 'tournament-detail', params: { id: tournament.value.id } });
}
function toggleAll(event) { selectedPlayers.value = event.target.checked ? filteredRegistrations.value.map((item) => item.id) : []; }
function toggleSelected(id, checked) { selectedPlayers.value = checked ? [...new Set([...selectedPlayers.value, id])] : selectedPlayers.value.filter((value) => value !== id); }
function clearPlayerFilters() { playerQuery.value = ''; approvalFilter.value = 'all'; paymentFilter.value = 'all'; seedFilter.value = 'all'; }
function registrationTime(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
    : '';
}
function viewPlayer(registration) {
  const player = getPlayer(registration.playerId);
  if (player?.profileRoute) router.push(player.profileRoute);
  else emit('notice', t('organizer.common.soon'));
}
function exportPlayers() {
  const columns = ['Player', 'Club', 'Country', 'Registration Date', 'Entry Fee', 'Payment Status', 'Approval Status', 'Seed', 'Check In'];
  const rows = registrations.value.map((registration) => {
    const player = managedPlayer(registration);
    return [player.name, player.club, player.country, registration.registeredAt, registration.entryFee, registration.paymentStatus, registration.approvalStatus, registrationSeed(registration) || '', registration.checkedIn ? 'Yes' : 'No'];
  });
  const csv = [columns, ...rows].map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${tournament.value.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}-players.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
async function bulkUpdate(field, value) {
  const ids = new Set(selectedPlayers.value);
  if (!ids.size) { emit('notice', t('organizer.pages.tournament.noRegistrations')); return; }
  const updated = registrations.value.map((item) => ids.has(item.id) ? { ...item, [field]: value } : item);
  await store.dispatch('organizer/updateRegistrations', updated);
  selectedPlayers.value = [];
  emit('notice', t('organizer.tournamentExtras.requestStatus'));
}
async function approveSelected(value) { await bulkUpdate('approvalStatus', value); }
async function paymentSelected() { await bulkUpdate('paymentStatus', 'paymentSent'); }
async function resendPayment() { await bulkUpdate('paymentStatus', 'paymentSent'); }
async function setSeedSelected() {
  const selected = registrations.value.filter((item) => selectedPlayers.value.includes(item.id));
  let nextSeed = Math.max(0, ...registrations.value.map((item) => Number(item.seed) || 0)) + 1;
  const updated = registrations.value.map((item) => selectedPlayers.value.includes(item.id) ? { ...item, seed: nextSeed++ } : item);
  await store.dispatch('organizer/updateRegistrations', updated);
  if (selected.length) selectedPlayers.value = [];
  emit('notice', t('organizer.pages.tournament.seedsSaved'));
}
async function toggleCheckin(registration) {
  const updated = registrations.value.map((item) => item.id === registration.id ? { ...item, checkedIn: !item.checkedIn } : item);
  await store.dispatch('organizer/updateRegistrations', updated);
  emit('notice', t('organizer.tournamentExtras.checkedIn'));
}
function autoSeed(mode = seedingMode.value) {
  seedingMode.value = mode;
  let ordered = seedingRosterRows.value.slice();
  if (mode === 'international') ordered.sort((a, b) => (getSeedingPlayer(a)?.internationalRank || getPlayer(a.playerId)?.internationalRank || 999) - (getSeedingPlayer(b)?.internationalRank || getPlayer(b.playerId)?.internationalRank || 999));
  else if (mode === 'cueArena') ordered.sort((a, b) => (getSeedingPlayer(a)?.cueArenaRank || getPlayer(a.playerId)?.cueArenaRank || 999) - (getSeedingPlayer(b)?.cueArenaRank || getPlayer(b.playerId)?.cueArenaRank || 999));
  else ordered.sort(() => Math.random() - 0.5);
  ordered.forEach((registration, index) => { seedDraft[registration.playerId] = index + 1; });
}
function randomizeSeedingOrder() {
  if (bracketLocked.value || generatingBracket.value) return;
  const next = seedingRosterRows.value.map((registration) => String(registration.id));
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  if (!isRoundRobinSeedingPage.value) {
    const bracketSize = seedingBracketSize.value;
    const byeCount = Math.max(0, bracketSize - next.length);
    const shuffledSlots = Array.from({ length: bracketSize }, (_, index) => index);
    for (let index = shuffledSlots.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [shuffledSlots[index], shuffledSlots[swapIndex]] = [shuffledSlots[swapIndex], shuffledSlots[index]];
    }
    let nextByeSlots = shuffledSlots.slice(0, byeCount).sort((left, right) => left - right);
    const currentByeSlots = [...seedingByeSlotPositions.value].sort((left, right) => left - right);
    if (byeCount > 0 && byeCount < bracketSize
      && nextByeSlots.length === currentByeSlots.length
      && nextByeSlots.every((slot, index) => slot === currentByeSlots[index])) {
      nextByeSlots = nextByeSlots.map((slot) => (slot + 1) % bracketSize).sort((left, right) => left - right);
    }
    seedingByeSlotPositions.value = nextByeSlots;
  }
  seedingOrder.value = next;
  generated.value = false;
}
function swapSeedingRows(sourceId, targetId) {
  if (!canCustomizeSeedingOrder.value || bracketLocked.value || generatingBracket.value) return;
  const from = seedingOrder.value.indexOf(String(sourceId));
  const to = seedingOrder.value.indexOf(String(targetId));
  if (from < 0 || to < 0 || from === to) return;
  const next = seedingOrder.value.slice();
  [next[from], next[to]] = [next[to], next[from]];
  seedingOrder.value = next;
  generated.value = false;
}
function startSeedingRowDrag(event, row) {
  if (!canCustomizeSeedingOrder.value || bracketLocked.value || generatingBracket.value) return;
  const id = String(row.registration.id);
  draggedSeedingByeSlot.value = null;
  draggedSeedingRegistrationId.value = id;
  dragTargetRegistrationId.value = id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', id);
}
function startSeedingByeDrag(event, row) {
  if (!canCustomizeSeedingOrder.value || bracketLocked.value || generatingBracket.value) return;
  const slotIndex = row.slotIndex;
  draggedSeedingRegistrationId.value = null;
  draggedSeedingByeSlot.value = slotIndex;
  dragTargetRegistrationId.value = String(row.registration.id);
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', `bye-slot:${slotIndex}`);
}
function targetSeedingRowDrag(row) {
  if (!canCustomizeSeedingOrder.value || bracketLocked.value || generatingBracket.value) return;
  dragTargetRegistrationId.value = String(row.registration.id);
}
function moveByeToPlayerSlot(sourceSlot, targetSlot, targetPlayerId) {
  if (!canCustomizeSeedingOrder.value || bracketLocked.value || generatingBracket.value || sourceSlot === targetSlot
    || !seedingByeSlotPositions.value.includes(sourceSlot)
    || seedingByeSlotPositions.value.includes(targetSlot)) return;

  const sourcePlayerIndex = seedingOrder.value.indexOf(String(targetPlayerId));
  if (sourcePlayerIndex < 0) return;

  const nextByeSlots = seedingByeSlotPositions.value
    .filter((position) => position !== sourceSlot)
    .concat(targetSlot)
    .sort((left, right) => left - right);
  // Move only the player under the drop target into the BYE's former slot.
  // This leaves every other player's matchup unchanged.
  const destinationPlayerIndex = sourceSlot - nextByeSlots.filter((position) => position < sourceSlot).length;
  const nextOrder = seedingOrder.value.slice();
  const [targetPlayer] = nextOrder.splice(sourcePlayerIndex, 1);
  nextOrder.splice(destinationPlayerIndex, 0, targetPlayer);
  seedingOrder.value = nextOrder;
  seedingByeSlotPositions.value = nextByeSlots;
  generated.value = false;
}
function moveByeByKeyboard(row, direction) {
  if (!canCustomizeSeedingOrder.value || bracketLocked.value || generatingBracket.value) return;
  const sourceSlot = row.slotIndex;
  let targetSlot = sourceSlot + direction;
  while (targetSlot >= 0 && targetSlot < seedingBracketSize.value && seedingByeSlotPositions.value.includes(targetSlot)) targetSlot += direction;
  if (targetSlot >= 0 && targetSlot < seedingBracketSize.value) {
    const targetPlayer = seedingBracketSlots.value[targetSlot];
    if (targetPlayer && !targetPlayer.isBye) moveByeToPlayerSlot(sourceSlot, targetSlot, targetPlayer.registration.id);
  }
}
function dropSeedingRow(event, row) {
  event.preventDefault();
  if (!canCustomizeSeedingOrder.value || bracketLocked.value || generatingBracket.value) {
    endSeedingRowDrag();
    return;
  }
  if (draggedSeedingByeSlot.value !== null) {
    if (!row.isBye) moveByeToPlayerSlot(draggedSeedingByeSlot.value, row.slotIndex, row.registration.id);
  } else if (!row.isBye) {
    const sourceId = draggedSeedingRegistrationId.value || event.dataTransfer.getData('text/plain');
    swapSeedingRows(sourceId, row.registration.id);
  }
  draggedSeedingRegistrationId.value = null;
  draggedSeedingByeSlot.value = null;
  dragTargetRegistrationId.value = null;
}
function endSeedingRowDrag() {
  draggedSeedingRegistrationId.value = null;
  draggedSeedingByeSlot.value = null;
  dragTargetRegistrationId.value = null;
}
function moveSeedingRowByKeyboard(row, direction) {
  const index = seedingOrder.value.indexOf(String(row.registration.id));
  const target = Math.max(0, Math.min(seedingOrder.value.length - 1, index + direction));
  if (index >= 0) swapSeedingRows(row.registration.id, seedingOrder.value[target]);
}
function seedingRowOrderLabel(row) {
  return t('organizer.pages.tournament.matchPair', { number: row.pairNumber });
}
function seedingRowDragLabel(row) {
  return t('organizer.pages.tournament.movePlayer', { player: row.player.name });
}
function buildBracketFromApiMatches(result) {
  const matches = Array.isArray(result?.matches) ? result.matches : [];
  if (!matches.length) return null;
  return buildApiTournamentBracket(matches, { format: result.competition?.format || tournament.value?.format || 'Single Elimination' });
}
function apiBracketHasHydratedSeedingPlayers(bracket) {
  const expectedIds = seedingRosterRows.value
    .map((registration) => registration.playerId ?? registration.player?.id)
    .filter((id) => id != null)
    .map(String);
  if (!expectedIds.length) return true;

  const bracketPlayers = (bracket?.matches || [])
    .flatMap((match) => match.players || [])
    .filter((player) => player && !player.isBye);
  return expectedIds.every((id) => bracketPlayers.some((player) => (
    String(player.id ?? player.playerId ?? '') === id
    && String(player.name || player.full_name || '').trim()
  )));
}
function buildBracket(markGenerated = bracketLocked.value) {
  if (markGenerated && !isRoundRobinSeedingPage.value && competitionMatches.value?.matches?.length) {
    const apiBracket = buildBracketFromApiMatches(competitionMatches.value);
    if (apiBracket && apiBracketHasHydratedSeedingPlayers(apiBracket)) return apiBracket;
  }
  const slots = seedingBracketSlots.value;
  const players = slots.map((slot, index) => {
    if (slot.isBye) return { id: `bye-slot-${index + 1}`, name: 'BYE', isBye: true, seed: index + 1 };
    const { registration, player } = slot;
    return {
      id: registration.playerId ?? registration.player?.id,
      name: player.name || registration.playerName || '',
      country: player.countryCode || 'gb',
      image: player.image || '',
      seed: index + 1,
    };
  });
  return buildTournamentBracket({
    size: seedingBracketSize.value,
    format: tournament.value?.format || 'Single Elimination',
    players,
    pairConsecutive: true,
    results: tournamentDetails.value.bracketMatches || [],
    generated: markGenerated,
    dates: tournamentDetails.value.bracketDates || [],
  });
}
function bracketRoundType(match) {
  const round = String(match.round || '').trim().toLocaleLowerCase();
  if (round === 'final') return 'final';
  if (round.includes('semi')) return 'semi_final';
  if (round.includes('quarter')) return 'quarter_final';
  const roundOf = round.match(/round\s+of\s+(\d+)/);
  if (roundOf) return `round_of_${roundOf[1]}`;
  return round
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}
function generateMatchesPayload(bracket) {
  const advancingGroup = bracket.groups.find((group) => group.bracketType === 'single' || group.bracketType === 'winners');
  const losersGroup = bracket.groups.find((group) => group.bracketType === 'losers');
  const firstRoundMatches = advancingGroup?.rounds[0]?.matches || [];
  const prepared = firstRoundMatches.map((match) => {
    let [player1, player2] = match.players || [];
    const hasPlayer = (player) => Boolean(player && !player.isBye && (player.id || player.playerId));
    if (player1?.isBye && hasPlayer(player2)) [player1, player2] = [player2, player1];
    if (!hasPlayer(player1)) return null;
    return { match, player1, player2 };
  }).filter(Boolean);
  const matchNumberById = new Map(prepared.map(({ match }, index) => [String(match.id), index + 1]));
  const nextMatchNumberById = new Map((advancingGroup?.rounds[1]?.matches || [])
    .map((match, index) => [String(match.id), prepared.length + index + 1]));
  const isDoubleElimination = Boolean(losersGroup);
  const winnerBracketMatchCount = (advancingGroup?.rounds || [])
    .reduce((total, round) => total + round.matches.length, 0);
  const loserNextMatchNumberById = new Map((losersGroup?.rounds[0]?.matches || [])
    .map((match, index) => [String(match.id), winnerBracketMatchCount + index + 1]));
  return prepared.map(({ match, player1, player2 }, index) => {
    const payload = {
      match_number: index + 1,
      round_number: Number(match.roundIndex || 0) + 1,
      round_type: bracketRoundType(match),
      player_1_id: player1.id ?? player1.playerId,
      is_player_2_bye: Boolean(player2?.isBye || !player2 || !(player2.id || player2.playerId)),
    };
    if (player2 && !player2.isBye && (player2.id || player2.playerId)) {
      payload.player_2_id = player2.id ?? player2.playerId;
    }
    const nextMatchId = match.nextMatchId == null ? null : String(match.nextMatchId);
    const pairedSource = nextMatchId
      ? firstRoundMatches.find((candidate) => String(candidate.id) !== String(match.id)
        && String(candidate.nextMatchId || '') === nextMatchId)
      : null;
    const pairedNumber = pairedSource ? matchNumberById.get(String(pairedSource.id)) : null;
    if (pairedNumber) payload.winner_plays_against_winner_of_match_number = pairedNumber;
    const winnerNextMatchNumber = nextMatchNumberById.get(nextMatchId);
    if (winnerNextMatchNumber) payload.winner_next_match_number = winnerNextMatchNumber;
    if (isDoubleElimination) {
      const nextLoserMatchId = match.nextLoserMatchId == null ? null : String(match.nextLoserMatchId);
      const loserNextMatchNumber = loserNextMatchNumberById.get(nextLoserMatchId);
      if (loserNextMatchNumber) payload.loser_next_match_number = loserNextMatchNumber;
    }
    return payload;
  });
}
async function generateBracket() {
  if (bracketLocked.value || generatingBracket.value) return;
  if (!seedingRosterRows.value.length) {
    emit('notice', t('organizer.pages.tournament.noRegistrations'));
    return;
  }
  const bracket = buildBracket(true);
  const matches = generateMatchesPayload(bracket);
  if (!matches.length) {
    emit('notice', t('organizer.pages.tournament.noRegistrations'));
    return;
  }
  generatingBracket.value = true;
  try {
    const confirmation = await Swal.fire({
      title: t('organizer.pages.tournament.generateBracketConfirmTitle'),
      text: t('organizer.pages.tournament.generateBracketConfirmText', {
        matches: matches.length,
        byes: matches.filter((match) => match.is_player_2_bye).length,
      }),
      icon: 'question',
      iconColor: 'var(--accent-text)',
      showCancelButton: true,
      confirmButtonText: t('organizer.pages.tournament.generateBracketConfirm'),
      cancelButtonText: t('organizer.common.cancel'),
      reverseButtons: true,
      focusCancel: true,
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      buttonsStyling: false,
      customClass: {
        popup: 'org-generate-alert',
        icon: 'org-generate-alert__icon',
        title: 'org-generate-alert__title',
        htmlContainer: 'org-generate-alert__message',
        actions: 'org-generate-alert__actions',
        confirmButton: 'org-generate-alert__confirm',
        cancelButton: 'org-generate-alert__cancel',
      },
      preConfirm: async () => {
        try {
          return await store.dispatch('organizer/generateTournamentMatches', {
            id: String(tournament.value.id),
            matches,
          });
        } catch (error) {
          Swal.showValidationMessage(error instanceof Error ? error.message : t('organizer.pages.tournament.generateBracketError'));
          return false;
        }
      },
    });
    if (!confirmation.isConfirmed) return;
    generated.value = true;
    await loadTournamentMatches(String(tournament.value.id));
    emit('notice', t('organizer.pages.tournament.bracketGenerated'));
  } catch (error) {
    generated.value = false;
    emit('notice', error instanceof Error ? error.message : t('organizer.pages.tournament.generateBracketError'));
  } finally {
    generatingBracket.value = false;
  }
}
function generateRoundRobinSchedule() {
  generated.value = true;
  emit('notice', t('organizer.roundRobin.scheduleGenerated'));
}
function matchRoundLabel(match) {
  if (match?.bracketRoundTitle) return match.bracketRoundTitle;
  return t(`organizer.pages.tournament.${match?.roundKey || match}`);
}
function focusMatchRound() {
  const round = matchRoundProgress.value.find((item) => item.state === 'current') || matchRoundProgress.value[0];
  if (round) roundFilter.value = round.roundKey;
}
function matchStatusClass(status) {
  return ({ completed: 'is-completed', inProgress: 'is-in-progress', scheduled: 'is-scheduled', noTable: 'is-no-table', notScheduled: 'is-no-table', awaitingScore: 'is-awaiting-score', waitingForPlayers: 'is-awaiting-players', disputed: 'is-disputed' })[status] || 'is-scheduled';
}
function matchStatusIcon(status) {
  return ({ completed: 'org-check-circle', inProgress: 'org-pulse', scheduled: 'org-clock', noTable: 'org-alert', notScheduled: 'org-alert', awaitingScore: 'org-clock', waitingForPlayers: 'org-users', disputed: 'org-alert' })[status] || 'org-clock';
}
function formatMatchDate(value) {
  if (!value) return '';
  const localeTag = locale.value === 'ar' ? 'ar-OM' : 'en-OM';
  return new Intl.DateTimeFormat(localeTag, { month: 'short', day: 'numeric', year: 'numeric', timeZone: tournamentDetails.value.timezone || 'UTC' }).format(new Date(value));
}
function formatMatchTime(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tournamentDetails.value.timezone || 'UTC',
  }).format(new Date(value));
}
function scoringDiscipline() {
  return String(tournamentDetails.value.discipline || tournamentDetails.value.game_type || tournamentDetails.value.gameType || tournament.value?.discipline || tournament.value?.gameType || "").toLowerCase();
}
function supportsLiveScoring() {
  const discipline = scoringDiscipline();
  return /snooker/.test(discipline) || /10\s*[- ]?ball|ten[\s-]*ball|9\s*[- ]?ball|nine[\s-]*ball/.test(discipline);
}
function matchHasTwoPlayers(match) {
  const players = match?.players?.length ? match.players : [match?.player1, match?.player2];
  const ids = players.map((player, index) => player?.id ?? match?.playerIds?.[index]).filter((id) => id != null && String(id) !== "");
  return !match?.isPlayer2Bye && ids.length === 2;
}
function canStartScoring(match) {
  return String(match?.apiStatus || "").toLowerCase() === "ready" && matchHasTwoPlayers(match);
}
function canContinueScoring(match) {
  return String(match?.apiStatus || "").toLowerCase() === "in_progress" && matchHasTwoPlayers(match) && supportsLiveScoring();
}
function canSetScore(match) {
  return ['in_progress', 'completed'].includes(String(match?.apiStatus || '').toLowerCase())
    && matchHasTwoPlayers(match);
}
function setScoreUnavailableReason(match) {
  if (!matchHasTwoPlayers(match)) return t('organizer.matchScoring.unavailablePlayers');
  if (!['in_progress', 'completed'].includes(String(match?.apiStatus || '').toLowerCase())) return t('organizer.matchScoring.unavailableScoreStatus');
  return '';
}
function scoringUnavailableReason(match) {
  if (match?.isPlayer2Bye) return t('organizer.matchScoring.unavailableBye');
  if (!matchHasTwoPlayers(match)) return t('organizer.matchScoring.unavailablePlayers');
  if (String(match?.apiStatus || '').toLowerCase() !== 'ready') return t('organizer.matchScoring.unavailableStatus');
  return '';
}
function openScoring(match) {
  if (!canStartScoring(match) && !canContinueScoring(match)) return;
  router.push({ name: "organizer-match-scoring", params: { id: match.id }, query: { competitionId: tournament.value.id, returnTo: route.fullPath } });
}
function clearScoreDialog() {
  if (scoreDialogSaving.value) return;
  scoreDialogMatch.value = null;
  scoreDialogInitialScore.value = { player_1_score: '', player_2_score: '' };
  scoreDialogRevision.value = null;
  scoreDialogIdempotencyKey.value = '';
  scoreDialogError.value = '';
}
function scoringStateFromResponse(response) {
  return response?.scoring || response?.data?.scoring || response?.data || response || {};
}
function createMatchScoreIdempotencyKey() {
  const randomId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `organizer-match-score-${randomId}`;
}
async function openSetScoreDialog(match) {
  if (!canSetScore(match) || scoreDialogLoading.value || scoreDialogSaving.value) return;
  scoreDialogMatch.value = match;
  scoreDialogInitialScore.value = { player_1_score: '', player_2_score: '' };
  scoreDialogRevision.value = null;
  scoreDialogIdempotencyKey.value = '';
  scoreDialogError.value = '';
  scoreDialogLoading.value = true;
  try {
    const state = scoringStateFromResponse(await store.dispatch('organizer/loadMatchScoringState', match.id));
    const scoringMatch = state.match || {};
    const revision = scoringMatch.score_revision ?? state.score_revision;
    if (revision == null || !Number.isSafeInteger(Number(revision))) throw new Error(t('organizer.matchScoring.missingScoreRevision'));
    scoreDialogMatch.value = {
      ...match,
      winnerId: scoringMatch.winner_id ?? match.winnerId ?? match.winner_id,
    };
    scoreDialogRevision.value = Number(revision);
    scoreDialogInitialScore.value = {
      player_1_score: scoringMatch.player_1_score == null ? '' : Number(scoringMatch.player_1_score),
      player_2_score: scoringMatch.player_2_score == null ? '' : Number(scoringMatch.player_2_score),
    };
    scoreDialogIdempotencyKey.value = createMatchScoreIdempotencyKey();
  } catch (error) {
    scoreDialogError.value = error?.message || t('organizer.matchScoring.matchScoreSaveFailed');
  } finally {
    scoreDialogLoading.value = false;
  }
}
async function submitMatchScore(score) {
  if (!scoreDialogMatch.value || scoreDialogRevision.value == null || !scoreDialogIdempotencyKey.value || scoreDialogSaving.value) return;
  scoreDialogSaving.value = true;
  scoreDialogError.value = '';
  try {
    await store.dispatch('organizer/updateTournamentMatchScore', {
      matchId: scoreDialogMatch.value.id,
      score: {
        ...score,
        expected_score_revision: scoreDialogRevision.value,
        idempotency_key: scoreDialogIdempotencyKey.value,
      },
    });
    try {
      await store.dispatch('organizer/loadTournamentMatches', { id: String(tournament.value.id) });
    } catch {
      // The score is saved even if the follow-up table refresh fails.
    }
    emit('notice', t('organizer.matchScoring.matchScoreSaved'));
    scoreDialogMatch.value = null;
    scoreDialogInitialScore.value = { player_1_score: '', player_2_score: '' };
    scoreDialogRevision.value = null;
    scoreDialogIdempotencyKey.value = '';
  } catch (error) {
    scoreDialogError.value = error?.message || t('organizer.matchScoring.matchScoreSaveFailed');
  } finally {
    scoreDialogSaving.value = false;
  }
}
function tournamentMatchById(matchId) {
  return matchesForTournament.value.find((match) => String(match.id) === String(matchId)) || null;
}
function scheduleBracketMatch(matchId) {
  const match = tournamentMatchById(matchId);
  if (match && canScheduleMatch(match)) openScheduleDialog(match);
}
function scoreBracketMatch(matchId) {
  const match = tournamentMatchById(matchId);
  if (match && canSetScore(match)) void openSetScoreDialog(match);
}
function continueBracketMatch(matchId) {
  const match = tournamentMatchById(matchId);
  if (match && canContinueScoring(match)) openScoring(match);
}
function viewBracketMatch(matchId) {
  const match = tournamentMatchById(matchId);
  if (match) viewLiveMatch(match);
}
function viewLiveMatch(match) {
  if (String(match?.apiStatus || '').toLowerCase() === 'in_progress') router.push({ name: 'live-match-detail', params: { id: match.id } });
}
function canScheduleMatch(match) {
  const statuses = [match.apiStatus, match.status]
    .map((status) => String(status || '').toLowerCase())
    .filter(Boolean);
  const scheduleLocked = statuses.some((status) => ['in_progress', 'inprogress', 'completed'].includes(status));
  return !match.isPlayer2Bye && !scheduleLocked;
}
function matchScheduleUnavailableReason(match) {
  if (match?.isPlayer2Bye) return t('organizer.matchSchedule.unavailableBye');
  const statuses = [match?.apiStatus, match?.status].map((status) => String(status || '').toLowerCase());
  if (statuses.includes('completed')) return t('organizer.matchSchedule.unavailableCompleted');
  if (statuses.some((status) => ['in_progress', 'inprogress'].includes(status))) return t('organizer.matchSchedule.unavailableInProgress');
  return t('organizer.matchSchedule.unavailable');
}
function canSetMatchWinner(match) {
  const status = String(match?.apiStatus || '').toLowerCase();
  const players = (match?.players || [match?.player1, match?.player2]).filter((player) => player && player.id != null);
  const eligibleStatus = status === 'ready' || status === 'in_progress';
  const validParticipants = match?.isPlayer2Bye
    ? players.length === 1 && match?.player1?.id != null
    : players.length === 2;
  return eligibleStatus && match?.winnerId == null && validParticipants;
}
function matchWinnerUnavailableReason(match) {
  if (match?.winnerId != null || String(match?.apiStatus || '').toLowerCase() === 'completed') return t('organizer.matchWinner.alreadyCompleted');
  if (String(match?.apiStatus || '').toLowerCase() === 'waiting_for_players') return t('organizer.matchWinner.waitingForPlayers');
  if (!canSetMatchWinner(match) && !['ready', 'in_progress'].includes(String(match?.apiStatus || '').toLowerCase())) return t('organizer.matchWinner.unavailableStatus');
  if (!canSetMatchWinner(match)) return t('organizer.matchWinner.participantsUnavailable');
  return '';
}
function openWinnerDialog(match) {
  if (!canSetMatchWinner(match)) return;
  winnerMatchId.value = match.id;
  winnerError.value = '';
}
function openScheduleDialog(match) {
  scheduleMatchId.value = match.id;
  scheduleError.value = '';
  scheduleFieldErrors.value = {};
}
function messagesFromError(value) {
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  if (typeof value === 'number') return [String(value)];
  if (Array.isArray(value)) return value.flatMap(messagesFromError);
  if (value && typeof value === 'object') {
    if (value.message) return messagesFromError(value.message);
    return Object.values(value).flatMap(messagesFromError);
  }
  return [];
}
function clearScheduleError() {
  scheduleError.value = '';
  scheduleFieldErrors.value = {};
}
async function submitMatchSchedule(payload) {
  if (!scheduleMatch.value || scheduleSaving.value) return;
  scheduleSaving.value = true;
  scheduleError.value = '';
  scheduleFieldErrors.value = {};
  try {
    await store.dispatch('organizer/updateMatchSchedule', {
      competitionId: String(tournament.value.id), matchId: scheduleMatch.value.id, payload,
    });
    scheduleMatchId.value = null;
    emit('notice', t('organizer.matchSchedule.saved'));
  } catch (error) {
    const details = error?.payload?.errors;
    if (details && typeof details === 'object') {
      scheduleFieldErrors.value = Object.fromEntries(Object.entries(details)
        .map(([key, value]) => [key, messagesFromError(value).join(' ')])
        .filter(([, value]) => value));
    }
    const fieldMessages = details && typeof details === 'object'
      ? Object.values(scheduleFieldErrors.value).join(' ')
      : '';
    scheduleError.value = fieldMessages || messagesFromError(error?.payload?.message)[0]
      || (typeof error?.message === 'string' && error.message !== '[object Object]' ? error.message : '')
      || t('organizer.matchSchedule.saveFailed');
  } finally {
    scheduleSaving.value = false;
  }
}
async function submitMatchWinner(winnerId) {
  if (!winnerMatch.value || !canSetMatchWinner(winnerMatch.value) || winnerSaving.value) return;
  const selectedRound = roundFilter.value;
  winnerSaving.value = true;
  winnerError.value = '';
  try {
    const result = await store.dispatch('organizer/setMatchWinner', {
      competitionId: String(tournament.value.id),
      matchId: winnerMatch.value.id,
      winnerId,
    });
    winnerMatchId.value = null;
    await nextTick();
    roundFilter.value = selectedRound;
    emit('notice', result.refreshFailed ? t('organizer.matchWinner.savedRefreshFailed') : t('organizer.matchWinner.saved'));
  } catch (error) {
    const backendMessage = messagesFromError(error?.payload?.message)[0]
      || messagesFromError(error?.payload?.errors)[0]
      || (typeof error?.message === 'string' && error.message !== '[object Object]' ? error.message : '');
    winnerError.value = backendMessage || t('organizer.matchWinner.saveFailed');
  } finally {
    winnerSaving.value = false;
  }
}
async function toggleTournamentStatus() {
  if (!tournament.value || tournament.value.id === 'draft-current') return showPlaceholder();
  const status = tournament.value.status === 'published' ? 'draft' : 'published';
  await store.dispatch('organizer/setTournamentStatus', { id: tournament.value.id, status });
  emit('notice', t('organizer.common.saved'));
}
const tournamentOverviewActions = computed(() => [
  { key: 'toggleStatus', label: t(tournament.value.status === 'published' ? 'organizer.pages.tournament.unpublish' : 'organizer.pages.tournament.publish'), icon: 'org-eye-off' },
]);
const tournamentMoreActions = computed(() => [
  { key: 'public', label: t('organizer.pages.tournament.public') },
]);
function handleTournamentOverviewAction(action) {
  if (action === 'toggleStatus') return toggleTournamentStatus();
  if (action === 'public') return viewPublic();
}
</script>

<template>
  <section v-if="(detailError || detailWaitExpired) && !apiTournament && !cachedTournament" class="org-shell org-load-state" role="alert"><p>{{ t('organizer.common.error') }}</p><p class="org-load-state__detail">{{ detailWaitExpired ? t('tournamentLoadState.timeout') : detailError }}</p><button class="org-button org-button--quiet" type="button" @click="retryTournamentDetails">{{ t('organizer.common.retry') }}</button></section>
  <div v-else-if="detailLoading && !detailWaitExpired && !apiTournament && !cachedTournament" class="org-shell org-load-state" role="status">{{ t('tournamentLoadState.details') }}</div>
  <div v-else-if="!tournament" class="org-shell org-empty org-empty--large">{{ t('organizer.tournamentExtras.tournamentNotFound') }} <RouterLink :to="{ name: 'organizer-tournaments' }">{{ t('organizer.nav.tournaments') }}</RouterLink></div>
  <div v-else class="org-shell org-tournament-view" :class="{ 'org-tournament-view--overview': tab === 'overview', 'org-tournament-view--players': tab === 'players', 'org-tournament-view--seeding': isLondonSeedingPage, 'org-tournament-view--matches': tab === 'matches' }" :dir="locale === 'ar' ? 'rtl' : 'ltr'">
    <nav class="org-breadcrumb" :aria-label="t('organizer.pages.tournament.breadcrumb')">
      <RouterLink class="org-breadcrumb__back" :to="{ name: 'organizer-overview' }" :aria-label="t('organizer.common.backOverview')"><svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></RouterLink>
      <RouterLink :to="{ name: 'organizer-overview' }">{{ t('organizer.pages.tournament.breadcrumb') }}</RouterLink><span>/</span>
      <RouterLink :to="{ name: 'organizer-tournaments' }">{{ t('organizer.nav.tournaments') }}</RouterLink><span>/</span>
      <bdi dir="auto"><strong>{{ tournament.title }}</strong></bdi><template v-if="tab !== 'overview' && tab !== 'players'"><span>/</span><span>{{ tab === 'seeding' && tournament.format === 'Round Robin' ? t('organizer.roundRobin.groupSeeding') : t(`organizer.pages.tournament.${tab}`) }}</span></template>
    </nav>

    <OrganizerTournamentHero :tournament="tournamentHero" :organizer-name="data.organizer.name" :venue-name="eventVenues[0]?.name" @view-public="viewPublic">
      <template #actions>
        <button class="org-hero-icon-action" type="button" :aria-label="t('organizer.pages.tournament.edit')" :title="t('organizer.pages.tournament.edit')" @click="editTournament">
          <svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>
        </button>
        <CompetitionShareLink
          competition-type="tournament"
          :id="tournament.id"
          :title="tournament.title"
          icon-only
          button-class="org-hero-icon-action"
          @copied="emit('notice', t('competitionShare.linkCopied'))"
        />
      </template>
    </OrganizerTournamentHero>
    <TournamentSubNav
      :tournament-id="String(tournament.id)"
      :format="tournament.format"
      :registration-type="tournament.registration_type || tournament.registrationType"
      :matches-generated="apiMatchGenerated || tournamentDetails.is_match_generated === true || tournamentDetails.is_match_generated === 1 || tournamentDetails.is_match_generated === '1'"
    />

    <header v-if="tab === 'players'" class="org-tournament-topline org-player-page-heading">
      <div><h1>{{ t('organizer.pages.tournament.players') }}</h1><p><bdi dir="auto">{{ tournament.title }}</bdi><span>·</span><time>{{ playerManagement.dateRange }}</time><span>·</span>{{ playerManagement.location }}</p></div>
      <div class="org-heading-tools">
        <button class="org-button org-button--outline" type="button" @click="openPage('overview')"><svg class="org-icon" aria-hidden="true"><use href="#org-eye-external" /></svg>{{ t('organizer.pages.tournament.viewTournament') }}</button>
        <button class="org-button org-button--outline" type="button" @click="editTournament"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>{{ t('organizer.pages.tournament.edit') }}</button>
        <button class="org-button org-button--gold" type="button" @click="exportPlayers"><svg class="org-icon" aria-hidden="true"><use href="#org-download" /></svg>{{ t('organizer.pages.tournament.exportPlayers') }}<svg class="org-icon org-button-chevron" aria-hidden="true"><use href="#org-chevron-down" /></svg></button>
      </div>
    </header>
    <header v-if="tab === 'matches'" class="org-tournament-topline org-tournament-topline--matches">
      <h1>{{ t('organizer.pages.tournament.matches') }}</h1>
      <strong><bdi dir="auto">{{ matchManagement?.pageTitle || tournament.title }}</bdi></strong>
      <p>{{ t('organizer.matchDashboard.subtitle') }}</p>
    </header>
    <template v-if="tab === 'overview'">
      <OrganizerCompetitionActionBar :actions="tournamentOverviewActions" :more-actions="tournamentMoreActions" :more-label="t('organizer.pages.tournament.more')" @action="handleTournamentOverviewAction" />

      <section
        class="org-tour-overview-grid org-tour-overview-grid--premium"
      >
        <article class="org-panel org-tour-about">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-info" /></svg>{{ t('tournamentOverviewExtra.tournamentOverview') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editTournament">{{ t('organizer.common.edit') }}</button></header>
          <details v-if="tournament.description && tournament.description.length > 220" class="org-tour-description-disclosure">
            <summary><span>{{ tournament.description }}</span><small>{{ t('tournamentOverviewExtra.readMore') }}</small></summary>
            <p>{{ tournament.description }}</p>
          </details>
          <p v-else-if="tournament.description" class="org-tour-description">{{ tournament.description }}</p>
          <EmptyState v-else density="compact" icon="org-info" :title="t('emptyStates.noTournamentDescriptionOrganizer')" />
          <dl class="org-detail-list org-tour-detail-values">
            <div><dt>{{ t('organizer.tournamentExtras.name') }}</dt><dd><bdi dir="auto">{{ tournament.title }}</bdi></dd></div>
            <div><dt>{{ t('organizer.tournamentExtras.dates') }}</dt><dd>{{ formattedTournamentDateRange(tournament) }}</dd></div>
            <div><dt>{{ t('organizer.tournamentExtras.location') }}</dt><dd>{{ tournament.overviewLocation || eventVenues[0]?.name || tournament.location || t('common.status.unavailable') }}</dd></div>
            <div><dt>{{ t('organizer.tournamentExtras.format') }}</dt><dd><strong>{{ [tournament.gameType, tournament.format].filter(Boolean).join(' – ') || t('common.status.unavailable') }}</strong><small v-if="tournament.competitionFormat">{{ tournament.competitionFormat }}</small></dd></div>
            <div v-if="isRoundRobin && roundCount !== null && roundCount !== undefined"><dt>{{ t('competitionFields.rounds') }}</dt><dd><strong>{{ roundCount }}</strong></dd></div>
            <div v-if="tournamentDetails.roundRobinRules"><dt>{{ t('organizer.roundRobin.groupStage') }}</dt><dd><strong>{{ tournamentDetails.roundRobinRules.groupCount }} groups of {{ tournamentDetails.roundRobinRules.playersPerGroup }}</strong><small>{{ tournamentDetails.roundRobinRules.groupMatches }} matches · {{ tournamentDetails.roundRobinRules.advancement }}</small></dd></div>
            <div v-if="isRoundRobin && roundRobinPoints.length" class="org-tour-points-row"><dt>{{ t('competitionFields.pointsSystem') }}</dt><dd><span v-for="point in roundRobinPoints" :key="point.key" class="org-tour-points-chip"><span>{{ point.label }}</span><strong>{{ point.value }}</strong></span></dd></div>
            <div><dt>{{ t('organizer.tournamentExtras.entryFee') }}</dt><dd>{{ tournament.entryFee != null && tournament.entryFee !== '' ? tournament.entryFee : t('common.status.unavailable') }}</dd></div>
            <div><dt>{{ t('organizer.tournamentExtras.maxPlayers') }}</dt><dd>{{ tournament.maxPlayers != null && tournament.maxPlayers !== '' ? tournament.maxPlayers : t('common.status.unavailable') }}</dd></div>
            <div><dt>{{ t('organizer.tournamentExtras.registrationCloses') }}</dt><dd>{{ tournament.registrationCloses || t('common.status.unavailable') }}</dd></div>
            <div><dt>{{ t('organizer.tournamentExtras.organizer') }}</dt><dd>{{ data.organizer.name }}</dd></div>
          </dl>
        </article>

        <OrganizerRegistrationSummary
          :title="t('organizer.pages.tournament.registrations')"
          :metrics="registrationSummaryMetrics"
          :segments="registrationSummarySegments"
          :total="registrationSummary.total"
          :capacity="tournament.maxPlayers"
          :empty="registrationSummary.total === 0"
          :empty-label="t('emptyStates.noRegistrationsOrganizer')"
          :total-label="t('organizer.tournamentExtras.totalPlayers')"
          :action-label="t('organizer.pages.tournament.viewRegistrations')"
          @view="openPage('players')"
        />

        <article class="org-panel org-tour-rules org-tour-detail-secondary">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-settings" /></svg>{{ t('organizer.pages.tournament.rules') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editTournament">{{ t('organizer.common.edit') }}</button></header>
          <div v-if="configuredRegistrationRuleRows.length" class="org-detail-rule-list"><div v-for="row in configuredRegistrationRuleRows.filter((item) => item.key !== 'playerEligibility')" :key="row.key"><svg class="org-icon" aria-hidden="true"><use :href="`#${row.icon}`" /></svg><span>{{ t(`organizer.tournamentExtras.${row.key}`) }}</span><strong>{{ row.value === true ? t('tournamentDesign.yes') : row.value === false ? t('tournamentDesign.no') : row.value }}</strong></div></div>
          <details v-if="configuredRegistrationRuleRows.find((row) => row.key === 'playerEligibility')" class="org-tour-rule-eligibility">
            <summary><svg class="org-icon" aria-hidden="true"><use href="#org-document" /></svg><span>{{ t('organizer.tournamentExtras.playerEligibility') }}</span><small>{{ t('tournamentOverviewExtra.readMore') }}</small></summary>
            <p>{{ configuredRegistrationRuleRows.find((row) => row.key === 'playerEligibility').value }}</p>
          </details>
          <p v-else-if="overviewDetailsLoading" class="org-empty" role="status">{{ t('tournamentLoadState.details') }}</p>
          <div v-else-if="overviewDetailsError" class="org-empty" role="alert"><span>{{ overviewDetailsError }}</span><button type="button" class="org-text-action" @click="retryTournamentDetails">{{ t('common.actions.retry') }}</button></div>
          <EmptyState v-else density="compact" icon="org-settings" :title="t('emptyStates.noRulesOrganizer')" />
        </article>

        <article class="org-panel org-tour-schedule org-tour-detail-secondary">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('tournamentOverviewExtra.scheduleTiming') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editTournament">{{ t('organizer.common.edit') }}</button></header>
          <div class="org-detail-schedule-list org-detail-schedule-list--premium">
            <section v-for="day in tournamentSchedule" :key="day.date" class="org-detail-schedule-day org-detail-schedule-day--premium">
              <header class="org-detail-schedule-day__heading">
                <span class="org-detail-schedule-day__icon"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg></span>
                <div><time :datetime="day.date">{{ safeFormattedDate(day.date) || t('common.status.unavailable') }}</time></div>
                <span v-if="day.dayLabel" class="org-detail-schedule-day__label">{{ day.dayLabel }}</span>
              </header>
              <ol class="org-detail-schedule-events">
                <li v-for="(item,index) in day.events" :key="`${day.date}-${item.time}-${index}`" class="org-detail-schedule-event">
                  <time>{{ item.time }}</time><span class="org-detail-schedule-event__marker" aria-hidden="true"></span><span class="org-detail-schedule-event__title">{{ item.label }}</span>
                </li>
              </ol>
            </section>
            <p v-if="!tournamentSchedule.length && overviewDetailsLoading" class="org-empty" role="status">{{ t('tournamentLoadState.details') }}</p>
            <div v-else-if="!tournamentSchedule.length && overviewDetailsError" class="org-empty" role="alert"><span>{{ overviewDetailsError }}</span><button type="button" class="org-text-action" @click="retryTournamentDetails">{{ t('common.actions.retry') }}</button></div>
            <EmptyState v-else-if="!tournamentSchedule.length" density="compact" icon="org-calendar" :title="t('tournamentOverviewExtra.noSchedule')" />
          </div>
        </article>

        <article class="org-panel org-tour-shortcuts">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-bracket" /></svg>{{ t('tournamentOverviewExtra.managementShortcuts') }}</h2></header>
          <nav class="org-tour-shortcuts__list" :aria-label="t('tournamentOverviewExtra.managementShortcuts')">
            <button type="button" @click="openPage('players')"><svg class="org-icon" aria-hidden="true"><use href="#org-users" /></svg><span>{{ t('tournamentOverviewExtra.manageRegistrations') }}</span><svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
            <button type="button" @click="openPage('matches')"><svg class="org-icon" aria-hidden="true"><use href="#org-trophy" /></svg><span>{{ t('organizer.pages.tournament.matches') }}</span><svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
            <button type="button" @click="openPage('seeding')"><svg class="org-icon" aria-hidden="true"><use href="#org-bracket" /></svg><span>{{ t('organizer.pages.tournament.bracketView') }}</span><svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
            <button type="button" @click="editTournament"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg><span>{{ t('organizer.pages.tournament.edit') }}</span><svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
            <button type="button" @click="viewPublic"><svg class="org-icon" aria-hidden="true"><use href="#org-eye-external" /></svg><span>{{ t('organizer.pages.tournament.public') }}</span><svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
          </nav>
        </article>

        <article class="org-panel org-tour-config-card">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-settings" /></svg>{{ t('tournamentOverviewExtra.heading') }}</h2></header>
          <div v-if="competitionSettingRows.length" class="org-tour-extra-settings">
            <div v-for="row in competitionSettingRows" :key="row.key" class="org-tour-extra-setting"><svg class="org-icon" aria-hidden="true"><use :href="`#${row.icon}`" /></svg><span>{{ t(`competitionFields.${row.key}`) }}</span><strong>{{ row.value }}</strong></div>
          </div>
          <p v-else-if="overviewDetailsLoading" class="org-empty" role="status">{{ t('tournamentLoadState.details') }}</p>
          <div v-else-if="overviewDetailsError" class="org-empty" role="alert"><span>{{ overviewDetailsError }}</span><button type="button" class="org-text-action" @click="retryTournamentDetails">{{ t('common.actions.retry') }}</button></div>
          <EmptyState v-else density="compact" icon="org-settings" :title="t('tournamentOverviewExtra.noSettings')" :action-label="t('organizer.pages.tournament.edit')" @action="editTournament" />
        </article>

        <div class="org-tour-policy-resource-grid">
          <article class="org-panel org-tour-policy-card">
            <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-document" /></svg>{{ t('tournamentOverviewExtra.policies') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editTournament">{{ t('organizer.common.edit') }}</button></header>
            <div v-if="competitionContentRows.length" class="org-tour-extra-content">
            <details v-for="row in competitionContentRows" :key="row.key" class="org-tour-extra-content__item">
              <summary>{{ t(`competitionFields.${row.key}`) }}<svg class="org-icon" aria-hidden="true"><use href="#org-chevron-down" /></svg></summary>
              <p>{{ row.value }}</p>
            </details>
          </div>
            <p v-else-if="overviewDetailsLoading" class="org-empty" role="status">{{ t('tournamentLoadState.details') }}</p>
            <div v-else-if="overviewDetailsError" class="org-empty" role="alert"><span>{{ overviewDetailsError }}</span><button type="button" class="org-text-action" @click="retryTournamentDetails">{{ t('common.actions.retry') }}</button></div>
            <EmptyState v-else density="compact" icon="org-document" :title="t('tournamentOverviewExtra.noPolicies')" />
          </article>
          <article class="org-panel org-tour-resource-card">
            <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-mail" /></svg>{{ t('tournamentOverviewExtra.resources') }}</h2></header>
            <div class="org-tour-extra-resources">
            <template v-if="hasCompetitionResources">
            <div class="org-tour-resource-links">
              <a v-if="competitionResources.contactEmail" :href="`mailto:${competitionResources.contactEmail}`"><span>{{ t('competitionFields.contactEmail') }}</span><strong>{{ competitionResources.contactEmail }}</strong></a>
              <div v-if="competitionResources.supportContact"><span>{{ t('competitionFields.supportContact') }}</span><strong>{{ competitionResources.supportContact }}</strong></div>
              <a v-if="competitionResources.streamUrl" :href="competitionResources.streamUrl" target="_blank" rel="noopener noreferrer"><span>{{ t('competitionFields.streamUrl') }}</span><strong>{{ competitionResources.streamUrl }}</strong></a>
            </div>
            <div v-if="competitionResources.tags.length" class="org-tour-extra-tags"><span v-for="tag in competitionResources.tags" :key="tag.id || tag.slug">{{ tag.name }}</span></div>
            <ul v-if="competitionResources.documents.length" class="org-tour-extra-documents">
              <li v-for="document in competitionResources.documents" :key="document.id || document.url"><a :href="document.url" target="_blank" rel="noopener noreferrer"><svg class="org-icon" aria-hidden="true"><use href="#org-document" /></svg><span>{{ document.original_filename || document.name || t('competitionFields.documents') }}</span><small>{{ document.mime_type || document.mimeType || 'PDF' }}</small></a></li>
            </ul>
            <div v-if="competitionResources.socialLinks.length" class="org-tour-resource-links org-tour-resource-links--social">
              <a v-for="(url, index) in competitionResources.socialLinks" :key="url" :href="url" target="_blank" rel="noopener noreferrer"><span>{{ t('competitionFields.socialLinks') }} {{ index + 1 }}</span><strong>{{ url }}</strong></a>
            </div>
            </template>
            <p v-else-if="overviewDetailsLoading" class="org-empty" role="status">{{ t('tournamentLoadState.details') }}</p>
            <div v-else-if="overviewDetailsError" class="org-empty" role="alert"><span>{{ overviewDetailsError }}</span><button type="button" class="org-text-action" @click="retryTournamentDetails">{{ t('common.actions.retry') }}</button></div>
            <EmptyState v-else density="compact" icon="org-document" :title="t('tournamentOverviewExtra.noResources')" :action-label="t('organizer.pages.tournament.edit')" @action="editTournament" />
          </div>
          </article>
        </div>
      </section>
    </template>

    <template v-else-if="tab === 'players'">
      <section class="org-player-stats">
        <OrganizerManagementStatCard v-for="item in playerStats" :key="item.key" :item="item" :label="t(`organizer.pages.tournament.${item.key}`)" />
      </section>
      <section class="org-player-admin-layout">
        <div class="org-panel org-player-table-panel">
          <div class="org-player-filters">
            <label class="org-search org-player-search"><svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg><input v-model="playerQuery" type="search" :placeholder="t('organizer.pages.tournament.searchPlayers')"></label>
            <label class="org-select-label"><span>{{ t('organizer.pages.tournament.approvalFilter') }}</span><select v-model="approvalFilter"><option value="all">{{ t('organizer.common.allStatuses') }}</option><option value="approved">{{ t('organizer.status.approved') }}</option><option value="pending">{{ t('organizer.status.pending') }}</option><option value="rejected">{{ t('organizer.status.rejected') }}</option></select></label>
            <label class="org-select-label"><span>{{ t('organizer.pages.tournament.paymentFilter') }}</span><select v-model="paymentFilter"><option value="all">{{ t('organizer.common.allStatuses') }}</option><option value="paid">{{ t('organizer.status.paid') }}</option><option value="pending">{{ t('organizer.status.pending') }}</option></select></label>
            <label class="org-select-label"><span>{{ t('organizer.pages.tournament.seedingFilter') }}</span><select v-model="seedFilter"><option value="all">{{ t('organizer.pages.tournament.allPlayers') }}</option><option value="seeded">{{ t('organizer.pages.tournament.seeded') }}</option><option value="unseeded">{{ t('organizer.pages.tournament.notSeeded') }}</option></select></label>
            <button class="org-button org-button--outline org-player-more-filter" type="button" @click="showPlaceholder"><svg class="org-icon" aria-hidden="true"><use href="#org-sliders" /></svg>{{ t('organizer.pages.tournament.moreFilters') }}</button>
            <button class="org-player-clear-filter" type="button" :disabled="!hasPlayerFilters" @click="clearPlayerFilters"><svg class="org-icon" aria-hidden="true"><use href="#td-reset" /></svg>{{ t('organizer.pages.tournament.clearFilters') }}</button>
          </div>
          <div v-if="filteredRegistrations.length" class="org-table-wrap">
            <table class="org-table org-admin-player-table">
              <thead><tr>
                <th><input type="checkbox" :checked="selectedPlayers.length === filteredRegistrations.length && filteredRegistrations.length > 0" :aria-label="t('organizer.pages.tournament.selectAll')" @change="toggleAll"></th>
                <th>#</th><th><span class="org-sort-label">{{ t('organizer.common.player') }}<svg class="org-icon org-sort-icon" aria-hidden="true"><use href="#td-sort" /></svg></span></th><th><span class="org-sort-label">{{ t('organizer.common.country') }}<svg class="org-icon org-sort-icon" aria-hidden="true"><use href="#td-sort" /></svg></span></th><th><span class="org-sort-label">{{ t('organizer.pages.tournament.registrationDate') }}<svg class="org-icon org-sort-icon" aria-hidden="true"><use href="#td-sort" /></svg></span></th><th><span class="org-sort-label">{{ t('organizer.common.fee') }}<svg class="org-icon org-sort-icon" aria-hidden="true"><use href="#td-sort" /></svg></span></th><th><span class="org-sort-label">{{ t('organizer.common.paymentStatus') }}<svg class="org-icon org-sort-icon" aria-hidden="true"><use href="#td-sort" /></svg></span></th><th><span class="org-sort-label">{{ t('organizer.common.approvalStatus') }}<svg class="org-icon org-sort-icon" aria-hidden="true"><use href="#td-sort" /></svg></span></th><th><span class="org-sort-label">{{ t('organizer.common.seed') }}<svg class="org-icon org-sort-icon" aria-hidden="true"><use href="#td-sort" /></svg></span></th><th>{{ t('organizer.pages.tournament.checkIn') }}</th><th>{{ t('organizer.common.actions') }}</th>
              </tr></thead>
              <tbody><tr v-for="(registration,index) in filteredRegistrations" :key="registration.id">
                <td><input type="checkbox" :checked="selectedPlayers.includes(registration.id)" :aria-label="t('organizer.pages.tournament.selectPlayer', { player: managedPlayer(registration).name })" @change="toggleSelected(registration.id, $event.target.checked)"></td>
                <td class="org-player-index">{{ index + 1 }}</td>
                <td><div class="org-person org-managed-player"><img :src="managedPlayer(registration).image" alt=""><span><bdi dir="auto"><strong>{{ managedPlayer(registration).name }}</strong></bdi><small>{{ managedPlayer(registration).club }}</small></span></div></td>
                <td><span class="org-country org-player-country"><i :class="['flag', `flag--${managedPlayer(registration).countryCode}`]"></i><bdi dir="auto">{{ managedPlayer(registration).countryShort }}</bdi></span></td>
                <td><span class="org-registration-date">{{ safeFormattedDate(registration.registeredAt) || t('common.status.unavailable') }}<small>{{ registrationTime(registration.registeredAt) }}</small></span></td>
                <td><strong class="org-player-fee">{{ registration.entryFee }}</strong></td>
                <td><span class="org-status org-player-status" :class="`is-${registration.paymentStatus}`"><svg class="org-icon" aria-hidden="true"><use :href="registration.paymentStatus === 'paid' ? '#org-check-circle' : '#org-clock'" /></svg>{{ t(`organizer.status.${registration.paymentStatus === 'pending' ? 'pending' : registration.paymentStatus}`) }}</span></td>
                <td><span class="org-status org-player-status" :class="`is-${registration.approvalStatus}`"><svg class="org-icon" aria-hidden="true"><use :href="registration.approvalStatus === 'approved' ? '#org-check-circle' : registration.approvalStatus === 'rejected' ? '#org-x-circle' : '#org-clock'" /></svg>{{ t(`organizer.status.${registration.approvalStatus}`) }}</span></td>
                <td><label class="org-seed-control"><input class="org-seed-input" type="number" min="1" :value="seedDraft[registration.playerId] ?? registration.seed" placeholder="—" :aria-label="t('organizer.pages.tournament.setSeed')" @input="seedDraft[registration.playerId] = $event.target.valueAsNumber"><svg class="org-icon" aria-hidden="true"><use href="#org-seed-crown" /></svg></label></td>
                <td><button class="org-checkin" :class="{ 'is-checked': registration.checkedIn }" type="button" @click="toggleCheckin(registration)"><svg class="org-icon" aria-hidden="true"><use :href="registration.checkedIn ? '#org-pass-check' : '#org-pass'" /></svg><span>{{ t(`organizer.status.${registration.checkedIn ? 'checkedIn' : 'notCheckedIn'}`) }}</span></button></td>
                <td><div class="org-row-actions"><button class="org-button org-button--small org-button--outline org-player-view" type="button" @click="viewPlayer(registration)"><svg class="org-icon" aria-hidden="true"><use href="#org-eye-external" /></svg>{{ t('organizer.common.view') }}</button><button class="org-icon-button org-player-more" type="button" :aria-label="t('organizer.common.actions')" @click="showPlaceholder"><svg class="org-icon" aria-hidden="true"><use href="#org-dots-vertical" /></svg></button></div></td>
              </tr></tbody>
            </table>
          </div>
          <p v-else class="org-empty">{{ t('organizer.tournamentExtras.noRegistrations') }}</p>
        </div>
        <aside class="org-player-side">
          <section class="org-panel org-player-side-card org-player-seeding-card">
            <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-trophy" /></svg>{{ t('organizer.pages.tournament.seedingPanel') }}</h2></header>
            <div class="org-player-side-card__body">
              <p>{{ t('organizer.pages.tournament.seedingSidebarHelp') }}</p>
              <button class="org-button org-button--gold org-full-button" type="button" @click="openPage('seeding')"><svg class="org-icon" aria-hidden="true"><use href="#org-bracket" /></svg>{{ t('organizer.pages.tournament.manageSeeding') }}</button>
              <div class="org-player-seeding-tools"><button class="org-button org-button--outline" type="button" @click="autoSeed('international')"><svg class="org-icon" aria-hidden="true"><use href="#org-ranking" /></svg>{{ t('organizer.pages.tournament.autoRank') }}</button><button class="org-button org-button--outline" type="button" @click="autoSeed('random')"><svg class="org-icon" aria-hidden="true"><use href="#org-shuffle" /></svg>{{ t('organizer.pages.tournament.randomize') }}</button></div>
            </div>
          </section>
          <section class="org-panel org-player-side-card org-player-quick-card">
            <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-user-check" /></svg>{{ t('organizer.pages.tournament.quickActions') }}</h2></header>
            <div class="org-bulk-actions">
              <button type="button" :disabled="!selectedPlayers.length" @click="approveSelected('approved')"><span><svg class="org-icon" aria-hidden="true"><use href="#org-check-circle" /></svg>{{ t('organizer.pages.tournament.approveSelected') }}</span><b>{{ selectedPlayers.length }}</b></button>
              <button type="button" :disabled="!selectedPlayers.length" @click="approveSelected('rejected')"><span><svg class="org-icon" aria-hidden="true"><use href="#org-x-circle" /></svg>{{ t('organizer.pages.tournament.rejectSelected') }}</span><b>{{ selectedPlayers.length }}</b></button>
              <button type="button" :disabled="!selectedPlayers.length" @click="paymentSelected"><span><svg class="org-icon" aria-hidden="true"><use href="#org-mail-send" /></svg>{{ t('organizer.pages.tournament.sendPayment') }}</span><b>{{ selectedPlayers.length }}</b></button>
              <button type="button" :disabled="!selectedPlayers.length" @click="resendPayment"><span><svg class="org-icon" aria-hidden="true"><use href="#td-reset" /></svg>{{ t('organizer.pages.tournament.resendPayment') }}</span><b>{{ selectedPlayers.length }}</b></button>
              <button type="button" :disabled="!selectedPlayers.length" @click="setSeedSelected"><span><svg class="org-icon" aria-hidden="true"><use href="#org-seed-crown" /></svg>{{ t('organizer.pages.tournament.setSeedSelected') }}</span><b>{{ selectedPlayers.length }}</b></button>
            </div>
            <small class="org-help">{{ t('organizer.pages.tournament.selected', { count: selectedPlayers.length }) }}</small>
          </section>
        </aside>
      </section>
    </template>

    <template v-else-if="tab === 'matches'">
      <section class="org-pending-banner" role="status" :aria-label="t('organizer.pages.tournament.pendingActions')">
        <div class="org-pending-intro"><span class="org-pending-alert-icon"><svg class="org-icon" aria-hidden="true"><use href="#org-alert" /></svg></span><span><strong>{{ t('organizer.pages.tournament.pendingActions') }}</strong><small>{{ t('organizer.matchDashboard.attentionSummary', { count: tournamentStats.pending + tournamentStats.awaiting }) }}</small></span></div>
        <div class="org-pending-summary">
          <article class="org-pending-item"><bdi class="org-pending-count" dir="ltr">{{ tournamentStats.pending }}</bdi><span><small>{{ t('organizer.pages.tournament.unassignedTables') }}</small><button type="button" @click="focusMatchRound">{{ t('organizer.pages.tournament.assignTables') }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button></span></article>
          <article class="org-pending-item"><bdi class="org-pending-count" dir="ltr">{{ tournamentStats.awaiting }}</bdi><span><small>{{ t('organizer.pages.tournament.awaitingScores') }}</small><button type="button" @click="focusMatchRound">{{ t('organizer.pages.tournament.updateScores') }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button></span></article>
          <article class="org-pending-item org-pending-item--quiet"><bdi class="org-pending-count" dir="ltr">{{ tournamentStats.disputes }}</bdi><span><small>{{ t('organizer.pages.tournament.disputes') }}</small></span></article>
        </div>
      </section>

      <section class="org-round-controls">
        <label class="org-select-label"><span>{{ t('organizer.pages.tournament.selectRound') }}</span><select v-model="roundFilter"><option v-for="round in matchRoundProgress" :key="round.roundKey" :value="round.roundKey">{{ t('organizer.matchDashboard.roundWithMatches', { round: round.label || t(`organizer.pages.tournament.${round.roundKey}`), count: round.total }) }}</option></select></label>
        <nav :aria-label="t('organizer.pages.tournament.selectRound')"><button v-for="round in matchRoundProgress" :key="round.roundKey" type="button" :class="{ active: roundFilter === round.roundKey, complete: round.state === 'completed', upcoming: round.state === 'upcoming' }" @click="roundFilter = round.roundKey"><span>{{ round.label || t(`organizer.pages.tournament.${round.roundKey}`) }}</span><small>{{ t(`organizer.pages.tournament.${round.state || 'upcoming'}`) }}</small></button></nav>
      </section>

      <section class="org-tournament-match-layout">
        <article class="org-panel org-tournament-match-panel">
          <p v-if="competitionMatchesLoading" class="org-empty" role="status">{{ t('organizer.status.loading') }}</p>
          <div v-else-if="competitionMatchesError" class="org-empty" role="alert"><span>{{ competitionMatchesError }}</span><button type="button" class="org-text-action" @click="retryTournamentMatches">{{ t('common.retry') }}</button></div>
          <div v-else-if="matchedRound.length" class="org-table-wrap org-match-table-scroll">
            <table class="org-table org-tournament-match-table">
              <thead><tr><th>{{ t('organizer.pages.tournament.match') }}</th><th>{{ t('organizer.pages.tournament.matchup') }}</th><th>{{ t('organizer.common.score') }}</th><th>{{ t('organizer.pages.tournament.scheduledTime') }}</th><th>{{ t('organizer.pages.tournament.venueAndTable') }}</th><th>{{ t('organizer.common.status') }}</th><th>{{ t('organizer.common.actions') }}</th></tr></thead>
              <tbody>
                <tr v-for="(match,index) in matchedRound" :key="match.id">
                  <td class="org-match-identity" :data-label="t('organizer.pages.tournament.match')"><strong>{{ t('organizer.pages.tournament.match') }} <bdi dir="ltr">{{ match.matchNumber || index + 1 }}</bdi></strong><small>{{ matchRoundLabel(match) }}</small><small v-if="apiDoubleBracket" class="org-match-bracket-side">{{ match.bracketType === 'losers' ? 'Losers Bracket' : 'Winners Bracket' }}</small></td>
                  <td class="org-matchup-cell" :data-label="t('organizer.pages.tournament.matchup')"><div class="org-matchup">
                    <span class="org-matchup__player" :class="{ 'is-winner': isMatchWinner(match, 1), 'is-bye': getMatchPlayerForMatch(match, 1).id === 'bye' }"><img v-if="getMatchPlayerForMatch(match, 1).image" :src="getMatchPlayerForMatch(match, 1).image" alt=""><bdi dir="auto">{{ getMatchPlayerForMatch(match, 1).name || t('organizer.pages.tournament.opponentTbd') }}</bdi><span v-if="isMatchWinner(match, 1)" class="org-matchup__winner" :aria-label="t('organizer.pages.tournament.winner')"><svg class="org-icon" aria-hidden="true"><use href="#org-check-circle" /></svg>{{ t('organizer.pages.tournament.winner') }}</span></span>
                    <span class="org-matchup__separator">{{ t('organizer.common.vs') }}</span>
                    <span class="org-matchup__player" :class="{ 'is-winner': isMatchWinner(match, 2), 'is-bye': match.isPlayer2Bye }"><img v-if="getMatchPlayerForMatch(match, 2).image" :src="getMatchPlayerForMatch(match, 2).image" alt=""><bdi dir="auto">{{ getMatchPlayerForMatch(match, 2).name || t('organizer.pages.tournament.opponentTbd') }}</bdi><span v-if="isMatchWinner(match, 2)" class="org-matchup__winner" :aria-label="t('organizer.pages.tournament.winner')"><svg class="org-icon" aria-hidden="true"><use href="#org-check-circle" /></svg>{{ t('organizer.pages.tournament.winner') }}</span></span>
                  </div></td>
                  <td class="org-match-score-cell" :data-label="t('organizer.common.score')"><bdi class="org-match-score" dir="ltr">{{ displayOrganizerMatchScore(match) || t('organizer.common.none') }}</bdi></td>
                  <td class="org-match-schedule" :data-label="t('organizer.pages.tournament.scheduledTime')"><time v-if="match.scheduledAt" class="org-match-time" :datetime="match.scheduledAt"><bdi>{{ formatMatchDate(match.scheduledAt) }}</bdi><small dir="ltr">{{ formatMatchTime(match.scheduledAt) }}</small></time><span v-else class="org-match-unscheduled">{{ t('organizer.status.notScheduled') }}</span></td>
                  <td class="org-match-location-cell" :data-label="t('organizer.pages.tournament.venueAndTable')"><span class="org-match-location"><strong>{{ getVenue(match.venueId)?.name || match.venue?.name || t('organizer.pages.matches.venueUnassigned') }}</strong><small>{{ match.venueArea || match.venue?.city || '' }}</small><span class="org-match-table-label">{{ match.table ? t('organizer.pages.tournament.tableNumber', { number: match.table }) : t('organizer.pages.tournament.tableUnassigned') }}</span></span></td>
                  <td class="org-match-status-cell" :data-label="t('organizer.common.status')"><span class="org-status org-match-status" :class="match.apiStatus === 'ready' ? 'is-scheduled' : matchStatusClass(match.status)"><svg class="org-icon" aria-hidden="true"><use :href="`#${matchStatusIcon(match.status)}`" /></svg>{{ match.apiStatus === 'ready' ? t('organizer.status.ready') : match.status === 'inProgress' ? t('organizer.matchDashboard.inProgress') : match.status === 'noTable' ? t('organizer.matchDashboard.noTable') : t(`organizer.status.${match.status === 'notScheduled' ? 'notScheduled' : match.status}`) }}</span></td>
                  <td class="org-match-actions-cell" :data-label="t('organizer.common.actions')"><div class="org-match-actions">
                    <button class="org-match-action" :class="{ 'is-primary': ['noTable','awaitingScore','inProgress'].includes(match.status) }" type="button" :disabled="!canScheduleMatch(match)" :aria-label="canScheduleMatch(match) ? t('organizer.matchDashboard.editMatch') : matchScheduleUnavailableReason(match)" :title="canScheduleMatch(match) ? t('organizer.matchDashboard.editMatch') : matchScheduleUnavailableReason(match)" @click="openScheduleDialog(match)"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg></button>
                    <OrganizerMatchActionsMenu :can-view="String(match.apiStatus || '').toLowerCase() === 'in_progress'" :can-start="canStartScoring(match)" :show-start="true" :start-disabled-reason="scoringUnavailableReason(match)" :can-continue="canContinueScoring(match)" :can-set-score="canSetScore(match)" :show-set-score="canSetScore(match)" :set-score-disabled-reason="setScoreUnavailableReason(match)" :can-schedule="canScheduleMatch(match)" :can-set-winner="canSetMatchWinner(match)" :winner-disabled-reason="canSetMatchWinner(match) ? '' : matchWinnerUnavailableReason(match)" :open-above="index >= matchedRound.length - 2" @start="openScoring(match)" @continue="openScoring(match)" @set-score="openSetScoreDialog(match)" @view="viewLiveMatch(match)" @winner="openWinnerDialog(match)" @schedule="openScheduleDialog(match)" />
                  </div></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="org-empty">{{ t('organizer.pages.tournament.noTournamentMatches') }}</p>
        </article>

        <aside class="org-tournament-match-sidebar">
          <section class="org-panel org-match-progress-card">
            <header class="org-panel-heading"><h2>{{ t('organizer.pages.tournament.progress') }}</h2></header>
            <div class="org-match-progress-overview">
              <div class="org-progress-ring" role="progressbar" :aria-label="t('organizer.pages.tournament.progress')" :aria-valuenow="Math.floor(tournamentStats.completed / Math.max(1, tournamentStats.total) * 100)" aria-valuemin="0" aria-valuemax="100" :style="{ '--match-progress': `${Math.floor(tournamentStats.completed / Math.max(1, tournamentStats.total) * 100)}%` }"><strong>{{ Math.floor(tournamentStats.completed / Math.max(1, tournamentStats.total) * 100) }}%</strong></div>
              <p class="org-match-progress-label"><strong>{{ t('organizer.pages.tournament.matchesCompleted') }}</strong><bdi dir="ltr">{{ t('organizer.matchDashboard.completionCount', { completed: tournamentStats.completed, total: tournamentStats.total }) }}</bdi></p>
            </div>
            <div class="org-match-progress-bar" role="progressbar" :aria-label="t('organizer.pages.tournament.matchesCompleted')" :aria-valuenow="Math.floor(tournamentStats.completed / Math.max(1, tournamentStats.total) * 100)" aria-valuemin="0" aria-valuemax="100"><span :style="{ width: `${Math.floor(tournamentStats.completed / Math.max(1, tournamentStats.total) * 100)}%` }"></span></div>
            <ul class="org-round-progress-list"><li v-for="round in matchRoundProgress" :key="round.roundKey" :class="`is-${round.state}`"><i aria-hidden="true"></i><span>{{ round.label || (round.roundKey === 'qualifiers' ? t('organizer.matchDashboard.qualifiers') : t(`organizer.pages.tournament.${round.roundKey}`)) }}</span><bdi dir="ltr">{{ round.completed }} / {{ round.total }}</bdi></li></ul>
          </section>

          <section class="org-panel org-player-progress-card">
            <header class="org-panel-heading"><h2>{{ t('organizer.pages.tournament.playerProgress') }}</h2><button class="org-text-action" type="button" @click="openPage('seeding')">{{ t('organizer.matchDashboard.viewFullBracket') }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button></header>
            <button v-for="player in matchTopSeeds" :key="player.id" class="org-top-seed-row" type="button" @click="showPlaceholder"><bdi class="org-top-seed-number" dir="ltr">#{{ player.seed }}</bdi><img :src="player.image" alt=""><i :class="['flag', `flag--${player.countryCode || 'england'}`]" aria-hidden="true"></i><span><bdi dir="auto">{{ player.name }}</bdi></span><small>{{ t('organizer.pages.tournament.quarterfinal') }}</small><svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
          </section>

          <section class="org-panel org-table-overview-card">
            <header class="org-panel-heading"><h2>{{ t('organizer.pages.tournament.tableOverview') }}</h2></header>
            <div class="org-table-overview"><article v-for="item in ['inUse','available','unassigned','maintenance']" :key="item" :class="`is-${item}`"><bdi dir="ltr">{{ tableOverview[item] }}</bdi><span>{{ t(`organizer.pages.tournament.${item}`) }}</span></article></div>
          </section>
        </aside>
      </section>
    </template>

    <template v-else-if="tab === 'seeding'">
      <template v-if="isLondonSeedingPage || isRoundRobinSeedingPage">
        <header class="org-seeding-heading org-seeding-heading--reference">
          <div class="org-seeding-heading__copy"><h2>{{ isRoundRobinSeedingPage ? t('organizer.roundRobin.heading') : t('organizer.pages.tournament.seedingTitle') }}</h2><p v-if="!bracketLocked">{{ t('organizer.pages.tournament.pairingHelp') }}</p></div>
          <div v-if="!bracketLocked || isRoundRobinSeedingPage" class="org-seeding-toolbar">
            <div class="org-seeding-actions">
              <button class="org-button org-button--outline" type="button" :disabled="generatingBracket" @click="randomizeSeedingOrder"><svg class="org-icon" aria-hidden="true"><use href="#org-shuffle" /></svg>{{ t('organizer.pages.tournament.randomize') }}</button>
              <button class="org-button org-button--gold org-seeding-generate" type="button" :disabled="generatingBracket" @click="isRoundRobinSeedingPage ? generateRoundRobinSchedule() : generateBracket()"><svg class="org-icon" aria-hidden="true"><use href="#org-bracket" /></svg>{{ isRoundRobinSeedingPage ? t('organizer.roundRobin.generateSchedule') : t('organizer.pages.tournament.generateBracket') }}</button>
            </div>
          </div>
        </header>
        <p v-if="!isRoundRobinSeedingPage && organizerSubscriptionsChecking" class="org-help" role="status">{{ t('organizer.pages.tournament.checkingSeedCustomization') }}</p>
        <div v-else-if="!isRoundRobinSeedingPage && organizerSubscriptionsError" class="org-help" role="alert"><span>{{ t('organizer.pages.tournament.seedCustomizationError') }}</span> <button class="org-text-action" type="button" @click="loadSeedingSubscriptions(true)">{{ t('organizer.common.retry') }}</button></div>
        <p v-else-if="!isRoundRobinSeedingPage && !canCustomizeBracketSeed" class="org-help" role="status">{{ t('organizer.pages.tournament.seedCustomizationUnavailable') }}</p>

        <section class="org-seeding-layout org-seeding-layout--reference" :class="{ 'is-bracket-generated': bracketLocked }">
          <article v-if="!bracketLocked" class="org-panel org-seeding-player-panel">
            <header class="org-panel-heading">
              <h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-users" /></svg>{{ t('organizer.pages.tournament.approvedPlayersList') }} <span>({{ seedingRosterRows.length }})</span><svg class="org-icon org-seeding-approved-icon" aria-label="Approved" role="img"><use href="#org-check-circle" /></svg></h2>
              <label class="org-search"><svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg><input v-model="playerQuery" type="search" placeholder="Search players..."></label>
            </header>
            <p v-if="seedingMode === 'manual'" class="org-help">{{ t('organizer.tournamentExtras.seedingManualHelp') }}</p>
            <div class="org-table-wrap">
              <table class="org-table org-seeding-table org-seeding-table--compact" :class="{ 'org-seeding-table--round-robin': isRoundRobinSeedingPage }">
                <thead><tr><th></th><th>{{ t('organizer.pages.tournament.matchPairHeader') }}</th><th v-if="isRoundRobinSeedingPage">{{ t('organizer.roundRobin.group') }}</th><th>{{ t('organizer.common.player') }}</th><th>{{ t('organizer.common.country') }}</th><th>{{ t('playerRankings.internationalRanking') }}</th><th>{{ t('playerRankings.cueStandingsRanking') }}</th><th>{{ t('playerRankings.billiardsRanking') }}</th><th>{{ t('organizer.common.paymentStatus') }}</th><th>{{ t('organizer.common.actions') }}</th></tr></thead>
                <tbody>
                  <tr v-if="!isTournamentSpecificSeedingPage && seedingRegistrationsPage.loading"><td :colspan="isRoundRobinSeedingPage ? 10 : 9" class="org-seeding-table-state">Loading approved players…</td></tr>
                  <tr v-else-if="!isTournamentSpecificSeedingPage && seedingRegistrationsPage.error"><td :colspan="isRoundRobinSeedingPage ? 10 : 9" class="org-seeding-table-state"><span>{{ seedingRegistrationsPage.error }}</span><button class="org-button" type="button" @click="retrySeedingRegistrations">Try again</button></td></tr>
                  <tr v-else-if="seedingRosterRows.length === 0"><td :colspan="isRoundRobinSeedingPage ? 10 : 9" class="org-seeding-table-state">No approved players are registered for this tournament yet.</td></tr>
                  <tr v-for="row in seedingTableRows" :key="row.registration.id" :class="{ 'is-bye': row.isBye, 'is-pair-start': row.pairSlot === 0, 'is-pair-end': row.pairSlot === 1, 'is-dragging': String(row.registration.id) === draggedSeedingRegistrationId || (row.isBye && row.slotIndex === draggedSeedingByeSlot), 'is-drop-target': String(row.registration.id) === dragTargetRegistrationId }" @dragover.prevent="targetSeedingRowDrag(row)" @drop.stop="dropSeedingRow($event, row)" @dragend="endSeedingRowDrag">
                    <td><button v-if="!row.isBye && canCustomizeSeedingOrder" class="org-seeding-drag" type="button" draggable="true" :aria-label="seedingRowDragLabel(row)" :title="seedingRowDragLabel(row)" @dragstart="startSeedingRowDrag($event, row)" @keydown.arrow-up.prevent="moveSeedingRowByKeyboard(row, -1)" @keydown.arrow-down.prevent="moveSeedingRowByKeyboard(row, 1)">⠿</button><span v-else class="org-seeding-drag-placeholder" aria-hidden="true"></span></td>
                    <td><span class="org-seeding-pair-label"><strong>{{ seedingRowOrderLabel(row) }}</strong><small>{{ row.pairSlot === 0 ? t('organizer.pages.tournament.player1') : t('organizer.pages.tournament.player2') }}</small></span></td>
                    <td v-if="isRoundRobinSeedingPage"><span class="org-round-robin-group-tag">{{ row.group }}</span></td>
                    <td><button v-if="row.isBye && canCustomizeSeedingOrder" class="org-seeding-bye" type="button" draggable="true" :aria-label="t('organizer.pages.tournament.moveBye')" :title="t('organizer.pages.tournament.moveBye')" @dragstart="startSeedingByeDrag($event, row)" @dragend="endSeedingRowDrag" @keydown.arrow-up.prevent="moveByeByKeyboard(row, -1)" @keydown.arrow-down.prevent="moveByeByKeyboard(row, 1)">{{ t('organizer.pages.tournament.bye') }} <span aria-hidden="true">⠿</span></button><span v-else-if="row.isBye" class="org-seeding-bye is-static">{{ t('organizer.pages.tournament.bye') }}</span><span v-else class="org-person"><img v-if="row.player.image" :src="row.player.image" :alt="row.player.name"><span v-else class="org-seeding-player-initials" aria-hidden="true">{{ seedingPlayerInitials(row.player.name) }}</span><bdi dir="auto">{{ row.player.name }}</bdi></span></td>
                    <td><span v-if="row.isBye" class="org-seeding-empty-cell">—</span><span v-else class="org-country"><i v-if="row.player.countryCode" :class="['flag', `flag--${row.player.countryCode}`]" aria-hidden="true"></i>{{ row.player.countryName || row.player.countryShort || '—' }}</span></td>
                    <td>{{ row.isBye ? '—' : row.player.internationalRank ?? '—' }}</td><td>{{ row.isBye ? '—' : row.player.cueArenaRank ?? '—' }}</td><td>{{ row.isBye ? '—' : formatBilliardsRanking(row.player.billiardsRanking, { prefix: false }) }}</td>
                    <td><span :class="['org-status', seedingPaymentStatus(row.registration).className]">{{ seedingPaymentStatus(row.registration).label }}</span></td>
                    <td><button v-if="!row.isBye" class="org-icon-button" type="button" :aria-label="t('organizer.common.actions')" @click="showPlaceholder"><svg class="org-icon" aria-hidden="true"><use href="#org-dots" /></svg></button><span v-else class="org-seeding-empty-cell">—</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>
          <article v-if="!isRoundRobinSeedingPage" class="org-panel org-bracket-preview org-bracket-preview--reference org-bracket-pdf-export">
            <header class="org-panel-heading">
              <h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#i-trophy" /></svg>{{ t('organizer.pages.tournament.bracketPreview') }}</h2>
              <div class="org-bracket-preview__actions">
                <span class="org-bracket-format">{{ t('organizer.pages.tournament.bracketSlots', { format: bracketFormatLabel, count: tournamentBracket.bracketSize }) }}</span>
                <button class="org-button org-button--outline org-bracket-pdf-button" type="button" :disabled="!bracketActionsReady || preparingBracketPdf" :title="bracketActionsReady ? undefined : t('liveBracket.generateBracketFirst')" @click="exportBracketPdf"><svg class="org-icon" aria-hidden="true"><use href="#org-download" /></svg>{{ t('liveBracket.downloadPdf') }}</button>
                <BracketShareDialog :url="liveBracketUrl" :title="tournament.title" :disabled="!bracketActionsReady || !publicBracketShareAllowed" :disabled-reason="bracketActionsReady ? bracketShareDisabledReason : t('liveBracket.generateBracketFirst')" @copied="emit('notice', t('liveBracket.linkCopied'))" />
              </div>
            </header>
            <section class="org-bracket-pdf-details" :aria-label="t('organizer.pages.tournament.bracketDetails')">
              <div class="org-bracket-pdf-brand"><span>CueBoard</span><small>{{ t('organizer.pages.tournament.bracketDetails') }}</small></div>
              <h1>{{ tournament.title }}</h1>
              <div class="org-bracket-pdf-facts">
                <span v-if="tournament.format || tournamentBracket.format"><small>{{ t('organizer.pages.tournament.bracketFormatLabel') }}</small><b>{{ bracketFormatLabel }}</b></span>
                <span v-if="tournament.gameType || tournament.discipline"><small>{{ t('competitionFields.gameType') }}</small><b>{{ [tournament.gameType, tournament.discipline].filter(Boolean).join(' · ') }}</b></span>
                <span v-if="bracketPdfExportDate"><small>{{ t('liveBracket.exportDate') }}</small><b>{{ bracketPdfExportDate }}</b></span>
              </div>
            </section>
            <p v-if="bracketLocked" class="org-success-note">{{ t('organizer.tournamentExtras.bracketGenerated') }}</p>
            <p v-if="bracketLocked && competitionMatchesLoading" class="org-empty" role="status">{{ t('organizer.status.loading') }}</p>
            <div v-if="bracketLocked && competitionMatchesError" class="org-empty" role="alert"><span>{{ competitionMatchesError }}</span><button type="button" class="org-text-action" @click="retryTournamentMatches">{{ t('common.retry') }}</button></div>
            <p v-if="bracketLocked && competitionMatches && !competitionMatches.matches.length" class="org-empty">{{ t('organizer.pages.matches.noTournamentMatches') }}</p>
            <TournamentBracket class="org-bracket-pdf-canvas" :bracket="tournamentBracket" :score-overrides="liveScoreOverrides" :match-actions="bracketMatchActions" embedded @schedule="scheduleBracketMatch" @set-score="scoreBracketMatch" @continue="continueBracketMatch" @view="viewBracketMatch" @notice="(message) => emit('notice', message)" />
          </article>
          <article v-else class="org-panel org-bracket-preview org-bracket-preview--reference org-round-robin-preview">
            <header class="org-panel-heading">
              <h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-users" /></svg>{{ t('organizer.roundRobin.groups') }}</h2>
              <span class="org-bracket-format">{{ t('organizer.roundRobin.groupCount', { groups: tournamentDetails.roundRobinRules.groupCount, matches: tournamentDetails.roundRobinRules.groupMatches }) }}</span>
            </header>
            <div class="org-round-robin-groups">
              <section v-for="group in roundRobinGroupsForSeeding" :key="group.name" class="org-round-robin-group">
                <header><strong>{{ group.name }}</strong><span>{{ t('organizer.roundRobin.groupPlayers', { players: group.players.length, rounds: tournamentDetails.roundRobinRules.roundsPerGroup }) }}</span></header>
                <ol>
                  <li v-for="row in group.players" :key="row.registration.id"><span>{{ t('organizer.roundRobin.seedNumber', { seed: row.seed }) }}</span><bdi dir="auto">{{ row.player.name }}</bdi></li>
                </ol>
                <div class="org-round-robin-fixtures">
                  <strong>{{ t('organizer.roundRobin.firstRoundFixtures') }}</strong>
                  <p v-for="(fixture, index) in group.firstRoundFixtures" :key="`${group.name}-fixture-${index}`"><bdi dir="auto">{{ fixture[0].player.name }}</bdi> vs <bdi dir="auto">{{ fixture[1].player.name }}</bdi></p>
                </div>
              </section>
            </div>
            <p v-if="generated" class="org-success-note">{{ t('organizer.roundRobin.scheduleGenerated') }}</p>
          </article>
        </section>
      </template>

      <template v-else>
        <header class="org-seeding-heading">
          <div><h2>{{ t('organizer.pages.tournament.seedingTitle') }}</h2><p v-if="!bracketLocked">{{ t('organizer.pages.tournament.pairingHelp') }}</p></div>
          <div v-if="!bracketLocked" class="org-seeding-actions"><button class="org-button org-button--outline" type="button" :disabled="generatingBracket" @click="randomizeSeedingOrder"><svg class="org-icon" aria-hidden="true"><use href="#org-shuffle" /></svg>{{ t('organizer.pages.tournament.randomize') }}</button><button class="org-button org-button--gold" type="button" :disabled="generatingBracket" @click="generateBracket">{{ t('organizer.pages.tournament.generateBracket') }}</button></div>
        </header>
        <p v-if="organizerSubscriptionsChecking" class="org-help" role="status">{{ t('organizer.pages.tournament.checkingSeedCustomization') }}</p>
        <div v-else-if="organizerSubscriptionsError" class="org-help" role="alert"><span>{{ t('organizer.pages.tournament.seedCustomizationError') }}</span> <button class="org-text-action" type="button" @click="loadSeedingSubscriptions(true)">{{ t('organizer.common.retry') }}</button></div>
        <p v-else-if="!canCustomizeBracketSeed" class="org-help" role="status">{{ t('organizer.pages.tournament.seedCustomizationUnavailable') }}</p>
        <section class="org-seeding-layout" :class="{ 'is-bracket-generated': bracketLocked }"><article v-if="!bracketLocked" class="org-panel org-seeding-player-panel"><header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#i-user" /></svg>{{ t('organizer.pages.tournament.approvedPlayersList') }} <span>({{ seedingRosterRows.length }})</span></h2><label class="org-search"><svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg><input v-model="playerQuery" type="search" :placeholder="t('organizer.pages.tournament.searchPlayers')"></label></header><div class="org-table-wrap"><table class="org-table org-seeding-table"><thead><tr><th></th><th>{{ t('organizer.pages.tournament.matchPairHeader') }}</th><th>{{ t('organizer.common.player') }}</th><th>{{ t('organizer.common.country') }}</th><th>{{ t('playerRankings.internationalRanking') }}</th><th>{{ t('playerRankings.cueStandingsRanking') }}</th><th>{{ t('playerRankings.billiardsRanking') }}</th><th>{{ t('organizer.common.paymentStatus') }}</th><th>{{ t('organizer.common.actions') }}</th></tr></thead><tbody>
          <tr v-if="seedingRegistrationsPage.loading"><td colspan="9" class="org-seeding-table-state">Loading approved players…</td></tr>
          <tr v-else-if="seedingRegistrationsPage.error"><td colspan="9" class="org-seeding-table-state"><span>{{ seedingRegistrationsPage.error }}</span><button class="org-button" type="button" @click="retrySeedingRegistrations">Try again</button></td></tr>
          <tr v-else-if="seedingRosterRows.length === 0"><td colspan="9" class="org-seeding-table-state">No approved players are registered for this tournament yet.</td></tr>
          <tr v-for="row in seedingTableRows" :key="row.registration.id" :class="{ 'is-bye': row.isBye, 'is-pair-start': row.pairSlot === 0, 'is-pair-end': row.pairSlot === 1, 'is-dragging': String(row.registration.id) === draggedSeedingRegistrationId || (row.isBye && row.slotIndex === draggedSeedingByeSlot), 'is-drop-target': String(row.registration.id) === dragTargetRegistrationId }" @dragover.prevent="targetSeedingRowDrag(row)" @drop.stop="dropSeedingRow($event, row)" @dragend="endSeedingRowDrag">
            <td><button v-if="!row.isBye && canCustomizeSeedingOrder" class="org-seeding-drag" type="button" draggable="true" :aria-label="seedingRowDragLabel(row)" :title="seedingRowDragLabel(row)" @dragstart="startSeedingRowDrag($event, row)" @keydown.arrow-up.prevent="moveSeedingRowByKeyboard(row, -1)" @keydown.arrow-down.prevent="moveSeedingRowByKeyboard(row, 1)">⠿</button><span v-else class="org-seeding-drag-placeholder" aria-hidden="true"></span></td>
            <td><span class="org-seeding-pair-label"><strong>{{ seedingRowOrderLabel(row) }}</strong><small>{{ row.pairSlot === 0 ? t('organizer.pages.tournament.player1') : t('organizer.pages.tournament.player2') }}</small></span></td>
            <td><button v-if="row.isBye && canCustomizeSeedingOrder" class="org-seeding-bye" type="button" draggable="true" :aria-label="t('organizer.pages.tournament.moveBye')" :title="t('organizer.pages.tournament.moveBye')" @dragstart="startSeedingByeDrag($event, row)" @dragend="endSeedingRowDrag" @keydown.arrow-up.prevent="moveByeByKeyboard(row, -1)" @keydown.arrow-down.prevent="moveByeByKeyboard(row, 1)">{{ t('organizer.pages.tournament.bye') }} <span aria-hidden="true">⠿</span></button><span v-else-if="row.isBye" class="org-seeding-bye is-static">{{ t('organizer.pages.tournament.bye') }}</span><span v-else class="org-person"><img v-if="row.player.image" :src="row.player.image" :alt="row.player.name"><span v-else class="org-seeding-player-initials" aria-hidden="true">{{ seedingPlayerInitials(row.player.name) }}</span><bdi dir="auto">{{ row.player.name }}</bdi></span></td>
            <td><span v-if="row.isBye" class="org-seeding-empty-cell">—</span><span v-else class="org-country"><i v-if="row.player.countryCode" :class="{ flag: true, ['flag--' + row.player.countryCode]: true }" aria-hidden="true"></i>{{ row.player.countryName || row.player.countryShort || '—' }}</span></td>
            <td>{{ row.isBye ? '—' : row.player.internationalRank ?? '—' }}</td><td>{{ row.isBye ? '—' : row.player.cueArenaRank ?? '—' }}</td><td>{{ row.isBye ? '—' : formatBilliardsRanking(row.player.billiardsRanking, { prefix: false }) }}</td>
            <td><span :class="['org-status', seedingPaymentStatus(row.registration).className]">{{ seedingPaymentStatus(row.registration).label }}</span></td>
            <td><button v-if="!row.isBye" class="org-icon-button" type="button" :aria-label="t('organizer.common.actions')" @click="showPlaceholder">•••</button><span v-else class="org-seeding-empty-cell">—</span></td>
          </tr>
        </tbody></table></div></article>
        <article class="org-panel org-bracket-preview org-bracket-pdf-export">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#i-trophy" /></svg>{{ t('organizer.pages.tournament.bracketPreview') }}</h2><div class="org-bracket-preview__actions"><span class="org-bracket-format">{{ t('organizer.pages.tournament.bracketSlots', { format: bracketFormatLabel, count: tournamentBracket.bracketSize }) }}</span><button class="org-button org-button--outline org-bracket-pdf-button" type="button" :disabled="!bracketActionsReady || preparingBracketPdf" :title="bracketActionsReady ? undefined : t('liveBracket.generateBracketFirst')" @click="exportBracketPdf"><svg class="org-icon" aria-hidden="true"><use href="#org-download" /></svg>{{ t('liveBracket.downloadPdf') }}</button><BracketShareDialog :url="liveBracketUrl" :title="tournament.title" :disabled="!bracketActionsReady || !publicBracketShareAllowed" :disabled-reason="bracketActionsReady ? bracketShareDisabledReason : t('liveBracket.generateBracketFirst')" @copied="emit('notice', t('liveBracket.linkCopied'))" /></div></header>
          <section class="org-bracket-pdf-details" :aria-label="t('organizer.pages.tournament.bracketDetails')">
            <div class="org-bracket-pdf-brand"><span>CueBoard</span><small>{{ t('organizer.pages.tournament.bracketDetails') }}</small></div>
            <h1>{{ tournament.title }}</h1>
            <div class="org-bracket-pdf-facts">
              <span v-if="tournament.format || tournamentBracket.format"><small>{{ t('organizer.pages.tournament.bracketFormatLabel') }}</small><b>{{ bracketFormatLabel }}</b></span>
              <span v-if="tournament.gameType || tournament.discipline"><small>{{ t('competitionFields.gameType') }}</small><b>{{ [tournament.gameType, tournament.discipline].filter(Boolean).join(' · ') }}</b></span>
              <span v-if="bracketPdfExportDate"><small>{{ t('liveBracket.exportDate') }}</small><b>{{ bracketPdfExportDate }}</b></span>
            </div>
          </section>
          <p v-if="bracketLocked" class="org-success-note">{{ t('organizer.tournamentExtras.bracketGenerated') }}</p><p v-if="bracketLocked && competitionMatchesLoading" class="org-empty" role="status">{{ t('organizer.status.loading') }}</p><div v-if="bracketLocked && competitionMatchesError" class="org-empty" role="alert"><span>{{ competitionMatchesError }}</span><button type="button" class="org-text-action" @click="retryTournamentMatches">{{ t('common.retry') }}</button></div><p v-if="bracketLocked && competitionMatches && !competitionMatches.matches.length" class="org-empty">{{ t('organizer.pages.matches.noTournamentMatches') }}</p>
          <TournamentBracket class="org-bracket-pdf-canvas" :bracket="tournamentBracket" :score-overrides="liveScoreOverrides" :match-actions="bracketMatchActions" embedded @schedule="scheduleBracketMatch" @set-score="scoreBracketMatch" @continue="continueBracketMatch" @view="viewBracketMatch" @notice="(message) => emit('notice', message)" />
        </article></section>
      </template>
    </template>

    <SetMatchScoreDialog v-if="scoreDialogMatch" :match="scoreDialogMatch" :score="scoreDialogInitialScore" :loading="scoreDialogLoading" :saving="scoreDialogSaving" :error="scoreDialogError" @close="clearScoreDialog" @submit="submitMatchScore" />
    <UpdateMatchScheduleDialog v-if="scheduleMatch" :match="scheduleMatch" :venues="scheduleVenues" :competition="tournamentDetails" :timezone-settings-to="{ name: 'organizer-tournament-edit', params: { id: route.params.id }, query: { step: 4 } }" :saving="scheduleSaving" :error="scheduleError" :field-errors="scheduleFieldErrors" @close="!scheduleSaving && (scheduleMatchId = null)" @clear-error="clearScheduleError" @submit="submitMatchSchedule" />
    <SetMatchWinnerDialog v-if="winnerMatch" :match="winnerMatch" :discipline="tournamentDetails.discipline || tournamentDetails.game_type || tournamentDetails.gameType || ''" :saving="winnerSaving" :error="winnerError" @close="!winnerSaving && (winnerMatchId = null)" @submit="submitMatchWinner" />
  </div>
</template>
