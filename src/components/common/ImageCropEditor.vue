<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { DEFAULT_IMAGE_CROP, imageCropLayout, normalizeImageCrop } from '../../utils/imageCrop';

const props = defineProps({
  src: { type: String, required: true },
  initialCrop: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['preview', 'apply', 'cancel']);
const { t } = useI18n();
const image = ref(null);
const frame = ref(null);
const frameSize = ref({ width: 0, height: 0 });
const crop = ref(normalizeImageCrop(props.initialCrop));
const dragging = ref(false);
let dragStart = null;
let resizeObserver;

const layout = computed(() => imageCropLayout(
  image.value?.naturalWidth,
  image.value?.naturalHeight,
  frameSize.value.width,
  frameSize.value.height,
  crop.value,
));
const imageStyle = computed(() => layout.value ? {
  left: `${layout.value.left}px`,
  top: `${layout.value.top}px`,
  width: `${layout.value.width}px`,
  height: `${layout.value.height}px`,
} : {});

function measureFrame() {
  if (!frame.value) return;
  frameSize.value = { width: frame.value.clientWidth, height: frame.value.clientHeight };
}

function emitPreview() {
  emit('preview', normalizeImageCrop(crop.value));
}

function startDrag(event) {
  if (event.button !== undefined && event.button !== 0) return;
  measureFrame();
  const currentLayout = layout.value;
  if (!currentLayout) return;
  event.preventDefault();
  dragging.value = true;
  dragStart = {
    x: event.clientX,
    y: event.clientY,
    crop: { ...crop.value },
    rangeX: Math.max(0, currentLayout.width - frameSize.value.width),
    rangeY: Math.max(0, currentLayout.height - frameSize.value.height),
  };
  frame.value?.setPointerCapture?.(event.pointerId);
}

function moveDrag(event) {
  if (!dragging.value || !dragStart) return;
  crop.value = normalizeImageCrop({
    ...dragStart.crop,
    x: dragStart.crop.x - (dragStart.rangeX ? (event.clientX - dragStart.x) / dragStart.rangeX : 0),
    y: dragStart.crop.y - (dragStart.rangeY ? (event.clientY - dragStart.y) / dragStart.rangeY : 0),
  });
  emitPreview();
}

function endDrag(event) {
  dragging.value = false;
  dragStart = null;
  if (frame.value?.hasPointerCapture?.(event.pointerId)) frame.value.releasePointerCapture(event.pointerId);
}

function setZoom(event) {
  crop.value = normalizeImageCrop({ ...crop.value, zoom: Number(event.target.value) });
  emitPreview();
}

function reset() {
  crop.value = { ...DEFAULT_IMAGE_CROP };
  emitPreview();
}

function cancel() {
  emit('cancel');
}

function apply() {
  emit('apply', normalizeImageCrop(crop.value));
}

function onKeydown(event) {
  if (event.key === 'Escape') cancel();
}

watch(() => props.initialCrop, (value) => {
  crop.value = normalizeImageCrop(value);
}, { deep: true });

onMounted(() => {
  measureFrame();
  if (frame.value && 'ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(measureFrame);
    resizeObserver.observe(frame.value);
  }
  window.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <div class="image-crop-editor" @click.self="cancel">
    <section class="image-crop-editor__dialog" role="dialog" aria-modal="true" :aria-label="t('imageCrop.title')">
      <header class="image-crop-editor__header">
        <div>
          <h2>{{ t('imageCrop.title') }}</h2>
          <p>{{ t('imageCrop.help') }}</p>
        </div>
        <button class="image-crop-editor__close" type="button" :aria-label="t('common.actions.close')" @click="cancel">×</button>
      </header>

      <div
        ref="frame"
        class="image-crop-editor__frame"
        :class="{ 'is-dragging': dragging }"
        :aria-label="t('imageCrop.frameLabel')"
        @pointerdown="startDrag"
        @pointermove="moveDrag"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @lostpointercapture="endDrag"
      >
        <img ref="image" :src="src" alt="" draggable="false" :style="imageStyle" @load="measureFrame">
        <span class="image-crop-editor__hint">{{ t('imageCrop.dragHint') }}</span>
      </div>

      <label class="image-crop-editor__zoom">
        <span>{{ t('imageCrop.zoom') }}</span>
        <input type="range" min="1" max="3" step="0.01" :value="crop.zoom" :aria-label="t('imageCrop.zoom')" @input="setZoom">
        <output>{{ crop.zoom.toFixed(1) }}×</output>
      </label>

      <footer class="image-crop-editor__actions">
        <button class="image-crop-editor__reset" type="button" @click="reset">{{ t('imageCrop.reset') }}</button>
        <span></span>
        <button class="image-crop-editor__cancel" type="button" @click="cancel">{{ t('imageCrop.cancel') }}</button>
        <button class="image-crop-editor__apply" type="button" @click="apply">{{ t('imageCrop.apply') }}</button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.image-crop-editor { position: fixed; z-index: 1200; inset: 0; display: grid; place-items: center; overflow-y: auto; padding: 20px; background: rgba(8, 10, 12, .72); backdrop-filter: blur(7px); }
.image-crop-editor__dialog { width: min(720px, 100%); max-height: min(92vh, 860px); overflow-y: auto; border: 1px solid var(--border-strong, #b49b78); border-radius: 16px; padding: clamp(16px, 3vw, 24px); background: var(--surface-1, #fffdfa); color: var(--text-primary, #241b12); box-shadow: 0 24px 72px rgba(0, 0, 0, .36); }
.image-crop-editor__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
.image-crop-editor__header h2 { margin: 0; font-size: clamp(18px, 3vw, 24px); line-height: 1.2; }
.image-crop-editor__header p { margin: 5px 0 0; color: var(--text-secondary, #514230); font-size: 13px; line-height: 1.45; }
.image-crop-editor__close { width: 34px; height: 34px; flex: 0 0 34px; border: 1px solid var(--border-subtle, #d7c5aa); border-radius: 50%; background: transparent; color: inherit; font-size: 22px; line-height: 1; }
.image-crop-editor__frame { width: 100%; aspect-ratio: 40 / 21; position: relative; overflow: hidden; touch-action: none; border: 1px solid var(--border-strong, #b49b78); border-radius: 10px; background: #101416; cursor: grab; }
.image-crop-editor__frame.is-dragging { cursor: grabbing; }
.image-crop-editor__frame img { position: absolute; max-width: none; user-select: none; pointer-events: none; }
.image-crop-editor__hint { position: absolute; inset-inline-start: 12px; bottom: 12px; border: 1px solid rgba(255,255,255,.24); border-radius: 999px; padding: 6px 10px; background: rgba(8,10,12,.68); color: #fff; font-size: 11px; pointer-events: none; }
.image-crop-editor__zoom { display: grid; grid-template-columns: auto minmax(0,1fr) 44px; align-items: center; gap: 12px; margin-top: 18px; font-size: 13px; font-weight: 700; }
.image-crop-editor__zoom input { width: 100%; accent-color: var(--accent-primary); }
.image-crop-editor__zoom output { color: var(--text-secondary, #514230); font-variant-numeric: tabular-nums; text-align: end; }
.image-crop-editor__actions { display: flex; align-items: center; gap: 9px; margin-top: 20px; }
.image-crop-editor__actions span { flex: 1; }
.image-crop-editor__actions button { min-height: 38px; border: 1px solid var(--border-strong, #b49b78); border-radius: 8px; padding: 0 14px; background: transparent; color: var(--text-primary, #241b12); font: inherit; font-size: 12px; font-weight: 750; }
.image-crop-editor__actions .image-crop-editor__apply { border-color: var(--accent-border); background: var(--accent-primary); color: #fffdfa; }
@media (max-width: 520px) { .image-crop-editor { padding: 12px; }.image-crop-editor__dialog { border-radius: 12px; padding: 14px; }.image-crop-editor__header p { font-size: 12px; }.image-crop-editor__zoom { grid-template-columns: 1fr auto; gap: 7px 12px; }.image-crop-editor__zoom input { grid-column: 1 / -1; grid-row: 2; }.image-crop-editor__zoom output { grid-column: 2; grid-row: 1; }.image-crop-editor__actions { flex-wrap: wrap; }.image-crop-editor__actions span { flex-basis: 100%; order: 1; }.image-crop-editor__actions .image-crop-editor__cancel { margin-inline-start: auto; } }
</style>
