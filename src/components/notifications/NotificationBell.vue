<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import EmptyState from '../common/EmptyState.vue';
import NotificationItem from './NotificationItem.vue';
import { useNotificationActions } from '../../composables/useNotificationActions.js';
import { notificationBadgeLabel } from '../../utils/notifications.js';

const store = useStore();
const route = useRoute();
const { locale, t } = useI18n();
const open = ref(false);
const root = ref(null);
const bellButton = ref(null);
const actionError = ref('');
const pollLease = Symbol('notification-bell');
const authStatus = computed(() => store.getters['auth/status']);
const sessionIdentity = computed(() => store.getters['auth/sessionIdentity']);
const notificationState = computed(() => store.state.notifications);
const previewItems = computed(() => notificationState.value.previewItems);
const unreadCount = computed(() => notificationState.value.unreadCount);
const badgeCount = computed(() => notificationBadgeLabel(unreadCount.value, locale.value));
const { openNotification } = useNotificationActions({
  close: closePanel,
  onReadError: () => { actionError.value = t('notifications.readError'); },
});

watch([authStatus, sessionIdentity], ([status, identity]) => {
  if (status === 'authenticated') {
    store.dispatch('notifications/activateSession', { identity, lease: pollLease }).catch(() => {});
  } else {
    store.dispatch('notifications/releaseSession', { lease: pollLease });
    store.dispatch('notifications/clearSession', identity);
    closePanel();
  }
}, { immediate: true });

watch(locale, () => {
  if (authStatus.value === 'authenticated') store.dispatch('notifications/refreshLocalized').catch(() => {});
});

watch(() => route.fullPath, closePanel);

function closePanel() { open.value = false; }

function togglePanel() {
  if (open.value) {
    closePanel();
    return;
  }
  open.value = true;
  actionError.value = '';
  store.dispatch('notifications/fetchUnreadCount', { force: true }).catch(() => {});
  store.dispatch('notifications/fetchPreview', { force: true }).catch(() => {});
}

async function markAllRead() {
  if (notificationState.value.markingAll || unreadCount.value === 0) return;
  actionError.value = '';
  try {
    await store.dispatch('notifications/markAllRead');
  } catch {
    actionError.value = t('notifications.markAllError');
  }
}

function onOutsidePointer(event) {
  if (!root.value?.contains(event.target)) closePanel();
}

function onKeydown(event) {
  if (event.key === 'Escape' && open.value) {
    closePanel();
    bellButton.value?.focus();
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onOutsidePointer);
  document.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutsidePointer);
  document.removeEventListener('keydown', onKeydown);
  store.dispatch('notifications/releaseSession', { lease: pollLease });
});
</script>

<template>
  <div ref="root" class="ca-notification-bell">
    <button
      ref="bellButton"
      class="ca-notification-bell__trigger"
      type="button"
      :aria-label="unreadCount ? t('notifications.bellUnread', { count: badgeCount }) : t('notifications.title')"
      aria-haspopup="dialog"
      aria-controls="ca-notifications-panel"
      :aria-expanded="open"
      @click="togglePanel"
    >
      <svg class="ca-icon" aria-hidden="true"><use href="#ca-bell" /></svg>
      <span v-if="unreadCount > 0" class="ca-notification-bell__badge" aria-hidden="true"><bdi>{{ badgeCount }}</bdi></span>
    </button>

    <section
      v-if="open"
      id="ca-notifications-panel"
      class="ca-notification-panel"
      role="dialog"
      :aria-label="t('notifications.title')"
      :dir="locale === 'ar' ? 'rtl' : 'ltr'"
    >
      <header class="ca-notification-panel__header">
        <div class="ca-notification-panel__heading">
          <h2>{{ t('notifications.title') }}</h2>
          <span v-if="unreadCount > 0" class="ca-notification-panel__count"><bdi>{{ badgeCount }}</bdi> {{ t('notifications.unreadCountLabel') }}</span>
        </div>
        <button
          v-if="unreadCount > 0"
          class="ca-notification-panel__text-action"
          type="button"
          :disabled="notificationState.markingAll"
          @click="markAllRead"
        >{{ t(notificationState.markingAll ? 'notifications.markingAll' : 'notifications.markAllRead') }}</button>
      </header>

      <div class="ca-notification-panel__content" :aria-busy="notificationState.previewLoading">
        <p v-if="actionError" class="ca-notification-panel__error" role="alert">{{ actionError }}</p>
        <div v-if="notificationState.previewLoading && !previewItems.length" class="ca-notification-skeletons" role="status" :aria-label="t('notifications.loading')">
          <span v-for="number in 3" :key="number" class="ca-notification-skeleton"><i></i><span><b></b><b></b></span></span>
        </div>
        <div v-else-if="notificationState.previewError && !previewItems.length" class="ca-notification-panel__state" role="alert">
          <EmptyState :title="t('notifications.errorTitle')" :description="notificationState.previewError" icon="org-alert" density="compact" />
          <button type="button" class="ca-notification-panel__retry" @click="store.dispatch('notifications/fetchPreview', { force: true }).catch(() => {})">{{ t('notifications.retry') }}</button>
        </div>
        <EmptyState v-else-if="!previewItems.length" :title="t('notifications.emptyTitle')" :description="t('notifications.emptyDescription')" icon="org-mail" density="section" />
        <template v-else>
          <p v-if="notificationState.previewError" class="ca-notification-panel__error" role="alert">{{ notificationState.previewError }}</p>
          <div class="ca-notification-panel__list">
            <NotificationItem
              v-for="item in previewItems"
              :key="item.id"
              :notification="item"
              compact
              :disabled="notificationState.readingIds.includes(item.id)"
              @select="openNotification"
            />
          </div>
        </template>
      </div>

      <footer class="ca-notification-panel__footer">
        <RouterLink :to="{ name: 'notifications' }" @click="closePanel">{{ t('notifications.viewAll') }}</RouterLink>
        <svg aria-hidden="true"><use href="#ca-chevron" /></svg>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.ca-notification-bell { position: relative; display: inline-flex; flex: 0 0 auto; }
