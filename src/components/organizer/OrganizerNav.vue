<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useStore } from 'vuex';

const props = defineProps({
  activeNav: { type: String, default: 'overview' },
  organizer: { type: Object, default: null },
});
const { t } = useI18n();
const store = useStore();
const data = computed(() => store.getters['organizer/data']);
const pendingRequests = computed(() => {
  const count = data.value?.statistics?.pending_requests_count;
  if (count !== undefined && count !== null && Number.isFinite(Number(count))) return Math.max(0, Number(count));
  return (data.value?.joinRequests || []).filter((request) => request.status === 'pending').length;
});
const primaryItems = [
  { key: 'overview', path: '/organizer' },
  { key: 'tournaments', path: '/organizer/tournaments' },
  { key: 'leagues', path: '/organizer/leagues' },
  { key: 'matches', path: '/organizer/matches' },
  { key: 'requests', path: '/organizer/join-requests' },
  { key: 'venues', path: '/organizer/venues' },
  { key: 'articles', path: '/organizer/articles' },
];
const openMenu = ref('');
const menuRef = ref(null);
const triggerRef = ref(null);
const menuStyle = ref({});

function closeMenu(returnFocus = false) {
  openMenu.value = '';
  if (returnFocus) nextTick(() => triggerRef.value?.focus());
}
function positionMenu() {
  const trigger = triggerRef.value?.getBoundingClientRect();
  const menu = menuRef.value;
  if (!trigger || !menu) return;
  const width = Math.min(Math.max(menu.scrollWidth, 210), innerWidth - 20);
  const rtl = getComputedStyle(triggerRef.value).direction === 'rtl';
  const inlineStart = rtl ? trigger.right - width : trigger.left;
  const left = Math.max(10, Math.min(innerWidth - width - 10, inlineStart));
  const height = menu.getBoundingClientRect().height;
  const top = trigger.bottom + height + 10 > innerHeight && trigger.top > height + 10
    ? trigger.top - height - 7
    : Math.min(innerHeight - height - 10, trigger.bottom + 7);
  menuStyle.value = { left: `${left}px`, top: `${Math.max(10, top)}px`, width: `${width}px` };
}
async function toggleMenu(name, event, focusFirst = false) {
  if (openMenu.value === name) { closeMenu(); return; }
  openMenu.value = name;
  triggerRef.value = event.currentTarget;
  await nextTick();
  positionMenu();
  if (focusFirst) requestAnimationFrame(() => menuRef.value?.querySelector('[role="menuitem"]')?.focus());
}
function triggerKeydown(name, event) {
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  if (openMenu.value === name) {
    const items = [...(menuRef.value?.querySelectorAll('[role="menuitem"]') || [])];
    (event.key === 'ArrowUp' ? items.at(-1) : items[0])?.focus();
    return;
  }
  void toggleMenu(name, event, true);
}
function menuKeydown(event) {
  const items = [...(menuRef.value?.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"])') || [])];
  if (event.key === 'Escape') { event.preventDefault(); closeMenu(true); return; }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || !items.length) return;
  event.preventDefault();
  const current = items.indexOf(document.activeElement);
  const index = event.key === 'Home' ? 0 : event.key === 'End' || (current < 0 && event.key === 'ArrowUp') ? items.length - 1
    : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
  items[index]?.focus();
}
function onOutsidePointer(event) {
  if (!menuRef.value?.contains(event.target) && !triggerRef.value?.contains(event.target)) closeMenu();
}
function repositionMenu() { requestAnimationFrame(positionMenu); }
watch(openMenu, (value) => {
  const listening = Boolean(value);
  document[listening ? 'addEventListener' : 'removeEventListener']('pointerdown', onOutsidePointer);
  window[listening ? 'addEventListener' : 'removeEventListener']('resize', repositionMenu);
  window[listening ? 'addEventListener' : 'removeEventListener']('scroll', repositionMenu, true);
  if (listening) nextTick(positionMenu);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutsidePointer);
  window.removeEventListener('resize', repositionMenu);
  window.removeEventListener('scroll', repositionMenu, true);
});
</script>

