<script setup>
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import EmptyState from '../common/EmptyState.vue';
import LeagueVenueMapDialog from './LeagueVenueMapDialog.vue';
import { canRequestCompetitionRegistration, registrationEligibilityMessage } from '../../utils/registrationEligibility.js';

const props = defineProps({
  league: { type: Object, required: true },
  fixtures: { type: Object, default: null },
});

const { locale, t } = useI18n();
const router = useRouter();
const venuesTrack = ref(null);
const activeVenueIndex = ref(0);
const mapVenue = ref(null);

const scheduleDetails = computed(() => ({
  ...(props.league.overview?.schedule || {}),
  ...(props.league.draftDetails || {}),
}));
const formatDetails = computed(() => ({
  ...(props.league.overview?.format || {}),
  ...(props.league.draftDetails || {}),
}));
const additionalDetails = computed(() => {
  const overviewDetails = props.league.overview?.additionalDetails || {};
  const draftDetails = props.league.draftDetails || {};
  return {
    ...overviewDetails,
    ...draftDetails,
    entryFee: draftDetails.entryFee ?? overviewDetails.entryFee ?? props.league.entryFee,
    prizePool: draftDetails.prizePool ?? overviewDetails.prizePool ?? props.league.prizePool,
    currency: draftDetails.currency || overviewDetails.currency || props.league.currency || '',
    contactEmail: draftDetails.contactEmail || overviewDetails.contactEmail || overviewDetails.email || '',
  };
});
const registrationDetails = computed(() => {
  const overviewRegistration = props.league.overview?.registration || {};
  const draftDetails = props.league.draftDetails || {};
  return {
    registrationType: draftDetails.registrationType || overviewRegistration.type || props.league.registrationType || '',
    approvalRequired: draftDetails.approvalRequired
      ?? overviewRegistration.approvalRequired
      ?? props.league.approvalRequired
      ?? null,
    registrationOpens: draftDetails.registrationOpens || overviewRegistration.opensAt || '',
    registrationCloses: draftDetails.registrationCloses || overviewRegistration.closesAt || '',
    maxPlayers: draftDetails.maxPlayers ?? overviewRegistration.maxPlayers ?? props.league.maxPlayers,
  };
});

const fixtureCount = computed(() => Number(props.fixtures?.pagination?.total || 0));
const registrationWindowOpen = computed(() => props.league.registrationOpen
  ?? props.league.overview?.registration?.open
  ?? props.league.status === 'Registration Open');
const registrationTypeValue = computed(() => {
  const raw = String(props.league.registrationTypeValue || registrationDetails.value.registrationType || '').toLowerCase().replaceAll(' ', '_');
  return raw === 'open_registration' ? 'open' : raw;
});
const registrationBaselineEligible = computed(() => registrationWindowOpen.value
  && fixtureCount.value === 0
  && !props.fixtures?.loading
  && !props.fixtures?.error);
const canJoin = computed(() => {
  const capacity = props.league.maxPlayers ?? formatDetails.value.maxPlayers;
  const approvedCount = props.league.playerCount;
  const capacityReached = hasValue(capacity) && hasValue(approvedCount) && Number(approvedCount) >= Number(capacity);
  if (props.league.isDraftPreview) return registrationWindowOpen.value && fixtureCount.value === 0 && !props.fixtures?.loading && !props.fixtures?.error && !capacityReached;
  if (registrationTypeValue.value === 'invite_only') {
    return canRequestCompetitionRegistration({
      registrationType: registrationTypeValue.value,
      eligibility: props.league.viewerRegistrationEligibility,
      eligibilityProvided: props.league.viewerRegistrationEligibilityProvided,
    });
  }
  if (!registrationBaselineEligible.value || capacityReached || !hasValue(approvedCount)) return false;
  if (!canRequestCompetitionRegistration({
    registrationType: registrationTypeValue.value,
    eligibility: props.league.viewerRegistrationEligibility,
    eligibilityProvided: props.league.viewerRegistrationEligibilityProvided,
    baselineEligible: true,
  })) return false;
  return props.league.processStatus === 'waiting_registration';
});
const registrationMessage = computed(() => {
  if (canJoin.value) return '';
  if (props.league.viewerRegistrationEligibilityProvided) {
    return registrationEligibilityMessage(props.league.viewerRegistrationEligibility?.unavailable_reason, t);
  }
  return registrationTypeValue.value === 'invite_only'
    && registrationWindowOpen.value
    && props.league.processStatus === 'waiting_registration'
    ? t('registrationEligibility.invitationRequiredSignIn')
    : '';
});

