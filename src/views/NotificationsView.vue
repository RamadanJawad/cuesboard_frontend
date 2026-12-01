<script setup>
import { computed, onMounted, ref } from 'vue';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import EmptyState from '../components/common/EmptyState.vue';
import NotificationItem from '../components/notifications/NotificationItem.vue';
import { useNotificationActions } from '../composables/useNotificationActions.js';
import '../assets/styles/notifications.css';

const store = useStore();
const { t, locale } = useI18n();
const notificationState = computed(() => store.state.notifications);
const items = computed(() => notificationState.value.items);
const pagination = computed(() => notificationState.value.pagination);
const currentPage = computed(() => notificationState.value.currentPage || 1);
const pageCount = computed(() => Math.max(1, pagination.value?.totalPages || 1));
const unreadOnly = computed(() => notificationState.value.unreadOnly);
const actionError = ref('');
const { openNotification } = useNotificationActions({
  onReadError: () => { actionError.value = t('notifications.readError'); },
});

function loadPage(page = 1, unread = unreadOnly.value) {
  actionError.value = '';
  return store.dispatch('notifications/fetchPage', { page, perPage: 15, unreadOnly: unread }).catch(() => {});
}

function setFilter(unread) {
  if (unreadOnly.value === unread && notificationState.value.listLoaded) return;
  loadPage(1, unread);
}

async function markAllRead() {
  if (notificationState.value.markingAll || notificationState.value.unreadCount === 0) return;
  actionError.value = '';
  try {
    await store.dispatch('notifications/markAllRead');
  } catch {
    actionError.value = t('notifications.markAllError');
  }
}

onMounted(() => {
  loadPage(1, unreadOnly.value);
});
</script>

<template>
  <div class="notifications-page app-page" :dir="locale === 'ar' ? 'rtl' : 'ltr'">
    <CueArenaHeader prefix="ca" container-class="app-container" />
    <main class="notifications-main ca-content-atmosphere">
      <div class="notifications-shell app-container">
        <header class="notifications-heading">
          <div>
            <h1>{{ t('notifications.title') }}</h1>
            <p>{{ t('notifications.pageDescription') }}</p>
          </div>
          <button
            v-if="notificationState.unreadCount > 0"
            class="notifications-mark-all"
            type="button"
            :disabled="notificationState.markingAll"
            @click="markAllRead"
          >
            <svg aria-hidden="true"><use href="#org-check" /></svg>
            {{ t(notificationState.markingAll ? 'notifications.markingAll' : 'notifications.markAllRead') }}
          </button>
        </header>

        <section class="notifications-card" :aria-label="t('notifications.title')" :aria-busy="notificationState.listLoading">
          <div class="notifications-toolbar">
            <div class="notifications-filters" role="group" :aria-label="t('notifications.filterLabel')">
              <button type="button" :aria-pressed="!unreadOnly" :class="{ 'is-active': !unreadOnly }" @click="setFilter(false)">{{ t('notifications.all') }}</button>
              <button type="button" :aria-pressed="unreadOnly" :class="{ 'is-active': unreadOnly }" @click="setFilter(true)">
                {{ t('notifications.unreadFilter') }}
                <span v-if="notificationState.unreadCount > 0"><bdi>{{ new Intl.NumberFormat(locale).format(notificationState.unreadCount) }}</bdi></span>
              </button>
            </div>
            <span v-if="pagination" class="notifications-total">{{ t('notifications.totalCount', { count: new Intl.NumberFormat(locale).format(pagination.total) }) }}</span>
          </div>

          <p v-if="actionError" class="notifications-inline-error" role="alert">{{ actionError }}</p>
          <div v-if="notificationState.listLoading && !items.length" class="notifications-skeletons" role="status" :aria-label="t('notifications.loading')">
            <div v-for="number in 6" :key="number" class="notifications-skeleton"><i></i><span><b></b><b></b><b></b></span></div>
          </div>
          <section v-else-if="notificationState.listError && !items.length" class="notifications-state notifications-state--error" role="alert">
            <EmptyState :title="t('notifications.errorTitle')" :description="notificationState.listError" icon="org-alert" density="section" />
            <button class="notifications-retry" type="button" @click="loadPage(currentPage)">{{ t('notifications.retry') }}</button>
          </section>
          <EmptyState
            v-else-if="!items.length"
            :title="t(unreadOnly ? 'notifications.emptyUnreadTitle' : 'notifications.emptyTitle')"
            :description="t(unreadOnly ? 'notifications.emptyUnreadDescription' : 'notifications.emptyDescription')"
            icon="org-mail"
            density="section"
          />
          <template v-else>
            <p v-if="notificationState.listError" class="notifications-inline-error" role="alert">{{ notificationState.listError }}</p>
            <div class="notifications-list">
              <NotificationItem
                v-for="item in items"
                :key="item.id"
                :notification="item"
                :disabled="notificationState.readingIds.includes(item.id)"
                @select="openNotification"
              />
            </div>
            <nav v-if="pageCount > 1" class="notifications-pagination" :aria-label="t('notifications.pagination')">
              <button type="button" :disabled="currentPage <= 1 || notificationState.listLoading" @click="loadPage(currentPage - 1)">{{ t('common.actions.previous') }}</button>
              <span><bdi>{{ new Intl.NumberFormat(locale).format(currentPage) }}</bdi> {{ t('notifications.pageOf') }} <bdi>{{ new Intl.NumberFormat(locale).format(pageCount) }}</bdi></span>
              <button type="button" :disabled="currentPage >= pageCount || notificationState.listLoading" @click="loadPage(currentPage + 1)">{{ t('common.actions.next') }}</button>
            </nav>
          </template>
        </section>
      </div>
    </main>
    <CueArenaFooter />
    <CueArenaMobileNav />
  </div>
</template>
