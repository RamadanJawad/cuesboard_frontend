const environment = import.meta.env || {};
// const environment = {};

const configuredApiBaseUrl = environment.VITE_API_BASE_URL?.trim();
const isProductionBuild = import.meta.env?.PROD === true;
const apiBaseUrl = configuredApiBaseUrl || (isProductionBuild ? '' : 'http://localhost:7000');

if (!apiBaseUrl) {
  throw new Error('VITE_API_BASE_URL must be configured for production.');
}

function originFrom(value, fallback) {
  try {
    return new URL(value).origin;
  } catch {
    return new URL(fallback).origin;
  }
}

export const apiConfig = Object.freeze({
  baseUrl: apiBaseUrl,
  mediaBaseUrl: originFrom(apiBaseUrl, apiBaseUrl),
  adminOrigin: originFrom(environment.VITE_ADMIN_ORIGIN || apiBaseUrl, apiBaseUrl),
  useMockApi: environment.VITE_USE_MOCK_API === 'true',
  useMockPlayerDetails: environment.VITE_USE_PLAYER_DETAIL_MOCK === 'true',
  useMockNewsApi: environment.VITE_USE_MOCK_NEWS_API === 'true',
});
