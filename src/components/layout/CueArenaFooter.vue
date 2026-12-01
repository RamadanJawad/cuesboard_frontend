<script setup>
import { useI18n } from 'vue-i18n';

const emit = defineEmits(['notice']);
const { t } = useI18n();

function navigate(key) {
  emit('notice', t('common.availabilitySoon', { feature: t(key) }));
}
</script>

<template>
  <footer class="ca-footer">
    <div class="ca-footer__accent"></div>

    <div class="ca-footer__main app-container">
      <!-- Brand -->
      <div class="ca-footer__brand">
        <router-link
          to="/"
          class="ca-footer__logo"
          :aria-label="t('common.brandHome')"
        >
          <img class="ca-footer__logo-image" src="/images/cueboard-app-logo.png" alt="" />
        </router-link>

        <p class="ca-footer__description">
          {{ t('footer.tagline') }}
        </p>

        <div class="ca-footer__brand-meta">
          <span class="ca-footer__live-dot"></span>
          <span>{{ t('footer.community') }}</span>
        </div>
      </div>

      <!-- Navigation -->
      <nav class="ca-footer__nav" :aria-label="t('common.navigation.discover')">
        <div class="ca-footer__col">
          <h3>{{ t('common.navigation.discover') }}</h3>

          <ul>
            <li>
              <router-link to="/tournaments">
                {{ t('common.navigation.tournaments') }}
                <span>↗</span>
              </router-link>
            </li>

            <li>
              <router-link to="/live">
                {{ t('common.navigation.live') }}
                <span>↗</span>
              </router-link>
            </li>

            <li>
              <router-link to="/leagues">
                {{ t('common.navigation.leagues') }}
                <span>↗</span>
              </router-link>
            </li>

            <li>
              <router-link to="/players">
                {{ t('common.navigation.rankings') }}
                <span>↗</span>
              </router-link>
            </li>
          </ul>
        </div>

        <div class="ca-footer__col">
          <h3>{{ t('common.navigation.community') }}</h3>

          <ul>
            <li>
              <router-link to="/players">
                {{ t('common.navigation.players') }}
                <span>↗</span>
              </router-link>
            </li>

            <li>
              <router-link to="/news">
                {{ t('common.navigation.news') }}
                <span>↗</span>
              </router-link>
            </li>
          </ul>
        </div>

        <div class="ca-footer__col">
          <h3>{{ t('common.navigation.support') }}</h3>

          <ul>
            <li>
              <button type="button" @click="navigate('common.navigation.contact')">
                {{ t('common.navigation.contact') }}
                <span>↗</span>
              </button>
            </li>

            <li>
              <button type="button" @click="navigate('common.navigation.privacyPolicy')">
                {{ t('common.navigation.privacyPolicy') }}
                <span>↗</span>
              </button>
            </li>
          </ul>
        </div>
      </nav>
    </div>

    <div class="ca-footer__bottom app-container">
      <div class="ca-footer__bottom-inner">
        <small>{{ t('common.copyright') }}</small>

        <div class="ca-footer__legal">
          <button type="button" @click="navigate('common.navigation.terms')">
            {{ t('common.navigation.terms') }}
          </button>

          <button type="button" @click="navigate('common.navigation.privacyPolicy')">
            {{ t('common.navigation.privacy') }}
          </button>

          <button type="button" @click="navigate('common.navigation.cookies')">
            {{ t('common.navigation.cookies') }}
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>

<style>
.ca-footer {
  position: relative;
  margin-top: 28px;
  overflow: hidden;
  border-top: 1px solid var(--border-subtle);
  background:
    radial-gradient(
      circle at 8% 10%,
      color-mix(in srgb, var(--accent-primary) 6%, transparent),
      transparent 27%
    ),
    var(--bg-elevated);
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
}

/* Subtle brand accent line. */
.ca-footer__accent {
  position: absolute;
  top: 0;
  left: 0;
  width: 150px;
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent,
    var(--accent-primary),
    transparent
  );
}

