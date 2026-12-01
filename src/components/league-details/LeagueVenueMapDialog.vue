<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import VenueLocationMap from '../organizer/VenueLocationMap.vue';

const props = defineProps({
  venue: { type: Object, required: true },
});
const emit = defineEmits(['close']);
const { t } = useI18n();
const panel = ref(null);
const coordinates = computed(() => {
  const rawLat = props.venue?.lat;
  const rawLng = props.venue?.lng;
  if (rawLat === null || rawLat === undefined || rawLat === '' || rawLng === null || rawLng === undefined || rawLng === '') return null;
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
});
let previousFocus = null;
let previousBodyOverflow = '';

function handleKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
    return;
  }
  if (event.key !== 'Tab' || !panel.value) return;
  const focusable = [...panel.value.querySelectorAll('button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')];
  if (!focusable.length) {
    event.preventDefault();
    panel.value.focus();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

onMounted(async () => {
  previousFocus = document.activeElement;
  previousBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', handleKeydown);
  await nextTick();
  panel.value?.focus();
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown);
  document.body.style.overflow = previousBodyOverflow;
  nextTick(() => previousFocus?.focus?.());
});
</script>

<template>
  <Teleport to="body">
    <div class="ld-venue-map-dialog__backdrop" @click.self="$emit('close')">
      <section
        ref="panel"
        class="ld-venue-map-dialog__panel"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        aria-labelledby="ld-venue-map-dialog-title"
      >
        <header class="ld-venue-map-dialog__header">
          <div class="ld-venue-map-dialog__identity">
            <h2 id="ld-venue-map-dialog-title">{{ venue.name }}</h2>
            <p>{{ [venue.address, venue.city, venue.country].filter(Boolean).join(' · ') }}</p>
          </div>
          <button class="ld-venue-map-dialog__close" type="button" :aria-label="$t('common.actions.close')" :title="$t('common.actions.close')" @click="$emit('close')">
            <svg class="ld-icon" aria-hidden="true"><use href="#org-x-circle" /></svg>
          </button>
        </header>

        <div class="ld-venue-map-dialog__content">
          <VenueLocationMap
            v-if="coordinates"
            :lat="coordinates.lat"
            :lng="coordinates.lng"
            :readonly="true"
            :aria-label="$t('leagueDetailsOverview.venueMapLabel', { venue: venue.name })"
            :marker-label="$t('leagueDetailsOverview.venueMarkerLabel')"
            :zoom-in-label="$t('organizer.venueForm.zoomIn')"
            :zoom-out-label="$t('organizer.venueForm.zoomOut')"
            :hint="$t('leagueDetailsOverview.mapCoordinatesUnavailable')"
          />
          <div v-else class="ld-venue-map-dialog__empty" role="status">
            <svg class="ld-icon" aria-hidden="true"><use href="#i-pin" /></svg>
            <p>{{ $t('leagueDetailsOverview.mapCoordinatesUnavailable') }}</p>
          </div>

          <dl v-if="coordinates" class="ld-venue-map-dialog__coordinates">
            <div>
              <dt>{{ $t('organizer.venueForm.latitude') }}</dt>
              <dd dir="ltr">{{ coordinates.lat.toFixed(6) }}</dd>
            </div>
            <div>
              <dt>{{ $t('organizer.venueForm.longitude') }}</dt>
              <dd dir="ltr">{{ coordinates.lng.toFixed(6) }}</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.ld-venue-map-dialog__backdrop {
  position: fixed;
  z-index: 1800;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(16, 18, 21, .62);
  backdrop-filter: blur(3px);
}

.ld-venue-map-dialog__panel {
  width: min(820px, 100%);
  max-height: min(860px, calc(100dvh - 48px));
  display: flex;
  flex-direction: column;
  overflow: auto;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  background: var(--surface-1);
  color: var(--text-primary);
  box-shadow: 0 22px 70px rgba(16, 18, 21, .32);
  outline: none;
}

.ld-venue-map-dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding: 20px 22px 15px;
}

.ld-venue-map-dialog__identity {
  min-width: 0;
}

.ld-venue-map-dialog__identity h2 {
  margin: 0;
  font-size: 20px;
  line-height: 1.25;
}

.ld-venue-map-dialog__identity p {
  margin: 6px 0 0;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.45;
}

.ld-venue-map-dialog__close {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  place-items: center;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--text-primary);
  cursor: pointer;
}

