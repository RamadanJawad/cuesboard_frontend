<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { apiConfig } from '../services/api/config.js';
import {
  ADMIN_IMPERSONATION_HANDOFF_EVENT,
  consumeAdminImpersonationHandoffError,
} from '../services/adminImpersonationHandoffReceiver.js';
import {
  clearAdminImpersonationSession,
  getAdminImpersonationContext,
  getAuthSessionSnapshot,
} from '../services/api/client.js';
import { authService } from '../services/modules/auth.service.js';

const router = useRouter();
const store = useStore();
const { t } = useI18n();
const phase = ref('waiting');
const targetName = ref('');
const cleanupWarning = ref(false);
const isFailure = computed(() => !['waiting', 'exchanging', 'validating', 'entering', 'success'].includes(phase.value));
let waitTimer = null;
let adminWindow = null;

const WAIT_TIMEOUT_MS = 45000;

function stopWaiting() {
  if (waitTimer) clearTimeout(waitTimer);
  waitTimer = null;
  window.removeEventListener(ADMIN_IMPERSONATION_HANDOFF_EVENT, handleHandoffReceived);
}

function returnToAdmin() {
  const dashboardUrl = new URL('/admin', apiConfig.adminOrigin).href;
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.location.assign(dashboardUrl);
      window.close();
      return;
    }
  } catch {
    // Cross-origin opener navigation may be unavailable; use the configured Admin origin.
  }
  window.location.assign(dashboardUrl);
}

function normalizedName(value) {
  return typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase() : '';
}

function mapFailure(error, stage) {
  if (error?.handoffState) return error.handoffState;
  if (error?.status === 410) return 'consumed';
  if (error?.status === 403 || /blocked|inactive|forbidden/i.test(error?.message || '')) return 'blocked';
  if (error?.status === 401) return 'expired';
  if (stage === 'profile' || stage === 'dashboard') return 'profileFailure';
  return 'failedRequest';
}

function ensure(condition, handoffState, message) {
  if (condition) return;
  const error = new Error(message);
  error.handoffState = handoffState;
  throw error;
}

async function revokeTemporarySession() {
  const context = getAdminImpersonationContext();
  if (!context?.token) {
    clearAdminImpersonationSession();
    return true;
  }
  try {
    await authService.exitAdminImpersonation(getAuthSessionSnapshot());
    clearAdminImpersonationSession();
    return true;
  } catch (error) {
    if ([401, 403, 410].includes(error?.status)) {
      clearAdminImpersonationSession();
      return true;
    }
    cleanupWarning.value = true;
    return false;
  }
}

function sendSuccessAcknowledgment(profile, user) {
  if (!adminWindow || adminWindow.closed) return;
  try {
    adminWindow.postMessage({
      type: 'cuearena-admin-impersonation-success',
      organizerId: profile.id,
      organizerName: profile.name,
      userId: user.id,
    }, apiConfig.adminOrigin);
  } catch {
    // Workspace entry remains valid; the current Admin page must support this acknowledgment.
  }
}

async function enterWorkspace(handoff) {
  let stage = 'authentication';
  phase.value = 'exchanging';
  targetName.value = handoff.organizerName || '';

  try {
    const expiresAt = handoff.expiresAt == null ? null : Date.parse(handoff.expiresAt);
    ensure(handoff.token && (expiresAt === null || Number.isFinite(expiresAt)), 'failedRequest', 'The handoff response was incomplete.');
    ensure(expiresAt === null || expiresAt > Date.now(), 'expired', 'The one-time handoff has expired.');

    phase.value = 'validating';
    const valid = await store.dispatch('auth/initialize');
    const authError = store.getters['auth/error'];
    const invalidContext = getAdminImpersonationContext();
    ensure(valid, invalidContext?.status === 'blocked' || authError?.status === 403 ? 'blocked' : authError?.status === 401 ? 'expired' : 'failedRequest', authError?.message || 'The temporary account could not be verified.');

    const user = store.getters['auth/currentUser'];
    const userOrganizer = user?.organizer;
    ensure(user?.id !== undefined && userOrganizer && typeof userOrganizer === 'object', 'incorrectOrganizer', 'The temporary session did not resolve to an Organizer account.');
    ensure(!handoff.userId || String(handoff.userId) === String(user.id), 'incorrectOrganizer', 'The verified account does not match the Admin selection.');
    ensure(!handoff.organizerId || String(handoff.organizerId) === String(userOrganizer.id), 'incorrectOrganizer', 'The verified Organizer does not match the Admin selection.');
    ensure(!handoff.organizerName || normalizedName(userOrganizer.name) === normalizedName(handoff.organizerName), 'incorrectOrganizer', 'The verified Organizer does not match the Admin selection.');

    stage = 'profile';
    const organizerProfile = await store.dispatch('organizer/loadProfile', { force: true });
    ensure(organizerProfile && String(organizerProfile.id) === String(userOrganizer.id), 'profileFailure', 'The Organizer profile could not be verified.');
    ensure(String(organizerProfile.user_id) === String(user.id), 'incorrectOrganizer', 'The Organizer profile belongs to a different account.');
    ensure(normalizedName(organizerProfile.name) === normalizedName(userOrganizer.name), 'incorrectOrganizer', 'The Organizer profile does not match the verified account.');

    stage = 'dashboard';
    phase.value = 'entering';
    const dashboard = await store.dispatch('organizer/load', { force: true, forceRemote: true });
    ensure(dashboard && typeof dashboard === 'object', 'profileFailure', 'The Organizer Dashboard could not be loaded from the backend.');

    await router.replace({ name: 'organizer-overview' });
    ensure(router.currentRoute.value.name === 'organizer-overview', 'failedRequest', 'The Organizer Dashboard route could not be opened.');
    await nextTick();
    phase.value = 'success';
    sendSuccessAcknowledgment(organizerProfile, user);
  } catch (error) {
    stopWaiting();
    phase.value = mapFailure(error, stage);
    await revokeTemporarySession();
  }
}

