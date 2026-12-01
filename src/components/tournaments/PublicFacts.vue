<script setup>
import PublicIcon from './PublicIcon.vue';
defineProps({ rows: { type: Array, default: () => [] } });
</script>
<template>
  <dl class="tp-facts">
    <div v-for="row in rows" :key="row.label" :class="{ 'tp-facts__payment-row': row.paymentMethods?.length }">
      <dt><PublicIcon v-if="row.icon" :name="row.icon" />{{ row.label }}</dt>
      <dd v-if="row.paymentMethods?.length" class="tp-payment-methods">
        <span v-for="method in row.paymentMethods" :key="method.id" class="tp-payment-method">
          <PublicIcon :name="method.icon" />{{ method.label }}
        </span>
      </dd>
      <dd v-else><a v-if="row.href" :href="row.href">{{ row.value }}</a><template v-else>{{ row.value }}</template></dd>
    </div>
  </dl>
</template>
