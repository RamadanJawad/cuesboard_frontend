<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import CroppedImage from '../common/CroppedImage.vue';
import CompetitionShareLink from '../common/CompetitionShareLink.vue';
import CompetitionProcessStatus from '../common/CompetitionProcessStatus.vue';

const props = defineProps({
  league: { type: Object, required: true },
});

const emit = defineEmits(['select', 'copied']);
const { t, locale } = useI18n();
const organizerLogoFailed = ref(false);

watch(() => props.league.organizerLogo, () => { organizerLogoFailed.value = false; });

const seasonLabel = computed(() => {
  const { startDate, endDate, season, dateLabel } = props.league;
  if (dateLabel) return dateLabel;
  if (!startDate || !endDate) return season;

  return `${formatDate(startDate)} – ${formatDate(endDate)}`;
});

const description = computed(() => props.league.description || props.league.artTagline || '');
const organizerLogo = computed(() => props.league.organizerLogo && !organizerLogoFailed.value ? props.league.organizerLogo : '');
const deadline = computed(() => {
  const value = props.league.registrationDeadline;
  if (!value) return null;

  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  const daysLeft = Math.round((Date.UTC(year, month - 1, day) - (() => {
    const now = new Date();
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  })()) / 86400000);
  const message = daysLeft < 0
    ? t('leagues.deadlinePassed')
    : daysLeft === 0
      ? t('leagues.deadlineToday')
      : daysLeft === 1
        ? t('leagues.deadlineOneDayLeft')
        : t('leagues.deadlineDaysLeft', { count: daysLeft });

  return {
    value,
    formatted: formatDate(value),
    message,
    isClosingSoon: daysLeft >= 0 && daysLeft <= 3,
    isClosed: daysLeft < 0,
  };
});

function formatDate(value) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function formatAmount(value) {
  if (typeof value === 'string') return value;
  return `£${Number(value) || 0}`;
}

function select() {
  emit('select', props.league);
}
</script>

<template>
  <article class="lg-card">
    <div class="lg-card__cover">
      <CroppedImage :src="league.image" :crop="league.coverCrop" :position="league.imagePosition" :alt="league.title" loading="lazy" />
      <CompetitionProcessStatus v-if="league.processStatus && !league.isLivePreview" class="lg-card__status" :status="league.processStatus" />
      <CompetitionShareLink
        competition-type="league"
        :id="league.isLivePreview ? 'league_preview' : league.id"
        :title="league.title"
        icon-only
        @copied="emit('copied')"
      />
    </div>

    <div class="lg-card__body">
      <h2 class="lg-card__title">
        <button type="button" :aria-label="`${t('common.actions.viewLeague')}: ${league.title}`" @click="select">
          <span>{{ league.title }}</span>
          <svg class="lg-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
        </button>
      </h2>

      <div class="lg-card__organizer">
        <img v-if="organizerLogo" class="lg-card__organizer-logo" :src="organizerLogo" :alt="''" loading="lazy" @error="organizerLogoFailed = true">
        <i v-else class="lg-card__organizer-mark" aria-hidden="true">8</i>
        <span>
          <small>{{ t('createLeague.organizedBy') }}</small>
          <b>{{ league.organizer }}</b>
        </span>
      </div>

      <dl class="lg-card__details">
        <div>
          <dt>{{ t('common.labels.season') }}</dt>
          <dd><svg class="lg-icon" aria-hidden="true"><use href="#i-calendar" /></svg><span>{{ seasonLabel }}</span></dd>
        </div>
        <div>
          <dt>{{ t('createLeagueUi.location') }}</dt>
          <dd><svg class="lg-icon" aria-hidden="true"><use href="#i-pin" /></svg><span>{{ league.location || league.region }}</span></dd>
        </div>
        <div>
          <dt>{{ t('common.labels.players') }}</dt>
          <dd><svg class="lg-icon" aria-hidden="true"><use href="#h-users" /></svg><span>{{ league.players == null ? '—' : $n(league.players) }}</span></dd>
        </div>
      </dl>

      <div v-if="deadline" class="lg-card__deadline" :class="{ 'is-closing-soon': deadline.isClosingSoon, 'is-closed': deadline.isClosed }" :aria-label="`${t('leagues.registrationDeadline')}: ${deadline.formatted}. ${deadline.message}`">
        <span class="lg-card__deadline-icon" aria-hidden="true"><svg class="lg-icon"><use href="#i-calendar" /></svg></span>
        <span class="lg-card__deadline-copy">
          <small>{{ t('leagues.registrationDeadline') }}</small>
          <time :datetime="deadline.value">{{ deadline.formatted }}</time>
        </span>
        <span class="lg-card__deadline-status">{{ deadline.message }}</span>
      </div>

      <div class="lg-card__chips" :aria-label="t('common.labels.format')">
        <span v-if="league.gameType">{{ league.gameType }}</span>
        <span v-if="league.discipline">{{ league.discipline }}</span>
        <span v-if="league.format">{{ league.formatKey ? t(league.formatKey) : league.format }}</span>
        <span v-if="league.rounds">{{ t(league.rounds === 1 ? 'createLeague.round' : 'createLeague.rounds', { count: league.rounds }) }}</span>
        <span v-if="league.entryFee != null">{{ t('createLeague.fields.entryFee') }} <b dir="ltr">{{ formatAmount(league.entryFee) }}</b></span>
        <span v-if="league.prizePool != null">{{ t('createLeague.fields.prizePool') }} <b dir="ltr">{{ formatAmount(league.prizePool) }}</b></span>
        <span v-for="tag in league.tags || []" :key="tag">{{ tag }}</span>
      </div>

      <p v-if="description" class="lg-card__description">{{ description }}</p>
    </div>
  </article>
</template>
