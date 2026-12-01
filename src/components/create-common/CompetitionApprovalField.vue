<script setup>
defineProps({ modelValue: { type: [Boolean, null], default: null }, locked: { type: Boolean, default: false } });
const emit = defineEmits(['update:modelValue']);
</script>

<template>
  <div class="ct-field">
    <span>{{ $t('competitionFields.approvalRequired') }} <i>*</i></span>
    <span class="ct-segment" role="group" :aria-label="$t('competitionFields.approvalRequired')">
      <button type="button" :class="{ active: modelValue === true }" :aria-pressed="modelValue === true" :disabled="locked" @click="emit('update:modelValue', true)">{{ $t('formOptions.yes') }}</button>
      <button type="button" :class="{ active: modelValue === false }" :aria-pressed="modelValue === false" :disabled="locked" @click="emit('update:modelValue', false)">{{ $t('formOptions.no') }}</button>
    </span>
    <small v-if="locked">{{ $t('createTournament.game.approvalRequiredWithFee') }}</small>
  </div>
</template>
