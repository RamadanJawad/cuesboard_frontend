<script setup>
const props = defineProps({ completion: { type: Array, required: true }, activeStep: { type: Number, required: true }, steps: { type: Array, required: true }, creationMode: { type: String, default: 'normal' } });
function stepSubtitle(key) {
  return props.creationMode === 'quick' ? `createTournament.quickSteps.${key}` : `createTournament.steps.${key}Sub`;
}
</script>
<template>
  <article class="ct-checklist">
    <header><div><svg class="ct-icon"><use href="#i-check" /></svg><span><b>{{ $t('createTournament.checklist') }}</b></span></div><strong>{{ completion.filter(Boolean).length }}/{{ steps.length }}</strong></header>
    <ul><li v-for="(item,index) in steps" :key="item" :class="{ complete: completion[index], current: activeStep === index + 1 }"><i>{{ completion[index] ? '✓' : index + 1 }}</i><span><b>{{ $t(`createTournament.steps.${item}`) }}</b><small>{{ $t(stepSubtitle(item)) }}</small></span></li></ul>
  </article>
</template>