<template>
  <nav class="org-nav org-nav--overview" :aria-label="t('organizer.nav.workspaceNavigation')">
    <div class="org-nav__inner">
      <button class="org-brand" :class="{ active: activeNav === 'editProfile' }" type="button" aria-haspopup="menu" :aria-expanded="openMenu === 'account'" @click="toggleMenu('account', $event)" @keydown="triggerKeydown('account', $event)">
        <span class="org-brand__logo" aria-hidden="true"><img v-if="organizer?.logo" :src="organizer.logo" alt=""><svg v-else class="org-icon"><use href="#org-building" /></svg></span>
        <span class="org-brand__text"><bdi dir="auto"><strong>{{ organizer?.name || '—' }}</strong></bdi><small>{{ t('organizer.common.official') }}</small></span>
        <svg class="org-brand__chevron org-icon" aria-hidden="true"><use href="#org-chevron-down" /></svg>
      </button>
      <span class="org-nav__divider" aria-hidden="true"></span>
      <div class="org-nav__links">
        <RouterLink v-for="item in primaryItems" :key="item.key" :to="item.path" class="org-nav__link" :class="{ active: activeNav === item.key }" :aria-current="activeNav === item.key ? 'page' : undefined">
          {{ t(`organizer.nav.${item.key}`) }}
          <span v-if="item.key === 'requests' && pendingRequests" class="org-nav__count" :aria-label="`${pendingRequests} ${t('organizer.nav.pendingRequests')}`">{{ pendingRequests > 99 ? '99+' : pendingRequests }}</span>
        </RouterLink>
        <button class="org-nav__link org-nav__more" :class="{ active: activeNav === 'agreements' }" type="button" aria-haspopup="menu" :aria-expanded="openMenu === 'more'" @click="toggleMenu('more', $event)" @keydown="triggerKeydown('more', $event)">
          {{ t('organizer.nav.more') }}<svg class="org-icon" aria-hidden="true"><use href="#org-chevron-down" /></svg>
        </button>
      </div>
    </div>
    <Teleport to="body">
      <div v-if="openMenu" ref="menuRef" class="org-nav-dropdown" :style="menuStyle" role="menu" @keydown="menuKeydown">
        <template v-if="openMenu === 'account'">
          <div class="org-nav-dropdown__identity"><strong><bdi dir="auto">{{ organizer?.name || '—' }}</bdi></strong><small>{{ t('organizer.nav.organizerAccount') }} · {{ t('organizer.common.official') }}</small></div>
          <RouterLink class="org-nav-dropdown__item" :class="{ active: activeNav === 'editProfile' }" :to="{ name: 'organizer-edit' }" role="menuitem" @click="closeMenu()"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>{{ t('organizer.nav.editProfile') }}</RouterLink>
        </template>
        <template v-else>
          <RouterLink class="org-nav-dropdown__item" :class="{ active: activeNav === 'agreements' }" :to="{ name: 'organizer-agreements' }" role="menuitem" @click="closeMenu()"><svg class="org-icon" aria-hidden="true"><use href="#org-document" /></svg>{{ t('organizer.nav.agreements') }}</RouterLink>
        </template>
      </div>
    </Teleport>
  </nav>
</template>

