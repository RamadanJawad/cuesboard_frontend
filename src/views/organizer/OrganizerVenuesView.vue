<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import VenueLocationMap from '../../components/organizer/VenueLocationMap.vue';
import CountrySelect from '../../components/players/CountrySelect.vue';
import { resolveInitialCountry } from '../../constants/defaultRegion.js';
import { searchVenueLocations } from '../../services/modules/venueLocationSearch.service';

const emit = defineEmits(['notice']);
const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, locale } = useI18n();
const data = computed(() => store.getters['organizer/data']);
const organizerProfile = computed(() => store.getters['organizer/profile']);
const venues = computed(() => store.getters['organizer/venueItems'] || data.value?.venues || []);
const countries = computed(() => store.getters['countries/items']);
const countriesLoading = computed(() => store.getters['countries/loading']);
const countriesError = computed(() => store.getters['countries/error']);
const venuesLoading = computed(() => store.getters['organizer/venuesLoading']);
const venuesLoaded = computed(() => store.getters['organizer/venuesLoaded']);
const venuesError = computed(() => store.getters['organizer/venuesError']);
const query = ref('');
const sortOrder = ref('asc');
const editingId = ref(null);
const mapCenterRequest = ref(0);
const locationSearchQuery = ref('');
const locationSearchResults = ref([]);
const locationSearchLoading = ref(false);
const locationSearchUnavailable = ref(false);
const locationSearchOpen = ref(false);
const activeLocationIndex = ref(-1);
const fileInput = ref(null);
const invalid = ref(false);
const invalidLocation = ref(false);
const saveError = ref('');
const saving = ref(false);
const deletingVenueId = ref(null);
const settingDefaultVenueId = ref(null);
const form = reactive(emptyVenue());
let locationSearchTimeout;
let locationSearchController;
let locationSearchRequestId = 0;

function emptyVenue() {
  return { name: '', countryId: '', address: '', city: '', tableCount: '', contactPerson: '', contactNumber: '', image: '', imageFile: null, notes: '', lat: '', lng: '', active: true };
}

function initialVenueCountry(profile = organizerProfile.value) {
  const organizer = data.value?.organizer || {};
  const country = profile?.country || organizer.country || {};
  return resolveInitialCountry(countries.value, {}, {
    id: profile?.country_id ?? organizer.country_id ?? organizer.countryId ?? country.id,
    iso2: country.iso2 || organizer.countryCode || '',
    iso3: country.iso3 || '',
    name: country.name || (typeof country === 'string' ? country : '') || organizer.countryName || '',
  });
}

function setCountryCoordinates(countryId) {
  const country = countries.value.find((item) => String(item.id) === String(countryId));
  form.lat = country?.lat ?? '';
  form.lng = country?.lng ?? '';
}

const countryCode = computed({
  get() {
    return countries.value.find((country) => String(country.id) === String(form.countryId))?.iso2 || '';
  },
  set(value) {
    const nextCountryId = countries.value.find((country) => country.iso2 === value)?.id ?? '';
    if (String(nextCountryId) === String(form.countryId)) return;
    form.countryId = nextCountryId;
    // Seed the venue location from the selected country's center; map edits can replace these coordinates.
    setCountryCoordinates(nextCountryId);
    invalidLocation.value = false;
    clearLocationSearch();
    mapCenterRequest.value += 1;
  },
});
const selectedCountry = computed(() => countries.value.find((country) => String(country.id) === String(form.countryId)) || null);

const visibleVenues = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase();
  return [...venues.value]
    .filter((venue) => !needle || `${venue.name} ${venue.city} ${venue.country} ${venue.address}`.toLocaleLowerCase().includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name) * (sortOrder.value === 'asc' ? 1 : -1));
});
const mostUsed = computed(() => [...venues.value].sort((a, b) => Number(b.competitionCount || 0) - Number(a.competitionCount || 0))[0]);
const isEditing = computed(() => editingId.value !== null);
const hasLocation = computed(() => isValidCoordinate(form.lat, -90, 90) && isValidCoordinate(form.lng, -180, 180));
const formHeading = computed(() => isEditing.value ? t('organizer.venueForm.editTitle') : t('organizer.venueForm.title'));

