<script setup>
import { useI18n } from 'vue-i18n';
import EmptyState from '../common/EmptyState.vue';

const props = defineProps({
  players: {
    type: Array,
    default: () => [],
  },
  available: {
    type: Boolean,
    default: true,
  },
  selectionBasis: {
    type: String,
    default: '',
  },
  isPopularityMetric: {
    type: Boolean,
    default: true,
  },
});

const { t } = useI18n();

function initials(name) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('');
}

function countryFlag(player) {
  if (player.countryFlagEmoji) return player.countryFlagEmoji;
  const code = player.country?.toUpperCase();
  return /^[A-Z]{2}$/.test(code || '')
    ? String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) + 127397))
    : '';
}

function rankingLabel(player) {
  if (props.selectionBasis === 'international_rank' && player.internationalRank != null) {
    return t('home.playerRanks.internationalRank', { rank: player.internationalRank });
  }
  return player.ranking || '';
}

function cueRankingLabel(player) {
  if (props.selectionBasis === 'international_rank' && player.cueRank != null) {
    return t('home.playerRanks.cueRank', { rank: player.cueRank });
  }
  return '';
}

function billiardsRankingLabel(player) {
  if (props.selectionBasis === 'international_rank' && player.billiardsRanking != null) {
    return t('home.playerRanks.billiardsRank', { rank: player.billiardsRanking });
  }
  return '';
}
</script>

<template>
  <section class="ch-players" aria-labelledby="players-heading">
    <div class="ch-section-header">
      <div class="ch-section-header__left">
        <svg class="ch-icon ch-icon--gold" aria-hidden="true"><use href="#i-user" /></svg>
        <h2 id="players-heading" class="ch-section-title">{{ t('home.sections.popularPlayers') }}</h2>
        <span class="ch-section-sub">
          {{ !props.isPopularityMetric && props.selectionBasis === 'international_rank'
            ? t('home.sections.rankedByInternational')
            : t('home.sections.playerSubtitle') }}
        </span>
      </div>
      <router-link to="/players" class="ch-text-link">
        {{ t('home.sections.viewAllPlayers') }}
        <svg class="ch-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
      </router-link>
    </div>

    <div v-if="props.players.length" class="ch-players__grid">
      <article
        v-for="player in props.players"
        :key="player.id"
        class="ch-pcard"
      >
        <div class="ch-pcard__avatar" :aria-label="player.name">
          <img
            v-if="player.image"
            :src="player.image"
            :alt="player.name"
            class="ch-pcard__img"
          />
          <span v-else class="ch-pcard__initials">{{ initials(player.name) }}</span>
        </div>

        <div class="ch-pcard__info">
          <div class="ch-pcard__meta">
            <span v-if="countryFlag(player)" class="ch-pcard__flag" role="img" :aria-label="player.countryName || player.country">{{ countryFlag(player) }}</span>
            <router-link v-if="player.profileRoute" :to="player.profileRoute" class="ch-pcard__name ch-pcard__name-link">
              {{ player.name }}
            </router-link>
            <span v-else class="ch-pcard__name">{{ player.name }}</span>
          </div>
          <p v-if="rankingLabel(player)" class="ch-pcard__ranking">{{ rankingLabel(player) }}</p>
          <p v-if="cueRankingLabel(player)" class="ch-pcard__cue-ranking">{{ cueRankingLabel(player) }}</p>
          <p v-if="billiardsRankingLabel(player)" class="ch-pcard__cue-ranking">{{ billiardsRankingLabel(player) }}</p>
          <p v-if="player.city || player.countryName" class="ch-pcard__location">
            <bdi dir="auto">{{ [player.city, player.countryName].filter(Boolean).join(', ') }}</bdi>
          </p>
        </div>
      </article>
    </div>
    <EmptyState
      v-else
      class="ch-home-empty-state"
      density="section"
      icon="org-user"
      :title="t(props.available ? 'home.empty.popularPlayers' : 'home.empty.popularPlayersUnavailable')"
    />
  </section>
</template>
