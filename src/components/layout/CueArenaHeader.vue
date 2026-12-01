<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import { useTheme } from '../../composables/useTheme';
import LanguageSwitcher from './LanguageSwitcher.vue';
import NotificationBell from '../notifications/NotificationBell.vue';

const props = defineProps({
  prefix: {
    type: String,
    default: 'ca', // 'ca' for Live, 'td' for Tournaments
  },
  modelValue: {
    type: String,
    default: '',
  },
  placeholder: {
    type: String,
    default: '',
  },
  activePage: {
    type: String,
    default: '', // 'live' or 'tournaments'
  },
  containerClass: {
    type: String,
    default: '',
  },
  authMinimal: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:modelValue']);
const menuOpen = ref(false);
const accountMenuOpen = ref(false);
const isLoggingOut = ref(false);
const store = useStore();
const router = useRouter();
const { t } = useI18n();
const { isLight, toggleTheme } = useTheme();
const searchPlaceholder = computed(() => props.placeholder || t('common.searchPlaceholder'));
const localizedThemeLabel = computed(() => t(isLight.value ? 'common.actions.switchDark' : 'common.actions.switchLight'));
const authStatus = computed(() => store.getters['auth/status']);
const isAuthenticated = computed(() => store.getters['auth/isAuthenticated']);
const accountName = computed(() => store.getters['auth/currentUser']?.name || '');
const accountEmail = computed(() => store.getters['auth/currentUser']?.email || '');
const isOrganizer = computed(() => store.getters['auth/currentUser']?.is_organizer === true);

const iconPrefix = props.prefix === 'td' ? 'td' : 'ca';

const accountInitials = computed(() => {
  const words = accountName.value.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return Array.from(words[0]).slice(0, 2).join('').toLocaleUpperCase();
  return `${Array.from(words[0])[0]}${Array.from(words[words.length - 1])[1] || Array.from(words[words.length - 1])[0]}`.toLocaleUpperCase();
});

function openAccountMenu() {
  if (!isAuthenticated.value) {
    router.push({ name: 'login' });
    return;
  }
  accountMenuOpen.value = !accountMenuOpen.value;
}

function closeAccountMenuOnOutsideClick(event) {
  if (!event.target.closest?.('.ca-account')) accountMenuOpen.value = false;
}

function closeAccountMenuOnEscape(event) {
  if (event.key === 'Escape') accountMenuOpen.value = false;
}

onMounted(() => {
  document.addEventListener('pointerdown', closeAccountMenuOnOutsideClick);
  document.addEventListener('keydown', closeAccountMenuOnEscape);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeAccountMenuOnOutsideClick);
  document.removeEventListener('keydown', closeAccountMenuOnEscape);
});

async function logout() {
  if (isLoggingOut.value) return;
  isLoggingOut.value = true;
  accountMenuOpen.value = false;
  const logoutRequest = store.dispatch('auth/logout');
  await router.replace({ name: 'login' });
  await logoutRequest;
  isLoggingOut.value = false;
}

function submitSearch() {
  const query = props.modelValue.trim();
  if (!query) return;
  menuOpen.value = false;
  router.push({ name: 'search', query: { q: query } });
}

function focusSearch(event) {
  event.currentTarget.querySelector('input')?.focus();
}
</script>

<style>
/* ── CueBoard header CSS custom properties ──────────────────────────────────
   Defined here so the header works on every page without a .live-page wrapper.
   live.css overrides these on .live-page but falls back to these globals.    */
:root {
  --ca-border: var(--border-subtle);
  --ca-border-strong: var(--border-strong);
  --ca-text: var(--text-primary);
  --ca-secondary: var(--text-secondary);
  --ca-muted: var(--text-muted);
  --ca-panel: var(--nav-control-surface);
  --ca-panel-hover: var(--nav-control-hover);
}
[data-theme="light"] {
  --ca-border: var(--border-subtle);
  --ca-border-strong: var(--border-strong);
  --ca-text: var(--text-primary);
  --ca-secondary: var(--text-secondary);
  --ca-muted: var(--text-muted);
  --ca-panel: var(--nav-control-surface);
  --ca-panel-hover: var(--nav-control-hover);
}

/* ── Layout utility — usable on any page that loads this component ──────────*/
.ca-shell { width: var(--app-container-width); margin-inline: auto; }

/* ── SVG icon base — used throughout Live, Home, and Detail pages ───────────*/
.ca-icon {
  width: 18px; height: 18px; flex: 0 0 18px;
  fill: none; stroke: currentColor;
  stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round;
}
.ca-icon--tiny { width: 12px; height: 12px; flex-basis: 12px; }

/* ── Topbar layout ──────────────────────────────────────────────────────────*/
.ca-topbar { position: sticky; z-index: 40; top: 0; border-bottom: 1px solid var(--nav-border); background: var(--nav-surface); backdrop-filter: blur(18px); }
.ca-topbar__inner { height: 64px; display: grid; grid-template-columns: 108px 1fr minmax(430px,500px); align-items: center; gap: 8px; }

/* ── Brand / logo ───────────────────────────────────────────────────────────*/
.ca-brand { display: flex; align-items: center; width: max-content; }
.app-brand-logo { display: block; width: 108px; height: 64px; flex: 0 0 auto; object-fit: contain; }

/* ── Nav ────────────────────────────────────────────────────────────────────*/
.ca-nav { height: 100%; display: flex; align-items: center; gap: 5px; }
.ca-nav a { height: 100%; position: relative; display: inline-flex; align-items: center; gap: 4px; padding-inline: 13px; color: var(--ca-secondary); font-size: 13px; font-weight: 500; white-space: nowrap; }
.ca-nav a:hover, .ca-nav a.active { color: var(--ca-text); }
.ca-nav a.active { color: var(--nav-active); }
.ca-nav a.active:after { content: ""; position: absolute; right: 7px; bottom: 0; left: 7px; height: 2px; background: var(--nav-active); box-shadow: 0 2px 8px color-mix(in srgb, var(--nav-active) 45%, transparent); }
.ca-nav a:focus-visible, .ca-mobile-menu a:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -3px; border-radius: 8px; }
.ca-nav__upgrade-icon { width: 14px; height: 14px; flex-basis: 14px; }