function isValidCoordinate(value, min, max) {
  return value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max;
}

function cancelLocationSearchRequest() {
  if (locationSearchTimeout) window.clearTimeout(locationSearchTimeout);
  locationSearchTimeout = null;
  locationSearchController?.abort();
  locationSearchController = null;
  locationSearchRequestId += 1;
}

function clearLocationSearch({ clearQuery = true } = {}) {
  cancelLocationSearchRequest();
  locationSearchResults.value = [];
  locationSearchLoading.value = false;
  locationSearchUnavailable.value = false;
  locationSearchOpen.value = false;
  activeLocationIndex.value = -1;
  if (clearQuery) locationSearchQuery.value = '';
}

function queueLocationSearch() {
  cancelLocationSearchRequest();
  locationSearchResults.value = [];
  locationSearchUnavailable.value = false;
  activeLocationIndex.value = -1;
  const term = locationSearchQuery.value.trim();
  locationSearchOpen.value = term.length >= 2;
  if (term.length < 2) {
    locationSearchLoading.value = false;
    return;
  }

  const requestId = locationSearchRequestId;
  locationSearchLoading.value = true;
  locationSearchTimeout = window.setTimeout(() => {
    const controller = new AbortController();
    locationSearchController = controller;
    const countryCenter = selectedCountry.value?.lat != null && selectedCountry.value?.lng != null
      ? { lat: selectedCountry.value.lat, lng: selectedCountry.value.lng }
      : undefined;
    searchVenueLocations(term, venues.value, {
      signal: controller.signal,
      language: locale.value,
      bias: hasLocation.value ? { lat: Number(form.lat), lng: Number(form.lng) } : countryCenter,
      onLocalResults(localResults) {
        if (requestId !== locationSearchRequestId || controller.signal.aborted) return;
        locationSearchResults.value = localResults;
        activeLocationIndex.value = localResults.length ? 0 : -1;
      },
    }).then(({ results, unavailable }) => {
      if (requestId !== locationSearchRequestId) return;
      locationSearchResults.value = results;
      locationSearchUnavailable.value = unavailable;
      activeLocationIndex.value = results.length ? 0 : -1;
    }).catch((error) => {
      if (requestId !== locationSearchRequestId || error?.name === 'AbortError') return;
      locationSearchResults.value = [];
      locationSearchUnavailable.value = true;
    }).finally(() => {
      if (requestId === locationSearchRequestId) locationSearchLoading.value = false;
    });
  }, 450);
}

function moveActiveLocation(direction) {
  if (!locationSearchResults.value.length) return;
  const current = activeLocationIndex.value < 0 ? 0 : activeLocationIndex.value;
  activeLocationIndex.value = Math.max(0, Math.min(locationSearchResults.value.length - 1, current + direction));
  document.getElementById(`venue-location-option-${activeLocationIndex.value}`)?.scrollIntoView({ block: 'nearest' });
}

function chooseActiveLocation() {
  const result = locationSearchResults.value[activeLocationIndex.value] || locationSearchResults.value[0];
  if (result) chooseLocationResult(result);
}

function handleLocationSearchKeydown(event) {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    moveActiveLocation(1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    moveActiveLocation(-1);
  } else if (event.key === 'Enter') {
    event.preventDefault();
    chooseActiveLocation();
  } else if (event.key === 'Escape') {
    event.preventDefault();
    locationSearchOpen.value = false;
    cancelLocationSearchRequest();
    locationSearchLoading.value = false;
  }
}

function handleLocationSearchInput(event) {
  locationSearchQuery.value = event.currentTarget.value;
  queueLocationSearch();
}