function hasValue(value) {
  return value !== null && value !== undefined && value !== '';
}

function displayText(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (Array.isArray(value)) return value.map(displayText).filter(Boolean).join('\n');
  return '';
}

function formatDate(value) {
  if (!value) return '';
  const day = String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return value;
  return new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', year: 'numeric' })
    .format(new Date(`${day}T12:00:00`));
}

function formatTime(value) {
  if (!value) return '';
  return String(value).replace(/^(\d{1,2}:\d{2}):\d{2}$/, '$1');
}

function formatNumber(value) {
  return new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }).format(Number(value));
}

function formatMoney(value, currency = '') {
  if (!hasValue(value)) return '';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  const options = { minimumFractionDigits: 0, maximumFractionDigits: 2 };
  if (currency) {
    try {
      return new Intl.NumberFormat(locale.value, { ...options, style: 'currency', currency }).format(amount);
    } catch { /* If an unexpected currency code arrives, keep the real amount visible. */ }
  }
  return formatNumber(amount);
}

function pointsEntries(source) {
  const raw = formatDetails.value.pointsSystemValues ?? source;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return ['win', 'draw', 'loss']
      .filter((key) => hasValue(raw[key]))
      .map((key) => ({ key, value: raw[key] }));
  }
  const text = String(source || '');
  return [...text.matchAll(/(win|draw|loss)\s*[=:]\s*([^,·]+)/gi)]
    .map((match) => ({ key: match[1].toLowerCase(), value: match[2].trim() }));
}

const pointsSystemEntries = computed(() => pointsEntries(formatDetails.value.pointsSystem));
const pointsSystemValue = computed(() => pointsSystemEntries.value.map((entry) => entry.value).join(' / '));
const pointsSystemLabels = computed(() => pointsSystemEntries.value.map((entry) => {
  const key = { win: 'wins', draw: 'drawn', loss: 'losses' }[entry.key];
  return key ? t(`leagueDetails.columns.${key}`) : '';
}).filter(Boolean).join(' / '));
const pointsSystemDisplay = computed(() => pointsSystemEntries.value.map((entry) => {
  const key = { win: 'wins', draw: 'drawn', loss: 'losses' }[entry.key];
  return `${key ? t(`leagueDetails.columns.${key}`) : entry.key}: ${entry.value}`;
}).join(' · '));

const matchFormatLabel = computed(() => {
  const bestOf = formatDetails.value.bestOf ?? props.league.bestOf;
  const raceTo = formatDetails.value.raceTo ?? props.league.raceTo;
  if (hasValue(bestOf)) return t('leagueDetailsOverview.bestOf', { count: formatNumber(bestOf) });
  if (hasValue(raceTo)) return t('leagueDetailsOverview.raceTo', { count: formatNumber(raceTo) });
  return formatDetails.value.matchFormat || '';
});

const statisticCards = computed(() => {
  const cards = [];
  const maxPlayers = props.league.maxPlayers ?? formatDetails.value.maxPlayers;
  const rounds = props.league.rounds ?? formatDetails.value.rounds;
  if (hasValue(maxPlayers)) cards.push({ key: 'players', icon: 'org-users', value: formatNumber(maxPlayers), label: t('leagueDetailsOverview.maxPlayers') });
  if (hasValue(rounds)) cards.push({ key: 'rounds', icon: 'org-ranking', value: formatNumber(rounds), label: t('leagueDetailsOverview.organizationalRounds') });
  if (pointsSystemValue.value) cards.push({ key: 'points', icon: 'org-trophy', value: pointsSystemValue.value, label: t('createLeague.fields.pointsSystem'), detail: pointsSystemLabels.value });
  if (matchFormatLabel.value) cards.push({ key: 'match-format', icon: 'org-clock', value: matchFormatLabel.value, label: t('leagueDetailsOverview.matchFormat') });
  return cards;
});

