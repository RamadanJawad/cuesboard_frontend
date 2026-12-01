<script setup>
defineProps({ modelValue: { type: String, default: '' } });
const emit = defineEmits(['update:modelValue']);
</script>

<template>
  <label class="ct-field ct-field--wide ct-field--textarea">
    <span>{{ $t('competitionFields.rules') }} <i>*</i></span>
    <textarea maxlength="20000" :value="modelValue" @input="emit('update:modelValue', $event.target.value)"></textarea>
    <small>{{ modelValue.length }}/20000</small>
  </label>
</template>
