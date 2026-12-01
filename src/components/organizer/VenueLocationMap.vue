<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';

const props = defineProps({
  lat: { type: Number, default: null },
  lng: { type: Number, default: null },
  defaultCenterLat: { type: Number, default: null },
  defaultCenterLng: { type: Number, default: null },
  centerRequest: { type: Number, default: 0 },
  readonly: { type: Boolean, default: false },
  ariaLabel: { type: String, required: true },
  markerLabel: { type: String, required: true },
  zoomInLabel: { type: String, required: true },
  zoomOutLabel: { type: String, required: true },
  hint: { type: String, required: true },
});
const emit = defineEmits(['update:location']);

const MIN_ZOOM = 4;
const MAX_ZOOM = 19;
const DEFAULT_ZOOM = 15;
const TILE_SIZE = 256;
const DEFAULT_CENTER = { lat: 0, lng: 0 };
const mapElement = ref(null);
const dimensions = reactive({ width: 0, height: 0 });
const zoom = ref(DEFAULT_ZOOM);
const center = ref(coordinatesAreValid(props.lat, props.lng)
  ? { lat: props.lat, lng: props.lng }
  : coordinatesAreValid(props.defaultCenterLat, props.defaultCenterLng)
    ? { lat: props.defaultCenterLat, lng: props.defaultCenterLng }
    : DEFAULT_CENTER);
const draggingMarker = ref(false);
const draggingMap = ref(false);
const sizeObserver = ref(null);
let lastEmittedKey = '';
let dragStart = null;
let didPan = false;
let suppressNextMapClick = false;

function coordinatesAreValid(lat, lng) {
  return lat !== null && lat !== undefined && lat !== '' && lng !== null && lng !== undefined && lng !== ''
    && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
    && Number(lat) >= -90 && Number(lat) <= 90 && Number(lng) >= -180 && Number(lng) <= 180;
}

