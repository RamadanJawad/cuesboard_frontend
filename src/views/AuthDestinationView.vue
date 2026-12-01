<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import '../assets/styles/login.css';

const route = useRoute();
const { t } = useI18n();
const isSignup = computed(() => route.name === 'signup');
</script>

<template>
  <div class="login-page auth-destination-page">
    <CueArenaHeader container-class="app-container" />
    <main class="auth-destination-main">
      <section class="auth-destination-card" aria-live="polite">
        <p class="auth-destination-card__eyebrow">CueBoard</p>
        <h1>{{ t(isSignup ? 'login.destinations.signupTitle' : 'login.destinations.recoveryTitle') }}</h1>
        <p>{{ t(isSignup ? 'login.destinations.signupDescription' : 'login.destinations.recoveryDescription') }}</p>
        <router-link class="login-submit auth-destination-card__back" :to="{ name: 'login' }">
          {{ t('login.destinations.backToLogin') }}
        </router-link>
      </section>
    </main>
  </div>
</template>
