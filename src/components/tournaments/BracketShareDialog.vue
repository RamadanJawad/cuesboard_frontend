<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  url: { type: String, required: true },
  title: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  disabledReason: { type: String, default: '' },
});

const emit = defineEmits(['copied']);
const { t, locale } = useI18n();
const opened = ref(false);
const copyState = ref('');
const input = ref(null);
const dialogId = `bracket-share-${useId()}`;

async function openDialog() {
  if (props.disabled || !props.url) return;
  copyState.value = '';
  opened.value = true;
  await nextTick();
  input.value?.focus();
  input.value?.select();
}

function closeDialog() {
  opened.value = false;
}

function fallbackCopy(value) {
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.append(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    textarea.remove();
  }
  return copied;
}

async function copyLink() {
  if (!props.url) return;
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(props.url);
      copied = true;
    } else {
      copied = fallbackCopy(props.url);
    }
  } catch {
    copied = fallbackCopy(props.url);
  }

  if (!copied) {
    copyState.value = 'failed';
    return;
  }
  copyState.value = 'copied';
  emit('copied');
}

function handleKeydown(event) {
  if (event.key === 'Escape' && opened.value) closeDialog();
}

onMounted(() => document.addEventListener('keydown', handleKeydown));
onBeforeUnmount(() => document.removeEventListener('keydown', handleKeydown));
</script>

<template>
  <button
    class="org-button org-button--outline org-bracket-share-trigger"
    type="button"
    :disabled="disabled || !url"
    :title="disabled ? disabledReason : undefined"
    @click="openDialog"
  >
    <svg class="org-icon" aria-hidden="true"><use href="#org-link" /></svg>
    {{ t('liveBracket.shareLiveBracket') }}
  </button>

  <Teleport to="body">
    <div v-if="opened" class="bracket-share-overlay" @click.self="closeDialog">
      <section
        :id="dialogId"
        class="bracket-share-dialog"
        :dir="locale === 'ar' ? 'rtl' : 'ltr'"
        role="dialog"
        aria-modal="true"
        :aria-label="t('liveBracket.shareLiveBracket')"
      >
        <header class="bracket-share-dialog__header">
          <span class="bracket-share-dialog__icon"><svg class="org-icon" aria-hidden="true"><use href="#org-link" /></svg></span>
          <div><h2>{{ t('liveBracket.shareLiveBracket') }}</h2><p><bdi dir="auto">{{ title }}</bdi></p></div>
          <button class="bracket-share-dialog__close" type="button" :aria-label="t('common.actions.close')" @click="closeDialog">×</button>
        </header>
        <label :for="`${dialogId}-url`">{{ t('liveBracket.publicLink') }}</label>
        <div class="bracket-share-dialog__link-row">
          <input :id="`${dialogId}-url`" ref="input" :value="url" type="url" readonly dir="ltr" @focus="$event.target.select()">
          <button type="button" @click="copyLink"><svg class="org-icon" aria-hidden="true"><use href="#org-copy" /></svg>{{ t('liveBracket.copyLink') }}</button>
        </div>
        <p class="bracket-share-dialog__status" :class="`is-${copyState || 'idle'}`" role="status" aria-live="polite">
          {{ copyState === 'copied' ? t('liveBracket.linkCopied') : copyState === 'failed' ? t('liveBracket.copyFailed') : t('liveBracket.shareHelp') }}
        </p>
        <a class="bracket-share-dialog__preview" :href="url" target="_blank" rel="noopener noreferrer" @click="closeDialog">
          <svg class="org-icon" aria-hidden="true"><use href="#org-eye-external" /></svg>{{ t('liveBracket.openPreview') }}
        </a>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.org-bracket-share-trigger { min-height: 32px; gap: 7px; white-space: nowrap; }
.org-bracket-share-trigger .org-icon { width: 14px; height: 14px; }
.bracket-share-overlay { position: fixed; z-index: 11000; inset: 0; display: grid; place-items: center; padding: 18px; background: rgb(10 12 13 / 62%); backdrop-filter: blur(3px); }
.bracket-share-dialog { width: min(430px, 100%); box-sizing: border-box; border: 1px solid var(--border-strong); border-radius: 12px; padding: 20px; background: var(--surface-1); color: var(--text-primary); box-shadow: var(--shadow-lg, 0 22px 64px rgb(0 0 0 / 30%)); }
.bracket-share-dialog__header { display: grid; grid-template-columns: 38px minmax(0, 1fr) 30px; align-items: center; gap: 11px; margin-bottom: 20px; }
.bracket-share-dialog__icon { width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid color-mix(in srgb, var(--accent-border) 38%, var(--border-subtle)); border-radius: 9px; color: var(--accent-text); background: color-mix(in srgb, var(--accent-primary) 10%, var(--surface-2)); }
.bracket-share-dialog__icon .org-icon { width: 18px; height: 18px; }
.bracket-share-dialog__header h2 { margin: 0; color: var(--text-primary); font-size: 15px; font-weight: 800; }
.bracket-share-dialog__header p { overflow: hidden; margin: 4px 0 0; color: var(--text-secondary); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.bracket-share-dialog__close { width: 30px; height: 30px; border: 1px solid var(--border-subtle); border-radius: 6px; color: var(--text-secondary); background: var(--surface-2); font: inherit; font-size: 19px; cursor: pointer; }
.bracket-share-dialog label { display: block; margin-bottom: 7px; color: var(--text-secondary); font-size: 11px; font-weight: 750; }
.bracket-share-dialog__link-row { display: flex; gap: 8px; }
.bracket-share-dialog__link-row input { min-width: 0; flex: 1 1 auto; height: 38px; box-sizing: border-box; border: 1px solid var(--border-strong); border-radius: 6px; padding: 0 9px; background: var(--surface-input); color: var(--text-primary); font: inherit; font-size: 11px; text-align: left; }
.bracket-share-dialog__link-row button { min-height: 38px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; flex: 0 0 auto; border: 1px solid var(--accent-primary); border-radius: 6px; padding: 0 11px; color: var(--text-on-accent, var(--on-accent)); background: var(--accent-primary); font: inherit; font-size: 11px; font-weight: 800; cursor: pointer; }
.bracket-share-dialog__link-row button .org-icon { width: 14px; height: 14px; }
.bracket-share-dialog__status { min-height: 18px; margin: 9px 0 14px; color: var(--text-muted); font-size: 11px; }
.bracket-share-dialog__status.is-copied { color: var(--color-success, #3f9f75); }
.bracket-share-dialog__status.is-failed { color: var(--color-danger, #c35454); }
.bracket-share-dialog__preview { min-height: 37px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; border: 1px solid var(--border-strong); border-radius: 6px; padding: 0 11px; color: var(--text-primary); background: var(--surface-2); font-size: 11px; font-weight: 750; text-decoration: none; }
.bracket-share-dialog__preview:hover, .bracket-share-dialog__preview:focus-visible { border-color: var(--accent-primary); color: var(--accent-bright); outline: none; }
.bracket-share-dialog__preview .org-icon { width: 14px; height: 14px; }
@media (max-width: 460px) { .bracket-share-dialog { padding: 16px; } .bracket-share-dialog__link-row { flex-wrap: wrap; } .bracket-share-dialog__link-row button { flex: 1 1 100%; } }
</style>
