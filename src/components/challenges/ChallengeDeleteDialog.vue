<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  open: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['close', 'confirm']);
const { t, locale } = useI18n();
const dialog = ref(null);
let returnFocusTarget = null;

watch(() => props.open, async (open) => {
  if (!open) return;
  returnFocusTarget = document.activeElement;
  await nextTick();
  (dialog.value?.querySelector('.challenge-delete-dialog__keep') || dialog.value)?.focus?.();
}, { immediate: true });

function close() {
  if (!props.loading) emit('close');
}

function trapFocus(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
    return;
  }
  if (event.key !== 'Tab') return;
  const targets = [...(dialog.value?.querySelectorAll('button:not(:disabled)') || [])];
  if (!targets.length) return;
  const first = targets[0];
  const last = targets[targets.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

onBeforeUnmount(() => {
  requestAnimationFrame(() => returnFocusTarget?.focus?.());
});
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="challenge-delete-layer" :dir="locale.startsWith('ar') ? 'rtl' : 'ltr'" @click.self="close">
      <section
        ref="dialog"
        class="challenge-delete-dialog"
        role="alertdialog"
        aria-modal="true"
        :aria-busy="loading ? 'true' : 'false'"
        tabindex="-1"
        aria-labelledby="challenge-delete-title"
        aria-describedby="challenge-delete-description"
        @keydown="trapFocus"
      >
        <span class="challenge-delete-dialog__icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></svg></span>
        <h2 id="challenge-delete-title">{{ t('challenges.deleteConfirmTitle') }}</h2>
        <p id="challenge-delete-description">{{ t('challenges.deleteConfirmDescription') }}</p>
        <p v-if="error" class="challenge-delete-dialog__error" role="alert">{{ error }}</p>
        <footer>
          <button class="challenge-delete-dialog__keep" type="button" :disabled="loading" @click="close">{{ t('challenges.keepChallenge') }}</button>
          <button class="challenge-delete-dialog__confirm" type="button" :disabled="loading" @click="$emit('confirm')">{{ loading ? t('challenges.deleting') : t('challenges.deleteChallenge') }}</button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.challenge-delete-layer { position: fixed; z-index: 1000; inset: 0; display: grid; place-items: center; overflow-y: auto; padding: 18px; background: color-mix(in srgb, var(--bg-base) 72%, transparent); backdrop-filter: blur(5px); }
.challenge-delete-dialog { width: min(440px, 100%); border: 1px solid var(--border-subtle); border-radius: 16px; padding: clamp(22px, 5vw, 30px); color: var(--text-primary); background: var(--surface-1); box-shadow: var(--shadow-lg); outline: none; }
.challenge-delete-dialog__icon { display: grid; width: 42px; height: 42px; place-items: center; border: 1px solid color-mix(in srgb, var(--danger, #b83a4b) 28%, var(--border-subtle)); border-radius: 12px; color: var(--danger, #b83a4b); background: color-mix(in srgb, var(--danger, #b83a4b) 8%, var(--surface-1)); }
.challenge-delete-dialog__icon svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.challenge-delete-dialog h2 { margin: 18px 0 8px; font-size: 20px; letter-spacing: -.035em; }
.challenge-delete-dialog > p { margin: 0; color: var(--text-secondary); font-size: 13px; line-height: 1.55; }
.challenge-delete-dialog > .challenge-delete-dialog__error { margin-top: 12px; color: var(--danger, #b83a4b); font-size: 12px; }
.challenge-delete-dialog footer { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 9px; margin-top: 22px; }
.challenge-delete-dialog footer button { min-height: 42px; border: 1px solid var(--border-subtle); border-radius: 9px; padding: 0 14px; font: inherit; font-size: 12px; font-weight: 750; cursor: pointer; }
.challenge-delete-dialog footer button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.challenge-delete-dialog footer button:disabled { opacity: .55; cursor: not-allowed; }
.challenge-delete-dialog__keep { color: var(--text-secondary); background: var(--surface-2); }
.challenge-delete-dialog__confirm { border-color: color-mix(in srgb, var(--danger, #b83a4b) 65%, transparent) !important; color: #fff; background: var(--danger, #b83a4b); }
@media (max-width: 480px) { .challenge-delete-dialog footer { display: grid; grid-template-columns: 1fr; }.challenge-delete-dialog footer button { width: 100%; } }
</style>
