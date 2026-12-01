<script setup>
import { computed, ref, useSlots } from 'vue';
import { useI18n } from 'vue-i18n';
import { formatBilliardsRanking } from '../../utils/playerRankings.js';
import './player-profile-card.css';

const props = defineProps({
  player: { type: Object, required: true },
  showSocialLinks: { type: Boolean, default: true },
});

const DEFAULT_COVER_IMAGE = '/images/player-cover-default.png';
const { t, te } = useI18n();
const slots = useSlots();
const expanded = ref(false);
const platforms = ['website', 'instagram', 'facebook', 'youtube'];
const countryName = computed(() => {
  const key = `editProfile.countries.${props.player.countryCode}`;
  return props.player.countryCode && te(key) ? t(key) : props.player.country || '';
});
const displayCountryName = computed(() => countryName.value || 'NA');
const status = computed(() => {
  const value = props.player.playingStatus;
  if (!value) return '';
  if (value === 'professional') return props.player.membershipLevel || t('editProfile.status.professional');
  const key = `editProfile.status.${value}`;
  return te(key) ? t(key) : value;
});
const coverImage = computed(() => props.player.coverImage || props.player.heroImage || DEFAULT_COVER_IMAGE);
const portraitImage = computed(() => props.player.image || '/images/player-placeholder.svg');
const socialLinks = computed(() => props.player.socialLinks || {});

function handleCoverError(event) {
  const image = event.currentTarget;
  if (image.getAttribute('src') !== DEFAULT_COVER_IMAGE) image.setAttribute('src', DEFAULT_COVER_IMAGE);
}
</script>

<template>
  <article class="pp-card" :class="{ 'pp-card--has-bio': player.bio }">
    <div class="pp-card__cover">
        <img :src="coverImage" :alt="t('editProfile.coverImage')" @error="handleCoverError">
    </div>
    <div class="pp-card__content">
      <div class="pp-card__portrait">
        <img :src="portraitImage" :alt="player.name" :style="{ objectPosition: player.imagePosition }">
        <span v-if="player.countryFlagEmoji" class="pp-flag-emoji" aria-hidden="true">{{ player.countryFlagEmoji }}</span>
        <span v-else-if="player.countryCode" :class="['flag', `flag--${player.countryCode}`]" aria-hidden="true"></span>
      </div>
      <div class="pp-card__identity">
        <h3><bdi dir="auto">{{ player.name }}</bdi></h3>
        <span v-if="status" class="pp-card__status">{{ status }}</span>
        <span v-if="player.verified" class="pp-card__verified" :title="t('playerDetails.verified')">
          <svg class="pp-icon" aria-hidden="true"><use href="#i-check" /></svg>
          <span class="sr-only">{{ t('playerDetails.verified') }}</span>
        </span>
      </div>
      <div v-if="player.cueArenaRank != null || player.internationalRank != null || player.billiardsRanking != null" class="pp-card__ranks">
        <span v-if="player.internationalRank != null"><strong>#{{ player.internationalRank }}</strong> {{ t('playerRankings.internationalRanking') }}</span>
        <span v-if="player.cueArenaRank != null"><strong>#{{ player.cueArenaRank }}</strong> {{ t('playerRankings.cueStandingsRanking') }}</span>
        <span v-if="player.billiardsRanking != null"><strong>{{ formatBilliardsRanking(player.billiardsRanking) }}</strong> {{ t('playerRankings.billiardsRanking') }}</span>
      </div>
      <div class="pp-card__location">
        <span v-if="player.countryFlagEmoji" class="pp-flag-emoji" aria-hidden="true">{{ player.countryFlagEmoji }}</span>
        <span v-else-if="player.countryCode" :class="['flag', `flag--${player.countryCode}`]" aria-hidden="true"></span>
        <span>{{ displayCountryName }}</span>
        <template v-if="player.city">
          <i aria-hidden="true"></i>
          <svg class="pp-icon" aria-hidden="true"><use href="#i-pin" /></svg>
          <bdi dir="auto">{{ player.city }}</bdi>
        </template>
      </div>
      <div v-if="showSocialLinks && player.socialLinks" class="pp-card__social" :aria-label="t('editProfile.socialLinks')">
        <span v-for="platform in platforms" :key="platform" :class="{ 'is-empty': !socialLinks[platform] }" :title="t(`editProfile.${platform}`)">
          <svg class="pp-icon" aria-hidden="true"><use :href="`#pe-${platform === 'website' ? 'link' : platform}`" /></svg>
          <span class="sr-only">{{ t(`editProfile.${platform}`) }}</span>
        </span>
      </div>
      <div v-if="player.bio" class="pp-card__bio-section">
        <span class="pp-card__bio-label">{{ t('playersPage.bio') }}</span>
        <p class="pp-card__bio" :class="{ 'is-expanded': expanded }">{{ player.bio }}</p>
        <button v-if="player.bio.length > 100" class="pp-card__expand" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
          {{ t(expanded ? 'editProfile.showLess' : 'editProfile.showMore') }}
          <svg class="pp-icon" aria-hidden="true"><use href="#ca-down" /></svg>
        </button>
      </div>
      <footer v-if="slots.actions" class="pp-card__actions"><slot name="actions" /></footer>
    </div>
  </article>
</template>
