<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import CountrySelect from '../components/players/CountrySelect.vue';
import PlayerEditPreview from '../components/players/PlayerEditPreview.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { authService } from '../services/modules/auth.service';
import { createEmptyPlayerProfile } from '../utils/emptyPlayerProfile';
import { findDefaultCountry } from '../constants/defaultRegion.js';
import '../assets/styles/player-edit.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t } = useI18n();
const search = ref('');
const draft = ref(null);
const selectedFiles = ref({ image: null, cover: null });
const errors = ref({});
const saving = ref(false);
const saveError = ref(false);
const resolvingCurrentPlayer = ref(false);
const currentPlayerError = ref('');
const currentPlayerId = ref('');
const isNewProfileSetup = ref(false);
const { message: toast, showNotice } = useTimedNotice(2600);
const player = computed(() => store.getters['players/profile']);
const loading = computed(() => resolvingCurrentPlayer.value || store.getters['players/profileLoading']);
const loadError = computed(() => currentPlayerError.value || store.getters['players/profileError']);
const notFound = computed(() => store.getters['players/profileNotFound']);
const bioLength = computed(() => draft.value?.bio?.length || 0);
const countries = computed(() => store.getters['countries/items']);
const countriesLoading = computed(() => store.getters['countries/loading']);
const countriesError = computed(() => store.getters['countries/error']);
const selectedCountry = computed(() => countries.value.find((country) => (
  country.iso2 === draft.value?.countryCode
  || (draft.value?.countryId != null && String(country.id) === String(draft.value.countryId))
)));
const statuses = ['professional', 'semiProfessional', 'amateur'];
const genders = ['male', 'female', 'other', 'preferNotToSay'];
const socialFields = ['website', 'instagram', 'facebook', 'youtube'];

onMounted(() => store.dispatch('countries/fetch').catch(() => {}));

function applyNewProfileCountryDefault() {
  if (!isNewProfileSetup.value || !draft.value || draft.value.countryCode || draft.value.countryId != null && String(draft.value.countryId).trim()) return;
  const country = findDefaultCountry(countries.value);
  if (!country) return;
  draft.value.countryId = String(country.id);
  draft.value.countryCode = country.iso2;
}

function retryCountries() {
  store.dispatch('countries/fetch', { force: true }).catch(() => {});
}

function editableCopy(profile) {
  const country = countries.value.find((item) => (
    (profile.country_id != null && String(item.id) === String(profile.country_id))
    || (profile.countryId != null && String(item.id) === String(profile.countryId))
    || (profile.countryCode && item.iso2 === profile.countryCode)
  ));
  const playingStatus = profile.playing_status || profile.playingStatus;
  return {
    name: profile.full_name || profile.name || '',
    countryId: profile.country_id ?? profile.countryId ?? country?.id ?? null,
    countryCode: profile.countryCode || country?.iso2 || '',
    city: profile.city || '',
    playingStatus: profile.profileSetup ? '' : ({ pro: 'professional', 'semi-pro': 'semiProfessional', semi_professional: 'semiProfessional' }[playingStatus] || playingStatus || 'professional'),
    birthDate: profile.birthdate || profile.birthDate || '',
    gender: ({ prefer_not_to_say: 'preferNotToSay' }[profile.gender] || profile.gender || ''),
    bio: profile.bio || '',
    image: profile.image || '',
    coverImage: profile.cover || profile.coverImage || profile.heroImage || '',
    socialLinks: {
      website: profile.social_links?.website ?? profile.socialLinks?.website ?? '',
      instagram: profile.social_links?.instagram ?? profile.socialLinks?.instagram ?? '',
      facebook: profile.social_links?.facebook ?? profile.socialLinks?.facebook ?? '',
      youtube: profile.social_links?.youtube ?? profile.socialLinks?.youtube ?? '',
    },
  };
}

