<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import CompetitionProcessStatus from '../common/CompetitionProcessStatus.vue';

const props = defineProps({ league: { type: Object, required: true }, resource: { type: Object, default: null } });
const emit = defineEmits(['page', 'retry']);
const { t } = useI18n();

const playerCount = computed(() => {
  if ((props.resource?.loading || props.resource?.error) && props.league?.playerCount != null) {
    return props.league.playerCount;
  }
  return props.resource?.pagination?.total
    ?? props.resource?.items?.length
    ?? props.league?.playerCount
    ?? 0;
});

const pointsSystemValues = computed(() => {
  const values = props.league?.overview?.format?.pointsSystemValues;
  if (!values || typeof values !== 'object' || Array.isArray(values)) return [];

  return ['win', 'draw', 'loss']
    .filter((outcome) => values[outcome] !== null && values[outcome] !== undefined && values[outcome] !== '')
    .map((outcome) => ({ label: t(`leagueStandingsUi.outcomes.${outcome}`), value: values[outcome] }));
});

const pointsSystemText = computed(() => {
  if (pointsSystemValues.value.length) return '';
  const value = props.league?.overview?.format?.pointsSystem;
  return typeof value === 'string' ? value.trim() : '';
});

function page(value) {
  const pagination = props.resource?.pagination;
  if (!pagination || value < 1 || value > pagination.totalPages) return;
  emit('page', value);
}

function playerLocation(row) {
  return [row.city, row.country].filter(Boolean).join(', ');
}
</script>

<template>
  <section class="ld-panel ld-standings ld-standings-card">
    <header class="ld-standings__header">
      <div class="ld-standings__intro">
        <h2>{{ $t('leagueDetails.leagueStandings') }}</h2>
        <p>{{ $t('leagueDetails.standingsSubtitle') }}</p>
      </div>

      <div class="ld-standings__facts" role="group" :aria-label="$t('leagueStandingsUi.facts')">
        <span class="ld-standings__fact">
          <svg class="ld-icon" aria-hidden="true"><use href="#h-users" /></svg>
          <span>{{ $t('leagueStandingsUi.playerCount', { count: $n(playerCount) }) }}</span>
        </span>
        <span v-if="pointsSystemValues.length || pointsSystemText" class="ld-standings__fact ld-standings__fact--points">
          <svg class="ld-icon" aria-hidden="true"><use href="#i-trophy" /></svg>
          <span class="ld-standings__points-copy">
            <span class="ld-standings__points-label">{{ $t('leagueStandingsUi.pointsSystem') }}</span>
            <span v-if="pointsSystemValues.length" class="ld-standings__points-values">
              <span v-for="item in pointsSystemValues" :key="item.label"><b>{{ item.label }}</b> {{ item.value }}</span>
            </span>
            <span v-else class="ld-standings__points-values">{{ pointsSystemText }}</span>
          </span>
        </span>
        <CompetitionProcessStatus v-if="league.processStatus" class="ld-standings__status" :status="league.processStatus" />
      </div>
    </header>

    <p v-if="resource?.loading" class="ld-standings__state" role="status">{{ $t('leagueData.loadingStandings') }}</p>
    <div v-else-if="resource?.error" class="ld-standings__state" role="alert">
      <p>{{ resource.error }}</p>
      <button type="button" class="ld-standings__action" @click="emit('retry')">{{ $t('common.actions.retry') }}</button>
    </div>
    <p v-else-if="!resource?.items?.length" class="ld-empty-state ld-standings__empty">{{ $t('leagueDetailsEmpty.standings') }}</p>
    <template v-else>
      <div class="ld-standings__table-scroll">
        <table class="ld-standings__table">
          <thead>
            <tr>
              <th scope="col">{{ $t('leagueDetails.columns.rank') }}</th>
              <th scope="col" class="ld-standings__player-heading">{{ $t('leagueDetails.columns.player') }}</th>
              <th scope="col">{{ $t('leagueDetails.columns.played') }}</th>
              <th scope="col">{{ $t('leagueDetails.columns.wins') }}</th>
              <th scope="col">{{ $t('leagueDetails.columns.losses') }}</th>
              <th scope="col">{{ $t('leagueDetails.columns.points') }}</th>
              <th scope="col">{{ $t('leagueData.unitDifference') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in resource.items" :key="row.id">
              <td class="ld-standings__rank-cell">
                <span class="ld-standings__rank" :class="{
                  'is-first': Number(row.rank) === 1,
                  'is-second': Number(row.rank) === 2,
                  'is-third': Number(row.rank) === 3,
                }">{{ row.rank ?? '—' }}</span>
              </td>
              <th scope="row" class="ld-standings__player">
                <img v-if="row.image" :src="row.image" :alt="''" loading="lazy">
                <span v-else class="ld-standings__avatar" aria-hidden="true">{{ row.name?.slice(0, 1) }}</span>
                <span class="ld-standings__player-copy">
                  <span class="ld-standings__player-name">{{ row.name }}</span>
                  <span v-if="playerLocation(row) || row.flag" class="ld-standings__location">
                    <span v-if="playerLocation(row)">{{ playerLocation(row) }}</span>
                    <i v-if="row.countryCode" class="flag" :class="`flag--${row.countryCode}`" aria-hidden="true" />
                    <span v-else-if="row.flag" aria-hidden="true">{{ row.flag }}</span>
                  </span>
                </span>
              </th>
              <td class="ld-standings__number">{{ row.played ?? '—' }}</td>
              <td class="ld-standings__number">{{ row.wins ?? '—' }}</td>
              <td class="ld-standings__number">{{ row.losses ?? '—' }}</td>
              <td class="ld-standings__points">{{ row.points ?? '—' }}</td>
              <td class="ld-standings__difference">
                <span v-if="row.unitDifference != null" dir="ltr">{{ row.unitDifference > 0 ? '+' : '' }}{{ row.unitDifference }}</span>
                <span v-else>—</span>
                <small v-if="row.unscoredCompletedMatches" class="ld-standings__incomplete">
                  {{ $t('leagueData.unitsUnscored', { count: row.unscoredCompletedMatches }) }}
                </small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="resource.items.some((row) => row.unitStatisticsComplete === false)" class="ld-standings__note">
        <svg class="ld-icon" aria-hidden="true"><use href="#i-info" /></svg>
        <span>{{ $t('leagueData.unitStatsIncomplete') }}</span>
      </p>

      <nav v-if="resource.pagination.totalPages > 1" class="ld-data-pagination" :aria-label="$t('leagueData.standingsPages')">
        <button type="button" :disabled="resource.pagination.currentPage <= 1" @click="page(resource.pagination.currentPage - 1)">{{ $t('common.actions.previous') }}</button>
        <span>{{ $t('leagueData.page', { page: resource.pagination.currentPage, total: resource.pagination.totalPages }) }}</span>
        <button type="button" :disabled="resource.pagination.currentPage >= resource.pagination.totalPages" @click="page(resource.pagination.currentPage + 1)">{{ $t('common.actions.next') }}</button>
      </nav>
    </template>
  </section>
</template>

<style scoped>
.ld-standings-card {
  overflow: hidden;
  padding: clamp(16px, 2vw, 22px);
}

.ld-standings__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-block-end: 22px;
}

