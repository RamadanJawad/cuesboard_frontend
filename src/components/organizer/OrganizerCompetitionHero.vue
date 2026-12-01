<script setup>
import CroppedImage from '../common/CroppedImage.vue';

defineProps({
  competition: { type: Object, required: true },
  statusLabel: { type: String, default: '' },
  ariaLabel: { type: String, required: true },
  primaryRows: { type: Array, default: () => [] },
  secondaryRows: { type: Array, default: () => [] },
  publicActionLabel: { type: String, default: '' },
});

const emit = defineEmits(['viewPublic']);
</script>

<template>
  <section class="org-tour-detail-hero org-competition-hero" :aria-label="ariaLabel">
    <div class="org-tour-detail-hero__art">
      <CroppedImage :src="competition.cover" :crop="competition.coverCrop" :alt="competition.title" />
      <span v-if="competition.status" class="org-status" :class="`is-${competition.status}`"><i></i>{{ statusLabel }}</span>
    </div>
    <div class="org-tour-detail-hero__body">
      <header class="org-tour-detail-hero__heading">
        <h1><bdi dir="auto">{{ competition.title }}</bdi></h1>
        <div class="org-tour-detail-hero__actions">
          <slot name="actions" />
          <button v-if="publicActionLabel" class="org-button org-button--outline org-tour-public-link" type="button" @click="emit('viewPublic')">
            <span>{{ publicActionLabel }}</span>
            <svg class="org-icon" aria-hidden="true"><use href="#org-external" /></svg>
          </button>
        </div>
      </header>
      <div v-for="(rows, rowIndex) in [primaryRows, secondaryRows]" :key="rowIndex" class="org-tour-meta-row" :class="{ 'org-tour-meta-row--secondary': rowIndex === 1 }">
        <div v-for="row in rows" :key="row.key" class="org-tour-meta-item">
          <svg class="org-icon" :class="{ 'org-gold': row.tone === 'gold' }" aria-hidden="true"><use :href="`#${row.icon}`" /></svg>
          <span><strong>{{ row.value }}</strong><small>{{ row.label }}</small></span>
        </div>
      </div>
    </div>
  </section>
</template>
