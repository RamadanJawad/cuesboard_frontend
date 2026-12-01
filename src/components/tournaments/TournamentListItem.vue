<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import CroppedImage from '../common/CroppedImage.vue';
import CompetitionProcessStatus from '../common/CompetitionProcessStatus.vue';
import CompetitionShareLink from '../common/CompetitionShareLink.vue';

const props = defineProps({
  tournament: { type: Object, required: true },
  featured: { type: Boolean, default: false },
  startDate: { type: String, required: true },
});

const { t, locale } = useI18n();
const emit = defineEmits(['copied']);
const organizerLogoFailed = ref(false);

watch(() => props.tournament.organizer?.logo, () => { organizerLogoFailed.value = false; });

const description = computed(() => {
  const value = props.tournament.description;
  return Array.isArray(value) ? value.join(' ') : value || '';
});
const title = computed(() => props.tournament.title || t('tournamentUi.untitled'));
const organizerLogo = computed(() => props.tournament.organizer?.logo && !organizerLogoFailed.value ? props.tournament.organizer.logo : '');
const dateRange = computed(() => {
  const { startAt, endAt } = props.tournament;
  if (!startAt) return props.startDate;
  if (!endAt) return formatDate(startAt);
  return `${formatDate(startAt)} – ${formatDate(endAt)}`;
});
const deadline = computed(() => {
  const value = props.tournament.registrationDeadline;
  if (!value) return null;

  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  const now = new Date();
  const daysLeft = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 86400000);
  const message = daysLeft < 0
    ? t('leagues.deadlinePassed')
    : daysLeft === 0
      ? t('leagues.deadlineToday')
      : daysLeft === 1
        ? t('leagues.deadlineOneDayLeft')
        : t('leagues.deadlineDaysLeft', { count: daysLeft });

  return { value, formatted: formatDate(value), message, isClosingSoon: daysLeft >= 0 && daysLeft <= 3, isClosed: daysLeft < 0 };
});

function formatDate(value) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function formatAmount(value) {
  if (typeof value === 'string') return value;
  return Number(value) ? Number(value).toFixed(2) : '0.00';
}
</script>

<template>
  <article :class="['td-tournament-card', { 'is-featured': featured }]">
    <RouterLink class="td-tournament-card__link" :to="{ name: 'tournament-detail', params: { id: tournament.id } }" :aria-label="title" />
    <figure class="td-tournament-card__cover">
      <CroppedImage :src="tournament.cover" :crop="tournament.coverCrop" width="1600" height="900" alt="" loading="lazy" />
      <CompetitionProcessStatus class="td-tournament-card__process-status" :status="tournament.processStatus" />
      <span v-if="featured" class="td-tournament-card__featured">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.8 5.7 6.3.9-4.55 4.44 1.07 6.27L12 17.15 6.38 20.1l1.07-6.27L2.9 9.4l6.3-.9L12 2.8Z" /></svg>
        {{ $t('tournaments.featured') }}
      </span>
      <CompetitionShareLink
        competition-type="tournament"
        :id="tournament.id"
        :title="tournament.title"
        icon-only
        @copied="emit('copied')"
      />
    </figure>

    <div class="td-tournament-card__body">
      <h2 class="td-tournament-card__title">
        <span>{{ title }}</span>
        <svg class="td-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
      </h2>

      <div v-if="tournament.organizer?.name" class="td-tournament-card__organizer">
        <img v-if="organizerLogo" :src="organizerLogo" alt="" loading="lazy" @error="organizerLogoFailed = true">
        <i v-else aria-hidden="true">8</i>
        <span><small>{{ $t('tournaments.organizedBy') }}</small><bdi>{{ tournament.organizer.name }}</bdi></span>
      </div>

      <dl class="td-tournament-card__details">
        <div>
          <dt>{{ $t('common.labels.season') }}</dt>
          <dd><svg class="td-icon" aria-hidden="true"><use href="#i-calendar" /></svg><span>{{ dateRange }}</span></dd>
        </div>
        <div v-if="tournament.location || tournament.playedInCountry">
          <dt>{{ $t('common.labels.location') }}</dt>
          <dd><svg class="td-icon" aria-hidden="true"><use href="#i-pin" /></svg><span>{{ tournament.location || tournament.playedInCountry }}</span></dd>
        </div>
        <div v-if="tournament.joinedPlayers != null || tournament.maxPlayers != null">
          <dt>{{ $t('common.labels.players') }}</dt>
          <dd><svg class="td-icon" aria-hidden="true"><use href="#h-users" /></svg><span v-if="tournament.joinedPlayers != null">{{ $t('tournaments.joinedPlayers', { count: tournament.joinedPlayers }) }}<template v-if="tournament.maxPlayers != null"> / {{ tournament.maxPlayers }}</template></span><span v-else>{{ $t('tournaments.details.maxPlayers') }}: {{ tournament.maxPlayers }}</span></dd>
        </div>
      </dl>

      <div v-if="deadline" class="td-tournament-card__deadline" :class="{ 'is-closing-soon': deadline.isClosingSoon, 'is-closed': deadline.isClosed }" :aria-label="`${$t('leagues.registrationDeadline')}: ${deadline.formatted}. ${deadline.message}`">
        <span class="td-tournament-card__deadline-icon" aria-hidden="true"><svg class="td-icon"><use href="#i-calendar" /></svg></span>
        <span class="td-tournament-card__deadline-copy"><small>{{ $t('leagues.registrationDeadline') }}</small><time :datetime="deadline.value">{{ deadline.formatted }}</time></span>
        <span class="td-tournament-card__deadline-status">{{ deadline.message }}</span>
      </div>

      <div v-if="tournament.gameType || tournament.format || tournament.rounds || tournament.entryFee != null || tournament.prizePool != null || tournament.tags?.length" class="td-tournament-card__chips" :aria-label="$t('common.labels.format')">
        <span v-if="tournament.gameType">{{ tournament.gameType }}</span>
        <span v-if="tournament.format">{{ tournament.format }}</span>
        <span v-if="tournament.rounds">{{ $t(tournament.rounds === 1 ? 'createLeague.round' : 'createLeague.rounds', { count: tournament.rounds }) }}</span>
        <span v-if="tournament.raceTo">{{ $t('live.details.raceTo', { count: tournament.raceTo }) }}</span>
        <span v-if="tournament.entryFee != null"><bdi>{{ $t('createLeague.fields.entryFee') }} {{ formatAmount(tournament.entryFee) }}</bdi></span>
        <span v-if="tournament.prizePool != null"><bdi>{{ $t('createLeague.fields.prizePool') }} {{ formatAmount(tournament.prizePool) }}</bdi></span>
        <span v-for="tag in tournament.tags || []" :key="tag">{{ tag }}</span>
      </div>

      <p v-if="description" class="td-tournament-card__description" dir="auto">{{ description }}</p>
    </div>
  </article>
</template>
