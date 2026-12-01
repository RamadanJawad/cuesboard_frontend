<script setup>
import { useI18n } from 'vue-i18n';
import { applyLocale } from '../../i18n';

const { locale, t } = useI18n();
</script>

<template>
  <label class="ca-language" :aria-label="t('language.label')">
    <span aria-hidden="true">{{ locale === 'ar' ? 'ع' : 'EN' }}</span>
    <select :value="locale" @change="applyLocale($event.target.value)">
      <option value="en">{{ t('language.english') }}</option>
      <option value="ar">{{ t('language.arabic') }}</option>
    </select>
  </label>
</template>
