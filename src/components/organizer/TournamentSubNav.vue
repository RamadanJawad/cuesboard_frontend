<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import OrganizerCompetitionNav from './OrganizerCompetitionNav.vue';
import { organizerCompetitionTabs } from '../../utils/organizerCompetitionRoutes.js';

const props = defineProps({
  tournamentId: { type: String, required: true },
  competitionType: { type: String, default: 'tournament' },
  format: { type: String, default: '' },
  matchesGenerated: { type: Boolean, default: false },
  registrationType: { type: String, default: '' },
});

const route = useRoute();
const isLeague = computed(() => props.competitionType === 'league');
const activeTab = computed(() => isLeague.value ? (route.meta.leagueTab || 'players') : (route.meta.tournamentTab || 'overview'));
const { t } = useI18n();
const tabs = computed(() => {
  const definitions = organizerCompetitionTabs(props.competitionType, props.registrationType);
  return definitions.map((item) => ({
    key: item.key,
    label: item.key === 'invitations'
      ? t('organizer.leagueDetail.tabs.invitations')
      : isLeague.value
      ? t(item.key === 'overview' ? 'organizer.leagueDetail.tabs.overview' : `organizer.leagueDetail.tabs.${item.key}`)
      : item.key === 'seeding' && props.matchesGenerated
        ? t('organizer.pages.tournament.bracket')
        : item.key === 'seeding' && props.format === 'Round Robin'
          ? t('organizer.roundRobin.groupSeeding')
          : t(`organizer.pages.tournament.${item.key === 'seeding' ? 'seeding' : item.key}`),
    to: { name: item.route, params: { id: props.tournamentId } },
  }));
});
</script>

<template>
  <OrganizerCompetitionNav :items="tabs" :active-key="activeTab" :aria-label="t('organizer.pages.tournament.overview')" />
</template>
