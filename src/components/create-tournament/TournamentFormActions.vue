<script setup>
defineProps({ step: { type: Number, required: true }, totalSteps: { type: Number, default: 6 }, submitting: Boolean, canContinue: Boolean, editing: Boolean });
defineEmits(['save', 'continue', 'publish']);
</script>
<template>
  <footer class="ct-actions">
    <button v-if="step === totalSteps && !editing" class="ct-quiet" type="button" :disabled="submitting" @click="$emit('save')">
      <svg class="ct-icon"><use href="#i-bookmark" /></svg>{{ $t('common.actions.saveAsDraft') }}
    </button>
    <span v-else aria-hidden="true"></span>
    <div>
      <button class="ct-primary" type="button" :disabled="!canContinue || submitting" @click="step === totalSteps ? $emit('publish') : $emit('continue')">
        {{ $t(editing && step === totalSteps ? 'organizer.common.save' : step === totalSteps ? 'common.actions.publish' : 'common.actions.continue') }} <svg class="ct-icon"><use :href="editing && step === totalSteps ? '#i-check' : '#i-arrow'" /></svg>
      </button>
    </div>
  </footer>
</template>