.ca-footer__main {
  display: grid;
  grid-template-columns: minmax(240px, 1.25fr) 2fr;
  gap: clamp(56px, 7vw, 130px);
  padding-top: 24px;
  padding-bottom: 22px;
}

/* BRAND */

.ca-footer__brand {
  max-width: 320px;
}

.ca-footer__logo {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
}
.ca-footer__logo-image { display: block; width: 112px; height: 76px; object-fit: contain; }

.ca-footer__description {
  max-width: 280px;
  margin: 17px 0 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.65;
}

.ca-footer__brand-meta {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 18px;
  color: var(--text-muted);
  font-size: 10px;
}

.ca-footer__live-dot {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: var(--accent-primary);
  box-shadow: 0 0 9px color-mix(in srgb, var(--accent-primary) 45%, transparent);
}

/* NAV */

.ca-footer__nav {
  display: grid;
  grid-template-columns: repeat(3, minmax(120px, 1fr));
  gap: clamp(30px, 5vw, 80px);
}

.ca-footer__col h3 {
  position: relative;
  margin: 0 0 17px;
  padding-bottom: 11px;
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.ca-footer__col h3::after {
  content: "";
  position: absolute;
  bottom: 0;
  left: 0;
  width: 22px;
  height: 1px;
  background: var(--accent-primary);
}

.ca-footer__col ul {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ca-footer__col li {
  margin: 0;
}

.ca-footer .ca-footer__col a,
.ca-footer .ca-footer__col button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 29px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--text-secondary);
  font: inherit;
  font-size: 12px;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    color 140ms ease,
    transform 140ms ease;
}

.ca-footer__col a span,
.ca-footer__col button span {
  opacity: 0;
  color: var(--accent-primary);
  font-size: 10px;
  transform: translateX(-4px);
  transition:
    opacity 140ms ease,
    transform 140ms ease;
}

.ca-footer .ca-footer__col a:hover,
.ca-footer .ca-footer__col button:hover {
  color: var(--text-primary);
  transform: translateX(2px);
}

.ca-footer__col a:hover span,
.ca-footer__col button:hover span {
  opacity: 1;
  transform: translateX(0);
}

/* BOTTOM */

.ca-footer__bottom {
  padding-bottom: 0;
}

.ca-footer__bottom-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 46px;
  border-top: 1px solid var(--border-subtle);
}

.ca-footer__bottom small {
  color: var(--text-muted);
  font-size: 10px;
}

.ca-footer__legal {
  display: flex;
  align-items: center;
  gap: 20px;
}

.ca-footer .ca-footer__legal button {
  padding: 0;
  border: 0;
  background: none;
  color: var(--text-muted);
  font-family: inherit;
  font-size: 10px;
  cursor: pointer;
  transition: color 140ms ease;
}

.ca-footer .ca-footer__legal button:hover {
  color: var(--accent-primary);
}

/* LIGHT MODE */

[data-theme="light"] .ca-footer {
  background:
    radial-gradient(
      circle at 8% 10%,
      color-mix(in srgb, var(--accent-primary) 4.5%, transparent),
      transparent 27%
    ),
    var(--bg-elevated);
}


/* TABLET */

@media (max-width: 900px) {
  .ca-footer__main {
    grid-template-columns: 1fr;
    gap: 30px;
  }

  .ca-footer__brand {
    max-width: 420px;
  }

  .ca-footer__nav {
    grid-template-columns: repeat(3, 1fr);
  }
}

/* MOBILE */

@media (max-width: 600px) {
  .ca-footer {
    margin-top: 22px;
  }

  .ca-footer__main {
    padding-top: 22px;
    padding-bottom: 20px;
  }

  .ca-footer__nav {
    grid-template-columns: repeat(2, 1fr);
    gap: 26px 24px;
  }

  .ca-footer__bottom-inner {
    align-items: flex-start;
    flex-direction: column;
    justify-content: center;
    gap: 8px;
    padding: 14px 0;
  }
}

@media (max-width: 420px) {
  .ca-footer__nav {
    grid-template-columns: 1fr;
  }
}
</style>
