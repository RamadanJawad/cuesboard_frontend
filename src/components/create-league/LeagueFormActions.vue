<script setup>import { useI18n } from 'vue-i18n'; defineProps({step:Number,canContinue:Boolean,submitting:Boolean,editing:Boolean});defineEmits(['save','back','continue','publish']);const { t } = useI18n();</script>
<template>
  <footer class="ct-actions">
    <button v-if="step === 6 && !editing" class="ct-quiet" type="button" :disabled="submitting" @click="$emit('save')"><svg class="ct-icon"><use href="#i-bookmark"/></svg>{{ t('createLeague.saveDraft') }}</button>
    <span v-else aria-hidden="true"></span>
    <div>
      <button v-if="step>1" class="ct-quiet" type="button" :disabled="submitting" @click="$emit('back')">← {{ t('createLeague.backAction') }}</button>
      <button class="ct-primary" :disabled="!canContinue||submitting" type="button" @click="step===6?$emit('publish'):$emit('continue')">{{ step===6?(editing?t('organizer.common.save'):t('createLeague.publish')):t('createLeague.continue') }} <svg class="ct-icon"><use :href="editing && step===6 ? '#i-check' : '#i-arrow'"/></svg></button>
    </div>
  </footer>
</template>
