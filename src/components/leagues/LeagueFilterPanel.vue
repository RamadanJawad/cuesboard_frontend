<script setup>
import LeagueCountryPicker from './LeagueCountryPicker.vue';

defineProps({
  query: { type: String, default: '' },
  season: { type: String, default: '2026' },
  country: { type: String, default: '' },
  game: { type: String, default: '' },
  status: { type: String, default: 'All Statuses' },
  sort: { type: String, default: 'Featured first' },
  countries: { type: Array, default: () => [] },
  countriesLoading: { type: Boolean, default: false },
  countriesError: { type: Boolean, default: false },
  gameGroups: { type: Array, default: () => [] },
  catalogLoaded: { type: Boolean, default: false },
  catalogLoading: { type: Boolean, default: false },
  catalogError: { type: Boolean, default: false },
  statuses: { type: Array, default: () => [] },
});

const emit = defineEmits(['update:query', 'update:season', 'update:country', 'update:game', 'update:status', 'update:sort', 'retry-countries', 'retry-disciplines']);
</script>

<template>
  <div class="lg-filters">
    <label class="lg-filter lg-filter--search">
      <svg class="lg-icon" aria-hidden="true"><use href="#i-search" /></svg>
      <input :value="query" type="search" :placeholder="$t('leagues.filters.search')" :aria-label="$t('common.actions.search')" @input="emit('update:query', $event.target.value)">
    </label>
    <label class="lg-filter">
      <span>{{ $t('leagues.filters.season') }}</span>
      <select :value="season" @change="emit('update:season', $event.target.value)">
        <option>2026</option><option>2025</option><option value="All Seasons">{{ $t('common.labels.allSeasons') }}</option>
      </select>
      <svg class="lg-icon" aria-hidden="true"><use href="#ca-down" /></svg>
    </label>
    <div class="lg-filter lg-filter--country">
      <span>{{ $t('leagues.filters.country') }}</span>
      <LeagueCountryPicker
        :model-value="country"
        :countries="countries"
        :loading="countriesLoading"
        :has-error="countriesError"
        :label="$t('leagues.filters.country')"
        :all-label="$t('common.labels.allCountries')"
        :search-placeholder="$t('leagues.filters.searchCountry')"
        :loading-label="$t('leagues.filters.countriesLoading')"
        :error-label="$t('leagues.filters.countriesUnavailable')"
        :retry-label="$t('common.actions.retry')"
        :no-results-label="$t('leagues.filters.noCountriesFound')"
        :count-label="$t('leagues.filters.countriesCount')"
        @update:model-value="emit('update:country', $event)"
        @retry="emit('retry-countries')"
      />
    </div>
    <label class="lg-filter">
      <span>{{ $t('leagues.filters.game') }}</span>
      <select :value="game" :disabled="catalogLoading" :aria-label="$t('leagues.filters.game')" @change="emit('update:game', $event.target.value)">
        <option value="">{{ $t('tournaments.filters.allDisciplines') }}</option>
        <optgroup v-for="group in gameGroups" :key="group.gameType" :label="group.label">
          <option v-for="discipline in group.disciplines" :key="discipline.id" :value="discipline.name">{{ discipline.label }}</option>
        </optgroup>
      </select>
      <svg class="lg-icon" aria-hidden="true"><use href="#ca-down" /></svg>
    </label>
    <label class="lg-filter">
      <span>{{ $t('leagues.filters.status') }}</span>
      <select :value="status" @change="emit('update:status', $event.target.value)">
        <option value="All Statuses">{{ $t('common.labels.allStatuses') }}</option>
        <option v-for="option in statuses" :key="option.value" :value="option.value">{{ $t(`competitionProcessStatus.${option.key}`) }}</option>
      </select>
      <svg class="lg-icon" aria-hidden="true"><use href="#ca-down" /></svg>
    </label>
    <label class="lg-filter">
      <span>{{ $t('leagues.filters.sort') }}</span>
      <select :value="sort" @change="emit('update:sort', $event.target.value)">
        <option value="Featured first">{{ $t('leagues.filters.popular') }}</option>
        <option value="Name A-Z">{{ $t('common.labels.nameAz') }}</option>
      </select>
      <svg class="lg-icon" aria-hidden="true"><use href="#ca-down" /></svg>
    </label>
    <p v-if="catalogLoading" class="lg-filter-catalog-state" role="status">{{ $t('competitionGameCatalog.loading') }}</p>
    <p v-else-if="catalogError" class="lg-filter-catalog-state" role="alert">
      {{ $t('competitionGameCatalog.error') }}
      <button type="button" @click="emit('retry-disciplines')">{{ $t('competitionGameCatalog.retry') }}</button>
    </p>
    <p v-else-if="catalogLoaded && !gameGroups.length" class="lg-filter-catalog-state" role="status">{{ $t('competitionGameCatalog.empty') }}</p>
  </div>
</template>