let loadVersion = 0;
async function loadProfile() {
  const version = ++loadVersion;
  isNewProfileSetup.value = false;
  draft.value = null;
  selectedFiles.value = { image: null, cover: null };
  errors.value = {};
  saveError.value = false;
  currentPlayerError.value = '';
  const existingSetupProfile = store.getters['players/profile'];
  if (existingSetupProfile?.profileSetup) {
    isNewProfileSetup.value = true;
    currentPlayerId.value = String(existingSetupProfile.id || '');
    draft.value = editableCopy(existingSetupProfile);
    applyNewProfileCountryDefault();
    return;
  }

  resolvingCurrentPlayer.value = true;
  try {
    const response = await authService.getProfile();
    if (version !== loadVersion) return;
    const profileData = response?.data;
    const playerData = profileData?.player || profileData?.user?.player;
    const userId = profileData?.id || profileData?.user?.id;
    if (!playerData || typeof playerData !== 'object' || Array.isArray(playerData)) {
      const emptyProfile = createEmptyPlayerProfile(userId);
      store.commit('players/SET_PROFILE', emptyProfile);
      isNewProfileSetup.value = true;
      currentPlayerId.value = String(emptyProfile.id || '');
      draft.value = editableCopy(emptyProfile);
      applyNewProfileCountryDefault();
      return;
    }
    const currentPlayer = { ...playerData, profileSetup: false };
    store.commit('players/SET_PROFILE', currentPlayer);
    currentPlayerId.value = String(playerData.id || userId || '');
    draft.value = editableCopy(currentPlayer);
  } catch (error) {
    if (version === loadVersion) currentPlayerError.value = error instanceof Error ? error.message : t('playerDetails.loadError');
  } finally {
    if (version === loadVersion) resolvingCurrentPlayer.value = false;
  }
}
watch(() => route.params.id, loadProfile, { immediate: true });
watch(countries, (items) => {
  applyNewProfileCountryDefault();
  if (!draft.value || draft.value.countryCode || draft.value.countryId == null) return;
  const country = items.find((item) => String(item.id) === String(draft.value.countryId));
  if (country) draft.value.countryCode = country.iso2;
});

function clearError(field) {
  if (errors.value[field]) {
    const next = { ...errors.value };
    delete next[field];
    errors.value = next;
  }
  saveError.value = false;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && date <= new Date();
}

function validUrl(value) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); }
  catch { return false; }
}

function postSaveDestination() {
  const requested = typeof route.query.returnTo === 'string' ? route.query.returnTo : '';
  if (requested.startsWith('/') && !requested.startsWith('//')) {
    const resolved = router.resolve(requested);
    if (resolved.matched.length) return requested;
  }
  return { name: 'player-dashboard' };
}

function validate() {
  const next = {};
  if (!draft.value.name.trim()) next.name = t('editProfile.required');
  if (!countries.value.some((country) => country.iso2 === draft.value.countryCode)) next.countryCode = t('editProfile.required');
  if (!statuses.includes(draft.value.playingStatus)) next.playingStatus = t('editProfile.required');
  if (draft.value.birthDate && !validDate(draft.value.birthDate)) next.birthDate = t('editProfile.invalidDate');
  if (draft.value.bio.length > 300) next.bio = t('editProfile.bioTooLong');
  for (const field of socialFields) {
    const value = draft.value.socialLinks[field].trim();
    if (value && !validUrl(value)) next[field] = t('editProfile.invalidUrl');
  }
  errors.value = next;
  if (Object.keys(next).length) {
    requestAnimationFrame(() => document.querySelector('.pe-field [aria-invalid="true"]')?.focus());
    return false;
  }
  return true;
}

async function selectImage(event, field, maxMegabytes) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  const errorKey = field === 'image' ? 'image' : 'coverImage';
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    errors.value = { ...errors.value, [errorKey]: t('editProfile.imageTypeError') };
    return;
  }
  if (file.size > maxMegabytes * 1024 * 1024) {
    errors.value = { ...errors.value, [errorKey]: t('editProfile.imageSizeError', { size: maxMegabytes }) };
    return;
  }
  try {
    const image = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    draft.value[field] = image;
    selectedFiles.value = { ...selectedFiles.value, [field === 'image' ? 'image' : 'cover']: file };
    clearError(errorKey);
  } catch {
    errors.value = { ...errors.value, [errorKey]: t('editProfile.imageReadError') };
  }
}

