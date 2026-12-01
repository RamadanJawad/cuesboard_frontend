<script setup>
import { ref } from 'vue';
import CompetitionShareLink from '../common/CompetitionShareLink.vue';

defineProps({
  actions: { type: Array, default: () => [] },
  moreLabel: { type: String, default: '' },
  moreActions: { type: Array, default: () => [] },
  shareType: { type: String, default: '' },
  shareId: { type: [String, Number], default: '' },
  shareTitle: { type: String, default: '' },
});
const emit = defineEmits(['action', 'copied']);
const moreOpen = ref(false);

function selectAction(key) {
  moreOpen.value = false;
  emit('action', key);
}
</script>

<template>
  <div class="org-tour-actions org-tour-detail-actions org-shared-action-bar">
    <template v-for="item in actions" :key="item.key">
      <RouterLink v-if="item.to" class="org-button" :class="`org-button--${item.variant || 'outline'}`" :to="item.to">
        <svg class="org-icon" :class="{ 'org-gold': item.variant !== 'gold' }" aria-hidden="true"><use :href="`#${item.icon}`" /></svg>{{ item.label }}
      </RouterLink>
      <button v-else class="org-button" :class="`org-button--${item.variant || 'outline'}`" type="button" :disabled="item.disabled" @click="selectAction(item.key)">
        <svg class="org-icon" :class="{ 'org-gold': item.variant !== 'gold' }" aria-hidden="true"><use :href="`#${item.icon}`" /></svg>{{ item.label }}
      </button>
    </template>
    <CompetitionShareLink
      v-if="shareType && shareId"
      :competition-type="shareType"
      :id="shareId"
      :title="shareTitle"
      button-class="org-button org-button--outline"
      @copied="emit('copied')"
    />
    <div v-if="moreActions.length" class="org-more-wrap">
      <button class="org-button org-button--outline" type="button" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen"><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-dots" /></svg>{{ moreLabel }}<svg class="org-icon org-more-chevron" aria-hidden="true"><use href="#org-chevron-down" /></svg></button>
      <div v-if="moreOpen" class="org-more-menu"><button v-for="item in moreActions" :key="item.key" type="button" @click="selectAction(item.key)">{{ item.label }}</button></div>
    </div>
  </div>
</template>
