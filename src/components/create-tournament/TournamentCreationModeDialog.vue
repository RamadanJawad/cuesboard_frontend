<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  visible: { type: Boolean, default: false },
  contentKey: { type: String, default: 'tournamentCreationMode' },
});
const emit = defineEmits(['close', 'select']);
const { locale, t, tm } = useI18n();
const panel = ref(null);
const quickChoice = ref(null);
let previousFocus = null;
let previousOverflow = '';
let listenerActive = false;

function focusableElements() {
  return [...(panel.value?.querySelectorAll('button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])') || [])];
}

function onKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
    return;
  }
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    const choices = [...(panel.value?.querySelectorAll('[data-mode-choice]') || [])];
    const activeIndex = choices.indexOf(document.activeElement);
    if (activeIndex >= 0) {
      event.preventDefault();
      const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
      const step = forward ? 1 : -1;
      choices[(activeIndex + step + choices.length) % choices.length]?.focus();
    }
    return;
  }
  if (event.key !== 'Tab' || !panel.value) return;
  const elements = focusableElements();
  const first = elements[0];
  const last = elements.at(-1);
  if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.value)) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
}

async function activate() {
  previousFocus = document.activeElement;
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKeydown);
  listenerActive = true;
  await nextTick();
  quickChoice.value?.focus();
}

function deactivate() {
  if (!listenerActive) return;
  document.removeEventListener('keydown', onKeydown);
  listenerActive = false;
  document.body.style.overflow = previousOverflow;
  const target = previousFocus;
  previousFocus = null;
  nextTick(() => target?.isConnected && target.focus());
}

watch(() => props.visible, (visible) => {
  if (visible) activate();
  else deactivate();
}, { flush: 'post', immediate: true });
onBeforeUnmount(deactivate);

function select(mode) {
  emit('select', mode);
}
</script>

