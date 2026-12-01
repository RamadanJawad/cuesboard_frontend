<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { sanitizeRichText } from '../../utils/sanitizeRichText';

const props = defineProps({
  initialData: { type: Object, required: true },
  agreement: { type: Object, default: null },
  formId: { type: String, default: 'join-tournament-form' },
  competitionType: { type: String, default: 'tournament' },
  acceptedPaymentMethods: { type: Array, default: () => [] },
  paidCompetition: { type: Boolean, default: false },
});

const emit = defineEmits(['submit', 'notice']);
const form = reactive({ ...props.initialData, acceptedTerms: false });
const termsScroller = ref(null);
const hasReadTerms = ref(false);
const paymentMethodError = ref('');
const paymentMethodIcons = {
  online_payment_link: 'org-link',
  cash: 'org-coin',
  bank_transfer: 'org-building',
};
const safeAgreementHtml = computed(() => sanitizeRichText(props.agreement?.content || ''));
const agreementHasText = computed(() => {
  if (typeof DOMParser === 'undefined') return false;
  const parsed = new DOMParser().parseFromString(safeAgreementHtml.value, 'text/html');
  return Boolean(parsed.body.textContent?.trim());
});
const agreementRequired = computed(() => props.agreement?.required !== false);

function updateReadProgress() {
  const element = termsScroller.value;
  if (!agreementHasText.value || !element) return;
  if (element.scrollTop + element.clientHeight >= element.scrollHeight - 2) {
    hasReadTerms.value = true;
  }
}

watch(() => props.initialData, (data) => {
  Object.assign(form, data, { acceptedTerms: false, paymentMethod: '' });
}, { deep: true });

watch(() => props.agreement, async () => {
  hasReadTerms.value = false;
  form.acceptedTerms = false;
  await nextTick();
  updateReadProgress();
}, { deep: true, immediate: true });

function submit() {
  if (agreementRequired.value && !form.acceptedTerms) return;
  if (props.paidCompetition && !props.acceptedPaymentMethods.includes(form.paymentMethod)) {
    paymentMethodError.value = 'paymentUi.choosePaymentMethodError';
    return;
  }
  emit('submit', { ...form });
}
</script>

<template>
  <form :id="formId" class="jt-form" @submit.prevent="submit">
    <section class="jt-form-card">
      <header class="jt-form-card__header">
        <svg class="jt-icon jt-form-card__icon" aria-hidden="true"><use href="#i-user" /></svg>
        <div><h2>{{ $t('join.form.playerInfo') }}</h2><p>{{ $t('join.form.playerInfoSub') }}</p></div>
      </header>

      <div class="jt-fields">
        <label class="jt-field"><span>{{ $t('join.form.fullName') }}</span><input v-model="form.fullName" type="text" autocomplete="name" readonly></label>
        <label class="jt-field"><span>{{ $t('join.form.country') }}</span><input v-model="form.country" type="text" readonly></label>
        <small class="jt-field--wide">{{ $t('registrationUi.profileDetailsHint') }} <router-link :to="{ name: 'player-edit' }">{{ $t('registrationUi.editProfile') }}</router-link></small>
      </div>
    </section>

    <section v-if="paidCompetition" class="jt-form-card" aria-labelledby="join-payment-method-title">
      <header class="jt-form-card__header"><svg class="jt-icon jt-form-card__icon" aria-hidden="true"><use href="#org-card" /></svg><div><h2 id="join-payment-method-title">{{ $t('paymentUi.choosePaymentMethod') }}</h2><p>{{ $t('paymentUi.choosePaymentMethodHelp') }}</p></div></header>
      <div class="jt-fields jt-payment-method-choices">
        <label v-for="method in acceptedPaymentMethods" :key="method" class="jt-payment-method-choice">
          <input v-model="form.paymentMethod" type="radio" name="payment_method" :value="method" :required="paidCompetition && acceptedPaymentMethods.length > 0" @change="paymentMethodError = ''">
          <span class="jt-payment-method-choice__icon" aria-hidden="true"><svg class="jt-icon"><use :href="`#${paymentMethodIcons[method] || 'org-card'}`" /></svg></span>
          <span class="jt-payment-method-choice__copy"><strong>{{ $t(`paymentUi.methods.${method}`) }}</strong><small>{{ $t(`paymentUi.descriptions.${method}`) }}</small></span>
        </label>
      </div>
      <p v-if="paymentMethodError" class="jt-terms__missing" role="alert">{{ $t(paymentMethodError) }}</p>
    </section>

    <section class="jt-form-card">
      <header class="jt-form-card__header">
        <svg class="jt-icon jt-form-card__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5 12 13l9-6.5M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" /></svg>
        <div><h2>{{ $t('join.form.contact') }}</h2><p>{{ $t(competitionType === 'league' ? 'leagueJoin.contactSub' : 'join.form.contactSub') }}</p></div>
      </header>

      <div class="jt-fields">
        <label class="jt-field"><span>{{ $t('join.form.email') }}</span><input v-model="form.email" type="email" autocomplete="email" readonly></label>
      </div>
    </section>

    <section class="jt-form-card">
      <header class="jt-form-card__header">
        <svg class="jt-icon jt-form-card__icon" aria-hidden="true"><use href="#h-news" /></svg>
        <div><h2>{{ $t('join.form.additional') }}</h2><p>{{ $t('join.form.additionalSub') }}</p></div>
      </header>

      <div class="jt-fields">
        <label class="jt-field jt-field--wide"><span>{{ $t('join.form.notes') }}</span><textarea v-model="form.notes" maxlength="300" rows="2"></textarea><small class="jt-field__count">{{ form.notes.length }}/300</small></label>
      </div>
    </section>

    <section class="jt-form-card jt-terms">
      <header class="jt-form-card__header">
        <svg class="jt-icon jt-form-card__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.2 8.3-8 10-4.8-1.7-8-5-8-10V6l8-3Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></svg>
        <div><h2>{{ $t('join.form.terms') }}</h2></div>
      </header>

      <div v-if="agreementHasText" class="jt-terms__scroller" ref="termsScroller" tabindex="0" role="region" :aria-label="agreement.title || $t('join.form.terms')" @scroll.passive="updateReadProgress">
        <article class="jt-terms__document" dir="auto">
          <h3 v-if="agreement.title">{{ agreement.title }}</h3>
          <p v-if="agreement.description" class="jt-terms__description">{{ agreement.description }}</p>
          <div class="jt-terms__body" v-html="safeAgreementHtml"></div>
        </article>
      </div>

      <p v-if="agreementHasText" class="jt-terms__read-state" role="status" aria-live="polite">
        {{ hasReadTerms ? $t('join.form.termsRead') : $t('join.form.termsReadHint') }}
      </p>
      <p v-else-if="agreementRequired" class="jt-terms__missing" role="status">{{ $t('registrationUi.termsFrontendOnly') }}</p>

      <label v-if="agreementHasText || agreementRequired" class="jt-terms__row" :class="{ 'is-disabled': agreementHasText && !hasReadTerms }">
        <input v-model="form.acceptedTerms" type="checkbox" :required="agreementRequired" :disabled="agreementHasText && !hasReadTerms">
        <span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" /></svg></span>
        <p>{{ $t('join.form.acceptAgreement') }}</p>
      </label>
    </section>
  </form>
