<script setup>
const props = defineProps({ activeStep: { type: Number, required: true }, completion: { type: Array, required: true }, steps: { type: Array, required: true }, creationMode: { type: String, default: 'normal' } });
defineEmits(['go']);
function stepSubtitle(key) {
  return props.creationMode === 'quick' ? `createTournament.quickSteps.${key}` : `createTournament.steps.${key}Sub`;
}
</script>

<template>
  <aside class="ct-stepper">
    <ol>
      <li v-for="(step, index) in steps" :key="step" :class="{ active: activeStep === index + 1, complete: completion[index], reachable: index + 1 <= activeStep }">
        <button type="button" :disabled="index + 1 > activeStep" @click="$emit('go', index + 1)"><span>{{ completion[index] && index + 1 < activeStep ? '✓' : index + 1 }}</span><b>{{ $t(`createTournament.steps.${step}`) }}</b><small>{{ $t(stepSubtitle(step)) }}</small></button>
      </li>
    </ol>
    <article class="ct-tip"><svg class="ct-icon"><use href="#h-ball" /></svg><div><b>{{ $t('createTournament.proTip') }}</b><p><slot /></p></div></article>
  </aside>
</template>
