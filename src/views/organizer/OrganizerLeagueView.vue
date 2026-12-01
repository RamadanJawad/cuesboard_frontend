<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import EmptyState from '../../components/common/EmptyState.vue';
import { knownCounts } from '../../utils/knownCounts';
import CompetitionShareLink from '../../components/common/CompetitionShareLink.vue';
import OrganizerCompetitionHero from '../../components/organizer/OrganizerCompetitionHero.vue';
import OrganizerCompetitionNav from '../../components/organizer/OrganizerCompetitionNav.vue';
import OrganizerRegistrationSummary from '../../components/organizer/OrganizerRegistrationSummary.vue';
import OrganizerRecentActivity from '../../components/organizer/OrganizerRecentActivity.vue';
import OrganizerPaymentFlow from '../../components/organizer/OrganizerPaymentFlow.vue';
import OrganizerManagementStatCard from '../../components/organizer/OrganizerManagementStatCard.vue';
import UpdateMatchScheduleDialog from '../../components/organizer/UpdateMatchScheduleDialog.vue';
import GenerateLeagueFixturesDialog from '../../components/organizer/GenerateLeagueFixturesDialog.vue';
import SetMatchWinnerDialog from '../../components/organizer/SetMatchWinnerDialog.vue';
import { competitionProcessStatusKey } from '../../constants/competitionProcessStatus';
import { paginateRows } from '../../utils/leagueFixtures';
import '../../assets/styles/organizer-league-layout.css';

const emit = defineEmits(['notice']);
const DRAFT_ID = 'draft-current';
const REGISTRATION_STATUS_KEYS = ['pending', 'payment_link_sent', 'payment_under_review', 'approved', 'rejected', 'payment_rejected'];
const ACTIVE_REGISTRATION_STATUS_KEYS = ['pending', 'payment_link_sent', 'payment_under_review', 'approved'];
const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, d, locale } = useI18n();
const draft = computed(() => store.getters['createLeague/draft']);
const draftLoading = computed(() => store.getters['createLeague/loading']);
const draftError = computed(() => store.getters['createLeague/error']);
const tab = computed(() => route.meta.leagueTab || 'overview');
const management = computed(() => store.getters['leagueManagement/byId'](route.params.id));
const league = computed(() => route.params.id === DRAFT_ID ? draft.value : store.getters['leagueManagement/leagueById'](route.params.id));
const loading = computed(() => store.getters['leagueManagement/loading']);
const loadError = computed(() => store.getters['leagueManagement/error']);
const saving = computed(() => store.getters['leagueManagement/saving']);
const registrations = computed(() => management.value?.registrations || []);
const fixtures = computed(() => management.value?.fixtures || []);
const totalFixtures = computed(() => fixtures.value.length);
const apiRegistrationStatusRows = computed(() => {
  const counts = knownCounts(management.value?.registrationCounts, REGISTRATION_STATUS_KEYS);
  if (!counts) return null;
  const keys = Object.keys(counts);
  const hasCompleteCounts = REGISTRATION_STATUS_KEYS.every((key) => Object.hasOwn(counts, key));
  const total = keys.reduce((sum, key) => sum + Number(counts[key]), 0);
  return keys.map((key) => ({
    key,
    value: Number(counts[key]),
    label: t(`registrationUi.status.${key}`),
    tone: key === 'approved' ? 'success' : key.includes('rejected') ? 'danger' : key === 'pending' ? 'warning' : 'info',
    icon: key === 'approved' ? 'org-check-circle' : key.includes('rejected') ? 'org-x-circle' : key === 'pending' ? 'org-clock' : 'org-card',
    pct: hasCompleteCounts ? Math.round(Number(counts[key]) / Math.max(1, total) * 100) : null,
  }));
});
const activeRegistrationCount = computed(() => {
  const counts = knownCounts(management.value?.registrationCounts, ACTIVE_REGISTRATION_STATUS_KEYS);
  if (counts) return ACTIVE_REGISTRATION_STATUS_KEYS.every((key) => Object.hasOwn(counts, key))
    ? ACTIVE_REGISTRATION_STATUS_KEYS.reduce((sum, key) => sum + counts[key], 0)
    : management.value?.registrationsError && !registrations.value.length ? null : leagueRegistrations.value.length;
  return management.value?.registrationsError && !registrations.value.length ? null : leagueRegistrations.value.length;
});
const approvedRegistrationCount = computed(() => {
  const counts = knownCounts(management.value?.registrationCounts, ['approved']);
  if (counts) return counts.approved;
  if (apiRegistrationStatusRows.value && management.value?.registrationsError && !registrations.value.length) return null;
  return management.value?.registrationsError && !registrations.value.length ? null : approvedRegistrations.value.length;
});
const leagueProcessStatus = computed(() => management.value?.processStatus || '');
const leagueProcessStatusLabel = computed(() => {
  const key = competitionProcessStatusKey(leagueProcessStatus.value);
  return key ? t(`competitionProcessStatus.${key}`) : t(`organizer.status.${management.value?.status || 'draft'}`);
});
const hasStarted = computed(() => management.value?.hasStarted === true || management.value?.isMatchGenerated === true);
const canGenerateFixtures = computed(() => management.value?.canGenerateFixtures === true);
const eligibleApprovedPlayersCount = computed(() => management.value?.eligibleApprovedPlayersCount ?? null);
const expectedFixtureRoundCount = computed(() => management.value?.expectedFixtureRoundCount ?? null);
const expectedFixtureMatchCount = computed(() => management.value?.expectedFixtureMatchCount ?? null);
const generatedRoundCount = computed(() => management.value?.generatedRoundCount ?? 0);
const generatedMatchCount = computed(() => management.value?.generatedMatchCount ?? 0);
const rosterLocked = computed(() => hasStarted.value || ['in_progress', 'completed'].includes(leagueProcessStatus.value));
const pendingRegistrationCount = computed(() => apiRegistrationStatusRows.value
  ? apiRegistrationStatusRows.value.find((item) => item.key === 'pending')?.value
    ?? (management.value?.registrationsError && !registrations.value.length ? null : pendingRequests.value.length)
  : management.value?.registrationsError && !registrations.value.length ? null : pendingRequests.value.length);
const venueList = computed(() => league.value?.venues || []);
const maxPlayers = computed(() => Number(league.value?.format?.maxPlayers) || 0);
const entryFee = computed(() => Number(league.value?.format?.entryFee) || 0);
const hasKnownMaxPlayers = computed(() => league.value?.format?.maxPlayers !== null
  && league.value?.format?.maxPlayers !== undefined && league.value?.format?.maxPlayers !== '');
const hasKnownEntryFee = computed(() => league.value?.format?.entryFee !== null
  && league.value?.format?.entryFee !== undefined && league.value?.format?.entryFee !== '');
const maxPlayersDisplay = computed(() => hasKnownMaxPlayers.value ? maxPlayers.value : t('common.status.unavailable'));
const approvalRequired = computed(() => league.value?.basic?.approvalRequired ?? league.value?.format?.approvalRequired);
const approvalLabel = computed(() => typeof approvalRequired.value === 'boolean'
  ? t(approvalRequired.value ? 'createLeagueUi.options.approvalRequired' : 'createLeagueUi.options.automaticApproval')
  : t('common.status.unavailable'));
const localeTag = computed(() => locale.value === 'ar' ? 'ar-OM' : 'en-OM');
const seasonDates = computed(() => {
  const start = league.value?.schedule?.startDate;
  const end = league.value?.schedule?.endDate;
  const format = (value, includeYear = true) => new Intl.DateTimeFormat(localeTag.value, includeYear
    ? { month: 'short', day: 'numeric', year: 'numeric' }
    : { month: 'short', day: 'numeric' }).format(new Date(value + 'T12:00:00'));
  if (start && end) return format(start, start.slice(0, 4) !== end.slice(0, 4)) + ' – ' + format(end);
  if (start) return format(start);
  if (end) return format(end);
  return '';
});
const primaryVenue = computed(() => venueList.value.find((venue) => venue.primary) || venueList.value[0] || null);
const venueStats = computed(() => ({
  total: venueList.value.length,
  tables: venueList.value.reduce((sum, venue) => sum + (Number(venue.tables) || 0), 0),
  primary: primaryVenue.value?.name || '',
  assignedFixtures: fixtures.value.filter((fixture) => venueList.value.some((venue) => venue.id === fixture.venueId)).length,
}));
const playerCatalog = computed(() => store.getters['players/items'] || []);
function catalogPlayer(playerId) {
  return playerCatalog.value.find((player) => player.id === playerId)
    || registrations.value.find((registration) => registration.playerId === playerId)
    || { id: playerId, name: '', country: '', countryCode: '' };
}
const leagueRegistrations = computed(() => registrations.value.map((registration) => {
  const player = catalogPlayer(registration.playerId);
  const shortCodes = { england: 'ENG', scotland: 'SCO', wales: 'WAL', ie: 'IRL' };
  return {
    ...player,
    ...registration,
    playerName: registration.playerName || player.name || '',
    image: player.image || '',
    country: player.country || '',
    countryCode: player.countryCode || '',
    countryShort: shortCodes[player.countryCode] || String(player.countryCode || '').slice(0, 3).toUpperCase(),
  };
}));
const approvedRegistrations = computed(() => leagueRegistrations.value.filter((item) => item.approvalStatus === 'approved'));
const pendingRequests = computed(() => leagueRegistrations.value.filter((item) => item.approvalStatus === 'pending'));
const paidCount = computed(() => !hasKnownEntryFee.value ? null : entryFee.value > 0 ? leagueRegistrations.value.filter((item) => item.paymentStatus === 'paid').length : 0);
const feesDue = computed(() => !hasKnownEntryFee.value ? null : entryFee.value > 0 ? leagueRegistrations.value.filter((item) => ['awaiting_payment', 'payment_sent'].includes(item.paymentStatus)).length : 0);
const pointsRows = computed(() => management.value?.standings || []);
const standingsByPlayer = computed(() => new Map(pointsRows.value.map((row) => [row.playerId, row])));
const standings = computed(() => pointsRows.value);
const filteredStandings = computed(() => standings.value.filter((row) => !standingsQuery.value.trim()
  || [row.name, row.club].join(' ').toLowerCase().includes(standingsQuery.value.trim().toLowerCase())));
const leagueLeaders = computed(() => standings.value.slice(0, 4));
const completedFixtures = computed(() => fixtures.value.filter((fixture) => fixture.status === 'completed'));
const scheduledFixtures = computed(() => fixtures.value.filter((fixture) => fixture.status === 'scheduled'));
const awaitingScoreFixtures = computed(() => fixtures.value.filter((fixture) => fixture.status === 'awaitingScore'));
const progressPercent = computed(() => Math.round(completedFixtures.value.length / Math.max(1, totalFixtures.value) * 100));
const nextFixtures = computed(() => scheduledFixtures.value.slice().sort((a, b) => a.dateTime.localeCompare(b.dateTime)).slice(0, 4));
const completedRecent = computed(() => completedFixtures.value.slice().sort((a, b) => b.dateTime.localeCompare(a.dateTime)).slice(0, 4));
const scheduleDays = computed(() => (league.value?.schedule?.matchDays || []).map((day) => t('createLeagueUi.days.' + day)));
const currencyCode = computed(() => league.value?.format?.currency || 'GBP');
const entryFeeLabel = computed(() => hasKnownEntryFee.value
  ? new Intl.NumberFormat(localeTag.value, { style: 'currency', currency: currencyCode.value, maximumFractionDigits: 0 }).format(entryFee.value)
  : t('common.status.unavailable'));
