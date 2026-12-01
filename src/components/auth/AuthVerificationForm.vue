<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  email: { type: String, required: true },
  backLabel: { type: String, required: true },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  notice: { type: String, default: '' },
  resendLoading: { type: Boolean, default: false },
  resendResetKey: { type: Number, default: 0 },
});
const emit = defineEmits(['verify', 'back', 'change-email', 'resend', 'clear-error']);
const { t } = useI18n();
const digits = ref(['', '', '', '']);
const inputRefs = ref([]);
const cooldown = ref(60);
let timer;

const code = computed(() => digits.value.join(''));
const maskedEmail = computed(() => {
  const [local = '', domain = ''] = props.email.trim().split('@');
  if (!domain) return props.email;
  const visible = local.length > 2 ? local.slice(0, 2) : local.slice(0, 1);
  return `${visible}***@${domain}`;
});
const formattedCooldown = computed(() => `00:${String(cooldown.value).padStart(2, '0')}`);

function normalizeDigits(value) {
  return value
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/\D/g, '')
    .slice(0, 4);
}

function setCode(value, focusEnd = true) {
  const normalized = normalizeDigits(value);
  digits.value = Array.from({ length: 4 }, (_, index) => normalized[index] || '');
  emit('clear-error');
  if (focusEnd) inputRefs.value[Math.min(normalized.length, 3)]?.focus();
}

function onInput(index, event) {
  const value = normalizeDigits(event.target.value);
  if (value.length > 1) {
    setCode(value);
    return;
  }
  digits.value[index] = value;
  event.target.value = value;
  emit('clear-error');
  if (value && index < 3) inputRefs.value[index + 1]?.focus();
  if (digits.value.every(Boolean)) emit('verify', code.value);
}

function onKeydown(index, event) {
  if (event.key === 'Backspace' && !digits.value[index] && index > 0) {
    digits.value[index - 1] = '';
    inputRefs.value[index - 1]?.focus();
  } else if (event.key === 'ArrowLeft' && index > 0) {
    event.preventDefault();
    inputRefs.value[index - 1]?.focus();
  } else if (event.key === 'ArrowRight' && index < 3) {
    event.preventDefault();
    inputRefs.value[index + 1]?.focus();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    submit();
  }
}

function onPaste(event) {
  const pasted = normalizeDigits(event.clipboardData?.getData('text') || '');
  if (!pasted) return;
  event.preventDefault();
  setCode(pasted, false);
  inputRefs.value[Math.min(pasted.length, 3)]?.focus();
  if (pasted.length === 4) emit('verify', pasted);
}

function submit() {
  if (props.loading || code.value.length !== 4) return;
  emit('verify', code.value);
}

function resend() {
  if (cooldown.value > 0 || props.resendLoading) return;
  emit('resend');
}

watch(() => props.email, () => {
  digits.value = ['', '', '', ''];
  cooldown.value = 60;
});
watch(() => props.resendResetKey, () => {
  cooldown.value = 60;
  digits.value = ['', '', '', ''];
  inputRefs.value[0]?.focus();
});

onMounted(() => {
  timer = window.setInterval(() => {
    if (cooldown.value > 0) cooldown.value -= 1;
  }, 1000);
  inputRefs.value[0]?.focus();
});
onBeforeUnmount(() => window.clearInterval(timer));
</script>

