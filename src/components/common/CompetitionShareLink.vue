<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { useCompetitionPublicLink } from '../../composables/useCompetitionPublicLink';

const props = defineProps({
  competitionType: { type: String, required: true, validator: (value) => ['tournament', 'league'].includes(value) },
  id: { type: [String, Number], required: true },
  title: { type: String, default: '' },
  buttonClass: { type: [String, Array, Object], default: '' },
  iconOnly: { type: Boolean, default: false },
  showIcon: { type: Boolean, default: false },
});

const emit = defineEmits(['copied']);
const { t, locale } = useI18n();
const publicLink = useCompetitionPublicLink(props.competitionType, () => props.id);
const shareTargets = computed(() => {
  const link = publicLink.value;
  const encodedLink = encodeURIComponent(link);
  const encodedTitle = encodeURIComponent(props.title || '');
  const message = encodeURIComponent([props.title, link].filter(Boolean).join(' '));

  return [
    { id: 'whatsapp', label: 'WhatsApp', ariaLabel: t('competitionShare.shareOnWhatsApp'), href: `https://wa.me/?text=${message}` },
    { id: 'facebook', label: 'Facebook', ariaLabel: t('competitionShare.shareOnFacebook'), href: `https://www.facebook.com/sharer/sharer.php?u=${encodedLink}` },
    { id: 'x', label: 'X', ariaLabel: t('competitionShare.shareOnX'), href: `https://twitter.com/intent/tweet?url=${encodedLink}&text=${encodedTitle}` },
    { id: 'telegram', label: 'Telegram', ariaLabel: t('competitionShare.shareOnTelegram'), href: `https://t.me/share/url?url=${encodedLink}&text=${encodedTitle}` },
    { id: 'linkedin', label: 'LinkedIn', ariaLabel: t('competitionShare.shareOnLinkedIn'), href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedLink}` },
  ];
});
const isOpen = ref(false);
const root = ref(null);
const panel = ref(null);
const panelPosition = ref({ top: 0, left: 0, width: 352 });
const panelId = `competition-share-${useId()}`;
const panelStyle = computed(() => ({
  top: `${panelPosition.value.top}px`,
  left: `${panelPosition.value.left}px`,
  width: `${panelPosition.value.width}px`,
}));

function updatePanelPosition() {
  const trigger = root.value?.querySelector('button');
  if (!trigger || !panel.value) return;

  const viewportPadding = 12;
  const width = Math.min(352, window.innerWidth - viewportPadding * 2);
  const triggerBounds = trigger.getBoundingClientRect();
  const panelHeight = panel.value.getBoundingClientRect().height;
  const shouldOpenAbove = triggerBounds.bottom + panelHeight + 8 > window.innerHeight - viewportPadding
    && triggerBounds.top >= panelHeight + 8 + viewportPadding;
  const top = shouldOpenAbove
    ? triggerBounds.top - panelHeight - 8
    : Math.min(triggerBounds.bottom + 8, window.innerHeight - panelHeight - viewportPadding);
  const preferredLeft = locale.value === 'ar' ? triggerBounds.left : triggerBounds.right - width;
  const left = Math.max(viewportPadding, Math.min(preferredLeft, window.innerWidth - width - viewportPadding));

  panelPosition.value = { top: Math.max(viewportPadding, top), left, width };
}

async function togglePanel() {
  isOpen.value = !isOpen.value;
  if (isOpen.value) {
    await nextTick();
    updatePanelPosition();
  }
}

function closePanel() {
  isOpen.value = false;
}

function handleOutsidePointer(event) {
  if (!root.value?.contains(event.target) && !panel.value?.contains(event.target)) closePanel();
}

function handleKeydown(event) {
  if (event.key === 'Escape' && isOpen.value) closePanel();
}

function fallbackCopy(value) {
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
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

async function copyPublicLink() {
  if (!publicLink.value) return;

  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(publicLink.value);
    else if (!fallbackCopy(publicLink.value)) return;
  } catch {
    if (!fallbackCopy(publicLink.value)) return;
  }

  emit('copied');
  closePanel();
}

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsidePointer);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', updatePanelPosition);
  window.addEventListener('scroll', updatePanelPosition, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleOutsidePointer);
  document.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', updatePanelPosition);
  window.removeEventListener('scroll', updatePanelPosition, true);
});
</script>

<template>
  <div ref="root" class="competition-share" :class="{ 'competition-share--overlay': iconOnly }" @click.stop>
    <button
      type="button"
      :class="[buttonClass || 'competition-share__trigger', { 'competition-share__trigger--icon': iconOnly }]"
      :aria-label="t('competitionShare.share')"
      :title="iconOnly ? t('competitionShare.share') : undefined"
      :aria-expanded="isOpen"
      :aria-controls="panelId"
      @click.stop.prevent="togglePanel"
    >
      <svg v-if="iconOnly || showIcon" class="competition-share__icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.7 10.6 6.6-4.2m-6.6 7 6.6 4.2" />
      </svg>
      <span v-if="!iconOnly">{{ t('competitionShare.share') }}</span>
    </button>

    <Teleport to="body">
      <section
        v-if="isOpen"
        :id="panelId"
        ref="panel"
        class="competition-share__panel"
        :class="{ 'is-rtl': locale === 'ar' }"
        :dir="locale === 'ar' ? 'rtl' : 'ltr'"
        :style="panelStyle"
        role="dialog"
        :aria-label="t('competitionShare.share')"
        @click.stop
      >
        <h2>{{ t('competitionShare.share') }} <bdi v-if="title" dir="auto">{{ title }}</bdi></h2>
        <label :for="`${panelId}-url`">{{ t('competitionShare.publicLink') }}</label>
        <div class="competition-share__link-row">
          <input :id="`${panelId}-url`" :value="publicLink" type="url" readonly dir="ltr" @focus="$event.target.select()">
          <button type="button" class="competition-share__copy" @click="copyPublicLink">{{ t('competitionShare.copy') }}</button>
        </div>
        <div class="competition-share__social">
          <h3>{{ t('competitionShare.shareVia') }}</h3>
          <div class="competition-share__social-list">
            <a
              v-for="target in shareTargets"
              :key="target.id"
              class="competition-share__social-link"
              :href="target.href"
              :aria-label="target.ariaLabel"
              :title="target.label"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg v-if="target.id === 'whatsapp'" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.5 11.7a8.3 8.3 0 0 1-12.2 7.2L3.5 20l1.2-4.6A8.3 8.3 0 1 1 20.5 11.7Z" />
                <path d="M8.1 7.8c-.3.4-.6.8-.6 1.4 0 1.6 2.2 4.2 3.8 5.1 1.1.6 2.2.9 2.9.6.5-.2.9-.8 1-1.2l-1.9-.9-.7.8c-.2.2-.4.2-.7.1-1-.5-1.9-1.3-2.5-2.3-.2-.3-.2-.5 0-.7l.6-.7-.9-2.1-1 .1Z" />
              </svg>
              <svg v-else-if="target.id === 'facebook'" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M13.8 21v-8h2.8l.4-3h-3.2V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.6v3h2.8v8h3.4Z" />
              </svg>
              <svg v-else-if="target.id === 'x'" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18.9 3H22l-6.8 7.8L23.2 21h-6.3L12 14.6 6.4 21H3.2l7.3-8.4L2.8 3h6.5l4.5 6 5.1-6Zm-1.1 16h1.7L8.3 4.9H6.5L17.8 19Z" />
              </svg>
              <svg v-else-if="target.id === 'telegram'" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m21.5 4.2-3.3 15.4c-.2 1.1-.9 1.3-1.8.8l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L5.7 13.1.8 11.6c-1.1-.3-1.1-1.1.2-1.6l19-7.3c.9-.3 1.7.2 1.5 1.5Z" />
              </svg>
              <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5.3 3h13.4A2.3 2.3 0 0 1 21 5.3v13.4a2.3 2.3 0 0 1-2.3 2.3H5.3A2.3 2.3 0 0 1 3 18.7V5.3A2.3 2.3 0 0 1 5.3 3ZM7 9.2v8.3h2.8V9.2H7Zm1.4-1.1a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2Zm3.1 9.4h2.8v-4.1c0-1.1.2-2.2 1.6-2.2s1.4 1.3 1.4 2.3v4h2.8v-4.6c0-2.3-.5-4.1-3.2-4.1-1.3 0-2.2.7-2.6 1.3h-.1V9.2h-2.7v8.3Z" />
              </svg>
              <span>{{ target.label }}</span>
            </a>
          </div>
        </div>
        <p>{{ t('competitionShare.helperText') }}</p>
      </section>
    </Teleport>
  </div>
</template>

<style>
.competition-share { position: relative; display: inline-flex; flex: 0 0 auto; }
.competition-share--overlay { position: absolute; z-index: 5; inset-block-start: 9px; right: 9px; }
.competition-share__trigger {
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  padding: 0 13px;
  background: var(--surface-1);
  color: var(--text-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.competition-share__trigger:hover { border-color: var(--color-accent); }
.competition-share--overlay .competition-share__trigger--icon {
  --competition-share-accent: var(--accent-500, var(--accent-primary));
  --competition-share-accent-active: var(--accent-600, var(--accent-hover));
  width: 36px;
  min-width: 36px;
  height: 36px;
  min-height: 36px;
  padding: 0;
  border-radius: 50%;
  border-color: transparent;
  background: transparent;
  color: #fff;
  backdrop-filter: none;
  box-shadow: none;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease, box-shadow 160ms ease, backdrop-filter 160ms ease, transform 160ms ease;
}
.competition-share__trigger--icon:hover {
  border-color: color-mix(in srgb, var(--competition-share-accent) 28%, transparent);
  background: color-mix(in srgb, var(--competition-share-accent) 12%, transparent);
  color: var(--competition-share-accent);
  backdrop-filter: blur(5px);
  box-shadow: 0 2px 10px rgb(0 0 0 / 12%);
  transform: scale(1.04);
}
.competition-share__trigger--icon:active {
  border-color: color-mix(in srgb, var(--competition-share-accent-active) 34%, transparent);
  background: color-mix(in srgb, var(--competition-share-accent-active) 18%, transparent);
  color: var(--competition-share-accent-active);
  transform: scale(.97);
}
.competition-share__trigger--icon:focus-visible {
  border-color: color-mix(in srgb, var(--competition-share-accent) 32%, transparent);
  background: color-mix(in srgb, var(--competition-share-accent) 12%, transparent);
  color: var(--competition-share-accent);
  outline: 2px solid color-mix(in srgb, var(--competition-share-accent) 52%, transparent);
  outline-offset: 2px;
}
.competition-share__icon { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 1px 2px rgb(0 0 0 / 76%)); }
.competition-share__trigger:not(.competition-share__trigger--icon) { gap: 7px; }
.competition-share__trigger:not(.competition-share__trigger--icon) .competition-share__icon { filter: none; }
@media (max-width: 560px) {
  .competition-share--overlay { inset-block-start: 8px; right: 8px; }
  .competition-share--overlay .competition-share__trigger--icon { width: 44px; min-width: 44px; height: 44px; min-height: 44px; }
  .competition-share__icon { width: 18px; height: 18px; }
}
.competition-share__panel {
  position: fixed;
  z-index: 10000;
  box-sizing: border-box;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  padding: 15px;
  background: var(--surface-1);
  color: var(--text-primary);
  box-shadow: var(--shadow-md, 0 12px 32px rgba(0, 0, 0, .24));
  font-family: inherit;
}
.competition-share__panel h2 { margin: 0 0 12px; color: var(--text-primary); font-size: 14px; font-weight: 800; }
.competition-share__panel label { display: block; margin-bottom: 6px; color: var(--text-secondary); font-size: 11px; font-weight: 700; }
.competition-share__link-row { display: flex; min-width: 0; gap: 7px; }
.competition-share__link-row input {
  width: 100%;
  min-width: 0;
  height: 37px;
  box-sizing: border-box;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  padding: 0 9px;
  background: var(--surface-input);
  color: var(--text-primary);
  font: inherit;
  font-size: 11px;
  text-align: left;
}
.competition-share__copy {
  min-height: 37px;
  flex: 0 0 auto;
  border: 1px solid var(--color-accent);
  border-radius: 6px;
  padding: 0 12px;
  background: var(--surface-2);
  color: var(--text-primary);
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}
.competition-share__social { margin-top: 14px; }
.competition-share__social h3 { margin: 0 0 7px; color: var(--text-secondary); font-size: 10px; font-weight: 700; }
.competition-share__social-list { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
.competition-share__social-link {
  min-width: 0;
  min-height: 57px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid var(--border-subtle, var(--border-strong));
  border-radius: 8px;
  background: var(--surface-2);
  color: var(--text-secondary);
  text-decoration: none;
  transition: border-color 150ms ease, background-color 150ms ease, color 150ms ease, transform 150ms ease;
}
.competition-share__social-link:hover {
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 10%, var(--surface-2));
  color: var(--text-primary);
  transform: translateY(-1px);
}
.competition-share__social-link:active { transform: translateY(0); }
.competition-share__social-link svg { width: 19px; height: 19px; fill: currentColor; }
.competition-share__social-link span { overflow: hidden; max-width: 100%; font-size: 9px; font-weight: 650; line-height: 1; text-overflow: ellipsis; white-space: nowrap; }
.competition-share__panel p { margin: 9px 0 0; color: var(--text-muted); font-size: 10px; line-height: 1.4; }
.competition-share__panel :is(button, input, a):focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
</style>
