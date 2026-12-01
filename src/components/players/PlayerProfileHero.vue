<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { formatBilliardsRanking } from '../../utils/playerRankings.js';

const props = defineProps({ player: { type: Object, required: true } });
const { t } = useI18n();
const socialPlatforms = ['website', 'instagram', 'facebook', 'youtube'];

const socialLinks = computed(() => socialPlatforms.flatMap((platform) => {
  const value = props.player.socialLinks?.[platform];
  if (typeof value !== 'string' || !value.trim()) return [];

  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol)) return [];
    return [{ platform, href: url.href }];
  } catch {
    return [];
  }
}));

function displayRank(value, available) {
  const rank = Number(value);
  return available === false || value == null || !Number.isFinite(rank) || rank <= 0 ? '—' : `#${rank}`;
}
function displayValue(value) { return value == null || value === '' ? '—' : value; }
function displayChange(value) {
  const change = Number(value);
  if (value == null || !Number.isFinite(change) || change === 0) return '';
  return `${change > 0 ? '▲' : '▼'} ${Math.abs(change)}`;
}
</script>

<template>
  <section class="pd-hero" :style="{ '--pd-hero-image': `url('${player.heroImage}')` }">
    <div class="pd-shell">
      <router-link class="pd-back" to="/players"><svg class="pd-icon" aria-hidden="true"><use href="#i-arrow" /></svg>{{ t('playerDetails.back') }}</router-link>
      <div class="pd-hero__grid">
        <img v-if="player.image" class="pd-portrait" :src="player.image" :alt="player.name" :style="{ objectPosition: player.imagePosition }">
        <div v-else class="pd-portrait pd-portrait--empty" aria-hidden="true"><svg class="pd-icon"><use href="#i-user" /></svg></div>
        <div class="pd-identity">
          <div class="pd-badges"><span class="pd-rank-tag">{{ displayRank(player.internationalRank, player.rankingsAvailable) }}</span><span v-if="player.membershipLevel" class="pd-pro">{{ player.membershipLevel }}</span><span v-if="player.verified" class="pd-verified"><svg class="pd-icon"><use href="#i-check" /></svg>{{ t('playerDetails.verified') }}</span></div>
          <h1><bdi dir="ltr">{{ player.name }}</bdi><span v-if="player.countryFlagEmoji" class="pd-country-emoji" aria-hidden="true">{{ player.countryFlagEmoji }}</span><span v-else-if="player.countryCode" :class="['flag', `flag--${player.countryCode}`]" aria-hidden="true"></span></h1>
          <p v-if="player.city || player.country" class="pd-meta"><svg class="pd-icon"><use href="#i-pin" /></svg><bdi dir="auto">{{ [player.city, player.country].filter(Boolean).join(', ') }}</bdi></p>
          <p v-if="player.disciplines.length" class="pd-meta"><svg class="pd-icon"><use href="#h-ball" /></svg><bdi dir="ltr">{{ player.disciplines.join(' · ') }}</bdi></p>
          <p v-if="player.bio" class="pd-bio-hero">{{ player.bio }}</p>
          <blockquote v-if="player.quote">“{{ player.quote }}”</blockquote>
          <nav v-if="socialLinks.length" class="pd-social-links" :aria-label="t('editProfile.socialLinks')">
            <a
              v-for="link in socialLinks"
              :key="link.platform"
              :href="link.href"
              class="pd-social-link"
              :aria-label="t(`editProfile.${link.platform}`)"
              :title="t(`editProfile.${link.platform}`)"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg class="pd-icon" aria-hidden="true"><use :href="`#pe-${link.platform === 'website' ? 'link' : link.platform}`" /></svg>
            </a>
          </nav>
        </div>
        <div class="pd-overview-ranks">
          <section class="pd-ranking-group">
            <h2 class="pd-ranking-group__title">{{ t('playerRankings.snookerRankings') }}</h2>
            <div class="pd-ranking-group__cards pd-ranking-group__cards--snooker">
              <article class="pd-rank-card pd-rank-card--international"><svg class="pd-rank-symbol"><use href="#h-globe" /></svg><div><h3>{{ t('playerRankings.internationalRanking') }}</h3><strong>{{ displayRank(player.internationalRank, player.rankingsAvailable) }} <small v-if="displayChange(player.internationalRankChange)" class="pd-up">{{ displayChange(player.internationalRankChange) }}</small></strong><p v-if="player.rankingOrganization || player.rankingDiscipline">{{ player.rankingOrganization }}<br v-if="player.rankingOrganization && player.rankingDiscipline">{{ player.rankingDiscipline }}</p></div></article>
              <article class="pd-rank-card pd-rank-card--cue"><svg class="pd-rank-symbol"><use href="#i-bars" /></svg><div><h3>{{ t('playerRankings.cueStandingsRanking') }}</h3><strong>{{ displayRank(player.cueArenaRank, player.rankingsAvailable) }} <small v-if="displayChange(player.cueArenaRankChange)" :class="player.cueArenaRankChange < 0 ? 'pd-down' : 'pd-up'">{{ displayChange(player.cueArenaRankChange) }}</small></strong></div></article>
            </div>
          </section>
          <section class="pd-ranking-group pd-ranking-group--billiards">
            <h2 class="pd-ranking-group__title">{{ t('playerRankings.billiardsRankings') }}</h2>
            <div class="pd-ranking-group__cards">
              <article class="pd-rank-card pd-rank-card--billiards"><svg class="pd-rank-symbol"><use href="#org-ranking" /></svg><div><h3>{{ t('playerRankings.billiardsRanking') }}</h3><strong>{{ formatBilliardsRanking(player.billiardsRanking) }}</strong></div></article>
            </div>
          </section>
          <div class="pd-stat-strip">
            <div><svg class="pd-icon pd-stat-icon--gold"><use href="#h-trophy" /></svg><span><b>{{ displayValue(player.wins) }}</b><small>{{ t('playerDetails.wins') }}</small></span></div>
            <div><svg class="pd-icon pd-stat-icon--red"><path d="M6 6l12 12M18 6 6 18" /></svg><span><b>{{ displayValue(player.losses) }}</b><small>{{ t('playerDetails.losses') }}</small></span></div>
            <div><svg class="pd-icon"><use href="#i-user" /></svg><span><b>{{ displayValue(player.age) }}</b><small>{{ t('playerDetails.age') }}</small></span></div>
          <div><span v-if="player.countryFlagEmoji" class="pd-country-emoji" role="img" :aria-label="player.country || player.countryCode">{{ player.countryFlagEmoji }}</span><span v-else-if="player.countryCode" :class="['flag', `flag--${player.countryCode}`]" role="img" :aria-label="player.country || player.countryCode"></span><span><b>{{ player.country || '—' }}</b><small>{{ t('playerDetails.country') }}</small></span></div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
