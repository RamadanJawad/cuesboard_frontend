<script setup>
import { computed } from 'vue';

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  paid: { type: Boolean, default: false },
});
const emit = defineEmits(['update:modelValue']);
const methods = ['online_payment_link', 'cash', 'bank_transfer'];
const selected = computed(() => Array.isArray(props.modelValue) ? props.modelValue : []);
function toggle(method, checked) {
  const next = checked ? [...new Set([...selected.value, method])] : selected.value.filter((item) => item !== method);
  emit('update:modelValue', next);
}
</script>

<template>
  <fieldset class="ct-field ct-col-12 ct-payment-methods" :aria-invalid="Boolean(error)">
    <legend>{{ $t('paymentUi.acceptedMethods') }}<i v-if="paid">*</i></legend>
    <p class="ct-payment-methods__help">{{ $t(paid ? 'paymentUi.acceptedMethodsPaidHelp' : 'paymentUi.acceptedMethodsFreeHelp') }}</p>
    <div class="ct-payment-methods__grid">
      <label
        v-for="method in methods"
        :key="method"
        class="ct-payment-method-card"
        :class="{ 'is-selected': selected.includes(method) }"
      >
        <input type="checkbox" :value="method" :checked="selected.includes(method)" @change="toggle(method, $event.target.checked)">
        <span class="ct-payment-method-card__icon" aria-hidden="true">
          <svg v-if="method === 'online_payment_link'" viewBox="0 0 24 24" fill="none">
            <path d="M9.5 14.5 14.5 9.5M7.2 16.8l-1.4 1.4a4.1 4.1 0 0 1-5.8-5.8l4-4a4.1 4.1 0 0 1 5.8 0M16.8 7.2l1.4-1.4a4.1 4.1 0 0 1 5.8 5.8l-4 4a4.1 4.1 0 0 1-5.8 0" />
          </svg>
          <svg v-else-if="method === 'cash'" viewBox="0 0 24 24" fill="none">
            <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
            <path d="M6 8.5a2 2 0 0 1-2 2M18 8.5a2 2 0 0 0 2 2M6 15.5a2 2 0 0 0-2-2M18 15.5a2 2 0 0 1 2-2M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none">
            <path d="M3 9h18L12 3 3 9ZM5 20h14M4 22h16M6.5 10v8M11 10v8M15.5 10v8M20 10v8" />
          </svg>
        </span>
        <span class="ct-payment-method-card__copy">
          <strong>{{ $t(`paymentUi.methods.${method}`) }}</strong>
          <small>{{ $t(`paymentUi.descriptions.${method}`) }}</small>
        </span>
      </label>
    </div>
    <small v-if="error" class="error" role="alert">{{ error }}</small>
  </fieldset>
</template>

<style scoped>
.ct-payment-methods { display: grid; grid-column: 1 / -1; gap: 0; min-width: 0; margin: 0; padding: 0; border: 0; }
.ct-payment-methods legend { margin-bottom: 5px; color: var(--text-primary); font-size: 11px; font-weight: 750; }
.ct-payment-methods legend i { margin-inline-start: 3px; color: var(--danger); font-style: normal; }
.ct-payment-methods__help { margin: 0 0 11px; color: var(--text-secondary); font-size: 11px; line-height: 1.45; }
.ct-payment-methods__grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.ct-payment-method-card {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 20px;
  grid-template-rows: 34px auto 1fr;
  gap: 10px 7px;
  min-width: 0;
  min-height: 146px;
  padding: 13px;
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  background: linear-gradient(145deg, var(--ct-panel), color-mix(in srgb, var(--ct-field) 72%, var(--ct-panel)));
  color: var(--text-primary);
  cursor: pointer;
  transition: border-color .16s ease, box-shadow .16s ease, background .16s ease, transform .16s ease;
}
.ct-payment-method-card:hover { transform: translateY(-1px); border-color: color-mix(in srgb, var(--accent-primary) 48%, var(--border-subtle)); box-shadow: 0 7px 16px color-mix(in srgb, var(--accent-primary) 8%, transparent); }
.ct-payment-method-card.is-selected { border-color: var(--accent-primary); background: linear-gradient(145deg, color-mix(in srgb, var(--accent-primary) 8%, var(--ct-panel)), var(--ct-panel)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent-primary) 18%, transparent); }
.ct-payment-method-card:focus-within { outline: 3px solid color-mix(in srgb, var(--accent-primary) 18%, transparent); outline-offset: 2px; }
.ct-payment-method-card input { grid-column: 2; grid-row: 1; width: 18px; height: 18px; justify-self: end; margin: 0; accent-color: var(--accent-primary); cursor: pointer; }
.ct-payment-method-card__icon { display: grid; grid-column: 1; grid-row: 1; width: 34px; height: 34px; place-items: center; border: 1px solid color-mix(in srgb, var(--accent-primary) 15%, var(--border-subtle)); border-radius: 9px; background: color-mix(in srgb, var(--accent-primary) 7%, var(--ct-panel)); color: var(--accent-primary); }
.ct-payment-method-card__icon svg { width: 19px; height: 19px; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.65; }
.ct-payment-method-card__copy { display: grid; grid-column: 1 / -1; grid-row: 2 / 4; align-content: start; gap: 5px; min-width: 0; }
.ct-payment-method-card__copy strong { color: var(--text-primary); font-size: 11px; font-weight: 750; line-height: 1.3; }
.ct-payment-method-card__copy small { color: var(--text-secondary); font-size: 10px; font-weight: 400; line-height: 1.45; }
.ct-payment-methods > small.error { display: block; margin-top: 8px; color: var(--danger); font-size: 10px; }
@media (max-width: 720px) {
  .ct-payment-methods__grid { grid-template-columns: 1fr; gap: 8px; }
  .ct-payment-method-card { grid-template-columns: 36px minmax(0, 1fr) 20px; grid-template-rows: auto auto; align-items: center; gap: 3px 10px; min-height: 0; padding: 11px 12px; }
  .ct-payment-method-card input { grid-column: 3; grid-row: 1 / 3; }
  .ct-payment-method-card__icon { grid-column: 1; grid-row: 1 / 3; }
  .ct-payment-method-card__copy { grid-column: 2; grid-row: 1 / 3; gap: 3px; }
}
</style>