<template>
  <section class="auth-verification" aria-labelledby="auth-verification-title">
    <button class="auth-verification__back" type="button" :disabled="loading || resendLoading" @click="emit('back')">
      <svg aria-hidden="true"><use href="#i-arrow" /></svg>
      <span>{{ backLabel }}</span>
    </button>

    <header class="auth-verification__heading">
      <span class="auth-verification__mark" aria-hidden="true">
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></svg>
      </span>
      <h2 id="auth-verification-title">{{ t('authVerification.title') }}</h2>
      <p>{{ t('authVerification.description') }}</p>
    </header>

    <div class="auth-verification__email">
      <span class="auth-verification__email-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></svg>
      </span>
      <span class="auth-verification__email-copy">
        <small>{{ t('authVerification.sentTo') }}</small>
        <strong dir="ltr">{{ maskedEmail }}</strong>
      </span>
    </div>

    <form class="auth-verification__form" novalidate @submit.prevent="submit">
      <div class="auth-verification__digits" dir="ltr" role="group" :aria-label="t('authVerification.codeLabel')" @paste="onPaste">
        <input
          v-for="(_, index) in digits"
          :key="index"
          :ref="(element) => { inputRefs[index] = element; }"
          :value="digits[index]"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          autocomplete="one-time-code"
          maxlength="4"
          placeholder="—"
          dir="ltr"
          :aria-label="t('authVerification.digitLabel', { number: index + 1 })"
          :aria-invalid="Boolean(error)"
          :aria-describedby="error ? 'auth-verification-error' : undefined"
          :disabled="loading || resendLoading"
          @input="onInput(index, $event)"
          @keydown="onKeydown(index, $event)"
        >
      </div>
      <p v-if="error" id="auth-verification-error" class="auth-verification__feedback auth-verification__feedback--error" role="alert">{{ error }}</p>

      <div class="auth-verification__resend">
        <span>{{ t('authVerification.didntReceive') }}</span>
        <button type="button" :disabled="cooldown > 0 || resendLoading || loading" @click="resend">
          <span v-if="resendLoading" class="auth-verification__spinner" aria-hidden="true"></span>
          {{ t(resendLoading ? 'authVerification.resending' : 'authVerification.resend') }}
        </button>
        <span v-if="cooldown > 0" class="auth-verification__countdown" dir="ltr">{{ formattedCooldown }}</span>
      </div>
      <p v-if="notice" class="auth-verification__feedback" role="status">{{ notice }}</p>

      <button class="login-submit auth-verification__submit" type="submit" :disabled="loading || resendLoading || code.length !== 4" :aria-busy="loading">
        <span>{{ t(loading ? 'authVerification.verifying' : 'authVerification.verify') }}</span>
        <svg v-if="!loading" aria-hidden="true"><use href="#i-arrow" /></svg>
        <span v-else class="auth-verification__spinner" aria-hidden="true"></span>
      </button>
    </form>

    <div class="auth-verification__divider"><span></span></div>
    <button class="auth-verification__change" type="button" :disabled="loading || resendLoading" @click="emit('change-email')">{{ t('authVerification.changeEmail') }}</button>
    <p class="auth-verification__security">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 4.6-2.9 8-7 10-4.1-2-7-5.4-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></svg>
      {{ t('authVerification.security') }}
    </p>
  </section>
</template>

