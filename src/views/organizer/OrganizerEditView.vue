<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import CountrySelect from '../../components/players/CountrySelect.vue';
import TimeZoneSelect from '../../components/organizer/TimeZoneSelect.vue';
import { DEFAULT_REGION, resolveInitialCountry } from '../../constants/defaultRegion.js';
import { organizerTimezoneValidationMessage } from '../../utils/organizerProfileValidation.js';
import '../../assets/styles/player-edit.css';
import '../../assets/styles/organizer-edit.css?year-picker=1';

const router = useRouter();
const route = useRoute();
const store = useStore();
const { t } = useI18n();
const countries = computed(() => store.getters['countries/items']);
const countriesLoading = computed(() => store.getters['countries/loading']);
const countriesError = computed(() => store.getters['countries/error']);
const organizerProfile = computed(() => store.getters['organizer/profile']);
const establishedYearOptions = Array.from(
  { length: new Date().getFullYear() - 1799 },
  (_, index) => String(new Date().getFullYear() - index),
);
const draft = ref(emptyDraft());
const selectedLogo = ref(null);
const logoPreview = ref('');
const logoError = ref('');
const saveAttempted = ref(false);
const saveError = ref('');
const saveSuccess = ref(false);
const profileRefreshFailed = ref(false);
const saving = ref(false);
const timezoneTouched = ref(false);
const timezoneValidationError = ref('');
const suggestedTimezonePlaceholder = computed(() => t('organizer.editProfilePage.timezoneSuggestedPlaceholder', { timezone: DEFAULT_REGION.timezone }));
const quickCreateReturnTo = computed(() => {
  if (typeof route.query.returnTo !== 'string') return '';
  const resolved = router.resolve(route.query.returnTo);
  return resolved.name === 'tournament-create' && resolved.query.mode === 'quick' ? resolved.fullPath : '';
});
const countryCode = computed({
  get() {
    const country = countries.value.find((item) => String(item.id) === String(draft.value.countryId));
    return country?.iso2 || '';
  },
  set(iso2) {
    const country = countries.value.find((item) => item.iso2 === iso2);
    draft.value.countryId = country ? String(country.id) : '';
  },
});

function emptyDraft() {
  return { countryId: '', name: '', email: '', phone: '', establishedAt: '', logo: '', timezone: '' };
}

function applyCountrySuggestion() {
  if (draft.value.countryId) return;
  const profile = organizerProfile.value;
  const profileCountry = profile?.country || {};
  const country = resolveInitialCountry(countries.value, {}, {
    id: profile?.country_id ?? profile?.countryId ?? profileCountry.id,
    iso2: profileCountry.iso2 || profile?.countryCode || '',
    iso3: profileCountry.iso3 || '',
    name: profileCountry.name || (typeof profileCountry === 'string' ? profileCountry : ''),
  });
  if (country) draft.value.countryId = String(country.id);
}

function resetForm(profile = organizerProfile.value) {
  draft.value = {
    countryId: profile?.country_id == null ? '' : String(profile.country_id),
    name: profile?.name || '',
    email: profile?.email || '',
    phone: profile?.phone || '',
    establishedAt: profile?.established_at == null ? '' : String(profile.established_at),
    logo: profile?.logo || '',
    timezone: typeof profile?.timezone === 'string' ? profile.timezone : '',
  };
  timezoneTouched.value = false;
  selectedLogo.value = null;
  logoPreview.value = '';
  logoError.value = '';
  saveAttempted.value = false;
  saveError.value = '';
  timezoneValidationError.value = '';
  saveSuccess.value = false;
  profileRefreshFailed.value = false;
  applyCountrySuggestion();
}

watch(organizerProfile, resetForm, { immediate: true, flush: 'sync' });
watch(countries, applyCountrySuggestion);
onMounted(() => store.dispatch('countries/fetch').catch(() => {}));

function retryCountries() {
  store.dispatch('countries/fetch', { force: true }).catch(() => {});
}

async function chooseLogo(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    logoError.value = t('organizer.editProfilePage.logoInvalid');
    return;
  }
  try {
    const preview = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    selectedLogo.value = file;
    logoPreview.value = String(preview || '');
    logoError.value = '';
  } catch {
    selectedLogo.value = null;
    logoPreview.value = '';
    logoError.value = t('organizer.editProfilePage.logoInvalid');
  }
}

function cancel() {
  resetForm();
  if (quickCreateReturnTo.value) router.push(quickCreateReturnTo.value);
  else if (store.getters['organizer/profileNotFound']) router.push('/');
  else router.push({ name: 'organizer-overview' });
}

function updateTimezone(value) {
  draft.value.timezone = value;
  timezoneTouched.value = true;
  timezoneValidationError.value = '';
  saveError.value = '';
  saveSuccess.value = false;
}

