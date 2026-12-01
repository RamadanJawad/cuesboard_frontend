<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import SvgSprites from './components/common/SvgSprites.vue';
import { apiConfig } from './services/api/config.js';
import {
  clearAdminImpersonationSession,
  getAdminImpersonationContext,
  getAuthSessionSnapshot,
} from './services/api/client.js';
import { authService } from './services/modules/auth.service.js';

const { t } = useI18n();
const route = useRoute();
const adminOrganizerMode = ref(false);
const modeExpired = ref(false);
const modeBlocked = ref(false);
const exiting = ref(false);
const exitError = ref(false);

function refreshMode() {
  if (route.meta?.standaloneScoring) {
    adminOrganizerMode.value = false;
    modeExpired.value = false;
    modeBlocked.value = false;
    return;
  }
  const context = getAdminImpersonationContext();
  adminOrganizerMode.value = Boolean(context);
  modeExpired.value = Boolean(context && (context.status !== 'active' || !context.token));
  modeBlocked.value = context?.status === 'blocked';
  exitError.value = false;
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
    // Fall through to the configured Admin dashboard when the opener is unavailable.
  }
  window.location.assign(dashboardUrl);
}

onMounted(() => {
  refreshMode();
  watch(() => route.meta?.standaloneScoring, refreshMode);
  window.addEventListener('cuearena-auth-change', refreshMode);
  window.addEventListener('storage', refreshMode);
});
onUnmounted(() => {
  window.removeEventListener('cuearena-auth-change', refreshMode);
  window.removeEventListener('storage', refreshMode);
});

async function exitOrganizerMode() {
  if (exiting.value) return;
  exiting.value = true;
  exitError.value = false;
  const context = getAdminImpersonationContext();
  if (!context || context.status !== 'active' || !context.token) {
    clearAdminImpersonationSession();
    returnToAdmin();
    return;
  }

  try {
    await authService.exitAdminImpersonation(getAuthSessionSnapshot());
    clearAdminImpersonationSession();
    returnToAdmin();
  } catch (error) {
    if ([401, 403, 410].includes(error?.status)) {
      clearAdminImpersonationSession();
      returnToAdmin();
      return;
    }
    exitError.value = true;
  } finally {
    exiting.value = false;
  }
}
</script>

<template>
  <SvgSprites />
  <aside v-if="adminOrganizerMode" class="admin-organizer-banner" role="status">
    <span>
      <strong>{{ t('adminImpersonation.bannerTitle') }}</strong>
      <small>{{ modeBlocked ? t('adminImpersonation.messages.sessionBlocked') : modeExpired ? t('adminImpersonation.messages.sessionEnded') : t('adminImpersonation.messages.banner', { organizer: getAdminImpersonationContext()?.organizerName || '' }) }}</small>
    </span>
    <button type="button" :disabled="exiting" @click="exitOrganizerMode">
      {{ exiting ? t('adminImpersonation.exiting') : modeExpired ? t('adminImpersonation.returnToAdmin') : t('adminImpersonation.exit') }}
    </button>
    <small v-if="exitError" role="alert" class="admin-organizer-banner__error">{{ t('adminImpersonation.messages.exitError') }}</small>
  </aside>
  <router-view v-slot="{ Component }">
    <component :is="Component" class="app-page" />
  </router-view>
</template>

<style>
.admin-organizer-banner{position:sticky;top:0;z-index:10000;display:flex;align-items:center;justify-content:space-between;gap:18px;padding:10px 22px;background:var(--accent-primary,#6F1730);color:#fff;border-bottom:1px solid #ffffff26;font-family:inherit}.admin-organizer-banner span{display:flex;align-items:center;gap:12px}.admin-organizer-banner small{opacity:.8}.admin-organizer-banner button{border:1px solid #ffffff70;border-radius:7px;padding:8px 12px;background:transparent;color:#fff;font:inherit;font-size:12px;font-weight:700;cursor:pointer}.admin-organizer-banner button:disabled{opacity:.6;cursor:wait}.admin-organizer-banner__error{color:#ffd6df}@media(max-width:640px){.admin-organizer-banner,.admin-organizer-banner span{align-items:flex-start;flex-direction:column;gap:7px}.admin-organizer-banner{padding:12px 16px}}

.admin-organizer-banner { position:relative; gap:12px; padding:8px 20px; color:var(--text-primary); background:var(--surface-2); border-bottom:1px solid var(--accent-border); font-size:12px; }
.admin-organizer-banner strong { color:var(--accent-primary); font-size:12px; white-space:nowrap; }
.admin-organizer-banner small { opacity:1; color:var(--text-secondary); font-size:11px; }
.admin-organizer-banner button { color:var(--text-primary); border-color:var(--border-strong); white-space:nowrap; }
@media(max-width:640px) { .admin-organizer-banner { flex-direction:row; align-items:center; padding:8px 12px; } .admin-organizer-banner span { gap:3px; } }
</style>