/* ── Actions bar ────────────────────────────────────────────────────────────*/
.ca-actions { display: flex; min-width: 0; align-items: center; justify-content: flex-end; gap: 14px; }
.ca-language { height: 36px; display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--ca-border); border-radius: 999px; padding-inline: 9px; background: var(--ca-panel); color: var(--nav-foreground); }
.ca-language:focus-within { border-color: var(--focus-ring); box-shadow: 0 0 0 3px color-mix(in srgb, var(--focus-ring) 18%, transparent); }
.ca-language > span { color: var(--nav-foreground); font-size: 9px; font-weight: 800; }
.ca-language select { max-width: 72px; border: 0; outline: 0; background: transparent; color: var(--nav-foreground); font-size: 10px; cursor: pointer; }
html[data-theme="light"] .ca-language select { color: var(--nav-foreground); }
html[data-theme="light"] .ca-language select option { color: var(--text-primary); background: var(--surface-1); }
.ca-search { height: 42px; min-width: 250px; flex: 1; display: flex; align-items: center; gap: 11px; border: 1px solid var(--ca-border); border-radius: 999px; padding: 0 16px; background: #211c1e; color: var(--nav-foreground); }
.ca-search:focus-within { border-color: var(--focus-ring); box-shadow: 0 0 0 3px color-mix(in srgb, var(--focus-ring) 20%, transparent); }
.ca-search input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--ca-text); font-size: 12px; }
.ca-search input::placeholder { color: var(--ca-muted); }
.ca-menu { width: 38px; height: 38px; position: relative; display: grid; place-items: center; border: 1px solid transparent; border-radius: 50%; background: transparent; color: var(--nav-foreground); transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease; }
.ca-menu:hover { border-color: var(--ca-border); background: var(--ca-panel-hover); }
.ca-menu:focus-visible, .ca-theme-toggle:focus-visible, .ca-avatar:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
.ca-avatar { width: 38px; height: 38px; border: 1px solid var(--nav-control-accent); border-radius: 50%; background: linear-gradient(145deg, color-mix(in srgb, var(--accent-primary) 35%, var(--surface-2)), var(--surface-2)); color: #fff; font-size: 11px; font-weight: 800; }
.ca-account { position: relative; }
.ca-account-menu { position: absolute; z-index: 75; inset-inline-end: 0; top: calc(100% + 12px); width: min(276px, calc(100vw - 28px)); padding: 8px; border: 1px solid var(--border-subtle); border-radius: 16px; background: var(--surface-1); box-shadow: var(--shadow-lg, 0 16px 40px rgba(0,0,0,.28)); transform-origin: top right; animation: ca-account-enter 150ms ease-out; }
.ca-account-menu__identity { display: flex; min-width: 0; align-items: center; gap: 11px; padding: 10px 9px 13px; border-radius: 11px; text-decoration: none; transition: background 140ms ease; }
.ca-account-menu__identity:hover, .ca-account-menu__identity:focus-visible { background: var(--surface-2); outline: none; }
.ca-account-menu__avatar { display: grid; width: 42px; height: 42px; flex: 0 0 42px; place-items: center; border: 1px solid color-mix(in srgb, var(--color-accent) 34%, var(--border-subtle)); border-radius: 13px; background: color-mix(in srgb, var(--color-accent) 12%, var(--surface-2)); color: var(--accent-text); font-size: 12px; font-weight: 850; letter-spacing: .02em; }
.ca-account-menu__identity-copy { display: grid; min-width: 0; gap: 4px; }
.ca-account-menu__identity-copy strong, .ca-account-menu__identity-copy span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ca-account-menu__identity-copy strong { color: var(--text-primary); font-size: 13px; font-weight: 750; }
.ca-account-menu__identity-copy span { color: var(--text-muted); font-size: 11px; }
.ca-account-menu__divider { height: 1px; margin: 0 3px 6px; background: var(--border-subtle); }
.ca-account-menu__item { display: flex; width: 100%; min-height: 42px; align-items: center; gap: 11px; border: 0; border-radius: 10px; padding: 0 11px; background: transparent; color: var(--text-primary); font: inherit; font-size: 13px; font-weight: 600; text-align: start; text-decoration: none; cursor: pointer; transition: background 140ms ease, color 140ms ease; }
.ca-account-menu__item svg { width: 17px; height: 17px; flex: 0 0 17px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.ca-account-menu__item:hover, .ca-account-menu__item:focus-visible { background: var(--surface-2); color: var(--color-accent); outline: none; }
.ca-account-menu__item:focus-visible { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-accent) 58%, transparent); }
.ca-account-menu__item:disabled { cursor: wait; opacity: .72; }
.ca-account-menu__item--logout { color: var(--text-secondary); }
.ca-logout-action { display: flex; align-items: center; gap: 9px; }
.ca-logout-spinner { width: 14px; height: 14px; flex: 0 0 14px; border: 2px solid currentColor; border-inline-end-color: transparent; border-radius: 50%; animation: ca-logout-spin .7s linear infinite; }
@keyframes ca-logout-spin { to { transform: rotate(360deg); } }
@keyframes ca-account-enter { from { opacity: 0; transform: translateY(-4px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
.ca-auth-actions { display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; }
.ca-auth-state { display: inline-flex; align-items: center; gap: 8px; color: var(--ca-secondary); font-size: 12px; white-space: nowrap; }
.ca-auth-state i { width: 14px; height: 14px; border: 2px solid currentColor; border-inline-end-color: transparent; border-radius: 50%; animation: ca-logout-spin .7s linear infinite; }
.ca-auth-link { display: inline-flex; min-height: 38px; align-items: center; justify-content: center; border: 1px solid transparent; border-radius: 11px; padding: 0 14px; font-size: 12px; font-weight: 750; letter-spacing: -.01em; text-decoration: none; transition: background .18s ease, border-color .18s ease, color .18s ease, transform .18s ease, box-shadow .18s ease; }
.ca-auth-link--login { color: var(--ca-secondary); }
.ca-auth-link--login:hover { background: color-mix(in srgb, var(--ca-panel-hover) 78%, transparent); color: var(--ca-text); }
.ca-auth-link--signup { border-color: var(--nav-control-accent); background: var(--nav-control-accent); box-shadow: 0 2px 8px color-mix(in srgb, var(--accent-primary) 18%, transparent); color: var(--on-accent); }
.ca-auth-link--signup:hover { border-color: var(--accent-hover); background: var(--accent-hover); transform: translateY(-1px); box-shadow: 0 4px 11px color-mix(in srgb, var(--accent-primary) 24%, transparent); }
.ca-auth-link:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 3px; }
.ca-theme-toggle { width: 36px; height: 36px; display: grid; place-items: center; flex: 0 0 36px; border: 1px solid var(--ca-border); border-radius: 50%; background: var(--ca-panel); color: var(--nav-foreground); transition: background-color 160ms ease, border-color 160ms ease, transform 160ms ease; }
.ca-theme-toggle:hover { border-color: var(--nav-control-accent); background: var(--ca-panel-hover); transform: rotate(8deg); }
.ca-menu, .ca-mobile-menu { display: none; }
.ca-mobile-menu { gap: 7px; overflow: auto; border-top: 1px solid var(--nav-border); padding: 9px max(12px, calc((100vw - var(--app-container-width)) / 2)); background: var(--nav-surface); color: var(--ca-secondary); font-size: 12px; scrollbar-width: none; }
.ca-mobile-menu::-webkit-scrollbar { display: none; }
.ca-mobile-menu a { display: inline-flex; min-height: 36px; flex: 0 0 auto; align-items: center; gap: 6px; border: 1px solid transparent; border-radius: 999px; padding: 0 12px; color: inherit; text-decoration: none; transition: color 150ms ease, background-color 150ms ease, border-color 150ms ease; }
.ca-mobile-menu a:hover { border-color: var(--ca-border); background: var(--ca-panel-hover); color: var(--ca-text); }
.ca-mobile-menu a.active { background: color-mix(in srgb, var(--nav-active) 12%, transparent); color: var(--nav-active); }

/* RTL keeps the navigation Arabic-first while allowing typed search queries
   and the Latin brand to retain their natural reading direction. */
[dir="rtl"] .ca-search input {
  unicode-bidi: plaintext;
  text-align: start;
}
[dir="rtl"] .ca-search input::placeholder { direction: rtl; text-align: right; }
[dir="rtl"] .ca-avatar { direction: ltr; }

/* ── Light surface treatment with the shared brand colors ─────────────────*/
[data-theme="light"] .ca-topbar,
[data-theme="light"] .ca-mobile-menu {
  /* Keep the brand anchor dark while its controls use the shared light palette. */
  --ca-border: var(--nav-border);
  --ca-border-strong: var(--nav-border);
  --ca-text: var(--nav-foreground);
  --ca-secondary: var(--nav-muted);
  --ca-muted: var(--nav-muted);
  --ca-panel: var(--nav-control-surface);
  --ca-panel-hover: var(--nav-control-hover);
}
[data-theme="light"] .ca-topbar { border-color: var(--nav-border); background: var(--nav-surface); color: var(--nav-foreground); }
[data-theme="light"] .ca-nav a { color: var(--nav-muted); }
[data-theme="light"] .ca-nav a:hover,
[data-theme="light"] .ca-nav a.active,
[data-theme="light"] .ca-mobile-menu a.active { color: var(--nav-foreground); }
[data-theme="light"] .ca-nav a.active:after { background: var(--nav-foreground); box-shadow: none; }
[data-theme="light"] .ca-search { border-color: var(--nav-border); background: var(--nav-control-surface); color: var(--nav-foreground); }
[data-theme="light"] .ca-search:focus-within { border-color: var(--nav-active); box-shadow: 0 0 0 3px color-mix(in srgb, var(--nav-active) 20%, transparent); }
[data-theme="light"] .ca-search input { color: var(--nav-foreground); }
[data-theme="light"] .ca-search input::placeholder { color: var(--nav-muted); opacity: .82; }
[data-theme="light"] .ca-theme-toggle { border-color: var(--nav-border); background: var(--nav-control-surface); color: var(--nav-foreground); box-shadow: none; }
[data-theme="light"] .ca-theme-toggle:hover { border-color: var(--nav-control-accent); background: var(--nav-control-hover); }
[data-theme="light"] .ca-avatar { color: var(--accent-primary); }
[data-theme="light"] .ca-menu { color: var(--nav-foreground); }
[data-theme="light"] .ca-auth-link--login { color: var(--nav-muted); }
[data-theme="light"] .ca-auth-link--login:hover { color: var(--nav-foreground); background: var(--nav-hover); }
[data-theme="light"] .ca-auth-link--signup { border-color: var(--accent-primary); background: var(--accent-primary); color: var(--on-accent); }
[data-theme="light"] .ca-auth-link--signup:hover { border-color: var(--accent-hover); background: var(--accent-hover); color: var(--on-accent); }
[data-theme="light"] .ca-auth-link:focus-visible { outline-color: var(--focus-ring); }
[data-theme="light"] .ca-mobile-menu { border-color: var(--nav-border); background: var(--nav-surface); color: var(--nav-muted); }
[data-theme="light"] .ca-mobile-menu a.active { color: var(--nav-active); }

/* ── Responsive breakpoints ─────────────────────────────────────────────────*/
@media (max-width: 1380px) {
  .ca-topbar__inner { grid-template-columns: 108px 1fr minmax(250px,310px); gap: 8px; }
  .ca-nav a { padding-inline: 7px; font-size: 12px; }
  .ca-search { min-width: 0; }
}
@media (max-width: 1280px) {
  .ca-topbar__inner { grid-template-columns: auto minmax(0, 1fr); }
  .ca-nav { display: none; }
  .ca-menu { display: grid; }
  .ca-mobile-menu { display: flex; }
}
@media (max-width: 720px) {
  .ca-topbar__inner { height: 60px; grid-template-columns: auto minmax(0, 1fr); gap: 8px; }
  .ca-brand { min-width: 0; }
  .ca-actions { gap: clamp(5px, 1.2vw, 9px); }
  .app-brand-logo { width: 90px; height: 58px; }
  .ca-search { width: 40px; min-width: 0; flex: 0 0 40px; padding: 0; justify-content: center; }
  [dir="rtl"] .ca-search { min-width: 0; }
  .ca-search input { position: absolute; width: 1px; opacity: 0; }
  .ca-search:focus-within { position: absolute; z-index: 3; inset-inline: 110px 64px; width: auto; justify-content: flex-start; padding-inline: 14px; }
  .ca-search:focus-within input { position: static; width: 100%; opacity: 1; }
  .ca-avatar { width: 34px; height: 34px; }
  .ca-auth-actions { gap: 3px; }
  .ca-auth-link { min-height: 34px; padding-inline: 9px; font-size: 11px; }
}
@media (max-width: 440px) {
  .ca-topbar__inner { grid-template-columns: 72px minmax(0, 1fr); gap: 6px; }
  .app-brand-logo { width: 72px; height: 48px; }
  .ca-actions { gap: 2px; border: 1px solid color-mix(in srgb, var(--nav-border) 72%, transparent); border-radius: 999px; padding: 3px; background: color-mix(in srgb, var(--nav-control-surface) 62%, transparent); box-shadow: inset 0 1px 0 color-mix(in srgb, var(--nav-foreground) 7%, transparent); }
  .ca-search { width: 32px; flex-basis: 32px; }
  .ca-search:focus-within { inset-inline: 80px 44px; }
  .ca-theme-toggle,
  .ca-notification-bell__trigger,
  .ca-menu { width: 32px; height: 32px; }
  .ca-theme-toggle { flex-basis: 32px; }
  .ca-language { height: 32px; gap: 3px; padding-inline: 5px; }
  .ca-language > span { font-size: 8px; }
  .ca-language select { max-width: 58px; font-size: 9px; }
  .ca-avatar { width: 30px; height: 30px; }
  .ca-search,
  .ca-theme-toggle,
  .ca-language { border-color: transparent; background: transparent; }
  .ca-menu { border-color: transparent; border-radius: 50%; }
  .ca-search:hover,
  .ca-theme-toggle:hover,
  .ca-language:hover,
  .ca-menu:hover,
  .ca-notification-bell__trigger:hover { border-color: color-mix(in srgb, var(--nav-foreground) 12%, transparent); background: color-mix(in srgb, var(--nav-foreground) 8%, transparent); }
  .ca-auth-actions { gap: 2px; }
  .ca-auth-link { min-height: 32px; padding-inline: 6px; font-size: 10px; }
}
@media (max-width: 360px) {
  .ca-topbar__inner { grid-template-columns: 58px minmax(0, 1fr); gap: 4px; }
  .ca-actions { gap: 1px; padding: 2px; }
  .app-brand-logo { width: 58px; height: 39px; }
  .ca-search,
  .ca-theme-toggle,
  .ca-notification-bell__trigger,
  .ca-menu { width: 30px; height: 30px; }
  .ca-search { flex-basis: 30px; }
  .ca-search:focus-within { inset-inline: 64px 40px; }
  .ca-theme-toggle { flex-basis: 30px; }
  .ca-language { height: 30px; gap: 2px; padding-inline: 4px; }
  .ca-language select { max-width: 54px; font-size: 9px; }
  .ca-avatar { width: 28px; height: 28px; }
}

/* Authentication routes keep the shared brand and global preferences while
   hiding discovery and account controls. */
.ca-topbar--auth .ca-topbar__inner { height: 80px; grid-template-columns: minmax(0, 1fr) auto; }
.ca-topbar--auth .ca-actions { gap: 12px; }
.ca-topbar--auth .ca-theme-toggle { width: 42px; height: 42px; flex-basis: 42px; }
.ca-topbar--auth .ca-language { height: 42px; gap: 8px; padding-inline: 13px; }
@media (max-width: 720px) {
  .ca-topbar--auth .ca-topbar__inner { height: 68px; grid-template-columns: minmax(0, 1fr) auto; }
}
@media (max-width: 380px) {
  .ca-topbar--auth .ca-topbar__inner { padding-inline: 0; }
  .ca-topbar--auth .ca-actions { gap: 7px; }
  .ca-topbar--auth .ca-theme-toggle { width: 34px; height: 34px; flex-basis: 34px; }
  .ca-topbar--auth .ca-language { height: 34px; }
}
</style>

<template>
  <header :class="[`${prefix}-topbar`, { [`${prefix}-topbar--auth`]: authMinimal }]">
    <div :class="[`${prefix}-shell`, containerClass, `${prefix}-topbar__inner`]">
      <router-link :class="`${prefix}-brand`" to="/" :aria-label="t('common.brandHome')">
        <img class="app-brand-logo" src="/images/cueboard-app-logo.png" alt="" />
      </router-link>

      <nav v-if="!authMinimal" :class="`${prefix}-nav`" :aria-label="t('common.navigation.discover')">
        <router-link to="/" :class="{ active: activePage === 'home' }">{{ t('common.navigation.home') }}</router-link>
        <router-link to="/live" :class="{ active: activePage === 'live' }">{{ t('common.navigation.live') }}</router-link>
        <router-link to="/challenges" :class="{ active: activePage === 'challenges' }">{{ t('common.navigation.challenges') }}</router-link>
        <router-link to="/tournaments" :class="{ active: activePage === 'tournaments' }">{{ t('common.navigation.tournaments') }}</router-link>
        <router-link :to="{ name: 'leagues' }" :class="{ active: activePage === 'leagues' }">{{ t('common.navigation.leagues') }}</router-link>
        <router-link to="/players" :class="{ active: activePage === 'players' }">{{ t('common.navigation.players') }}</router-link>
        <router-link to="/news" :class="{ active: activePage === 'news' }">{{ t('common.navigation.news') }}</router-link>
        <router-link v-if="isAuthenticated" to="/upgrade" :class="{ active: activePage === 'upgrade' }">
          <svg class="ca-icon ca-nav__upgrade-icon" aria-hidden="true"><use href="#org-crown" /></svg>
          {{ t('common.navigation.upgrade') }}
        </router-link>
      </nav>

      <div :class="`${prefix}-actions`">
        <form v-if="!authMinimal" :class="prefix === 'td' ? 'td-top-search' : 'ca-search'" role="search" @submit.prevent="submitSearch" @click="focusSearch">
          <svg :class="`${prefix}-icon`"><use :href="`#${iconPrefix}-search`"/></svg>
          <input
            :value="modelValue"
            dir="auto"
            type="search"
            :placeholder="searchPlaceholder"
            :aria-label="searchPlaceholder"
            @input="emit('update:modelValue', $event.target.value)"
            @keydown.enter.prevent="submitSearch"
          />
        </form>

        <button
          :class="`${prefix}-theme-toggle`"
          type="button"
          :aria-label="localizedThemeLabel"
          :title="localizedThemeLabel"
          @click="toggleTheme"
        >
          <svg :class="`${prefix}-icon`">
            <use :href="isLight ? `#${iconPrefix}-moon` : `#${iconPrefix}-sun`"/>
          </svg>
        </button>

        <LanguageSwitcher />

        <NotificationBell v-if="!authMinimal && isAuthenticated" />

        <span v-if="authStatus === 'checking'" class="ca-auth-state" role="status" aria-live="polite"><i aria-hidden="true"></i>{{ t('common.auth.checkingSession') }}</span>
        <button v-if="authStatus === 'unavailable'" class="ca-auth-link ca-auth-link--login" type="button" @click="store.dispatch('auth/validateSession')">{{ t('common.auth.retrySession') }}</button>

        <nav v-if="!authMinimal && !isAuthenticated && authStatus !== 'checking'" class="ca-auth-actions" :aria-label="t('common.actions.account')">
          <router-link class="ca-auth-link ca-auth-link--login" :to="{ name: 'login' }">{{ t('login.signIn') }}</router-link>
          <router-link class="ca-auth-link ca-auth-link--signup" :to="{ name: 'signup' }">{{ t('login.signUp') }}</router-link>
        </nav>

        <div v-if="!authMinimal && isAuthenticated" class="ca-account">
          <button :class="`${prefix}-avatar`" type="button" :aria-label="accountName || t('common.actions.account')" aria-haspopup="menu" aria-controls="ca-account-menu" :aria-expanded="accountMenuOpen" @click="openAccountMenu">{{ accountInitials }}</button>
          <div v-if="accountMenuOpen" id="ca-account-menu" class="ca-account-menu" role="menu" :aria-label="t('common.actions.account')">
            <router-link class="ca-account-menu__identity" :to="{ name: 'account-settings' }" role="menuitem" @click="accountMenuOpen = false">
              <span class="ca-account-menu__avatar" aria-hidden="true">{{ accountInitials }}</span>
              <span class="ca-account-menu__identity-copy">
                <strong>{{ accountName }}</strong>
                <span v-if="accountEmail">{{ accountEmail }}</span>
              </span>
            </router-link>
            <div class="ca-account-menu__divider" aria-hidden="true"></div>
            <router-link class="ca-account-menu__item" :to="{ name: 'player-dashboard' }" role="menuitem" @click="accountMenuOpen = false">
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.7-3.5 3.2-5.5 7-5.5s6.3 2 7 5.5"/></svg>
              <span>{{ t('common.actions.viewProfile') }}</span>
            </router-link>
            <router-link class="ca-account-menu__item" :to="{ name: 'account-settings' }" role="menuitem" @click="accountMenuOpen = false">
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.08-.02a1.7 1.7 0 0 0-1.75.45l-.06.06h-3.4l-.04-.08a1.7 1.7 0 0 0-1.48-1.02 1.7 1.7 0 0 0-.77.14l-.08.04-2.94-1.7.02-.08a1.7 1.7 0 0 0-.45-1.75l-.06-.06v-3.4l.08-.04a1.7 1.7 0 0 0 .88-2.25l-.04-.08 1.7-2.94.08.02a1.7 1.7 0 0 0 1.75-.45l.06-.06h3.4l.04.08a1.7 1.7 0 0 0 2.25.88l.08-.04 2.94 1.7-.02.08a1.7 1.7 0 0 0 .45 1.75l.06.06v3.4l-.08.04a1.7 1.7 0 0 0-1.27 1.44Z"/></svg>
              <span>{{ t('common.actions.accountSettings') }}</span>
            </router-link>
            <router-link v-if="isOrganizer" class="ca-account-menu__item" :to="{ name: 'organizer-overview' }" role="menuitem" @click="accountMenuOpen = false">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10l-1 8a4 4 0 0 1-8 0L7 4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></svg>
              <span>{{ t('common.actions.organizerDashboard') }}</span>
            </router-link>
            <button class="ca-account-menu__item ca-account-menu__item--logout" type="button" role="menuitem" :disabled="isLoggingOut" :aria-busy="isLoggingOut" @click="logout">
              <svg v-if="!isLoggingOut" aria-hidden="true" viewBox="0 0 24 24"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>
              <span v-if="isLoggingOut" class="ca-logout-spinner" aria-hidden="true"></span>
              <span>{{ t(isLoggingOut ? 'common.auth.signingOut' : 'common.auth.signOut') }}</span>
            </button>
          </div>
        </div>

        <button
          v-if="!authMinimal"
          :class="`${prefix}-menu`"
          type="button"
          :aria-label="t('common.actions.openNavigation')"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
        >
          <svg :class="`${prefix}-icon`"><use :href="`#${iconPrefix}-menu`"/></svg>
        </button>
      </div>
    </div>

    <nav v-if="menuOpen && !authMinimal" :class="`${prefix}-mobile-menu`" :aria-label="t('common.actions.openNavigation')">
      <router-link to="/" :class="{ active: activePage === 'home' }">{{ t('common.navigation.home') }}</router-link>
      <router-link to="/live" :class="{ active: activePage === 'live' }">{{ t('common.navigation.live') }}</router-link>
      <router-link to="/challenges" :class="{ active: activePage === 'challenges' }" @click="menuOpen = false">{{ t('common.navigation.challenges') }}</router-link>
      <router-link to="/tournaments" :class="{ active: activePage === 'tournaments' }">{{ t('common.navigation.tournaments') }}</router-link>
      <router-link :to="{ name: 'leagues' }" :class="{ active: activePage === 'leagues' }">{{ t('common.navigation.leagues') }}</router-link>
      <router-link to="/players" :class="{ active: activePage === 'players' }">{{ t('common.navigation.players') }}</router-link>
      <router-link to="/news" :class="{ active: activePage === 'news' }">{{ t('common.navigation.news') }}</router-link>
      <router-link v-if="isAuthenticated" to="/upgrade" :class="{ active: activePage === 'upgrade' }">
        <svg class="ca-icon ca-nav__upgrade-icon" aria-hidden="true"><use href="#org-crown" /></svg>
        {{ t('common.navigation.upgrade') }}
      </router-link>
    </nav>
  </header>
</template>
