import { apiConfig } from './api/config.js';
import { authService } from './modules/auth.service.js';

export function startGoogleLogin() {
  window.location.assign(new URL('/auth/google/redirect', apiConfig.baseUrl).href);
}

// Capture before the router starts, so the one-time credential never remains in history.
let callbackInput = null;
let callbackPromise = null;
export function captureGoogleCallback(browser = window) {
  if (browser.location.pathname !== '/auth/google/callback' || callbackInput) return;
  const fragment = browser.location.hash;
  browser.history.replaceState(browser.history.state, '', browser.location.pathname + browser.location.search);
  const params = new URLSearchParams(fragment.startsWith('#') ? fragment.slice(1) : fragment);
  callbackInput = { code: params.get('code'), error: params.get('error') };
}

export function googleErrorKey(error) {
  const value = typeof error === 'string' ? error : [error?.payload?.error, error?.payload?.code, error?.payload?.message].filter((x) => typeof x === 'string').join(' ');
  const reason = value.toLowerCase();
  if (/email.*(exist|conflict|taken)|account.*(exist|link)|existing.email/.test(reason)) return 'conflict';
  if (/cancel|access_denied|denied/.test(reason)) return 'cancelled';
  if (/block|suspend/.test(reason) || error?.status === 403) return 'blocked';
  if (/config|disabled/.test(reason)) return 'configuration';
  if (/expir|consum|used|invalid.*(code|handoff)|invalid_grant/.test(reason) || [400, 410, 422].includes(error?.status)) return 'invalid';
  return 'failed';
}

export function processGoogleCallback(store) {
  if (callbackPromise) return callbackPromise;
  const input = callbackInput;
  callbackInput = { code: null, error: null };
  callbackPromise = (async () => {
    if (input?.error) return { error: googleErrorKey(input.error) };
    if (!input?.code?.trim()) return { error: 'invalid' };
    try {
      const response = await authService.exchangeGoogleCode(input.code);
      const authenticated = await store.dispatch('auth/establishSession', response);
      return authenticated ? { success: true } : { error: store.getters['auth/error']?.status === 403 ? 'blocked' : 'failed' };
    } catch (error) {
      return { error: googleErrorKey(error) };
    }
  })();
  return callbackPromise;
}
