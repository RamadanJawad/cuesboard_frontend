<script setup>
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';

defineProps({
  stats: {
    type: Array,
    default: () => [],
  },
});

const router = useRouter();
const { t, locale } = useI18n();
const statKeys = { globe: 'countries', users: 'players', trophy: 'tournaments' };

function formatStat(value) {
  const number = Number(value);
  return Number.isFinite(number) ? new Intl.NumberFormat(locale.value).format(number) : '';
}
</script>

<template>
  <section class="ch-hero" aria-label="CueBoard">
    <div class="app-container ch-hero__copy">
      <p class="ch-eyebrow ch-hero__eyebrow">{{ t('home.hero.eyebrow') }}</p>
      <h1 class="ch-hero__headline">
        <span class="ch-gold">{{ t('home.hero.titleStart') }}</span>
        <br />
        <span class="ch-hero__headline-row">
          <span class="ch-gold ch-hero__headline-accent">
            {{ t('home.hero.titleAccent') }}
            <svg class="ch-hero__headline-underline" viewBox="0 0 380 30" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <path d="M 1 24.5 Q 190 1 379 24.5 L 379 25.5 Q 190 13.5 1 25.5 Z" />
            </svg>
          </span>
          <span class="ch-hero__balls" aria-hidden="true">
            <span class="ch-hero__ball ch-hero__ball--eight"><span>8</span></span>
            <span class="ch-hero__ball ch-hero__ball--red"></span>
          </span>
        </span>
      </h1>
      <p class="ch-hero__sub">
        {{ t('home.hero.description1') }}<br />{{ t('home.hero.description2') }}
      </p>
      <div class="ch-hero__ctas">
        <button class="ch-btn-primary" type="button" @click="router.push('/tournaments')">
          {{ t('home.hero.findTournament') }}
          <svg class="ch-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
        </button>
        <button class="ch-btn-secondary" type="button" @click="router.push('/live')">
          <svg class="ch-icon ch-icon--play-circle" aria-hidden="true"><use href="#i-play" /></svg>
          {{ t('home.hero.watchLive') }}
        </button>
      </div>
      <dl class="ch-stats">
        <div v-for="stat in stats" :key="stat.key" class="ch-stat">
          <svg class="ch-icon ch-stat__icon" aria-hidden="true"><use :href="`#h-${stat.icon}`" /></svg>
          <dt class="ch-stat__value">{{ formatStat(stat.value) }}</dt>
          <dd class="ch-stat__label">{{ t(`home.stats.${statKeys[stat.icon]}`) }}</dd>
        </div>
      </dl>
    </div>
    <div class="ch-hero__art" aria-hidden="true">
      <img
        src="/images/Dual-Tone%20Billiards%20Showdown.jpeg"
        alt=""
        class="ch-hero__img"
      />
      <div class="ch-hero__overlay"></div>
      <div class="ch-hero__editorial">
        <span dir="auto" class="ch-hero__game-label ch-hero__game-label--snooker">{{ t('home.hero.snookerLabel') }}</span>
        <span dir="auto" class="ch-hero__game-label ch-hero__game-label--billiards">{{ t('home.hero.billiardsLabel') }}</span>
      </div>
    </div>
  </section>
</template>
