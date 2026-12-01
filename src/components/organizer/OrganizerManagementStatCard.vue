<script setup>
defineProps({
  item: { type: Object, required: true },
  label: { type: String, required: true },
});
</script>

<template>
  <article class="org-panel org-player-stat" :class="`tone-${item.tone || 'gold'}`">
    <span class="org-player-stat__icon"><svg class="org-icon" aria-hidden="true"><use :href="`#${item.icon || 'org-users'}`" /></svg></span>
    <div class="org-player-stat__content">
      <small>{{ label }}</small>
      <strong>{{ item.value ?? '—' }}<span v-if="item.max != null"> / {{ item.max }}</span></strong>
      <i v-if="item.pct != null"><b :style="{ width: `${Math.min(100, Math.max(0, item.pct))}%` }"></b></i>
    </div>
    <small class="org-player-stat__percent">{{ item.pct == null ? '—' : `${item.pct}%` }}</small>
  </article>
</template>