.ld-standings__intro {
  min-width: 220px;
}

.ld-standings__intro h2 {
  margin: 0;
  font-size: clamp(1.5rem, 2.2vw, 2rem);
  font-weight: 780;
  letter-spacing: -.045em;
  line-height: 1.12;
}

.ld-standings__intro p {
  margin: 7px 0 0;
  color: var(--text-secondary);
  font-size: .94rem;
}

.ld-standings__facts {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 9px;
}

.ld-standings__fact {
  min-height: 38px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  border: 1px solid var(--border-subtle);
  border-radius: 9px;
  padding: 7px 11px;
  background: var(--surface-1);
  color: var(--text-secondary);
  font-size: .82rem;
  white-space: nowrap;
}

.ld-standings__fact > .ld-icon {
  width: 19px;
  height: 19px;
  flex: 0 0 19px;
  color: var(--color-accent);
}

.ld-standings__fact--points {
  gap: 8px;
}

.ld-standings__points-copy {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ld-standings__points-label {
  color: var(--text-secondary);
  font-weight: 650;
}

.ld-standings__points-values {
  display: flex;
  align-items: center;
  gap: 0;
  color: var(--text-primary);
  font-size: .76rem;
  white-space: nowrap;
}

.ld-standings__points-values > span + span::before {
  content: '·';
  margin-inline: 7px;
  color: var(--text-muted);
}

.ld-standings__points-values b {
  font-weight: 650;
}

.ld-standings__status {
  min-height: 38px;
  padding-inline: 11px;
  font-size: .8rem;
}

.ld-standings__table-scroll {
  overflow-x: auto;
  border: 1px solid var(--border-subtle);
  border-radius: 9px;
  background: var(--surface-1);
  scrollbar-width: thin;
  scrollbar-color: var(--border-strong) transparent;
}

.ld-standings__table {
  width: 100%;
  min-width: 760px;
  border-collapse: separate;
  border-spacing: 0;
  color: var(--text-primary);
}

.ld-standings__table th,
.ld-standings__table td {
  border-block-end: 1px solid var(--border-subtle);
  padding: 13px 12px;
  text-align: center;
  white-space: nowrap;
}

.ld-standings__table thead th {
  height: 58px;
  background: var(--surface-2);
  color: var(--text-secondary);
  font-size: .78rem;
  font-weight: 700;
}

.ld-standings__table tbody tr:last-child > * {
  border-block-end: 0;
}

.ld-standings__table tbody tr:hover > * {
  background: color-mix(in srgb, var(--color-accent) 4%, var(--surface-1));
}

.ld-standings__rank-cell {
  width: 72px;
}

.ld-standings__rank {
  width: 40px;
  height: 40px;
  display: inline-grid;
  place-items: center;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--text-primary);
  font-size: 1rem;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}

