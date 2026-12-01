<script setup>
import { nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

defineProps({
  src: { type: String, required: true },
  alt: { type: String, required: true },
});

const { t } = useI18n();
const open = ref(false);
const closeButton = ref(null);

watch(open, async (isOpen) => {
  if (isOpen) {
    await nextTick();
    closeButton.value?.focus();
  }
});

function close() { open.value = false; }
</script>

<template>
  <div class="payment-proof-viewer">
    <button class="payment-proof-preview" type="button" :aria-label="t('registrationUi.viewProof')" @click="open = true">
      <img class="reg-proof-image" :src="src" :alt="alt">
      <span class="payment-proof-preview__hint" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3" /></svg></span>
    </button>

    <Teleport to="body">
      <div v-if="open" class="payment-proof-lightbox" role="dialog" aria-modal="true" :aria-label="alt" @click.self="close" @keydown.esc="close">
        <button ref="closeButton" class="payment-proof-lightbox__close" type="button" :aria-label="t('common.actions.close')" @click="close">×</button>
        <img class="payment-proof-lightbox__image" :src="src" :alt="alt">
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.payment-proof-preview{position:relative;display:block;max-width:100%;margin-block-start:10px;padding:0;overflow:hidden;border:0;border-radius:12px;background:var(--surface-2);cursor:zoom-in}
.payment-proof-viewer{display:contents}
.payment-proof-preview .reg-proof-image{display:block;max-width:min(100%,580px);max-height:280px;object-fit:contain;border-radius:12px;background:var(--surface-2);transition:filter .16s ease}
.payment-proof-preview:hover .reg-proof-image,.payment-proof-preview:focus-visible .reg-proof-image{filter:brightness(.82)}
.payment-proof-preview__hint{position:absolute;inset-inline-end:10px;inset-block-end:10px;display:grid;width:34px;height:34px;place-items:center;border:1px solid color-mix(in srgb,var(--border-subtle) 70%,transparent);border-radius:9px;background:color-mix(in srgb,var(--surface-1) 92%,transparent);color:var(--text-primary);opacity:0;transform:translateY(3px);transition:opacity .16s ease,transform .16s ease}
.payment-proof-preview:hover .payment-proof-preview__hint,.payment-proof-preview:focus-visible .payment-proof-preview__hint{opacity:1;transform:translateY(0)}
.payment-proof-preview__hint svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.payment-proof-lightbox{position:fixed;z-index:1200;inset:0;display:grid;place-items:center;padding:clamp(16px,4vw,48px);background:rgba(12,10,10,.88);animation:proof-lightbox-in .16s ease-out}
.payment-proof-lightbox__image{display:block;max-width:96vw;max-height:94dvh;object-fit:contain;border-radius:8px;box-shadow:0 24px 80px rgba(0,0,0,.38)}
.payment-proof-lightbox__close{position:absolute;inset-block-start:18px;inset-inline-end:18px;display:grid;width:44px;height:44px;place-items:center;border:1px solid rgba(255,255,255,.32);border-radius:50%;background:rgba(20,18,18,.66);color:#fff;font:inherit;font-size:28px;line-height:1;cursor:pointer}
.payment-proof-lightbox__close:hover{background:rgba(40,36,36,.9)}
@keyframes proof-lightbox-in{from{opacity:0}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.payment-proof-preview .reg-proof-image,.payment-proof-preview__hint,.payment-proof-lightbox{transition:none;animation:none}}
</style>
