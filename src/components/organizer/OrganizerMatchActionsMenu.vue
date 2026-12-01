<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

defineProps({
  canView: { type: Boolean, default: false },
  canStart: { type: Boolean, default: false },
  showStart: { type: Boolean, default: false },
  startDisabledReason: { type: String, default: '' },
  canContinue: { type: Boolean, default: false },
  canSetScore: { type: Boolean, default: false },
  showSetScore: { type: Boolean, default: false },
  setScoreDisabledReason: { type: String, default: '' },
  canSchedule: { type: Boolean, default: true },
  showSchedule: { type: Boolean, default: false },
  scheduleDisabledReason: { type: String, default: '' },
  scheduleLabel: { type: String, default: '' },
  canSetWinner: { type: Boolean, default: false },
  winnerDisabledReason: { type: String, default: '' },
  openAbove: { type: Boolean, default: false },
  triggerLabel: { type: String, default: '' },
  triggerClass: { type: [String, Array, Object], default: '' },
});
const emit = defineEmits(['view', 'start', 'continue', 'set-score', 'schedule', 'winner']);
const { t } = useI18n();
const root = ref(null);
const menuElement = ref(null);
const open = ref(false);
const menuStyle = ref({});
function close() { open.value = false; }
function outside(event) {
  if (open.value && !root.value?.contains(event.target) && !menuElement.value?.contains(event.target)) close();
}
function placeMenu() {
  const trigger = root.value?.querySelector('button')?.getBoundingClientRect();
  const menu = menuElement.value;
  if (!trigger || !menu) return;
  const direction = getComputedStyle(root.value).direction;
  const width = menu.getBoundingClientRect().width;
  const height = menu.getBoundingClientRect().height;
  const left = direction === 'rtl' ? trigger.left : trigger.right - width;
  const above = trigger.bottom + height + 8 > innerHeight || (trigger.top > height + 8 && root.value?.dataset.openAbove === 'true');
  menuStyle.value = { left: `${Math.max(8, Math.min(innerWidth - width - 8, left))}px`, top: `${Math.max(8, above ? trigger.top - height - 4 : trigger.bottom + 4)}px` };
}
function onKeydown(event) {
  if (event.key === 'Escape') { event.preventDefault(); close(); root.value?.querySelector('button')?.focus(); return; }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  if (!open.value) open.value = true;
  requestAnimationFrame(() => {
    const items = [...(menuElement.value?.querySelectorAll('[role="menuitem"]:not(:disabled)') || [])];
    const current = items.indexOf(document.activeElement);
    const index = event.key === 'Home' ? 0 : event.key === 'End' || (current < 0 && event.key === 'ArrowUp') ? items.length - 1
      : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[index]?.focus();
  });
}
function choose(action) { close(); emit(action); }
function reposition() { requestAnimationFrame(placeMenu); }
watch(open, async (value) => {
  document[value ? 'addEventListener' : 'removeEventListener']('pointerdown', outside);
  window[value ? 'addEventListener' : 'removeEventListener']('resize', reposition);
  window[value ? 'addEventListener' : 'removeEventListener']('scroll', reposition, true);
  if (value) { await nextTick(); placeMenu(); }
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside);
  window.removeEventListener('resize', reposition);
  window.removeEventListener('scroll', reposition, true);
});
</script>

<template>
  <span ref="root" class="org-match-overflow" :data-open-above="openAbove" @keydown="onKeydown">
    <button :class="['org-match-action', triggerClass]" type="button" aria-haspopup="menu" :aria-label="triggerLabel || t('organizer.matchDashboard.moreMatchActions')" :aria-expanded="open" @click="open = !open">
      <slot name="trigger"><svg class="org-icon" aria-hidden="true"><use href="#org-dots-vertical" /></svg></slot>
    </button>
    <Teleport to="body">
      <span v-if="open" ref="menuElement" class="org-match-menu org-match-menu--fixed" :style="menuStyle" role="menu" @keydown="onKeydown">
      <button v-if="(canStart || showStart) && !canSetScore && !showSetScore" type="button" role="menuitem" class="org-match-menu-view" :disabled="!canStart" :title="startDisabledReason" :aria-label="canStart ? t('organizer.matchScoring.startMatch') : `${t('organizer.matchScoring.startMatch')}. ${startDisabledReason}`" @click="choose('start')">{{ t('organizer.matchScoring.startMatch') }}</button>
      <button v-if="canContinue" type="button" role="menuitem" class="org-match-menu-view" @click="choose('continue')">{{ t('organizer.matchScoring.continueScoring') }}</button>
      <button v-if="canSetScore || showSetScore" type="button" role="menuitem" class="org-match-menu-schedule" :disabled="!canSetScore" :title="setScoreDisabledReason" :aria-label="canSetScore ? t('organizer.matchScoring.setScore') : `${t('organizer.matchScoring.setScore')}. ${setScoreDisabledReason}`" @click="canSetScore && choose('set-score')"><svg class="org-icon" aria-hidden="true"><use href="#org-scoreboard" /></svg>{{ t('organizer.matchScoring.setScore') }}</button>
      <button v-if="canView" type="button" role="menuitem" class="org-match-menu-view" @click="choose('view')">{{ t('organizer.matchDashboard.viewMatch') }}</button>
      <button v-if="canSetWinner || winnerDisabledReason" type="button" role="menuitem" class="org-match-menu-schedule" :disabled="!canSetWinner" :aria-label="canSetWinner ? t('organizer.matchWinner.title') : `${t('organizer.matchWinner.title')}. ${winnerDisabledReason}`" :title="winnerDisabledReason" @click="choose('winner')"><svg class="org-icon" aria-hidden="true"><use href="#i-trophy" /></svg>{{ t('organizer.matchWinner.title') }}</button>
      <button v-if="canSchedule || showSchedule" type="button" role="menuitem" class="org-match-menu-schedule" :disabled="!canSchedule" :title="scheduleDisabledReason" :aria-label="canSchedule ? (scheduleLabel || t('organizer.matchSchedule.title')) : `${scheduleLabel || t('organizer.matchSchedule.title')}. ${scheduleDisabledReason}`" @click="canSchedule && choose('schedule')"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg>{{ scheduleLabel || t('organizer.matchSchedule.title') }}</button>
      </span>
    </Teleport>
  </span>
</template>
