<script setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import { processGoogleCallback } from '../services/googleAuth.js';
import '../assets/styles/login.css';

const { t } = useI18n();
const router = useRouter();
const store = useStore();
const error = ref('');
onMounted(async () => {
  const result = await processGoogleCallback(store);
  if (result.success) await router.replace({ name: 'home' });
  else error.value = result.error;
});
</script>

<template>
  <div class="login-page">
    <CueArenaHeader auth-minimal container-class="app-container" />
    <main class="google-callback" aria-live="polite">
      <p v-if="!error" role="status">{{ t('googleCallback.loading') }}</p>
      <div v-else role="alert">
        <h1>{{ t('googleCallback.title') }}</h1>
        <p>{{ t(`googleCallback.${error}`) }}</p>
        <RouterLink :to="{ name: 'login' }">{{ t('googleCallback.back') }}</RouterLink>
      </div>
    </main>
  </div>
</template>

<style scoped>
.google-callback { max-width: 38rem; margin: 4rem auto; padding: 2rem; color: var(--text-primary); background: var(--surface-1); border: 1px solid var(--border-subtle); border-radius: 1rem; }
.google-callback p { line-height: 1.6; }
.google-callback a { color: var(--accent-text); }
</style>