function clearTimezone() {
  updateTimezone('');
}

async function save() {
  saveAttempted.value = true;
  saveError.value = '';
  saveSuccess.value = false;
  profileRefreshFailed.value = false;
  timezoneValidationError.value = '';
  saving.value = true;
  try {
    await store.dispatch('organizer/saveProfile', {
      countryId: draft.value.countryId,
      name: draft.value.name.trim(),
      email: draft.value.email.trim(),
      phone: draft.value.phone.trim(),
      establishedAt: draft.value.establishedAt,
      logoFile: selectedLogo.value,
      ...(timezoneTouched.value ? { timezone: draft.value.timezone || null } : {}),
    });
    await store.dispatch('auth/refreshProfile').catch(() => { profileRefreshFailed.value = true; });
    saveSuccess.value = true;
  } catch (error) {
    timezoneValidationError.value = organizerTimezoneValidationMessage(error);
    saveError.value = error?.payload?.message || timezoneValidationError.value || error?.message || t('organizer.editProfilePage.saveFailed');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="pe-page organizer-edit-page">
    <div>
      <section class="pe-hero" :style="{ '--pe-hero-image': `url('/images/background.png')` }">
        <div class="pe-shell">
          <nav class="pe-breadcrumb" :aria-label="t('organizer.editProfilePage.title')">
            <RouterLink :to="{ name: 'organizer-overview' }">{{ t('organizer.editProfilePage.organizer') }}</RouterLink>
            <svg class="pe-icon" aria-hidden="true"><use href="#ca-chevron" /></svg>
            <span aria-current="page">{{ t('organizer.editProfilePage.title') }}</span>
          </nav>
          <h1>{{ t('organizer.editProfilePage.title') }}</h1>
          <p>{{ t('organizer.editProfilePage.subtitle') }}</p>
        </div>
      </section>

      <div class="pe-shell organizer-edit-shell">
        <form id="organizer-edit-form" class="pe-form pe-panel organizer-edit-form" novalidate @submit.prevent="save">
          <section class="pe-form-section pe-information">
            <header class="pe-section-heading">
              <h2>{{ t('organizer.editProfilePage.detailsTitle') }}</h2>
              <p>{{ t('organizer.editProfilePage.detailsHelp') }}</p>
            </header>

            <div class="pe-fields-two organizer-edit-fields">
              <label class="pe-field">
                <span>{{ t('organizer.editProfilePage.name') }}</span>
                <input v-model="draft.name" type="text" autocomplete="organization">
              </label>
              <label class="pe-field">
                <span>{{ t('organizer.editProfilePage.email') }}</span>
                <input v-model="draft.email" type="email" autocomplete="email" dir="auto">
              </label>
              <label class="pe-field">
                <span>{{ t('organizer.editProfilePage.phone') }}</span>
                <input v-model="draft.phone" type="tel" autocomplete="tel" dir="ltr" :placeholder="t('organizer.editProfilePage.phonePlaceholder')">
              </label>
              <div class="pe-field">
                <label class="pe-field-label" for="oe-country-select">{{ t('organizer.editProfilePage.country') }}</label>
                <CountrySelect
                  id="oe-country-select"
                  v-model="countryCode"
                  :countries="countries"
                  :disabled="countriesLoading || !countries.length"
                  :placeholder="countriesLoading ? t('editProfile.countriesLoading') : countriesError ? t('editProfile.countriesUnavailable') : t('editProfile.selectNationality')"
                  :search-placeholder="t('editProfile.searchCountries')"
                  :no-results-label="t('editProfile.noCountriesFound')"
                  :count-label="t('editProfile.countryCountLabel')"
                />
                <small v-if="countriesError" class="pe-country-load-error" role="alert">
                  {{ t('editProfile.countriesUnavailable') }}
                  <button type="button" @click="retryCountries">{{ t('common.actions.retry') }}</button>
                </small>
              </div>
              <label class="pe-field organizer-established-year">
                <span>{{ t('organizer.editProfilePage.establishedAt') }}</span>
                <span class="organizer-year-picker">
                  <svg class="organizer-year-picker__calendar" width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3.75" y="5.25" width="16.5" height="15" rx="2.25" stroke="currentColor" stroke-width="1.6" />
                    <path d="M7.5 3.75v3M16.5 3.75v3M4.5 9h15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                  </svg>
                  <select v-model="draft.establishedAt" dir="ltr">
                    <option value="">{{ t('organizer.editProfilePage.selectYear') }}</option>
                    <option v-for="year in establishedYearOptions" :key="year" :value="year">{{ year }}</option>
                  </select>
                  <svg class="organizer-year-picker__chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="m7 10 5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </span>
              </label>
              <div class="pe-field organizer-timezone-field">
                <label class="pe-field-label" for="oe-timezone-select">{{ t('organizer.editProfilePage.timezone') }}</label>
                <TimeZoneSelect
                  id="oe-timezone-select"
                  :model-value="draft.timezone"
                  :invalid="Boolean(timezoneValidationError)"
                  :placeholder="draft.timezone || suggestedTimezonePlaceholder"
                  :search-placeholder="t('organizer.editProfilePage.timezoneSearch')"
                  :no-results-label="t('organizer.editProfilePage.timezoneNoResults')"
                  :count-label="t('organizer.editProfilePage.timezoneCount')"
                  @update:model-value="updateTimezone"
                />
                <small v-if="timezoneValidationError" class="pe-error" role="alert">{{ timezoneValidationError }}</small>
                <small v-else-if="!draft.timezone" class="organizer-timezone-help" role="status">{{ t('organizer.editProfilePage.timezoneNotConfigured') }}</small>
                <small v-else class="organizer-timezone-help">{{ t('organizer.editProfilePage.timezoneSavedAs') }} <bdi dir="ltr">{{ draft.timezone }}</bdi></small>
                <button v-if="draft.timezone" class="organizer-timezone-clear" type="button" @click="clearTimezone">{{ t('organizer.editProfilePage.clearTimezone') }}</button>
              </div>
            </div>
          </section>

          <section class="pe-form-section organizer-edit-logo-section">
            <header class="pe-section-heading">
              <h2>{{ t('organizer.editProfilePage.logoTitle') }}</h2>
              <p>{{ t('organizer.editProfilePage.logoHelp') }}</p>
            </header>
            <div class="organizer-edit-logo-card">
              <div class="organizer-edit-logo-preview">
                <img v-if="logoPreview || draft.logo" :src="logoPreview || draft.logo" :alt="t('organizer.editProfilePage.logoAlt')">
                <svg v-else class="pe-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#org-building" /></svg>
              </div>
              <div class="organizer-edit-logo-copy">
                <strong>{{ t('organizer.editProfilePage.logoAlt') }}</strong>
                <span>{{ selectedLogo?.name || t('organizer.editProfilePage.logoHelp') }}</span>
                <small v-if="logoError" class="pe-error" role="alert">{{ logoError }}</small>
                <input id="oe-logo-upload" class="organizer-edit-file-input" type="file" accept="image/*" @change="chooseLogo">
                <label class="pe-upload__change" for="oe-logo-upload">
                  <svg class="pe-icon" aria-hidden="true"><use href="#pe-camera" /></svg>
                  {{ t('organizer.editProfilePage.uploadLogo') }}
                </label>
              </div>
            </div>
          </section>
        </form>

        <footer class="pe-actions pe-panel organizer-edit-actions">
          <p v-if="saveError" class="organizer-edit-save-note pe-error" role="alert">{{ saveError }}</p>
          <p v-else-if="profileRefreshFailed" class="organizer-edit-save-note pe-error" role="status">{{ t('upgrade.profileRefreshFailed') }}</p>
          <p v-else-if="saveSuccess" class="organizer-edit-save-note" role="status">{{ t('organizer.editProfilePage.saveSuccess') }}</p>
          <p v-else class="organizer-edit-save-note">{{ t('organizer.editProfilePage.saveNotice') }}</p>
          <div class="pe-actions__buttons">
            <RouterLink v-if="saveSuccess && quickCreateReturnTo" class="pe-cancel organizer-timezone-return" :to="quickCreateReturnTo">{{ t('organizer.editProfilePage.returnToQuickCreate') }}</RouterLink>
            <button class="pe-cancel" type="button" @click="cancel">{{ t('organizer.editProfilePage.cancel') }}</button>
            <button class="pe-update" type="submit" form="organizer-edit-form" :disabled="saving">{{ saving ? t('organizer.editProfilePage.saving') : t('organizer.editProfilePage.save') }}</button>
          </div>
        </footer>
      </div>
    </div>
  </div>
</template>

<style scoped>
.organizer-timezone-field { position: relative; }
.organizer-timezone-help { display: block; margin-top: 6px; color: var(--text-secondary); font-size: 11px; line-height: 1.5; }
.organizer-timezone-help bdi { color: var(--text-primary); font-weight: 700; }
.organizer-timezone-clear { justify-self: start; border: 0; margin-top: 3px; padding: 2px 0; color: var(--accent-text); background: transparent; font: inherit; font-size: 11px; font-weight: 700; cursor: pointer; }
.organizer-timezone-clear:hover { text-decoration: underline; text-underline-offset: 3px; }
.organizer-timezone-clear:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 3px; border-radius: 3px; }
@media (max-width: 640px) { .organizer-timezone-return { width: 100%; text-align: center; } }
</style>
