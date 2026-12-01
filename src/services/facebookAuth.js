import { apiConfig } from './api/config.js';
import { authService } from './modules/auth.service.js';

export function startFacebookLogin() {
  window.location.assign(new URL('/auth/facebook/redirect', apiConfig.baseUrl).href);
}

let input = null;
let callbackPromise = null;
export function captureFacebookCallback(browser = window) {
  if (browser.location.pathname !== '/auth/facebook/callback' || input) return;
  const fragment = browser.__facebookCallbackFragment ?? browser.location.hash;
  delete browser.__facebookCallbackFragment;
  browser.history.replaceState(browser.history.state, '', browser.location.pathname + browser.location.search);
  const params = new URLSearchParams(fragment.startsWith('#') ? fragment.slice(1) : fragment);
  input = { code: params.get('code'), complete: params.get('complete'), verify: params.get('verify'), link: params.get('link'), error: params.get('error') };
}

export function facebookErrorKey(error, operation = 'callback') {
  if (typeof error === 'string') {
    return ({ invalid_state: 'invalid', consent_denied: 'cancelled', provider_unavailable: 'provider', invalid_identity: 'identity', name_required: 'name', email_conflict: 'conflict', account_unavailable: 'blocked' })[error] || 'failed';
  }
  if (error?.payload?.errors?.reason === 'email_conflict') return 'conflict';
  if (error?.payload?.errors?.reason === 'invalid_code') return 'invalid';
  if (error?.status === 422) return operation === 'verify' ? 'verificationInvalid' : operation === 'exchange' ? 'invalid' : 'emailInvalid';
  if (error?.status === 429) return 'rateLimit';
  return 'failed';
}

async function establish(store, response) {
  const authenticated = await store.dispatch('auth/establishSession', response);
  return authenticated ? { success: true } : { error: store.getters['auth/error']?.status === 403 ? 'blocked' : 'failed' };
}

export function processFacebookCallback(store) {
  if (callbackPromise) return callbackPromise;
  const captured = input;
  input = {};
  callbackPromise = (async () => {
    const outcomes = ['code', 'complete', 'verify', 'link', 'error'].filter((key) => captured?.[key]);
    if (outcomes.length !== 1) return { error: 'invalid' };
    if (captured.error) return { error: facebookErrorKey(captured.error) };
    if (captured.link) return { error: 'conflict' };
    if (captured.complete || captured.verify) {
      return { completion: createFacebookCompletion(captured.complete || captured.verify, store), stage: captured.verify ? 'verify' : 'email' };
    }
    try { return await establish(store, await authService.exchangeFacebookCode(captured.code)); }
    catch (error) { return { error: facebookErrorKey(error, 'exchange') }; }
  })();
  return callbackPromise;
}

export function createFacebookCompletion(code, store) {
  let pending = false;
  let finished = false;
  return {
    async send(email) {
      if (pending || finished) return { ignored: true };
      pending = true;
      try { await authService.completeFacebookRegistration(code, email); return { sent: true }; }
      catch (error) { return { error: facebookErrorKey(error, 'complete') }; }
      finally { pending = false; }
    },
    async verify(verificationCode) {
      if (pending || finished) return { ignored: true };
      pending = true;
      try {
        const response = await authService.verifyFacebookRegistration(code, verificationCode);
        finished = true;
        code = null;
        return await establish(store, response);
      } catch (error) { return { error: facebookErrorKey(error, 'verify') }; }
      finally { pending = false; }
    },
  };
}
