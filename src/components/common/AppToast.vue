<script setup>
defineProps({
  message: {
    type: String,
    default: '',
  },
  toastClass: {
    type: String,
    default: 'toast',
  },
  showIcon: {
    type: Boolean,
    default: false,
  },
});
</script>

<template>
  <Transition name="toast">
    <div v-if="message" :class="toastClass" role="status" aria-live="polite">
      <svg v-if="showIcon" class="icon"><use href="#i-check"/></svg>
      {{ message }}
    </div>
  </Transition>
</template>