const registrationActionLabel = computed(() => t(management.value?.registrationOpen ? 'organizer.leagueManagement.closeRegistration' : 'organizer.leagueManagement.openRegistration'));
const leagueHero = computed(() => ({
  title: league.value?.basic?.name || '',
  cover: league.value?.basic?.cover || league.value?.additional?.cover || '',
  coverCrop: league.value?.basic?.coverCrop || league.value?.additional?.coverCrop,
  status: management.value?.processStatus || management.value?.status || '',
}));
const heroPrimaryRows = computed(() => {
  if (!league.value) return [];
  const location = [league.value.basic.city || primaryVenue.value?.city, league.value.basic.country].filter(Boolean).join(', ');
  const dateValue = seasonDates.value;
  return [
    { key: 'season', icon: 'org-calendar', value: dateValue, label: league.value.schedule.seasonName || t('organizer.leagueDetail.schedule') },
    { key: 'location', icon: 'org-pin', value: primaryVenue.value?.name || location, label: location || t('organizer.leagueManagement.venue') },
    { key: 'organizer', icon: 'org-users', value: league.value.basic.organizer, label: t('createLeague.fields.organizer') },
    { key: 'game', icon: 'org-eight-ball', value: league.value.format.gameType, label: t('createLeague.fields.gameType') },
  ].filter((row) => row.value);
});
const heroSecondaryRows = computed(() => {
  if (!league.value) return [];
  return [
    { key: 'format', icon: 'org-trophy', tone: 'gold', value: t('createLeague.roundRobin'), label: t('common.labels.format') },
    { key: 'players', icon: 'org-users', tone: 'gold', value: (approvedRegistrationCount.value ?? '—') + ' / ' + maxPlayersDisplay.value, label: t('organizer.leagueManagement.approvedPlayers') },
    { key: 'progress', icon: 'org-calendar', tone: 'gold', value: completedFixtures.value.length + ' / ' + totalFixtures.value, label: t('organizer.leagueManagement.matchesPlayed') },
    { key: 'entryFee', icon: 'org-coin', tone: 'gold', value: entryFeeLabel.value, label: t('createLeague.fields.entryFee') },
  ];
});
const tabs = computed(() => [
  { key: 'overview', route: 'organizer-league', label: t('organizer.leagueDetail.tabs.overview') },
  { key: 'players', route: 'organizer-league-players', label: t('organizer.leagueDetail.tabs.players') },
  ...(String(league.value?.format?.registrationType || '').toLowerCase() === 'invite_only'
    ? [{ key: 'invitations', route: 'organizer-league-invitations', label: t('organizer.leagueDetail.tabs.invitations') }]
    : []),
  { key: 'matches', route: 'organizer-league-matches', label: t('organizer.leagueDetail.tabs.matches') },
  { key: 'standings', route: 'organizer-league-standings', label: t('organizer.leagueDetail.tabs.standings') },
  { key: 'venues', route: 'organizer-league-venues', label: t('organizer.leagueDetail.tabs.venues') },
].map((item) => ({ key: item.key, label: item.label, to: { name: item.route, params: { id: route.params.id } } })));
const registrationSegments = computed(() => {
  if (apiRegistrationStatusRows.value) {
    if (REGISTRATION_STATUS_KEYS.every((key) => apiRegistrationStatusRows.value.some((item) => item.key === key))) {
      const total = Math.max(1, apiRegistrationStatusRows.value.reduce((sum, item) => sum + item.value, 0));
      return apiRegistrationStatusRows.value.map((item) => ({ ...item, width: (item.value / total * 100) + '%' }));
    }
    if (management.value?.registrationsError) return [];
  }
  if (management.value?.registrationsError && !registrations.value.length) return [];
  const total = Math.max(1, leagueRegistrations.value.length);
  const states = [
    { key: 'approved', value: approvedRegistrations.value.length, tone: 'success' },
    { key: 'pending', value: pendingRequests.value.length, tone: 'warning' },
    { key: 'rejected', value: leagueRegistrations.value.filter((item) => item.approvalStatus === 'rejected').length, tone: 'danger' },
  ];
  return states.map((item) => ({ ...item, width: (item.value / total * 100) + '%' }));
});
const registrationMetrics = computed(() => {
  if (apiRegistrationStatusRows.value && (apiRegistrationStatusRows.value.length === REGISTRATION_STATUS_KEYS.length || management.value?.registrationsError)) return apiRegistrationStatusRows.value;
  if (management.value?.registrationsError && !registrations.value.length) return [];
  return [
    { key: 'approved', value: approvedRegistrations.value.length, tone: 'success', icon: 'org-check-circle', label: t('organizer.leagueManagement.approvedPlayers'), pct: Math.round(approvedRegistrations.value.length / Math.max(1, leagueRegistrations.value.length) * 100) },
    { key: 'requests', value: pendingRequests.value.length, tone: 'warning', icon: 'org-clock', label: t('organizer.leagueManagement.pendingRequests'), pct: Math.round(pendingRequests.value.length / Math.max(1, leagueRegistrations.value.length) * 100) },
    { key: 'paid', value: paidCount.value, tone: 'info', icon: 'org-card', label: t('organizer.leagueManagement.paidPlayers'), pct: paidCount.value == null ? null : Math.round(paidCount.value / Math.max(1, approvedRegistrations.value.length) * 100) },
    { key: 'due', value: feesDue.value, tone: 'danger', icon: 'org-alert', label: t('organizer.leagueManagement.feesDue'), pct: feesDue.value == null ? null : Math.round(feesDue.value / Math.max(1, approvedRegistrations.value.length) * 100) },
  ];
});
const registrationTotal = computed(() => {
  if (!management.value?.registrationsError) return activeRegistrationCount.value;
  const counts = knownCounts(management.value?.registrationCounts, [...REGISTRATION_STATUS_KEYS, 'total']);
  if (counts?.total != null) return counts.total;
  return apiRegistrationStatusRows.value?.length === 6
    ? apiRegistrationStatusRows.value.reduce((total, item) => total + item.value, 0)
    : null;
});
const playerStats = computed(() => [
  { key: 'registered', value: activeRegistrationCount.value, max: hasKnownMaxPlayers.value ? maxPlayers.value : null, pct: hasKnownMaxPlayers.value && activeRegistrationCount.value != null ? Math.round(activeRegistrationCount.value / Math.max(1, maxPlayers.value) * 100) : null, tone: 'gold', icon: 'org-users', label: t('organizer.leagueManagement.playersRegistered') },
  { key: 'approved', value: approvedRegistrationCount.value, pct: approvedRegistrationCount.value == null || activeRegistrationCount.value == null ? null : Math.round(approvedRegistrationCount.value / Math.max(1, activeRegistrationCount.value) * 100), tone: 'success', icon: 'org-check-circle', label: t('organizer.leagueManagement.approvedPlayers') },
  { key: 'requests', value: pendingRegistrationCount.value, pct: pendingRegistrationCount.value == null || activeRegistrationCount.value == null ? null : Math.round(pendingRegistrationCount.value / Math.max(1, activeRegistrationCount.value) * 100), tone: 'warning', icon: 'org-clock', label: t('organizer.leagueManagement.pendingRequests') },
  { key: 'paid', value: paidCount.value, pct: paidCount.value == null ? null : Math.round(paidCount.value / Math.max(1, approvedRegistrations.value.length) * 100), tone: 'success', icon: 'org-card', label: t('organizer.leagueManagement.paidPlayers') },
  { key: 'due', value: feesDue.value, pct: feesDue.value == null ? null : Math.round(feesDue.value / Math.max(1, approvedRegistrations.value.length) * 100), tone: feesDue.value ? 'danger' : 'gold', icon: 'org-coin', label: t('organizer.leagueManagement.feesDue') },
]);
const matchStats = computed(() => [
  { key: 'played', value: completedFixtures.value.length, pct: progressPercent.value, tone: 'success', icon: 'org-check-circle', label: t('organizer.leagueManagement.matchesPlayed') },
  { key: 'remaining', value: totalFixtures.value ? Math.max(0, totalFixtures.value - completedFixtures.value.length) : '—', pct: totalFixtures.value ? 100 - progressPercent.value : 0, tone: 'warning', icon: 'org-clock', label: t('organizer.leagueManagement.matchesRemaining') },
  { key: 'scheduled', value: scheduledFixtures.value.length, pct: Math.round(scheduledFixtures.value.length / Math.max(1, totalFixtures.value) * 100), tone: 'gold', icon: 'org-calendar', label: t('organizer.leagueManagement.upcomingFixtures') },
  { key: 'awaiting', value: awaitingScoreFixtures.value.length, pct: Math.round(awaitingScoreFixtures.value.length / Math.max(1, totalFixtures.value) * 100), tone: 'danger', icon: 'org-alert', label: t('organizer.pages.matches.awaitingScore') },
]);
const activityItems = computed(() => (management.value?.activity || []).map((item) => {
  const player = item.playerId ? catalogPlayer(item.playerId).name : '';
  const fixture = fixtures.value.find((match) => match.id === item.matchId);
  const venue = venueList.value.find((itemVenue) => itemVenue.id === item.venueId);
  const fixtureName = fixture ? fixture.playerIds.map((id) => catalogPlayer(id).name).join(' vs ') : '';
  const activityKey = {
    registration_approved: 'requestApproved',
    registration_rejected: 'requestRejected',
    payment_received: 'paymentReceivedActivity',
    payment_requested: 'paymentRequestedActivity',
    registration_received: 'registrationReceivedActivity',
    registration_opened: 'registrationOpenedActivity',
    registration_closed: 'registrationClosedActivity',
    fixture_completed: 'fixtureCompletedActivity',
    fixture_scheduled: 'fixtureScheduledActivity',
    venue_confirmed: 'venueConfirmedActivity',
  }[item.kind] || 'registrationReceivedActivity';
  const icons = { registration_approved: 'org-check-circle', registration_rejected: 'org-x-circle', payment_received: 'org-card', payment_requested: 'org-mail-send', registration_received: 'org-user-plus', registration_opened: 'org-user-check', registration_closed: 'org-eye-off', fixture_completed: 'org-calendar', fixture_scheduled: 'org-clock', venue_confirmed: 'org-pin' };
  const tones = { registration_approved: 'success', payment_received: 'success', fixture_completed: 'success', registration_received: 'info', fixture_scheduled: 'warning', registration_rejected: 'danger' };
  return {
    ...item,
    title: t('organizer.leagueManagement.' + activityKey, { player, fixture: fixtureName, venue: venue?.name || '' }),
    detail: item.detail || '',
    timeLabel: d(new Date(item.date), 'short'),
    icon: icons[item.kind] || 'org-pulse',
    tone: tones[item.kind] || 'neutral',
  };
}));
const roundFilter = ref('all');
const statusFilter = ref('all');
const fixtureQuery = ref('');
const playerQuery = ref('');
const standingsQuery = ref('');
const approvalFilter = ref('all');
const paymentFilter = ref('all');
const selectedRegistrations = ref([]);
const openRegistrationMenuId = ref('');
const requestedLeagueId = ref('');
const registrationMenuPosition = ref({ top: 0, left: 0 });
const registrationMenuRef = ref(null);
const registrationMenuTriggerRef = ref(null);
const activeRegistrationMenu = computed(() => leagueRegistrations.value.find((item) => item.id === openRegistrationMenuId.value) || null);
const roundOptions = computed(() => [...new Set(fixtures.value.map((fixture) => fixture.round))].sort((a, b) => a - b));
const roundProgress = computed(() => roundOptions.value.map((round) => {
  const roundFixtures = fixtures.value.filter((fixture) => fixture.round === round);
  return {
    round,
    total: roundFixtures.length,
    completed: roundFixtures.filter((fixture) => fixture.status === 'completed').length,
  };
}));
const matchWeekCount = computed(() => roundOptions.value.length);
const failedVenueImages = ref([]);
const filteredRegistrations = computed(() => leagueRegistrations.value
  .filter((registration) => approvalFilter.value === 'all' || registration.approvalStatus === approvalFilter.value)
  .filter((registration) => paymentFilter.value === 'all' || registration.paymentStatus === paymentFilter.value)
  .filter((registration) => !playerQuery.value.trim() || [registration.playerName, registration.club, registration.country].join(' ').toLowerCase().includes(playerQuery.value.trim().toLowerCase())));
const filteredFixtures = computed(() => fixtures.value
  .filter((fixture) => roundFilter.value === 'all' || fixture.round === Number(roundFilter.value))
  .filter((fixture) => statusFilter.value === 'all' || fixture.status === statusFilter.value)
  .filter((fixture) => {
    const players = fixture.playerIds.map((id) => catalogPlayer(id).name).join(' ');
    return !fixtureQuery.value.trim() || (players + ' ' + fixture.roundLabel + ' ' + fixture.matchNumber).toLowerCase().includes(fixtureQuery.value.trim().toLowerCase());
  })
  .slice()
  .sort((a, b) => a.round - b.round || a.matchNumber - b.matchNumber || a.id.localeCompare(b.id)));
const fixturePage = ref(1);
const fixturePageData = computed(() => paginateRows(filteredFixtures.value, fixturePage.value, 25));
const pagedFixtures = computed(() => fixturePageData.value.items);
watch([roundFilter, statusFilter, fixtureQuery], () => { fixturePage.value = 1; });
watch(() => filteredFixtures.value.length, () => { fixturePage.value = Math.min(fixturePage.value, fixturePageData.value.pageCount); });
const capacityPercent = computed(() => activeRegistrationCount.value == null || !hasKnownMaxPlayers.value
  ? null
  : Math.min(100, Math.round(activeRegistrationCount.value / Math.max(1, maxPlayers.value) * 100)));
const paymentHelper = computed(() => !hasKnownEntryFee.value
  ? t('emptyStates.noFeeDetailsOrganizer')
  : entryFee.value === 0
  ? t('organizer.leagueManagement.paymentNotRequired')
  : management.value?.payment?.paymentUrl ? management.value.payment.helperText : t('organizer.leagueManagement.paymentLinkUnavailable'));
