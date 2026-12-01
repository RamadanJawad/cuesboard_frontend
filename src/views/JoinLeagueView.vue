<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import JoinTournamentForm from '../components/tournaments/JoinTournamentForm.vue';
import JoinTournamentProgress from '../components/tournaments/JoinTournamentProgress.vue';
import JoinTournamentSummary from '../components/tournaments/JoinTournamentSummary.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import '../assets/styles/join-tournament.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, locale } = useI18n();
const search = ref('');
const currentStep = ref(2);
const paymentProofFile = ref(null);
const paymentProofPreview = ref('');
const paymentProofNote = ref('');
const paymentProofFileError = ref('');
const paymentProofInput = ref(null);
const { message: toast, showNotice } = useTimedNotice(2600);

const sourceRegistration = computed(() => store.getters['joinLeague/registration']);
const playerDashboard = computed(() => store.getters['players/dashboard']);
const currentUser = computed(() => store.getters['auth/currentUser']);
const registration = computed(() => {
  const value = sourceRegistration.value;
  if (!value) return null;
  const player = playerDashboard.value?.player || {};
  return { ...value, form: { ...value.form, fullName: player.name || currentUser.value?.name || '', country: player.country || '', email: currentUser.value?.email || '' } };
});
const loading = computed(() => store.getters['joinLeague/loading']);
const error = computed(() => store.getters['joinLeague/error']);
const joinRequest = computed(() => store.getters['joinLeague/joinRequest']);
const joinRequestLoading = computed(() => store.getters['joinLeague/joinRequestLoading']);
const paymentProof = computed(() => store.getters['joinLeague/paymentProof']);
const paymentProofSubmitting = computed(() => store.getters['joinLeague/paymentProofLoading']);
const agreement = computed(() => registration.value?.agreement || null);
const hasPayment = computed(() => Number(registration.value?.league?.entryFee) > 0);
const requestSubmitted = computed(() => Boolean(joinRequest.value) && !hasPayment.value);
const proofSubmitted = computed(() => Boolean(paymentProof.value));
const summaryCompetition = computed(() => {
  const league = registration.value?.league;
  if (!league) return null;

  const numberFormatLocale = locale.value === 'ar' ? 'ar-OM' : 'en-OM';
  const dateFormatter = new Intl.DateTimeFormat(numberFormatLocale, { day: 'numeric', month: 'short', year: 'numeric' });
  const formatDate = (date) => date ? dateFormatter.format(new Date(`${date}T12:00:00`)) : '';
  const fee = Number(league.entryFee) || 0;
  const currency = league.currency || '';
  let money = new Intl.NumberFormat(numberFormatLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(fee);
  if (currency) {
    try { money = new Intl.NumberFormat(numberFormatLocale, { style: 'currency', currency, minimumFractionDigits: 2 }).format(fee); }
    catch { money = `${money} ${currency}`; }
  }
  const organizer = league.organizer?.name || '';
  const organizerCode = organizer.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 4).toUpperCase();
  const dates = [formatDate(league.startDate), formatDate(league.endDate)].filter(Boolean).join(' – ');

  return {
    title: league.name,
    image: league.coverImage || '/images/player-cover-placeholder.svg',
    dates: dates || t('leagueJoin.dateToBeAnnounced'),
    location: league.location || league.country || t('leagueJoin.locationToBeAnnounced'),
    countryCode: league.organizer?.flag || '',
    playerCount: league.playerCount == null || league.playerCount === '' || !Number.isFinite(Number(league.playerCount)) ? null : Number(league.playerCount),
    gameType: league.gameType || '',
    organizer,
    organizerCode,
    entryFeeAmount: fee,
    entryFee: money,
    total: money,
  };
});

function clearPaymentProofSelection() {
  if (paymentProofPreview.value) URL.revokeObjectURL(paymentProofPreview.value);
  paymentProofFile.value = null;
  paymentProofPreview.value = '';
  paymentProofFileError.value = '';
  if (paymentProofInput.value) paymentProofInput.value.value = '';
}

function handlePaymentProof(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    paymentProofFileError.value = t('joinUi.proofTypeError');
    event.target.value = '';
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    paymentProofFileError.value = t('joinUi.proofSizeError');
    event.target.value = '';
    return;
  }

  clearPaymentProofSelection();
  paymentProofFile.value = file;
  paymentProofPreview.value = URL.createObjectURL(file);
}

