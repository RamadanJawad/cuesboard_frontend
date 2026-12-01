// The catalog has no frontend seed data. An empty result keeps mock mode honest.
export const organizerPackagesMockApi = {
  async list() { return []; },
  async getMyPackageRequests() { return []; },
  async getMySubscriptions() { return []; },
  async requestPackage() { throw new Error('Package requests are unavailable in mock mode.'); },
};