const paymentNote = computed(() => !hasKnownEntryFee.value
  ? t('emptyStates.noFeeDetailsOrganizer')
  : entryFee.value === 0
  ? t('organizer.leagueManagement.paymentNotRequired')
  : t('organizer.leagueManagement.manualCollection'));
const paymentEmailHref = computed(() => {
  const paymentUrl = management.value?.payment?.paymentUrl;
  if (!paymentUrl) return '';
  const subject = league.value?.basic?.name || t('organizer.leagueDetail.overview');
  return 'mailto:?subject=' + encodeURIComponent(subject + ' payment details') + '&body=' + encodeURIComponent(paymentUrl);
});
const scheduleInfoRows = computed(() => {
  const schedule = league.value?.schedule || {};
  return [
    { key: 'matchDays', label: t('createLeague.fields.matchDays'), value: scheduleDays.value.join(', ') },
    { key: 'matchStartTime', label: t('createLeague.fields.matchStartTime'), value: [schedule.firstMatchTime, schedule.timezone].filter(Boolean).join(' · ') },
    { key: 'frequency', label: t('createLeague.fields.matchFrequency'), value: schedule.matchFrequency },
    { key: 'breakWeeks', label: t('createLeague.fields.breakWeeks'), value: schedule.breakWeeks },
  ].filter((item) => item.value !== '' && item.value != null);
});
const venueSettingsRows = computed(() => {
  const schedule = league.value?.schedule || {};
  return [
    { key: 'season', icon: 'org-calendar', label: t('organizer.leagueDetail.seasonDates'), value: seasonDates.value },
    { key: 'matchDays', icon: 'org-calendar', label: t('createLeague.fields.matchDays'), value: scheduleDays.value.join(', ') },
    { key: 'matchStartTime', icon: 'org-clock', label: t('createLeague.fields.matchStartTime'), value: [schedule.firstMatchTime, schedule.timezone].filter(Boolean).join(' · ') },
    { key: 'frequency', icon: 'org-calendar', label: t('createLeague.fields.matchFrequency'), value: schedule.matchFrequency },
    { key: 'breakWeeks', icon: 'org-clock', label: t('createLeague.fields.breakWeeks'), value: schedule.breakWeeks },
    { key: 'primaryVenue', icon: 'org-pin', label: t('organizer.pages.tournament.primaryVenue'), value: primaryVenue.value?.name },
  ].filter((row) => row.value !== '' && row.value != null);
});
const socialLinks = computed(() => Object.values(league.value?.additional?.socialLinks || {}).filter(Boolean).map((href) => {
  try {
    const url = new URL(href);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    return { href: url.href, label: url.hostname.replace(/^www\./, '') };
  } catch {
    return null;
  }
}).filter(Boolean));
const leagueTags = computed(() => {
  const basicTags = league.value?.basic?.tags;
  const additionalTags = league.value?.additional?.tags;
  const values = Array.isArray(basicTags) && basicTags.length ? basicTags : Array.isArray(additionalTags) ? additionalTags : [];
  return values.map((tag) => typeof tag === 'string' ? tag.trim() : displayText(tag?.name)).filter(Boolean);
});
const leagueDocuments = computed(() => (Array.isArray(league.value?.additional?.documents) ? league.value.additional.documents : [])
  .filter((document) => displayText(document?.name)));
const leagueDescription = computed(() => displayText(league.value?.basic?.description));
const leagueRules = computed(() => displayText(league.value?.additional?.rules || league.value?.format?.rulesSummary));
const leagueWelcomeMessage = computed(() => displayText(league.value?.additional?.welcomeMessage));
const editHeading = computed(() => t('organizer.leagueDetail.tabs.' + tab.value));
const isAllSelected = computed(() => filteredRegistrations.value.length > 0 && filteredRegistrations.value.every((item) => selectedRegistrations.value.includes(item.id)));
const scheduleMatchId = ref('');
const scheduleVenues = ref([]);
const scheduleCompetition = ref({});
const scheduleContextLoading = ref(false);
const scheduleContextError = ref('');
const scheduleSaving = ref(false);
const scheduleError = ref('');
const scheduleFieldErrors = ref({});
function displayText(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (Array.isArray(value)) return value.map(displayText).filter(Boolean).join('\n');
  return '';
}
const scheduleMatch = computed(() => fixtures.value.find((fixture) => String(fixture.id) === String(scheduleMatchId.value)) || null);
const winnerMatchId = ref('');
const winnerSaving = ref(false);
const winnerError = ref('');
const winnerMatch = computed(() => {
  const fixture = fixtures.value.find((item) => String(item.id) === String(winnerMatchId.value));
  if (!fixture || fixture.apiStatus !== 'ready' || fixture.playerIds.length !== 2) return null;
  return {
    ...fixture,
    roundKey: '',
    round: t('organizer.leagueManagement.round', { round: fixture.round }),
    players: fixture.playerIds.map((id) => {
      const player = catalogPlayer(id);
      return { id, name: player.name || player.playerName || matchPlayerName(id), image: player.image || '' };
    }),
  };
});
const generationError = ref('');
const generationDialogOpen = ref(false);
const generationFieldErrors = ref([]);
const lifecycleRefreshPending = ref(false);

watch(() => [route.params.id, JSON.stringify(draft.value)], ([id]) => {
  if (id === DRAFT_ID && league.value) store.dispatch('leagueManagement/load', { id, draft: league.value });
}, { immediate: true });
function loadLeagueDetails(id, force = false) {
  const competitionId = String(id || '');
  if (!competitionId || competitionId === DRAFT_ID || (!force && requestedLeagueId.value === competitionId)) return;
  requestedLeagueId.value = competitionId;
  return store.dispatch('leagueManagement/load', { id: competitionId, force });
}
watch(() => route.params.id, (id) => {
  loadLeagueDetails(id);
}, { immediate: true, flush: 'post' });
watch(() => route.params.id, (id) => {
  if (id === DRAFT_ID) store.dispatch('createLeague/ensureDraft');
}, { immediate: true });
watch(() => playerCatalog.value.length, (count) => {
  if (!count && !store.getters['players/loading']) store.dispatch('players/fetch');
}, { immediate: true });