</template>

<style scoped>
.jt-payment-method-choices { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 11px; }
.jt-payment-method-choice { position: relative; display: grid; grid-template-columns: 38px minmax(0, 1fr); align-items: center; gap: 9px 12px; min-height: 92px; padding: 13px 42px 13px 13px; border: 1px solid var(--border-subtle); border-radius: 10px; background: linear-gradient(145deg, var(--surface-1), color-mix(in srgb, var(--surface-2) 58%, var(--surface-1))); cursor: pointer; transition: border-color 160ms ease, background 160ms ease, box-shadow 160ms ease, transform 160ms ease; }
.jt-payment-method-choice:hover { transform: translateY(-1px); border-color: color-mix(in srgb, var(--accent-primary) 42%, var(--border-subtle)); box-shadow: 0 5px 15px color-mix(in srgb, var(--accent-primary) 8%, transparent); }
.jt-payment-method-choice:has(input:checked) { border-color: var(--accent-primary); background: linear-gradient(145deg, color-mix(in srgb, var(--accent-primary) 7%, var(--surface-1)), var(--surface-1)); box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent-primary) 58%, transparent), 0 6px 17px color-mix(in srgb, var(--accent-primary) 9%, transparent); }
.jt-payment-method-choice__icon { width: 36px; height: 36px; display: grid; place-items: center; border: 1px solid color-mix(in srgb, var(--accent-primary) 15%, var(--border-subtle)); border-radius: 9px; background: color-mix(in srgb, var(--accent-primary) 7%, var(--surface-2)); color: var(--accent-text); }
.jt-payment-method-choice__icon .jt-icon { width: 19px; height: 19px; }
.jt-payment-method-choice__copy { display: grid; gap: 4px; min-width: 0; }
.jt-payment-method-choice__copy strong { color: var(--text-primary); font-size: 12px; font-weight: 750; line-height: 1.35; }
.jt-payment-method-choice__copy small { color: var(--text-secondary); font-size: 10px; line-height: 1.5; }
.jt-payment-method-choice input { appearance: none; position: absolute; inset-block-start: 15px; inset-inline-end: 15px; width: 18px; height: 18px; display: grid; place-items: center; margin: 0; border: 1px solid var(--border-strong); border-radius: 50%; background: var(--surface-1); cursor: pointer; transition: background 150ms ease, border-color 150ms ease, box-shadow 150ms ease; }
.jt-payment-method-choice input::after { width: 7px; height: 7px; border-radius: 50%; background: var(--on-accent); content: ''; transform: scale(0); transition: transform 150ms ease; }
.jt-payment-method-choice input:checked { border-color: var(--accent-primary); background: var(--accent-primary); }
.jt-payment-method-choice input:checked::after { transform: scale(1); }
.jt-payment-method-choice input:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 3px; }
@media (max-width: 760px) { .jt-payment-method-choices { grid-template-columns: 1fr; } }
</style>