<template>
  <Teleport to="body">
    <Transition name="tcm" appear>
      <div v-if="visible" class="tcm-backdrop" @click.self="emit('close')">
        <section
          ref="panel"
          class="tcm-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tcm-title"
          aria-describedby="tcm-description"
          tabindex="-1"
          :dir="locale === 'ar' ? 'rtl' : 'ltr'"
        >
          <header class="tcm-heading">
            <span class="tcm-heading__icon" aria-hidden="true"><svg class="tcm-icon"><use href="#org-trophy" /></svg></span>
            <div class="tcm-heading__copy">
              <h2 id="tcm-title">{{ t(`${contentKey}.title`) }}</h2>
              <p id="tcm-description">{{ t(`${contentKey}.subtitle`) }}</p>
            </div>
            <button class="tcm-close" type="button" :aria-label="t(`${contentKey}.close`)" @click="emit('close')">
              <svg class="tcm-icon" aria-hidden="true"><use href="#org-x-circle" /></svg>
            </button>
          </header>

          <div class="tcm-options" role="group" :aria-label="t(`${contentKey}.title`)">
            <button ref="quickChoice" class="tcm-choice tcm-choice--quick" type="button" data-mode-choice @click="select('quick')">
              <span class="tcm-recommended">{{ t(`${contentKey}.recommended`) }}</span>
              <span class="tcm-choice__icon" aria-hidden="true"><svg class="tcm-icon"><use href="#org-bolt" /></svg></span>
              <strong class="tcm-choice__title">{{ t(`${contentKey}.quick.title`) }}</strong>
              <span class="tcm-choice__description">{{ t(`${contentKey}.quick.description`) }}</span>
              <ul>
              <li v-for="(item, index) in tm(`${contentKey}.quick.highlights`)" :key="index"><svg class="tcm-icon" aria-hidden="true"><use href="#org-check-circle" /></svg><span>{{ item }}</span></li>
              </ul>
              <span class="tcm-choice__action tcm-choice__action--primary">{{ t(`${contentKey}.quick.action`) }}<svg class="tcm-icon tcm-directional" aria-hidden="true"><use href="#i-arrow" /></svg></span>
            </button>

            <button class="tcm-choice tcm-choice--normal" type="button" data-mode-choice @click="select('normal')">
              <span class="tcm-choice__icon" aria-hidden="true"><svg class="tcm-icon"><use href="#org-sliders" /></svg></span>
              <strong class="tcm-choice__title">{{ t(`${contentKey}.normal.title`) }}</strong>
              <span class="tcm-choice__description">{{ t(`${contentKey}.normal.description`) }}</span>
              <ul>
                <li v-for="(item, index) in tm(`${contentKey}.normal.highlights`)" :key="index"><svg class="tcm-icon" aria-hidden="true"><use href="#org-check-circle" /></svg><span>{{ item }}</span></li>
              </ul>
              <span class="tcm-choice__action">{{ t(`${contentKey}.normal.action`) }}<svg class="tcm-icon tcm-directional" aria-hidden="true"><use href="#i-arrow" /></svg></span>
            </button>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.tcm-backdrop { position: fixed; inset: 0; z-index: 1300; display: grid; place-items: center; padding: 24px; background: color-mix(in srgb, #171416 48%, transparent); backdrop-filter: blur(4px); }
.tcm-dialog { width: min(760px, 100%); max-height: min(90dvh, 720px); overflow: auto; border: 1px solid var(--border-subtle); border-radius: 18px; padding: 23px; color: var(--text-primary); background: var(--surface-1); box-shadow: 0 28px 88px color-mix(in srgb, #171416 30%, transparent); font-family: inherit; }
.tcm-heading { display: grid; grid-template-columns: 52px minmax(0, 1fr) 34px; align-items: center; gap: 15px; margin-bottom: 18px; }
.tcm-heading__icon, .tcm-choice__icon { display: grid; place-items: center; border-radius: 50%; color: var(--accent-primary); background: var(--accent-subtle); }
.tcm-heading__icon { width: 52px; height: 52px; }
.tcm-heading__copy { min-width: 0; }
.tcm-heading h2 { margin: 0; font-size: clamp(21px, 3vw, 25px); font-weight: 800; letter-spacing: -.035em; line-height: 1.15; }
.tcm-heading p { margin: 5px 0 0; color: var(--text-secondary); font-size: 13px; line-height: 1.5; }
.tcm-icon { width: 20px; height: 20px; flex: 0 0 20px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.tcm-close { width: 36px; height: 36px; display: grid; place-items: center; border: 1px solid var(--border-subtle); border-radius: 10px; color: var(--text-secondary); background: transparent; cursor: pointer; transition: color .16s ease, border-color .16s ease, background .16s ease; }
.tcm-close:hover { border-color: var(--accent-border); color: var(--accent-text); background: var(--accent-subtle); }
.tcm-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.tcm-choice { position: relative; min-width: 0; min-height: 308px; display: flex; flex-direction: column; align-items: flex-start; border: 1px solid var(--border-subtle); border-radius: 13px; padding: 19px; color: inherit; background: linear-gradient(145deg, var(--surface-1), color-mix(in srgb, var(--surface-2) 36%, var(--surface-1))); text-align: start; font: inherit; cursor: pointer; transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease, background .18s ease; }
.tcm-choice--quick { border-color: color-mix(in srgb, var(--accent-primary) 76%, var(--border-subtle)); background: linear-gradient(145deg, color-mix(in srgb, var(--accent-subtle) 48%, var(--surface-1)), var(--surface-1) 75%); }
.tcm-choice:hover { transform: translateY(-2px); border-color: var(--accent-primary); box-shadow: 0 12px 28px color-mix(in srgb, var(--accent-primary) 12%, transparent); }
.tcm-choice:active { transform: translateY(0) scale(.995); }
.tcm-choice:focus-visible, .tcm-close:focus-visible { outline: 3px solid color-mix(in srgb, var(--focus-ring) 55%, transparent); outline-offset: 3px; }
.tcm-choice__icon { width: 49px; height: 49px; margin-bottom: 12px; }
.tcm-choice__icon .tcm-icon { width: 23px; height: 23px; }
.tcm-choice__title { display: block; margin-bottom: 6px; font-size: 20px; font-weight: 800; letter-spacing: -.035em; line-height: 1.2; }
.tcm-choice__description { display: block; max-width: 38ch; min-height: 56px; color: var(--text-secondary); font-size: 12px; line-height: 1.55; }
.tcm-choice ul { display: grid; gap: 8px; margin: 12px 0 17px; padding: 0; list-style: none; }
.tcm-choice li { display: flex; align-items: flex-start; gap: 8px; color: var(--text-secondary); font-size: 11px; line-height: 1.4; }
.tcm-choice li .tcm-icon { width: 16px; height: 16px; flex-basis: 16px; margin-top: 0; color: var(--accent-text); }
.tcm-choice__action { width: 100%; min-height: 42px; display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: auto; border: 1px solid var(--border-strong); border-radius: 8px; padding: 0 13px; color: var(--accent-text); background: transparent; font-size: 11px; font-weight: 800; line-height: 1.35; }
.tcm-choice__action--primary { border-color: var(--accent-primary); color: var(--on-accent); background: linear-gradient(135deg, var(--accent-hover), var(--accent-primary)); }
.tcm-directional { width: 17px; height: 17px; flex-basis: 17px; }
:dir(rtl) .tcm-directional { transform: scaleX(-1); }
.tcm-recommended { position: absolute; inset-block-start: 16px; inset-inline-end: 15px; border-radius: 999px; padding: 5px 9px; color: var(--accent-text); background: var(--accent-subtle); font-size: 9px; font-weight: 800; }
.tcm-enter-active, .tcm-leave-active { transition: opacity .2s ease, transform .2s ease; }
.tcm-enter-active .tcm-dialog, .tcm-leave-active .tcm-dialog { transition: opacity .2s ease, transform .2s cubic-bezier(.2,.8,.2,1); }
.tcm-enter-from, .tcm-leave-to { opacity: 0; }
.tcm-enter-from .tcm-dialog, .tcm-leave-to .tcm-dialog { opacity: 0; transform: translateY(9px) scale(.99); }
@media (max-width: 620px) {
  .tcm-backdrop { align-items: start; padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom)); }
  .tcm-dialog { width: min(100%, 500px); max-height: calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); border-radius: 15px; padding: 17px; }
  .tcm-heading { grid-template-columns: 44px minmax(0, 1fr) 34px; gap: 11px; margin-bottom: 14px; }
  .tcm-heading__icon { width: 44px; height: 44px; }
  .tcm-heading p { font-size: 12px; }
  .tcm-options { grid-template-columns: 1fr; gap: 10px; }
  .tcm-choice { min-height: 0; padding: 15px; }
  .tcm-choice__icon { width: 40px; height: 40px; margin-bottom: 9px; }
  .tcm-choice__title { font-size: 18px; }
  .tcm-choice__description { min-height: 0; }
  .tcm-choice ul { gap: 6px; margin: 10px 0 13px; }
  .tcm-choice__action { min-height: 44px; }
}
@media (prefers-reduced-motion: reduce) {
  .tcm-enter-active, .tcm-leave-active, .tcm-choice, .tcm-close { transition-duration: .01ms; }
}
</style>
