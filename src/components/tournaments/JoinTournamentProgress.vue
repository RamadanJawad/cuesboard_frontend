<script setup>
import { computed } from 'vue';

const props = defineProps({
  currentStep: { type: Number, default: 2 },
  firstStepKey: { type: String, default: 'tournament' },
  thirdStepKey: { type: String, default: 'confirm' },
});

const progressSteps = computed(() => [
  { number: 1, key: props.firstStepKey },
  { number: 2, key: 'playerInfo' },
  { number: 3, key: props.thirdStepKey },
].map((step) => ({
  ...step,
  state: step.number < props.currentStep ? 'complete' : step.number === props.currentStep ? 'active' : 'inactive',
})));
</script>

<template>
  <section class="jt-progress" :aria-label="$t('join.progressLabel')">
    <div class="app-container jt-progress__scroll">
      <ol>
        <li v-for="step in progressSteps" :key="step.number" :class="`is-${step.state}`">
          <span class="jt-progress__number" aria-hidden="true">
            <svg v-if="step.state === 'complete'" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" /></svg>
            <b v-else>{{ step.number }}</b>
          </span>
          <span class="jt-progress__copy">
            <strong>{{ step.number }}. {{ $t(`join.steps.${step.key}`) }}</strong>
            <small>{{ $t(`join.steps.${step.key}Sub`) }}</small>
          </span>
        </li>
      </ol>
    </div>
  </section>
</template>
