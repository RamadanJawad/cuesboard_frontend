<script setup>
import { computed } from 'vue';
import { useStore } from 'vuex';

const store = useStore();
const isAuthenticated = computed(() => store.getters['auth/isAuthenticated']);
</script>

<template>
  <nav class="ca-mobile-nav" :aria-label="$t('common.actions.openNavigation')">
    <router-link to="/" exact-active-class="ca-mobile-nav__active">
      <svg class="ca-icon" aria-hidden="true"><use href="#i-home"/></svg>
      <span>{{ $t('common.navigation.home') }}</span>
    </router-link>
    <router-link to="/tournaments" active-class="ca-mobile-nav__active">
      <svg class="ca-icon" aria-hidden="true"><use href="#i-trophy"/></svg>
      <span>{{ $t('common.navigation.tournaments') }}</span>
    </router-link>
    <router-link to="/live" active-class="ca-mobile-nav__active">
      <span class="ca-mobile-nav__live-ring" aria-hidden="true">
        <svg class="ca-icon" aria-hidden="true"><use href="#i-live"/></svg>
      </span>
      <span>{{ $t('common.navigation.live') }}</span>
    </router-link>
    <router-link to="/challenges" active-class="ca-mobile-nav__active">
      <svg class="ca-icon" aria-hidden="true"><use href="#i-live"/></svg>
      <span>{{ $t('common.navigation.challenges') }}</span>
    </router-link>
    <router-link to="/leagues" active-class="ca-mobile-nav__active">
      <svg class="ca-icon" aria-hidden="true"><use href="#i-calendar"/></svg>
      <span>{{ $t('common.navigation.leagues') }}</span>
    </router-link>
    <router-link to="/players" active-class="ca-mobile-nav__active">
      <svg class="ca-icon" aria-hidden="true"><use href="#i-user"/></svg>
      <span>{{ $t('common.navigation.players') }}</span>
    </router-link>
    <router-link v-if="isAuthenticated" to="/upgrade" active-class="ca-mobile-nav__active">
      <svg class="ca-icon" aria-hidden="true"><use href="#org-crown"/></svg>
      <span>{{ $t('common.navigation.upgrade') }}</span>
    </router-link>
  </nav>
</template>

<style>
.ca-mobile-nav {
  display: none;
  position: fixed;
  z-index: 50;
  bottom: 0;
  left: 0;
  right: 0;
  height: 60px;
  border-top: 1px solid var(--border-subtle);
  background: rgba(10, 11, 13, 0.96);
  backdrop-filter: blur(14px);
}

.ca-mobile-nav a {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 600;
  text-decoration: none;
  transition: color 140ms ease;
}
.ca-mobile-nav a:hover,
.ca-mobile-nav a.ca-mobile-nav__active { color: var(--accent-primary, var(--accent-primary)); }
.ca-mobile-nav a:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -4px; border-radius: 8px; }

.ca-mobile-nav__live-ring {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1.5px solid var(--live);
  color: var(--live);
}
.ca-mobile-nav a.ca-mobile-nav__active .ca-mobile-nav__live-ring {
  border-color: var(--accent-primary, var(--accent-primary));
  color: var(--accent-primary, var(--accent-primary));
}

@media (max-width: 768px) {
  .ca-mobile-nav { display: flex; }
  /* Prevent footer overlapping content on mobile */
  .ch-page main { padding-bottom: 64px; }
}

[data-theme="light"] .ca-mobile-nav {
  background: rgba(10, 11, 13, .96);
  border-color: var(--nav-border);
}
[data-theme="light"] .ca-mobile-nav a { color: var(--nav-muted); }
[data-theme="light"] .ca-mobile-nav a:hover,
[data-theme="light"] .ca-mobile-nav a.ca-mobile-nav__active { color: var(--nav-control-accent); }
[data-theme="light"] .ca-mobile-nav a.ca-mobile-nav__active .ca-mobile-nav__live-ring {
  border-color: var(--nav-control-accent);
  color: var(--nav-control-accent);
}
</style>
