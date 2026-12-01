import { apiConfig } from './api/config.js';
import {
  clearAdminImpersonationSession,
  getAdminImpersonationContext,
  saveAdminImpersonationSession,
} from './api/client.js';

export const ADMIN_IMPERSONATION_HANDOFF_EVENT = 'cuearena-admin-impersonation-received';
const ERROR_STORAGE_KEY = 'cuearena-admin-impersonation-handoff-error';
const TOKEN_MESSAGE = 'cuearena-admin-impersonation-token';
const ERROR_MESSAGE = 'cuearena-admin-impersonation-error';

function publishError(state) {
  window.sessionStorage.setItem(ERROR_STORAGE_KEY, state);
  window.dispatchEvent(new Event(ADMIN_IMPERSONATION_HANDOFF_EVENT));
}

export function consumeAdminImpersonationHandoffError() {
  const state = window.sessionStorage.getItem(ERROR_STORAGE_KEY);
  window.sessionStorage.removeItem(ERROR_STORAGE_KEY);
  return state;
}

function onHandoffMessage(event) {
  if (window.location.pathname !== '/admin-handoff' || !event.data || typeof event.data !== 'object') return;
  if (![TOKEN_MESSAGE, ERROR_MESSAGE].includes(event.data.type)) return;

  if (event.source !== window.opener || event.origin !== apiConfig.adminOrigin) {
    publishError('invalidOrigin');
    return;
  }

  if (event.data.type === ERROR_MESSAGE) {
    const status = Number(event.data.status);
    publishError(status === 410 ? 'consumed' : status === 403 ? 'blocked' : status === 401 ? 'expired' : 'failedRequest');
    return;
  }

  if (typeof event.data.token !== 'string' || !event.data.token || typeof event.data.organizerName !== 'string') {
    publishError('failedRequest');
    return;
  }

  const current = getAdminImpersonationContext();
  if (current?.status === 'active' && current.token) return;
  if (current) clearAdminImpersonationSession();

  try {
    saveAdminImpersonationSession({
      token: event.data.token,
      organizerName: event.data.organizerName,
      organizerId: event.data.organizerId ?? null,
      userId: event.data.userId ?? null,
      expiresAt: event.data.expiresAt ?? null,
    });
    window.sessionStorage.removeItem(ERROR_STORAGE_KEY);
    window.dispatchEvent(new Event(ADMIN_IMPERSONATION_HANDOFF_EVENT));
  } catch {
    publishError('failedRequest');
  }
}

if (typeof window !== 'undefined') window.addEventListener('message', onHandoffMessage);