<style scoped>
.auth-verification { display: grid; width: 100%; gap: 0; color: var(--text-primary); text-align: center; }
.auth-verification__back { min-height: 40px; justify-self: start; display: inline-flex; align-items: center; gap: 8px; margin: 0 0 20px; border: 1px solid var(--border-subtle); border-radius: 8px; padding: 0 12px; background: var(--surface-2); color: var(--text-secondary); font: inherit; font-size: 13px; font-weight: 650; cursor: pointer; transition: border-color .16s ease, color .16s ease, background .16s ease; }
.auth-verification__back:hover:not(:disabled) { border-color: var(--login-accent); background: color-mix(in srgb, var(--login-accent) 6%, var(--surface-2)); color: var(--login-accent); }
.auth-verification__back:disabled { opacity: .6; cursor: wait; }
.auth-verification__back svg { width: 16px; height: 16px; flex: 0 0 16px; transform: scaleX(-1); }
.auth-verification__heading { margin: 0 0 25px; }
.auth-verification__heading h2 { margin: 0; color: var(--text-primary); font-family: Georgia, "Times New Roman", serif; font-size: clamp(34px, 3.6vw, 50px); font-weight: 700; letter-spacing: -.045em; line-height: 1.12; }
.auth-verification__heading p { max-width: 380px; margin: 12px auto 0; color: var(--text-secondary); font-size: 17px; line-height: 1.55; }
.auth-verification__email { display: flex; min-height: 80px; align-items: center; justify-content: center; gap: 14px; margin-bottom: 26px; padding: 13px 18px; border: 1px solid color-mix(in srgb, var(--login-accent) 18%, var(--border-subtle)); border-radius: 13px; background: color-mix(in srgb, var(--login-accent) 4%, var(--surface-2)); direction: ltr; }
.auth-verification__email-icon { display: grid; width: 42px; height: 42px; flex: 0 0 42px; place-items: center; border-radius: 12px; background: color-mix(in srgb, var(--login-accent) 10%, var(--surface-1)); color: var(--login-accent); }
.auth-verification__email-icon svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.auth-verification__email-copy { display: grid; min-width: 0; gap: 3px; }
.auth-verification__email-copy small { color: var(--text-secondary); font-size: 12px; }
.auth-verification__email-copy strong { color: var(--text-primary); font-size: 15px; font-weight: 700; overflow-wrap: anywhere; text-align: center; }
html[dir="rtl"] .auth-verification__email-copy { direction: rtl; text-align: center; }
.auth-verification__email-copy { text-align: center; }
.auth-verification__form { display: grid; gap: 0; }
.auth-verification__digits { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(9px, 1.5vw, 15px); margin-bottom: 16px; }
.auth-verification__digits input { width: 100%; aspect-ratio: 1 / 1; max-height: 100px; padding: 0; border: 1.5px solid var(--login-border); border-radius: 12px; outline: 0; background: var(--login-control); color: var(--text-primary); font-size: clamp(27px, 3vw, 36px); font-variant-numeric: tabular-nums; font-weight: 650; text-align: center; transition: border-color .16s ease, box-shadow .16s ease, background .16s ease; }
.auth-verification__digits input::placeholder { color: var(--text-muted); opacity: 1; }
.auth-verification__digits input:focus { border-color: var(--login-accent); background: var(--surface-1); box-shadow: 0 0 0 4px color-mix(in srgb, var(--login-accent) 13%, transparent); }
.auth-verification__digits input[aria-invalid="true"] { border-color: #bb2842; }
.auth-verification__resend { display: flex; min-height: 28px; flex-wrap: wrap; align-items: center; justify-content: center; gap: 5px 8px; margin-bottom: 17px; color: var(--text-secondary); font-size: 12px; }
.auth-verification__resend button, .auth-verification__change { display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 0; background: transparent; color: var(--login-accent); cursor: pointer; font: inherit; font-weight: 750; }
.auth-verification__resend button:disabled { color: var(--text-muted); cursor: default; }
.auth-verification__countdown { color: var(--text-muted); font-variant-numeric: tabular-nums; }
.auth-verification__feedback { margin: -5px 0 12px; color: var(--text-secondary); font-size: 12px; line-height: 1.4; }
.auth-verification__feedback--error { color: #bb2842; }
.auth-verification__submit { min-height: 64px; margin-top: 0; font-size: 18px; }
.auth-verification__submit svg { width: 20px; height: 20px; }
html[dir="rtl"] .auth-verification__submit svg { transform: scaleX(-1); }
html[dir="rtl"] .auth-verification__back { justify-self: start; }
html[dir="rtl"] .auth-verification__back svg { transform: none; }
.auth-verification__divider { display: flex; align-items: center; gap: 15px; margin: 21px 0 14px; }
.auth-verification__divider::before, .auth-verification__divider::after { height: 1px; flex: 1; background: var(--login-border); content: ''; }
.auth-verification__divider span { display: none; }
.auth-verification__change { justify-self: center; font-size: 14px; text-decoration: underline; text-underline-offset: 4px; }
.auth-verification__change:disabled { opacity: .65; cursor: wait; }
.auth-verification__security { display: flex; align-items: center; justify-content: center; gap: 7px; margin: 22px 0 0; color: var(--text-secondary); font-size: 11px; line-height: 1.45; }
.auth-verification__security svg { width: 17px; height: 17px; flex: 0 0 17px; fill: none; stroke: var(--login-accent); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
html[dir="rtl"] .auth-verification__heading h2 { font-family: inherit; letter-spacing: 0; }
html[dir="rtl"] .auth-verification { font-family: "Noto Sans Arabic", "Noto Naskh Arabic", Tahoma, Arial, system-ui, sans-serif; }
html[dir="rtl"] .auth-verification__heading { text-align: right; }
html[dir="rtl"] .auth-verification__heading h2 { line-height: 1.35; text-wrap: initial; }
html[dir="rtl"] .auth-verification__heading p { direction: rtl; letter-spacing: 0; line-height: 1.8; }
.auth-verification__spinner { width: 15px; height: 15px; border: 2px solid currentColor; border-inline-end-color: transparent; border-radius: 50%; animation: auth-verify-spin .7s linear infinite; }
@keyframes auth-verify-spin { to { transform: rotate(360deg); } }

/* Premium verification treatment: a clear return path, quiet mail emblem, and focused code-entry surface. */
.auth-verification__back { min-height: 38px; margin-bottom: 22px; border-color: transparent; padding-inline: 8px 12px; background: transparent; color: var(--login-copy-muted); }
.auth-verification__back:hover:not(:disabled) { border-color: color-mix(in srgb, var(--login-accent) 22%, var(--border-subtle)); background: color-mix(in srgb, var(--login-accent) 6%, var(--surface-1)); }
.auth-verification__heading { margin-bottom: 28px; }
.auth-verification__mark { width: 56px; height: 56px; display: grid; place-items: center; margin: 0 auto 16px; border: 1px solid color-mix(in srgb, var(--login-accent) 28%, var(--border-subtle)); border-radius: 17px; background: radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--login-accent) 14%, transparent), transparent 76%), var(--surface-2); color: var(--login-accent); box-shadow: inset 0 1px rgba(255,255,255,.22), 0 8px 22px color-mix(in srgb, var(--login-accent) 8%, transparent); }
.auth-verification__mark svg { width: 25px; height: 25px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.auth-verification__heading h2 { font-size: clamp(31px, 3.1vw, 43px); }
.auth-verification__heading p { max-width: 400px; margin-top: 9px; font-size: 15px; line-height: 1.65; }
.auth-verification__email { min-height: 76px; margin-bottom: 22px; border-color: color-mix(in srgb, var(--login-accent) 22%, var(--border-subtle)); border-radius: 14px; background: linear-gradient(115deg, color-mix(in srgb, var(--login-accent) 7%, var(--surface-1)), var(--surface-1)); box-shadow: inset 0 1px rgba(255,255,255,.24), 0 7px 18px rgba(35, 25, 20, .045); }
.auth-verification__email-icon { border: 1px solid color-mix(in srgb, var(--login-accent) 20%, var(--border-subtle)); border-radius: 12px; }
.auth-verification__email-copy small { font-size: 11px; letter-spacing: .02em; }
.auth-verification__email-copy strong { font-size: 14px; letter-spacing: .01em; }
.auth-verification__digits { max-width: 440px; margin: 0 auto 16px; gap: clamp(10px, 1.6vw, 16px); }
.auth-verification__digits input { max-height: 88px; border: 1px solid var(--login-border); border-radius: 14px; background: linear-gradient(160deg, var(--surface-1), var(--login-control)); box-shadow: inset 0 1px rgba(255,255,255,.2), 0 4px 12px rgba(30, 21, 17, .035); font-size: clamp(28px, 3vw, 36px); transition: border-color .18s ease, box-shadow .18s ease, background .18s ease, transform .18s ease; }
.auth-verification__digits input:hover:not(:disabled) { border-color: color-mix(in srgb, var(--login-accent) 44%, var(--login-border)); }
.auth-verification__digits input:focus { transform: translateY(-2px); box-shadow: 0 0 0 4px color-mix(in srgb, var(--login-accent) 12%, transparent), 0 8px 18px color-mix(in srgb, var(--login-accent) 9%, transparent); }
.auth-verification__digits input:focus-visible { outline: 2px solid color-mix(in srgb, var(--login-accent) 58%, transparent); outline-offset: 3px; }
.auth-verification__digits input:disabled { cursor: wait; opacity: .72; }
.auth-verification__resend { min-height: 34px; margin-bottom: 18px; font-size: 13px; }
.auth-verification__resend button:not(:disabled):hover, .auth-verification__change:hover:not(:disabled) { color: var(--login-accent-hover); text-decoration: underline; text-underline-offset: 4px; }
.auth-verification__feedback { border-radius: 8px; padding: 8px 11px; background: color-mix(in srgb, var(--login-accent) 5%, var(--surface-1)); line-height: 1.55; }
.auth-verification__feedback--error { border: 1px solid color-mix(in srgb, #bb2842 22%, transparent); background: color-mix(in srgb, #bb2842 7%, var(--surface-1)); }
.auth-verification__submit { min-height: 58px; border-radius: 11px; font-size: 17px; font-weight: 750; box-shadow: 0 8px 20px color-mix(in srgb, var(--login-accent) 18%, transparent); }
.auth-verification__divider { margin-block: 20px 12px; }
.auth-verification__change { min-height: 36px; font-size: 13px; }
.auth-verification__security { max-width: 390px; justify-self: center; margin-top: 18px; color: var(--text-muted); font-size: 11px; line-height: 1.55; }
html[dir="rtl"] .auth-verification__heading p { line-height: 1.85; }
@media (max-width: 560px) { .auth-verification__email { justify-content: flex-start; } .auth-verification__digits input { border-radius: 10px; } .auth-verification__heading h2 { font-size: 34px; } }
@media (max-width: 560px) { .auth-verification__back { min-height: 36px; margin-bottom: 17px; } .auth-verification__mark { width: 50px; height: 50px; margin-bottom: 13px; border-radius: 15px; } .auth-verification__heading { margin-bottom: 23px; } .auth-verification__heading p { font-size: 14px; } .auth-verification__email { min-height: 68px; margin-bottom: 19px; padding-inline: 12px; } .auth-verification__digits { gap: 9px; } .auth-verification__digits input { max-height: 76px; border-radius: 12px; } .auth-verification__submit { min-height: 54px; } .auth-verification__security { margin-top: 15px; } }
@media (prefers-reduced-motion: reduce) { .auth-verification__digits input { transition: none; } .auth-verification__spinner { animation-duration: 1.5s; } }
</style>