.ca-notification-bell__trigger { width: 40px; height: 40px; position: relative; display: grid; place-items: center; border: 1px solid transparent; border-radius: 50%; background: transparent; color: var(--nav-foreground); cursor: pointer; transition: background .16s ease, border-color .16s ease, transform .16s ease; }
.ca-notification-bell__trigger:hover { border-color: var(--nav-border); background: var(--nav-control-hover); transform: translateY(-1px); }
.ca-notification-bell__trigger:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
.ca-notification-bell__trigger .ca-icon { width: 19px; height: 19px; }
.ca-notification-bell__badge { position: absolute; inset-block-start: 0; inset-inline-end: -2px; display: grid; min-width: 18px; height: 18px; place-items: center; border: 2px solid var(--nav-surface); border-radius: 999px; padding-inline: 4px; background: var(--accent-primary); color: var(--on-accent); font-size: 9px; font-variant-numeric: tabular-nums; font-weight: 800; line-height: 1; }
.ca-notification-panel { position: absolute; z-index: 80; inset-inline-end: 0; top: calc(100% + 10px); display: grid; width: min(410px, calc(100vw - 24px)); max-height: min(620px, calc(100dvh - 96px)); grid-template-rows: auto minmax(100px, 1fr) auto; overflow: hidden; border: 1px solid var(--border-subtle); border-radius: 17px; background: var(--surface-1); box-shadow: var(--shadow-lg); color: var(--text-primary); transform-origin: top right; animation: ca-notification-enter 160ms ease-out; }
.ca-notification-panel__header { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 1px solid var(--border-subtle); padding: 17px 18px 14px; }
.ca-notification-panel__heading { display: grid; min-width: 0; gap: 3px; }
.ca-notification-panel__heading h2 { margin: 0; font-size: 15px; font-weight: 800; letter-spacing: -.02em; }
.ca-notification-panel__count { color: var(--text-muted); font-size: 11px; }
.ca-notification-panel__text-action, .ca-notification-panel__retry { border: 0; padding: 5px 0; background: transparent; color: var(--accent-text); font: inherit; font-size: 11px; font-weight: 750; white-space: nowrap; cursor: pointer; }
.ca-notification-panel__text-action:hover, .ca-notification-panel__retry:hover { text-decoration: underline; text-underline-offset: 3px; }
.ca-notification-panel__text-action:disabled { cursor: wait; opacity: .65; }
.ca-notification-panel__content { overflow: auto; overscroll-behavior: contain; padding: 7px; }
.ca-notification-panel__list { display: grid; }
.ca-notification-panel__state { display: grid; gap: 7px; padding: 8px; }
.ca-notification-panel__error { margin: 6px 7px; border: 1px solid var(--danger); border-radius: 9px; padding: 8px 10px; background: var(--live-soft); color: var(--danger); font-size: 11px; line-height: 1.45; }
.ca-notification-panel__retry { justify-self: start; margin-inline-start: 25px; }
.ca-notification-panel__footer { display: flex; min-height: 48px; align-items: center; justify-content: space-between; gap: 12px; border-top: 1px solid var(--border-subtle); padding: 0 17px; }
.ca-notification-panel__footer a { color: var(--accent-text); font-size: 12px; font-weight: 800; text-decoration: none; }
.ca-notification-panel__footer a:hover { text-decoration: underline; text-underline-offset: 3px; }
.ca-notification-panel__footer svg { width: 16px; height: 16px; fill: none; stroke: var(--text-muted); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.ca-notification-skeletons { display: grid; }
.ca-notification-skeleton { display: flex; align-items: flex-start; gap: 11px; padding: 13px 10px; border-bottom: 1px solid var(--border-subtle); }
.ca-notification-skeleton i, .ca-notification-skeleton b { display: block; border-radius: 9px; background: var(--surface-2); animation: ca-notification-pulse 1.2s ease-in-out infinite alternate; }
.ca-notification-skeleton i { width: 34px; height: 34px; flex: 0 0 34px; }
.ca-notification-skeleton span { display: grid; flex: 1; gap: 8px; padding-top: 3px; }
.ca-notification-skeleton b:first-child { width: 46%; height: 9px; }
.ca-notification-skeleton b:last-child { width: 84%; height: 8px; }
@keyframes ca-notification-pulse { to { opacity: .45; } }
@keyframes ca-notification-enter { from { opacity: 0; transform: translateY(-5px) scale(.99); } to { opacity: 1; transform: translateY(0) scale(1); } }
@media (max-width: 720px) {
  .ca-notification-bell__trigger { width: 36px; height: 36px; }
  .ca-notification-panel { position: fixed; inset-inline: 12px; top: 68px; width: auto; max-height: calc(100dvh - 84px); transform-origin: top center; }
}
@media (prefers-reduced-motion: reduce) {
  .ca-notification-bell__trigger, .ca-notification-panel { animation: none; transition: none; }
  .ca-notification-skeleton i, .ca-notification-skeleton b { animation: none; }
}
</style>