<style scoped>
.org-nav { position: relative; z-index: 20; border-block: 1px solid var(--border-subtle); background: transparent; }
.org-nav__inner { width: min(96.5%, 1740px); min-height: 59px; display: flex; align-items: stretch; gap: clamp(10px, 1.3vw, 18px); margin-inline: auto; }
.org-brand { min-width: max-content; display: inline-flex; align-items: center; gap: 10px; flex: 0 0 auto; border: 0; padding: 0; color: inherit; background: none; text-align: start; cursor: pointer; }
.org-brand__logo { width: 46px; height: 46px; flex: 0 0 46px; display: grid; place-items: center; overflow: hidden; border: 1px solid color-mix(in srgb, var(--accent-border) 56%, var(--border-subtle)); border-radius: 50%; background: #171416; }
.org-brand__logo img { width: 100%; height: 100%; object-fit: cover; }
.org-brand__logo > .org-icon { width: 22px; height: 22px; color: var(--text-secondary); }
.org-brand__text { display: grid; gap: 0; }
.org-brand__text strong { font-size: 14px; font-weight: 800; }
.org-brand__text small { display: none; color: var(--text-secondary); font-size: 10px; }
.org-brand__chevron { width: 13px; height: 13px; color: var(--text-secondary); transition: transform .16s ease; }
.org-brand[aria-expanded="true"] .org-brand__chevron, .org-nav__more[aria-expanded="true"] .org-icon { transform: rotate(180deg); }
.org-nav__divider { width: 1px; flex: 0 0 1px; align-self: stretch; margin-block: 13px; background: var(--border-subtle); }
.org-nav__links { min-width: 0; display: flex; align-items: stretch; gap: clamp(5px, .75vw, 11px); flex: 1 1 auto; }
.org-nav__link { position: relative; min-width: max-content; display: inline-flex; align-items: center; justify-content: center; gap: 6px; flex: 0 0 auto; border: 0; border-radius: 8px 8px 0 0; padding: 0 clamp(6px, .75vw, 11px); color: var(--text-secondary); background: transparent; font: inherit; font-size: 12px; text-decoration: none; white-space: nowrap; cursor: pointer; transition: color .15s ease, background-color .15s ease; }
.org-nav__link:hover, .org-nav__link.active { color: var(--accent-deep); }
.org-nav__link.active { background: color-mix(in srgb, var(--accent-primary) 10%, var(--surface-1)); font-weight: 700; }
.org-nav__link.active::after { position: absolute; inset-inline: 5px; inset-block-end: -1px; height: 2px; border-radius: 2px 2px 0 0; background: var(--accent-active); content: ''; }
.org-nav__count { min-width: 17px; height: 17px; display: inline-grid; place-items: center; border-radius: 999px; padding-inline: 4px; color: var(--accent-text); background: color-mix(in srgb, var(--accent-primary) 17%, var(--surface-1)); font-size: 9px; font-weight: 750; line-height: 1; }
.org-nav__more .org-icon { width: 13px; height: 13px; transition: transform .16s ease; }
.org-nav-dropdown { position: fixed; z-index: 3000; display: grid; gap: 4px; overflow: hidden; border: 1px solid var(--border-strong); border-radius: 11px; padding: 6px; color: var(--text-primary); background: var(--surface-1); box-shadow: var(--shadow-lg, 0 16px 44px rgba(25, 16, 12, .2)); }
.org-nav-dropdown__identity { display: grid; gap: 4px; border-block-end: 1px solid var(--border-subtle); padding: 9px 10px 11px; }
.org-nav-dropdown__identity strong { overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.org-nav-dropdown__identity small { color: var(--text-secondary); font-size: 10px; }
.org-nav-dropdown__item { min-height: 38px; display: flex; align-items: center; gap: 10px; border-radius: 7px; padding: 7px 10px; color: var(--text-primary); font-size: 12px; text-decoration: none; }
.org-nav-dropdown__item .org-icon { width: 15px; height: 15px; color: var(--accent-text); }
.org-nav-dropdown__item:hover, .org-nav-dropdown__item:focus-visible, .org-nav-dropdown__item.active { outline: none; background: var(--surface-2); color: var(--accent-deep); }
.org-brand:focus-visible, .org-nav__link:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -3px; }
html[data-theme="dark"] .org-nav__link:hover, html[data-theme="dark"] .org-nav__link.active { color: var(--accent-bright); }
@media (max-width: 1100px) {
  .org-nav__inner { width: min(100% - 32px, 1740px); gap: 10px; }
  .org-nav__links { gap: 3px; }
  .org-nav__link { padding-inline: 6px; font-size: 11px; }
  .org-brand { gap: 8px; }
  .org-brand__text strong { font-size: 12px; }
  .org-brand__logo { width: 42px; height: 42px; flex-basis: 42px; }
}
@media (max-width: 760px) {
  .org-nav__inner { width: 100%; min-height: 0; display: grid; gap: 0; }
  .org-brand { min-height: 48px; padding-inline: 14px; }
  .org-nav__divider { display: none; }
  .org-nav__links { min-height: 46px; overflow-x: auto; overflow-y: hidden; padding-inline: 8px; scrollbar-width: none; overscroll-behavior-inline: contain; }
  .org-nav__links::-webkit-scrollbar { display: none; }
  .org-nav__link { min-height: 42px; padding-inline: 11px; font-size: 12px; }
}
</style>
