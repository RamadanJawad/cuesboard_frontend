<script setup>
defineProps({
  items: { type: Array, required: true },
  activeKey: { type: String, required: true },
  ariaLabel: { type: String, required: true },
});
</script>

<template>
  <nav class="org-management-nav org-competition-workspace-nav" :aria-label="ariaLabel">
    <RouterLink
      v-for="item in items"
      :key="item.key"
      :to="item.to"
      :class="{ active: activeKey === item.key }"
      :aria-current="activeKey === item.key ? 'page' : undefined"
    >
      {{ item.label }}
    </RouterLink>
  </nav>
</template>
