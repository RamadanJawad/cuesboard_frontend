import { apiConfig } from './config.js';
import { normalizeApiMediaUrls } from './media.js';
import { rebrandDisplayText } from '../../utils/rebrandDisplayText.js';

export const AUTH_TOKEN_STORAGE_KEY = 'cuearena-access-token';
export const AUTH_USER_STORAGE_KEY = 'cuearena-user';
export const AUTH_USER_NAME_STORAGE_KEY = 'cuearena-user-name';
export const ADMIN_IMPERSONATION_STORAGE_KEY = 'cuearena-admin-impersonation';

let sessionGeneration = 0;

function readAdminImpersonationContext() {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(ADMIN_IMPERSONATION_STORAGE_KEY);
  if (raw === null) return null;
  try {
    const context = JSON.parse(raw);
    return context && typeof context === 'object' && !Array.isArray(context)
      ? context
      : { status: 'invalid', token: '' };
  } catch {
    return { status: 'invalid', token: '' };
  }
}

export function getAdminImpersonationContext() {
  return readAdminImpersonationContext();
}

export function saveAdminImpersonationSession({ token, organizerName, organizerId = null, userId = null, expiresAt = null }) {
  if (typeof window === 'undefined') throw new Error('Admin Organizer sessions require a browser tab.');
  if (typeof token !== 'string' || !token.trim()) throw new Error('The Admin handoff did not include a temporary access token.');
  window.sessionStorage.setItem(ADMIN_IMPERSONATION_STORAGE_KEY, JSON.stringify({
    token,
    organizerName: typeof organizerName === 'string' ? rebrandDisplayText(organizerName, 'organizerName') : '',
    organizerId,
    userId,
    expiresAt,
    status: 'active',
  }));
  sessionGeneration += 1;
  const snapshot = getAuthSessionSnapshot();
  notifyAuthChange();
  return snapshot;
}

export function markAdminImpersonationExpired(status = 'expired') {
  if (typeof window === 'undefined') return false;
  const context = readAdminImpersonationContext();
  if (!context) return false;
  window.sessionStorage.setItem(ADMIN_IMPERSONATION_STORAGE_KEY, JSON.stringify({ ...context, token: '', status }));
  sessionGeneration += 1;
  notifyAuthChange();
  return true;
}

export function clearAdminImpersonationSession() {
  if (typeof window === 'undefined') return false;
  if (window.sessionStorage.getItem(ADMIN_IMPERSONATION_STORAGE_KEY) === null) return false;
  window.sessionStorage.removeItem(ADMIN_IMPERSONATION_STORAGE_KEY);
  sessionGeneration += 1;
  notifyAuthChange();
  return true;
}

export function getAuthSessionSnapshot() {
  const impersonation = readAdminImpersonationContext();
  if (impersonation) {
    return {
      token: typeof impersonation.token === 'string' ? impersonation.token : '',
      generation: sessionGeneration,
      isImpersonation: true,
    };
  }
  const token = typeof window === 'undefined' ? '' : window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || '';
  return { token, generation: sessionGeneration, isImpersonation: false };
}

export function isCurrentAuthSession(snapshot) {
  if (!snapshot || typeof window === 'undefined') return false;
  const current = getAuthSessionSnapshot();
  return snapshot.generation === current.generation
    && snapshot.token === current.token
    && Boolean(snapshot.isImpersonation) === Boolean(current.isImpersonation);
}

function notifyAuthChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('cuearena-auth-change'));
}

function removeCachedUser() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
  window.localStorage.removeItem(AUTH_USER_NAME_STORAGE_KEY);
}

// The token is persisted for transport only. Its presence never validates a session.
export function saveAuthSession(response) {
  if (typeof window === 'undefined') return getAuthSessionSnapshot();
  if (readAdminImpersonationContext()) {
    throw new Error('Exit Admin Organizer Mode before signing in to another account in this tab.');
  }
  const data = response?.data || response;
  if (!data?.token) throw new Error('Authentication response did not include an access token.');
  window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, data.token);
  removeCachedUser();
  sessionGeneration += 1;
  const snapshot = getAuthSessionSnapshot();
  notifyAuthChange();
  return snapshot;
}

