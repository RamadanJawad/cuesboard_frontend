import { ApiError, apiClient } from '../api/client.js';
import { apiConfig } from '../api/config.js';
import { organizerPackagesMockApi } from '../../mocks/organizerPackages.mock.js';

function unwrapPackages(response) {
  if (response?.success === 0 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }
  if (!Array.isArray(response?.data)) {
    throw new Error('The organizer packages response was invalid.');
  }
  return response.data;
}

export const organizerPackagesService = {
  async list({ group } = {}) {
    if (apiConfig.useMockApi) return organizerPackagesMockApi.list({ group });

    const response = await apiClient.get(
      '/api/organizer-packages',
      group ? { group } : {},
      // The catalog is public, so do not attach a saved user or impersonation token.
      { token: '' },
    );
    return unwrapPackages(response);
  },
  async requestPackage(id, session) {
    if (apiConfig.useMockApi) return organizerPackagesMockApi.requestPackage(id);
    const response = await apiClient.post('/api/package-requests', { requested_package_id: id }, { authenticated: true, session });
    if (response?.success === 0 || response?.status === 0) throw new ApiError(response?.code || 400, response);
    if (!response?.data || typeof response.data !== 'object' || Array.isArray(response.data)) throw new Error('The package request response was invalid.');
    return response.data;
  },
  async getMyPackageRequests(session) {
    if (apiConfig.useMockApi) return organizerPackagesMockApi.getMyPackageRequests();
    return unwrapPackages(await apiClient.get('/api/me/package-requests', {}, { authenticated: true, session }));
  },
  async getMySubscriptions(session) {
    if (apiConfig.useMockApi) return organizerPackagesMockApi.getMySubscriptions();
    return unwrapPackages(await apiClient.get('/api/me/subscriptions', {}, { authenticated: true, session }));
  },
};
