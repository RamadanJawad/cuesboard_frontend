<script setup>
import { useI18n } from 'vue-i18n';
const props = defineProps({completion:Array,activeStep:Number,creationMode:{type:String,default:'normal'}});
const { t } = useI18n();
const items=['basic','game','schedule','venues','additional','review'];
const stepDescription = (step) => {
  const quickDescription = props.creationMode === 'quick' && ['basic', 'schedule', 'additional'].includes(step);
  return t(`createLeague.steps.${step}.${quickDescription ? 'quickSub' : 'sub'}`);
};
</script>
<template><article class="ct-checklist cl-checklist"><header><div><svg class="ct-icon"><use href="#i-check"/></svg><span><b>{{ t('createLeague.checklist') }}</b></span></div><strong>{{ completion.filter(Boolean).length }}/6</strong></header><ul><li v-for="(item,index) in items" :key="item" :class="{complete:completion[index],current:activeStep===index+1}"><i>{{ completion[index]?'✓':index+1 }}</i><span><b>{{ t(`createLeague.steps.${item}.title`) }}</b><small>{{ stepDescription(item) }}</small></span></li></ul></article></template>
