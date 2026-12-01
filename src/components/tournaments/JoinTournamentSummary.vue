<script setup>
import { computed } from 'vue';

const props = defineProps({
  competition: { type: Object, required: true },
  competitionType: { type: String, default: 'tournament' },
  formId: { type: String, default: 'join-tournament-form' },
  confirmationStep: { type: Boolean, default: false },
  proofSubmitted: { type: Boolean, default: false },
  requestSubmitted: { type: Boolean, default: false },
  actionLoading: { type: Boolean, default: false },
});

const requiresPayment = computed(() => props.competitionType === 'league'
  ? Number(props.competition.entryFeeAmount) > 0
  : props.competition.approvalRequired === true && Number(props.competition.entryFeeAmount) > 0);
const isFreeLeague = computed(() => props.competitionType === 'league' && Number(props.competition.entryFeeAmount) <= 0);
const copy = computed(() => props.competitionType === 'league' ? {
  title: 'leagueJoin.summaryTitle',
  subtitle: 'leagueJoin.summarySubtitle',
  requestTitle: 'paymentUi.registrationRequest',
  requestBody: isFreeLeague.value ? 'leagueJoin.freeRequestBody' : 'leagueJoin.paymentBody',
  confirmTitle: 'leagueJoin.confirmTitle',
  confirmBody: 'leagueJoin.confirmBody',
  confirmNote: 'leagueJoin.confirmNote',
  instructions: isFreeLeague.value ? 'leagueJoin.freeRequestInstructions' : 'leagueJoin.paymentInstructions',
  proofSubmittedTitle: 'join.summary.proofSubmittedTitle',
  proofSubmittedBody: 'join.summary.proofSubmittedBody',
  proofSubmittedNote: 'join.summary.proofSubmittedNote',
  requestSubmittedTitle: 'leagueJoin.requestSubmittedTitle',
  requestSubmittedBody: 'leagueJoin.requestSubmittedBody',
  requestSubmittedNote: 'leagueJoin.requestSubmittedNote',
  requestJoin: 'leagueJoin.requestJoin',
  requestPayment: 'leagueJoin.requestPayment',
  requestSent: isFreeLeague.value ? 'leagueJoin.stepRegistrationDetails' : 'leagueJoin.stepRequestSent',
  requestSentSub: isFreeLeague.value ? 'leagueJoin.stepRegistrationDetailsSub' : 'leagueJoin.stepRequestSentSub',
  paymentLink: isFreeLeague.value ? 'leagueJoin.stepOrganizerReview' : 'paymentUi.paymentInstructions',
  paymentLinkSub: isFreeLeague.value ? 'leagueJoin.stepOrganizerReviewSub' : 'paymentUi.paymentInstructionsSub',
  approved: isFreeLeague.value ? 'leagueJoin.stepFreeConfirmed' : 'joinUi.approved',
  approvedSub: isFreeLeague.value ? 'leagueJoin.stepFreeConfirmedSub' : 'joinUi.approvedSub',
} : {
  title: 'join.summary.title',
  subtitle: 'join.summary.subtitle',
  requestTitle: 'paymentUi.registrationRequest',
  requestBody: requiresPayment.value ? 'join.summary.requestBody' : 'join.summary.freeRequestBody',
  confirmTitle: 'join.summary.confirmTitle',
  confirmBody: 'join.summary.confirmBody',
  confirmNote: 'join.summary.confirmNote',
  instructions: requiresPayment.value ? 'join.summary.instructions' : 'join.summary.freeRequestInstructions',
  proofSubmittedTitle: 'join.summary.proofSubmittedTitle',
  proofSubmittedBody: 'join.summary.proofSubmittedBody',
  proofSubmittedNote: 'join.summary.proofSubmittedNote',
  requestSubmittedTitle: 'join.summary.requestTitle',
  requestSubmittedBody: 'join.summary.requestBody',
  requestSubmittedNote: 'join.summary.instructions',
  requestJoin: 'common.actions.requestToJoin',
  requestPayment: 'tournaments.details.requestPayment',
  requestSent: 'joinUi.requestSent',
  requestSentSub: 'joinUi.requestSentSub',
  paymentLink: 'paymentUi.paymentInstructions',
  paymentLinkSub: 'paymentUi.paymentInstructionsSub',
  approved: 'joinUi.approved',
  approvedSub: 'joinUi.approvedSub',
});
</script>

