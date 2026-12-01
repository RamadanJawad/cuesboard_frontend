<script setup>
defineProps({
  title: { type: String, required: true },
  editLabel: { type: String, default: '' },
  showLink: { type: Boolean, default: true },
  entryFeeLabel: { type: String, required: true },
  entryFee: { type: String, default: '' },
  processingNote: { type: String, default: '' },
  paymentLinkLabel: { type: String, required: true },
  paymentUrl: { type: String, default: '' },
  helperText: { type: String, default: '' },
  sendLabel: { type: String, default: '' },
  emailHref: { type: String, default: '' },
  copyLabel: { type: String, required: true },
});
const emit = defineEmits(['copy', 'edit']);
</script>

<template>
  <article class="org-panel org-tour-payment org-tour-detail-secondary org-shared-payment-flow">
    <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-card" /></svg>{{ title }}</h2><button v-if="editLabel" class="org-button org-button--small org-button--outline" type="button" @click="emit('edit')">{{ editLabel }}</button></header>
    <div class="org-payment-flow-body">
      <div class="org-payment-flow-details">
        <div><svg class="org-icon" aria-hidden="true"><use href="#org-coin" /></svg><span>{{ entryFeeLabel }}</span><span class="org-payment-fee-value"><strong>{{ entryFee }}</strong><small>{{ processingNote }}</small></span></div>
        <div v-if="showLink" class="org-payment-link-row"><svg class="org-icon" aria-hidden="true"><use href="#org-link" /></svg><span>{{ paymentLinkLabel }}</span><div v-if="paymentUrl" class="org-payment-link"><input :value="paymentUrl" readonly :aria-label="paymentLinkLabel"><button type="button" :aria-label="copyLabel" @click="emit('copy')"><svg class="org-icon" aria-hidden="true"><use href="#org-copy" /></svg></button></div><span v-else class="org-payment-link-empty">{{ helperText }}</span></div>
      </div>
      <p v-if="paymentUrl && helperText" class="org-payment-helper">{{ helperText }}</p>
      <div v-if="emailHref && sendLabel" class="org-payment-actions"><a class="org-button org-button--small org-button--outline org-payment-action--emphasis" :href="emailHref"><svg class="org-icon" aria-hidden="true"><use href="#org-mail" /></svg>{{ sendLabel }}</a></div>
    </div>
  </article>
</template>
