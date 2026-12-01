<script setup>
import { useI18n } from 'vue-i18n';

defineProps({ organizer: { type: Object, required: true }, venueCount: { type: Number, default: 0 }, overviewIcons: { type: Boolean, default: false } });
const { t } = useI18n();
</script>

<template>
  <section class="org-summary">
    <div class="org-summary__logo" aria-hidden="true">
      <img v-if="organizer.logo" :src="organizer.logo" alt="">
      <svg v-else class="org-icon"><use href="#org-building" /></svg>
    </div>
    <div class="org-summary__identity">
      <h2><bdi dir="auto">{{ organizer.name }}</bdi><svg v-if="organizer.verified" class="org-icon org-summary__verified" :aria-label="t('organizer.common.verified')"><use href="#org-certified" /></svg></h2>
      <span class="org-summary__official"><svg class="org-icon" aria-hidden="true"><use :href="overviewIcons ? '#org-award' : '#i-trophy'" /></svg>{{ t('organizer.common.official') }}</span>
    </div>
    <div class="org-summary__metrics">
      <div><svg class="org-icon" aria-hidden="true"><use :href="overviewIcons ? '#org-trophy' : '#i-trophy'" /></svg><span><b>{{ organizer.competitionCount }}</b><small>{{ t('organizer.common.competitions') }}</small></span></div>
      <div><svg class="org-icon" aria-hidden="true"><use :href="overviewIcons ? '#org-pin' : '#i-pin'" /></svg><span><b>{{ venueCount }}</b><small>{{ t('organizer.common.venues') }}</small></span></div>
      <div><svg class="org-icon" aria-hidden="true"><use :href="overviewIcons ? '#org-calendar' : '#i-calendar'" /></svg><span><b>{{ organizer.established }}</b><small>{{ t('organizer.common.establishedLabel') }}</small></span></div>
    </div>
    <RouterLink class="org-button org-button--outline org-summary__public" :to="{ name: 'organizer-edit' }"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>{{ t('organizer.editProfileLabel') }}</RouterLink>
  </section>
</template>

<style scoped>
.org-overview .org-summary__logo {
  position: relative;
  overflow: hidden;
}

.org-overview .org-summary__logo img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
</style>
