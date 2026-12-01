<script setup>
import '../assets/styles/scoring-atmosphere.css';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import SharedScoringWorkspace from '../components/scoring/SharedScoringWorkspace.vue';
import {
  clearScoringCapabilityFragment,
  isScoringCapabilityToken,
  readScoringCapabilityFromLocation,
} from '../services/modules/sharedScoring.service.js';

const route = useRoute();
const { locale } = useI18n();
const isArabic = computed(() => String(locale.value || '').toLowerCase().startsWith('ar'));
const tr = (en, ar) => isArabic.value ? ar : en;
const sessionKey = `cuearena-shared-challenge-scoring-${String(route.params.id || '')}`;

function readToken() {
  const hasFragment = window.location.hash.length > 0;
  const fragmentToken = readScoringCapabilityFromLocation(window.location);
  if (hasFragment) {
    try {
      window.sessionStorage.removeItem(sessionKey);
      if (fragmentToken) window.sessionStorage.setItem(sessionKey, fragmentToken);
      clearScoringCapabilityFragment(window.history, window.location);
    } catch {
      if (fragmentToken) return fragmentToken;
      clearScoringCapabilityFragment(window.history, window.location);
    }
    return fragmentToken;
  }
  try {
    const stored = window.sessionStorage.getItem(sessionKey) || '';
    return isScoringCapabilityToken(stored) ? stored : '';
  } catch {
    return '';
  }
}

const token = ref(readToken());
</script>

<template>
  <SharedScoringWorkspace v-if="token" scope="challenge" :scoring-token="token" />
  <main v-else class="score-page score-page--organizer shared-challenge-link-error" :dir="isArabic ? 'rtl' : 'ltr'">
    <section class="score-state score-state--error" role="alert">
      <h1>{{ tr('Challenge scoring link unavailable', 'رابط تسجيل التحدي غير متاح') }}</h1>
      <p>{{ tr('This link is missing or invalid. Ask the Challenge creator for a current scoring link.', 'هذا الرابط مفقود أو غير صالح. اطلب من منشئ التحدي رابط تسجيل صالحًا.') }}</p>
      <router-link :to="{ name: 'challenge-details', params: { id: route.params.id } }">{{ tr('View Challenge', 'عرض التحدي') }}</router-link>
    </section>
  </main>
</template>

<style scoped>
.shared-challenge-link-error .score-state { display:grid; min-height:60dvh; align-content:center; justify-items:center; gap:12px; text-align:center; }
.shared-challenge-link-error h1 { margin:0; font:700 clamp(22px,4vw,30px)/1.2 Inter,ui-sans-serif,system-ui,sans-serif; }
.shared-challenge-link-error p { max-width:480px; margin:0; color:var(--scoring-arena-muted); font-size:14px; line-height:1.55; }
.shared-challenge-link-error a { display:inline-flex; min-height:42px; align-items:center; border:1px solid var(--scoring-arena-edge); border-radius:9px; padding:0 16px; color:var(--scoring-arena-ivory); background:var(--scoring-arena-button); font:650 13px Inter,ui-sans-serif,system-ui,sans-serif; text-decoration:none; }
</style>