const matchDaysLabel = computed(() => (Array.isArray(scheduleDetails.value.matchDays) ? scheduleDetails.value.matchDays : [])
  .map((day) => {
    const key = `createLeagueUi.days.${day}`;
    const translated = t(key);
    return translated === key ? day : translated;
  })
  .filter(Boolean)
  .join(', '));

const formatRowsLeft = computed(() => [
  { label: t('createLeague.fields.gameType'), value: formatDetails.value.gameType || props.league.gameType },
  { label: t('createTournament.game.discipline'), value: formatDetails.value.discipline || props.league.discipline },
  { label: t('leagueDetailsOverview.leagueFormat'), value: formatDetails.value.leagueFormat || props.league.format },
  { label: t('leagueDetailsOverview.organizationalRounds'), value: hasValue(formatDetails.value.rounds ?? props.league.rounds) ? formatNumber(formatDetails.value.rounds ?? props.league.rounds) : '' },
  { label: t('leagueDetailsOverview.matchFormat'), value: matchFormatLabel.value },
  { label: t('createLeague.fields.ruleset'), value: formatDetails.value.ruleset },
].filter((row) => hasValue(row.value)));

const formatRowsRight = computed(() => [
  { label: t('createLeague.fields.pointsSystem'), value: pointsSystemDisplay.value || formatDetails.value.pointsSystem },
  { label: t('leagueDetailsOverview.breakFormat'), value: formatDetails.value.breakFormat },
  { label: t('leagueDetailsOverview.division'), value: formatDetails.value.division },
  { label: t('leagueDetailsOverview.handicap'), value: typeof formatDetails.value.handicap === 'boolean' ? t(formatDetails.value.handicap ? 'formOptions.yes' : 'formOptions.no') : '' },
  { label: t('leagueDetailsOverview.dressCode'), value: formatDetails.value.dressType || additionalDetails.value.dressType },
].filter((row) => hasValue(row.value)));

const scheduleRows = computed(() => {
  const schedule = scheduleDetails.value;
  const firstMatch = schedule.firstMatchTime || schedule.matchStartTime || '';
  return [
    { label: t('createLeague.fields.startDate'), value: formatDate(schedule.startDate) },
    { label: t('createLeague.fields.endDate'), value: formatDate(schedule.endDate) },
    { label: t('createLeague.fields.matchDays'), value: matchDaysLabel.value },
    { label: t('createLeague.fields.matchFrequency'), value: schedule.frequency },
    { label: t('createLeague.fields.breakWeeks'), value: hasValue(schedule.breakWeeks) ? formatNumber(schedule.breakWeeks) : '' },
    { label: t('createLeague.fields.timeZone'), value: schedule.timezone },
    { label: t('createLeague.fields.checkInTime'), value: formatTime(schedule.checkInTime) },
    { label: t('createLeague.fields.matchStartTime'), value: formatTime(firstMatch), ltr: true },
    { label: t('createLeague.fields.lastMatchTime'), value: formatTime(schedule.lastMatchTime), ltr: true },
    { label: t('createLeague.fields.checkoutTime'), value: formatTime(schedule.checkoutTime), ltr: true },
  ].filter((row) => hasValue(row.value));
});

const registrationRows = computed(() => {
  const details = registrationDetails.value;
  const approvalLabel = typeof details.approvalRequired === 'boolean'
    ? t(details.approvalRequired ? 'formOptions.yes' : 'formOptions.no')
    : '';
  return [
    { label: t('createLeague.fields.registrationType'), value: details.registrationType },
    { label: t('leagueDetailsOverview.approvalRequired'), value: approvalLabel },
    { label: t('leagueDetailsOverview.registrationStart'), value: formatDate(details.registrationOpens) },
    { label: t('leagueDetailsOverview.registrationDeadline'), value: formatDate(details.registrationCloses) },
    { label: t('leagueDetailsOverview.maxPlayers'), value: hasValue(details.maxPlayers) ? formatNumber(details.maxPlayers) : '' },
    { label: t('createLeague.fields.entryFee'), value: hasValue(additionalDetails.value.entryFee) ? formatMoney(additionalDetails.value.entryFee, additionalDetails.value.currency) : '' },
  ].filter((row) => hasValue(row.value));
});