async function submitRegistration(form) {
  if (joinRequestLoading.value) return;
  try {
    await store.dispatch('joinLeague/submitJoinRequest', {
      leagueId: registration.value.leagueId,
      form,
      league: { ...registration.value.league, name: registration.value.league.name, type: 'league' },
    });
    const created = store.getters['joinLeague/joinRequest'];
    await router.push({ name: 'player-registration-details', params: { registrationId: created.id } });
  } catch (error) {
    showNotice(error?.payload?.message || error?.message || t('leagueJoin.requestError'));
  }
}

async function confirmPayment() {
  if (!paymentProofFile.value || paymentProofSubmitting.value) return;
  try {
    await store.dispatch('joinLeague/submitPaymentProof', {
      leagueId: registration.value.leagueId,
      file: paymentProofFile.value,
      note: paymentProofNote.value.trim(),
    });
    showNotice(t('joinUi.proofSubmitted'));
  } catch {
    showNotice(t('joinUi.proofError'));
  }
}

function load() {
  currentStep.value = 2;
  clearPaymentProofSelection();
  paymentProofNote.value = '';
  store.dispatch('joinLeague/reset');
  Promise.all([
    store.dispatch('joinLeague/fetchRegistration', String(route.params.leagueId)),
    store.dispatch('players/fetchDashboard'),
  ]);
}

watch(() => route.params.leagueId, load, { immediate: true });
onBeforeUnmount(clearPaymentProofSelection);
</script>

