<script setup>
const props = defineProps({ modelValue: { type: Object, default: () => ({}) } });
const emit = defineEmits(['update:modelValue']);
const fields = ['website', 'facebook', 'instagram', 'youtube'];
function update(field, value) {
  emit('update:modelValue', { ...props.modelValue, [field]: value });
}
</script>
<template>
  <div class="ct-fields ct-fields--two ct-social-fields">
    <label v-for="field in fields" :key="field" class="ct-field">
      <span>{{ $t(`formOptions.${field}`) }}</span>
      <input type="url" placeholder="https://" :value="modelValue[field] || ''" @input="update(field, $event.target.value)">
    </label>
  </div>
</template>
