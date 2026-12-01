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
import { apiConfig } from '../services/api/config';
import '../assets/styles/join-tournament.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t } = useI18n();
const search = ref('');
const agreementLoading = ref(false);
const currentStep = ref(2);
const paymentProofFile = ref(null);
const paymentProofPreview = ref('');
const paymentProofNote = ref('');
const paymentProofFileError = ref('');
const paymentProofInput = ref(null);
const { message: toast, showNotice } = useTimedNotice(2600);

const sourceRegistration = computed(() => store.getters['joinTournament/registration']);
const playerDashboard = computed(() => store.getters['players/dashboard']);
const currentUser = computed(() => store.getters['auth/currentUser']);
const registration = computed(() => {
  const value = sourceRegistration.value;
  if (!value) return null;
  const player = playerDashboard.value?.player || {};
  return { ...value, form: { ...value.form, fullName: player.name || currentUser.value?.name || '', country: player.country || '', email: currentUser.value?.email || '' } };
});
const loading = computed(() => store.getters['joinTournament/loading']);
const error = computed(() => store.getters['joinTournament/error']);
const agreement = computed(() => store.getters['organizer/agreements']);
const paymentProof = computed(() => store.getters['joinTournament/paymentProof']);
const paymentProofSubmitting = computed(() => store.getters['joinTournament/paymentProofLoading']);
const submitLoading = computed(() => store.getters['joinTournament/submitLoading']);
const proofSubmitted = computed(() => Boolean(paymentProof.value));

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

async function confirmPayment() {
  if (!paymentProofFile.value || paymentProofSubmitting.value) return;
  try {
    await store.dispatch('joinTournament/submitPaymentProof', {
      tournamentId: registration.value.tournamentId,
      file: paymentProofFile.value,
      note: paymentProofNote.value.trim(),
    });
    showNotice(t('joinUi.proofSubmitted'));
  } catch {
    showNotice(t('joinUi.proofError'));
  }
}

async function load() {
  currentStep.value = 2;
  clearPaymentProofSelection();
  paymentProofNote.value = '';
  store.dispatch('joinTournament/clearPaymentProof');
  agreementLoading.value = false;
  await Promise.all([
    store.dispatch('joinTournament/fetchRegistration', String(route.params.id)),
    store.dispatch('players/fetchDashboard'),
  ]);
  if (apiConfig.useMockApi) await store.dispatch('organizer/loadAgreements').catch(() => {});
}

async function submitRegistration(form) {
  if (submitLoading.value) return;
  try {
    const created = await store.dispatch('joinTournament/submitRegistration', {
      tournamentId: registration.value.tournamentId,
      notes: form.notes,
      paymentMethod: form.paymentMethod || null,
      tournament: registration.value.tournament,
    });
    await router.push({ name: 'player-registration-details', params: { registrationId: created.id } });
  } catch (submitError) {
    showNotice(submitError?.payload?.message || submitError?.message || t('registrationUi.actionError'));
  }
}

watch(() => route.params.id, load, { immediate: true });
onBeforeUnmount(clearPaymentProofSelection);
</script>

<template>
  <div class="jt-page">
    <CueArenaHeader v-model="search" prefix="ca" active-page="tournaments" container-class="app-container" />

    <main>
      <section class="jt-hero">
        <div class="app-container jt-hero__inner">
          <div class="jt-hero__copy">
            <router-link :to="{ name: 'tournament-detail', params: { id: route.params.id } }">← <span>{{ $t('join.back') }}</span></router-link>
            <h1>{{ $t('join.titleStart') }} <strong>{{ $t('join.titleAccent') }}</strong></h1>
            <p>{{ $t('join.subtitle') }}</p>
          </div>

          <div class="jt-hero__editorial" aria-hidden="true">
            <span>{{ $t('home.hero.players') }}</span><span>{{ $t('home.hero.clubs') }}</span><span>{{ $t('home.hero.community') }}</span><span>{{ $t('home.hero.brighterGame') }}</span><i></i>
          </div>
        </div>
      </section>

      <JoinTournamentProgress :current-step="currentStep" />

      <section v-if="loading || agreementLoading" class="app-container jt-state"><p>{{ $t('joinUi.loading') }}</p></section>
      <section v-else-if="error" class="app-container jt-state"><h2>{{ $t('joinUi.errorTitle') }}</h2><p>{{ error }}</p><button type="button" @click="load">{{ $t('common.actions.retry') }}</button></section>

      <section v-else-if="registration" class="app-container jt-layout">
        <div class="jt-primary-column">
          <JoinTournamentForm v-show="currentStep === 2" :initial-data="registration.form" :agreement="agreement" :accepted-payment-methods="registration.tournament.acceptedPaymentMethods || []" :paid-competition="Number(registration.tournament.entryFeeAmount) > 0" @submit="submitRegistration" @notice="showNotice" />

          <section v-if="currentStep === 3" class="jt-confirmation jt-form-card" aria-labelledby="jt-confirmation-title">
            <header class="jt-form-card__header">
              <svg class="jt-icon jt-form-card__icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 14h4" /></svg>
              <div><h2 id="jt-confirmation-title">{{ $t(proofSubmitted ? 'joinUi.proofSubmittedTitle' : 'joinUi.confirmTitle') }}</h2><p>{{ $t(proofSubmitted ? 'joinUi.proofSubmittedBody' : 'joinUi.confirmSubtitle') }}</p></div>
            </header>

            <div v-if="proofSubmitted" class="jt-proof-success" role="status" aria-live="polite">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
              <div class="jt-proof-success__content">
                <strong>{{ $t('joinUi.proofSubmittedTitle') }}</strong>
                <p>{{ $t('joinUi.proofSubmittedHelp') }}</p>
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
                      <div>
                        <h3 id="jt-proof-image-title">{{ $t('joinUi.proofImageTitle') }}</h3>
                        <p>{{ $t('joinUi.proofHelp') }}</p>
                      </div>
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
                      <div>
                        <h3 id="jt-proof-note-title">{{ $t('joinUi.proofNoteTitle') }}</h3>
                        <p>{{ $t('joinUi.proofNoteHelp') }}</p>
                      </div>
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

        <JoinTournamentSummary :competition="registration.tournament" :confirmation-step="currentStep === 3" :proof-submitted="proofSubmitted" :action-loading="submitLoading" />
      </section>
    </main>

    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