<template>
  <div class="jt-page">
    <CueArenaHeader v-model="search" prefix="ca" active-page="leagues" container-class="app-container" />

    <main>
      <section class="jt-hero">
        <div class="app-container jt-hero__inner">
          <div class="jt-hero__copy">
            <router-link :to="{ name: 'league-details', params: { leagueId: route.params.leagueId } }">← <span>{{ $t('leagueJoin.back') }}</span></router-link>
            <h1>{{ $t('leagueJoin.titleStart') }} <strong>{{ $t('leagueJoin.titleAccent') }}</strong></h1>
            <p>{{ $t('leagueJoin.subtitle') }}</p>
          </div>

          <div class="jt-hero__editorial" aria-hidden="true">
            <span>{{ $t('home.hero.players') }}</span><span>{{ $t('home.hero.clubs') }}</span><span>{{ $t('home.hero.community') }}</span><span>{{ $t('home.hero.brighterGame') }}</span><i></i>
          </div>
        </div>
      </section>

      <JoinTournamentProgress :current-step="currentStep" first-step-key="league" :third-step-key="requestSubmitted ? 'requestSent' : hasPayment ? 'confirm' : 'joinRequest'" />

      <section v-if="loading" class="app-container jt-state"><p>{{ $t('joinUi.loading') }}</p></section>
      <section v-else-if="error" class="app-container jt-state"><h2>{{ $t('joinUi.errorTitle') }}</h2><p>{{ error }}</p><button type="button" @click="load">{{ $t('common.actions.retry') }}</button></section>

      <section v-else-if="registration && summaryCompetition" class="app-container jt-layout">
        <div class="jt-primary-column">
          <JoinTournamentForm
            v-show="currentStep === 2"
            :initial-data="registration.form"
            :agreement="agreement"
            :accepted-payment-methods="registration.league.acceptedPaymentMethods || []"
            :paid-competition="Number(registration.league.entryFee) > 0"
            form-id="join-league-form"
            competition-type="league"
            @submit="submitRegistration"
            @notice="showNotice"
          />

          <section v-if="currentStep === 3" class="jt-confirmation jt-form-card" aria-labelledby="jt-confirmation-title">
            <header class="jt-form-card__header">
              <svg class="jt-icon jt-form-card__icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 14h4" /></svg>
              <div>
                <h2 id="jt-confirmation-title">{{ $t(requestSubmitted ? 'leagueJoin.requestSubmittedTitle' : proofSubmitted ? 'joinUi.proofSubmittedTitle' : 'joinUi.confirmTitle') }}</h2>
                <p>{{ $t(requestSubmitted ? 'leagueJoin.requestSubmittedBody' : proofSubmitted ? 'joinUi.proofSubmittedBody' : 'joinUi.confirmSubtitle') }}</p>
              </div>
            </header>

            <div v-if="requestSubmitted || proofSubmitted" class="jt-proof-success" role="status" aria-live="polite">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
              <div class="jt-proof-success__content">
                <strong>{{ $t(requestSubmitted ? 'leagueJoin.requestSubmittedTitle' : 'joinUi.proofSubmittedTitle') }}</strong>
                <p>{{ $t(requestSubmitted ? 'leagueJoin.requestSubmittedHelp' : 'joinUi.proofSubmittedHelp') }}</p>
                <div v-if="paymentProof?.note" class="jt-proof-success__note">
                  <small>{{ $t('joinUi.proofNoteSubmitted') }}</small>
                  <p>{{ paymentProof.note }}</p>
                </div>
              </div>
            </div>

            <template v-else>
              <div class="jt-confirmation__content">
                <div class="jt-confirmation__fields">
                  <section class="jt-proof-section" aria-labelledby="jt-proof-image-title">
                    <header class="jt-proof-section__heading">
                      <span>01</span>
                      <div><h3 id="jt-proof-image-title">{{ $t('joinUi.proofImageTitle') }}</h3><p>{{ $t('joinUi.proofHelp') }}</p></div>
                    </header>

                    <label v-if="!paymentProofPreview" class="jt-proof-upload">
                      <input ref="paymentProofInput" type="file" accept="image/jpeg,image/png,image/webp" :aria-label="$t('joinUi.uploadProof')" @change="handlePaymentProof">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4" /></svg>
                      <strong>{{ $t('joinUi.uploadProof') }}</strong>
                      <small>{{ $t('joinUi.proofFileHelp') }}</small>
                    </label>

                    <div v-else class="jt-proof-preview">
                      <img :src="paymentProofPreview" :alt="$t('joinUi.proofPreviewAlt')">
                      <div><strong>{{ paymentProofFile?.name }}</strong><small>{{ $t('joinUi.proofReady') }}</small><button class="jt-proof-remove" type="button" @click="clearPaymentProofSelection">{{ $t('common.actions.remove') }}</button></div>
                    </div>
                  </section>

                  <section class="jt-proof-section jt-proof-section--note" aria-labelledby="jt-proof-note-title">
                    <header class="jt-proof-section__heading">
                      <span>02</span>
                      <div><h3 id="jt-proof-note-title">{{ $t('joinUi.proofNoteTitle') }}</h3><p>{{ $t('joinUi.proofNoteHelp') }}</p></div>
                    </header>
                    <label class="jt-proof-note">
                      <span>{{ $t('joinUi.proofNoteLabel') }}</span>
                      <textarea v-model="paymentProofNote" maxlength="500" rows="6" :placeholder="$t('joinUi.proofNotePlaceholder')" aria-describedby="jt-proof-note-count"></textarea>
                      <small id="jt-proof-note-count">{{ paymentProofNote.length }}/500</small>
                    </label>
                  </section>
                </div>

                <p v-if="paymentProofFileError" class="jt-proof-error" role="alert">{{ paymentProofFileError }}</p>

                <div class="jt-confirmation__actions">
                  <button class="jt-confirmation__back" type="button" @click="currentStep = 2">{{ $t('joinUi.backToPlayerInfo') }}</button>
                  <button class="jt-payment__button jt-proof-submit" type="button" :disabled="!paymentProofFile || paymentProofSubmitting" @click="confirmPayment">
                    {{ $t(paymentProofSubmitting ? 'joinUi.uploadingProof' : 'joinUi.submitProof') }}
                    <svg class="jt-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
                  </button>
                </div>
              </div>
            </template>
          </section>
        </div>

        <JoinTournamentSummary
          :competition="summaryCompetition"
          competition-type="league"
          form-id="join-league-form"
          :confirmation-step="currentStep === 3 && hasPayment"
          :proof-submitted="proofSubmitted"
          :request-submitted="requestSubmitted"
          :action-loading="joinRequestLoading"
        />
      </section>
    </main>

    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
