<script setup>
import EmptyState from '../common/EmptyState.vue';

defineProps({
  title: { type: String, required: true },
  metrics: { type: Array, default: () => [] },
  segments: { type: Array, default: () => [] },
  total: { type: Number, default: null },
  capacity: { type: Number, default: null },
  totalLabel: { type: String, required: true },
  actionLabel: { type: String, required: true },
  loading: { type: Boolean, default: false },
  loadingLabel: { type: String, default: '' },
  error: { type: String, default: '' },
  retryLabel: { type: String, default: '' },
  empty: { type: Boolean, default: false },
  emptyLabel: { type: String, default: '' },
});
const emit = defineEmits(['view', 'retry']);
</script>

<template>
  <article class="org-panel org-registration-summary org-shared-registration-summary">
    <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-users" /></svg>{{ title }}</h2></header>
    <div v-if="loading && !metrics.length" class="org-registration-summary__loading" role="status">
      <span class="org-registration-summary__skeleton" aria-hidden="true"></span>
      <span class="org-registration-summary__skeleton" aria-hidden="true"></span>
      <span>{{ loadingLabel }}</span>
    </div>
    <div v-else-if="error && !metrics.length" class="org-empty" role="alert"><span>{{ error }}</span><button v-if="retryLabel" type="button" class="org-text-action" @click="emit('retry')">{{ retryLabel }}</button></div>
    <div v-else-if="empty" class="org-registration-summary__empty">
      <EmptyState density="compact" icon="org-users" :title="emptyLabel" />
      <button class="org-button org-button--outline org-registration-view-all" type="button" @click="emit('view')">{{ actionLabel }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
    </div>
    <div v-else class="org-registration-summary__body">
      <div v-if="error" class="org-empty" role="alert"><span>{{ error }}</span><button v-if="retryLabel" type="button" class="org-text-action" @click="emit('retry')">{{ retryLabel }}</button></div>
      <div class="org-registration-kpis">
        <article v-for="item in metrics" :key="item.key" class="org-registration-kpi" :class="`is-${item.tone || 'info'}`">
          <span class="org-registration-kpi__icon"><svg class="org-icon" aria-hidden="true"><use :href="`#${item.icon || 'org-users'}`" /></svg></span>
          <strong>{{ item.value ?? '—' }}</strong><span>{{ item.label }}</span><small>{{ item.pct == null ? '—' : `${item.pct}%` }}</small>
        </article>
      </div>
      <div class="org-registration-progress-row">
        <div
          class="org-registration-progress"
          role="progressbar"
          :aria-label="totalLabel"
          :aria-valuemin="0"
          :aria-valuemax="capacity ?? total ?? undefined"
          :aria-valuenow="total ?? undefined"
          :aria-valuetext="`${total ?? '—'} / ${capacity ?? '—'} ${totalLabel}`"
        >
          <span v-for="segment in segments.filter((item) => Number(item.value) > 0)" :key="segment.key" :class="`is-${segment.tone}`" :style="{ width: segment.width }"></span>
        </div>
        <p><strong>{{ total ?? '—' }} / {{ capacity ?? '—' }}</strong><small>{{ totalLabel }}</small></p>
      </div>
      <button class="org-button org-button--outline org-registration-view-all" type="button" @click="emit('view')">{{ actionLabel }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
    </div>
  </article>
</template>

<style scoped>
.org-registration-summary__loading { display: grid; gap: 8px; padding: 14px 16px; color: var(--text-secondary); font-size: 11px; }
.org-registration-summary__skeleton { display: block; width: min(100%, 320px); height: 12px; border-radius: 6px; background: color-mix(in srgb, var(--surface-2) 80%, transparent); }
.org-registration-summary__skeleton:nth-child(2) { width: min(72%, 250px); }
</style>