function closeLocationSearchOnBlur(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) {
    locationSearchOpen.value = false;
    cancelLocationSearchRequest();
    locationSearchLoading.value = false;
  }
}

function chooseLocationResult(result) {
  if (!isValidCoordinate(result.lat, -90, 90) || !isValidCoordinate(result.lng, -180, 180)) {
    invalidLocation.value = true;
    locationSearchUnavailable.value = true;
    return;
  }
  cancelLocationSearchRequest();
  locationSearchQuery.value = result.name;
  locationSearchResults.value = [];
  locationSearchLoading.value = false;
  locationSearchUnavailable.value = false;
  locationSearchOpen.value = false;
  activeLocationIndex.value = -1;
  updateLocation({ lat: Number(result.lat), lng: Number(result.lng) });
  mapCenterRequest.value += 1;
}

function handleMapLocationUpdate(location) {
  updateLocation(location);
  clearLocationSearch();
}

function handleCoordinateInput() {
  invalidLocation.value = false;
  clearLocationSearch();
}

function resetForm() {
  Object.assign(form, emptyVenue());
  form.countryId = initialVenueCountry()?.id ?? '';
  editingId.value = null;
  invalid.value = false;
  invalidLocation.value = false;
    saveError.value = '';
  mapCenterRequest.value += 1;
  clearLocationSearch();
  if (fileInput.value) fileInput.value.value = '';
}

