<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import PlayerProfileCard from './PlayerProfileCard.vue';

const props = defineProps({
  draft: { type: Object, required: true },
  profile: { type: Object, required: true },
  country: { type: Object, default: null },
});
const { t } = useI18n();
const previewPlayer = computed(() => ({
  ...props.profile,
  ...props.draft,
  name: props.draft.name || props.profile.name,
  countryCode: props.draft.countryCode || props.profile.countryCode,
  country: props.country?.name || props.draft.country || props.profile.country || '',
  countryFlagEmoji: props.country?.flagEmoji || props.profile.countryFlagEmoji || '',
  image: props.draft.image || props.profile.image,
  imagePosition: props.profile.imagePosition,
  coverImage: props.draft.coverImage || props.profile.heroImage,
}));
</script>

<template>
  <aside class="pe-preview-panel pe-panel" :aria-label="t('editProfile.preview')">
    <header class="pe-section-heading"><h2>{{ t('editProfile.preview') }}</h2><p>{{ t('editProfile.previewHelp') }}</p></header>
    <PlayerProfileCard :player="previewPlayer" />
  </aside>
</template>
