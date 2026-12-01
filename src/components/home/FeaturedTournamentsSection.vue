<script setup>
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import EmptyState from '../common/EmptyState.vue';

const props = defineProps({
  tournaments: {
    type: Array,
    default: () => [],
  },
});

const router = useRouter();
const { locale } = useI18n();

function formatDate(value) {
  if (!value) return '';
  const dateText = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateText) ? `${dateText}T00:00:00Z` : dateText);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}

function dates(tournament) {
  const start = formatDate(tournament.startDate);
  const end = formatDate(tournament.endDate);
  if (!start) return '';
  if (!end || tournament.endDate === tournament.startDate) return start;
  return `${start} – ${end}`;
}

function openTournament(id) {
  if (id != null) router.push({ name: 'tournament-detail', params: { id } });
}
</script>

<template>
  <section class="ch-featured" aria-labelledby="featured-heading">
    <div class="ch-section-header">
      <div class="ch-section-header__left">
        <svg class="ch-icon ch-icon--gold" aria-hidden="true"><use href="#i-trophy" /></svg>
        <h2 id="featured-heading" class="ch-section-title">{{ $t('home.sections.featuredTournaments') }}</h2>
        <span class="ch-section-sub">{{ $t('home.sections.featuredSubtitle') }}</span>
      </div>
      <router-link to="/tournaments" class="ch-text-link">
        {{ $t('home.sections.viewAllTournaments') }}
        <svg class="ch-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
      </router-link>
    </div>

    <div v-if="props.tournaments.length" :class="['ch-featured__grid', { 'ch-featured__grid--single': props.tournaments.length === 1 }]">
      <article
        v-for="tournament in props.tournaments"
        :key="tournament.id"
        :class="['ch-ftcard', { 'ch-ftcard--no-image': !tournament.image }]"
      >
        <img v-if="tournament.image" :src="tournament.image" :alt="tournament.name" class="ch-ftcard__img" />
        <div class="ch-ftcard__overlay" aria-hidden="true"></div>
        <div class="ch-ftcard__content">
          <h3 class="ch-ftcard__name"><bdi dir="auto">{{ tournament.name }}</bdi></h3>
          <p v-if="tournament.subtitle" class="ch-ftcard__subtitle"><bdi dir="auto">{{ tournament.subtitle }}</bdi></p>
          <p v-if="dates(tournament)" class="ch-ftcard__dates"><bdi dir="auto">{{ dates(tournament) }}</bdi></p>
          <p v-if="tournament.city || tournament.country" class="ch-ftcard__location">
            <svg class="ch-icon ch-ftcard__location-icon" aria-hidden="true"><use href="#i-pin" /></svg>
            <bdi dir="auto" class="ch-ftcard__location-text">{{ [tournament.city, tournament.country].filter(Boolean).join(', ') }}</bdi>
          </p>
          <div v-if="tournament.organizer?.name" class="ch-ftcard__organizer">
            <img v-if="tournament.organizer.logo" :src="tournament.organizer.logo" :alt="tournament.organizer.name" loading="lazy" />
            <bdi dir="auto">{{ tournament.organizer.name }}</bdi>
          </div>
        </div>
        <button
          class="ch-ftcard__cta"
          type="button"
          :aria-label="`${$t('common.actions.view')} ${tournament.name}`"
          @click="openTournament(tournament.id)"
        >
          <svg class="ch-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
        </button>
      </article>
    </div>
    <EmptyState v-else class="ch-home-empty-state" density="section" icon="org-info" :title="$t('home.empty.featuredTournaments')" />
  </section>
</template>