function editVenue(venue) {
  resetForm();
  editingId.value = venue.id;
  Object.assign(form, {
    name: venue.name || '',
    countryId: venue.countryId ?? countries.value.find((country) => country.name === venue.country)?.id ?? '',
    address: venue.address || '',
    city: venue.city || '',
    tableCount: venue.tableCount ?? venue.tables ?? '',
    contactPerson: venue.contactPerson || '',
    contactNumber: venue.contactNumber || '',
    image: venue.image || '',
    imageFile: null,
    notes: venue.notes || '',
    lat: venue.lat ?? null,
    lng: venue.lng ?? null,
    active: venue.active !== false,
  });
  if (!isValidCoordinate(form.lat, -90, 90) || !isValidCoordinate(form.lng, -180, 180)) {
    setCountryCoordinates(form.countryId);
  }
  mapCenterRequest.value += 1;
  document.querySelector('.org-venue-form-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function updateLocation(location) {
  form.lat = Number(location.lat.toFixed(6));
  form.lng = Number(location.lng.toFixed(6));
  invalidLocation.value = false;
}

function showCoordinatesOnMap() {
  if (!hasLocation.value) {
    invalidLocation.value = true;
    return;
  }
  invalidLocation.value = false;
  mapCenterRequest.value += 1;
}

function readImage(event) {
  const file = event.target.files?.[0];
  if (!file || !file.type.startsWith('image/')) return;
  form.imageFile = file;
  const reader = new FileReader();
  reader.onload = () => { form.image = String(reader.result || ''); };
  reader.readAsDataURL(file);
}

async function saveVenue() {
  invalid.value = !form.name.trim() || !form.countryId || !form.address.trim() || !form.city.trim() || Number(form.tableCount) < 1;
  const hasLatitude = form.lat !== '' && form.lat !== null && form.lat !== undefined;
  const hasLongitude = form.lng !== '' && form.lng !== null && form.lng !== undefined;
  invalidLocation.value = (hasLatitude && !isValidCoordinate(form.lat, -90, 90))
    || (form.lng !== '' && form.lng !== null && form.lng !== undefined && !isValidCoordinate(form.lng, -180, 180))
    || (hasLatitude !== hasLongitude);
  if (invalid.value || invalidLocation.value) return;

  saving.value = true;
  saveError.value = '';
  try {
    const tableCount = Number(form.tableCount);
    const location = {
      ...form,
      name: form.name.trim(),
      countryId: Number(form.countryId),
      country: selectedCountry.value?.name || '',
      address: form.address.trim(),
      city: form.city.trim(),
      tableCount,
      tables: tableCount,
      lat: hasLocation.value ? Number(form.lat) : null,
      lng: hasLocation.value ? Number(form.lng) : null,
    };
    if (editingId.value) {
      const currentVenue = venues.value.find((venue) => venue.id === editingId.value);
      await store.dispatch('organizer/updateVenue', {
        ...currentVenue,
        ...location,
        id: editingId.value,
        competitionCount: Number(currentVenue?.competitionCount || 0),
        isDefault: currentVenue?.isDefault ?? data.value?.defaultVenueId === editingId.value,
      });
    } else {
      await store.dispatch('organizer/addVenue', { ...location, isDefault: false });
      if (route.query.returnTo === 'tournament-create-step-4') {
        await router.push({ name: 'tournament-create', query: { mode: route.query.mode, step: route.query.step || 4 } });
        return;
      }
    }
    resetForm();
    emit('notice', t('organizer.venueForm.saved'));
  } catch (error) {
    saveError.value = error?.message || t('organizer.venueForm.saveError');
  } finally {
    saving.value = false;
  }
}

async function retryVenues() {
  try {
    await store.dispatch('organizer/loadVenues');
  } catch {
    // The venue list keeps its error state visible for retry.
  }
}

async function retryCountries() {
  try {
    await store.dispatch('countries/fetch', { force: true });
  } catch {
    // The country field displays its error state.
  }
}

async function setDefault(venue) {
  if (settingDefaultVenueId.value) return;
  settingDefaultVenueId.value = venue.id;
  try {
    await store.dispatch('organizer/setDefaultVenue', venue);
    emit('notice', t('organizer.common.saved'));
  } catch {
    emit('notice', t('organizer.venueForm.saveError'));
  } finally {
    settingDefaultVenueId.value = null;
  }
}

async function deleteVenue(venue) {
  if (deletingVenueId.value || !window.confirm(t('organizer.pages.venues.deleteConfirm', { name: venue.name }))) return;

  deletingVenueId.value = venue.id;
  try {
    const deleted = await store.dispatch('organizer/deleteVenue', venue.id);
    if (!deleted) throw new Error('Venue could not be deleted.');
    if (editingId.value === venue.id) resetForm();
    emit('notice', t('organizer.pages.venues.deleteSuccess', { name: venue.name }));
  } catch {
    emit('notice', t('organizer.pages.venues.deleteError'));
  } finally {
    deletingVenueId.value = null;
  }
}

onBeforeUnmount(() => cancelLocationSearchRequest());
onMounted(async () => {
  const [countriesResult, profileResult] = await Promise.allSettled([
    store.dispatch('countries/fetch'),
    store.dispatch('organizer/loadProfile'),
  ]);
  try {
    if (countriesResult.status === 'rejected') throw countriesResult.reason;
    const profile = profileResult.status === 'fulfilled' ? profileResult.value : organizerProfile.value;
    if (editingId.value && !form.countryId) {
      const editedVenue = venues.value.find((venue) => venue.id === editingId.value);
      form.countryId = editedVenue?.countryId ?? countries.value.find((country) => country.name === editedVenue?.country)?.id ?? '';
    } else if (!editingId.value && !form.countryId) {
      form.countryId = initialVenueCountry(profile)?.id ?? '';
      mapCenterRequest.value += 1;
    }
  } catch {
    // The country field displays a retry action.
  }
});
</script>

<template>
  <div class="org-shell org-venues-view">
    <header class="org-venues-heading">
      <div class="org-venues-heading__copy">
        <h1>{{ t('organizer.pages.venues.title') }}</h1>
          <p>{{ t('organizer.pages.venues.subtitle', { organizer: data?.organizer?.name || '' }) }}</p>
      </div>
      <section class="org-venue-stats" :aria-label="t('organizer.pages.venues.title')">
        <article>
          <svg class="org-icon" aria-hidden="true"><use href="#i-pin" /></svg>
          <span><small>{{ t('organizer.pages.venues.total') }}</small><strong>{{ venues.length }}</strong></span>
        </article>
        <article>
          <svg class="org-icon" aria-hidden="true"><use href="#i-trophy" /></svg>
          <span><small>{{ t('organizer.pages.venues.mostUsed') }}</small><strong>{{ mostUsed?.name || '—' }}</strong><small>{{ mostUsed?.competitionCount || 0 }} {{ t('organizer.common.competitions') }}</small></span>
        </article>
      </section>
    </header>

    <div class="org-venue-management">
      <section class="org-panel org-venue-form-panel" aria-labelledby="venue-form-title">
        <header class="org-venue-section-heading">
          <div>
            <h2 id="venue-form-title"><svg class="org-icon org-venue-section-icon" aria-hidden="true"><use href="#h-building" /></svg>{{ formHeading }}</h2>
            <p v-if="isEditing"><bdi dir="auto">{{ form.name }}</bdi></p>
            <p v-else>{{ t('organizer.venueForm.createSubtitle') }}</p>
          </div>
          <span v-if="isEditing" class="org-venue-edit-indicator">{{ t('organizer.pages.venues.edit') }}</span>
        </header>

        <form class="org-venue-form" @submit.prevent="saveVenue">
          <div class="org-venue-fields">
            <label class="org-field">
              <span>{{ t('organizer.venueForm.name') }} *</span>
              <input v-model="form.name" autocomplete="organization" :aria-invalid="invalid && !form.name.trim()">
              <small v-if="invalid && !form.name.trim()" class="org-venue-error">{{ t('organizer.venueForm.required') }}</small>
            </label>
            <label class="org-field">
              <span>{{ t('organizer.venueForm.country') }} *</span>
              <CountrySelect
                id="venue-country-select"
                v-model="countryCode"
                :countries="countries"
                :disabled="countriesLoading || !countries.length"
                :invalid="invalid && !form.countryId"
                :placeholder="countriesLoading ? t('editProfile.countriesLoading') : countriesError ? t('editProfile.countriesUnavailable') : t('editProfile.selectNationality')"
                :search-placeholder="t('editProfile.searchCountries')"
                :no-results-label="t('editProfile.noCountriesFound')"
                :count-label="t('editProfile.countryCountLabel')"
              />
              <small v-if="invalid && !form.countryId" class="org-venue-error">{{ t('organizer.venueForm.required') }}</small>
              <small v-if="countriesError" class="pe-country-load-error" role="alert">
                {{ t('editProfile.countriesUnavailable') }}
                <button type="button" @click="retryCountries">{{ t('common.actions.retry') }}</button>
              </small>
            </label>
            <label class="org-field org-field--wide">
              <span>{{ t('organizer.venueForm.address') }} *</span>
              <textarea v-model="form.address" rows="2" autocomplete="street-address" :aria-invalid="invalid && !form.address.trim()"></textarea>
              <small v-if="invalid && !form.address.trim()" class="org-venue-error">{{ t('organizer.venueForm.required') }}</small>
            </label>
            <label class="org-field">
              <span>{{ t('organizer.venueForm.city') }} *</span>
              <input v-model="form.city" autocomplete="address-level2" :aria-invalid="invalid && !form.city.trim()">
              <small v-if="invalid && !form.city.trim()" class="org-venue-error">{{ t('organizer.venueForm.required') }}</small>
            </label>
            <label class="org-field">
              <span>{{ t('organizer.venueForm.tableCount') }} *</span>
              <input v-model.number="form.tableCount" type="number" min="1" step="1" :aria-invalid="invalid && Number(form.tableCount) < 1">
              <small v-if="invalid && Number(form.tableCount) < 1" class="org-venue-error">{{ t('organizer.venueForm.required') }}</small>
            </label>
            <div class="org-venue-active-field" :class="{ 'is-active': form.active }">
              <span class="org-venue-active-field__label">{{ t('common.status.active') }}</span>
              <label class="org-venue-active-control">
                <span class="org-venue-active-control__indicator" aria-hidden="true"></span>
                <span class="org-venue-switch">
                  <input v-model="form.active" type="checkbox" role="switch" :aria-label="t('common.status.active')">
                  <span class="org-venue-switch__track" aria-hidden="true"><span></span></span>
                </span>
              </label>
            </div>
            <label class="org-field">
              <span>{{ t('organizer.venueForm.contactPerson') }}</span>
              <input v-model="form.contactPerson" autocomplete="name">
            </label>
            <label class="org-field">
              <span>{{ t('organizer.venueForm.contactNumber') }}</span>
              <input v-model="form.contactNumber" type="tel" autocomplete="tel">
            </label>

            <div class="org-field org-venue-photo-field">
              <span>{{ t('organizer.venueForm.photo') }}</span>
              <div class="org-venue-photo-control">
                <img v-if="form.image" :src="form.image" :alt="t('organizer.venueForm.photoPreview')">
                <button class="org-venue-upload" type="button" @click="fileInput?.click()">
                  <span>{{ form.image ? t('common.actions.changeImage') : t('organizer.venueForm.upload') }}</span>
                  <small v-if="!form.image">{{ t('organizer.venueForm.photoHint') }}</small>
                </button>
                <input ref="fileInput" class="org-visually-hidden" type="file" accept="image/*" @change="readImage">
              </div>
            </div>
            <label class="org-field org-field--wide org-venue-notes-field">
              <span>{{ t('organizer.venueForm.notes') }} <small>{{ t('organizer.venueForm.optional') }}</small></span>
              <textarea v-model="form.notes" rows="3" maxlength="500"></textarea>
            </label>
          </div>

          <section class="org-venue-location" aria-labelledby="venue-location-title">
            <header class="org-venue-location__heading">
              <h3 id="venue-location-title"><svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg>{{ t('organizer.venueForm.location') }}</h3>
              <small>{{ t('organizer.venueForm.mapHelp') }}</small>
            </header>
            <div class="org-venue-map-stage">
              <div class="org-venue-location-search" @focusout="closeLocationSearchOnBlur">
                <label class="org-field org-venue-location-search__field" for="venue-location-search">
                  <span class="org-visually-hidden">{{ t('organizer.venueForm.searchLocation') }}</span>
                  <svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg>
                  <input
                    id="venue-location-search"
                    type="search"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-controls="venue-location-results"
                    :aria-expanded="locationSearchOpen"
                    :aria-activedescendant="activeLocationIndex >= 0 ? `venue-location-option-${activeLocationIndex}` : undefined"
                    :value="locationSearchQuery"
                    :placeholder="t('organizer.venueForm.searchLocationPlaceholder')"
                    autocomplete="off"
                    @input="handleLocationSearchInput"
                    @focus="locationSearchOpen = locationSearchResults.length > 0 || locationSearchQuery.trim().length >= 2"
                    @keydown="handleLocationSearchKeydown"
                  >
                </label>
                <div v-if="locationSearchOpen" id="venue-location-results" class="org-venue-location-search__results" role="listbox" :aria-label="t('organizer.venueForm.searchLocationResults')">
                  <span v-if="locationSearchLoading && !locationSearchResults.length" class="org-venue-location-search__message" role="status">{{ t('organizer.venueForm.searchingLocations') }}</span>
                  <button
                    v-for="(result, index) in locationSearchResults"
                    :id="`venue-location-option-${index}`"
                    :key="result.id"
                    class="org-venue-location-search__result"
                    type="button"
                    role="option"
                    :aria-selected="activeLocationIndex === index"
                    @mouseenter="activeLocationIndex = index"
                    @click="chooseLocationResult(result)"
                  >
                    <svg class="org-icon" aria-hidden="true"><use href="#i-pin" /></svg>
                    <span><strong>{{ result.name }}</strong><small>{{ result.description || t('organizer.venueForm.locationResultFallback') }}</small></span>
                  </button>
                  <span v-if="locationSearchUnavailable" class="org-venue-location-search__message" role="status">{{ t('organizer.venueForm.locationSearchError') }}</span>
                  <span v-else-if="!locationSearchLoading && !locationSearchResults.length" class="org-venue-location-search__message" role="status">{{ t('organizer.venueForm.noLocationResults') }}</span>
                  <small v-if="locationSearchResults.length" class="org-venue-location-search__attribution">{{ t('organizer.venueForm.searchPoweredBy') }}</small>
                </div>
              </div>
              <VenueLocationMap
                :lat="isValidCoordinate(form.lat, -90, 90) ? Number(form.lat) : null"
                :lng="isValidCoordinate(form.lng, -180, 180) ? Number(form.lng) : null"
                :default-center-lat="selectedCountry?.lat ?? null"
                :default-center-lng="selectedCountry?.lng ?? null"
                :center-request="mapCenterRequest"
                :aria-label="t('organizer.venueForm.mapLabel')"
                :marker-label="t('organizer.venueForm.mapMarkerLabel')"
                :zoom-in-label="t('organizer.venueForm.zoomIn')"
                :zoom-out-label="t('organizer.venueForm.zoomOut')"
                :hint="t('organizer.venueForm.mapHelp')"
                @update:location="handleMapLocationUpdate"
              />
            </div>
            <div class="org-venue-coordinate-fields">
              <label class="org-field">
                <span>{{ t('organizer.venueForm.latitude') }}</span>
                <input v-model.number="form.lat" type="number" step="any" min="-90" max="90" dir="ltr" inputmode="decimal" :aria-invalid="invalidLocation && !isValidCoordinate(form.lat, -90, 90)" @input="handleCoordinateInput">
              </label>
              <label class="org-field">
                <span>{{ t('organizer.venueForm.longitude') }}</span>
                <input v-model.number="form.lng" type="number" step="any" min="-180" max="180" dir="ltr" inputmode="decimal" :aria-invalid="invalidLocation && !isValidCoordinate(form.lng, -180, 180)" @input="handleCoordinateInput">
              </label>
              <button class="org-venue-map-action" type="button" :disabled="!hasLocation" @click="showCoordinatesOnMap">{{ t('organizer.venueForm.showOnMap') }}</button>
              <p v-if="invalidLocation" class="org-venue-error org-venue-coordinate-error">{{ t('organizer.venueForm.invalidCoordinates') }}</p>
            </div>
          </section>

          <p v-if="saveError" class="org-venue-error org-venue-save-error" role="alert">{{ saveError }}</p>
          <footer class="org-venue-form-actions">
            <button v-if="isEditing" class="org-button org-button--quiet" type="button" @click="resetForm">{{ t('organizer.venueForm.cancelEdit') }}</button>
            <button class="org-button org-button--gold" type="submit" :disabled="saving">
              <svg class="org-icon" aria-hidden="true"><use :href="isEditing ? '#org-check-circle' : '#org-plus-circle'" /></svg>
              {{ saving ? t('organizer.venueForm.saving') : isEditing ? t('organizer.venueForm.saveChanges') : t('organizer.venueForm.addVenue') }}
            </button>
          </footer>
        </form>
      </section>

      <section class="org-panel org-existing-venues" aria-labelledby="existing-venues-title">
        <header class="org-venue-section-heading org-existing-venues__heading">
          <div>
            <h2 id="existing-venues-title">{{ t('organizer.pages.venues.existing') }} <span>({{ venues.length }})</span></h2>
            <p>{{ t('organizer.pages.venues.listSubtitle') }}</p>
          </div>
          <label class="org-select-label org-venue-sort">
            <span>{{ t('organizer.pages.venues.sortBy') }}</span>
            <select v-model="sortOrder" :aria-label="t('organizer.pages.venues.sortBy')">
              <option value="asc">{{ t('organizer.pages.venues.nameAsc') }}</option>
              <option value="desc">{{ t('organizer.pages.venues.nameDesc') }}</option>
            </select>
          </label>
        </header>
        <div class="org-venue-list-tools">
          <label class="org-search">
            <svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg>
            <input v-model="query" type="search" :placeholder="t('organizer.pages.venues.search')">
          </label>
        </div>
        <div v-if="venuesLoading && !venuesLoaded" class="org-empty" role="status">{{ t('organizer.common.loading') }}</div>
        <div v-else-if="venuesError && !venuesLoaded" class="org-empty" role="alert">
          <p>{{ t('organizer.common.error') }}</p>
          <button class="org-button org-button--quiet" type="button" @click="retryVenues">{{ t('organizer.common.retry') }}</button>
        </div>
        <div v-else-if="visibleVenues.length" class="org-venue-list">
          <article v-for="venue in visibleVenues" :key="venue.id" class="org-venue-list-row">
            <img v-if="venue.image" class="org-venue-list-row__image" :src="venue.image" :alt="venue.name">
            <div v-else class="org-venue-list-row__image org-venue-list-row__image--empty" aria-hidden="true"><svg class="org-icon"><use href="#org-building" /></svg></div>
            <div class="org-venue-list-row__info">
              <div class="org-venue-list-row__title">
                <h3><bdi dir="auto">{{ venue.name }}</bdi></h3>
              </div>
              <p><svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg><span>{{ venue.address }}</span></p>
              <small><svg class="org-icon" aria-hidden="true"><use href="#org-globe" /></svg><bdi dir="auto">{{ venue.city }}, {{ venue.country }}</bdi></small>
              <span class="org-venue-list-row__tables"><svg class="org-icon" aria-hidden="true"><use href="#org-scoreboard" /></svg><b>{{ venue.tableCount ?? venue.tables }}</b> {{ t('organizer.venueForm.tableCount') }}</span>
            </div>
            <div class="org-venue-list-row__controls">
              <div class="org-venue-list-row__status">
                <span v-if="data?.defaultVenueId === venue.id || venue.isDefault" class="org-venue-default-badge"><svg class="org-icon" aria-hidden="true"><use href="#org-award" /></svg>{{ t('organizer.venueForm.default') }}</span>
                <span v-else-if="venue.active" class="org-venue-status-badge"><span class="org-venue-status-badge__dot" aria-hidden="true"></span>{{ t('organizer.venueForm.active') }}</span>
              </div>
              <div class="org-venue-list-row__actions">
                <button class="org-button org-button--small org-button--outline" type="button" @click="editVenue(venue)"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>{{ t('organizer.pages.venues.edit') }}</button>
                <button v-if="data?.defaultVenueId !== venue.id && !venue.isDefault" class="org-text-action org-venue-set-default" type="button" :disabled="Boolean(settingDefaultVenueId)" @click="setDefault(venue)"><svg class="org-icon" aria-hidden="true"><use href="#org-award" /></svg>{{ t('organizer.venueForm.setDefault') }}</button>
                <button
                  class="org-venue-delete-button"
                  type="button"
                  :aria-label="`${t('common.actions.delete')} ${venue.name}`"
                  :title="`${t('common.actions.delete')} ${venue.name}`"
                  :disabled="Boolean(deletingVenueId)"
                  @click="deleteVenue(venue)"
                ><svg class="org-icon" aria-hidden="true"><use href="#org-trash" /></svg></button>
              </div>
            </div>
          </article>
        </div>
        <p v-else-if="venuesLoaded" class="org-empty org-venue-empty">{{ t('organizer.pages.venues.empty') }}</p>
      </section>
    </div>
  </div>
</template>