const rulesText = computed(() => displayText(props.league.overview?.rules || formatDetails.value.rulesSummary));
const policyCards = computed(() => [
  { key: 'rules', title: t('leagueDetailsOverview.rules'), icon: 'org-list-numbered', text: rulesText.value, emptyKey: 'emptyStates.noRulesPublic' },
  { key: 'requirements', title: t('leagueDetailsOverview.playerRequirements'), icon: 'org-users', text: displayText(additionalDetails.value.playerRequirements), emptyKey: 'emptyStates.noRequirementsPublic' },
  { key: 'refund', title: t('leagueDetailsOverview.refundPolicy'), icon: 'org-certified', text: displayText(additionalDetails.value.refundPolicy), emptyKey: 'emptyStates.noRefundPolicyPublic' },
]);

const prizePool = computed(() => additionalDetails.value.prizePool);
const prizeNote = computed(() => String(additionalDetails.value.prizeNote || '').trim());
const hasPrizeDetails = computed(() => hasValue(prizePool.value) || Boolean(prizeNote.value));
const prizeAmount = computed(() => hasValue(prizePool.value) ? formatMoney(prizePool.value, additionalDetails.value.currency) : '');
const prizeCurrencyLabel = computed(() => String(additionalDetails.value.currency || '').trim());

const contactRows = computed(() => {
  const email = String(additionalDetails.value.contactEmail || '').trim();
  const support = String(additionalDetails.value.supportContact || '').trim();
  return [
    ...(email ? [{ key: 'organizer', icon: 'org-mail', label: t('leagueDetailsOverview.organizerContact'), value: email, href: isEmail(email) ? `mailto:${email}` : '' }] : []),
    ...(support ? [{ key: 'support', icon: 'org-mail', label: t('leagueDetailsOverview.supportContact'), value: support, href: isEmail(support) ? `mailto:${support}` : '' }] : []),
  ];
});

const documents = computed(() => {
  const items = props.league.overview?.documents;
  if (!Array.isArray(items)) return [];
  return items.map((item, index) => {
    const document = Array.isArray(item) ? { name: item[0], size: item[1] } : item || {};
    const rawUrl = document.url || document.href || document.downloadUrl || document.fileUrl || '';
    const name = String(document.name || '').trim();
    return {
      id: document.id || `${name || 'document'}-${index}`,
      name,
      size: formatDocumentSize(document.size),
      type: formatDocumentType(document.type, name),
      url: getSafeDocumentUrl(rawUrl),
    };
  }).filter((document) => document.name);
});

const venues = computed(() => Array.isArray(props.league.overview?.venues) ? props.league.overview.venues : []);
const currentVenue = computed(() => venues.value[activeVenueIndex.value] || venues.value[0] || null);
const venueSummary = computed(() => String(props.league.venueSummary || '').trim());
const showVenueSummary = computed(() => venueSummary.value
  && !venues.value.some((venue) => String(venue.name || '').trim().toLocaleLowerCase() === venueSummary.value.toLocaleLowerCase()));