.ld-venue-map-dialog__close:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.ld-venue-map-dialog__close :deep(.ld-icon) {
  width: 17px;
  height: 17px;
}

.ld-venue-map-dialog__content {
  display: grid;
  gap: 12px;
  padding: 0 22px 20px;
}

.ld-venue-map-dialog__content :deep(.org-venue-map) {
  position: relative;
  width: 100%;
  height: min(58vh, 520px);
  min-height: 300px;
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--surface-2);
  isolation: isolate;
  touch-action: none;
  user-select: none;
}

.ld-venue-map-dialog__content :deep(.org-venue-map__tile) {
  position: absolute;
  width: 256px;
  height: 256px;
  max-width: none;
  pointer-events: none;
  user-select: none;
}

.ld-venue-map-dialog__content :deep(.org-venue-map__marker) {
  position: absolute;
  z-index: 2;
  width: 30px;
  height: 30px;
  transform: translate(-50%, -50%) rotate(-45deg);
  border: 2px solid var(--surface-1);
  border-radius: 50% 50% 50% 0;
  padding: 0;
  background: var(--color-accent);
  box-shadow: 0 2px 8px rgba(10, 13, 14, .42);
  cursor: default;
}

.ld-venue-map-dialog__content :deep(.org-venue-map__marker span) {
  position: absolute;
  inset: 7px;
  border-radius: 50%;
  background: var(--surface-1);
}

.ld-venue-map-dialog__content :deep(.org-venue-map__controls) {
  position: absolute;
  z-index: 4;
  inset-block-start: 10px;
  inset-inline-end: 10px;
  display: grid;
  gap: 5px;
}

.ld-venue-map-dialog__content :deep(.org-venue-map__controls button) {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid var(--border-strong);
  border-radius: 7px;
  padding: 6px;
  background: var(--surface-1);
  color: var(--text-primary);
  box-shadow: 0 2px 7px rgba(16, 18, 21, .16);
  cursor: pointer;
}

.ld-venue-map-dialog__content :deep(.org-venue-map__controls button:disabled) {
  opacity: .55;
  cursor: default;
}

.ld-venue-map-dialog__content :deep(.org-venue-map__controls svg) {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
}

.ld-venue-map-dialog__content :deep(.org-venue-map__attribution) {
  position: absolute;
  z-index: 3;
  inset-block-end: 4px;
  inset-inline-end: 5px;
  border: 1px solid var(--border-subtle);
  border-radius: 3px;
  padding: 3px 5px;
  background: var(--surface-1);
  color: var(--text-secondary);
  font-size: 9px;
  text-decoration: none;
}

.ld-venue-map-dialog__content :deep(.org-venue-map__attribution:hover) {
  color: var(--color-accent);
}

.ld-venue-map-dialog__empty {
  display: grid;
  min-height: 220px;
  align-content: center;
  justify-items: center;
  gap: 9px;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 24px;
  background: var(--surface-2);
  color: var(--text-secondary);
  text-align: center;
}

.ld-venue-map-dialog__empty :deep(.ld-icon) {
  width: 27px;
  height: 27px;
  color: var(--color-accent);
}

.ld-venue-map-dialog__empty p {
  margin: 0;
  font-size: 13px;
}

.ld-venue-map-dialog__coordinates {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
}

.ld-venue-map-dialog__coordinates > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
  padding: 10px 12px;
  background: var(--surface-2);
}

.ld-venue-map-dialog__coordinates dt {
  color: var(--text-secondary);
  font-size: 11px;
}

.ld-venue-map-dialog__coordinates dd {
  margin: 0;
  color: var(--text-primary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 600px) {
  .ld-venue-map-dialog__backdrop {
    padding: 12px;
  }

  .ld-venue-map-dialog__panel {
    max-height: calc(100dvh - 24px);
    border-radius: 10px;
  }

  .ld-venue-map-dialog__header {
    gap: 10px;
    padding: 16px 16px 12px;
  }

  .ld-venue-map-dialog__identity h2 {
    font-size: 17px;
  }

  .ld-venue-map-dialog__content {
    gap: 9px;
    padding: 0 16px 16px;
  }

  .ld-venue-map-dialog__content :deep(.org-venue-map) {
    height: 54vh;
    min-height: 260px;
  }

  .ld-venue-map-dialog__coordinates {
    grid-template-columns: 1fr;
    gap: 7px;
  }
}
</style>
