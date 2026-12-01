<script setup>
import { useI18n } from 'vue-i18n';
import { useTheme } from '../../composables/useTheme';
import LanguageSwitcher from '../layout/LanguageSwitcher.vue';

const { t } = useI18n();
const { isLight, toggleTheme } = useTheme();

function chooseTheme(value) {
  if ((value === 'light') !== isLight.value) toggleTheme();
}
</script>

<template>
  <header class="login-auth-header">
    <router-link class="login-auth-brand" to="/" :aria-label="t('common.brandHome')">
      <img class="login-auth-logo" src="/images/cueboard-app-logo.png" alt="" />
    </router-link>

    <div class="login-auth-controls">
      <div class="login-auth-theme" role="group" :aria-label="t('login.themeControls')" dir="ltr">
        <button
          type="button"
          :class="{ active: isLight }"
          :aria-label="t('login.lightMode')"
          :aria-pressed="isLight"
          @click="chooseTheme('light')"
        >
          <svg aria-hidden="true"><use href="#ca-sun" /></svg>
        </button>
        <button
          type="button"
          :class="{ active: !isLight }"
          :aria-label="t('login.darkMode')"
          :aria-pressed="!isLight"
          @click="chooseTheme('dark')"
        >
          <svg aria-hidden="true"><use href="#ca-moon" /></svg>
        </button>
      </div>
      <span class="login-auth-divider" aria-hidden="true"></span>
      <div class="login-auth-language" dir="ltr">
        <svg aria-hidden="true"><use href="#i-globe" /></svg>
        <LanguageSwitcher />
        <svg class="login-auth-language__chevron" aria-hidden="true"><use href="#ca-down" /></svg>
      </div>
    </div>
  </header>
</template>

<style scoped>
.login-auth-header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 80px;
  padding-inline-start: clamp(24px, 3.21vw, 54px);
  padding-inline-end: clamp(20px, 2.98vw, 50px);
  border-bottom: 1px solid color-mix(in srgb, var(--border-subtle) 74%, transparent);
  background: var(--login-wash, var(--bg-elevated));
  box-shadow: 0 2px 12px rgba(35, 23, 20, .035);
  color: var(--text-primary);
}

.login-auth-brand {
  display: inline-flex;
  align-items: center;
  direction: ltr;
  line-height: 1;
  white-space: nowrap;
}

.login-auth-logo {
  width: 100px;
  height: 68px;
  flex: 0 0 auto;
  object-fit: contain;
}

.login-auth-controls { display: flex; align-items: center; gap: 19px; }

.login-auth-theme {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 48px;
  padding: 4px;
  border: 1px solid var(--border-subtle);
  border-radius: 999px;
  background: var(--surface-1);
}

.login-auth-theme button {
  display: grid;
  width: 55px;
  height: 38px;
  place-items: center;
  border-radius: 999px;
  background: transparent;
  color: var(--text-secondary);
  transition: background-color 180ms ease, color 180ms ease, box-shadow 180ms ease;
}

.login-auth-theme button:hover { color: var(--text-primary); }
.login-auth-theme button.active { background: var(--login-accent, var(--accent-primary)); color: #fff; box-shadow: 0 3px 9px color-mix(in srgb, var(--login-accent, var(--accent-primary)) 24%, transparent); }
.login-auth-theme svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.login-auth-divider { width: 1px; height: 33px; background: var(--border-subtle); }

.login-auth-language { display: flex; min-width: 162px; height: 48px; align-items: center; gap: 10px; padding-inline: 14px 12px; border: 1px solid var(--border-subtle); border-radius: 999px; background: var(--surface-1); color: var(--login-accent, var(--accent-primary)); }
.login-auth-language > svg:first-child { width: 21px; height: 21px; flex: 0 0 21px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.login-auth-language__chevron { width: 17px; height: 17px; flex: 0 0 17px; color: var(--text-primary); fill: none; stroke: currentColor; stroke-width: 2; }
.login-auth-language :deep(.ca-language) { min-width: 0; height: auto; gap: 0; padding: 0; border: 0; border-radius: 0; background: transparent; color: var(--text-primary); }
.login-auth-language :deep(.ca-language > span) { margin-inline-end: 5px; color: var(--login-accent, var(--accent-primary)); font-size: 13px; font-weight: 800; }
.login-auth-language :deep(.ca-language select) { max-width: 82px; padding: 0; appearance: none; color: inherit; font-size: 13px; outline: 0; }
.login-auth-language :deep(.ca-language select option) { color: var(--text-primary); background: var(--surface-1); }

@media (max-width: 620px) {
  .login-auth-header { height: 68px; padding-inline: 18px; }
  .login-auth-logo { width: 84px; height: 58px; }
  .login-auth-controls { gap: 9px; }
  .login-auth-theme { height: 40px; gap: 2px; padding: 3px; }
  .login-auth-theme button { width: 33px; height: 32px; }
  .login-auth-theme svg { width: 18px; height: 18px; }
  .login-auth-divider { height: 28px; }
  .login-auth-language { min-width: 0; height: 40px; gap: 5px; padding-inline: 8px; }
  .login-auth-language > svg:first-child { width: 17px; height: 17px; flex-basis: 17px; }
  .login-auth-language__chevron { width: 13px; height: 13px; flex-basis: 13px; }
  .login-auth-language :deep(.ca-language > span) { font-size: 11px; }
  .login-auth-language :deep(.ca-language select) { max-width: 56px; font-size: 11px; }
}

@media (max-width: 380px) {
  .login-auth-header { padding-inline: 12px; }
  .login-auth-logo { width: 72px; height: 50px; }
  .login-auth-controls { gap: 6px; }
  .login-auth-theme button { width: 29px; }
  .login-auth-language { gap: 4px; padding-inline: 6px; }
}
</style>