async function save(navigate) {
  if (!draft.value || saving.value || !validate()) return;
  saving.value = true;
  saveError.value = false;
  try {
    const changes = {
      ...draft.value, name: draft.value.name.trim(), city: draft.value.city.trim(), bio: draft.value.bio.trim(),
      country: selectedCountry.value?.name || '',
      countryId: selectedCountry.value?.id ?? draft.value.countryId,
      countryFlagEmoji: selectedCountry.value?.flagEmoji || '',
      imageFile: selectedFiles.value.image,
      coverFile: selectedFiles.value.cover,
      socialLinks: Object.fromEntries(socialFields.map((field) => [field, draft.value.socialLinks[field].trim()])),
    };
    const updated = await store.dispatch('players/saveProfile', { id: currentPlayerId.value, changes });
    currentPlayerId.value = String(updated.id || currentPlayerId.value);
    selectedFiles.value = { image: null, cover: null };
    draft.value = editableCopy(updated);
    if (navigate) {
      if (typeof route.query.returnTo === 'string') await store.dispatch('auth/refreshProfile');
      await router.push(postSaveDestination());
    }
    else showNotice(t('editProfile.saved'));
  } catch (error) {
    console.error('Player profile update failed:', error);
    saveError.value = true;
  } finally {
    saving.value = false;
  }
}

function cancel() { router.push({ name: 'player-dashboard' }); }
</script>

