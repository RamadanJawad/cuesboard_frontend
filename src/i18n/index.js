import { createI18n } from 'vue-i18n';
import en from './locales/en';
import ar from './locales/ar';

export const SUPPORTED_LOCALES = ['en', 'ar'];
export const LOCALE_STORAGE_KEY = 'cuearena-locale';

function initialLocale() {
  const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (SUPPORTED_LOCALES.includes(saved)) return saved;

  const browserLocale = navigator.language?.toLowerCase().split('-')[0];
  return SUPPORTED_LOCALES.includes(browserLocale) ? browserLocale : 'en';
}

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: initialLocale(),
  fallbackLocale: 'en',
  messages: { en, ar },
  datetimeFormats: {
    en: { short: { year: 'numeric', month: 'short', day: 'numeric' } },
    ar: { short: { year: 'numeric', month: 'short', day: 'numeric' } },
  },
  numberFormats: {
    en: { decimal: { maximumFractionDigits: 0 }, currency: { style: 'currency', currency: 'OMR' } },
    ar: { decimal: { maximumFractionDigits: 0 }, currency: { style: 'currency', currency: 'OMR' } },
  },
});

export function applyLocale(locale) {
  const nextLocale = SUPPORTED_LOCALES.includes(locale) ? locale : 'en';
  i18n.global.locale.value = nextLocale;
  localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
  document.documentElement.lang = nextLocale;
  document.documentElement.dir = nextLocale === 'ar' ? 'rtl' : 'ltr';
}

applyLocale(i18n.global.locale.value);
