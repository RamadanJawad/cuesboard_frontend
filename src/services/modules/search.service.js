import { searchMockApi } from '../../mocks/search.mock';
import { apiConfig } from '../api/config';

export const searchService = {
  async search(query) {
    if (apiConfig.useMockApi) return searchMockApi.search(query);
    throw new Error('Search API is not configured.');
  },
};
