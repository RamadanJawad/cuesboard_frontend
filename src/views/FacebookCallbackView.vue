<script setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import { processFacebookCallback, startFacebookLogin } from '../services/facebookAuth.js';
import '../assets/styles/login.css';

const { t } = useI18n();
const router = useRouter();
const store = useStore();
const stage = ref('loading');
const error = ref('');
const email = ref('');
const verificationCode = ref('');
const busy = ref(false);
const resent = ref(false);
let completion;

onMounted(async () => {
  const result = await processFacebookCallback(store);
  if (result.success) await router.replace({ name: 'home' });
  else if (result.completion) { completion = result.completion; stage.value = result.stage; }
  else { error.value = result.error; stage.value = 'error'; }
});
async function send() {
  if (busy.value) return;
  const wasVerifying = stage.value === 'verify';
  busy.value = true; error.value = ''; resent.value = false;
  const result = await completion.send(email.value.trim() || undefined);
  busy.value = false;
  if (result.sent) { stage.value = 'verify'; resent.value = wasVerifying; }
  else if (result.error) error.value = result.error;
}
async function verify() {
  if (busy.value) return;
  busy.value = true; error.value = ''; resent.value = false;
  const result = await completion.verify(verificationCode.value);
  busy.value = false;
  if (result.success) await router.replace({ name: 'home' });
  else if (result.error) error.value = result.error;
}
</script>

<template>
  <div class="login-page">
    <CueArenaHeader auth-minimal container-class="app-container" />
    <main class="facebook-card" aria-live="polite">
      <p v-if="stage === 'loading'" role="status">{{ t('facebookCallback.loading') }}</p>
      <template v-else>
        <span class="facebook-badge" aria-hidden="true">f</span>
        <h1>{{ t(stage === 'error' ? 'facebookCallback.errorTitle' : 'facebookCallback.title') }}</h1>
        <p v-if="stage === 'email'">{{ t('facebookCallback.emailIntro') }}</p>
        <p v-if="stage === 'verify'">{{ email ? t('facebookCallback.verifyIntro', { email }) : t('facebookCallback.verifyIntroFacebook') }}</p>
        <p v-if="resent" role="status">{{ t('authVerification.resendSuccess') }}</p>
        <p v-if="error" class="facebook-error" role="alert">{{ t(`facebookCallback.${error}`) }}</p>
        <form v-if="stage === 'email'" class="login-form" @submit.prevent="send">
          <div class="login-field"><label for="facebook-email">{{ t('login.email') }}</label>
            <div class="login-input-wrap"><input id="facebook-email" v-model="email" type="email" autocomplete="email" maxlength="255" required :disabled="busy"></div>
          </div>
          <button class="login-submit" type="submit" :disabled="busy">{{ t(busy ? 'facebookCallback.sending' : 'facebookCallback.send') }}</button>
        </form>
        <form v-if="stage === 'verify'" class="login-form" @submit.prevent="verify">
          <div class="login-field"><label for="facebook-code">{{ t('authVerification.codeLabel') }}</label>
            <div class="login-input-wrap"><input id="facebook-code" v-model="verificationCode" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{4}" maxlength="4" required :disabled="busy"></div>
          </div>
          <button class="login-submit" type="submit" :disabled="busy">{{ t(busy ? 'authVerification.verifying' : 'authVerification.verify') }}</button>
          <button class="facebook-link" type="button" :disabled="busy" @click="send">{{ t('authVerification.resend') }}</button>
          <button class="facebook-link" type="button" :disabled="busy" @click="stage = 'email'; error = ''">{{ t('authVerification.changeEmail') }}</button>
        </form>
        <button v-if="stage === 'error' || error === 'invalid' || error === 'verificationInvalid'" class="facebook-link" type="button" :disabled="busy" @click="startFacebookLogin">{{ t('facebookCallback.restart') }}</button>
        <RouterLink class="facebook-back" :to="{ name: 'login' }">{{ t('facebookCallback.back') }}</RouterLink>
      </template>
    </main>
  </div>
</template>

<style scoped>
.facebook-card { width: min(100% - 32px, 480px); margin: 4rem auto; padding: clamp(24px, 6vw, 40px); color: var(--text-primary); background: var(--surface-1); border: 1px solid var(--border-subtle); border-radius: 18px; }
.facebook-card h1 { margin: 18px 0 10px; font-size: clamp(24px, 5vw, 30px); }
.facebook-card p { color: var(--text-secondary); line-height: 1.6; margin: 0 0 22px; overflow-wrap: anywhere; }
.facebook-card .facebook-error { color: var(--text-primary); border-inline-start: 3px solid var(--accent-text); padding-inline-start: 12px; }
.facebook-badge { display: grid; place-items: end center; width: 38px; height: 38px; border-radius: 50%; background: #1877f2; color: white; font: bold 32px/1 Arial, sans-serif; }
.facebook-card .login-input-wrap input { padding-inline: 16px; }
.facebook-card .login-submit { font-size: 16px; min-height: 52px; }
.facebook-link, .facebook-back { display: block; color: var(--accent-text); background: none; border: 0; padding: 8px 0; text-align: start; cursor: pointer; font: inherit; }
.facebook-back { margin-top: 16px; }
</style>
