import './services/adminImpersonationHandoffReceiver.js';
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import { store } from './store';
import { i18n } from './i18n';
import './assets/styles/global.css';
import { captureFacebookCallback } from './services/facebookAuth.js';
import { captureGoogleCallback } from './services/googleAuth.js';

captureFacebookCallback();
captureGoogleCallback();

const app = createApp(App);

app.use(store);
app.use(router);
app.use(i18n);
router.isReady().then(() => {
  if (!router.currentRoute.value.matched.some((record) => record.meta?.standaloneScoring)) {
    store.dispatch('auth/initialize');
  }
  app.mount('#app');
});
