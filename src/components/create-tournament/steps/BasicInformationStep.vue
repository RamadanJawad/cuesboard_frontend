<script setup>
import { computed } from 'vue';
import { useStore } from 'vuex';
import CompetitionCoverField from '../../create-common/CompetitionCoverField.vue';
import CompetitionTagsField from '../../create-common/CompetitionTagsField.vue';
import CountrySelect from '../../players/CountrySelect.vue';
import { DEFAULT_REGION } from '../../../constants/defaultRegion.js';

const store = useStore();

const props = defineProps({
  draft: { type: Object, required: true },
  errors: { type: Object, default: () => ({}) },
  countries: { type: Array, default: () => [] },
  countriesLoading: { type: Boolean, default: false },
  countriesError: { type: String, default: '' },
  creationMode: { type: String, default: 'normal' },
  totalSteps: { type: Number, default: 6 },
});
const emit = defineEmits(['update', 'cover-preview']);
function update(key, value) { emit('update', { section: 'basic', key, value }); }
const countryCode = computed({
  get() {
    if (props.draft.basic.countryCode) return props.draft.basic.countryCode;
    const value = String(props.draft.basic.country || '').trim().toLocaleLowerCase();
    return props.countries.find((country) => String(country.id) === String(props.draft.basic.countryId)
      || country.name.toLocaleLowerCase() === value
      || country.iso2.toLocaleLowerCase() === value)?.iso2 || '';
  },
  set(iso2) {
    const country = props.countries.find((item) => item.iso2 === iso2);
    update('countryCode', country?.iso2 || '');
    update('countryId', country?.id == null ? '' : String(country.id));
    update('country', country?.name || '');
    if (country?.iso2 === DEFAULT_REGION.countryCode && !String(props.draft.basic.city || '').trim()) {
      update('city', DEFAULT_REGION.city);
    }
  },
});
function retryCountries() {
  store.dispatch('countries/fetch', { force: true }).catch(() => {});
}
</script>
<template>
  <section class="ct-form-section"><header><div><h2>{{ $t('createTournament.steps.basic') }}</h2><p>{{ $t('createTournament.basic.subtitle') }}</p></div><small>{{ $t('createTournament.stepOf',{step:1,total:totalSteps}) }}</small></header>
    <div class="ct-fields ct-fields--12 ct-fields--basic">
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.organizer') }}</span><input :value="draft.basic.organizer" readonly aria-readonly="true"></label>
      <label class="ct-field ct-col-6"><span>{{ $t('competitionFields.name') }} <i>*</i></span><input :value="draft.basic.name" maxlength="255" :aria-invalid="!!errors.name" @input="update('name',$event.target.value)"><small :class="{error:errors.name}" role="alert">{{ errors.name || `${draft.basic.name.length}/255` }}</small></label>
      <label class="ct-field ct-field--wide ct-field--textarea"><span>{{ $t('competitionFields.description') }} <i>*</i></span><textarea :value="draft.basic.description" maxlength="20000" :aria-invalid="!!errors.description" @input="update('description',$event.target.value)"></textarea><small v-if="errors.description" class="error" role="alert">{{ errors.description }}</small><small v-else>{{ draft.basic.description.length }}/20000</small></label>
      <CompetitionCoverField :cover="draft.basic.cover" :crop="draft.basic.coverCrop" :alt="draft.basic.name" :server-error="errors.cover" @update:cover="update('cover',$event)" @update:crop="update('coverCrop',$event)" @update:file="update('coverFile',$event)" @preview="$emit('cover-preview',$event)" />
      <div class="ct-field ct-col-4"><span>{{ $t('competitionFields.country') }} <i>*</i></span><CountrySelect id="ct-country-select" v-model="countryCode" :countries="countries" :disabled="countriesLoading || !countries.length" :placeholder="countriesLoading ? $t('editProfile.countriesLoading') : countriesError || !countries.length ? $t('editProfile.countriesUnavailable') : $t('editProfile.selectNationality')" :search-placeholder="$t('editProfile.searchCountries')" :no-results-label="$t('editProfile.noCountriesFound')" :count-label="$t('editProfile.countryCountLabel')"/><small v-if="errors.country_id" class="error" role="alert">{{ errors.country_id }}</small><small v-if="countriesError || (!countriesLoading && !countries.length)" class="ct-country-load-error" role="alert">{{ countriesError || $t('editProfile.countriesUnavailable') }} <button type="button" @click="retryCountries">{{ $t('common.actions.retry') }}</button></small></div>
      <label class="ct-field ct-col-4"><span>{{ $t('competitionFields.city') }} <i>*</i></span><input type="text" :value="draft.basic.city" :aria-invalid="!!errors.city" @input="update('city',$event.target.value)"><small v-if="errors.city" class="error" role="alert">{{ errors.city }}</small></label>
      <label v-if="creationMode !== 'quick'" class="ct-field ct-col-4"><span>{{ $t('competitionFields.visibility') }} <i>*</i></span><select :value="draft.basic.visibility" :aria-invalid="!!errors.visibility" @change="update('visibility',$event.target.value)"><option value="" disabled>{{ $t('formOptions.selectOption') }}</option><option value="Visible to everyone">{{ $t('formOptions.visible') }}</option><option value="Unlisted">{{ $t('formOptions.unlisted') }}</option><option value="Private">{{ $t('formOptions.private') }}</option></select><small v-if="errors.visibility" class="error" role="alert">{{ errors.visibility }}</small></label>
      <CompetitionTagsField v-if="creationMode !== 'quick'" :model-value="draft.basic.tags || []" @update:model-value="update('tags',$event)" />
    </div>
  </section>
</template>

<style scoped>
.ct-country-load-error { display: flex; align-items: center; gap: 6px; color: var(--danger); }
.ct-country-load-error button { border: 0; padding: 0; color: var(--accent-text); background: transparent; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
</style>
