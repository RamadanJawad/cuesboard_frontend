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
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
}

function openTournament(id) {
  if (id != null) router.push({ name: 'tournament-detail', params: { id } });
}
</script>

<template>
  <section class="ch-upcoming" aria-labelledby="upcoming-heading">
    <div class="ch-section-header ch-section-header--compact">
      <div class="ch-section-header__left">
        <svg class="ch-icon ch-icon--gold" aria-hidden="true"><use href="#i-calendar" /></svg>
        <h2 id="upcoming-heading" class="ch-section-title">{{ $t('home.sections.upcomingTournaments') }}</h2>
        <span class="ch-section-sub">{{ $t('home.sections.upcomingSubtitle') }}</span>
      </div>
      <router-link to="/tournaments" class="ch-text-link">
        {{ $t('common.actions.viewAll') }}
        <svg class="ch-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
      </router-link>
    </div>

    <ul v-if="props.tournaments.length" class="ch-upcoming__list" role="list">
      <li v-for="tournament in props.tournaments" :key="tournament.id">
        <button
          type="button"
          class="ch-urow"
          :aria-label="`${$t('common.actions.view')} ${tournament.name}`"
          @click="openTournament(tournament.id)"
        >
          <div v-if="formatDate(tournament.startDate)" class="ch-urow__date">
            <span>{{ formatDate(tournament.startDate) }}</span>
          </div>
          <div class="ch-urow__info">
            <span
              v-if="tournament.countryCode"
              :class="`flag flag--${tournament.countryCode}`"
              :aria-label="tournament.countryCode.toUpperCase()"
            ></span>
            <span class="ch-urow__details">
              <strong class="ch-urow__name"><bdi dir="auto">{{ tournament.name }}</bdi></strong>
              <span v-if="tournament.city || tournament.country" class="ch-urow__city">
                <bdi dir="auto">{{ [tournament.city, tournament.country].filter(Boolean).join(', ') }}</bdi>
              </span>
              <span v-if="tournament.organizer?.name" class="ch-urow__organizer">
                <img v-if="tournament.organizer.logo" :src="tournament.organizer.logo" :alt="tournament.organizer.name" loading="lazy" />
                <bdi dir="auto">{{ tournament.organizer.name }}</bdi>
              </span>
            </span>
          </div>
          <span v-if="tournament.game" class="ch-urow__game"><bdi dir="auto">{{ tournament.game }}</bdi></span>
          <svg class="ch-icon ch-urow__chevron" aria-hidden="true"><use href="#ca-chevron" /></svg>
        </button>
      </li>
    </ul>
    <EmptyState v-else class="ch-home-empty-state" density="section" icon="org-info" :title="$t('home.empty.upcomingTournaments')" />
  </section>
</template>
