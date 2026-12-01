<script setup>
const props = defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  icon: { type: String, default: 'org-info' },
  density: {
    type: String,
    default: 'compact',
    validator: (value) => ['inline', 'compact', 'section'].includes(value),
  },
  actionLabel: { type: String, default: '' },
});

const emit = defineEmits(['action']);
</script>

<template>
  <div class="ca-empty-state" :class="`ca-empty-state--${props.density}`" role="status">
    <svg class="ca-empty-state__icon" aria-hidden="true"><use :href="`#${props.icon}`" /></svg>
    <div class="ca-empty-state__content">
      <p class="ca-empty-state__title" dir="auto">{{ props.title }}</p>
      <p v-if="props.description" class="ca-empty-state__description" dir="auto">{{ props.description }}</p>
      <button v-if="props.actionLabel" class="ca-empty-state__action" type="button" @click="emit('action')">
        {{ props.actionLabel }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.ca-empty-state {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  gap: 8px;
  color: var(--text-secondary);
}

.ca-empty-state--inline {
  align-items: center;
  gap: 6px;
}

.ca-empty-state--compact {
  padding-block: 9px;
}

.ca-empty-state--section {
  padding: 12px;
  border: 1px dashed var(--border-subtle);
  border-radius: 8px;
  background: color-mix(in srgb, var(--surface-1) 72%, transparent);
}

.ca-empty-state__icon {
  width: 17px;
  height: 17px;
  flex: 0 0 17px;
  margin-block-start: 1px;
  fill: none;
  color: var(--color-accent, var(--accent-text));
  stroke: currentColor;
  stroke-width: 1.8;
}

.ca-empty-state__content {
  display: grid;
  min-width: 0;
  gap: 4px;
}

.ca-empty-state__title,
.ca-empty-state__description {
  margin: 0;
  color: inherit;
  font-size: 12px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.ca-empty-state__title {
  color: var(--text-secondary);
}

.ca-empty-state__description {
  font-size: 11px;
}

.ca-empty-state__action {
  justify-self: start;
  margin-block-start: 2px;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--color-accent, var(--accent-text));
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  text-align: start;
  cursor: pointer;
}

.ca-empty-state__action:hover { text-decoration: underline; }
.ca-empty-state__action:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
</style>