<template>
  <aside class="jt-summary">
    <header class="jt-summary__heading">
      <svg class="jt-icon" aria-hidden="true"><use href="#i-trophy" /></svg>
      <div><h2>{{ $t(copy.title) }}</h2><p>{{ $t(copy.subtitle) }}</p></div>
    </header>

    <figure class="jt-summary__cover">
      <img :src="competition.image || '/images/player-cover-placeholder.svg'" :alt="competition.title">
    </figure>

    <h3>{{ competition.title }}</h3>

    <div class="jt-summary__details">
      <dl>
        <div><dt><svg class="jt-icon"><use href="#i-calendar" /></svg><span class="sr-only">{{ $t('common.labels.date') }}</span></dt><dd>{{ competition.dates }}</dd></div>
        <div><dt><svg class="jt-icon"><use href="#i-pin" /></svg><span class="sr-only">{{ $t('common.labels.location') }}</span></dt><dd><span :class="`flag flag--${competition.countryCode}`"></span>{{ competition.location }}</dd></div>
        <div><dt><svg class="jt-icon"><use href="#h-users" /></svg><span class="sr-only">{{ $t('common.labels.players') }}</span></dt><dd>{{ competition.playerCount == null ? $t('common.status.unavailable') : $t('joinUi.playersCount',{count:competition.playerCount}) }}</dd></div>
        <div><dt><svg class="jt-icon"><use href="#h-ball" /></svg><span class="sr-only">{{ $t('common.labels.gameType') }}</span></dt><dd>{{ competition.gameType }}</dd></div>
      </dl>

      <div class="jt-summary__organizer">
        <span>{{ competition.organizerCode }}</span>
        <p><small>{{ $t('tournaments.organizedBy') }}</small><strong>{{ competition.organizer }}</strong></p>
      </div>
    </div>

    <dl class="jt-summary__pricing">
      <div><dt>{{ $t('join.summary.entryFee') }}</dt><dd>{{ competition.entryFee }}</dd></div>
      <div class="jt-summary__total"><dt>{{ $t('join.summary.total') }}</dt><dd>{{ competition.total }}</dd></div>
    </dl>

    <section class="jt-payment">
      <header><svg v-if="confirmationStep || requestSubmitted" class="jt-icon jt-payment__card-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 14h4" /></svg><svg v-else class="jt-icon" aria-hidden="true"><use href="#i-arrow" /></svg><div><h3>{{ $t(requestSubmitted ? copy.requestSubmittedTitle : confirmationStep ? (proofSubmitted ? copy.proofSubmittedTitle : copy.confirmTitle) : copy.requestTitle) }}</h3><p>{{ $t(requestSubmitted ? copy.requestSubmittedBody : confirmationStep ? (proofSubmitted ? copy.proofSubmittedBody : copy.confirmBody) : copy.requestBody) }}</p></div></header>

      <ol v-if="!confirmationStep && !requestSubmitted">
        <li><b>1</b><span><strong>{{ $t(copy.requestSent) }}</strong><small>{{ $t(copy.requestSentSub) }}</small></span></li>
        <li><b>2</b><span><strong>{{ $t(copy.paymentLink) }}</strong><small>{{ $t(copy.paymentLinkSub) }}</small></span></li>
        <li><b>3</b><span><strong>{{ $t(copy.approved) }}</strong><small>{{ $t(copy.approvedSub) }}</small></span></li>
      </ol>

      <button v-if="!confirmationStep && !requestSubmitted" class="jt-payment__button" type="submit" :form="formId" :disabled="actionLoading">{{ $t(actionLoading ? 'paymentUi.submittingRegistration' : 'paymentUi.submitRegistration') }} <svg class="jt-icon"><use href="#i-arrow" /></svg></button>
      <p v-if="!confirmationStep && !requestSubmitted" class="jt-payment__note"><b>i</b>{{ $t(copy.instructions) }}</p>
      <p v-else class="jt-payment__note"><b>i</b>{{ $t(requestSubmitted ? copy.requestSubmittedNote : proofSubmitted ? copy.proofSubmittedNote : copy.confirmNote) }}</p>
    </section>
  </aside>
</template>
