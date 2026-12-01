import { articlesService } from '../../services/modules/articles.service';

export default {
  namespaced: true,
  state: () => ({
    articles: [], categories: [], pagination: { total: 0, currentPage: 1, perPage: 12, totalPages: 1 },
    listLoading: false, listError: null, categoriesLoading: false, categoriesError: null,
    currentArticle: null, detailLoading: false, detailError: null, saving: false,
  }),
  getters: {
    articles: (state) => state.articles,
    categories: (state) => state.categories,
    pagination: (state) => state.pagination,
    listLoading: (state) => state.listLoading,
    listError: (state) => state.listError,
    categoriesError: (state) => state.categoriesError,
    currentArticle: (state) => state.currentArticle,
    detailLoading: (state) => state.detailLoading,
    detailError: (state) => state.detailError,
    saving: (state) => state.saving,
  },
  mutations: {
    SET_ARTICLES(state, value) { state.articles = value; },
    SET_CATEGORIES(state, value) { state.categories = value; },
    SET_PAGINATION(state, value) { state.pagination = value; },
    SET_LIST_LOADING(state, value) { state.listLoading = value; },
    SET_LIST_ERROR(state, value) { state.listError = value; },
    SET_CATEGORIES_LOADING(state, value) { state.categoriesLoading = value; },
    SET_CATEGORIES_ERROR(state, value) { state.categoriesError = value; },
    SET_CURRENT_ARTICLE(state, value) { state.currentArticle = value; },
    SET_DETAIL_LOADING(state, value) { state.detailLoading = value; },
    SET_DETAIL_ERROR(state, value) { state.detailError = value; },
    SET_SAVING(state, value) { state.saving = value; },
  },
  actions: {
    async loadCategories({ state, commit }) {
      if (state.categories.length) return state.categories;
      commit('SET_CATEGORIES_LOADING', true);
      commit('SET_CATEGORIES_ERROR', null);
      try {
        const categories = await articlesService.categories();
        commit('SET_CATEGORIES', categories);
        return categories;
      } catch (error) {
        commit('SET_CATEGORIES_ERROR', error.message || 'Unable to load article categories.');
        throw error;
      } finally { commit('SET_CATEGORIES_LOADING', false); }
    },
    async loadList({ commit }, filters) {
      commit('SET_LIST_LOADING', true);
      commit('SET_LIST_ERROR', null);
      try {
        const result = await articlesService.list(filters);
        commit('SET_ARTICLES', result.articles);
        commit('SET_PAGINATION', result.pagination);
        return result;
      } catch (error) {
        commit('SET_LIST_ERROR', error.message || 'Unable to load your articles.');
        throw error;
      } finally { commit('SET_LIST_LOADING', false); }
    },
    async loadOne({ commit }, id) {
      commit('SET_DETAIL_LOADING', true);
      commit('SET_DETAIL_ERROR', null);
      try {
        const article = await articlesService.get(id);
        commit('SET_CURRENT_ARTICLE', article);
        return article;
      } catch (error) {
        commit('SET_DETAIL_ERROR', error.message || 'Unable to load this article.');
        throw error;
      } finally { commit('SET_DETAIL_LOADING', false); }
    },
    async create({ commit }, values) {
      commit('SET_SAVING', true);
      try { return await articlesService.create(values); }
      finally { commit('SET_SAVING', false); }
    },
    async update({ commit }, { id, values }) {
      commit('SET_SAVING', true);
      try { return await articlesService.update(id, values); }
      finally { commit('SET_SAVING', false); }
    },
    submit(_, id) { return articlesService.submit(id); },
    remove(_, id) { return articlesService.delete(id); },
  },
};
