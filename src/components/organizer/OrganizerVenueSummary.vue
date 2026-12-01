<script setup>
import { computed, ref, watch } from 'vue';

const props = defineProps({
  title: { type: String, required: true },
  venue: { type: Object, default: null },
  venues: { type: Array, default: () => [] },
  detailRows: { type: Array, default: () => [] },
  editLabel: { type: String, default: '' },
  viewLabel: { type: String, required: true },
  emptyLabel: { type: String, required: true },
  previousLabel: { type: String, required: true },
  nextLabel: { type: String, required: true },
});
const emit = defineEmits(['edit', 'view']);
const currentIndex = ref(0);
const venueList = computed(() => props.venues.length ? props.venues : props.venue ? [props.venue] : []);
const currentVenue = computed(() => venueList.value[currentIndex.value] || null);
const visibleDetailRows = computed(() => props.detailRows
  .map((row) => ({ ...row, value: currentVenue.value?.[row.key] }))
  .filter((row) => row.value != null && row.value !== ''));

watch(() => venueList.value.map((item) => item.id).join('|'), () => { currentIndex.value = 0; });

function changeVenue(step) {
  currentIndex.value = Math.min(Math.max(0, currentIndex.value + step), venueList.value.length - 1);
}
</script>

<template>
  <article class="org-panel org-tour-venues org-tour-detail-secondary org-shared-venue-summary">
    <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-pin" /></svg>{{ title }}</h2><button v-if="editLabel" class="org-button org-button--small org-button--outline" type="button" @click="emit('edit')">{{ editLabel }}</button></header>
    <template v-if="currentVenue">
      <div class="org-tour-venue-media">
        <img v-if="currentVenue.image" class="org-tour-venue-photo" :src="currentVenue.image" :alt="currentVenue.name" @error="$event.currentTarget.hidden = true">
        <span v-if="venueList.length > 1" class="org-venue-carousel-count" aria-live="polite">{{ currentIndex + 1 }} / {{ venueList.length }}</span>
        <div v-if="venueList.length > 1" class="org-venue-carousel-controls">
          <button class="org-venue-carousel-control org-venue-carousel-control--previous" type="button" :aria-label="previousLabel" :disabled="currentIndex === 0" @click="changeVenue(-1)">
            <svg class="org-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
          </button>
          <button class="org-venue-carousel-control" type="button" :aria-label="nextLabel" :disabled="currentIndex === venueList.length - 1" @click="changeVenue(1)">
            <svg class="org-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
          </button>
        </div>
      </div>
      <div class="org-tour-venue-info">
        <strong><bdi dir="auto">{{ currentVenue.name }}</bdi></strong>
        <span class="org-tour-venue-address"><svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg>{{ currentVenue.address }}</span>
        <div class="org-tour-venue-metadata"><span v-for="row in visibleDetailRows" :key="row.key"><svg class="org-icon" aria-hidden="true"><use :href="`#${row.icon || 'org-table'}`" /></svg>{{ row.value }} {{ row.label }}</span></div>
        <button class="org-button org-button--small org-button--outline org-tour-venue-cta" type="button" @click="emit('view')">{{ viewLabel }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button>
      </div>
    </template>
    <p v-else class="org-empty">{{ emptyLabel }}</p>
  </article>
</template>