function handleHandoffReceived() {
  const errorState = consumeAdminImpersonationHandoffError();
  if (errorState) {
    stopWaiting();
    phase.value = errorState;
    return;
  }
  const context = getAdminImpersonationContext();
  if (!context?.token || context.status !== 'active') return;
  stopWaiting();
  void enterWorkspace(context);
}

onMounted(() => {
  const errorState = consumeAdminImpersonationHandoffError();
  if (errorState) {
    phase.value = errorState;
    return;
  }

  const savedContext = getAdminImpersonationContext();
  if (savedContext) {
    if (savedContext.status !== 'active' || !savedContext.token) {
      phase.value = 'expired';
      return;
    }
    adminWindow = window.opener;
    void enterWorkspace(savedContext);
    return;
  }

  adminWindow = window.opener;
  if (!adminWindow) {
    phase.value = 'missingOpener';
    return;
  }

  window.addEventListener(ADMIN_IMPERSONATION_HANDOFF_EVENT, handleHandoffReceived);
  waitTimer = setTimeout(() => {
    waitTimer = null;
    phase.value = 'expired';
  }, WAIT_TIMEOUT_MS);
});

onUnmounted(stopWaiting);
</script>

<template>
  <main class="admin-handoff-page">
    <section class="admin-handoff-card" :aria-busy="!isFailure && phase !== 'success'">
      <span class="admin-handoff-mark">CA</span>
      <p class="admin-handoff-eyebrow">{{ t('adminImpersonation.eyebrow') }}</p>
      <h1>{{ t(`adminImpersonation.titles.${phase}`) }}</h1>
      <p role="status">{{ t(`adminImpersonation.messages.${phase}`, { organizer: targetName }) }}</p>
      <p v-if="cleanupWarning" class="admin-handoff-warning" role="alert">{{ t('adminImpersonation.messages.cleanupWarning') }}</p>
      <button v-if="isFailure" type="button" class="admin-handoff-link" @click="returnToAdmin">{{ t('adminImpersonation.returnToAdmin') }}</button>
    </section>
  </main>
</template>

<style scoped>
.admin-handoff-page{min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--bg-base,#F4F2EF);color:var(--text-primary,#241F21);font-family:inherit}.admin-handoff-card{max-width:480px;width:100%;padding:36px;border:1px solid var(--border-subtle,#D6CCCA);border-radius:14px;background:var(--surface-1,#FFFDFA);box-shadow:0 18px 60px #28111a12}.admin-handoff-mark{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:var(--accent-primary,#6F1730);color:#fff;font-weight:800}.admin-handoff-eyebrow{margin:26px 0 8px;color:var(--text-muted,#62595B);text-transform:uppercase;letter-spacing:.12em;font-size:11px;font-weight:700}.admin-handoff-card h1{margin:0 0 12px;font-size:26px;letter-spacing:-.03em}.admin-handoff-card p{line-height:1.6;color:var(--text-secondary,#62595B)}.admin-handoff-warning{font-weight:700}.admin-handoff-link{border:0;padding:0;background:transparent;color:var(--accent-primary,#6F1730);font:inherit;font-weight:700;text-decoration:underline;cursor:pointer}
</style>