function openPage(target) {
  const name = target === 'overview' ? 'organizer-league' : 'organizer-league-' + target;
  router.push({ name, params: { id: route.params.id } });
}
function closeRegistrationMenu() {
  openRegistrationMenuId.value = '';
  registrationMenuTriggerRef.value = null;
}
function updateRegistrationMenuPosition(trigger) {
  const menu = registrationMenuRef.value;
  if (!trigger || !menu) return;
  const bounds = trigger.getBoundingClientRect();
  const menuBounds = menu.getBoundingClientRect();
  const padding = 10;
  const rtl = locale.value === 'ar';
  const preferredLeft = rtl ? bounds.left : bounds.right - menuBounds.width;
  const left = Math.max(padding, Math.min(preferredLeft, window.innerWidth - menuBounds.width - padding));
  const below = bounds.bottom + menuBounds.height + 6 <= window.innerHeight - padding;
  const preferredTop = below ? bounds.bottom + 6 : bounds.top - menuBounds.height - 6;
  const top = Math.max(padding, Math.min(preferredTop, window.innerHeight - menuBounds.height - padding));
  registrationMenuPosition.value = { top, left };
}
async function toggleRegistrationMenu(registration, event) {
  const trigger = event.currentTarget;
  if (openRegistrationMenuId.value === registration.id) {
    closeRegistrationMenu();
    return;
  }
  registrationMenuTriggerRef.value = trigger;
  openRegistrationMenuId.value = registration.id;
  await nextTick();
  updateRegistrationMenuPosition(trigger);
}
function registrationMenuActions(registration) {
  if (rosterLocked.value) return [];
  if (registration.approvalStatus === 'pending') return [
    { key: 'approve', icon: 'org-check-circle', label: t('organizer.leagueManagement.approve') },
    { key: 'reject', icon: 'org-x-circle', label: t('organizer.leagueManagement.reject'), danger: true },
  ];
  if (registration.approvalStatus !== 'approved') return [];
  const actions = [
    {
      key: 'check-in',
      icon: registration.checkedIn ? 'org-pass-check' : 'org-pass',
      label: t(registration.checkedIn ? 'organizer.leaguePlayerActions.undoCheckIn' : 'organizer.leaguePlayerActions.markCheckedIn'),
    },
  ];
  if (entryFee.value > 0) actions.push({
    key: 'payment',
    icon: 'org-card',
    label: t(registration.paymentStatus === 'paid' ? 'organizer.pages.requests.markAsUnpaid' : 'organizer.pages.requests.markAsPaid'),
  });
  return actions;
}
async function runRegistrationMenuAction(registration, action) {
  closeRegistrationMenu();
  if (action === 'approve') await approveRequest(registration);
  else if (action === 'reject') await rejectRequest(registration);
  else if (action === 'check-in') await toggleCheckIn(registration);
  else if (action === 'payment') await updatePayment(registration, registration.paymentStatus === 'paid' ? 'awaiting_payment' : 'paid');
}
function handleRegistrationMenuPointer(event) {
  if (registrationMenuTriggerRef.value?.contains(event.target)) return;
  if (!registrationMenuRef.value?.contains(event.target)) closeRegistrationMenu();
}
function handleRegistrationMenuKeydown(event) {
  if (event.key === 'Escape') closeRegistrationMenu();
}
function handleRegistrationMenuViewportChange() { closeRegistrationMenu(); }
onMounted(() => {
  router.isReady().then(() => loadLeagueDetails(route.params.id));
  document.addEventListener('pointerdown', handleRegistrationMenuPointer);
  document.addEventListener('keydown', handleRegistrationMenuKeydown);
  window.addEventListener('resize', handleRegistrationMenuViewportChange);
  window.addEventListener('scroll', handleRegistrationMenuViewportChange, true);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleRegistrationMenuPointer);
  document.removeEventListener('keydown', handleRegistrationMenuKeydown);
  window.removeEventListener('resize', handleRegistrationMenuViewportChange);
  window.removeEventListener('scroll', handleRegistrationMenuViewportChange, true);
});
function editLeague(step = undefined) {
  router.push({ name: 'organizer-league-edit', params: { id: route.params.id }, query: step ? { step } : {} });
}
function viewPublicPage() {
  router.push({ name: 'league-details', params: { leagueId: 'league_preview' } });
}
function notify(key, params) { emit('notice', t(key, params)); }
function viewRegistration(registration) {
  const profileRoute = catalogPlayer(registration.playerId).profileRoute;
  if (profileRoute) router.push(profileRoute);
  else showPlaceholder();
}
function venueImage(venue) {
  return venue.image && !failedVenueImages.value.includes(venue.id) ? venue.image : '';
}
function hideVenueImage(venueId) {
  if (!failedVenueImages.value.includes(venueId)) failedVenueImages.value = [...failedVenueImages.value, venueId];
}
function venueFixtureCount(venueId) {
  return fixtures.value.filter((fixture) => fixture.venueId === venueId).length;
}
function fixtureStatusClass(status) {
  return ({ completed: 'is-completed', scheduled: 'is-scheduled', awaitingScore: 'is-awaiting-score' })[status] || 'is-scheduled';
}
function fixtureStatusLabel(status) {
  return t('organizer.status.' + (status === 'awaitingScore' ? 'awaitingScore' : status));
}
function paymentStatusClass(status) {
  return ({ paid: 'is-paid', awaiting_payment: 'is-awaiting-payment', payment_sent: 'is-payment-sent', not_required: 'is-active' })[status] || 'is-pending';
}
function paymentStatusLabel(status) {
  if (status === 'not_required') return t('organizer.leagueManagement.paymentNotRequiredShort');
  if (status === 'awaiting_payment') return t('organizer.status.awaitingPayment');
  if (status === 'payment_sent') return t('organizer.status.paymentSent');
  return t('organizer.status.' + status);
}
function formatFixtureDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat(localeTag.value, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}
function matchPlayerName(playerId) {
  const fixturePlayer = fixtures.value
    .flatMap((fixture) => fixture.players || [])
    .find((player) => String(player.id) === String(playerId));
  return catalogPlayer(String(playerId)).name || fixturePlayer?.name || t('organizer.common.none');
}
function openGenerateFixturesDialog() {
  if (rosterLocked.value || saving.value) return;
  generationError.value = '';
  generationFieldErrors.value = [];
  generationDialogOpen.value = true;
}
function normalizeGenerationErrors(error) {
  const errors = error?.payload?.errors;
  if (Array.isArray(errors)) return errors
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({ field: String(item.field || ''), message: String(item.msg || item.message || '') }))
    .filter((item) => item.message);
  if (errors && typeof errors === 'object') return Object.entries(errors).flatMap(([field, messages]) => {
    const values = Array.isArray(messages) ? messages : [messages];
    return values.map((message) => ({ field, message: String(message || '') })).filter((item) => item.message);
  });
  return [];
}
async function generateLeagueFixtures(scheduleMatches) {
  if (!canGenerateFixtures.value || saving.value || rosterLocked.value) return;
  generationError.value = '';
  generationFieldErrors.value = [];
  try {
    const result = await store.dispatch('leagueManagement/generateFixtures', {
      id: route.params.id,
      scheduleMatches,
    });
    if (!result) return;
    generationDialogOpen.value = false;
    fixturePage.value = 1;
    lifecycleRefreshPending.value = !result.detailRefreshed;
    emit('notice', result.detailRefreshed
      ? t('organizer.leagueLifecycle.fixturesGeneratedCount', {
        matches: result.schedule?.total_match_count ?? result.matches?.length ?? generatedMatchCount.value,
        rounds: result.schedule?.organizational_rounds ?? generatedRoundCount.value,
      })
      : t('organizer.leagueLifecycle.fixtureRefreshFailed'));
  } catch (error) {
    const duplicate = error?.status === 409
      || /already generated|already exist|duplicate generation/i.test(String(error?.payload?.message || error?.message || ''));
    if (duplicate) {
      const refreshed = await store.dispatch('leagueManagement/load', { id: route.params.id, force: true });
      if (refreshed?.hasStarted || refreshed?.isMatchGenerated) {
        generationDialogOpen.value = false;
        emit('notice', t('organizer.leagueLifecycle.fixturesAlreadyGenerated'));
        return;
      }
    }
    generationFieldErrors.value = normalizeGenerationErrors(error);
    generationError.value = error?.payload?.message || error?.message || t('organizer.leagueManagement.generateFixturesFailed');
  }
}
async function refreshLeagueLifecycle() {
  const refreshed = await loadLeagueDetails(route.params.id, true);
  lifecycleRefreshPending.value = !refreshed;
}
function openFixtureScoring(fixture) {
  if (!fixture?.id) return;
  router.push({
    name: 'organizer-match-scoring',
    params: { id: fixture.id },
    query: { competitionId: route.params.id, competitionType: 'league', returnTo: route.fullPath },
  });
}
async function loadScheduleContext() {
  if (!scheduleMatch.value) return;
  scheduleContextLoading.value = true;
  scheduleContextError.value = '';
  try {
    const context = await store.dispatch('organizer/loadMatchScheduleContext', route.params.id);
    scheduleCompetition.value = context.competition;
    scheduleVenues.value = context.venues;
  } catch (error) {
    scheduleContextError.value = error?.message || t('organizer.matchSchedule.saveFailed');
  } finally {
    scheduleContextLoading.value = false;
  }
}
async function openFixtureSchedule(fixture) {
  scheduleMatchId.value = String(fixture.id);
  scheduleError.value = '';
  scheduleFieldErrors.value = {};
  await loadScheduleContext();
}
async function saveFixtureSchedule(payload) {
  if (!scheduleMatch.value || scheduleSaving.value) return;
  scheduleSaving.value = true;
  scheduleError.value = '';
  scheduleFieldErrors.value = {};
  try {
    await store.dispatch('organizer/updateMatchSchedule', {
      competitionId: route.params.id,
      matchId: scheduleMatch.value.id,
      payload,
    });
    scheduleMatchId.value = '';
    await store.dispatch('leagueManagement/load', { id: route.params.id, force: true });
    emit('notice', t('organizer.matchSchedule.saved'));
  } catch (error) {
    const details = error?.payload?.errors;
    if (details && typeof details === 'object') scheduleFieldErrors.value = Object.fromEntries(Object.entries(details).map(([key, value]) => [key, Array.isArray(value) ? value.join(' ') : String(value)]));
    scheduleError.value = Object.values(scheduleFieldErrors.value).join(' ') || error?.payload?.message || error?.message || t('organizer.matchSchedule.saveFailed');
  } finally {
    scheduleSaving.value = false;
  }
}
function openWinnerDialog(fixture) {
  if (fixture?.apiStatus !== 'ready' || fixture.isPlayer2Bye || fixture.playerIds?.length !== 2) return;
  winnerError.value = '';
  winnerMatchId.value = String(fixture.id);
}
async function saveMatchWinner(winnerId) {
  if (!winnerMatch.value || winnerSaving.value) return;
  winnerSaving.value = true;
  winnerError.value = '';
  try {
    await store.dispatch('organizer/setMatchWinner', {
      competitionId: route.params.id,
      matchId: winnerMatch.value.id,
      winnerId,
    });
    winnerMatchId.value = '';
    await store.dispatch('leagueManagement/load', { id: route.params.id, force: true });
    emit('notice', t('organizer.matchWinner.saved'));
  } catch (error) {
    winnerError.value = error?.payload?.message || error?.message || t('organizer.matchWinner.saveFailed');
  } finally {
    winnerSaving.value = false;
  }
}
function selectAll(event) {
  selectedRegistrations.value = event.target.checked ? filteredRegistrations.value.map((item) => item.id) : [];
}
function selectRegistration(id, checked) {
  selectedRegistrations.value = checked
    ? [...new Set([...selectedRegistrations.value, id])]
    : selectedRegistrations.value.filter((value) => value !== id);
}
async function updateRegistration(registration, changes) {
  const ok = await store.dispatch('leagueManagement/updateRegistration', {
    id: route.params.id,
    registration: { ...registration, ...changes },
  });
  if (ok) notify('organizer.common.saved');
  return ok;
}
async function approveRequest(registration) {
  if (approvedRegistrations.value.length >= maxPlayers.value) {
    notify('organizer.leagueManagement.capacityReached');
    return;
  }
  await updateRegistration(registration, { approvalStatus: 'approved' });
}
async function rejectRequest(registration) {
  await updateRegistration(registration, { approvalStatus: 'rejected' });
}
async function updatePayment(registration, paymentStatus) {
  if (entryFee.value <= 0) return;
  await updateRegistration(registration, { paymentStatus });
}
async function toggleCheckIn(registration) {
  await updateRegistration(registration, { checkedIn: !registration.checkedIn });
}
async function applyBulkApproval(approvalStatus) {
  const chosen = leagueRegistrations.value.filter((item) => selectedRegistrations.value.includes(item.id));
  if (approvalStatus === 'approved' && approvedRegistrations.value.length + chosen.filter((item) => item.approvalStatus !== 'approved').length > maxPlayers.value) {
    notify('organizer.leagueManagement.capacityReached');
    return;
  }
  for (const registration of chosen) await updateRegistration(registration, { approvalStatus });
  selectedRegistrations.value = [];
}
async function requestSelectedPayments() {
  if (entryFee.value <= 0) return;
  const chosen = leagueRegistrations.value.filter((item) => selectedRegistrations.value.includes(item.id) && item.approvalStatus === 'approved');
  for (const registration of chosen) await updatePayment(registration, 'payment_sent');
  selectedRegistrations.value = [];
}
function exportPlayers() {
  const headers = ['Player', 'Club', 'Country', 'Joined', 'Approval Status', 'Payment Status', 'Points'];
  const rows = leagueRegistrations.value.map((registration) => {
    const points = standingsByPlayer.value.get(registration.playerId)?.points ?? 0;
    return [registration.playerName, registration.club, registration.country, registration.registeredAt, registration.approvalStatus, registration.paymentStatus, points];
  });
  const csv = [headers, ...rows].map((row) => row.map((cell) => '"' + String(cell ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = (league.value.basic.name || 'league').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() + '-players.csv';
  link.click();
  URL.revokeObjectURL(url);
}
async function toggleRegistration() {
  const registrationOpen = !management.value.registrationOpen;
  const ok = await store.dispatch('leagueManagement/setRegistrationOpen', { id: route.params.id, registrationOpen });
  if (ok) notify(registrationOpen ? 'organizer.leagueManagement.registrationOpenedActivity' : 'organizer.leagueManagement.registrationClosedActivity');
}
async function copyPaymentLink() {
  const paymentUrl = management.value?.payment?.paymentUrl;
  if (!paymentUrl) return;
  try {
    await navigator.clipboard.writeText(paymentUrl);
    notify('organizer.common.copied');
  } catch {
    notify('organizer.common.copyLink');
  }
}
</script>

<template>
  <section v-if="route.params.id === DRAFT_ID && draftLoading && !draft" class="org-shell org-load-state" role="status">{{ t('organizer.common.loading') }}</section>
  <section v-else-if="route.params.id === DRAFT_ID && draftError && !draft" class="org-shell org-load-state" role="alert">
    <p>{{ t('organizer.common.error') }}</p><p class="org-load-state__detail">{{ draftError }}</p>
    <button class="org-button org-button--quiet" type="button" @click="store.dispatch('createLeague/ensureDraft')">{{ t('organizer.common.retry') }}</button>
  </section>
  <section v-else-if="loading && !league" class="org-shell org-load-state" role="status">{{ t('organizer.common.loading') }}</section>
  <section v-else-if="loadError && !league" class="org-shell org-load-state" role="alert">
    <p>{{ t('organizer.common.error') }}</p><p class="org-load-state__detail">{{ loadError }}</p>
    <button class="org-button org-button--quiet" type="button" @click="store.dispatch('leagueManagement/load', { id: route.params.id, force: true })">{{ t('organizer.common.retry') }}</button>
  </section>
  <div v-else-if="!league" class="org-shell org-empty org-empty--large">
    <p>{{ t('organizer.common.notFound') }}</p>
    <RouterLink :to="{ name: 'organizer-leagues' }">{{ t('organizer.nav.leagues') }}</RouterLink>
  </div>
  <section v-else-if="loading && !management" class="org-shell org-load-state" role="status">{{ t('organizer.common.loading') }}</section>
  <section v-else-if="loadError && !management" class="org-shell org-load-state" role="alert">
    <p>{{ t('organizer.common.error') }}</p><p class="org-load-state__detail">{{ loadError }}</p>
    <button class="org-button org-button--quiet" type="button" @click="store.dispatch('leagueManagement/load', { id: route.params.id, draft: league, force: true })">{{ t('organizer.common.retry') }}</button>
  </section>
  <div v-else-if="management" class="org-shell org-league-view" :class="'org-league-view--' + tab" :dir="locale === 'ar' ? 'rtl' : 'ltr'">
    <nav class="org-breadcrumb" :aria-label="t('organizer.leagueDetail.breadcrumb')">
      <RouterLink class="org-breadcrumb__back" :to="{ name: 'organizer-leagues' }" :aria-label="t('organizer.nav.leagues')"><svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></RouterLink>
      <RouterLink :to="{ name: 'organizer-overview' }">{{ t('organizer.nav.overview') }}</RouterLink><span>/</span>
      <RouterLink :to="{ name: 'organizer-leagues' }">{{ t('organizer.nav.leagues') }}</RouterLink><span>/</span>
      <bdi dir="auto"><strong>{{ league.basic.name }}</strong></bdi>
      <template v-if="tab !== 'overview' && tab !== 'players'"><span>/</span><span>{{ editHeading }}</span></template>
    </nav>

    <OrganizerCompetitionHero
      :competition="leagueHero"
      :status-label="leagueProcessStatusLabel"
      :aria-label="t('organizer.leagueManagement.title')"
      :primary-rows="heroPrimaryRows"
    :secondary-rows="heroSecondaryRows"
    :public-action-label="t('organizer.pages.tournament.public')"
    @view-public="viewPublicPage"
  >
    <template #actions>
      <RouterLink class="org-hero-icon-action" :to="{ name: 'organizer-league-edit', params: { id: route.params.id } }" :aria-label="t('organizer.common.edit')" :title="t('organizer.common.edit')">
        <svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>
      </RouterLink>
      <button v-if="management.status !== 'completed' && !management.isMatchGenerated && !['in_progress', 'completed'].includes(leagueProcessStatus)" class="org-hero-icon-action" type="button" :aria-label="registrationActionLabel" :title="registrationActionLabel" :disabled="saving" @click="toggleRegistration">
        <svg class="org-icon" aria-hidden="true"><use :href="management.registrationOpen ? '#org-eye-off' : '#org-eye'" /></svg>
      </button>
      <CompetitionShareLink
        competition-type="league"
        :id="route.params.id === 'draft-current' ? 'league_preview' : route.params.id"
        :title="league.basic.name"
        icon-only
        button-class="org-hero-icon-action"
        @copied="notify('competitionShare.linkCopied')"
      />
    </template>
  </OrganizerCompetitionHero>
    <OrganizerCompetitionNav :items="tabs" :active-key="tab" :aria-label="t('organizer.leagueManagement.title')" />

    <header v-if="tab === 'matches'" class="org-tournament-topline org-tournament-topline--matches org-league-match-heading">
      <h1>{{ editHeading }}</h1><strong><bdi dir="auto">{{ league.basic.name }}</bdi></strong><p>{{ t('createLeague.roundRobin') }}<span v-if="matchWeekCount"> · {{ matchWeekCount }} {{ t('organizer.leagueWorkspace.matchWeeks') }}</span></p>
    </header>
    <header v-else-if="tab !== 'overview'" class="org-tournament-topline org-league-topline">
      <div><h1>{{ tab === 'players' ? t('organizer.pages.tournament.players') : editHeading }}</h1><p><bdi dir="auto">{{ league.basic.name }}</bdi><span>·</span><span>{{ league.schedule.seasonName }}</span><span v-if="seasonDates">· {{ seasonDates }}</span></p></div>
      <div v-if="tab === 'players'" class="org-heading-tools">
        <button class="org-button org-button--gold" type="button" @click="exportPlayers"><svg class="org-icon" aria-hidden="true"><use href="#org-download" /></svg>{{ t('organizer.pages.tournament.exportPlayers') }}</button>
        <RouterLink class="org-button org-button--outline" :to="{ name: 'organizer-league-edit', params: { id: route.params.id } }"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>{{ t('organizer.leagueDetail.editLeague') }}</RouterLink>
      </div>
    </header>

    <template v-if="tab === 'overview'">
      <section class="org-tour-overview-grid org-league-overview-grid org-league-operational-grid">
        <article class="org-panel org-league-lifecycle-card">
          <p v-if="lifecycleRefreshPending" class="org-league-lifecycle-help" role="alert">{{ t('organizer.leagueLifecycle.fixtureRefreshFailed') }} <button type="button" class="org-button org-button--small org-button--outline" @click="refreshLeagueLifecycle">{{ t('common.actions.retry') }}</button></p>
          <header class="org-panel-heading">
            <div><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('organizer.leagueLifecycle.title') }}</h2><p>{{ t('organizer.leagueLifecycle.description') }}</p></div>
            <span class="org-status" :class="hasStarted ? 'is-active' : 'is-pending'">{{ hasStarted ? t(leagueProcessStatus === 'completed' ? 'organizer.leagueLifecycle.completed' : 'organizer.leagueLifecycle.inProgress') : t('organizer.leagueLifecycle.waitingRegistration') }}</span>
          </header>
          <div v-if="hasStarted" class="org-league-lifecycle-content">
            <dl class="org-league-lifecycle-stats">
              <div><dt>{{ t('organizer.leagueManagement.registrationState') }}</dt><dd>{{ t('organizer.leagueLifecycle.registrationClosedInProgress') }}</dd></div>
              <div><dt>{{ t('organizer.leagueLifecycle.generatedFixtureRounds') }}</dt><dd><bdi dir="ltr">{{ generatedRoundCount }}</bdi></dd></div>
              <div><dt>{{ t('organizer.leagueLifecycle.generatedTotalMatches') }}</dt><dd><bdi dir="ltr">{{ generatedMatchCount }}</bdi></dd></div>
            </dl>
            <div class="org-league-lifecycle-actions">
              <RouterLink class="org-button org-button--gold" :to="{ name: 'organizer-league-matches', params: { id: route.params.id } }">{{ t('organizer.leagueLifecycle.viewMatches') }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></RouterLink>
              <RouterLink v-if="leagueProcessStatus === 'completed'" class="org-button org-button--outline" :to="{ name: 'organizer-league-standings', params: { id: route.params.id } }">{{ t('organizer.leagueLifecycle.viewStandings') }}</RouterLink>
            </div>
          </div>
          <div v-else class="org-league-lifecycle-content">
            <dl class="org-league-lifecycle-stats">
              <div><dt>{{ t('organizer.leagueLifecycle.approvedEligiblePlayers') }}</dt><dd><bdi dir="ltr">{{ eligibleApprovedPlayersCount ?? '—' }}<template v-if="hasKnownMaxPlayers"> / {{ maxPlayers }}</template></bdi></dd></div>
              <div><dt>{{ t('organizer.leagueManagement.registrationState') }}</dt><dd>{{ management.registrationOpen === null ? t('common.status.unavailable') : t(management.registrationOpen ? 'organizer.leagueManagement.registrationOpen' : 'organizer.leagueManagement.registrationClosed') }}</dd></div>
              <div><dt>{{ t('organizer.leagueLifecycle.expectedFixtureRounds') }}</dt><dd><bdi dir="ltr">{{ expectedFixtureRoundCount ?? '—' }}</bdi></dd></div>
              <div><dt>{{ t('organizer.leagueLifecycle.expectedTotalMatches') }}</dt><dd><bdi dir="ltr">{{ expectedFixtureMatchCount ?? '—' }}</bdi></dd></div>
            </dl>
            <p v-if="!canGenerateFixtures" class="org-league-lifecycle-help" role="status">{{ eligibleApprovedPlayersCount !== null && eligibleApprovedPlayersCount < 2 ? t('organizer.leagueLifecycle.generateFixturesNeedsPlayers') : t('organizer.leagueLifecycle.generateFixturesWaiting') }}</p>
            <button class="org-button org-button--gold" type="button" :disabled="saving" @click="openGenerateFixturesDialog">{{ t('organizer.leagueManagement.generateFixtures') }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
          </div>
        </article>
        <article class="org-panel org-tour-about org-league-panel org-league-overview-details">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-info" /></svg>{{ t('organizer.leagueDetail.details') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editLeague(1)">{{ t('organizer.common.edit') }}</button></header>
          <p v-if="leagueDescription" class="org-tour-description">{{ leagueDescription }}</p>
          <EmptyState v-else density="compact" icon="org-info" :title="t('emptyStates.noLeagueDescriptionOrganizer')" />
          <dl class="org-detail-list org-tour-detail-values">
            <div><dt>{{ t('createLeague.fields.seasonName') }}</dt><dd><bdi dir="auto">{{ league.schedule.seasonName }}</bdi></dd></div>
            <div><dt>{{ t('organizer.leagueDetail.seasonDates') }}</dt><dd>{{ seasonDates }}</dd></div>
            <div><dt>{{ t('organizer.leagueManagement.location') }}</dt><dd>{{ primaryVenue?.name || league.basic.country }}</dd></div>
            <div><dt>{{ t('createLeague.fields.gameType') }}</dt><dd>{{ league.format.gameType }}</dd></div>
            <div v-if="league.basic.discipline"><dt>{{ t('competitionFields.discipline') }}</dt><dd>{{ league.basic.discipline }}</dd></div>
            <div><dt>{{ t('createLeague.fields.ruleset') }}</dt><dd>{{ league.format.ruleset }}</dd></div>
            <div><dt>{{ t('createLeague.fields.matchFormat') }}</dt><dd>{{ league.format.raceTo }}</dd></div>
            <div><dt>{{ t('common.labels.format') }}</dt><dd><strong>{{ t('createLeague.roundRobin') }}</strong></dd></div>
            <div><dt>{{ t('createLeague.fields.numberRounds') }}</dt><dd>{{ league.format.rounds }}</dd></div>
            <div v-if="matchWeekCount"><dt>{{ t('organizer.leagueWorkspace.matchWeeks') }}</dt><dd>{{ matchWeekCount }}</dd></div>
            <div><dt>{{ t('createLeague.fields.pointsSystem') }}</dt><dd>{{ league.format.pointsSystem }}</dd></div>
            <div><dt>{{ t('createLeague.fields.entryFee') }}</dt><dd>{{ entryFeeLabel }}</dd></div>
            <div v-if="Number(league.format.prizePool) > 0"><dt>{{ t('createLeague.fields.prizePool') }}</dt><dd>{{ new Intl.NumberFormat(localeTag, { style: 'currency', currency: currencyCode, maximumFractionDigits: 0 }).format(Number(league.format.prizePool)) }}</dd></div>
            <div><dt>{{ t('organizer.leagueDetail.maxPlayers') }}</dt><dd>{{ maxPlayersDisplay }}</dd></div>
            <div><dt>{{ t('createLeague.fields.organizer') }}</dt><dd>{{ league.basic.organizer }}</dd></div>
            <div><dt>{{ t('createLeague.fields.visibility') }}</dt><dd>{{ league.basic.visibility }}</dd></div>
          </dl>
        </article>

        <OrganizerRegistrationSummary
          :class="{ 'org-registration-summary--full-status': Boolean(apiRegistrationStatusRows) }"
          :title="t('organizer.pages.tournament.registrations')"
          :metrics="registrationMetrics"
          :segments="registrationSegments"
          :total="registrationTotal"
          :capacity="hasKnownMaxPlayers ? maxPlayers : null"
          :empty="registrationTotal === 0"
          :empty-label="t('emptyStates.noRegistrationsOrganizer')"
          :total-label="t('organizer.leagueManagement.playersRegistered')"
          :action-label="t('organizer.pages.tournament.viewRegistrations')"
          :loading="loading && !registrationMetrics.length"
          :loading-label="t('organizer.common.loading')"
          :error="management.registrationsError || ''"
          :retry-label="t('organizer.common.retry')"
          @view="openPage('players')"
          @retry="store.dispatch('leagueManagement/load', { id: route.params.id, draft: league, force: true })"
        />

        <article class="org-panel org-tour-rules org-tour-detail-secondary org-league-panel org-league-overview-rules">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-settings" /></svg>{{ t('organizer.pages.tournament.rules') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editLeague(2)">{{ t('organizer.common.edit') }}</button></header>
          <div class="org-detail-rule-list">
            <div><svg class="org-icon" aria-hidden="true"><use href="#org-user-check" /></svg><span>{{ t('createLeague.fields.registrationType') }}</span><strong>{{ league.format.registrationType || t('organizer.common.none') }}</strong></div>
            <div><svg class="org-icon" aria-hidden="true"><use href="#org-check-circle" /></svg><span>{{ t('createLeague.fields.joinApproval') }}</span><strong>{{ approvalLabel }}</strong></div>
            <div><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg><span>{{ t('createLeague.fields.registrationOpens') }}</span><strong>{{ league.schedule.registrationStartDate ? d(new Date(league.schedule.registrationStartDate + 'T12:00:00'), 'short') : t('organizer.common.none') }}</strong></div>
            <div><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg><span>{{ t('createLeague.fields.registrationCloses') }}</span><strong>{{ league.schedule.registrationDeadline ? d(new Date(league.schedule.registrationDeadline + 'T12:00:00'), 'short') : t('organizer.common.none') }}</strong></div>
            <div><svg class="org-icon" aria-hidden="true"><use href="#org-users" /></svg><span>{{ t('organizer.leagueManagement.registrationState') }}</span><strong>{{ management.registrationOpen ? t('organizer.leagueManagement.registrationOpen') : t('organizer.leagueManagement.registrationClosed') }}</strong></div>
            <div><svg class="org-icon" aria-hidden="true"><use href="#org-users" /></svg><span>{{ t('organizer.leagueDetail.maxPlayers') }}</span><strong>{{ maxPlayersDisplay }}</strong></div>
          </div>
        </article>

        <OrganizerPaymentFlow
          :title="t('organizer.leagueManagement.paymentFlow')"
          :edit-label="t('organizer.common.edit')"
          :show-link="entryFee > 0"
          :entry-fee-label="t('createLeague.fields.entryFee')"
          :entry-fee="entryFeeLabel"
          :processing-note="paymentNote"
          :payment-link-label="t('organizer.leagueManagement.paymentLink')"
          :payment-url="management.payment?.paymentUrl || ''"
          :helper-text="paymentHelper"
          :send-label="t('organizer.leagueManagement.sendViaEmail')"
          :email-href="paymentEmailHref"
          :copy-label="t('organizer.common.copyLink')"
          @copy="copyPaymentLink"
          @edit="editLeague(2)"
        />

        <article class="org-panel org-tour-venues org-tour-detail-secondary org-league-panel org-league-overview-venues">
          <header class="org-panel-heading">
            <h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-pin" /></svg>{{ t('organizer.leagueDetail.venues') }}</h2>
            <div class="org-league-overview-card-actions">
              <button class="org-button org-button--small org-button--outline" type="button" @click="editLeague(4)">{{ t('organizer.common.edit') }}</button>
              <RouterLink class="org-button org-button--small org-button--outline" :to="{ name: 'organizer-league-venues', params: { id: route.params.id } }">{{ t('organizer.common.viewAll') }}</RouterLink>
            </div>
          </header>
          <div v-if="venueList.length" class="org-league-venue-list">
            <article v-for="venue in venueList" :key="venue.id" class="org-league-venue-row">
              <img v-if="venueImage(venue)" :src="venueImage(venue)" :alt="venue.name" loading="lazy" @error="hideVenueImage(venue.id)">
              <span v-else class="org-league-venue-placeholder" aria-hidden="true"><svg class="org-icon"><use href="#org-pin" /></svg></span>
              <div>
                <strong><bdi dir="auto">{{ venue.name }}</bdi></strong>
                <span v-if="venue.address">{{ venue.address }}</span>
                <span v-else-if="venue.city">{{ venue.city }}<template v-if="league.basic.country">, {{ league.basic.country }}</template></span>
                <small v-if="venue.tables != null"><svg class="org-icon" aria-hidden="true"><use href="#org-table" /></svg>{{ venue.tables }} {{ t('organizer.common.tables') }}</small>
              </div>
              <span v-if="venue.primary" class="org-league-primary-tag">{{ t('createLeague.primary') }}</span>
            </article>
          </div>
          <EmptyState v-else density="compact" icon="org-pin" :title="t('organizer.leagueManagement.noLeagueVenues')" />
        </article>

        <article class="org-panel org-tour-schedule org-tour-detail-secondary org-league-panel org-league-overview-schedule">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('organizer.leagueDetail.schedule') }}</h2><RouterLink class="org-button org-button--small org-button--outline" :to="{ name: 'organizer-league-matches', params: { id: route.params.id } }">{{ t('organizer.common.viewAll') }}</RouterLink></header>
          <dl v-if="scheduleInfoRows.length" class="org-detail-list org-tour-detail-values org-league-schedule-values"><div v-for="row in scheduleInfoRows" :key="row.key"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div></dl>
          <EmptyState v-else density="compact" icon="org-calendar" :title="t('emptyStates.noScheduleDetailsOrganizer')" :action-label="t('organizer.common.edit')" @action="editLeague(3)" />
          <div class="org-league-progress-block"><div><strong>{{ t('organizer.leagueManagement.leagueProgress') }}</strong><span>{{ completedFixtures.length }} / {{ totalFixtures }} {{ t('organizer.leagueManagement.matchesPlayed') }}</span></div><div class="org-league-progress-track" role="progressbar" :aria-valuenow="progressPercent" aria-valuemin="0" aria-valuemax="100"><span :style="{ width: progressPercent + '%' }"></span></div></div>
        </article>

        <OrganizerRecentActivity
          :title="t('organizer.leagueManagement.recentActivity')"
          :items="activityItems"
          :empty-label="t('organizer.leagueManagement.noActivity')"
          :loading="loading"
          :loading-label="t('organizer.common.loading')"
          :error="loadError"
          :retry-label="t('organizer.common.retry')"
          :action-label="t('organizer.common.viewAll')"
          @action="showPlaceholder"
          @retry="store.dispatch('leagueManagement/load', { id: route.params.id, draft: league, force: true })"
        />

        <article class="org-panel org-league-panel org-league-overview-fixtures">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('organizer.leagueManagement.upcomingFixtures') }}</h2><RouterLink class="org-button org-button--small org-button--outline" :to="{ name: 'organizer-league-matches', params: { id: route.params.id } }">{{ t('organizer.common.viewAll') }}</RouterLink></header>
          <div v-if="nextFixtures.length" class="org-league-fixture-preview"><article v-for="fixture in nextFixtures" :key="fixture.id"><span>{{ t('organizer.leagueManagement.round', { round: fixture.round }) }}</span><strong>{{ matchPlayerName(fixture.playerIds[0]) }} <small>vs</small> {{ matchPlayerName(fixture.playerIds[1]) }}</strong><time>{{ formatFixtureDate(fixture.dateTime) }}</time></article></div>
          <EmptyState v-else density="compact" icon="org-calendar" :title="t('organizer.leagueManagement.noUpcomingFixtures')" />
        </article>

        <article class="org-panel org-league-panel org-league-overview-standings">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-ranking" /></svg>{{ t('organizer.leagueManagement.standingsSummary') }}</h2><RouterLink class="org-button org-button--small org-button--outline" :to="{ name: 'organizer-league-standings', params: { id: route.params.id } }">{{ t('organizer.common.viewAll') }}</RouterLink></header>
          <div v-if="standings.length" class="org-table-wrap"><table class="org-table org-league-summary-table"><thead><tr><th>#</th><th>{{ t('organizer.leagueManagement.player') }}</th><th>{{ t('organizer.leagueManagement.club') }}</th><th>{{ t('organizer.leagueManagement.played') }}</th><th>{{ t('organizer.leagueManagement.won') }}</th><th>{{ t('organizer.leagueManagement.drawn') }}</th><th>{{ t('organizer.leagueManagement.lost') }}</th><th>{{ t('organizer.leagueManagement.points') }}</th></tr></thead><tbody><tr v-for="row in standings.slice(0, 4)" :key="row.playerId"><td>{{ row.position }}</td><td><strong>{{ row.name }}</strong></td><td>{{ row.club || t('organizer.common.none') }}</td><td>{{ row.played }}</td><td>{{ row.won }}</td><td>{{ row.drawn }}</td><td>{{ row.lost }}</td><td><strong>{{ row.points }}</strong></td></tr></tbody></table></div>
          <EmptyState v-else density="compact" icon="org-ranking" :title="t('organizer.leagueManagement.noStandings')" />
        </article>
        <article class="org-panel org-league-panel org-league-overview-extra org-league-overview-notes">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-document" /></svg>{{ t('organizer.leagueDetail.overviewCards.notes') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editLeague(5)">{{ t('organizer.common.edit') }}</button></header>
          <div v-if="leagueRules || leagueWelcomeMessage" class="org-league-extra-body">
            <div v-if="leagueRules"><strong>{{ t('competitionFields.rules') }}</strong><p>{{ leagueRules }}</p></div>
            <p v-if="leagueWelcomeMessage">{{ leagueWelcomeMessage }}</p>
          </div>
          <EmptyState v-else density="compact" icon="org-document" :title="t('emptyStates.noLeagueNotesOrganizer')" />
        </article>
        <article class="org-panel org-league-panel org-league-overview-extra org-league-overview-tags">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-list" /></svg>{{ t('organizer.leagueDetail.overviewCards.tags') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editLeague(5)">{{ t('organizer.common.edit') }}</button></header>
          <div v-if="leagueTags.length" class="org-league-extra-body"><div class="org-league-tags"><span v-for="tag in leagueTags" :key="tag.id || tag.slug || tag">{{ tag.name || tag }}</span></div></div>
          <EmptyState v-else density="compact" icon="org-list" :title="t('emptyStates.noTagsOrganizer')" />
        </article>
        <article class="org-panel org-league-panel org-league-overview-extra org-league-overview-links">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-link" /></svg>{{ t('organizer.leagueDetail.overviewCards.links') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editLeague(5)">{{ t('organizer.common.edit') }}</button></header>
          <div v-if="socialLinks.length || league.additional.contactEmail" class="org-league-extra-body">
            <ul v-if="socialLinks.length" class="org-league-links"><li v-for="link in socialLinks" :key="link.href"><svg class="org-icon" aria-hidden="true"><use href="#org-link" /></svg><a :href="link.href" target="_blank" rel="noopener noreferrer">{{ link.label }}</a></li></ul>
            <a v-if="league.additional.contactEmail" class="org-league-contact-email" :href="'mailto:' + league.additional.contactEmail"><svg class="org-icon" aria-hidden="true"><use href="#org-mail" /></svg>{{ league.additional.contactEmail }}</a>
          </div>
          <EmptyState v-else density="compact" icon="org-link" :title="t('emptyStates.noContactOrganizer')" />
        </article>
        <article class="org-panel org-league-panel org-league-overview-extra org-league-overview-documents">
          <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-document" /></svg>{{ t('organizer.leagueDetail.overviewCards.documents') }}</h2><button class="org-button org-button--small org-button--outline" type="button" @click="editLeague(5)">{{ t('organizer.common.edit') }}</button></header>
          <div v-if="leagueDocuments.length" class="org-league-extra-body"><ul class="org-league-documents"><li v-for="document in leagueDocuments" :key="document.id || document.url || document.name"><svg class="org-icon" aria-hidden="true"><use href="#org-document" /></svg><span>{{ document.name }}</span><small>{{ document.size }}</small></li></ul></div>
          <EmptyState v-else density="compact" icon="org-document" :title="t('emptyStates.noDocumentsOrganizer')" />
        </article>
      </section>
    </template>

    <template v-else-if="tab === 'players'">
      <section class="org-player-stats">
        <OrganizerManagementStatCard v-for="item in playerStats" :key="item.key" :item="item" :label="item.label" />
      </section>
      <section class="org-player-admin-layout org-league-player-admin">
        <div class="org-panel org-player-table-panel">
          <p v-if="rosterLocked" class="org-league-roster-locked" role="status">{{ t('organizer.leagueManagement.rosterLocked') }}</p>
          <div class="org-player-filters">
            <label class="org-search org-player-search"><svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg><input v-model="playerQuery" type="search" :placeholder="t('organizer.leagueManagement.searchPlayers')"></label>
            <label class="org-select-label"><span>{{ t('organizer.leagueManagement.approvalFilter') }}</span><select v-model="approvalFilter"><option value="all">{{ t('organizer.leagueManagement.allPlayers') }}</option><option value="approved">{{ t('organizer.status.approved') }}</option><option value="pending">{{ t('organizer.status.pending') }}</option><option value="rejected">{{ t('organizer.status.rejected') }}</option></select></label>
            <label class="org-select-label"><span>{{ t('organizer.leagueManagement.paymentFilter') }}</span><select v-model="paymentFilter"><option value="all">{{ t('organizer.leagueManagement.allPlayers') }}</option><option value="paid">{{ t('organizer.status.paid') }}</option><option value="awaiting_payment">{{ t('organizer.status.awaitingPayment') }}</option><option value="payment_sent">{{ t('organizer.status.paymentSent') }}</option><option value="not_required">{{ t('organizer.leagueManagement.paymentNotRequiredShort') }}</option></select></label>
            <button class="org-player-clear-filter" type="button" :disabled="!playerQuery && approvalFilter === 'all' && paymentFilter === 'all'" @click="playerQuery = ''; approvalFilter = 'all'; paymentFilter = 'all'"><svg class="org-icon" aria-hidden="true"><use href="#td-reset" /></svg>{{ t('organizer.common.clearFilters') }}</button>
          </div>
          <div v-if="filteredRegistrations.length" class="org-table-wrap">
            <table class="org-table org-admin-player-table org-league-player-table">
              <thead><tr>
                <th v-if="!rosterLocked"><input type="checkbox" :checked="isAllSelected" :aria-label="t('organizer.leagueManagement.selectAll')" @change="selectAll"></th>
                <th>#</th><th>{{ t('organizer.leagueManagement.player') }}</th><th>{{ t('organizer.leagueManagement.joinedOn') }}</th><th>{{ t('organizer.leagueManagement.fee') }}</th><th>{{ t('organizer.leagueManagement.paymentStatus') }}</th><th>{{ t('organizer.leagueManagement.approvalStatus') }}</th><th>{{ t('organizer.leagueManagement.points') }}</th><th>{{ t('organizer.leagueManagement.checkIn') }}</th><th>{{ t('organizer.common.actions') }}</th>
              </tr></thead>
              <tbody><tr v-for="(registration, index) in filteredRegistrations" :key="registration.id">
                <td v-if="!rosterLocked"><input type="checkbox" :checked="selectedRegistrations.includes(registration.id)" :aria-label="registration.playerName" @change="selectRegistration(registration.id, $event.target.checked)"></td>
                <td class="org-player-index">{{ index + 1 }}</td>
                <td><div class="org-person org-managed-player"><img :src="registration.image" alt=""><span><bdi dir="auto"><strong>{{ registration.playerName }}</strong></bdi><small>{{ registration.club }}</small></span></div></td>
                <td>{{ d(new Date(registration.registeredAt), 'short') }}</td>
                <td><strong class="org-player-fee">{{ entryFeeLabel }}</strong></td>
                <td><span class="org-status org-player-status" :class="paymentStatusClass(registration.paymentStatus)">{{ paymentStatusLabel(registration.paymentStatus) }}</span></td>
                <td><span class="org-status org-player-status" :class="'is-' + registration.approvalStatus">{{ t('organizer.status.' + registration.approvalStatus) }}</span></td>
                <td>{{ standingsByPlayer.get(registration.playerId)?.points ?? '—' }}</td>
                <td><span class="org-checkin" :class="{ 'is-checked': registration.checkedIn }"><svg class="org-icon" aria-hidden="true"><use :href="registration.checkedIn ? '#org-pass-check' : '#org-pass'" /></svg><span>{{ t('organizer.status.' + (registration.checkedIn ? 'checkedIn' : 'notCheckedIn')) }}</span></span></td>
                <td><div class="org-row-actions"><button class="org-button org-button--small org-button--outline org-player-view" type="button" @click="viewRegistration(registration)"><svg class="org-icon" aria-hidden="true"><use href="#org-eye-external" /></svg>{{ t('organizer.common.view') }}</button><button v-if="registrationMenuActions(registration).length" class="org-icon-button org-player-more" type="button" :aria-label="t('organizer.common.actions')" :aria-haspopup="'menu'" :aria-expanded="openRegistrationMenuId === registration.id" :aria-controls="openRegistrationMenuId === registration.id ? 'org-league-registration-menu' : undefined" @click.stop="toggleRegistrationMenu(registration, $event)"><svg class="org-icon" aria-hidden="true"><use href="#org-dots-vertical" /></svg></button></div></td>
              </tr></tbody>
            </table>
          </div>
          <p v-else class="org-empty">{{ t('organizer.leagueManagement.noPlayers') }}</p>
        </div>
        <Teleport to="body">
          <div
            v-if="activeRegistrationMenu"
            id="org-league-registration-menu"
            ref="registrationMenuRef"
            class="org-player-context-menu"
            :class="{ 'is-rtl': locale === 'ar' }"
            :dir="locale === 'ar' ? 'rtl' : 'ltr'"
            role="menu"
            :style="{ top: `${registrationMenuPosition.top}px`, left: `${registrationMenuPosition.left}px` }"
          >
            <button
              v-for="action in registrationMenuActions(activeRegistrationMenu)"
              :key="action.key"
              type="button"
              role="menuitem"
              :class="{ 'is-danger': action.danger }"
              :disabled="saving"
              @click="runRegistrationMenuAction(activeRegistrationMenu, action.key)"
            >
              <svg class="org-icon" aria-hidden="true"><use :href="`#${action.icon}`" /></svg>
              <span>{{ action.label }}</span>
            </button>
          </div>
        </Teleport>
        <aside class="org-player-side">
          <section v-if="!rosterLocked" class="org-panel org-player-side-card org-player-quick-card">
            <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-user-check" /></svg>{{ t('organizer.leagueManagement.quickActions') }}</h2></header>
            <div class="org-bulk-actions">
              <button type="button" :disabled="!selectedRegistrations.length || saving" @click="applyBulkApproval('approved')"><span><svg class="org-icon" aria-hidden="true"><use href="#org-check-circle" /></svg>{{ t('organizer.leagueManagement.approveSelected') }}</span><b>{{ selectedRegistrations.length }}</b></button>
              <button type="button" :disabled="!selectedRegistrations.length || saving" @click="applyBulkApproval('rejected')"><span><svg class="org-icon" aria-hidden="true"><use href="#org-x-circle" /></svg>{{ t('organizer.leagueManagement.rejectSelected') }}</span><b>{{ selectedRegistrations.length }}</b></button>
              <button type="button" :disabled="!selectedRegistrations.length || saving || entryFee <= 0" @click="requestSelectedPayments"><span><svg class="org-icon" aria-hidden="true"><use href="#org-mail-send" /></svg>{{ t('organizer.leagueManagement.requestPaymentSelected') }}</span><b>{{ selectedRegistrations.length }}</b></button>
            </div>
            <small class="org-help">{{ t('organizer.leagueManagement.selectedCount', { count: selectedRegistrations.length }) }}</small>
          </section>
          <OrganizerPaymentFlow
            :title="t('organizer.leagueManagement.paymentFlow')"
            :edit-label="t('organizer.common.edit')"
            :show-link="entryFee > 0"
            :entry-fee-label="t('createLeague.fields.entryFee')"
            :entry-fee="entryFeeLabel"
            :processing-note="paymentNote"
            :payment-link-label="t('organizer.leagueManagement.paymentLink')"
            :payment-url="management.payment?.paymentUrl || ''"
            :helper-text="paymentHelper"
            :copy-label="t('organizer.common.copyLink')"
            @copy="copyPaymentLink"
            @edit="editLeague(2)"
          />
        </aside>
      </section>
    </template>

    <template v-else-if="tab === 'matches'">
      <section v-if="awaitingScoreFixtures.length" class="org-pending-banner org-league-pending-banner" role="status">
        <div class="org-pending-intro"><span class="org-pending-alert-icon"><svg class="org-icon" aria-hidden="true"><use href="#org-alert" /></svg></span><span><strong>{{ t('organizer.pages.tournament.pendingActions') }}</strong><small>{{ t('organizer.leagueWorkspace.pendingResults') }}</small></span></div>
        <div class="org-pending-summary"><article class="org-pending-item"><bdi class="org-pending-count" dir="ltr">{{ awaitingScoreFixtures.length }}</bdi><span><small>{{ t('organizer.leagueManagement.awaitingScore') }}</small><button type="button" @click="statusFilter = 'awaitingScore'; roundFilter = 'all'">{{ t('organizer.leagueWorkspace.reviewResults') }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button></span></article></div>
      </section>
      <section class="org-player-stats org-league-match-stats"><OrganizerManagementStatCard v-for="item in matchStats" :key="item.key" :item="item" :label="item.label" /></section>
      <section class="org-round-controls org-league-round-controls">
        <label class="org-select-label"><span>{{ t('organizer.leagueManagement.round') }}</span><select v-model="roundFilter"><option value="all">{{ t('organizer.leagueManagement.allRounds') }}</option><option v-for="round in roundOptions" :key="round" :value="String(round)">{{ t('organizer.leagueManagement.round', { round }) }}</option></select></label>
        <nav :aria-label="t('organizer.leagueManagement.round')"><button v-for="round in roundProgress" :key="round.round" type="button" :class="{ active: roundFilter === String(round.round), complete: round.completed === round.total, upcoming: round.completed === 0 }" @click="roundFilter = String(round.round)"><span>{{ t('organizer.leagueManagement.round', { round: round.round }) }}</span><small>{{ round.completed }} / {{ round.total }} {{ t('organizer.leagueManagement.matchesPlayed') }}</small></button></nav>
      </section>
      <section class="org-tournament-match-layout org-league-match-layout">
        <article class="org-panel org-match-table-panel">
          <header class="org-panel-heading"><div><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('organizer.leagueManagement.roundRobinSchedule') }}</h2><p>{{ t('organizer.leagueManagement.roundRobinHelp') }}</p></div><div class="org-heading-tools"><button v-if="!rosterLocked" class="org-button org-button--gold" type="button" :disabled="saving" @click="openGenerateFixturesDialog">{{ t('organizer.leagueManagement.generateFixtures') }}</button><button class="org-button org-button--outline" type="button" @click="roundFilter = 'all'; statusFilter = 'all'; fixtureQuery = ''">{{ t('organizer.common.clearFilters') }}</button></div></header>
          <div class="org-filter-bar org-league-fixture-filters">
            <label class="org-search"><svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg><input v-model="fixtureQuery" type="search" :placeholder="t('organizer.leagueManagement.searchFixtures')"></label>
            <label class="org-select-label"><span>{{ t('organizer.leagueManagement.status') }}</span><select v-model="statusFilter"><option value="all">{{ t('organizer.common.allStatuses') }}</option><option value="scheduled">{{ fixtureStatusLabel('scheduled') }}</option><option value="completed">{{ fixtureStatusLabel('completed') }}</option><option value="awaitingScore">{{ fixtureStatusLabel('awaitingScore') }}</option></select></label>
          </div>
          <p v-if="management?.fixturesError" class="org-load-state" role="alert">{{ management.fixturesError }}</p>


          <div v-if="filteredFixtures.length" class="org-table-wrap"><table class="org-table org-match-table org-league-match-table"><thead><tr><th>{{ t('organizer.leagueManagement.round') }}</th><th>{{ t('organizer.leagueManagement.fixtureDate') }}</th><th>{{ t('organizer.leagueManagement.fixture') }}</th><th>{{ t('organizer.leagueManagement.venue') }}</th><th>{{ t('organizer.leagueManagement.status') }}</th><th>{{ t('organizer.leagueManagement.score') }}</th><th>{{ t('organizer.common.actions') }}</th></tr></thead><tbody><tr v-for="fixture in pagedFixtures" :key="fixture.id"><td>{{ t('organizer.leagueManagement.round', { round: fixture.round }) }}</td><td><time>{{ formatFixtureDate(fixture.dateTime) || '—' }}</time></td><td><span class="org-league-fixture-players"><strong>#{{ fixture.matchNumber }}</strong><strong>{{ matchPlayerName(fixture.playerIds[0]) }}</strong><small>vs</small><strong>{{ matchPlayerName(fixture.playerIds[1]) }}</strong></span></td><td><span class="org-match-venue"><svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg>{{ venueList.find((venue) => venue.id === fixture.venueId)?.name || t('organizer.common.none') }}<small>{{ fixture.table }}</small></span></td><td><span class="org-status org-match-status" :class="fixtureStatusClass(fixture.status)">{{ fixtureStatusLabel(fixture.status) }}</span></td><td><span v-if="fixture.resultType === 'winner_only'" class="org-match-score-note"><strong>{{ matchPlayerName(fixture.winnerId) }}</strong><small>{{ t('leagueData.winnerOnly') }}</small></span><bdi v-else class="org-match-score" dir="ltr">{{ fixture.score || '—' }}</bdi></td><td class="org-match-actions-cell"><button v-if="['ready', 'in_progress', 'completed'].includes(fixture.apiStatus)" class="org-match-action is-primary" type="button" @click="openFixtureScoring(fixture)">{{ fixture.apiStatus === 'ready' ? t('common.actions.start') : fixture.apiStatus === 'in_progress' ? t('common.actions.continue') : t('common.actions.view') }}</button><button v-if="fixture.apiStatus === 'ready' && !fixture.isPlayer2Bye" class="org-match-action" type="button" @click="openFixtureSchedule(fixture)">{{ t('organizer.pages.matches.scheduleMatch') }}</button><button v-if="fixture.apiStatus === 'ready' && !fixture.isPlayer2Bye" class="org-match-action" type="button" @click="openWinnerDialog(fixture)">{{ t('organizer.matchWinner.title') }}</button></td></tr></tbody></table></div>
          <nav v-if="fixturePageData.pageCount > 1" class="reg-pagination" :aria-label="t('organizer.leagueManagement.matchesPagination')"><button class="reg-button reg-button--quiet" type="button" :disabled="fixturePage <= 1" @click="fixturePage -= 1">{{ t('common.actions.previous') }}</button><span>{{ t('organizer.leagueManagement.matchesPageRange', fixturePageData) }}</span><button class="reg-button reg-button--quiet" type="button" :disabled="fixturePage >= fixturePageData.pageCount" @click="fixturePage += 1">{{ t('common.actions.next') }}</button></nav>
          <p v-if="!management?.fixturesError && !filteredFixtures.length" class="org-empty">{{ fixtures.length ? t('organizer.common.noResults') : t('organizer.leagueManagement.noFixturesYet') }}</p>
        </article>
        <aside class="org-tournament-match-sidebar">
          <section class="org-panel org-match-progress-card"><header class="org-panel-heading"><h2>{{ t('organizer.leagueManagement.leagueProgress') }}</h2></header><div class="org-match-progress-overview"><div class="org-progress-ring" role="progressbar" :aria-valuenow="progressPercent" aria-valuemin="0" aria-valuemax="100" :style="{ '--match-progress': progressPercent + '%' }"><strong>{{ progressPercent }}%</strong></div><p><b>{{ completedFixtures.length }} / {{ totalFixtures }}</b><small>{{ t('organizer.leagueManagement.matchesPlayed') }}</small></p></div><div class="org-league-round-progress"><div v-for="round in roundProgress" :key="round.round"><span>{{ t('organizer.leagueManagement.round', { round: round.round }) }}</span><strong>{{ round.completed }} / {{ round.total }}</strong></div></div></section>
          <section class="org-panel org-match-progress-card"><header class="org-panel-heading"><h2>{{ t('organizer.leagueManagement.upcomingFixtures') }}</h2></header><div v-if="nextFixtures.length" class="org-league-fixture-preview"><article v-for="fixture in nextFixtures" :key="fixture.id"><span>{{ t('organizer.leagueManagement.round', { round: fixture.round }) }}</span><strong>{{ matchPlayerName(fixture.playerIds[0]) }} <small>vs</small> {{ matchPlayerName(fixture.playerIds[1]) }}</strong><time>{{ formatFixtureDate(fixture.dateTime) }}</time></article></div><p v-else class="org-empty org-league-empty-copy">{{ t('organizer.leagueManagement.noUpcomingFixtures') }}</p></section>
        </aside>
      </section>
    </template>

    <template v-else-if="tab === 'standings'">
      <section class="org-player-stats org-league-match-stats"><OrganizerManagementStatCard :item="{ key: 'played', value: completedFixtures.length, pct: progressPercent, tone: 'success', icon: 'org-check-circle' }" :label="t('organizer.leagueManagement.matchesPlayed')" /><OrganizerManagementStatCard :item="{ key: 'remaining', value: fixtures.length - completedFixtures.length, pct: 100 - progressPercent, tone: 'warning', icon: 'org-clock' }" :label="t('organizer.leagueManagement.matchesRemaining')" /><OrganizerManagementStatCard :item="{ key: 'players', value: standings.length, pct: Math.round(standings.length / Math.max(1, maxPlayers) * 100), tone: 'gold', icon: 'org-users' }" :label="t('organizer.leagueManagement.approvedPlayers')" /><OrganizerManagementStatCard :item="{ key: 'leader', value: standings[0]?.points ?? 0, pct: standings.length ? 100 : 0, tone: 'gold', icon: 'org-ranking' }" :label="t('organizer.leagueManagement.leadingPoints')" /></section>
      <section class="org-tournament-match-layout org-league-standings-layout">
        <article class="org-panel org-match-table-panel org-league-standings-panel">
          <header class="org-panel-heading"><div><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-ranking" /></svg>{{ t('organizer.leagueDetail.tabs.standings') }}</h2><p>{{ league.format.pointsSystem }}</p></div><RouterLink class="org-button org-button--outline" :to="{ name: 'organizer-league-matches', params: { id: route.params.id } }">{{ t('organizer.leagueDetail.tabs.matches') }}</RouterLink></header>
          <div class="org-filter-bar org-league-standings-toolbar"><label class="org-search"><svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg><input v-model="standingsQuery" type="search" :placeholder="t('organizer.leagueManagement.searchPlayers')"></label><button class="org-player-clear-filter" type="button" :disabled="!standingsQuery" @click="standingsQuery = ''"><svg class="org-icon" aria-hidden="true"><use href="#td-reset" /></svg>{{ t('organizer.common.clearFilters') }}</button></div>
          <div v-if="filteredStandings.length" class="org-table-wrap org-league-standings-scroll"><table class="org-table org-league-standings-table"><thead><tr><th>#</th><th>{{ t('organizer.leagueManagement.player') }}</th><th>{{ t('organizer.leagueManagement.club') }}</th><th>{{ t('organizer.leagueManagement.played') }}</th><th>{{ t('organizer.leagueManagement.won') }}</th><th>{{ t('organizer.leagueManagement.drawn') }}</th><th>{{ t('organizer.leagueManagement.lost') }}</th><th>{{ t('organizer.leagueManagement.difference') }}</th><th>{{ t('organizer.leagueManagement.points') }}</th></tr></thead><tbody><tr v-for="row in filteredStandings" :key="row.playerId"><td><span class="org-league-position" :class="{ 'is-top': row.position <= 3 }">{{ row.position }}</span></td><td><div class="org-person org-managed-player"><img :src="catalogPlayer(row.playerId).image" alt=""><span><bdi dir="auto"><strong>{{ row.name }}</strong></bdi></span></div></td><td>{{ row.club || t('organizer.common.none') }}</td><td>{{ row.played }}</td><td>{{ row.won }}</td><td>{{ row.drawn }}</td><td>{{ row.lost }}</td><td :class="row.difference > 0 ? 'org-league-positive' : row.difference < 0 ? 'org-league-negative' : ''"><div class="org-league-unit-difference"><span>{{ row.difference > 0 ? '+' : '' }}{{ row.difference }}</span><small v-if="row.unscoredCompletedMatches > 0">{{ t('leagueData.unitsUnscored', { count: row.unscoredCompletedMatches }) }}</small></div></td><td><strong class="org-league-points">{{ row.points }}</strong></td></tr></tbody></table></div>
          <p v-else class="org-empty org-league-standings-empty">{{ management?.standingsError || (standings.length ? t('organizer.leagueWorkspace.noStandingsResults') : t('organizer.leagueManagement.noStandings')) }}</p>
        </article>
        <aside class="org-tournament-match-sidebar org-league-standings-sidebar">
          <section class="org-panel org-match-progress-card"><header class="org-panel-heading"><h2>{{ t('organizer.leagueManagement.leagueProgress') }}</h2></header><div class="org-match-progress-overview"><div class="org-progress-ring" role="progressbar" :aria-valuenow="progressPercent" aria-valuemin="0" aria-valuemax="100" :style="{ '--match-progress': progressPercent + '%' }"><strong>{{ progressPercent }}%</strong></div><p><b>{{ completedFixtures.length }} / {{ totalFixtures }}</b><small>{{ t('organizer.leagueManagement.matchesPlayed') }}</small></p></div><div class="org-league-round-progress"><div v-for="round in roundProgress" :key="round.round"><span>{{ t('organizer.leagueManagement.round', { round: round.round }) }}</span><strong>{{ round.completed }} / {{ round.total }}</strong></div></div></section>
          <section class="org-panel org-player-progress-card org-league-leaders-card"><header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-ranking" /></svg>{{ t('organizer.leagueWorkspace.leagueLeaders') }}</h2></header><div v-if="leagueLeaders.length" class="org-league-leaders-list"><article v-for="row in leagueLeaders" :key="row.playerId" class="org-league-leader-row"><bdi class="org-league-leader-position" dir="ltr">{{ row.position }}</bdi><img :src="catalogPlayer(row.playerId).image" alt=""><span><bdi dir="auto">{{ row.name }}</bdi><small>{{ row.club || t('organizer.common.none') }}</small></span><strong>{{ row.points }} {{ t('organizer.leagueManagement.points') }}</strong></article></div><p v-else class="org-empty org-league-empty-copy">{{ t('organizer.leagueWorkspace.noLeaders') }}</p></section>
        </aside>
      </section>
    </template>

    <template v-else-if="tab === 'venues'">
      <section class="org-tournament-venue-heading org-league-venue-heading">
        <div class="org-tour-mini"><img v-if="leagueHero.cover" :src="leagueHero.cover" :alt="''" @error="$event.currentTarget.hidden = true"><div><h2>{{ t('organizer.leagueDetail.tabs.venues') }}</h2><bdi dir="auto">{{ league.basic.name }}</bdi><span>{{ [league.schedule.seasonName, seasonDates, league.basic.city || primaryVenue?.city, league.basic.country, league.format.gameType].filter(Boolean).join(' · ') }}</span></div></div>
        <div class="org-venue-summary-stats"><article><small>{{ t('organizer.pages.tournament.totalVenues') }}</small><strong>{{ venueStats.total }}</strong></article><article><small>{{ t('organizer.pages.tournament.totalTables') }}</small><strong>{{ venueStats.tables }}</strong></article><article><small>{{ t('organizer.pages.tournament.primaryVenue') }}</small><strong>{{ venueStats.primary || t('organizer.common.none') }}</strong></article><article><small>{{ t('organizer.leagueWorkspace.assignedFixtures') }}</small><strong>{{ venueStats.assignedFixtures }}</strong></article></div>
      </section>
      <section class="org-tournament-venue-layout org-league-venue-layout">
        <article class="org-panel org-tournament-venue-form org-league-venue-settings"><header class="org-panel-heading"><div><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-calendar" /></svg>{{ t('organizer.leagueWorkspace.venueSettings') }}</h2><p>{{ t('organizer.leagueWorkspace.venueSettingsHelp') }}</p></div><RouterLink class="org-button org-button--outline" :to="{ name: 'organizer-league-edit', params: { id: route.params.id }, query: { step: 4 } }"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>{{ t('organizer.common.edit') }}</RouterLink></header><dl class="org-league-venue-settings-list"><div v-for="row in venueSettingsRows" :key="row.key"><dt><svg class="org-icon" aria-hidden="true"><use :href="'#' + row.icon" /></svg>{{ row.label }}</dt><dd>{{ row.value }}</dd></div></dl></article>
        <article class="org-panel org-existing-venues org-league-venues-list"><header class="org-panel-heading org-existing-venues__heading"><div><h2>{{ t('organizer.leagueDetail.tabs.venues') }} <span>({{ venueList.length }})</span></h2><p>{{ t('organizer.leagueWorkspace.venuesHelp') }}</p></div></header>
          <article v-for="venue in venueList" :key="venue.id" class="org-existing-venue-card org-league-existing-venue" :class="{ 'has-no-image': !venueImage(venue) }"><img v-if="venueImage(venue)" :src="venueImage(venue)" :alt="venue.name" loading="lazy" @error="hideVenueImage(venue.id)"><div class="org-existing-venue-info"><h3><bdi dir="auto">{{ venue.name }}</bdi></h3><p v-if="venue.address"><svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg>{{ venue.address }}</p><p v-if="venue.city"><svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg>{{ venue.city }}<span v-if="league.basic.country">, {{ league.basic.country }}</span></p><strong v-if="venue.tables != null"><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-table" /></svg>{{ venue.tables }} {{ t('organizer.common.tables') }}</strong><small>{{ t('organizer.leagueWorkspace.assignedFixtures') }}: {{ venueFixtureCount(venue.id) }}</small><p v-if="venue.description">{{ venue.description }}</p></div><span v-if="venue.primary" class="org-league-primary-tag">{{ t('createLeague.primary') }}</span></article>
          <p v-if="!venueList.length" class="org-empty org-league-empty-copy">{{ t('organizer.leagueManagement.noLeagueVenues') }}</p>
        </article>
      </section>
    </template>
  </div>

  <GenerateLeagueFixturesDialog
    v-if="generationDialogOpen"
    :league-name="league?.basic?.name || ''"
    :eligible-players="eligibleApprovedPlayersCount"
    :max-players="hasKnownMaxPlayers ? maxPlayers : null"
    :expected-rounds="expectedFixtureRoundCount"
    :expected-matches="expectedFixtureMatchCount"
    :registration-open="management?.registrationOpen ?? null"
    :can-generate="canGenerateFixtures"
    :saving="saving"
    :error="generationError"
    :field-errors="generationFieldErrors"
    @close="!saving && (generationDialogOpen = false)"
    @generate="generateLeagueFixtures"
  />
  <UpdateMatchScheduleDialog v-if="scheduleMatch" :key="scheduleMatch.id" :match="scheduleMatch" :venues="scheduleVenues" :competition="scheduleCompetition" :timezone-settings-to="{ name: 'organizer-league-edit', params: { id: route.params.id }, query: { step: 3 } }" :loading="scheduleContextLoading" :context-error="scheduleContextError" :saving="scheduleSaving" :error="scheduleError" :field-errors="scheduleFieldErrors" @retry-context="loadScheduleContext" @close="!scheduleSaving && (scheduleMatchId = '')" @clear-error="scheduleError = ''; scheduleFieldErrors = {}" @submit="saveFixtureSchedule" />
  <SetMatchWinnerDialog v-if="winnerMatch" :match="winnerMatch" :discipline="league?.format?.discipline || league?.format?.gameType || ''" :saving="winnerSaving" :error="winnerError" @close="!winnerSaving && (winnerMatchId = '')" @submit="saveMatchWinner" />
