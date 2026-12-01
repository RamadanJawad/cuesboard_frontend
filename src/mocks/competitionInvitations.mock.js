const emptyPage = (page = 1, perPage = 12) => ({
  items: [],
  pagination: { total: 0, count: 0, perPage, currentPage: page, totalPages: 1, lastPage: 1 },
});

export const competitionInvitationsMockApi = {
  async listMy({ page = 1, per_page: perPage = 12 } = {}) {
    return emptyPage(page, perPage);
  },
  async listOrganizerAvailable({ page = 1, per_page: perPage = 12 } = {}) {
    return emptyPage(page, perPage);
  },
  async listOrganizerInvited({ page = 1, per_page: perPage = 12 } = {}) {
    return emptyPage(page, perPage);
  },
  async sendInvitation() {
    throw new Error('Competition invitations are unavailable in mock mode.');
  },
  async revokeInvitation() {
    throw new Error('Competition invitations are unavailable in mock mode.');
  },
};
