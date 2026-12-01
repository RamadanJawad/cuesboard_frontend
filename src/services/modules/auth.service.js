import { ApiError, apiClient, clearAuthSession, getAuthSessionSnapshot } from '../api/client.js';

export const authService = {
  async logout(session = getAuthSessionSnapshot()) {
    const response = await apiClient.post('/api/auth/logout', undefined, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async exitAdminImpersonation(session = getAuthSessionSnapshot()) {
    const response = await apiClient.post('/api/admin/impersonation/exit', undefined, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async login({ email, password }) {
    const response = await apiClient.post('/api/auth/login', { email, password }, { token: '' });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async exchangeGoogleCode(code) {
    const response = await apiClient.post('/api/auth/google/exchange', { code }, { token: '' });
    if (response?.success === 0 || response?.status === 0 || !response?.data?.token) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async exchangeFacebookCode(code) {
    const response = await apiClient.post('/api/auth/facebook/exchange', { code }, { token: '' });
    if (response?.success !== 1 || !response?.data?.token) throw new ApiError(response?.code || 400, response);
    return response;
  },
  async completeFacebookRegistration(code, email) {
    const response = await apiClient.post('/api/auth/facebook/complete', { code, email }, { token: '' });
    if (response?.success !== 1 || response?.data?.requires_verification !== true) throw new ApiError(response?.code || 400, response);
    return response;
  },
  async verifyFacebookRegistration(code, verification_code) {
    const response = await apiClient.post('/api/auth/facebook/verify', { code, verification_code }, { token: '' });
    if (response?.success !== 1 || !response?.data?.token) throw new ApiError(response?.code || 400, response);
    return response;
  },
  async register({ name, email, password, password_confirmation }) {
    const response = await apiClient.post('/api/auth/register', {
      name,
      email,
      password,
      password_confirmation,
    }, { token: '' });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async verify(payload) {
    const response = await apiClient.post('/api/auth/verify', payload, { token: '' });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async getProfile(session = getAuthSessionSnapshot()) {
    const response = await apiClient.get('/api/profile', {}, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0) {
      const error = new ApiError(response?.code || 400, response);
      if (error.status === 401) {
        clearAuthSession(session);
      }
      throw error;
    }
    return response;
  },
  async updateName({ name }, session = getAuthSessionSnapshot()) {
    const response = await apiClient.put('/api/profile', { name }, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async requestEmailChange({ email }, session = getAuthSessionSnapshot()) {
    const response = await apiClient.put('/api/profile/email', { email }, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async verifyEmailChange({ verification_code }, session = getAuthSessionSnapshot()) {
    const response = await apiClient.post('/api/profile/email/verify', { verification_code }, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async changePassword({ old_password, password, password_confirmation }, session = getAuthSessionSnapshot()) {
    const response = await apiClient.put('/api/profile/password', {
      old_password,
      password,
      password_confirmation,
    }, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async requestPasswordReset({ email }) {
    const response = await apiClient.post('/api/auth/forget-password', { email }, { token: '' });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
  async resetPassword({ email, code, password, password_confirmation }) {
    const response = await apiClient.post('/api/auth/verify-forget-password', {
      email,
      code,
      password,
      password_confirmation,
    }, { token: '' });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response;
  },
};