function project({ lat, lng }, zoomLevel = zoom.value) {
  const boundedLat = Math.max(-85.05112878, Math.min(85.05112878, Number(lat)));
  const scale = TILE_SIZE * 2 ** zoomLevel;
  const sin = Math.sin(boundedLat * Math.PI / 180);
  return {
    x: (Number(lng) + 180) / 360 * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

function unproject({ x, y }, zoomLevel = zoom.value) {
  const scale = TILE_SIZE * 2 ** zoomLevel;
  const lng = x / scale * 360 - 180;
  const n = Math.PI - 2 * Math.PI * y / scale;
  const lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: Math.max(-90, Math.min(90, lat)), lng: Math.max(-180, Math.min(180, lng)) };
}

const centerPixel = computed(() => project(center.value));
const tiles = computed(() => {
  const { width, height } = dimensions;
  if (!width || !height) return [];
  const pixel = centerPixel.value;
  const tileCount = 2 ** zoom.value;
  const minX = Math.floor((pixel.x - width / 2) / TILE_SIZE) - 1;
  const maxX = Math.floor((pixel.x + width / 2) / TILE_SIZE) + 1;
  const minY = Math.max(0, Math.floor((pixel.y - height / 2) / TILE_SIZE) - 1);
  const maxY = Math.min(tileCount - 1, Math.floor((pixel.y + height / 2) / TILE_SIZE) + 1);
  const result = [];
  for (let y = minY; y <= maxY; y += 1) {
    for (let rawX = minX; rawX <= maxX; rawX += 1) {
      const x = ((rawX % tileCount) + tileCount) % tileCount;
      result.push({
        key: `${zoom.value}/${rawX}/${y}`,
        src: `https://tile.openstreetmap.org/${zoom.value}/${x}/${y}.png`,
        left: rawX * TILE_SIZE - pixel.x + width / 2,
        top: y * TILE_SIZE - pixel.y + height / 2,
      });
    }
  }
  return result;
});

const markerPosition = computed(() => {
  if (!coordinatesAreValid(props.lat, props.lng) || !dimensions.width || !dimensions.height) return null;
  const point = project({ lat: props.lat, lng: props.lng });
  return {
    left: point.x - centerPixel.value.x + dimensions.width / 2,
    top: point.y - centerPixel.value.y + dimensions.height / 2,
  };
});

function measure() {
  if (!mapElement.value) return;
  const rect = mapElement.value.getBoundingClientRect();
  dimensions.width = rect.width;
  dimensions.height = rect.height;
}

function pointerCoordinates(event) {
  const rect = mapElement.value.getBoundingClientRect();
  const x = centerPixel.value.x + event.clientX - rect.left - dimensions.width / 2;
  const y = centerPixel.value.y + event.clientY - rect.top - dimensions.height / 2;
  return unproject({ x, y });
}

function chooseLocation(event) {
  if (suppressNextMapClick) {
    suppressNextMapClick = false;
    return;
  }
  if (props.readonly || draggingMarker.value || draggingMap.value) return;
  sendLocation(pointerCoordinates(event));
}

function beginMapPan(event) {
  if (event.button !== 0 || event.target.closest('button, a')) return;
  draggingMap.value = true;
  didPan = false;
  dragStart = { x: event.clientX, y: event.clientY, center: { ...centerPixel.value } };
  event.currentTarget.setPointerCapture(event.pointerId);
}

function beginMarkerDrag(event) {
  if (props.readonly) return;
  event.preventDefault();
  event.stopPropagation();
  draggingMarker.value = true;
  event.currentTarget.setPointerCapture(event.pointerId);
}

function handlePointerMove(event) {
  if (draggingMarker.value) {
    sendLocation(pointerCoordinates(event));
    return;
  }
  if (!draggingMap.value || !dragStart) return;
  const deltaX = event.clientX - dragStart.x;
  const deltaY = event.clientY - dragStart.y;
  if (Math.abs(deltaX) + Math.abs(deltaY) > 3) didPan = true;
  center.value = unproject({ x: dragStart.center.x - deltaX, y: dragStart.center.y - deltaY });
}

function finishPointerInteraction(event) {
  if (draggingMap.value) {
    draggingMap.value = false;
    if (didPan) suppressNextMapClick = true;
    if (mapElement.value?.hasPointerCapture(event.pointerId)) mapElement.value.releasePointerCapture(event.pointerId);
  }
  draggingMarker.value = false;
  dragStart = null;
}

function cancelPointerInteraction() {
  draggingMap.value = false;
  draggingMarker.value = false;
  suppressNextMapClick = false;
  dragStart = null;
}

function zoomIn() {
  zoom.value = Math.min(MAX_ZOOM, zoom.value + 1);
}

function zoomOut() {
  zoom.value = Math.max(MIN_ZOOM, zoom.value - 1);
}

function zoomWithWheel(event) {
  if (event.deltaY < 0) zoomIn();
  else if (event.deltaY > 0) zoomOut();
}

function sendLocation(location) {
  const normalized = { lat: Number(location.lat.toFixed(6)), lng: Number(location.lng.toFixed(6)) };
  lastEmittedKey = `${normalized.lat}:${normalized.lng}`;
  emit('update:location', normalized);
}

watch(() => [props.lat, props.lng, props.centerRequest, props.defaultCenterLat, props.defaultCenterLng], ([lat, lng, centerRequest, defaultCenterLat, defaultCenterLng], previous = []) => {
  const defaultCenterChanged = defaultCenterLat !== previous[3] || defaultCenterLng !== previous[4];
  if (centerRequest !== previous[2] || defaultCenterChanged) {
    lastEmittedKey = '';
    zoom.value = DEFAULT_ZOOM;
    if (coordinatesAreValid(lat, lng)) center.value = { lat: Number(lat), lng: Number(lng) };
    else if (coordinatesAreValid(defaultCenterLat, defaultCenterLng)) center.value = { lat: Number(defaultCenterLat), lng: Number(defaultCenterLng) };
    else if ((lat === null || lat === undefined || lat === '') && (lng === null || lng === undefined || lng === '')) center.value = DEFAULT_CENTER;
    return;
  }
  if (!coordinatesAreValid(lat, lng)) return;
  const key = `${Number(lat)}:${Number(lng)}`;
  if (key === lastEmittedKey) {
    lastEmittedKey = '';
    return;
  }
  center.value = { lat: Number(lat), lng: Number(lng) };
});

onMounted(() => {
  measure();
  sizeObserver.value = new ResizeObserver(measure);
  if (mapElement.value) sizeObserver.value.observe(mapElement.value);
});

onBeforeUnmount(() => sizeObserver.value?.disconnect());
</script>

<template>
  <div
    ref="mapElement"
    class="org-venue-map"
    :class="{ 'is-readonly': readonly, 'is-panning': draggingMap }"
    role="group"
    :aria-label="ariaLabel"
    @pointerdown="beginMapPan"
    @pointermove="handlePointerMove"
    @pointerup="finishPointerInteraction"
    @pointercancel="cancelPointerInteraction"
    @click="chooseLocation"
    @wheel.prevent="zoomWithWheel"
  >
    <img
      v-for="tile in tiles"
      :key="tile.key"
      class="org-venue-map__tile"
      :src="tile.src"
      alt=""
      draggable="false"
      :style="{ left: `${tile.left}px`, top: `${tile.top}px` }"
    >
    <button
      v-if="markerPosition"
      class="org-venue-map__marker"
      type="button"
      :aria-label="markerLabel"
      :disabled="readonly"
      :style="{ left: `${markerPosition.left}px`, top: `${markerPosition.top}px` }"
      @pointerdown="beginMarkerDrag"
      @click.stop
    ><span></span></button>
    <span v-else class="org-venue-map__hint">{{ hint }}</span>
    <div class="org-venue-map__controls" @pointerdown.stop @click.stop>
      <button type="button" :aria-label="zoomInLabel" :disabled="zoom >= MAX_ZOOM" @click="zoomIn">
        <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 3v12M3 9h12" /></svg>
      </button>
      <button type="button" :aria-label="zoomOutLabel" :disabled="zoom <= MIN_ZOOM" @click="zoomOut">
        <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12" /></svg>
      </button>
    </div>
    <a class="org-venue-map__attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" @pointerdown.stop @click.stop>© OpenStreetMap contributors</a>
  </div>
</template>
