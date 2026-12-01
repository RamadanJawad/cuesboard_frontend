// Design sandbox only. Render the real components, services, tokens and routes.
// No application entry, component, service or calculation is modified.
import { createApp, nextTick } from 'vue';
import { createRouter, createMemoryHistory } from 'vue-router';
import App from '../../../src/App.vue';
import { routes } from '../../../src/router/routes/index.js';
import { store } from '../../../src/store/index.js';
import { i18n } from '../../../src/i18n/index.js';
import '../../../src/assets/styles/global.css';

const params = new URLSearchParams(location.search);
const refined = params.get('version') === 'after';
const route = params.get('route') || '/tournaments/14';
const nativeFetch = window.fetch.bind(window);
window.fetch = (input, options = {}) => {
  const method = String(options.method || input?.method || 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    return Promise.reject(new Error('Design preview: writes are disabled. Use the application for organizer operations.'));
  }
  return nativeFetch(input, options);
};
// The current API client uses fetch. Also block XHR writes if a future component uses it.
const nativeOpen = XMLHttpRequest.prototype.open;
XMLHttpRequest.prototype.open = function(method, ...args) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(String(method).toUpperCase())) throw new Error('Design preview: writes disabled.');
  return nativeOpen.call(this, method, ...args);
};

const router = createRouter({ history: createMemoryHistory(), routes });
// Keep the sandbox on inspected read-only routes. Operational buttons remain visible.
router.beforeEach(to => /\/(edit|new|join|scoring)(\/|$)/.test(to.path) ? false : true);
const app = createApp(App);
app.use(store).use(router).use(i18n);
await store.dispatch('auth/initialize');
await router.push(route);
await router.isReady();
app.mount('#app');
await nextTick();
if (refined) {
  document.documentElement.classList.add('preview-refined');
  const link = document.createElement('link');
  link.rel = 'stylesheet'; link.href = new URL('./refinements.css', import.meta.url).href;
  document.head.append(link);
}

function notify(message) { parent.postMessage({ type: 'cuearena-preview-note', message }, location.origin); }
document.addEventListener('click', event => {
  const target = event.target.closest('button,a');
  if (!target) return;
  // Dialogs can be inspected; submission, generation and registration are blocked.
  if (/^(save|generate|approve|reject|send|publish|unpublish|delete|confirm|request|register|start|continue|sign out|log out)\b/i.test(target.textContent.trim())) {
    event.preventDefault(); event.stopImmediatePropagation();
    notify('Operational control preserved. This read-only design preview does not submit changes.');
  }
}, true);

// Preview-only wording change. The production i18n files stay untouched.
if (refined) {
  i18n.global.mergeLocaleMessage('en', { tournamentPublic: { winnerRecorded: 'Winner: {name} · Score not recorded' } });
  i18n.global.mergeLocaleMessage('ar', { tournamentPublic: { winnerRecorded: 'الفائز: {name} · لم تُسجّل نتيجة الأشواط' } });
}

function applySettings(data) {
  document.documentElement.dataset.theme = data.theme === 'light' ? 'light' : 'dark';
  i18n.global.locale.value = data.locale === 'ar' ? 'ar' : 'en';
  document.documentElement.lang = i18n.global.locale.value;
  document.documentElement.dir = data.locale === 'ar' ? 'rtl' : 'ltr';
}
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent || event.data?.type !== 'cuearena-preview-settings') return;
  applySettings(event.data);
});
applySettings({ theme: params.get('theme'), locale: params.get('locale') });
parent.postMessage({ type: 'cuearena-preview-ready' }, location.origin);
