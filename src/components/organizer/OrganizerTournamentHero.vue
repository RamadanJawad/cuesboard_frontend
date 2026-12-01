<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import OrganizerCompetitionHero from './OrganizerCompetitionHero.vue';

const props = defineProps({
  tournament: { type: Object, required: true },
  organizerName: { type: String, required: true },
  venueName: { type: String, default: '' },
});

const emit = defineEmits(['viewPublic']);
const { t, d } = useI18n();
function formatDate(value) {
  if (value === null || value === undefined || value === '') return '';
  const raw = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw);
  return Number.isNaN(date.getTime()) ? '' : d(date, 'short');
}

const tournamentRows = computed(() => {
  const tournament = props.tournament;
  const startDate = formatDate(tournament.startAt);
  const endDate = formatDate(tournament.endAt);
  const dateRange = String(tournament.dateRange || '').trim()
    || [startDate, endDate].filter(Boolean).join(' – ')
    || t('common.status.unavailable');
  const prizePool = tournament.prizePool ?? tournament.prize_pool;
  const prizePoolRow = prizePool === null || prizePool === undefined || prizePool === ''
    ? []
    : [{
        key: 'prizePool',
        icon: 'org-trophy',
        tone: 'gold',
        value: `${prizePool} ${tournament.currency || ''}`.trim(),
        label: t('competitionFields.prizePool'),
      }];
  return {
    primary: [
      { key: 'dates', icon: 'org-calendar', value: dateRange, label: tournament.duration || t('organizer.pages.tournament.schedule') },
      { key: 'location', icon: 'org-pin', value: tournament.location, label: tournament.venueName || props.venueName || t('organizer.common.venue') },
      { key: 'organizer', icon: 'org-users', value: props.organizerName, label: t('organizer.common.official') },
      { key: 'game', icon: 'org-eight-ball', value: tournament.gameType, label: t('organizer.common.format') },
    ],
    secondary: [
      { key: 'entryFee', icon: 'org-coin', tone: 'gold', value: tournament.entryFee, label: t('organizer.tournamentExtras.entryFee') },
      ...prizePoolRow,
      { key: 'players', icon: 'org-users', tone: 'gold', value: `${tournament.joinedPlayers} / ${tournament.maxPlayers}`, label: t('organizer.tournamentExtras.totalPlayers') },
      { key: 'format', icon: 'org-trophy', tone: 'gold', value: tournament.competitionFormat || tournament.format, label: tournament.format },
      { key: 'ranking', icon: 'org-ranking', tone: 'gold', value: tournament.ranking || t('organizer.tournamentExtras.rankingEvent'), label: t('organizer.tournamentExtras.rankingEvent') },
    ].filter((row) => row.key !== 'ranking' || Boolean(tournament.ranking)),
  };
});
</script>

<template>
  <OrganizerCompetitionHero
    :competition="tournament"
    :status-label="t(`organizer.status.${tournament.status}`)"
    :aria-label="t('organizer.pages.tournament.overview')"
    :primary-rows="tournamentRows.primary"
    :secondary-rows="tournamentRows.secondary"
    :public-action-label="t('organizer.pages.tournament.public')"
    @view-public="emit('viewPublic')"
  >
    <template #actions>
      <slot name="actions" />
    </template>
  </OrganizerCompetitionHero>
</template>
