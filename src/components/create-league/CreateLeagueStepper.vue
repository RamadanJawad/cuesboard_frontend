<script setup>
import { useI18n } from 'vue-i18n';
const props = defineProps({
  activeStep: Number,
  completion: Array,
  steps: { type: Array, default: () => ['basic', 'game', 'schedule', 'venues', 'additional', 'review'] },
  creationMode: { type: String, default: 'normal' },
});
defineEmits(['go']);
const { t } = useI18n();
const stepDescription = (step) => {
  const quickDescription = props.creationMode === 'quick' && ['basic', 'schedule', 'additional'].includes(step);
  return t(`createLeague.steps.${step}.${quickDescription ? 'quickSub' : 'sub'}`);
};
</script>
<template><aside class="ct-stepper cl-stepper"><ol><li v-for="(step,index) in steps" :key="step" :class="{active:activeStep===index+1,complete:completion[index],reachable:index+1<=activeStep}"><button type="button" :disabled="index+1>activeStep" @click="$emit('go',index+1)"><span>{{ completion[index]&&index+1<activeStep?'✓':index+1 }}</span><b>{{ t(`createLeague.steps.${step}.title`) }}</b><small>{{ stepDescription(step) }}</small></button></li></ol><article class="ct-tip"><svg class="ct-icon"><use href="#h-ball"/></svg><div><b>{{ t('createLeague.proTip') }}</b><p><slot/></p></div></article></aside></template>
