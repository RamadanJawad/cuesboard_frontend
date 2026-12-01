<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { DEFAULT_REGION } from '../../constants/defaultRegion.js';
import { DISCIPLINE_LABEL_KEYS } from '../../constants/competitionForm';
import CroppedImage from '../common/CroppedImage.vue';

const props = defineProps({
  draft: { type: Object, required: true },
  coverPreview: { type: Object, default: null },
  organizerLogo: { type: String, default: '' },
  creationMode: { type: String, default: 'normal' },
});
const { t, locale } = useI18n();
const quickCreate = computed(() => props.creationMode === 'quick');
const coverFailed = ref(false);
const logoFailed = ref(false);
const primaryVenue = computed(() => props.draft.venues.find((venue) => venue.primary) || props.draft.venues[0]);
const coverSource = computed(() => props.coverPreview?.src || props.draft.basic.cover || '');
const coverCrop = computed(() => props.coverPreview?.crop || props.draft.basic.coverCrop);
const organizerName = computed(() => String(props.draft.basic.organizer || '').trim());
const seasonName = computed(() => String(props.draft.schedule.seasonName || '').trim());
const organizerInitials = computed(() => organizerName.value
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((word) => word[0].toLocaleUpperCase())
  .join(''));
const dateLabel = computed(() => {
  if (quickCreate.value) return '';
  const { startDate, endDate } = props.draft.schedule;
  const formatter = new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', year: 'numeric' });
  const formatDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return '';
    const date = new Date(`${value}T12:00:00`);
    return Number.isFinite(date.getTime()) ? formatter.format(date) : '';
  };
  return [formatDate(startDate), formatDate(endDate)].filter(Boolean).join(' – ');
});
const locationLabel = computed(() => [
  props.draft.basic.city || primaryVenue.value?.city,
  props.draft.basic.country || primaryVenue.value?.country?.name,
].filter(Boolean).join(', '));
const playerCount = computed(() => Number(props.draft.format.maxPlayers) > 0
  ? new Intl.NumberFormat(locale.value).format(Number(props.draft.format.maxPlayers))
  : '');
const tags = computed(() => {
  if (quickCreate.value) return [];
  const source = props.draft.basic.tags?.length ? props.draft.basic.tags : props.draft.additional?.tags;
  const values = Array.isArray(source) ? source : String(source || '').split(',');
  return values.map((tag) => String(tag).trim()).filter(Boolean);
});
const division = computed(() => String(props.draft.format.division || '').trim());
const formatChips = computed(() => {
  const values = [];
  const value = String(props.draft.format.discipline || '');
  const key = DISCIPLINE_LABEL_KEYS[value];
  const discipline = key ? t(`competitionDisciplines.${key}`) : value.replace(' (Eight Ball)', '');
  if (discipline) values.push(discipline);
  values.push(t('createLeague.roundRobin'));
  if (Number(props.draft.format.rounds) > 0 && Number(props.draft.format.maxPlayers) > 0) {
    const count = Number(props.draft.format.rounds);
    values.push(count === 1 ? t('createLeague.round', { count }) : t('createLeague.rounds', { count }));
  }
  if (props.draft.format.entryFee !== '' && props.draft.format.entryFee != null) {
    values.push(`${t('createLeague.fields.entryFee')} ${formatMoney(props.draft.format.entryFee)}`);
  }
  if (props.draft.format.prizePool !== '' && props.draft.format.prizePool != null) {
    values.push(`${t('createLeague.fields.prizePool')} ${formatMoney(props.draft.format.prizePool)}`);
  }
  return values;
});
function formatMoney(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '';
  try {
    return new Intl.NumberFormat(locale.value, { style: 'currency', currency: props.draft.format.currency || DEFAULT_REGION.currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount}`;
  }
}
watch(coverSource, () => { coverFailed.value = false; });
watch(() => props.organizerLogo, () => { logoFailed.value = false; });
</script>

<template>
  <aside class="ct-preview cl-preview">
    <header>
      <div><i class="ct-preview__live-dot"></i><b>{{ t('createLeague.livePreview') }}</b></div>
    </header>
    <p>{{ t('createLeague.previewHelp') }}</p>
    <article class="ct-preview__card">
      <figure v-if="coverSource && !coverFailed">
        <CroppedImage :src="coverSource" :crop="coverCrop" :alt="draft.basic.name" @error="coverFailed = true" />
      </figure>
      <figure v-else class="ct-preview__cover-empty cl-preview__cover-empty" aria-hidden="true">
        <svg class="ct-icon"><use href="#pe-camera" /></svg>
      </figure>
      <div class="ct-preview__body">
        <h2>
          <span>{{ draft.basic.name || t('createLeague.fields.leagueName') }}</span>
          <svg class="ct-icon"><use href="#i-arrow" /></svg>
        </h2>
        <div v-if="seasonName" class="cl-preview__season">
          <svg class="ct-icon" aria-hidden="true"><use href="#i-calendar" /></svg>
          <span><small>{{ t('common.labels.season') }}</small><b>{{ seasonName }}</b></span>
        </div>
        <div v-if="organizerName" class="cl-preview__organizer">
          <img v-if="organizerLogo && !logoFailed" :src="organizerLogo" :alt="''" @error="logoFailed = true">
          <i v-else class="cl-preview__org-initials" aria-hidden="true">{{ organizerInitials }}</i>
          <span>
            <small>{{ t('createLeague.organizedBy') }}</small>
            <b>{{ organizerName }}</b>
          </span>
        </div>
        <dl class="cl-preview__details">
          <div v-if="dateLabel" class="cl-preview__fact">
            <dt class="cl-preview__sr-only">{{ t('common.labels.season') }}</dt>
            <dd><svg class="ct-icon" aria-hidden="true"><use href="#i-calendar" /></svg><span>{{ dateLabel }}</span></dd>
          </div>
          <div v-if="locationLabel" class="cl-preview__fact">
            <dt class="cl-preview__sr-only">{{ t('createLeagueUi.location') }}</dt>
            <dd><svg class="ct-icon" aria-hidden="true"><use href="#i-pin" /></svg><span>{{ locationLabel }}</span></dd>
          </div>
          <div v-if="playerCount" class="cl-preview__fact">
            <dt class="cl-preview__sr-only">{{ t('common.labels.players') }}</dt>
            <dd><svg class="ct-icon" aria-hidden="true"><use href="#h-users" /></svg><span>{{ playerCount }} {{ t('common.labels.players') }}</span></dd>
          </div>
        </dl>
        <section v-if="formatChips.length || division || tags.length" class="cl-preview__format" :aria-label="t('common.labels.format')">
          <div class="ct-preview__chips">
            <span v-for="chip in formatChips" :key="chip">{{ chip }}</span>
            <span v-if="division" class="ct-preview__chip--tag cl-preview__tag">{{ division }}</span>
            <span v-for="(tag, index) in tags" :key="`${tag}-${index}`" class="ct-preview__chip--tag cl-preview__tag">{{ tag }}</span>
          </div>
        </section>
        <p v-if="draft.basic.description">{{ draft.basic.description }}</p>
      </div>
    </article>
  </aside>
</template>
