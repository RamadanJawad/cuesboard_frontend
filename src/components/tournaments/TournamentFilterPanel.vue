<script setup>
import CountrySelect from '../players/CountrySelect.vue';

defineProps({
  panelId: { type: String, default: 'filters' },
  query: { type: String, required: true },
  dateFrom: { type: String, required: true },
  timeframe: { type: String, required: true },
  sort: { type: String, required: true },
  country: { type: String, required: true },
  game: { type: String, required: true },
  countries: { type: Array, required: true },
  countriesLoaded: { type: Boolean, default: false },
  countriesLoading: { type: Boolean, default: false },
  countriesError: { type: Boolean, default: false },
  gameGroups: { type: Array, required: true },
  catalogLoaded: { type: Boolean, default: false },
  catalogLoading: { type: Boolean, default: false },
  catalogError: { type: Boolean, default: false },
});

defineEmits(['update:query', 'update:date-from', 'update:timeframe', 'update:sort', 'update:country', 'update:game', 'retry-countries', 'retry-disciplines', 'reset']);
</script>

<template>
  <section :id="panelId" class="td-filter-panel" :aria-label="$t('common.navigation.tournaments')">
    <label class="td-main-search"><svg class="td-icon"><use href="#td-search"/></svg><input :value="query" type="search" :placeholder="$t('common.searchPlaceholder')" :aria-label="$t('common.actions.search')" @input="$emit('update:query', $event.target.value)"/></label>
    <div class="td-filter-grid">
      <label><svg class="td-icon"><use href="#td-calendar"/></svg><span><small>{{ $t('tournaments.filters.startDate') }}</small><input :value="dateFrom" type="date" :aria-label="$t('tournaments.filters.startDate')" @input="$emit('update:date-from', $event.target.value)"/></span></label>
      <label><svg class="td-icon"><use href="#td-clock"/></svg><span><small>{{ $t('tournaments.filters.dateRange') }}</small><select :value="timeframe" :aria-label="$t('tournaments.filters.dateRange')" @change="$emit('update:timeframe', $event.target.value)"><option value="all">{{ $t('tournaments.filters.all') }}</option><option value="future">{{ $t('tournaments.filters.upcoming') }}</option><option value="past">{{ $t('tournaments.filters.past') }}</option></select></span><svg class="td-icon td-down"><use href="#td-down"/></svg></label>
      <label><svg class="td-icon"><use href="#td-sort"/></svg><span><small>{{ $t('tournaments.filters.sortBy') }}</small><select :value="sort" :aria-label="$t('tournaments.filters.sortBy')" @change="$emit('update:sort', $event.target.value)"><option value="nearest">{{ $t('tournaments.filters.soonest') }}</option><option value="latest">{{ $t('tournaments.filters.latest') }}</option><option value="players">{{ $t('tournaments.filters.mostPlayers') }}</option></select></span><svg class="td-icon td-down"><use href="#td-down"/></svg></label>
      <div class="td-filter-country">
        <svg class="td-icon" aria-hidden="true"><use href="#td-globe"/></svg>
        <span>
          <label class="td-filter-label" :for="`${panelId}-country-filter`">{{ $t('tournaments.filters.country') }}</label>
          <CountrySelect
            :id="`${panelId}-country-filter`"
            class="country-picker--filter"
            :model-value="country"
            :countries="countries"
            value-key="name"
            :all-value="''"
            :all-label="$t('common.labels.allCountries')"
            :disabled="countriesLoading || !countries.length"
            :placeholder="$t('common.labels.allCountries')"
            :search-placeholder="$t('editProfile.searchCountries')"
            :no-results-label="$t('editProfile.noCountriesFound')"
            :count-label="$t('editProfile.countryCountLabel')"
            @update:model-value="$emit('update:country', $event)"
          />
        </span>
      </div>
      <label><svg class="td-icon"><use href="#td-game"/></svg><span><small>{{ $t('competitionFields.discipline') }}</small><select :value="game" :disabled="catalogLoading" :aria-label="$t('competitionFields.discipline')" @change="$emit('update:game', $event.target.value)"><option value="">{{ $t('tournaments.filters.allDisciplines') }}</option><optgroup v-for="group in gameGroups" :key="group.gameType" :label="group.label"><option v-for="discipline in group.disciplines" :key="discipline.id" :value="discipline.name">{{ discipline.label }}</option></optgroup></select></span><svg class="td-icon td-down"><use href="#td-down"/></svg></label>
      <button class="td-reset" type="button" @click="$emit('reset')"><svg class="td-icon"><use href="#td-reset"/></svg>{{ $t('common.actions.resetFilters') }}</button>
    </div>
    <p v-if="catalogLoading" class="td-filter-catalog-state" role="status">{{ $t('competitionGameCatalog.loading') }}</p>
    <p v-else-if="catalogError" class="td-filter-catalog-state" role="alert">{{ $t('competitionGameCatalog.error') }} <button type="button" @click="$emit('retry-disciplines')">{{ $t('competitionGameCatalog.retry') }}</button></p>
    <p v-else-if="catalogLoaded && !gameGroups.length" class="td-filter-catalog-state" role="status">{{ $t('competitionGameCatalog.empty') }}</p>
    <p v-if="countriesLoading" class="td-filter-catalog-state" role="status">{{ $t('editProfile.countriesLoading') }}</p>
    <p v-else-if="countriesError" class="td-filter-catalog-state" role="alert">{{ $t('editProfile.countriesUnavailable') }} <button type="button" @click="$emit('retry-countries')">{{ $t('common.actions.retry') }}</button></p>
    <p v-else-if="countriesLoaded && !countries.length" class="td-filter-catalog-state" role="status">{{ $t('editProfile.countriesUnavailable') }}</p>
  </section>
</template>
