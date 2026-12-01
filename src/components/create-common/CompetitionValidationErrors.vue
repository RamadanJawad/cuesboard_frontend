<script setup>
defineProps({
  errors: { type: Object, default: () => ({}) },
  message: { type: String, default: '' },
});
</script>

<template>
  <div v-if="message || Object.keys(errors).length" class="ct-validation-errors" role="alert" aria-live="assertive">
    <p v-if="message" class="ct-validation-errors__message">{{ message }}</p>
    <p v-for="(message, field) in errors" :key="field"><strong>{{ String(field).replace(/[._\[\]]+/g, ' ') }}:</strong> {{ message }}</p>
  </div>
</template>

<style scoped>
.ct-validation-errors { display: grid; gap: 6px; margin: 0 0 18px; padding: 12px 14px; border: 1px solid var(--danger, #b42318); border-radius: 10px; color: var(--danger, #b42318); background: color-mix(in srgb, var(--danger, #b42318) 7%, var(--surface-1, #fff)); }
.ct-validation-errors p { margin: 0; font-size: .9rem; }
.ct-validation-errors__message { font-weight: 700; }
</style>
