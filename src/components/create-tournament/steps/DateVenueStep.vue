<script setup>
import { useI18n } from 'vue-i18n';
import CompetitionApprovalField from '../../create-common/CompetitionApprovalField.vue';
import AcceptedPaymentMethodsField from '../../create-common/AcceptedPaymentMethodsField.vue';
import { getTimeZoneGroups } from '../../../constants/timeZones';

defineProps({ draft: { type: Object, required: true }, errors: { type: Object, default: () => ({}) } });
defineEmits(['update']);

const { locale } = useI18n();
const timeZoneGroups = getTimeZoneGroups();

function formatSummaryDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return '';
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day), 12);
  if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) return '';
  return new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function formatSummaryTime(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || '');
  if (!match) return '';
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return '';
  const date = new Date(2000, 0, 1, hours, minutes);
  return new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit', hour12: true }).format(date);
}
</script>

<template>
  <section class="ct-form-section">
    <header>
      <div>
        <h2>{{ $t('createTournament.date.title') }}</h2>
        <p>{{ $t('createTournament.steps.dateSub') }}</p>
      </div>
      <small>{{ $t('createTournament.stepOf', { step: 3, total: 6 }) }}</small>
    </header>

    <h3 class="ct-subheading">{{ $t('createTournament.date.registrationSettings') }}</h3>
    <div class="ct-fields ct-fields--12 ct-schedule-fields">
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.registrationType') }} <i>*</i></span><select :value="draft.gameFormat.registrationType" @change="$emit('update',{section:'gameFormat',key:'registrationType',value:$event.target.value})"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><option value="open">{{ $t('formOptions.open') }}</option><option value="invite_only">{{ $t('formOptions.inviteOnly') }}</option></select></label>
      <CompetitionApprovalField class="ct-col-6" :model-value="draft.basic.approvalRequired" :locked="Number(draft.gameFormat.entryFee) > 0" @update:model-value="$emit('update',{section:'basic',key:'approvalRequired',value:$event})" />
    </div>
    <div class="ct-fields ct-fields--12 ct-schedule-fields">
      <AcceptedPaymentMethodsField
        :model-value="draft.gameFormat.acceptedPaymentMethods || []"
        :paid="Number(draft.gameFormat.entryFee) > 0"
        :error="errors.accepted_payment_methods"
        @update:model-value="$emit('update',{section:'gameFormat',key:'acceptedPaymentMethods',value:$event})"
      />
    </div>

    <h3 class="ct-subheading">{{ $t('createTournament.date.registrationDates') }}</h3>
    <div class="ct-fields ct-fields--12 ct-schedule-fields">
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.registrationStartDate') }} <i>*</i></span><input type="date" :max="draft.dateVenue.registrationDeadline || draft.dateVenue.startDate" :value="draft.dateVenue.registrationStartDate" @input="$emit('update', { section: 'dateVenue', key: 'registrationStartDate', value: $event.target.value })"></label>
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.registrationDeadline') }} <i>*</i></span><input type="date" :min="draft.dateVenue.registrationStartDate || undefined" :max="draft.dateVenue.startDate || undefined" :value="draft.dateVenue.registrationDeadline" @input="$emit('update', { section: 'dateVenue', key: 'registrationDeadline', value: $event.target.value })"></label>
    </div>
    <div class="ct-fields ct-fields--12 ct-player-requirements">
      <label class="ct-field ct-field--textarea ct-col-12"><span>{{ $t('competitionFields.playerRequirements') }}</span><textarea maxlength="10000" :value="draft.additional.playerRequirements" @input="$emit('update',{section:'additional',key:'playerRequirements',value:$event.target.value})"></textarea><small>{{ draft.additional.playerRequirements.length }}/10000</small></label>
    </div>

    <h3 class="ct-subheading">{{ $t('createTournament.date.tournamentDates') }}</h3>
    <div class="ct-fields ct-fields--12 ct-schedule-fields">
      <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.startDate') }} <i>*</i></span><input type="date" :value="draft.dateVenue.startDate" @input="$emit('update', { section: 'dateVenue', key: 'startDate', value: $event.target.value })"></label>
      <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.endDate') }} <i>*</i></span><input type="date" :value="draft.dateVenue.endDate" @input="$emit('update', { section: 'dateVenue', key: 'endDate', value: $event.target.value })"></label>
      <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.timeZone') }} <i>*</i></span><select :value="draft.dateVenue.timezone" @change="$emit('update', { section: 'dateVenue', key: 'timezone', value: $event.target.value })"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><optgroup v-for="group in timeZoneGroups" :key="group.label" :label="group.label"><option v-for="timeZone in group.options" :key="timeZone.value" :value="timeZone.value">{{ timeZone.label }}</option></optgroup></select></label>
      <aside class="ct-info ct-col-12">ⓘ {{ $t('createTournament.date.timezoneHelp') }}</aside>
    </div>

    <h3 class="ct-subheading">{{ $t('createTournament.date.dailySchedule') }}</h3>
    <div class="ct-fields ct-fields--12 ct-schedule-fields">
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.estimatedMatchValue', 'Estimated Match Duration') }}</span><input type="number" min="1" :max="draft.dateVenue.estimatedMatchType === 'minute' ? 260 : 12" step="1" inputmode="numeric" :value="draft.dateVenue.estimatedMatchValue" @input="$emit('update', { section: 'dateVenue', key: 'estimatedMatchValue', value: $event.target.value })"><small>{{ $t('competitionFields.estimatedMatchHelp') }}</small></label>
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.estimatedMatchType', 'Duration Unit') }}</span><select :value="draft.dateVenue.estimatedMatchType" @change="$emit('update', { section: 'dateVenue', key: 'estimatedMatchType', value: $event.target.value })"><option value="">{{ $t('formOptions.selectOption') }}</option><option value="hour" :disabled="Number(draft.dateVenue.estimatedMatchValue) > 12">{{ $t('competitionFields.hour', 'Hour') }}</option><option value="minute">{{ $t('competitionFields.minute', 'Minute') }}</option></select></label>
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.checkInTime') }} <i>*</i></span><input type="time" :value="draft.dateVenue.checkInTime" @input="$emit('update', { section: 'dateVenue', key: 'checkInTime', value: $event.target.value })"></label>
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.firstMatchTime') }} <i>*</i></span><input type="time" :value="draft.dateVenue.firstMatchTime" @input="$emit('update', { section: 'dateVenue', key: 'firstMatchTime', value: $event.target.value })"></label>
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.lastMatchTime') }} <i>*</i></span><input type="time" :value="draft.dateVenue.lastMatchTime" @input="$emit('update', { section: 'dateVenue', key: 'lastMatchTime', value: $event.target.value })"></label>
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.checkoutTime') }} <i>*</i></span><input type="time" :value="draft.dateVenue.checkoutTime" @input="$emit('update', { section: 'dateVenue', key: 'checkoutTime', value: $event.target.value })"></label>
    </div>

    <article class="ct-schedule-summary">
      <header class="ct-schedule-summary__header">
        <div>
          <h3>{{ $t('createTournament.date.scheduleSummary') }}</h3>
          <small>{{ $t('createTournament.date.scheduleHelp') }}</small>
        </div>
      </header>
      <div class="ct-schedule-summary__primary">
        <svg class="ct-icon" aria-hidden="true"><use href="#i-calendar" /></svg>
        <div>
          <small>{{ $t('createTournament.date.tournamentDates') }}</small>
          <div class="ct-schedule-summary__date-range">
            <bdi>{{ formatSummaryDate(draft.dateVenue.startDate) || $t('createTournament.date.notSet') }}</bdi>
            <span class="ct-schedule-summary__range-arrow" aria-hidden="true">→</span>
            <bdi>{{ formatSummaryDate(draft.dateVenue.endDate) || $t('createTournament.date.notSet') }}</bdi>
          </div>
        </div>
      </div>
      <section class="ct-schedule-summary__daily">
        <div class="ct-schedule-summary__section-heading">
          <svg class="ct-icon" aria-hidden="true"><use href="#i-clock" /></svg>
          <b class="ct-schedule-summary__section-label">{{ $t('createTournament.date.dailySchedule') }}</b>
        </div>
        <dl class="ct-schedule-summary__times">
          <div>
            <dt>{{ $t('createTournament.date.checkIn') }}</dt>
            <dd v-if="formatSummaryTime(draft.dateVenue.checkInTime)"><bdi>{{ formatSummaryTime(draft.dateVenue.checkInTime) }}</bdi></dd>
            <dd v-else class="ct-schedule-summary__muted">{{ $t('createTournament.date.notSet') }}</dd>
          </div>
          <div>
            <dt>{{ $t('createTournament.date.firstMatch') }}</dt>
            <dd v-if="formatSummaryTime(draft.dateVenue.firstMatchTime)"><bdi>{{ formatSummaryTime(draft.dateVenue.firstMatchTime) }}</bdi></dd>
            <dd v-else class="ct-schedule-summary__muted">{{ $t('createTournament.date.notSet') }}</dd>
          </div>
          <div>
            <dt>{{ $t('createTournament.date.lastMatchTime') }}</dt>
            <dd v-if="formatSummaryTime(draft.dateVenue.lastMatchTime)"><bdi>{{ formatSummaryTime(draft.dateVenue.lastMatchTime) }}</bdi></dd>
            <dd v-else class="ct-schedule-summary__muted">{{ $t('createTournament.date.notSet') }}</dd>
          </div>
          <div>
            <dt>{{ $t('createTournament.date.checkoutTime') }}</dt>
            <dd v-if="formatSummaryTime(draft.dateVenue.checkoutTime)"><bdi>{{ formatSummaryTime(draft.dateVenue.checkoutTime) }}</bdi></dd>
            <dd v-else class="ct-schedule-summary__muted">{{ $t('createTournament.date.notSet') }}</dd>
          </div>
        </dl>
      </section>
      <div class="ct-schedule-summary__supporting">
        <div>
          <svg class="ct-icon" aria-hidden="true"><use href="#i-calendar" /></svg>
          <div>
            <small>{{ $t('createTournament.date.deadline') }}</small>
            <bdi>{{ formatSummaryDate(draft.dateVenue.registrationDeadline) || $t('createTournament.date.notSet') }}</bdi>
          </div>
        </div>
        <div>
          <svg class="ct-icon" aria-hidden="true"><use href="#i-globe" /></svg>
          <div>
            <small>{{ $t('createTournament.date.timeZone') }}</small>
            <bdi>{{ draft.dateVenue.timezone || $t('createTournament.date.notSet') }}</bdi>
          </div>
        </div>
      </div>
    </article>
  </section>
</template>
