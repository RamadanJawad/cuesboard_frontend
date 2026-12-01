<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { breakFormatLabelKey, DISCIPLINE_LABEL_KEYS } from '../../../constants/competitionForm';
import { hasQuickTournamentAdditionalReviewDetails, isQuickCreateFieldExcluded } from '../../../utils/tournamentCreationMode.js';
const props = defineProps({ draft: { type: Object, required: true }, creationMode: { type: String, default: 'normal' }, stepNumber: { type: Number, default: 6 }, totalSteps: { type: Number, default: 6 } });
defineEmits(['edit', 'confirm']);
const { t } = useI18n();
const quickCreate = computed(() => props.creationMode === 'quick');
const quickAdditionalDetails = computed(() => {
  const additional = props.draft.additional || {};
  return hasQuickTournamentAdditionalReviewDetails(additional);
});

function disciplineLabel(value) {
  const key = DISCIPLINE_LABEL_KEYS[value];
  return key ? t(`competitionDisciplines.${key}`) : value || '—';
}

function stepSubtitle(key) {
  return quickCreate.value ? `createTournament.quickSteps.${key}` : `createTournament.steps.${key}Sub`;
}

function previewText(value, limit = 135) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= limit) return text || '—';
  return `${text.slice(0, limit - 1).trimEnd()}…`;
}

function joinedValues(values, separator = ', ') {
  return (values || []).filter(Boolean).join(separator);
}
</script>

