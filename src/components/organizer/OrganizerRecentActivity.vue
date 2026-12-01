<script setup>
import EmptyState from '../common/EmptyState.vue';
defineProps({
  title: { type: String, required: true },
  items: { type: Array, default: () => [] },
  emptyLabel: { type: String, required: true },
  actionLabel: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  loadingLabel: { type: String, default: '' },
  error: { type: String, default: '' },
  retryLabel: { type: String, default: '' },
});
const emit = defineEmits(['action', 'retry']);
</script>

<template>
  <article class="org-panel org-tour-activity org-shared-recent-activity">
    <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-pulse" /></svg>{{ title }}</h2><button v-if="actionLabel" class="org-button org-button--small org-button--outline" type="button" @click="emit('action')">{{ actionLabel }}</button></header>
    <div v-if="items.length" class="org-detail-activity-list">
      <article v-for="item in items" :key="item.id" class="org-detail-activity-row">
        <span class="org-detail-activity-icon" :class="`is-${item.tone || 'neutral'}`"><svg class="org-icon" aria-hidden="true"><use :href="`#${item.icon || 'org-check-circle'}`" /></svg></span>
        <p><strong>{{ item.title }}</strong><small>{{ item.detail || '' }}</small></p><time>{{ item.timeLabel }}</time>
      </article>
    </div>
    <div v-else-if="loading" class="org-detail-activity-loading" role="status">
      <span class="org-detail-activity-skeleton" aria-hidden="true"></span>
      <span class="org-detail-activity-skeleton" aria-hidden="true"></span>
      <span class="org-detail-activity-skeleton" aria-hidden="true"></span>
      <span>{{ loadingLabel }}</span>
    </div>
    <div v-else-if="error" class="org-empty" role="alert"><span>{{ error }}</span><button v-if="retryLabel" type="button" class="org-text-action" @click="emit('retry')">{{ retryLabel }}</button></div>
    <EmptyState v-else density="compact" icon="org-pulse" :title="emptyLabel" />
  </article>
</template>

<style scoped>
.org-detail-activity-loading { display: grid; gap: 8px; padding: 12px 14px; color: var(--text-secondary); font-size: 11px; }
.org-detail-activity-skeleton { display: block; width: min(100%, 320px); height: 12px; border-radius: 6px; background: color-mix(in srgb, var(--surface-2) 80%, transparent); }
.org-detail-activity-skeleton:nth-child(2) { width: min(82%, 270px); }
.org-detail-activity-skeleton:nth-child(3) { width: min(64%, 210px); }
</style>