export function clearAuthSession(expectedSnapshot) {
  if (typeof window === 'undefined') return false;
  const current = getAuthSessionSnapshot();
  if (expectedSnapshot && !isCurrentAuthSession(expectedSnapshot)) return false;
  if (expectedSnapshot && expectedSnapshot.token !== current.token) return false;
  if (current.isImpersonation) return markAdminImpersonationExpired();
  window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  removeCachedUser();
  sessionGeneration += 1;
  notifyAuthChange();
  return true;
}

export function syncExternalAuthChange() {
  sessionGeneration += 1;
  notifyAuthChange();
}

export class ApiError extends Error {
  constructor(status, payload) {
    super(payload?.message || `Request failed with status ${status}.`);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

function resolveToken(options, snapshot) {
  if (Object.prototype.hasOwnProperty.call(options, 'token')) return options.token || '';
  return snapshot.token;
}

function isOrganizerSessionCheck(path) {
  return ['/api/profile', '/api/organizer-profile', '/api/organizer/dashboard'].includes(path);
}

async function request(method, path, body, params = {}, options = {}) {
  const snapshot = options.session || getAuthSessionSnapshot();
  const token = resolveToken(options, snapshot);
  if (options.authenticated && !token) throw new ApiError(401, { message: 'Sign in is required to complete this request.' });

  const url = new URL(path, apiConfig.baseUrl);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  });
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = { Accept: 'application/json' };
  if (options.acceptLanguage) headers['Accept-Language'] = options.acceptLanguage;
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, {
      method,
      headers,
      ...(body !== undefined ? { body: isFormData ? body : JSON.stringify(body) } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
    });
  const payload = normalizeApiMediaUrls(rebrandDisplayText(await response.json().catch(() => null)));
  if (!response.ok) {
    if (options.authenticated && token) {
      if (response.status === 401) clearAuthSession({ token, generation: snapshot.generation, isImpersonation: snapshot.isImpersonation });
      else if (snapshot.isImpersonation && response.status === 403 && isOrganizerSessionCheck(path)) markAdminImpersonationExpired('blocked');
    }
    throw new ApiError(response.status, payload);
  }
  return payload;
}

async function requestBlob(path, params = {}, options = {}) {
  const snapshot = options.session || getAuthSessionSnapshot();
  const token = resolveToken(options, snapshot);
  if (options.authenticated && !token) throw new ApiError(401, { message: 'Sign in is required to complete this request.' });

  const url = new URL(path, apiConfig.baseUrl);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  });
  const headers = { Accept: 'image/jpeg, image/png, image/webp, application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(url, { method: 'GET', headers, ...(options.signal ? { signal: options.signal } : {}) });
  if (!response.ok) {
    const payload = normalizeApiMediaUrls(rebrandDisplayText(await response.json().catch(() => null)));
    if (options.authenticated && token) {
      if (response.status === 401) clearAuthSession({ token, generation: snapshot.generation, isImpersonation: snapshot.isImpersonation });
      else if (snapshot.isImpersonation && response.status === 403 && isOrganizerSessionCheck(path)) markAdminImpersonationExpired('blocked');
    }
    throw new ApiError(response.status, payload);
  }
  return { blob: await response.blob(), contentType: response.headers?.get?.('Content-Type') || '' };
}

function get(path, params = {}, options = {}) {
  return request('GET', path, undefined, params, options);
}

function post(path, body, options = {}) {
  return request('POST', path, body, {}, options);
}

function put(path, body, options = {}) {
  return request('PUT', path, body, {}, options);
}

function patch(path, body, options = {}) {
  return request('PATCH', path, body, {}, options);
}

function deleteRequest(path, options = {}) {
  return request('DELETE', path, undefined, {}, options);
}

export const apiClient = { get, post, put, patch, delete: deleteRequest, getBlob: requestBlob };