</template>

<style scoped>
.org-league-unit-difference { display: grid; justify-items: start; gap: 4px; line-height: 1.2; }
.org-league-unit-difference small { color: var(--text-muted); font-size: 10px; font-weight: 500; line-height: 1.35; }
.org-league-lifecycle-card { grid-column: 1 / -1; display: grid; gap: 16px; padding: 18px 20px; border-inline-start: 3px solid var(--accent-border); }
.org-league-lifecycle-card > .org-panel-heading { align-items: flex-start; }
.org-league-lifecycle-card .org-panel-heading > div > p { margin-top: 5px; color: var(--text-muted); font-size: 12px; line-height: 1.45; }
.org-league-lifecycle-content { display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
.org-league-lifecycle-stats { display: grid; grid-template-columns: repeat(4, minmax(120px, 1fr)); flex: 1 1 560px; gap: 8px; margin: 0; }
.org-league-lifecycle-stats > div { display: grid; gap: 5px; min-width: 0; border: 1px solid var(--border-subtle); border-radius: 9px; padding: 10px 12px; background: var(--surface-2); }
.org-league-lifecycle-stats dt { color: var(--text-muted); font-size: 10px; }
.org-league-lifecycle-stats dd { margin: 0; color: var(--text-primary); font-size: 14px; font-weight: 750; }
.org-league-lifecycle-help,.org-league-roster-locked { border-radius: 9px; padding: 10px 12px; color: var(--text-secondary); background: var(--surface-2); font-size: 12px; line-height: 1.5; }
.org-league-lifecycle-actions { display: flex; flex-wrap: wrap; gap: 9px; }
.org-league-roster-locked { margin: 0 0 14px; }
@media(max-width:720px){.org-league-lifecycle-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.org-league-lifecycle-content{align-items:stretch}.org-league-lifecycle-content>.org-button,.org-league-lifecycle-actions>.org-button{justify-content:center;flex:1 1 100%}}
</style>