<template>
  <section class="ct-form-section ct-review">
    <header>
      <div>
        <h2>{{ $t('createTournament.steps.review') }}</h2>
        <p>{{ $t('createTournament.review.subtitle') }}</p>
      </div>
      <small>{{ $t('createTournament.stepOf', { step: stepNumber, total: totalSteps }) }}</small>
    </header>

    <article class="ct-review-card">
      <header>
        <div><svg class="ct-icon"><use href="#h-news" /></svg><span><h3>{{ $t('createTournament.steps.basic') }}</h3><p>{{ $t(stepSubtitle('basic')) }}</p></span></div>
        <button type="button" @click="$emit('edit', 1)">✎ {{ $t('common.actions.edit') }}</button>
      </header>
      <dl>
        <div><dt>{{ $t('competitionFields.name') }}</dt><dd>{{ draft.basic.name || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.organizer') }}</dt><dd>{{ draft.basic.organizer || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.country') }}</dt><dd>{{ draft.basic.country || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.city') }}</dt><dd>{{ draft.basic.city || '—' }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ $t('competitionFields.visibility') }}</dt><dd>{{ draft.basic.visibility || '—' }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ $t('competitionFields.tags') }}</dt><dd :title="joinedValues(draft.basic.tags)">{{ previewText(joinedValues(draft.basic.tags)) }}</dd></div>
        <div class="ct-review-card__wide"><dt>{{ $t('competitionFields.description') }}</dt><dd :title="draft.basic.description">{{ previewText(draft.basic.description) }}</dd></div>
      </dl>
    </article>

    <article class="ct-review-card">
      <header>
        <div><svg class="ct-icon"><use href="#h-ball" /></svg><span><h3>{{ $t('createTournament.steps.game') }}</h3><p>{{ $t(stepSubtitle('game')) }}</p></span></div>
        <button type="button" @click="$emit('edit', 2)">✎ {{ $t('common.actions.edit') }}</button>
      </header>
      <dl>
        <div><dt>{{ $t('competitionFields.gameType') }}</dt><dd>{{ draft.gameFormat.gameType === 'Pool' ? $t('formOptions.pool') : draft.gameFormat.gameType === 'Snooker' ? $t('formOptions.snooker') : draft.gameFormat.gameType || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.discipline') }}</dt><dd>{{ disciplineLabel(draft.gameFormat.discipline) }}</dd></div>
        <div><dt>{{ $t('competitionFields.ruleset') }}</dt><dd>{{ draft.gameFormat.ruleset || '—' }}</dd></div>
        <div><dt>{{ $t(draft.gameFormat.winConditionType === 'best_of' ? 'competitionFields.bestOf' : draft.gameFormat.scoringProfile?.mode === 'point_based' ? 'competitionFields.targetPoints' : 'competitionFields.raceTo') }}</dt><dd>{{ (draft.gameFormat.winConditionType === 'best_of' ? draft.gameFormat.bestOf : draft.gameFormat.raceTo) || '—' }}</dd></div>
        <div v-if="draft.gameFormat.scoringProfile?.result_entry === 'manual_unit_points'"><dt>{{ $t('competitionFields.unitTarget') }}</dt><dd>{{ draft.gameFormat.scoringOptions?.unitTarget ?? draft.gameFormat.scoringProfile.unit_target ?? '—' }}</dd></div>
        <div v-if="draft.gameFormat.scoringProfile?.rack_variant"><dt>{{ $t('competitionFields.rackVariant') }}</dt><dd>{{ $t(draft.gameFormat.scoringOptions?.rackVariant === 'full_15_ball' ? 'formOptions.fullRack' : 'formOptions.shortRack') }}</dd></div>
        <div><dt>{{ $t('competitionFields.format') }}</dt><dd>{{ draft.gameFormat.format ? $t('formOptions.' + ({ single_elimination: 'singleElimination', double_elimination: 'doubleElimination', round_robin: 'roundRobin' })[draft.gameFormat.format]) : '—' }}</dd></div>
        <div v-if="draft.gameFormat.format === 'round_robin'"><dt>{{ $t('competitionFields.rounds') }}</dt><dd>{{ draft.gameFormat.rounds || '—' }}</dd></div>
        <div v-if="draft.gameFormat.format === 'round_robin'"><dt>{{ $t('competitionFields.pointsSystem') }}</dt><dd>{{ draft.gameFormat.pointsSystem || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.maxPlayers') }}</dt><dd>{{ draft.gameFormat.maxPlayers || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.handicap') }}</dt><dd>{{ draft.gameFormat.handicap === null ? '—' : draft.gameFormat.handicap ? $t('formOptions.yes') : $t('formOptions.no') }}</dd></div>
        <div v-if="quickCreate"><dt>{{ $t('competitionFields.approvalRequired') }}</dt><dd>{{ draft.basic.approvalRequired ? $t('formOptions.yes') : $t('formOptions.no') }}</dd></div>
        <div><dt>{{ $t('competitionFields.entryFee') }}</dt><dd>{{ draft.gameFormat.entryFee ? `£${draft.gameFormat.entryFee}` : '—' }}</dd></div>
        <div><dt>{{ $t('paymentUi.acceptedMethods') }}</dt><dd>{{ (draft.gameFormat.acceptedPaymentMethods || []).map((method) => t(`paymentUi.methods.${method}`)).join(', ') || $t('paymentUi.none') }}</dd></div>
        <div><dt>{{ $t('createTournament.game.prize') }}</dt><dd>{{ draft.gameFormat.prizePool ? `£${draft.gameFormat.prizePool}` : '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.prizeNotes') }}</dt><dd :title="draft.additional.prizeNotes">{{ previewText(draft.additional.prizeNotes) }}</dd></div>
        <div><dt>{{ $t('competitionFields.breakFormat') }}</dt><dd>{{ breakFormatLabelKey(draft.gameFormat.breakFormat) ? $t(`formOptions.${breakFormatLabelKey(draft.gameFormat.breakFormat)}`) : '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.division') }}</dt><dd>{{ draft.gameFormat.division || '—' }}</dd></div>
      </dl>
    </article>

    <article v-if="!quickCreate" class="ct-review-card">
      <header>
        <div><svg class="ct-icon"><use href="#i-calendar" /></svg><span><h3>{{ $t('createTournament.steps.date') }}</h3><p>{{ $t('createTournament.steps.dateSub') }}</p></span></div>
        <button type="button" @click="$emit('edit', 3)">✎ {{ $t('common.actions.edit') }}</button>
      </header>
      <dl>
        <div><dt>{{ $t('competitionFields.startDate') }}</dt><dd>{{ draft.dateVenue.startDate || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.endDate') }}</dt><dd>{{ draft.dateVenue.endDate || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.registrationStartDate') }}</dt><dd>{{ draft.dateVenue.registrationStartDate || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.registrationDeadline') }}</dt><dd>{{ draft.dateVenue.registrationDeadline || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.registrationType') }}</dt><dd>{{ draft.gameFormat.registrationType || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.approvalRequired') }}</dt><dd>{{ draft.basic.approvalRequired ? $t('formOptions.yes') : $t('formOptions.no') }}</dd></div>
        <div class="ct-review-card__wide"><dt>{{ $t('competitionFields.playerRequirements') }}</dt><dd :title="draft.additional.playerRequirements">{{ previewText(draft.additional.playerRequirements) }}</dd></div>
        <div><dt>{{ $t('competitionFields.timeZone') }}</dt><dd>{{ draft.dateVenue.timezone || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.estimatedMatchValue', 'Estimated Match Duration') }}</dt><dd>{{ draft.dateVenue.estimatedMatchValue || '—' }}<template v-if="draft.dateVenue.estimatedMatchValue && draft.dateVenue.estimatedMatchType"> {{ $t(draft.dateVenue.estimatedMatchType === 'minute' ? 'competitionFields.minute' : 'competitionFields.hour', draft.dateVenue.estimatedMatchType === 'minute' ? 'Minute' : 'Hour') }}</template></dd></div>
        <div><dt>{{ $t('competitionFields.checkInTime') }}</dt><dd>{{ draft.dateVenue.checkInTime || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.firstMatchTime') }}</dt><dd>{{ draft.dateVenue.firstMatchTime || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.checkoutTime') }}</dt><dd>{{ draft.dateVenue.checkoutTime || '—' }}</dd></div>
        <div><dt>{{ $t('competitionFields.lastMatchTime') }}</dt><dd>{{ draft.dateVenue.lastMatchTime || '—' }}</dd></div>
      </dl>
    </article>

    <article class="ct-review-card">
      <header>
        <div><svg class="ct-icon"><use href="#i-pin" /></svg><span><h3>{{ $t('createTournament.steps.venue') }}</h3><p>{{ $t(stepSubtitle('venue')) }}</p></span></div>
        <button type="button" @click="$emit('edit', quickCreate ? 3 : 4)">✎ {{ $t('common.actions.edit') }}</button>
      </header>
      <dl>
        <div><dt>{{ $t('createTournament.date.venueListLabel') }}</dt><dd>{{ joinedValues(draft.dateVenue.venueNames?.length ? draft.dateVenue.venueNames : [draft.dateVenue.venueName]) || '—' }}</dd></div>
        <div><dt>{{ $t('common.labels.location') }}</dt><dd>{{ [draft.dateVenue.city, draft.dateVenue.country].filter(Boolean).join(', ') || '—' }}</dd></div>
        <div><dt>{{ $t('createTournament.date.address') }}</dt><dd>{{ draft.dateVenue.address || '—' }}</dd></div>
        <div><dt>{{ $t('createTournament.date.tables') }}</dt><dd>{{ draft.dateVenue.tables || '—' }}</dd></div>
      </dl>
    </article>

    <article v-if="!quickCreate || quickAdditionalDetails" class="ct-review-card">
      <header>
        <div><svg class="ct-icon"><use href="#i-check" /></svg><span><h3>{{ $t('createTournament.steps.additional') }}</h3><p>{{ $t(stepSubtitle('additional')) }}</p></span></div>
        <button type="button" @click="$emit('edit', quickCreate ? 4 : 5)">✎ {{ $t('common.actions.edit') }}</button>
      </header>
      <dl>
        <div v-if="!isQuickCreateFieldExcluded('additional', 'rules', creationMode)" class="ct-review-card__wide"><dt>{{ $t('competitionFields.rules') }}</dt><dd :title="draft.additional.rules">{{ previewText(draft.additional.rules) }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ $t('competitionFields.dressType') }}</dt><dd>{{ draft.additional.dressType || '—' }}</dd></div>
        <div v-if="!quickCreate" class="ct-review-card__wide"><dt>{{ $t('competitionFields.refundPolicy') }}</dt><dd :title="draft.additional.refundPolicy">{{ previewText(draft.additional.refundPolicy) }}</dd></div>
        <div v-if="!isQuickCreateFieldExcluded('additional', 'welcomeMessage', creationMode)" class="ct-review-card__wide"><dt>{{ $t('competitionFields.welcomeMessage') }}</dt><dd :title="draft.additional.welcomeMessage">{{ previewText(draft.additional.welcomeMessage) }}</dd></div>
        <div v-if="!quickCreate || draft.additional.organizerNotes" class="ct-review-card__wide"><dt>{{ $t('createTournament.additional.organizerNotes') }}</dt><dd :title="draft.additional.organizerNotes">{{ previewText(draft.additional.organizerNotes) }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ $t('competitionFields.contactEmail') }}</dt><dd>{{ draft.additional.contactEmail || '—' }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ $t('competitionFields.whatsapp') }}</dt><dd>{{ draft.additional.whatsapp || '—' }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ $t('competitionFields.supportContact') }}</dt><dd>{{ draft.additional.supportContact || '—' }}</dd></div>
        <div v-if="!quickCreate"><dt>{{ $t('competitionFields.streamUrl') }}</dt><dd :title="draft.additional.streamUrl">{{ previewText(draft.additional.streamUrl) }}</dd></div>
        <div v-if="!quickCreate || joinedValues(Object.values(draft.additional.socialLinks || {}), ' · ')" class="ct-review-card__wide"><dt>{{ $t('competitionFields.socialLinks') }}</dt><dd :title="joinedValues(Object.values(draft.additional.socialLinks || {}), ' · ')">{{ previewText(joinedValues(Object.values(draft.additional.socialLinks || {}), ' · ')) }}</dd></div>
        <div v-if="!quickCreate" class="ct-review-card__wide"><dt>{{ $t('competitionFields.documents') }}</dt><dd :title="joinedValues(draft.additional.documents.map((item) => item.name))">{{ previewText(joinedValues(draft.additional.documents.map((item) => item.name))) }}</dd></div>
      </dl>
    </article>

    <label class="ct-confirm">
      <input type="checkbox" :checked="draft.confirmed" @change="$emit('confirm', $event.target.checked)">
      <span aria-hidden="true">✓</span>
      <p>{{ $t('createTournament.review.confirm') }}<small>{{ $t('createTournament.review.confirmHelp') }}</small></p>
    </label>
  </section>
</template>
