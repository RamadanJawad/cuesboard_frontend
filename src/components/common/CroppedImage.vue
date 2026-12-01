<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { imageCropLayout, normalizeImageCrop } from '../../utils/imageCrop';

const props = defineProps({
  src: { type: String, default: '' },
  alt: { type: String, default: '' },
  crop: { type: Object, default: null },
  position: { type: String, default: '' },
});

const image = ref(null);
const frame = ref({ width: 0, height: 0 });
let resizeObserver;

const style = computed(() => {
  if (!props.crop && props.position) {
    return {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      maxWidth: 'none',
      objectFit: 'cover',
      objectPosition: props.position,
      pointerEvents: 'none',
    };
  }

  const layout = imageCropLayout(
    image.value?.naturalWidth,
    image.value?.naturalHeight,
    frame.value.width,
    frame.value.height,
    normalizeImageCrop(props.crop),
  );

  if (!layout) {
    return {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      maxWidth: 'none',
      objectFit: 'cover',
      pointerEvents: 'none',
    };
  }

  return {
    position: 'absolute',
    left: `${layout.left}px`,
    top: `${layout.top}px`,
    width: `${layout.width}px`,
    height: `${layout.height}px`,
    maxWidth: 'none',
    objectFit: 'fill',
    pointerEvents: 'none',
  };
});

function measureFrame() {
  const parent = image.value?.parentElement;
  if (!parent) return;
  frame.value = { width: parent.clientWidth, height: parent.clientHeight };
}

onMounted(async () => {
  await nextTick();
  measureFrame();
  if (image.value?.parentElement && 'ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(measureFrame);
    resizeObserver.observe(image.value.parentElement);
  }
});

watch(() => props.src, async () => {
  await nextTick();
  measureFrame();
});

onBeforeUnmount(() => resizeObserver?.disconnect());
</script>

<template>
  <img ref="image" :src="src" :alt="alt" :style="style" @load="measureFrame">
</template>