.ld-standings__rank.is-first {
  border-color: color-mix(in srgb, var(--color-accent-warm) 45%, var(--border-subtle));
  background: color-mix(in srgb, var(--color-accent-warm) 30%, var(--surface-1));
  color: color-mix(in srgb, var(--color-accent-warm) 80%, var(--text-primary));
  font-weight: 800;
}

.ld-standings__rank.is-third {
  border-color: color-mix(in srgb, var(--color-accent) 30%, var(--border-subtle));
  background: color-mix(in srgb, var(--color-accent) 12%, var(--surface-1));
  color: var(--color-accent);
}

.ld-standings__player-heading,
.ld-standings__player {
  text-align: start !important;
}

.ld-standings__player-heading {
  min-width: 245px;
  border-inline-end: 1px solid var(--border-subtle);
}

.ld-standings__player {
  min-width: 245px;
  display: table-cell;
  vertical-align: middle;
  font-weight: 600;
  white-space: normal !important;
}

.ld-standings__player > img,
.ld-standings__avatar {
  width: 44px;
  height: 44px;
  display: inline-grid;
  vertical-align: middle;
  place-items: center;
  margin-inline-end: 12px;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--text-secondary);
  object-fit: cover;
  font-size: .92rem;
  font-weight: 700;
}

.ld-standings__player-copy {
  min-width: 0;
  display: inline-grid;
  vertical-align: middle;
  gap: 5px;
}

.ld-standings__player-name {
  color: var(--text-primary);
  font-size: .92rem;
  font-weight: 700;
}

.ld-standings__location {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-secondary);
  font-size: .78rem;
  font-weight: 450;
}

.ld-standings__location .flag {
  width: 16px;
  height: 11px;
  flex: 0 0 16px;
}

.ld-standings__number {
  min-width: 74px;
  font-size: .96rem;
  font-variant-numeric: tabular-nums;
}

.ld-standings__points {
  min-width: 90px;
  font-size: 1.14rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.ld-standings__difference {
  min-width: 190px;
  font-size: .96rem;
  font-variant-numeric: tabular-nums;
}

.ld-standings__incomplete {
  max-width: 190px;
  display: block;
  margin: 5px auto 0;
  color: var(--text-muted);
  font-size: .72rem;
  line-height: 1.35;
  white-space: normal;
}

.ld-standings__note {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 14px 0 0;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 11px 13px;
  background: var(--surface-1);
  color: var(--text-secondary);
  font-size: .82rem;
  line-height: 1.5;
}

.ld-standings__note .ld-icon {
  width: 19px;
  height: 19px;
  flex: 0 0 19px;
}

.ld-standings__state {
  padding: 22px 0;
  color: var(--text-secondary);
}

.ld-standings__action,
.ld-data-pagination button {
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 8px 12px;
  background: var(--surface-1);
  color: var(--text-primary);
  font: inherit;
}

.ld-data-pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-block-start: 18px;
  color: var(--text-secondary);
}

.ld-data-pagination button:disabled {
  opacity: .45;
  cursor: not-allowed;
}

.ld-standings__action:focus-visible,
.ld-data-pagination button:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

@media (max-width: 980px) {
  .ld-standings__header {
    align-items: flex-start;
    flex-direction: column;
  }

  .ld-standings__facts {
    justify-content: flex-start;
  }
}

@media (max-width: 600px) {
  .ld-standings-card {
    padding: 14px;
  }

  .ld-standings__header {
    gap: 15px;
    margin-block-end: 16px;
  }

  .ld-standings__intro {
    min-width: 0;
  }

  .ld-standings__facts {
    width: 100%;
    gap: 7px;
  }

  .ld-standings__fact {
    min-height: 35px;
    padding: 6px 9px;
    font-size: .76rem;
  }

  .ld-standings__fact--points {
    flex: 1 1 100%;
  }

  .ld-standings__table-scroll {
    margin-inline: -2px;
  }

  .ld-standings__table th,
  .ld-standings__table td {
    padding: 11px 9px;
  }

  .ld-standings__note {
    align-items: flex-start;
    font-size: .76rem;
  }
}
</style>