const hasVenueCoordinates = computed(() => hasCoordinates(currentVenue.value));
watch(() => venues.value.length, () => {
  activeVenueIndex.value = 0;
});

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function hasCoordinates(venue) {
  if (!venue) return false;
  const lat = Number(venue.lat);
  const lng = Number(venue.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function openVenueMap() {
  if (hasCoordinates(currentVenue.value)) mapVenue.value = currentVenue.value;
}

function moveVenueSlide(step) {
  const nextIndex = Math.max(0, Math.min(venues.value.length - 1, activeVenueIndex.value + step));
  const slide = venuesTrack.value?.children[nextIndex];
  if (!slide) return;
  activeVenueIndex.value = nextIndex;
  slide.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
}

function syncVenueIndex() {
  const track = venuesTrack.value;
  if (!track || !track.children.length) return;
  const trackCenter = track.getBoundingClientRect().left + track.clientWidth / 2;
  activeVenueIndex.value = Array.from(track.children).reduce((closestIndex, slide, index, slides) => {
    const bounds = slide.getBoundingClientRect();
    const distance = Math.abs((bounds.left + bounds.right) / 2 - trackCenter);
    const closest = slides[closestIndex].getBoundingClientRect();
    return distance < Math.abs((closest.left + closest.right) / 2 - trackCenter) ? index : closestIndex;
  }, 0);
}

function safeWebUrl(value) {
  const source = String(value || '').trim();
  if (!source) return '';
  try {
    const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
    const url = new URL(source, origin);
    return ['http:', 'https:'].includes(url.protocol) ? source : '';
  } catch { return ''; }
}

function getSafeDocumentUrl(value) {
  const source = String(value || '').trim();
  if (!source) return '';
  if (source.startsWith('/')) return source;
  if (/^data:application\/pdf(?:;|,)/i.test(source)) return source;
  try {
    const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
    const url = new URL(source, origin);
    return ['http:', 'https:', 'blob:'].includes(url.protocol) ? source : '';
  } catch { return ''; }
}

function formatDocumentType(value, name) {
  const type = String(value || '').trim();
  if (type) {
    const normalized = type.includes('/') ? type.split('/').pop() : type;
    return normalized.toLocaleUpperCase();
  }
  const extension = String(name || '').match(/\.([a-z0-9]{1,8})$/i)?.[1];
  return extension ? extension.toLocaleUpperCase() : '';
}

function formatDocumentSize(value) {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (value == null || value === '') return '';
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${formatNumber(bytes)} B`;
  const units = ['KB', 'MB', 'GB'];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${formatNumber(size)} ${units[unit]}`;
}

function openJoinPage() {
  router.push({ name: 'league-join', params: { leagueId: props.league.id } });
}

</script>

<template>
  <section class="ld-overview ld-overview--approved">
    <div v-if="statisticCards.length" class="ld-overview__stats" :aria-label="$t('leagueDetails.tabs.overview')">
      <article v-for="card in statisticCards" :key="card.key" class="ld-overview__stat-card">
        <span class="ld-overview__stat-icon" aria-hidden="true"><svg class="ld-icon"><use :href="`#${card.icon}`" /></svg></span>
        <span class="ld-overview__stat-copy">
          <strong :class="{ 'ld-overview__stat-value--compact': card.key === 'points' || card.key === 'match-format' }">{{ card.value }}</strong>
          <span>{{ card.label }}</span>
          <small v-if="card.detail">{{ card.detail }}</small>
        </span>
      </article>
    </div>

    <div class="ld-overview__content-grid">
      <div class="ld-overview__column ld-overview__column--primary">
        <article class="ld-overview__card ld-overview__about">
          <header class="ld-overview__card-header">
            <h2><svg class="ld-icon" aria-hidden="true"><use href="#i-info" /></svg>{{ $t('leagueDetailsOverview.aboutThisLeague') }}</h2>
          </header>
          <div class="ld-overview__card-body">
            <p v-if="league.tagline" class="ld-overview__description" dir="auto">{{ league.tagline }}</p>
            <EmptyState v-else density="inline" icon="org-info" :title="$t('emptyStates.noLeagueDescriptionPublic')" />
          </div>
        </article>

        <article class="ld-overview__card ld-overview__format">
          <header class="ld-overview__card-header">
            <h2><svg class="ld-icon" aria-hidden="true"><use href="#org-settings" /></svg>{{ $t('createLeague.steps.game.title') }}</h2>
          </header>
          <div class="ld-overview__format-grid">
            <dl v-if="formatRowsLeft.length" class="ld-overview__info-list">
              <div v-for="row in formatRowsLeft" :key="row.label">
                <dt>{{ row.label }}</dt><dd>{{ row.value }}</dd>
              </div>
            </dl>
            <dl v-if="formatRowsRight.length" class="ld-overview__info-list">
              <div v-for="row in formatRowsRight" :key="row.label">
                <dt>{{ row.label }}</dt><dd>{{ row.value }}</dd>
              </div>
            </dl>
            <EmptyState v-if="!formatRowsLeft.length && !formatRowsRight.length" density="inline" icon="org-settings" :title="$t('emptyStates.noLeagueFormatPublic')" />
          </div>
        </article>

        <article class="ld-overview__card ld-overview__prize">
          <header class="ld-overview__card-header">
            <h2><svg class="ld-icon" aria-hidden="true"><use href="#org-coin" /></svg>{{ $t('leagueDetailsOverview.prizePool') }}</h2>
          </header>
          <div class="ld-overview__prize-content" :class="{ 'ld-overview__prize-content--note': prizeNote }">
            <div v-if="hasPrizeDetails && prizeAmount" class="ld-overview__prize-amount">
              <strong>{{ prizeAmount }}</strong>
              <span>{{ $t('createLeague.fields.prizePool') }}<template v-if="prizeCurrencyLabel"> ({{ prizeCurrencyLabel }})</template></span>
            </div>
            <p v-if="prizeNote" dir="auto">{{ prizeNote }}</p>
            <EmptyState v-if="!hasPrizeDetails" density="inline" icon="org-coin" :title="$t('emptyStates.noPrizeDetailsPublic')" />
          </div>
        </article>

        <article class="ld-overview__card ld-overview__venues">
          <header class="ld-overview__card-header">
            <h2><svg class="ld-icon" aria-hidden="true"><use href="#i-pin" /></svg>{{ $t('leagueDetailsOverview.venue') }}</h2>
            <button v-if="hasVenueCoordinates" type="button" class="ld-overview__map-button" aria-haspopup="dialog" @click="openVenueMap">
              {{ $t('common.actions.viewMap') }}
            </button>
          </header>
          <p v-if="showVenueSummary" class="ld-overview__venue-summary">{{ venueSummary }}</p>
          <div v-if="venues.length" class="ld-overview__venue-carousel">
            <ul ref="venuesTrack" @scroll.passive="syncVenueIndex">
              <li v-for="(venue, index) in venues" :key="venue.id || `${venue.name}-${index}`" :aria-hidden="activeVenueIndex !== index">
                <img v-if="venue.image" :src="venue.image" alt="">
                <span v-else class="ld-overview__venue-placeholder" aria-hidden="true"><svg class="ld-icon"><use href="#i-pin" /></svg></span>
                <div class="ld-overview__venue-copy">
                  <h3>{{ venue.name }}</h3>
                  <p v-if="venue.address || venue.city || venue.country"><svg class="ld-icon" aria-hidden="true"><use href="#i-pin" /></svg><span>{{ [venue.address, venue.city, venue.country].filter(Boolean).join(' · ') }}</span></p>
                  <p v-if="hasValue(venue.tables)"><svg class="ld-icon" aria-hidden="true"><use href="#org-table" /></svg><span>{{ $t('createLeagueUi.tables', { count: formatNumber(venue.tables) }) }}</span></p>
                  <p v-if="venue.description" class="ld-overview__venue-description" dir="auto">{{ venue.description }}</p>
                </div>
              </li>
            </ul>
          </div>
          <EmptyState v-else-if="!venueSummary" density="inline" icon="org-pin" :title="$t('emptyStates.noVenuesPublic')" />
          <nav v-if="venues.length > 1" class="ld-overview__venue-controls" :aria-label="$t('leagueDetailsOverview.venue')">
            <button type="button" :aria-label="$t('common.actions.previous')" :disabled="activeVenueIndex === 0" @click="moveVenueSlide(-1)"><svg class="ld-icon" aria-hidden="true"><use href="#i-arrow" /></svg></button>
            <span aria-live="polite">{{ activeVenueIndex + 1 }} / {{ venues.length }}</span>
            <button type="button" :aria-label="$t('common.actions.next')" :disabled="activeVenueIndex === venues.length - 1" @click="moveVenueSlide(1)"><svg class="ld-icon" aria-hidden="true"><use href="#i-arrow" /></svg></button>
          </nav>
        </article>
      </div>

      <div class="ld-overview__column ld-overview__column--secondary">
        <article class="ld-overview__card ld-overview__registration">
          <header class="ld-overview__card-header">
            <h2><svg class="ld-icon" aria-hidden="true"><use href="#org-users" /></svg>{{ $t('leagueDetailsOverview.registration') }}</h2>
            <button v-if="canJoin" type="button" class="ld-overview__join-button" @click="openJoinPage">
              {{ $t('leagueJoin.requestJoin') }}
            </button>
          </header>
          <p v-if="registrationMessage" class="ld-overview__registration-message" role="status">{{ registrationMessage }}</p>
          <dl v-if="registrationRows.length" class="ld-overview__info-list">
            <div v-for="row in registrationRows" :key="row.label">
              <dt>{{ row.label }}</dt>
              <dd>{{ row.value }}</dd>
            </div>
          </dl>
          <p v-if="league.acceptedPaymentMethods?.length" class="ld-overview__accepted-methods"><strong>{{ $t('paymentUi.acceptedMethods') }}</strong><span>{{ league.acceptedPaymentMethods.map((method) => $t(`paymentUi.methods.${method}`)).join(', ') }}</span></p>
          <EmptyState v-else density="inline" icon="org-users" :title="$t('emptyStates.noRegistrationDetailsPublic')" />
        </article>

        <article class="ld-overview__card ld-overview__schedule">
          <header class="ld-overview__card-header">
            <h2><svg class="ld-icon" aria-hidden="true"><use href="#i-calendar" /></svg>{{ $t('createLeague.steps.schedule.title') }}</h2>
          </header>
          <dl v-if="scheduleRows.length || scheduleDetails.seasonName" class="ld-overview__info-list">
            <div v-if="scheduleDetails.seasonName"><dt>{{ $t('createLeague.fields.seasonName') }}</dt><dd>{{ scheduleDetails.seasonName }}</dd></div>
            <div v-for="row in scheduleRows" :key="row.label">
              <dt>{{ row.label }}</dt><dd :dir="row.ltr ? 'ltr' : 'auto'">{{ row.value }}</dd>
            </div>
          </dl>
          <EmptyState v-else density="inline" icon="org-calendar" :title="$t('emptyStates.noScheduleDetailsPublic')" />
        </article>
      </div>

      <section class="ld-overview__policy-grid" :aria-label="$t('leagueDetailsOverview.policies')">
        <article v-for="card in policyCards" :key="card.key" class="ld-overview__card ld-overview__policy-card">
          <header class="ld-overview__card-header">
            <h2><svg class="ld-icon" aria-hidden="true"><use :href="`#${card.icon}`" /></svg>{{ card.title }}</h2>
          </header>
          <p v-if="card.text" dir="auto">{{ card.text }}</p>
          <EmptyState v-else density="inline" :icon="card.icon" :title="$t(card.emptyKey)" />
        </article>
      </section>

      <div class="ld-overview__support-grid">
        <article class="ld-overview__card ld-overview__contacts">
          <header class="ld-overview__card-header">
            <h2><svg class="ld-icon" aria-hidden="true"><use href="#org-mail" /></svg>{{ $t('leagueDetailsOverview.contactAndSupport') }}</h2>
          </header>
          <ul v-if="contactRows.length" class="ld-overview__contact-list">
            <li v-for="contact in contactRows" :key="contact.key">
              <svg class="ld-icon" aria-hidden="true"><use :href="`#${contact.icon}`" /></svg>
              <span><small>{{ contact.label }}</small><a v-if="contact.href" :href="contact.href"><bdi>{{ contact.value }}</bdi></a><bdi v-else>{{ contact.value }}</bdi></span>
            </li>
          </ul>
          <EmptyState v-else density="inline" icon="org-mail" :title="$t('emptyStates.noContactPublic')" />
        </article>

        <article class="ld-overview__card ld-overview__documents">
          <header class="ld-overview__card-header">
            <h2><svg class="ld-icon" aria-hidden="true"><use href="#org-document" /></svg>{{ $t('leagueDetailsOverview.documents', { count: documents.length }) }}</h2>
          </header>
          <ul v-if="documents.length" class="ld-overview__document-list">
            <li v-for="document in documents" :key="document.id">
              <svg class="ld-icon ld-overview__document-icon" aria-hidden="true"><use href="#org-document" /></svg>
              <span class="ld-overview__document-copy">
                <bdi>{{ document.name }}</bdi>
                <small v-if="document.type || document.size"><bdi>{{ [document.type, document.size].filter(Boolean).join(' · ') }}</bdi></small>
              </span>
              <a v-if="document.url" class="ld-overview__download" :href="document.url" :download="document.name" target="_blank" rel="noopener noreferrer" :aria-label="$t('common.actions.download', { item: document.name })" :title="$t('common.actions.download')">
                <svg class="ld-icon" aria-hidden="true"><use href="#org-download" /></svg>
              </a>
            </li>
          </ul>
          <EmptyState v-else density="inline" icon="org-document" :title="$t('emptyStates.noDocumentsPublic')" />
        </article>
      </div>
    </div>

    <LeagueVenueMapDialog v-if="mapVenue" :venue="mapVenue" @close="mapVenue = null" />
  </section>
</template>