<template>
  <div class="pe-page app-page">
    <CueArenaHeader v-model="search" prefix="ca" active-page="players" container-class="app-container" />
    <main>
      <section v-if="loading || (!draft && !loadError && !notFound)" class="pe-state pe-shell" role="status">{{ t('playerDetails.loading') }}</section>
      <section v-else-if="loadError" class="pe-state pe-shell"><h1>{{ t('playerDetails.loadError') }}</h1><button type="button" @click="loadProfile">{{ t('common.actions.retry') }}</button></section>
      <section v-else-if="notFound || !player" class="pe-state pe-shell"><h1>{{ t('playerDetails.notFound') }}</h1><router-link to="/players">{{ t('playerDetails.back') }}</router-link></section>
      <template v-else>
        <section class="pe-hero" :style="{ '--pe-hero-image': `url('${player.heroImage}')` }">
          <div class="pe-shell">
            <nav class="pe-breadcrumb" :aria-label="t('editProfile.title')"><router-link :to="{ name: 'player-dashboard' }">{{ t('editProfile.profileHome') }}</router-link><svg class="pe-icon" aria-hidden="true"><use href="#ca-chevron" /></svg><span aria-current="page">{{ t('editProfile.title') }}</span></nav>
            <h1>{{ t('editProfile.title') }}</h1><p>{{ t('editProfile.subtitle') }}</p>
          </div>
        </section>

        <div class="pe-shell pe-layout">
          <form id="player-edit-form" class="pe-form pe-panel" novalidate @submit.prevent="save(false)">
            <section class="pe-form-section pe-information">
              <header class="pe-section-heading"><h2>{{ t('editProfile.profileInformation') }}</h2><p>{{ t('editProfile.profileInformationHelp') }}</p></header>
              <div class="pe-fields-three">
                <label class="pe-field"><span>{{ t('editProfile.fullName') }} <em>*</em></span><input v-model="draft.name" type="text" autocomplete="name" required :aria-invalid="!!errors.name" @input="clearError('name')"><small v-if="errors.name" class="pe-error">{{ errors.name }}</small></label>
                <div class="pe-field"><label class="pe-field-label" for="pe-country-select">{{ t('editProfile.nationality') }} <em>*</em></label><CountrySelect id="pe-country-select" v-model="draft.countryCode" :countries="countries" :disabled="countriesLoading || !countries.length" :invalid="!!errors.countryCode" :placeholder="countriesLoading ? t('editProfile.countriesLoading') : countriesError ? t('editProfile.countriesUnavailable') : t('editProfile.selectNationality')" :search-placeholder="t('editProfile.searchCountries')" :no-results-label="t('editProfile.noCountriesFound')" :count-label="t('editProfile.countryCountLabel')" @update:model-value="clearError('countryCode')" /><small v-if="errors.countryCode" class="pe-error">{{ errors.countryCode }}</small><small v-if="countriesError" class="pe-country-load-error" role="alert">{{ t('editProfile.countriesUnavailable') }} <button type="button" @click="retryCountries">{{ t('common.actions.retry') }}</button></small></div>
                <label class="pe-field"><span>{{ t('editProfile.city') }}</span><input v-model="draft.city" type="text" autocomplete="address-level2"></label>
                <label class="pe-field"><span>{{ t('editProfile.playingStatus') }} <em>*</em></span><span class="pe-select"><select v-model="draft.playingStatus" required :aria-invalid="!!errors.playingStatus" @change="clearError('playingStatus')"><option value="" disabled>{{ t('editProfile.selectPlayingStatus') }}</option><option v-for="value in statuses" :key="value" :value="value">{{ t(`editProfile.status.${value}`) }}</option></select><svg class="pe-icon" aria-hidden="true"><use href="#ca-down" /></svg></span><small v-if="errors.playingStatus" class="pe-error">{{ errors.playingStatus }}</small></label>
                <label class="pe-field"><span>{{ t('editProfile.dateOfBirth') }}</span><input v-model="draft.birthDate" type="date" :max="new Date().toISOString().slice(0, 10)" :aria-invalid="!!errors.birthDate" @input="clearError('birthDate')"><small v-if="errors.birthDate" class="pe-error">{{ errors.birthDate }}</small></label>
                <label class="pe-field"><span>{{ t('editProfile.gender') }}</span><span class="pe-select"><select v-model="draft.gender"><option value=""></option><option v-for="value in genders" :key="value" :value="value">{{ t(`editProfile.genders.${value}`) }}</option></select><svg class="pe-icon" aria-hidden="true"><use href="#ca-down" /></svg></span></label>
              </div>
              <label class="pe-field pe-bio"><span>{{ t('editProfile.bio') }}</span><textarea v-model="draft.bio" rows="3" maxlength="300" :aria-invalid="!!errors.bio" @input="clearError('bio')"></textarea><small v-if="errors.bio" class="pe-error">{{ errors.bio }}</small><small class="pe-counter">{{ bioLength }}/300</small></label>
            </section>

            <section class="pe-form-section pe-social">
              <header class="pe-section-heading"><h2>{{ t('editProfile.socialLinks') }}</h2><p>{{ t('editProfile.socialLinksHelp') }}</p></header>
              <div class="pe-fields-two"><label v-for="field in socialFields" :key="field" class="pe-field"><span>{{ t(`editProfile.${field}`) }}</span><span class="pe-social-input"><svg class="pe-icon" aria-hidden="true"><use :href="`#pe-${field === 'website' ? 'link' : field}`" /></svg><input v-model="draft.socialLinks[field]" type="url" inputmode="url" :placeholder="t(`editProfile.placeholders.${field}`)" :aria-invalid="!!errors[field]" @input="clearError(field)"></span><small v-if="errors[field]" class="pe-error">{{ errors[field] }}</small></label></div>
            </section>

            <section class="pe-form-section pe-images">
              <header class="pe-section-heading"><h2>{{ t('editProfile.pictureAndCover') }}</h2><p>{{ t('editProfile.pictureAndCoverHelp') }}</p></header>
              <div class="pe-image-row">
                <div class="pe-upload pe-upload--picture">
                  <label class="pe-upload-trigger pe-upload-trigger--picture" :title="t('editProfile.changePicture')"><img v-if="draft.image || player.image" :src="draft.image || player.image" :alt="t('editProfile.profilePicture')" :style="{ objectPosition: player.imagePosition }"><svg v-else class="pe-upload-empty-person" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="17" r="8"/><path d="M8 41c1.8-8.2 7.2-12.3 16-12.3S38.2 32.8 40 41"/></svg><span><svg class="pe-icon" aria-hidden="true"><use href="#pe-camera" /></svg></span><input id="pe-profile-picture-upload" type="file" accept="image/jpeg,image/png" :aria-label="t('editProfile.changePicture')" @change="selectImage($event, 'image', 2)"></label>
                  <div class="pe-upload__details"><strong>{{ t('editProfile.profilePicture') }}</strong><label class="pe-upload__change" for="pe-profile-picture-upload"><svg class="pe-icon" aria-hidden="true"><use href="#pe-camera" /></svg>{{ t('editProfile.changePicture') }}</label><small>{{ t('editProfile.recommended', { width: 400, height: 400 }) }}</small><small>{{ t('editProfile.maxSize', { size: 2 }) }}</small><small>{{ t('editProfile.imageTypes') }}</small><small v-if="errors.image" class="pe-error">{{ errors.image }}</small></div>
                </div>
                <div class="pe-upload pe-upload--cover">
                  <div class="pe-upload__visual"><strong>{{ t('editProfile.coverImage') }}</strong><label class="pe-upload-trigger pe-upload-trigger--cover" :title="t('editProfile.changeCover')"><img v-if="draft.coverImage || player.heroImage" :src="draft.coverImage || player.heroImage" :alt="t('editProfile.coverImage')"><svg v-else class="pe-upload-empty-cover" viewBox="0 0 600 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="pe-cover-wash" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".08"/><stop offset="1" stop-color="currentColor" stop-opacity=".23"/></linearGradient></defs><rect width="600" height="180" fill="url(#pe-cover-wash)"/><circle cx="490" cy="35" r="68" fill="currentColor" opacity=".045"/><path d="M0 118Q160 90 300 120T600 105v75H0z" fill="currentColor" opacity=".12"/><rect x="82" y="76" width="436" height="68" rx="14" fill="none" stroke="currentColor" stroke-opacity=".2" stroke-width="2"/><path d="M98 91h404M98 129h404" stroke="currentColor" stroke-opacity=".12" stroke-width="2"/><circle cx="300" cy="110" r="8" fill="currentColor" opacity=".28"/><circle cx="196" cy="107" r="5" fill="currentColor" opacity=".2"/><circle cx="410" cy="115" r="5" fill="currentColor" opacity=".2"/><path d="M284 58h32" stroke="currentColor" stroke-opacity=".26" stroke-width="2" stroke-linecap="round"/></svg><span><svg class="pe-icon" aria-hidden="true"><use href="#pe-camera" /></svg></span><input id="pe-cover-image-upload" type="file" accept="image/jpeg,image/png" :aria-label="t('editProfile.changeCover')" @change="selectImage($event, 'coverImage', 5)"></label><label class="pe-upload__change" for="pe-cover-image-upload"><svg class="pe-icon" aria-hidden="true"><use href="#pe-camera" /></svg>{{ t('editProfile.changeCover') }}</label></div>
                  <div class="pe-upload__details"><small>{{ t('editProfile.recommended', { width: 1920, height: 600 }) }}</small><small>{{ t('editProfile.maxSize', { size: 5 }) }}</small><small>{{ t('editProfile.imageTypes') }}</small><small v-if="errors.coverImage" class="pe-error">{{ errors.coverImage }}</small></div>
                </div>
              </div>
            </section>
          </form>
          <PlayerEditPreview :draft="draft" :profile="player" :country="selectedCountry" />
          <footer class="pe-actions pe-panel">
            <button class="pe-cancel" type="button" @click="cancel">{{ t('common.actions.cancel') }}</button>
            <p v-if="saveError" class="pe-error" role="alert">{{ t('editProfile.saveError') }}</p>
            <div class="pe-actions__buttons"><button class="pe-save" type="submit" form="player-edit-form" :disabled="saving">{{ t('editProfile.saveChanges') }}</button><button class="pe-update" type="button" :disabled="saving" @click="save(true)">{{ t('editProfile.updateProfile') }}</button></div>
          </footer>
        </div>
      </template>
    </main>
    <CueArenaFooter @notice="showNotice" /><CueArenaMobileNav /><AppToast :message="toast" show-icon />
  </div>
</template>
