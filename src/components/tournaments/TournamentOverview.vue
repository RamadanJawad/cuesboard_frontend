<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import EmptyState from '../common/EmptyState.vue';
import CroppedImage from '../common/CroppedImage.vue';
import LeagueVenueMapDialog from '../league-details/LeagueVenueMapDialog.vue';
import PublicHeading from './PublicHeading.vue';
import PublicIcon from './PublicIcon.vue';
import PublicFacts from './PublicFacts.vue';
import { terminalWinners, isCompletedMatch } from '../../utils/tournamentPublic.js';
const props = defineProps({ tournament: Object, participants: Array, matches: Array, statusLabel: String, dateRange: String, registrationEligible: Boolean, registrationMessage: { type: String, default: '' }, joinAllowed: Boolean, registrationAction: String });
defineEmits(['tab', 'join']);
const { t, locale } = useI18n();
const mapVenue = ref(null);
const detail = computed(() => props.tournament.detail || {});
const outcomes = computed(() => String(props.tournament.format).toLowerCase().includes('double') ? terminalWinners(props.matches) : []);
const completed = computed(() => props.matches.filter(isCompletedMatch).length);
const noWinnersYet = computed(() => !props.matches.some((match) => match?.winnerId != null || match?.players?.some((player) => player?.winner === true)));
const isComplete = computed(() => props.tournament.processStatus === 'completed');
const date = (value) => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(`${value.slice(0, 10)}T00:00:00`));
const fact = (key, value, icon, href) => ({ label: t(key), value, icon, href });
const formatRows = computed(() => [
  fact('competitionFields.gameType', props.tournament.gameType, 'org-eight-ball'),
  fact('competitionFields.discipline', props.tournament.discipline, 'org-user-check'),
  fact('competitionFields.format', detail.value.format?.title || props.tournament.format, 'org-users'),
  fact(detail.value.winConditionType === 'best_of' ? 'competitionFields.bestOf' : 'competitionFields.raceTo', detail.value.winConditionType === 'best_of' ? detail.value.bestOf : props.tournament.raceTo, 'org-user-check'),
  fact('competitionFields.ruleset', detail.value.ruleset, 'org-certified'),
  fact('competitionFields.breakFormat', ['winner_break', 'alternate_break', 'alterante_break'].includes(detail.value.breakFormat) ? t(`tournamentPublic.breakFormat.${detail.value.breakFormat === 'winner_break' ? 'winnerBreak' : 'alternateBreak'}`) : detail.value.breakFormat, 'org-scoreboard'),
  fact('competitionFields.division', detail.value.division, 'org-check-circle'),
].filter((row) => row.value != null && row.value !== ''));
const statusRows = computed(() => [
  fact('tournamentDesign.tournamentDates', props.dateRange, 'org-calendar'),
  fact('tournamentDesign.registrationStatus', t(props.registrationEligible ? 'tournamentDesign.open' : 'tournamentDesign.closed'), 'org-user-check'),
  fact('competitionFields.registrationType', detail.value.registrationType === 'open' ? t('tournamentDesign.open') : detail.value.registrationType, 'org-users'),
  fact('competitionFields.approvalRequired', detail.value.approvalRequired == null ? null : t(detail.value.approvalRequired ? 'tournamentDesign.yes' : 'tournamentDesign.no'), 'org-certified'),
  ...(Array.isArray(detail.value.acceptedPaymentMethods) && detail.value.acceptedPaymentMethods.length
    ? [{
        ...fact('paymentUi.acceptedMethods', null, 'org-card'),
        paymentMethods: detail.value.acceptedPaymentMethods.map((method) => ({
          id: method,
          label: t(`paymentUi.methods.${method}`),
          icon: { online_payment_link: 'org-link', cash: 'org-coin', bank_transfer: 'org-building' }[method] || 'org-card',
        })),
      }]
    : []),
].filter((row) => (row.paymentMethods?.length ?? 0) > 0 || (row.value != null && row.value !== '')));
const scheduleRows = computed(() => [
  ...['registrationStartDate', 'registrationDeadline'].filter((key) => detail.value[key]).map((key) => fact(`competitionFields.${key}`, date(detail.value[key]), 'org-calendar')),
  ...['checkInTime', 'firstMatchTime', 'lastMatchTime', 'checkoutTime'].filter((key) => detail.value[key]).map((key) => fact(`competitionFields.${key}`, `${detail.value[key].slice(0, 5)}${detail.value.timezone ? ` (${detail.value.timezone})` : ''}`, 'org-clock')),
]);
const hasValue = (value) => value !== null && value !== undefined && value !== '';
const whatsappHref = (value) => {
  const phone = String(value ?? '').replace(/\D/g, '');
  return phone ? `https://wa.me/${phone}` : null;
};
const feeRows = computed(() => [fact('competitionFields.entryFee', detail.value.entryFee, 'org-pin'), fact('competitionFields.refundPolicy', detail.value.refundPolicy, 'org-info')].filter((row) => hasValue(row.value)));
const contactRows = computed(() => [fact('competitionFields.contactEmail', detail.value.contactEmail, 'org-mail', detail.value.contactEmail ? `mailto:${detail.value.contactEmail}` : null), fact('competitionFields.whatsapp', detail.value.whatsapp, 'org-link', whatsappHref(detail.value.whatsapp)), fact('competitionFields.supportContact', detail.value.supportContact, 'org-user-check'), fact('competitionFields.streamUrl', detail.value.streamUrl, 'org-external', detail.value.streamUrl)].filter((row) => hasValue(row.value)));
const venues = computed(() => Array.isArray(detail.value.venues) ? detail.value.venues : []);
const rules = computed(() => {
  const value = detail.value.rules;
  if (Array.isArray(value)) return value.map((rule) => String(rule ?? '').trim()).filter(Boolean);
  return typeof value === 'string' && value.trim() ? [value.trim()] : [];
});
</script>
<template>
  <div class="tp-overview tp-public">
    <div class="tp-overview-top">
      <article class="tp-card tp-results-card" :class="{ 'tp-results-card--awaiting-winners': noWinnersYet }">
        <PublicHeading icon="org-trophy" :title="isComplete ? $t('tournamentPublic.resultsTitle') : $t('tournamentDesign.competitionSummary')" :subtitle="isComplete ? $t('tournamentDesign.resultsIntro') : statusLabel" />
        <div v-if="noWinnersYet" class="tp-results-pending">
          <div class="tp-results-pending__message" role="status">
            <span class="tp-results-pending__icon"><PublicIcon name="org-trophy" /></span>
            <div><h3>{{ $t('tournamentPublic.noWinnersRecordedTitle') }}</h3><p>{{ $t('tournamentPublic.noWinnersRecordedDescription') }}</p></div>
          </div>
          <div class="tp-results-pending__facts">
            <div><strong>{{ participants.length }}</strong><small>{{ $t('tournamentPublic.participants') }}</small></div>
            <div><strong>{{ completed }}</strong><small>{{ $t('tournamentPublic.matchesCompleted') }}</small></div>
          </div>
        </div>
        <div v-else class="tp-results-facts"><div><span class="tp-icon-disc"><PublicIcon name="org-users" /></span><span><strong>{{ participants.length }}</strong><small>{{ $t('tournamentPublic.participants') }}</small></span></div><div><span class="tp-icon-disc"><PublicIcon name="org-users" /></span><span><strong>{{ completed }}</strong><small>{{ $t('tournamentPublic.matchesCompleted') }}</small></span></div></div>
        <div v-if="outcomes.length" class="tp-terminal-results"><div v-for="outcome in outcomes" :key="outcome.side" :class="`is-${outcome.side}`"><span class="tp-icon-disc"><PublicIcon name="org-trophy" /></span><span><small>{{ $t(`tournamentPublic.${outcome.side}BracketWinner`) }}</small><strong>{{ outcome.name }}</strong></span></div></div>
        <div class="tp-actions"><button class="tp-button tp-button--primary" @click="$emit('tab', 'bracket')">{{ $t('tournamentPublic.viewBracket') }} <PublicIcon name="i-arrow" /></button><button class="tp-button" @click="$emit('tab', 'matches')">{{ $t('tournamentPublic.viewResults') }}</button></div>
      </article>
      <article class="tp-card tp-status-card"><div class="tp-status-message" :class="{ 'is-completed': isComplete }"><PublicIcon :name="isComplete ? 'org-check-circle' : 'org-info'" /><div><h2>{{ statusLabel }}</h2><p v-if="isComplete">{{ $t('tournamentPublic.completedMessage') }}</p><p v-else-if="tournament.processStatus === 'cancelled'">{{ $t('tournamentPublic.cancelledMessage') }}</p><p v-else-if="registrationMessage" class="tp-registration-message">{{ registrationMessage }}</p></div></div><PublicFacts :rows="statusRows" /><button v-if="registrationEligible && joinAllowed" class="tp-button tp-button--primary tp-status-card__join" @click="$emit('join')"><PublicIcon name="org-user-plus" />{{ registrationAction }}</button></article>
    </div>
    <div class="tp-overview-middle">
      <article class="tp-card tp-about-card"><PublicHeading icon="org-document" :title="$t('tournaments.details.about')" /><p v-if="detail.description || tournament.description" class="tp-about-description">{{ detail.description || tournament.description }}</p><EmptyState v-else density="inline" icon="org-info" :title="$t('emptyStates.noTournamentDetailsPublic')" /><div v-if="detail.welcomeMessage || detail.dressType" class="tp-about-extras"><div v-if="detail.welcomeMessage"><PublicIcon name="org-info" /><span><strong>{{ $t('competitionFields.welcomeMessage') }}</strong><small>{{ detail.welcomeMessage }}</small></span></div><div v-if="detail.dressType"><PublicIcon name="org-user-check" /><span><strong>{{ $t('competitionFields.dressType') }}</strong><small>{{ detail.dressType }}</small></span></div></div></article>
      <article class="tp-card tp-prize-card"><CroppedImage v-if="tournament.cover" :src="tournament.cover" :crop="tournament.coverCrop" alt="" /><div><PublicHeading icon="org-coin" :title="$t('tournaments.details.prizePool')" /><strong>{{ detail.prizePool ?? $t('tournaments.details.announcedLater') }}</strong><p>{{ $t('tournamentDesign.totalPrizePool') }}</p></div></article>
    </div>
    <div class="tp-overview-details">
      <article class="tp-card"><PublicHeading icon="org-settings" :title="$t('tournamentDesign.formatRules')" /><div class="tp-format-body"><PublicFacts :rows="formatRows" /><div class="tp-rules"><h3><PublicIcon name="org-document" />{{ $t('tournamentDesign.rulesSummary') }}</h3><template v-if="rules.length"><p v-for="(rule, index) in rules" :key="index">{{ rule }}</p></template><EmptyState v-else density="inline" icon="org-document" :title="$t('emptyStates.noRulesPublic')" /></div></div></article>
      <article class="tp-card"><PublicHeading icon="org-pin" :title="$t('tournaments.details.venue')"><span v-if="venues.length" class="tp-pill">{{ $t('tournamentDesign.venueCount', { count: venues.length }) }}</span></PublicHeading><div v-for="venue in venues" :key="venue.id || venue.name" class="tp-venue"><div><h3><PublicIcon name="org-pin" />{{ venue.name }}</h3><p>{{ [venue.city, venue.address, venue.countryName].filter(Boolean).join(' · ') }}</p><strong v-if="venue.tables != null" class="tp-venue-tables"><PublicIcon name="org-table" />{{ venue.tables }} {{ $t('organizer.common.tables') }}</strong><button v-if="Number.isFinite(venue.lat) && Number.isFinite(venue.lng)" class="tp-button" @click="mapVenue = venue"><PublicIcon name="org-pin" />{{ $t('common.actions.viewMap') }}</button></div><img v-if="venue.image" :src="venue.image" :alt="venue.name" loading="lazy" /></div><EmptyState v-if="!venues.length" density="inline" icon="org-pin" :title="$t('emptyStates.noVenuesPublic')" /></article>
    </div>
    <div class="tp-overview-bottom"><article class="tp-card"><PublicHeading icon="org-calendar" :title="$t('tournamentDesign.scheduleSummary')" /><PublicFacts v-if="scheduleRows.length" :rows="scheduleRows" /><EmptyState v-else density="inline" icon="org-calendar" :title="$t('emptyStates.noScheduleDetailsPublic')" /></article><div class="tp-overview-stack"><article class="tp-card tp-fees"><PublicHeading icon="org-pass" :title="$t('tournamentDesign.registrationFees')" /><PublicFacts v-if="feeRows.length" :rows="feeRows" /><EmptyState v-else density="inline" icon="org-pass" :title="$t('emptyStates.noFeeDetailsPublic')" /></article><article class="tp-card tp-contact"><PublicHeading icon="org-mail" :title="$t('tournaments.details.contactSupport')" /><PublicFacts v-if="contactRows.length" :rows="contactRows" /><EmptyState v-else density="inline" icon="org-mail" :title="$t('emptyStates.noContactPublic')" /></article></div></div>
    <LeagueVenueMapDialog v-if="mapVenue" :venue="{ ...mapVenue, country: mapVenue.countryName }" @close="mapVenue = null" />
  </div>
</template>
