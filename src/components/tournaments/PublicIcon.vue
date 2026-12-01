<script setup>
defineProps({ name: { type: String, required: true } });
</script>
<template><svg class="tp-icon" aria-hidden="true"><use :href="`#${name}`" /></svg></template>
