<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { competitionDurationMinutes, isValidIanaTimeZone, isValidLocalDate, serializeCompetitionLocalDateTime } from '../../utils/competitionSchedule.js';

const props = defineProps({
  match: { type: Object, required: true },
  venues: { type: Array, default: () => [] },
  competition: { type: Object, default: () => ({}) },
  saving: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  contextError: { type: String, default: '' },
  error: { type: String, default: '' },
  fieldErrors: { type: Object, default: () => ({}) },
  timezoneSettingsTo: { type: Object, default: null },
});
const emit = defineEmits(['close', 'submit', 'clear-error', 'retry-context', 'configure-timezone']);
const { t, locale } = useI18n();
const venueId = ref('');
const tableNumber = ref('');
const date = ref('');
const time = ref('');
const formError = ref('');
const durationInput = ref('');
const timeZone = computed(() => String(props.competition.timezone || '').trim());
const timezoneValid = computed(() => isValidIanaTimeZone(timeZone.value));
const selectedVenue = computed(() => props.venues.find((venue) => String(venue.id) === String(venueId.value)) || null);
const tableOptions = computed(() => Array.from({ length: Math.max(0, Math.floor(Number(selectedVenue.value?.table_count ?? selectedVenue.value?.tableCount ?? selectedVenue.value?.tables ?? 0))) }, (_, index) => index + 1));
const configuredDurationMinutes = computed(() => competitionDurationMinutes(props.competition));
const durationRequired = computed(() => configuredDurationMinutes.value === null);
const durationMinutes = computed(() => durationRequired.value ? Number(durationInput.value) : configuredDurationMinutes.value);
const validDuration = computed(() => Number.isInteger(durationMinutes.value) && durationMinutes.value >= 1 && durationMinutes.value <= 720);
const finishPreview = computed(() => {
  if (!date.value || !time.value || !validDuration.value) return '';
  const [hours, minutes] = time.value.split(':').map(Number);
  const total = hours * 60 + minutes + durationMinutes.value;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}${total >= 1440 ? ' (+1)' : ''}`;
});
const playerLabel = (player) => player?.name || player?.full_name || t('organizer.pages.tournament.opponentTbd');
const roundLabel = computed(() => props.match.roundKey ? t(`organizer.pages.tournament.${props.match.roundKey}`) : props.match.round || '');

function zonedDateTime(value) {
  if (!value || !timezoneValid.value) return { date: '', time: '' };
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { date: '', time: '' };
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone.value, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(parsed).reduce((result, part) => ({ ...result, [part.type]: part.value }), {});
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
function setFromMatch(match) {
  const scheduledAt = match.scheduledAt || match.scheduled_at;
  venueId.value = match.venueId == null ? '' : String(match.venueId);
  tableNumber.value = match.table == null ? '' : String(match.table);
  ({ date: date.value, time: time.value } = zonedDateTime(scheduledAt));
  durationInput.value = '';
  formError.value = '';
}
watch(() => [props.match, props.competition?.timezone], () => setFromMatch(props.match), { immediate: true });
watch(venueId, () => {
  if (tableNumber.value && !tableOptions.value.includes(Number(tableNumber.value))) tableNumber.value = '';
});
watch([venueId, tableNumber, date, time, durationInput], () => {
  formError.value = '';
  emit('clear-error');
});

function validate() {
  formError.value = '';
  if (!timezoneValid.value) formError.value = t('organizer.leagueLifecycle.timezoneInvalid');
  else if (!selectedVenue.value) formError.value = t('organizer.matchSchedule.validationVenue');
  else if (!tableNumber.value || !tableOptions.value.includes(Number(tableNumber.value))) formError.value = t('organizer.matchSchedule.validationTable');
  else if (!isValidLocalDate(date.value)) formError.value = t('organizer.matchSchedule.validationDate');
  else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time.value)) formError.value = t('organizer.matchSchedule.validationTime');
  else if (!validDuration.value) formError.value = t('organizer.leagueLifecycle.durationRequired');
  if (formError.value) return false;

  const nowParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone.value, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).reduce((result, part) => ({ ...result, [part.type]: part.value }), {});
  const nowLocal = `${nowParts.year}-${nowParts.month}-${nowParts.day}T${nowParts.hour}:${nowParts.minute}`;
  if (`${date.value}T${time.value}` < nowLocal) formError.value = t('organizer.matchSchedule.validationPast');
  return !formError.value;
}
function submit() {
  if (props.saving || !validate()) return;
  emit('submit', {
    venue_id: /^\d+$/.test(venueId.value) ? Number(venueId.value) : venueId.value,
    table_number: Number(tableNumber.value),
    scheduled_at: serializeCompetitionLocalDateTime(date.value, time.value, timeZone.value),
    ...(durationRequired.value ? { duration_minutes: durationMinutes.value } : {}),
  });
}
</script>

<template>
  <Teleport to="body">
  <div class="match-schedule-backdrop" @click.self="!saving && emit('close')">
    <section class="match-schedule-dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-title" :dir="locale === 'ar' ? 'rtl' : 'ltr'">
      <header class="match-schedule-header">
        <span class="match-schedule-icon"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg></span>
        <div><h2 id="schedule-title">{{ t('organizer.matchSchedule.title') }}</h2><p>{{ t('organizer.matchSchedule.description') }}</p></div>
        <button class="match-schedule-close" type="button" :aria-label="t('common.actions.close')" :disabled="saving" @click="emit('close')">×</button>
      </header>
      <div class="match-schedule-summary">
        <span class="match-schedule-competition"><bdi dir="auto">{{ competition.name || competition.title || competition.competition?.name || '' }}</bdi></span>
        <span class="match-schedule-number">{{ t('organizer.pages.tournament.match') }} <bdi dir="ltr">{{ match.matchNumber }}</bdi></span>
        <span>{{ roundLabel }}</span>
        <strong><bdi dir="auto">{{ playerLabel(match.player1 || match.players?.[0]) }}</bdi><i>vs</i><bdi dir="auto">{{ playerLabel(match.player2 || match.players?.[1]) }}</bdi></strong>
        <small>{{ match.scheduledAt ? t('organizer.matchSchedule.currentlyScheduled') : t('organizer.status.notScheduled') }}</small>
      </div>

      <p v-if="loading" class="match-schedule-empty" role="status">{{ t('common.status.loading') }}</p>
      <div v-else-if="contextError" class="match-schedule-empty" role="alert"><p>{{ contextError }}</p><button type="button" class="org-button org-button--outline" @click="emit('retry-context')">{{ t('common.actions.retry') }}</button></div>
      <div v-else-if="!timezoneValid" class="match-schedule-empty" role="alert"><p>{{ t('organizer.leagueLifecycle.timezoneInvalid') }}</p><RouterLink v-if="timezoneSettingsTo" class="org-button org-button--outline" :to="timezoneSettingsTo">{{ t('organizer.leagueLifecycle.configureTimezone') }}</RouterLink><button v-else type="button" class="org-button org-button--outline" @click="emit('configure-timezone')">{{ t('organizer.leagueLifecycle.configureTimezone') }}</button></div>
      <p v-else-if="!venues.length" class="match-schedule-empty" role="status">{{ t('organizer.matchSchedule.noVenues') }}</p>
      <form v-else class="match-schedule-form" @submit.prevent="submit">
        <div class="match-schedule-fields">
          <label><span>{{ t('organizer.common.venue') }}</span><select v-model="venueId" required><option value="" disabled>{{ t('organizer.matchSchedule.selectVenue') }}</option><option v-for="venue in venues" :key="venue.id" :value="String(venue.id)">{{ venue.name }}<template v-if="venue.city"> · {{ venue.city }}</template></option></select><small v-if="fieldErrors.venue_id" class="match-schedule-field-error">{{ fieldErrors.venue_id }}</small></label>
          <label><span>{{ t('organizer.common.table') }}</span><select v-model="tableNumber" :disabled="!selectedVenue || !tableOptions.length" required><option value="" disabled>{{ t('organizer.matchSchedule.selectTable') }}</option><option v-for="table in tableOptions" :key="table" :value="String(table)">{{ t('organizer.matchSchedule.tableNumber', { number: table }) }}</option></select><small v-if="fieldErrors.table_number" class="match-schedule-field-error">{{ fieldErrors.table_number }}</small></label>
          <label><span>{{ t('organizer.matchSchedule.date') }}</span><input v-model="date" type="date" required><small v-if="fieldErrors.scheduled_at" class="match-schedule-field-error">{{ fieldErrors.scheduled_at }}</small></label>
          <label><span>{{ t('organizer.matchSchedule.time') }}</span><input v-model="time" type="time" required><small v-if="fieldErrors.scheduled_at" class="match-schedule-field-error">{{ fieldErrors.scheduled_at }}</small></label>
          <label v-if="durationRequired"><span>{{ t('organizer.leagueLifecycle.matchDuration') }}</span><input v-model="durationInput" type="number" min="1" max="720" step="1" inputmode="numeric" required><small v-if="fieldErrors.duration_minutes" class="match-schedule-field-error">{{ fieldErrors.duration_minutes }}</small></label>
          <p v-else class="match-schedule-duration-note">{{ t('organizer.leagueLifecycle.duration') }}: <bdi dir="ltr">{{ configuredDurationMinutes }}</bdi> {{ t('organizer.leagueLifecycle.minutes') }}</p>
        </div>
        <div v-if="selectedVenue && date && time" class="match-schedule-preview">
          <svg class="org-icon" aria-hidden="true"><use href="#org-clock" /></svg>
          <span><bdi dir="auto">{{ selectedVenue.name }}</bdi> · {{ t('organizer.matchSchedule.tableNumber', { number: tableNumber || '—' }) }}</span>
          <span><bdi dir="ltr">{{ date }} · {{ time }}</bdi><template v-if="finishPreview"> — {{ t('organizer.matchSchedule.estimatedFinish') }} <bdi dir="ltr">{{ finishPreview }}</bdi></template></span>
        </div>
        <p class="match-schedule-timezone">{{ t('organizer.matchSchedule.timezone', { timezone: timeZone }) }}</p>
        <p v-if="formError" class="match-schedule-error" role="alert">{{ formError }}</p>
        <p v-if="error" class="match-schedule-error" role="alert">{{ error }}</p>
        <footer><button type="button" class="org-button org-button--quiet" :disabled="saving" @click="emit('close')">{{ t('organizer.common.cancel') }}</button><button type="submit" class="org-button org-button--gold" :disabled="saving"><span v-if="saving" class="match-schedule-spinner" aria-hidden="true"></span>{{ saving ? t('organizer.matchSchedule.saving') : t('organizer.matchSchedule.save') }}</button></footer>
      </form>
      <footer v-if="loading || contextError || !timezoneValid || !venues.length" class="match-schedule-footer"><button type="button" class="org-button org-button--quiet" :disabled="saving" @click="emit('close')">{{ t('organizer.common.close') }}</button></footer>
    </section>
  </div>
  </Teleport>
</template>

<style scoped>
.match-schedule-backdrop{position:fixed;inset:0;z-index:1200;display:grid;place-items:center;padding:20px;background:rgba(30,18,16,.52);backdrop-filter:blur(5px)}
.match-schedule-dialog{width:min(540px,100%);max-height:min(90dvh,760px);overflow:auto;background:var(--bg-base,#fffaf3);color:var(--text-primary,#30231f);border:1px solid var(--border-subtle,#ead9c6);border-radius:18px;box-shadow:0 24px 80px rgba(35,20,15,.28);padding:24px}
.match-schedule-header{display:flex;align-items:flex-start;gap:13px}.match-schedule-icon{width:42px;height:42px;flex:none;display:grid;place-items:center;border-radius:12px;background:var(--accent-subtle);color:var(--accent-text)}.match-schedule-icon .org-icon{width:20px;height:20px}.match-schedule-header h2{margin:0;font-size:21px;line-height:1.2}.match-schedule-header p{margin:5px 0 0;color:var(--text-secondary,#786b63);font-size:13px}.match-schedule-close{margin-inline-start:auto;width:34px;height:34px;border:1px solid var(--border-subtle,#ead9c6);border-radius:9px;background:transparent;color:inherit;font-size:23px;line-height:1;cursor:pointer}
.match-schedule-summary{margin:20px 0 18px;padding:12px 14px;border-radius:11px;background:var(--surface-1,#f8f0e5);display:grid;grid-template-columns:1fr auto;gap:5px 12px;font-size:12px;color:var(--text-secondary,#786b63)}.match-schedule-summary strong{grid-column:1/-1;display:flex;align-items:center;gap:8px;color:var(--text-primary,#30231f);font-size:14px}.match-schedule-summary i{font-size:11px;font-style:normal;color:var(--text-tertiary,#998a7e)}.match-schedule-summary small{text-align:end}.match-schedule-number{font-weight:700;color:var(--text-primary,#30231f)}
.match-schedule-fields{display:grid;grid-template-columns:1fr 1fr;gap:14px}.match-schedule-fields label{display:grid;gap:6px;min-width:0}.match-schedule-fields label>span{font-size:12px;font-weight:700}.match-schedule-fields select,.match-schedule-fields input{width:100%;height:42px;padding:0 11px;border:1px solid var(--border-subtle,#e4d3c0);border-radius:8px;background:var(--surface-1,#fff);color:var(--text-primary,#30231f);font:inherit;font-size:13px}.match-schedule-fields :is(select,input):focus{outline:2px solid var(--focus-ring);border-color:var(--accent-border)}.match-schedule-fields :is(select,input):disabled{opacity:.55}
.match-schedule-duration-note{align-self:end;margin:0;padding:11px 12px;border:1px solid var(--border-subtle,#ddcbb5);border-radius:8px;background:var(--surface-2,#f8f0e5);color:var(--text-secondary,#786b63);font-size:12px;line-height:1.4}.match-schedule-preview{margin-top:15px;padding:11px 12px;display:grid;grid-template-columns:18px 1fr;gap:4px 9px;border-radius:9px;background:var(--surface-1,#f8f0e5);font-size:12px;color:var(--text-secondary,#786b63)}.match-schedule-preview .org-icon{grid-row:span 2;width:17px;color:var(--accent-text)}.match-schedule-timezone{margin:9px 0 0;color:var(--text-tertiary,#998a7e);font-size:11px}.match-schedule-error{margin:12px 0 0;padding:9px 11px;border:1px solid #e8b1a9;border-radius:8px;background:rgba(192,65,56,.08);color:#9e352e;font-size:12px}.match-schedule-duration-note bdi{color:var(--text-primary);font-weight:750}.match-schedule-field-error{color:#9e352e;font-size:11px;line-height:1.3}.match-schedule-empty{padding:18px 14px;border:1px dashed var(--border-subtle,#ddcbb5);border-radius:10px;background:var(--surface-1,#f8f0e5);font-size:13px;line-height:1.5}.match-schedule-form footer,.match-schedule-footer{display:flex;justify-content:flex-end;gap:9px;margin-top:20px}.match-schedule-spinner{display:inline-block;width:13px;height:13px;margin-inline-end:7px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;vertical-align:-2px;animation:match-spin .7s linear infinite}@keyframes match-spin{to{transform:rotate(360deg)}}
@media(max-width:560px){.match-schedule-backdrop{padding:12px 12px calc(76px + env(safe-area-inset-bottom));align-items:end}.match-schedule-dialog{padding:19px 16px;border-radius:17px 17px 12px 12px;max-height:calc(100dvh - 106px - env(safe-area-inset-bottom))}.match-schedule-header h2{font-size:19px}.match-schedule-fields{grid-template-columns:1fr}.match-schedule-summary{margin:16px 0}.match-schedule-form footer{position:sticky;bottom:-19px;padding:12px 0 0;background:var(--bg-base,#fffaf3)}}
</style>
