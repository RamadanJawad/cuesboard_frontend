<script setup>
import { useRouter } from 'vue-router';

const props = defineProps({
  gameTypes: {
    type: Array,
    default: () => [],
  },
});

const router = useRouter();
</script>

<template>
  <section class="ch-gametypes" aria-labelledby="gametypes-heading">
    <div class="ch-section-header ch-section-header--compact">
      <div class="ch-section-header__left">
        <svg class="ch-icon ch-icon--gold" aria-hidden="true"><use href="#h-ball" /></svg>
        <h2 id="gametypes-heading" class="ch-section-title">Top Game Types</h2>
        <span class="ch-section-sub">Different games. A bigger community.</span>
      </div>
      <button class="ch-text-link" type="button" @click="router.push('/tournaments')">
        View All
        <svg class="ch-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
      </button>
    </div>

    <div class="ch-gametypes__grid">
      <button
        v-for="gt in props.gameTypes"
        :key="gt.id"
        type="button"
        class="ch-gtcard"
        :aria-label="`Browse ${gt.label} tournaments`"
        @click="router.push('/tournaments')"
      >
        <span :class="['ch-ball', gt.ballClass]" aria-hidden="true"></span>
        <span class="ch-gtcard__label">{{ gt.label }}</span>
        <span class="ch-gtcard__tagline">{{ gt.tagline }}</span>
      </button>
    </div>
  </section>
</template>
