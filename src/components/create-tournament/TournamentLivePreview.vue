<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { DISCIPLINE_LABEL_KEYS } from '../../constants/competitionForm';
import CroppedImage from '../common/CroppedImage.vue';
const props = defineProps({ draft: { type: Object, required: true }, coverPreview: { type: Object, default: null }, creationMode: { type: String, default: 'normal' } });
const { locale, t } = useI18n();
const dateLabel = computed(() => {
  if (props.creationMode === 'quick') return t('createTournament.date.notSet');
  const { startDate, endDate } = props.draft.dateVenue;
  if (!startDate || !endDate) return t('createTournament.date.notSet');
  const format = new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', year: 'numeric' });
  const dates = [startDate, endDate].map((value) => new Date(`${value}T12:00:00`));
  if (dates.some((date) => Number.isNaN(date.getTime()))) return t('createTournament.date.notSet');
  return `${format.format(dates[0])} - ${format.format(dates[1])}`;
});
const coverSource = computed(() => props.coverPreview?.src || props.draft.basic.cover);
const coverCrop = computed(() => props.coverPreview?.crop || props.draft.basic.coverCrop);
const formatLabel = computed(() => props.draft.gameFormat.format ? t(`formOptions.${({ single_elimination: 'singleElimination', double_elimination: 'doubleElimination', round_robin: 'roundRobin' })[props.draft.gameFormat.format]}`) : t('formOptions.selectOption'));
const tags = computed(() => props.creationMode === 'quick' ? [] : (props.draft.basic.tags || []).map((tag) => String(tag).trim()).filter(Boolean));
const disciplineLabel = computed(() => {
  const value = props.draft.gameFormat.discipline;
  const key = DISCIPLINE_LABEL_KEYS[value];
  return value ? (key ? t(`competitionDisciplines.${key}`) : value.replace(' (Eight Ball)', '')) : t('formOptions.selectOption');
});
const winConditionLabel = computed(() => {
  const game = props.draft.gameFormat;
  if (game.winConditionType === 'best_of') {
    return game.bestOf ? `${t('competitionFields.bestOf')} ${game.bestOf}` : t('formOptions.selectOption');
  }
  if (!game.raceTo) return t('formOptions.selectOption');
  return game.scoringProfile?.mode === 'point_based'
    ? `${t('competitionFields.targetPoints')} ${game.raceTo}`
    : t('live.details.raceTo', { count: game.raceTo });
});
</script>
<template>
  <aside class="ct-preview">
    <header><div><i class="ct-preview__live-dot"></i><b>{{ $t('createTournament.livePreview') }}</b></div></header>
    <p>{{ $t('createTournament.previewHelp') }}</p>
    <article class="ct-preview__card">
      <figure v-if="coverSource"><CroppedImage :src="coverSource" :crop="coverCrop" :alt="draft.basic.name"></CroppedImage></figure>
      <figure v-else class="ct-preview__cover-empty" aria-hidden="true"><svg class="ct-icon"><use href="#pe-camera" /></svg></figure>
      <div class="ct-preview__body">
        <div class="ct-preview__org ct-preview__org--body"><small>{{ $t('tournaments.organizedBy') }}</small><b>{{ draft.basic.organizer }}</b></div>
        <h2><span>{{ draft.basic.name || $t('createTournament.basic.name') }}</span><svg class="ct-icon"><use href="#i-arrow" /></svg></h2>
        <dl>
          <div v-if="creationMode !== 'quick'"><svg class="ct-icon"><use href="#i-calendar" /></svg><dd>{{ dateLabel }}</dd></div>
          <div><svg class="ct-icon"><use href="#h-users" /></svg><dd>{{ draft.gameFormat.maxPlayers || '—' }}</dd></div>
          <div><svg class="ct-icon"><use href="#i-pin" /></svg><dd>{{ [draft.basic.city, draft.basic.country].filter(Boolean).join(', ') || $t('createTournament.date.notSet') }}</dd></div>
        </dl>
        <div class="ct-preview__chips">
          <span>{{ disciplineLabel }}</span>
          <span>{{ formatLabel }}</span>
          <span>{{ winConditionLabel }}</span>
          <span>£{{ draft.gameFormat.entryFee || '—' }} {{ $t('tournaments.details.entryFee') }}</span>
          <span>£{{ draft.gameFormat.prizePool || '—' }} {{ $t('createTournament.game.prize') }}</span>
          <span v-for="(tag, index) in tags" :key="`${tag}-${index}`" class="ct-preview__chip--tag">{{ tag }}</span>
        </div>
        <p>{{ draft.basic.description }}</p>
      </div>
    </article>
  </aside>
</template>
